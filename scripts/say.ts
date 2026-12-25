/** Writes every function in every language, with a small program around it that prints the answers. For scripts/languages.sh. */
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Ty } from '../src/lang/ast.ts';
import { FUNS } from '../src/content/code/index.ts';
import { check, usesNodes } from '../src/lang/check.ts';
import { parse } from '../src/lang/parse.ts';
import { print, text, type LangId } from '../src/lang/print.ts';
import { run } from '../src/lang/run.ts';

const out = process.argv[2]!;
const pascal = (n: string) => n[0]!.toUpperCase() + n.slice(1);
const snake = (n: string) => n.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function lit(l: LangId, v: unknown, ty: Ty): string {
  const q = JSON.stringify(v);
  if (ty.k === 'node' || ty.k === 'tree') {
    const f = { ts: 'mk', py: 'mk', go: 'mk', java: 'mk', cs: 'Mk', php: 'mk', rust: 'mk', plain: '' }[l] + (ty.k === 'tree' ? 'Tree' : 'List');
    const items = (v as (number | null)[]).map((x) => (x === null ? '-1' : String(x))).join(', ');
    const arr = { ts: `[${items}]`, py: `[${items}]`, go: `[]int{${items}}`, java: `new int[]{${items}}`, cs: `new int[] {${items}}`, php: `[${items}]`, rust: `&mut nodes, &[${items}]`, plain: '' }[l];
    return `${f}(${arr})`;
  }
  if (ty.k === 'arr') {
    const items = (v as unknown[]).map((x) => lit(l, x, ty.of)).join(', ');
    const el: Record<string, string> = { int: 'int', bool: 'bool' };
    const t = ty.of.k === 'arr' ? '[]int' : el[ty.of.k]!;
    switch (l) {
      case 'go':
        return ty.of.k === 'arr' ? `[][]int{${items}}` : `[]${t}{${items}}`;
      case 'java':
        return ty.of.k === 'arr' ? `new int[][]{${items}}` : `new int[]{${items}}`;
      case 'cs':
        return ty.of.k === 'arr' ? `new int[][] {${items}}` : `new int[] {${items}}`;
      case 'rust':
        return `vec![${items}]`;
      default:
        return `[${items}]`;
    }
  }
  if (ty.k === 'bool' && l === 'py') return v ? 'True' : 'False';
  return q;
}

const rustTy = (t: Ty) => (t.k !== 'arr' ? '' : t.of.k === 'arr' ? ': Vec<Vec<i64>>' : t.of.k === 'bool' ? ': Vec<bool>' : ': Vec<i64>');

const HEAD: Record<string, string> = {
  ts: `const INF = 1_000_000_000;
class ListNode { val: number; next: ListNode | null = null; constructor(v: number) { this.val = v; } }
class TreeNode { val: number; left: TreeNode | null = null; right: TreeNode | null = null; constructor(v: number) { this.val = v; } }
function mkList(a: number[]) { let h: ListNode | null = null; for (const v of [...a].reverse()) { const n = new ListNode(v); n.next = h; h = n; } return h; }
function mkTree(a: number[]) { if (!a.length) return null; const t = new TreeNode(a[0]!); const q = [t]; for (let i = 1; i < a.length;) { const n = q.shift()!; for (const s of ['left', 'right'] as const) { const v = a[i++]; if (v !== undefined && v >= 0) { n[s] = new TreeNode(v); q.push(n[s]!); } } } return t; }
function sh(v: any): string { if (v instanceof ListNode) { const o = []; for (let n: any = v; n; n = n.next) o.push(n.val); return '[' + o.join(', ') + ']'; } if (v instanceof TreeNode) { const o: any[] = [], q: any[] = [v]; while (q.length) { const n = q.shift(); o.push(n ? n.val : '-'); if (n) q.push(n.left, n.right); } while (o.at(-1) === '-') o.pop(); return '[' + o.join(', ') + ']'; } if (v === null) return '[]'; if (Array.isArray(v)) return '[' + v.map(sh).join(', ') + ']'; return typeof v === 'string' ? JSON.stringify(v) : String(v); }
`,
  py: `from __future__ import annotations
from collections import deque
INF = 1_000_000_000
class ListNode:
    def __init__(self, v): self.val = v; self.next = None
class TreeNode:
    def __init__(self, v): self.val = v; self.left = None; self.right = None
def mkList(a):
    h = None
    for v in reversed(a):
        n = ListNode(v); n.next = h; h = n
    return h
def mkTree(a):
    if not a: return None
    t = TreeNode(a[0]); q = [t]; i = 1
    while i < len(a):
        n = q.pop(0)
        for s in ('left', 'right'):
            if i < len(a) and a[i] >= 0:
                x = TreeNode(a[i]); setattr(n, s, x); q.append(x)
            i += 1
    return t
def sh(v):
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, str): return '"' + v + '"'
    if v is None: return '[]'
    if isinstance(v, list): return '[' + ', '.join(sh(x) for x in v) + ']'
    if isinstance(v, ListNode):
        o = []
        while v: o.append(str(v.val)); v = v.next
        return '[' + ', '.join(o) + ']'
    if isinstance(v, TreeNode):
        o = []; q = [v]
        while q:
            n = q.pop(0); o.append(str(n.val) if n else '-')
            if n: q += [n.left, n.right]
        while o[-1] == '-': o.pop()
        return '[' + ', '.join(o) + ']'
    return str(v)
`,
  go: `package main

import (
	"fmt"
	"strings"
)

const INF = 1000000000

type ListNode struct {
	Val  int
	Next *ListNode
}
type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

func mkList(a []int) *ListNode {
	var h *ListNode
	for i := len(a) - 1; i >= 0; i-- {
		h = &ListNode{a[i], h}
	}
	return h
}
func mkTree(a []int) *TreeNode {
	if len(a) == 0 {
		return nil
	}
	t := &TreeNode{Val: a[0]}
	q := []*TreeNode{t}
	for i := 1; i < len(a); {
		n := q[0]
		q = q[1:]
		for s := 0; s < 2; s++ {
			if i < len(a) && a[i] >= 0 {
				x := &TreeNode{Val: a[i]}
				if s == 0 {
					n.Left = x
				} else {
					n.Right = x
				}
				q = append(q, x)
			}
			i++
		}
	}
	return t
}
func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}
func sh(v any) string {
	switch x := v.(type) {
	case string:
		return "\\"" + x + "\\""
	case []int:
		o := []string{}
		for _, y := range x {
			o = append(o, fmt.Sprint(y))
		}
		return "[" + strings.Join(o, ", ") + "]"
	case *ListNode:
		o := []string{}
		for ; x != nil; x = x.Next {
			o = append(o, fmt.Sprint(x.Val))
		}
		return "[" + strings.Join(o, ", ") + "]"
	case *TreeNode:
		if x == nil {
			return "[]"
		}
		o := []string{}
		q := []*TreeNode{x}
		for len(q) > 0 {
			n := q[0]
			q = q[1:]
			if n == nil {
				o = append(o, "-")
			} else {
				o = append(o, fmt.Sprint(n.Val))
				q = append(q, n.Left, n.Right)
			}
		}
		for o[len(o)-1] == "-" {
			o = o[:len(o)-1]
		}
		return "[" + strings.Join(o, ", ") + "]"
	}
	return fmt.Sprint(v)
}
var _ = abs
`,
  java: `import java.util.*;
class ListNode { int val; ListNode next; ListNode(int v) { val = v; } }
class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }
class U {
  static final int INF = 1000000000;
  static ListNode mkList(int[] a) { ListNode h = null; for (int i = a.length - 1; i >= 0; i--) { ListNode n = new ListNode(a[i]); n.next = h; h = n; } return h; }
  static TreeNode mkTree(int[] a) { if (a.length == 0) return null; TreeNode t = new TreeNode(a[0]); List<TreeNode> q = new ArrayList<>(List.of(t)); for (int i = 1; i < a.length;) { TreeNode n = q.remove(0); for (int s = 0; s < 2; s++) { if (i < a.length && a[i] >= 0) { TreeNode x = new TreeNode(a[i]); if (s == 0) n.left = x; else n.right = x; q.add(x); } i++; } } return t; }
  static String sh(int v) { return "" + v; } static String sh(boolean v) { return "" + v; } static String sh(String v) { return '"' + v + '"'; }
  static String sh(int[] v) { return Arrays.toString(v); } static String sh(List<Integer> v) { return v.toString(); }
  static String sh(ListNode v) { List<Integer> o = new ArrayList<>(); for (; v != null; v = v.next) o.add(v.val); return o.toString(); }
  static String sh(TreeNode v) { if (v == null) return "[]"; List<String> o = new ArrayList<>(); LinkedList<TreeNode> q = new LinkedList<>(); q.add(v); while (!q.isEmpty()) { TreeNode n = q.poll(); o.add(n == null ? "-" : "" + n.val); if (n != null) { q.add(n.left); q.add(n.right); } } while (o.get(o.size() - 1).equals("-")) o.remove(o.size() - 1); return o.toString(); }
}
`,
  php: `<?php
const INF_ = 0;
class ListNode { public ?ListNode $next = null; function __construct(public int $val) {} }
class TreeNode { public ?TreeNode $left = null; public ?TreeNode $right = null; function __construct(public int $val) {} }
function mkList($a) { $h = null; foreach (array_reverse($a) as $v) { $n = new ListNode($v); $n->next = $h; $h = $n; } return $h; }
function mkTree($a) { if (!$a) return null; $t = new TreeNode($a[0]); $q = [$t]; for ($i = 1; $i < count($a);) { $n = array_shift($q); foreach (['left', 'right'] as $s) { if ($i < count($a) && $a[$i] >= 0) { $x = new TreeNode($a[$i]); $n->$s = $x; $q[] = $x; } $i++; } } return $t; }
function sh($v) { if (is_bool($v)) return $v ? 'true' : 'false'; if (is_string($v)) return '"' . $v . '"'; if ($v === null) return '[]'; if (is_array($v)) return '[' . implode(', ', array_map('sh', $v)) . ']'; if ($v instanceof ListNode) { $o = []; for (; $v; $v = $v->next) $o[] = $v->val; return '[' . implode(', ', $o) . ']'; } if ($v instanceof TreeNode) { $o = []; $q = [$v]; while ($q) { $n = array_shift($q); $o[] = $n ? $n->val : '-'; if ($n) { $q[] = $n->left; $q[] = $n->right; } } while (end($o) === '-') array_pop($o); return '[' . implode(', ', $o) . ']'; } return (string) $v; }
`,
  rust: `#![allow(dead_code, unused, non_snake_case)]
use std::collections::{HashMap, HashSet, VecDeque};
const INF: i64 = 1_000_000_000;
const NIL: usize = usize::MAX;
#[derive(Clone)]
struct Node { val: i64, next: usize, left: usize, right: usize }
fn new_node(nodes: &mut Vec<Node>, v: i64) -> usize { nodes.push(Node { val: v, next: NIL, left: NIL, right: NIL }); nodes.len() - 1 }
fn mkList(nodes: &mut Vec<Node>, a: &[i64]) -> usize { let mut h = NIL; for &v in a.iter().rev() { let n = new_node(nodes, v); nodes[n].next = h; h = n; } h }
fn mkTree(nodes: &mut Vec<Node>, a: &[i64]) -> usize { if a.is_empty() { return NIL; } let t = new_node(nodes, a[0]); let mut q = VecDeque::from([t]); let mut i = 1; while i < a.len() { let n = q.pop_front().unwrap(); for s in 0..2 { if i < a.len() && a[i] >= 0 { let x = new_node(nodes, a[i]); if s == 0 { nodes[n].left = x } else { nodes[n].right = x } q.push_back(x); } i += 1; } } t }
fn sh_list(nodes: &[Node], mut h: usize) -> String { let mut o = vec![]; while h != NIL { o.push(nodes[h].val.to_string()); h = nodes[h].next; } format!("[{}]", o.join(", ")) }
fn sh_tree(nodes: &[Node], h: usize) -> String { if h == NIL { return "[]".into(); } let mut o: Vec<String> = vec![]; let mut q = VecDeque::from([h]); while let Some(n) = q.pop_front() { if n == NIL { o.push("-".into()); } else { o.push(nodes[n].val.to_string()); q.push_back(nodes[n].left); q.push_back(nodes[n].right); } } while o.last().unwrap() == "-" { o.pop(); } format!("[{}]", o.join(", ")) }
`,
};
HEAD.cs = `using System; using System.Collections.Generic; using System.Linq;
class ListNode { public int Val; public ListNode? Next; public ListNode(int v) { Val = v; } }
class TreeNode { public int Val; public TreeNode? Left, Right; public TreeNode(int v) { Val = v; } }
static class U {
  public const int INF = 1000000000;
  public static ListNode? MkList(int[] a) { ListNode? h = null; foreach (var v in a.Reverse()) { var n = new ListNode(v); n.Next = h; h = n; } return h; }
  public static TreeNode? MkTree(int[] a) { if (a.Length == 0) return null; var t = new TreeNode(a[0]); var q = new Queue<TreeNode>(); q.Enqueue(t); for (int i = 1; i < a.Length;) { var n = q.Dequeue(); for (int s = 0; s < 2; s++) { if (i < a.Length && a[i] >= 0) { var x = new TreeNode(a[i]); if (s == 0) n.Left = x; else n.Right = x; q.Enqueue(x); } i++; } } return t; }
  public static string Sh(object? v) { switch (v) { case null: return "[]"; case bool b: return b ? "true" : "false"; case string s: return "\\"" + s + "\\""; case int[] a: return "[" + string.Join(", ", a) + "]"; case List<int> li: return "[" + string.Join(", ", li) + "]"; case ListNode l: { var o = new List<string>(); for (ListNode? n = l; n != null; n = n.Next) o.Add("" + n.Val); return "[" + string.Join(", ", o) + "]"; } case TreeNode t: { var o = new List<string>(); var q = new Queue<TreeNode?>(); q.Enqueue(t); while (q.Count > 0) { var n = q.Dequeue(); o.Add(n == null ? "-" : "" + n.Val); if (n != null) { q.Enqueue(n.Left); q.Enqueue(n.Right); } } while (o[^1] == "-") o.RemoveAt(o.Count - 1); return "[" + string.Join(", ", o) + "]"; } default: return v.ToString()!; } }
}
`;

const want: string[] = [];
const files: Record<string, string[]> = { ts: [], py: [], go: [], java: [], cs: [], php: [], rust: [] };
const mains: Record<string, string[]> = { ts: [], py: [], go: [], java: [], cs: [], php: [], rust: [] };
FUNS.forEach((f) => {
  const prog = parse(f.src);
  const info = check(prog);
  const top = prog.fns.at(-1)!;
  // Every function gets its own space, so that names do not meet.
  const own = f.id;
  for (const l of Object.keys(files) as LangId[]) {
    let code = text(print(prog, l, info));
    const rename = (n: string) => (l === 'py' || l === 'rust' ? snake(n) : l === 'cs' ? pascal(n) : n);
    if (l === 'ts') code = `namespace ${own} {\n${code.replace(new RegExp(`function ${top.name}\\(`), `export function ${top.name}(`)}\n}`;
    if (l === 'java') code = `class ${pascal(own)} extends U {\n${code}\n}`;
    if (l === 'cs') code = `static class F${pascal(own)} {\nconst int INF = U.INF;\n${code.replace(new RegExp(`static (\\S+) ${pascal(top.name)}\\(`), `public static $1 ${pascal(top.name)}(`)}\n}`;
    if (l === 'php') code = `namespace ${pascal(own)} {\nuse ListNode; use TreeNode; const INF = 1000000000;\n${code}\n}`;
    if (l === 'rust') code = `mod f_${snake(own)} {\nuse super::*;\n${code.replace(`fn ${rename(top.name)}(`, `pub fn ${rename(top.name)}(`)}\n}`;
    if (l === 'go' || l === 'py') for (const g of prog.fns) code = code.replace(new RegExp(`\\b${rename(g.name)}\\(`, 'g'), `${snake(own)}__${rename(g.name)}(`);
    files[l]!.push(code);
    f.tests.forEach((t, n) => {
      const names = t.map((_, i) => `a${i}`);
      const vals = t.map((v, i) => lit(l, v, top.params[i]!.ty));
      const v0 = top.ret.k === 'void' ? 'a0' : 'r';
      const call = rename(top.name);
      const isVoid = top.ret.k === 'void';
      const m = mains[l]!;
      if (l === 'ts') m.push(`{ ${names.map((x, i) => `const ${x}: any = ${vals[i]};`).join(' ')} ${isVoid ? '' : 'const r: any = '}${own}.${call}(${names.join(', ')}); console.log('${own}#${n} ' + sh(${v0})); }`);
      if (l === 'py') m.push(`${names.map((x, i) => `${x} = ${vals[i]}`).join('; ')}; r = ${snake(own)}__${call}(${names.join(', ')}); print('${own}#${n} ' + sh(${v0}))`);
      if (l === 'go') m.push(`{ ${names.map((x, i) => `${x} := ${vals[i]}`).join('; ')}; ${isVoid ? '' : 'r := '}${snake(own)}__${call}(${names.join(', ')}); fmt.Println("${own}#${n} " + sh(${v0})) }`);
      if (l === 'java') m.push(`{ ${names.map((x, i) => `var ${x} = ${vals[i]!.replace(/^mk/, 'U.mk')};`).join(' ')} ${isVoid ? '' : 'var r = '}${pascal(own)}.${call}(${names.join(', ')}); System.out.println("${own}#${n} " + U.sh(${v0})); }`);
      if (l === 'cs') m.push(`{ ${names.map((x, i) => `var ${x} = ${vals[i]!.replace(/^Mk/, 'U.Mk')};`).join(' ')} ${isVoid ? '' : 'var r = '}F${pascal(own)}.${call}(${names.join(', ')}); Console.WriteLine("${own}#${n} " + U.Sh(${v0})); }`);
      if (l === 'php') m.push(`${names.map((x, i) => `$${x} = ${vals[i]};`).join(' ')} $r = \\${pascal(own)}\\${call}(${names.map((x) => `$${x}`).join(', ')}); echo '${own}#${n} ' . sh($${v0}) . "\\n";`);
      if (l === 'rust') {
        const arena = usesNodes(prog);
        const args = names.map((x, i) => {
          const ty = top.params[i]!.ty;
          return ty.k === 'arr' ? `&${info.touched.get(top.name)!.has(top.params[i]!.n) ? 'mut ' : ''}${x}` : x;
        });
        if (arena) args.unshift('&mut nodes');
        const shown = top.ret.k === 'node' ? `sh_list(&nodes, r)` : top.ret.k === 'tree' ? `sh_tree(&nodes, r)` : `format!("{:?}", ${v0})`;
        m.push(`{ let mut nodes: Vec<Node> = vec![]; ${names.map((x, i) => `let mut ${x}${rustTy(top.params[i]!.ty)} = ${vals[i]};`).join(' ')} let r = f_${snake(own)}::${call}(${args.join(', ')}); println!("${own}#${n} {}", ${shown}); }`);
      }
    });
  }
  f.tests.forEach((t, n) => want.push(`${own}#${n} ${run(prog, top.name, t).shown}`));
});
mkdirSync(out, { recursive: true });
const w = (n: string, t: string) => writeFileSync(`${out}/${n}`, t);
w('want.txt', `${want.join('\n')}\n`);
w('all.ts', `${HEAD.ts}${files.ts!.join('\n')}\n${mains.ts!.join('\n')}\n`);
w('all.py', `${HEAD.py}${files.py!.join('\n\n')}\n${mains.py!.join('\n')}\n`);
w('main.go', `${HEAD.go}${files.go!.join('\n\n')}\nfunc main() {\n${mains.go!.join('\n')}\n}\n`);
w('Main.java', `${HEAD.java}${files.java!.join('\n')}\nclass Main { public static void main(String[] x) {\n${mains.java!.join('\n')}\n} }\n`);
w('all.php', `${HEAD.php!.replace('<?php\n', '<?php\nnamespace {\n')}}\n${files.php!.join('\n')}\nnamespace {\n${mains.php!.join('\n')}\n}\n`);
w('main.rs', `${HEAD.rust}${files.rust!.join('\n')}\nfn main() {\n${mains.rust!.join('\n')}\n}\n`);
w('Program.cs', `${HEAD.cs}${files.cs!.join('\n')}\nstatic class Program { static void Main() {\n${mains.cs!.join('\n')}\n} }\n`);
