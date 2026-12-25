/** How to run a piece of code in each language, for real. */
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const ROOT = process.env.REC ?? '/home/claude/rec';
export interface Ran {
  out: string;
  code: number;
}
export function sh(cmd: string, args: string[], cwd: string, ms = 60_000, env: Record<string, string> = {}): Promise<Ran> {
  return new Promise((ok) => {
    execFile(cmd, args, { cwd, timeout: ms, maxBuffer: 4e6, killSignal: 'SIGKILL', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', DOTNET_NOLOGO: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1', JAVA_TOOL_OPTIONS: '', ...env } }, (e, stdout, stderr) => {
      ok({ out: (stdout + stderr).replace(/Picked up _?JAVA_(TOOL_)?OPTIONS.*\n/g, ''), code: e ? ((e as { code?: number }).code ?? 1) : 0 });
    });
  });
}
const lines = (s: string, n = 7) => s.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim()).slice(0, n).join('\n');
/** Leaves out paths, colours and everything that is different each time. */
const tidy = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/0x[0-9a-f]{6,}/g, '0x…').replace(/\/(?:home|tmp|root)\/[^\s:()'"]*\//g, '');

export interface Kit {
  id: string;
  /** Runs one version and says what it printed. */
  run(code: string, dir: string): Promise<string>;
}
const file = async (dir: string, name: string, code: string) => {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), code);
};

/** Calls the C# compiler directly. That is much quicker than a project, and needs no package server. */
export async function csharp(at: string, web: boolean): Promise<string | null> {
  const home = process.env.DOTNET_ROOT ?? '/usr/lib/dotnet';
  const newest = (d: string) => join(d, readdirSync(d).filter((x) => x.startsWith('10.')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)!);
  const refs = ['Microsoft.NETCore.App.Ref', ...(web ? ['Microsoft.AspNetCore.App.Ref'] : [])].map((p) => join(newest(join(home, 'packs', p)), 'ref/net10.0'));
  const use = ['System', 'System.IO', 'System.Linq', 'System.Collections.Generic', 'System.Net.Http', 'System.Threading', 'System.Threading.Tasks', ...(web ? ['System.Net.Http.Json', 'Microsoft.AspNetCore.Builder', 'Microsoft.AspNetCore.Hosting', 'Microsoft.AspNetCore.Http', 'Microsoft.AspNetCore.Routing', 'Microsoft.Extensions.Configuration', 'Microsoft.Extensions.DependencyInjection', 'Microsoft.Extensions.Hosting', 'Microsoft.Extensions.Logging'] : [])];
  await file(at, 'usings.cs', use.map((u) => `global using global::${u};`).join('\n'));
  await file(at, 'args.rsp', ['-nologo', '-target:exe', '-out:main.dll', '-nullable:enable', '-langversion:latest', ...refs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.dll')).map((f) => `-r:"${join(d, f)}"`)), 'main.cs', 'usings.cs'].join('\n'));
  await file(at, 'main.runtimeconfig.json', JSON.stringify({ runtimeOptions: { tfm: 'net10.0', frameworks: [{ name: 'Microsoft.NETCore.App', version: '10.0.0' }, ...(web ? [{ name: 'Microsoft.AspNetCore.App', version: '10.0.0' }] : [])] } }));
  const b = await sh('dotnet', [join(newest(join(home, 'sdk')), 'Roslyn/bincore/csc.dll'), '@args.rsp'], at, 60_000);
  if (!b.code) return null;
  return lines([...new Set([...b.out.matchAll(/main\.cs\((\d+),\d+\): error CS\d+: ([^\n]*)/g)].map((m) => `line ${m[1]}, error: ${m[2]!.trim()}`))].join('\n') || b.out, 3);
}
export const LANG_KITS: Record<string, Kit> = {
  ts: {
    id: 'ts',
    async run(code, dir) {
      // It lies next to node_modules, so that types are found.
      const at = join(ROOT, 'node', 'v', dir);
      await file(at, 'main.mts', code);
      const c = await sh(join(ROOT, 'node/node_modules/.bin/tsc'), ['--noEmit', '--strict', '--target', 'es2024', '--module', 'nodenext', '--allowImportingTsExtensions', '--skipLibCheck', '--types', 'node', 'main.mts'], at);
      if (c.code) return lines(tidy(c.out).replace(/main\.mts\((\d+),\d+\): error TS\d+/g, 'line $1, error'), 3);
      const r = await sh('node', ['--no-warnings', 'main.mts'], at);
      const out = tidy(r.out).replace(/\([\d.]+ms\)/g, '');
      const name = /test\("([^"]+)"/.exec(code)?.[1];
      if (name) {
        if (/(#|ℹ) fail 0/.test(out)) return `✔ ${name}\npass 1, fail 0`;
        const part = (k: string) => [...(new RegExp(`${k}:\\s*\\n((?:\\s+\\d+: [^\\n]*\\n)+)`).exec(out)?.[1] ?? '').matchAll(/\d+: (.*)/g)].map((m) => m[1]).join(', ');
        return `✖ ${name}\nexpected [${part('expected')}]\ngot      [${part('actual')}]\ncompared with ${/operator: '(\w+)'/.exec(out)?.[1]}`;
      }
      if (!r.code) return lines(out, 8);
      const [before, rest = ''] = out.split(/(?=(?:file:\/\/)?main\.mts:\d+\n)/);
      return lines(`${before}line ${/main\.mts:(\d+)/.exec(rest)?.[1]}: ${/^\w*Error: [^\n]*/m.exec(rest)?.[0] ?? rest}`, 8);
    },
  },
  py: {
    id: 'py',
    async run(code, dir) {
      const at = join(ROOT, 'v', dir);
      await file(at, 'main.py', code);
      const r = await sh('python3', ['main.py'], at);
      const out = tidy(r.out);
      if (!r.code) return lines(out, 8);
      // What was printed before, and the last line of the error.
      const [before] = out.split(/Traceback \(most recent call last\):\n|^  File "main\.py"/m);
      const err = out.trimEnd().split('\n').filter((l) => /^[A-Za-z_.]+(:|$)/.test(l)).at(-1);
      const line = [...out.matchAll(/main\.py", line (\d+)/g)].at(-1)?.[1];
      return lines(`${before}line ${line}: ${err}`, 8);
    },
  },
  go: {
    id: 'go',
    async run(code, dir) {
      const at = join(ROOT, 'v', dir);
      await file(at, 'main.go', code);
      await file(at, 'go.mod', 'module shop\n\ngo 1.25\n');
      const b = await sh('go', ['build', '-o', 'app', '.'], at, 120_000, { GOFLAGS: '-mod=mod', GOPROXY: 'off' });
      if (b.code) return lines(tidy(b.out).replace(/^# shop\n/m, '').replace(/\.?\/?main\.go:(\d+):\d+/g, 'line $1'), 3);
      const r = await sh(join(at, 'app'), [], at);
      return lines(tidy(r.out).replace(/\n\ngoroutine [\s\S]*/, '').replace(/\nexit status.*/, ''), 8);
    },
  },
  java: {
    id: 'java',
    async run(code, dir) {
      const at = join(ROOT, 'v', dir);
      await file(at, 'Main.java', code);
      const r = await sh('java', ['-XX:TieredStopAtLevel=1', '-XX:+UseSerialGC', 'Main.java'], at);
      const out = tidy(r.out);
      if (/error: compilation failed/.test(out)) return lines(out.replace(/Main\.java:(\d+): error/g, 'line $1: error').replace(/^.*error: compilation failed.*$/m, '').replace(/^\d+ errors?$/m, ''), 5);
      return lines(out.replace(/Exception in thread "main" /, '').replace(/\n\s+at [^\n]*/g, '').replace(/\n\s+\.\.\. \d+ more/g, ''), 8);
    },
  },
  cs: {
    id: 'cs',
    async run(code, dir) {
      const at = join(ROOT, 'v', dir);
      await file(at, 'main.cs', code);
      const err = await csharp(at, false);
      if (err) return err;
      const r = await sh('dotnet', ['main.dll'], at);
      return lines(tidy(r.out).replace(/Unhandled exception\. /, '').replace(/\n\s+at [^\n]*/g, '').replace(/\n\s*---.*/g, ''), 8);
    },
  },
  php: {
    id: 'php',
    async run(code, dir) {
      const at = join(ROOT, 'v', dir);
      await file(at, 'main.php', code);
      const r = await sh('php', ['-d', 'display_errors=stderr', '-d', 'error_reporting=-1', '-d', 'log_errors=0', '-d', 'html_errors=0', 'main.php'], at);
      return lines(tidy(r.out).replace(/PHP (Fatal|Warning|Parse|Notice|Deprecated)/g, '$1').replace(/ in (?:\S*)main\.php(?: on line |:)(\d+)/g, ', line $1').replace(/\nStack trace:[\s\S]*?(?:thrown[^\n]*|$)/, ''), 8);
    },
  },
  rust: {
    id: 'rust',
    async run(code, dir) {
      const at = join(ROOT, 'v', dir);
      await file(at, 'main.rs', code);
      const b = await sh('rustc', ['--edition', '2024', '-A', 'warnings', '-C', 'debuginfo=0', '-o', 'app', 'main.rs'], at, 120_000);
      if (b.code) {
        const m = /error(?:\[E\d+\])?: ([^\n]*)\n\s*--> main\.rs:(\d+)/.exec(b.out);
        const help = /\n\s*(?:= )?help: ([^\n]*)/.exec(b.out)?.[1];
        return m ? `line ${m[2]}, error: ${m[1]}${help && help.length < 130 ? `\nhelp: ${help}` : ''}` : lines(b.out, 4);
      }
      const r = await sh(join(at, 'app'), [], at);
      return lines(tidy(r.out).replace(/thread 'main'(?: \(\d+\))? panicked at main\.rs:(\d+):\d+:/, 'panicked at line $1:').replace(/\nnote: run with.*/, ''), 8);
    },
  },
};
