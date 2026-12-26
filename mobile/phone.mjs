/**
 * Installs the finished APK on a virtual phone, takes the internet away, and plays it.
 * Usage, with a running emulator: node mobile/phone.mjs quix.apk
 * It has to be an image without Google Play. Only those let a script look into a finished app.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { appId } = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
const robot = readFileSync(new URL('robot.js', import.meta.url), 'utf8').replace(/;\s*$/, '');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8 });
const shell = (...a) => {
  try {
    return adb('shell', ...a).toString().trim();
  } catch {
    return '';
  }
};
/** Everything that went wrong inside of the app. */
const problems = [];
const say = (...a) => console.log(...a);
const must = (ok, what) => {
  say(ok ? 'ok   ' : 'WRONG', what);
  if (!ok) problems.push(what);
};

mkdirSync('phone', { recursive: true });
const shot = (name) => writeFileSync(`phone/${name}.png`, adb('exec-out', 'screencap', '-p'));

/** Starts the app and connects to the page inside of it. */
async function open() {
  say(shell('am', 'start', '-W', '-n', `${appId}/.MainActivity`).split('\n').filter((l) => /Status|LaunchState|TotalTime|Error/.test(l)).join(', '));
  let page;
  for (let i = 0; i < 120 && !page; i++) {
    const pid = shell('pidof', appId);
    try {
      adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
      const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
      page = list.find((p) => p.type === 'page' && !p.url.startsWith('about:'));
    } catch {
      // Not there yet.
    }
    if (!page) await wait(500);
  }
  if (!page) throw new Error('The app has no page. Did it crash?');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
  const open = new Map();
  let n = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) return open.get(m.id)?.(m), open.delete(m.id);
    if (m.method === 'Runtime.exceptionThrown') problems.push(`Error in the app: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(`In the log of the app: ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(`In the console of the app: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  };
  const send = (method, params = {}) => new Promise((ok) => (open.set(++n, ok), ws.send(JSON.stringify({ id: n, method, params }))));
  await send('Runtime.enable');
  await send('Log.enable');
  const js = async (code, seconds = 20) => {
    const late = wait(seconds * 1000).then(() => Promise.reject(new Error(`No answer from the app after ${seconds} seconds. Is it still in front?`)));
    const r = (await Promise.race([send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }), late])).result;
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (code, what, seconds = 20) => {
    for (let i = 0; i < seconds * 5; i++) {
      if (await js(code)) return must(true, what);
      await wait(200);
    }
    shot('wrong');
    must(false, what);
  };
  /** The page may begin below the status bar. A first touch, somewhere harmless, shows by how much. */
  let above = 0;
  const measure = async () => {
    const [x, y] = await js(`[innerWidth, innerHeight].map((n) => Math.round(n * devicePixelRatio * 0.3))`);
    await js(`addEventListener('pointerdown', (e) => (window.felt = e.clientY * devicePixelRatio), { once: true, capture: true })`);
    shell('input', 'tap', String(x), String(y));
    await wait(800);
    const felt = await js('window.felt ?? -1');
    must(felt >= 0, `the page feels a finger, and begins ${Math.round((above = felt < 0 ? 0 : y - felt))} pixels below the top`);
  };
  /** A real finger, not a click from a script. */
  const touch = async (selector) => {
    const at = await js(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2].map((n) => n * devicePixelRatio); })()`);
    if (!at) return must(false, `there is a ${selector} to touch`);
    shell('input', 'tap', String(Math.round(at[0])), String(Math.round(at[1] + above)));
    await wait(700);
  };
  return { js, until, touch, measure, close: () => ws.close() };
}

say('Installing', process.argv[2] ?? 'quix.apk');
adb('install', '-r', process.argv[2] ?? 'quix.apk');
shell('cmd', 'connectivity', 'airplane-mode', 'enable');
shell('logcat', '-c');

let app = await open();
await app.until(`!!document.querySelector('[data-power]')`, 'the first screen is there, without internet', 40);
await wait(800);
say(await app.js(`JSON.stringify({ browser: navigator.userAgent.match(/Chrome\\/[\\d.]+/)?.[0], online: navigator.onLine, screen: [innerWidth, innerHeight, devicePixelRatio].join(' x '), font: document.fonts.check('16px Recursive Variable'), top: getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top') || 'not set' })`));
shot('1-start');
await app.measure();
await app.touch('[data-power]');
await app.until(`!!document.querySelector('nav.tabs') && !!document.querySelector('.map-go')`, 'a touch switches the board on');
await wait(2500);
// Without a graphics card it falls back to a flat board. Both are fine.
say('      The board is', (await app.js(`!!document.querySelector('canvas')?.getContext('webgl2')`)) ? 'drawn in 3D' : 'flat');
shot('2-board');

await app.touch('.map-go');
await app.until(`!!document.querySelector('[data-start], .lesson')`, 'a touch opens the next lesson');
if (await app.js(`!!document.querySelector('[data-start]')`)) await app.touch('[data-start]');
await app.until(`!!document.querySelector('.lesson')`, 'the lesson begins');
shot('3-lesson');
shell('input', 'keyevent', 'KEYCODE_BACK');
await wait(800);
must(await app.js(`!document.querySelector('.lesson')`), 'the back button of the phone closes the lesson');
must(shell('dumpsys', 'activity', 'activities').split('\n').some((l) => /ResumedActivity/.test(l) && l.includes(appId)), 'and the app is still open');

const LESSONS = [['machine', 'bits'], ['algorithms', 'binary'], ['sql', 'tables'], ['sql', 'documents'], ['caching', 'redis1'], ['design', 'links'], ['craft', 'boss-pad'], ['learning', 'neuron']];
for (const [board, chip] of LESSONS) {
  const r = await app.js(`(${robot})(${JSON.stringify(board)}, ${JSON.stringify(chip)}, 80)`, 110);
  must(r.on, `${board}, ${chip}: ${r.moves} moves, ${r.seconds} s ${r.text ?? ''}`);
  if (!r.on) shot(`wrong-${chip}`), shell('input', 'keyevent', 'KEYCODE_BACK'), await wait(500), shell('input', 'keyevent', 'KEYCODE_BACK'), await wait(500);
}
const on = await app.js(`Object.keys(JSON.parse(localStorage.getItem('quix')).chips).length`);
app.close();

say('Killing the app right after the last lesson, and opening it again at night');
shell('am', 'force-stop', appId);
shell('cmd', 'uimode', 'night', 'yes');
await wait(1000);
app = await open();
await app.until(`!!document.querySelector('nav.tabs')`, 'it starts again');
await wait(2500);
const page = await app.js(`Object.keys(JSON.parse(localStorage.getItem('quix') ?? '{"chips":{}}').chips).length`);
say(`      The page alone would remember ${page} of ${on} chips`);
await app.js(`document.querySelector('header button').click()`);
await app.until(`!!document.querySelector('[data-board]')`, 'the list of boards opens');
const still = await app.js(`[...document.querySelectorAll('[data-board]')].reduce((sum, b) => sum + Number(b.dataset.on), 0)`);
must(on === LESSONS.length && still === on, `nothing is forgotten: ${still} of ${LESSONS.length} chips are on`);
shell('input', 'keyevent', 'KEYCODE_BACK');
await wait(800);
must(await app.js(`matchMedia('(prefers-color-scheme: dark)').matches`), 'it notices that it is night');
shot('5-night');
app.close();

const crash = shell('logcat', '-d', '-s', 'AndroidRuntime:E', 'chromium:E');
if (/FATAL EXCEPTION/.test(crash)) problems.push(crash.slice(0, 3000));
say(crash.split('\n').filter((l) => !l.startsWith('---')).slice(0, 15).join('\n'));
if (problems.length) {
  say(`\n${problems.length} problems:\n${[...new Set(problems)].join('\n')}`);
  process.exit(1);
}
say('\nEverything works.');
process.exit(0);
