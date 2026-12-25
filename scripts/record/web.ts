/** Starts a small server for every version of a framework puzzle, sends it requests, and keeps the answers. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import ts from 'typescript';
import type { Call, Patch } from '../../src/content/tracks/patch.ts';
import { ROOT, csharp, sh } from './kits.ts';
import { record } from './languages.ts';

const tidy = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/file:\/\//g, '').replace(/\/(?:home|tmp|root)\/[^\s:()'"]*\//g, '');
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const free = (): Promise<number> =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
  });

interface Started {
  cmd: string;
  args: string[];
  cwd: string;
  env?: Record<string, string>;
}
export interface WebKit {
  /** Gets everything ready. Gives a text back if it does not even compile. */
  make(code: string, dir: string): Promise<Started | string>;
  /** Out of the noise of a log, the lines that say what happened. */
  log(text: string): string[];
  /** How long a start may take, in seconds. */
  slow?: number;
}
function body(text: string, type: string): string {
  if (!text) return '';
  if (type.includes('json')) {
    try {
      const j = JSON.parse(text) as unknown;
      // Times and numbers of requests are different every time.
      if (j && typeof j === 'object' && !Array.isArray(j)) for (const k of ['timestamp', 'traceId', 'trace', 'requestId']) delete (j as Record<string, unknown>)[k];
      return short(tidy(JSON.stringify(j)), 200);
    } catch {
      return short(tidy(text), 200);
    }
  }
  if (type.includes('html')) {
    const plain = tidy(text.replace(/<(style|script|title|head)[\s\S]*?<\/\1>/g, '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
    return `a page of HTML: ${short(plain.split('\n').map((l) => l.trim()).filter(Boolean)[0]?.replace(/\s+/g, ' ') ?? '', 110)}`;
  }
  return short(tidy(text).split('\n')[0]!, 160);
}
async function ask(port: number, [line, data, headers]: Call): Promise<string> {
  const [method, path] = line.split(' ') as [string, string];
  const stop = AbortSignal.timeout(1200);
  try {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, redirect: 'manual', signal: stop, headers: { accept: 'application/json', connection: 'close', ...(data !== undefined ? { 'content-type': 'application/json' } : {}), ...headers }, body: data !== undefined ? JSON.stringify(data) : undefined });
    return `${r.status} ${body(await r.text(), r.headers.get('content-type') ?? '')}`.trim();
  } catch (e) {
    return stop.aborted ? 'no answer after 1 second' : `the connection broke${(e as { cause?: { code?: string } }).cause?.code === 'ECONNREFUSED' ? ', the server is gone' : ''}`;
  }
}
export async function serve(kit: WebKit, p: Patch, code: string, dir: string): Promise<string> {
  const m = await kit.make(code, dir);
  if (typeof m === 'string') return m;
  const port = await free();
  let text = '';
  let over = false;
  const run = spawn(m.cmd, m.args, { cwd: m.cwd, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', JAVA_TOOL_OPTIONS: '', _JAVA_OPTIONS: '', ...m.env, PORT: String(port) }, detached: true });
  run.stdout.on('data', (d) => (text += d));
  run.stderr.on('data', (d) => (text += d));
  run.on('exit', () => (over = true));
  const end = Date.now() + (kit.slow ?? 12) * 1000;
  let up = false;
  while (!over && !up && Date.now() < end) {
    up = await fetch(`http://127.0.0.1:${port}/__up`, { signal: AbortSignal.timeout(900) }).then(() => true, (e: { name?: string }) => e.name === 'TimeoutError');
    if (!up) await new Promise((r) => setTimeout(r, 60));
  }
  const seen = text.length;
  const out: string[] = [];
  if (up) for (const c of p.calls!) out.push(`> ${c[0]}${c[1] !== undefined ? ` ${JSON.stringify(c[1])}` : ''}${c[2] ? ` (${Object.entries(c[2]).map(([a, b]) => `${a}: ${b}`).join(', ')})` : ''}\n${await ask(port, c)}`);
  await new Promise((r) => setTimeout(r, 40));
  try {
    process.kill(-run.pid!, 'SIGKILL');
  } catch {
    /* It is gone already. */
  }
  const log = [...new Set(kit.log(tidy(up ? text.slice(seen) : text)))].slice(0, 2).map((l) => short(l, 220));
  if (!up) return `it does not start\n${log.join('\n') || short(tidy(text).trim().split('\n').slice(0, 3).join('\n'), 300)}`;
  return [...out, ...log.map((l) => `log: ${l}`)].join('\n');
}
const put = async (at: string, files: Record<string, string>) => {
  for (const [f, t] of Object.entries(files)) {
    await mkdir(join(at, f, '..'), { recursive: true });
    await writeFile(join(at, f), t);
  }
};

export const WEB_KITS: Record<string, WebKit> = {
  express: {
    async make(code, dir) {
      const at = join(ROOT, 'node/v', dir);
      await put(at, { 'main.mjs': code });
      return { cmd: 'node', args: ['--no-warnings', 'main.mjs'], cwd: at };
    },
    log: (t) => t.split('\n').filter((l) => /^\w*Error\b.*:/.test(l)),
  },
  nest: {
    async make(code, dir) {
      const at = join(ROOT, 'node/v', dir);
      const js = ts.transpileModule(code, { compilerOptions: { module: 1, target: 10, experimentalDecorators: true, emitDecoratorMetadata: true, esModuleInterop: true } }).outputText;
      await put(at, { 'main.cjs': js });
      return { cmd: 'node', args: ['--no-warnings', 'main.cjs'], cwd: at };
    },
    log: (t) => t.split('\n').filter((l) => /(ERROR|Error:)/.test(l) && !/^\s+at /.test(l)).map((l) => l.replace(/^\[Nest\].*?ERROR\s*/, '').trim()),
  },
  elysia: {
    async make(code, dir) {
      const at = join(ROOT, 'node/v', dir);
      await put(at, { 'main.ts': code });
      return { cmd: 'bun', args: ['main.ts'], cwd: at };
    },
    log: (t) => t.split('\n').filter((l) => /^\s*(\w*Error|error)\b.*:/.test(l)).map((l) => l.trim()),
  },
  fastapi: {
    async make(code, dir) {
      const at = join(ROOT, 'py/v', dir);
      await put(at, { 'main.py': code, 'run.py': 'import os, uvicorn\nuvicorn.run("main:app", port=int(os.environ["PORT"]), log_level="error")\n' });
      return { cmd: join(ROOT, 'py/bin/python'), args: ['run.py'], cwd: at };
    },
    log: (t) => t.split('\n').filter((l) => /^[\w.]*(Error|Exception|SoldOut)\b/.test(l)),
  },
  gin: {
    async make(code, dir) {
      const at = join(ROOT, 'go/v', dir);
      await put(at, { 'main.go': code });
      const b = await sh('go', ['build', '-o', 'app', '.'], at, 180_000);
      if (b.code) return tidy(b.out).split('\n').filter((l) => /main\.go:\d+/.test(l)).slice(0, 3).map((l) => l.replace(/^.*main\.go:(\d+):\d+/, 'line $1')).join('\n') || short(b.out, 300);
      return { cmd: join(at, 'app'), args: [], cwd: at, env: { GIN_MODE: 'release' } };
    },
    log: (t) => t.split('\n').filter((l) => /panic|runtime error|\[Error|nil pointer/.test(l)).map((l) => l.replace(/^.*?panic recovered:.*$/, '').replace(/^\d{4}\/\S+ \S+ /, '')).filter(Boolean),
  },
  spring: {
    slow: 60,
    async make(code, dir) {
      const at = join(ROOT, 'spring/v', dir);
      await put(at, { 'src/shop/Shop.java': code });
      const cp = join(ROOT, 'spring/lib/*');
      const b = await sh('javac', ['-parameters', '-nowarn', '-cp', cp, '-d', 'out', 'src/shop/Shop.java'], at, 120_000, { _JAVA_OPTIONS: '' });
      if (b.code) return tidy(b.out).split('\n').filter((l) => l.trim() && !/^\d+ errors?$/.test(l)).slice(0, 4).join('\n').replace(/^.*Shop\.java:(\d+)/gm, 'line $1');
      return { cmd: 'sh', args: ['-c', `exec java -XX:TieredStopAtLevel=1 -XX:+UseSerialGC -Dspring.main.banner-mode=off -Dspring.main.log-startup-info=false -Dlogging.level.root=ERROR -cp 'out:${cp}' shop.Shop --server.port=$PORT`], cwd: at };
    },
    log: (t) => [...t.matchAll(/(?:Description:\s*\n+([^\n]+))|(?:with root cause\s*\n+([^\n]+))|(?:^Caused by: ([^\n]+))/gm)].map((m) => (m[1] ?? m[2] ?? m[3])!.trim()),
  },
  aspnet: {
    async make(code, dir) {
      const at = join(ROOT, 'v', dir);
      await put(at, { 'main.cs': code });
      const err = await csharp(at, true);
      if (err) return err;
      return { cmd: 'sh', args: ['-c', 'exec dotnet main.dll --urls http://127.0.0.1:$PORT --Logging:LogLevel:Default=Error'], cwd: at };
    },
    log: (t) => t.split('\n').filter((l) => /^\s*(Unhandled exception\. )?[\w.]+Exception: /.test(l)).map((l) => l.trim().replace('Unhandled exception. ', '')),
  },
  laravel: {
    slow: 30,
    async make(code, dir) {
      const at = join(ROOT, 'laravel/v', dir);
      const app = join(ROOT, 'laravel/app');
      if (!existsSync(at)) {
        // The packages are big and always the same, so there is only a link to them.
        await cp(app, at, { recursive: true, filter: (f) => f !== join(app, 'vendor') });
        await symlink(join(app, 'vendor'), join(at, 'vendor'));
      }
      await put(at, { 'routes/web.php': code });
      return { cmd: 'sh', args: ['-c', 'cd public && exec php -S 127.0.0.1:$PORT ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php'], cwd: at };
    },
    log: (t) => [...t.matchAll(/\.ERROR: ([^\n{]*)/g)].map((m) => m[1]!.trim()),
  },
  rustweb: {
    slow: 20,
    async make(code, dir) {
      // One project with many programs, so that everything else is only compiled once.
      const at = join(ROOT, 'rust');
      const name = dir.replaceAll('.', '_');
      await put(at, { [`src/bin/${name}.rs`]: code });
      const b = await sh('cargo', ['build', '--offline', '-q', '--bin', name], at, 400_000, { RUSTFLAGS: '-Awarnings' });
      if (b.code) {
        const m = /error(?:\[E\d+\])?: ([^\n]*)\n\s*--> [^\n]*?\.rs:(\d+)/.exec(b.out);
        return m ? `line ${m[2]}, error: ${m[1]}` : short(b.out, 300);
      }
      return { cmd: join(at, 'target/debug', name), args: [], cwd: at };
    },
    log: (t) => t.split('\n').filter((l) => /panicked|error/i.test(l)),
  },
};
WEB_KITS.fiber = WEB_KITS.gin!;
WEB_KITS.axum = WEB_KITS.actix = WEB_KITS.rustweb!;

if (process.argv[1]?.endsWith('web.ts')) {
  const want = process.argv.slice(2).filter((x) => !x.startsWith('-'));
  for (const f of want) {
    const m = (await import(`../../src/content/tracks/web-${f}.ts`)) as Record<string, Patch[]>;
    await record(Object.values(m)[0]!, (p, code, dir) => serve(WEB_KITS[f]!, p, code, dir), f === 'spring' || f === 'laravel' ? 3 : 2);
  }
}
