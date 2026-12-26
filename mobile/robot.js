/**
 * Plays one lesson from the first step until its chip lights up. It runs inside of the app.
 * It knows no answers. It takes hints, lets itself be shown the solution, and tries things out, like somebody in a hurry.
 */
async (board, chip, seconds = 90) => {
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const one = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(`.lesson ${s}`)].filter((e) => !e.disabled);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const tap = (e) => (e?.click ? e.click() : e?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const text = () => one('.lesson')?.textContent ?? '';
  let shown = '';
  /** One move. Some need a second tap, on the button that checks the answer. */
  const move = async () => {
    const then = async (s) => (await wait(20), tap(all(s)[0]));
    for (const s of ['[data-said]', '[data-followed]', '[data-next]']) if (all(s).length) return tap(all(s)[0]);
    if (all('[data-ticked]').length) return tap(any(all('[data-point]'))), then('[data-ticked]');
    if (all('[data-guard]').length) return tap(any(all('[data-guard]'))), then('[data-run]');
    if (/Choose the columns/.test(text())) return tap(any(all('.opt.mono[data-id]'))), then('[data-run]');
    for (const s of ['[data-sure]', '[data-chain]', '[data-move]']) if (all(s).length) return tap(any(all(s)));
    if (all('[data-ok]').length || (all('.opt.mono').length && /Play the processor/.test(text()))) return tap(any(all('.opt.mono').slice(0, 3))), then('[data-ok]');
    if (/Tap the line that comes next/.test(text())) return tap(any(all('button.ln')));
    const step = one('.lesson h2')?.textContent;
    /** Once it was shown how it goes, it only has to be started. */
    const help = () => {
      const e = shown === step ? undefined : all('button').find((x) => /Show me|Hint/.test(x.textContent));
      if (/Show me/.test(e?.textContent)) shown = step;
      return e;
    };
    if (all('[data-run]').length) {
      tap(all('[data-run]')[0]);
      await wait(60);
      tap(help());
      // The tests light up one after the other, and a load test takes a few seconds.
      for (let i = 0; i < 100 && !one('[data-continue]') && (i < 4 || !all('[data-run]').length); i++) await wait(100);
      return;
    }
    const e = help();
    if (e) return tap(e);
    const places = [...all('.choice'), ...all('.pcb button, .graph [role=button], .pcb [data-id]')];
    if (places.length) return tap(any(places));
    await wait(80);
  };

  const start = performance.now();
  /** Waits until something is there and has stopped moving, then taps it. */
  const go = async (s) => {
    for (let i = 0; i < 80 && !one(s); i++) await wait(100);
    await wait(350);
    tap(one(s));
  };
  for (const s of ['header button', `[data-board="${board}"]`, `[data-chip="${chip}"]`, '[data-start]']) await go(s);
  await wait(300);
  let moves = 0;
  while (performance.now() - start < seconds * 1000) {
    if (one('.pw-led')) {
      tap(one('[data-continue]'));
      await wait(500);
      return { on: !!JSON.parse(localStorage.getItem('quix')).chips[chip], moves, seconds: Math.round((performance.now() - start) / 100) / 10 };
    }
    const next = one('[data-continue]') ?? one('[data-help]:not([disabled])');
    if (next) tap(next);
    else await move();
    moves++;
    await wait(40);
  }
  return { on: false, moves, seconds, text: text().slice(0, 300) };
};
