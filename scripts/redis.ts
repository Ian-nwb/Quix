/** Sends every Redis task, the wrong and the right version, to a real server and compares the answers. Needs redis-server and about 75 seconds. */
import { spawn, spawnSync } from 'node:child_process';
import { REDIS_TASKS } from '../src/content/redis.ts';
import { runRedis } from '../src/engines/redis.ts';
import { toText, toWords } from '../src/engines/words.ts';

const server = spawn('redis-server', ['--port', '6399', '--save', '', '--databases', '64']);
await new Promise((r) => setTimeout(r, 700));
const jobs = REDIS_TASKS.flatMap((t) => [t.want, toText(toWords(t.src, '#'))]);
let bad = 0;
await Promise.all(
  jobs.map(async (text, db) => {
    const mine = runRedis(text);
    for (const l of mine) {
      if (l.wait) {
        await new Promise((r) => setTimeout(r, Number(l.text.split(' ')[1]) * 1000));
        continue;
      }
      const args = (l.text.match(/"[^"]*"|\S+/g) ?? []).map((x) => x.replaceAll('"', ''));
      const real = spawnSync('redis-cli', ['-p', '6399', '-n', String(db), '--no-raw', ...args], { encoding: 'utf8' }).stdout.trim();
      if (real !== l.reply) (bad++, console.log(`${l.text}\n  here: ${l.reply}\n  real: ${real}`));
    }
  }),
);
server.kill();
console.log(bad ? `${bad} differ` : `${jobs.length} scripts, the same answers as the real Redis`);
