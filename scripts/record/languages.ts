/** Runs every version of every language puzzle and keeps what came out. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { every, indexOf, slotsOf, textOf, type Patch, type Record_ } from '../../src/content/tracks/patch.ts';
import { LANG_KITS } from './kits.ts';

export const FILE = new URL('../../src/content/tracks/recorded.json', import.meta.url);
type Stored = Record<string, Record_ & { hash: string }>;
const read = (): Stored => (existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as Stored) : {});

/** Only what has changed is run again. */
export async function record(list: Patch[], run: (p: Patch, code: string, dir: string) => Promise<string>, at = cpus().length): Promise<void> {
  const all = read();
  const jobs: (() => Promise<void>)[] = [];
  for (const p of list) {
    const hash = createHash('sha1').update(JSON.stringify([p.src, p.calls])).digest('hex').slice(0, 8);
    if (all[p.id]?.hash === hash && !process.argv.includes('--again')) continue;
    const slots = slotsOf(p.src);
    const ways = every(slots);
    const got: string[] = [];
    let left = ways.length;
    for (const w of ways)
      jobs.push(async () => {
        const i = indexOf(slots, w);
        got[i] = await run(p, textOf(p.src, w), `${p.id}-${i}`);
        if (--left) return;
        const out = [...new Set(got)];
        const right = got[indexOf(slots, slots.map((s) => s.right))]!;
        const start = got[0]!;
        console.log(`\n== ${p.id}  ${ways.length} versions, ${out.length} results, ${got.filter((g) => g === right).length} right${start === right ? '   NOT BROKEN' : ''}\n   right: ${right.replaceAll('\n', '\n          ')}\n   ${out.filter((o) => o !== right).map((o) => `wrong: ${o.replaceAll('\n', '\n          ')}`).join('\n   ')}`);
        const now = read();
        now[p.id] = { hash, out, map: got.map((g) => out.indexOf(g)) };
        writeFileSync(FILE, `{\n${Object.keys(now).sort().map((k) => `${JSON.stringify(k)}: ${JSON.stringify(now[k])}`).join(',\n')}\n}\n`);
      });
  }
  console.log(`${jobs.length} programs to run`);
  await Promise.all(Array.from({ length: at }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) await j();
  }));
}
if (process.argv[1]?.endsWith('languages.ts')) {
  const want = process.argv.slice(2).filter((x) => !x.startsWith('-'));
  for (const l of want.length ? want : Object.keys(LANG_KITS)) {
    const m = (await import(`../../src/content/tracks/lang-${l}.ts`)) as Record<string, Patch[]>;
    await record(Object.values(m)[0]!, (_, code, dir) => LANG_KITS[l]!.run(code, dir));
  }
}
