import { patch } from './patch.ts';

export const TS = [
  patch('ts.let', 'Add them up', 'It should print 405.', `
const prices = [250, 120, 35];
«const¦*let» total = 0;
for (const price «in¦*of» prices) {
  total += price;
}
console.log(total);`, 'const can never be assigned again, so take it for everything that stays as it is. for…in gives you the keys, and those are texts: "0", "1", "2". for…of gives you the values.'),
  patch('ts.lists', 'The big orders', 'The ids of all orders over 300: [ 1, 3 ]', `
const orders = [
  { id: 1, total: 370 },
  { id: 2, total: 190 },
  { id: 3, total: 530 },
];
const ids = orders
  .«map¦*filter¦find»((o) => o.total > 300)
  .«filter¦forEach¦*map»((o) => o.id);
console.log(ids);`, 'filter keeps some, map turns each one into something else, find gives you the first one, forEach gives you nothing back. You will need the first two every day.'),
  patch('ts.sort', 'Smallest first', 'It should print [ 95, 310, 1200 ]', `
const prices = [95, 1200, 310];
prices.sort(«¦(a, b) => a > b¦*(a, b) => a - b»);
console.log(prices);`, 'Without help, sort compares everything as text, and "1200" comes before "95". The function has to give a number: below zero means that a comes first.'),
  patch('ts.missing', 'Ben has no address', 'It should print "unknown", without crashing.', `
interface Customer {
  name: string;
  address?: { city: string };
}
const ben: Customer = { name: "Ben" };
const city = ben.address«.¦!.¦*?.»city «&&¦*??» "unknown";
console.log(city);`, '?. stops if there is nothing, and gives undefined. ?? steps in for null and undefined. The ! only tells the compiler to be quiet. It does not make the address appear.'),
  patch('ts.zero', 'Zero is a number, too', 'If nothing was asked for, take 20. But 0 has to stay 0. It should print 5 20 0', `
function limit(wanted?: number): number {
  return wanted «||¦&&¦*??» 20;
}
console.log(limit(5), limit(), limit(0));`, '|| takes the second one for everything that counts as false: 0, "" and false as well. ?? only does it for null and undefined.'),
  patch('ts.union', 'It worked, or it did not', 'Show the number of the order, or the reason why it failed.', `
type Result =
  | { ok: true; id: number }
  | { ok: false; error: string };

function show(r: Result): string {
  if («r.error¦!r.ok¦*r.ok») return "order " + r.id;
  return "failed: " + r.error;
}
console.log(show({ ok: true, id: 812 }));
console.log(show({ ok: false, error: "sold out" }));`, 'TypeScript reads your if. Where ok is true, there is an id. Where it is false, there is an error. So you cannot take the wrong one by mistake, and that is what makes this pattern so good.'),
  patch('ts.runtime', 'Types do not guard the door', 'Only a real number counts, everything else is 0. It should print 3, 0, 0.', `
function quantity(body: unknown): number {
  if (typeof body !== "object" «||¦&&» body === null) return 0;
  const qty = (body as { qty?: unknown }).qty;
  return typeof qty === "«string¦*number»" ? qty : 0;
}
console.log(quantity(JSON.parse('{"qty":3}')));
console.log(quantity(JSON.parse('{"qty":"3"}')));
console.log(quantity(JSON.parse("null")));`, 'All types are gone when the program runs. What comes from outside can be anything, so it is "unknown" until you have looked. In real projects a library like Zod does this for you.'),
  patch('ts.errors', 'Sold out', 'Print "ordered", then "409 nothing left", then "done".', `
class SoldOut extends Error {}

function order(stock: number): string {
  if (stock < 1) «return¦*throw» new SoldOut("nothing left");
  return "ordered";
}
try {
  console.log(order(3));
  console.log(order(0));
} catch (e) {
  if (e instanceof «TypeError¦*SoldOut») console.log(409, e.message);
  else console.log(500);
} finally {
  console.log("done");
}`, 'Make a class of its own for errors that you expect. Then you can tell them apart from real bugs, which should become a 500 and an entry in the log. finally runs in any case.'),
  patch('ts.await', 'Wait for it', 'It should print 600.', `
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function price(id: number): Promise<number> {
  await sleep(10);
  return id * 100;
}
async function total(ids: number[]) {
  let sum = 0;
  «ids.forEach(async (id) => { sum += await price(id); });¦for (const id of ids) sum += price(id);¦*for (const id of ids) sum += await price(id);»
  return sum;
}
console.log(«total([1, 2, 3])¦*await total([1, 2, 3])»);`, 'An async function gives you a promise, not the value. You only get the value with await. And forEach does not wait for anybody: it starts all three and goes on at once, with a sum of 0.'),
  patch('ts.all', 'Both at once', 'Two questions of 100 ms each. It should take 0.1 s, not 0.2 s.', `
const ask = async (what: string) => {
  await new Promise((r) => setTimeout(r, 100));
  return what;
};
const start = performance.now();
const [a, b] = «[await ask("stock"), await ask("price")]¦[ask("stock"), ask("price")]¦*await Promise.all([ask("stock"), ask("price")])»;
const ms = performance.now() - start;
console.log(a, b, ms < 150 ? "in 0.1 s" : "in 0.2 s");`, 'If two questions have nothing to do with each other, ask both and wait for both. One await after the other makes the customer wait twice.'),
  patch('ts.copy', 'My basket, your basket', 'Eggs go into the copy, not into the original. It should print 1 2', `
const cart = { items: ["rice"] };
const copy = «cart¦{ ...cart }¦*structuredClone(cart)»;
copy.items.push("eggs");
console.log(cart.items.length, copy.items.length);`, 'copy = cart only gives the same thing a second name. The three dots copy the first level, and the list inside is still shared. structuredClone copies everything.'),
  patch('ts.test', 'The first test', 'The test should pass.', `
import { test } from "node:test";
import assert from "node:assert/strict";

const words = (s: string) => s.split(",").map((w) => w.trim());

test("cuts at commas", () => {
  assert.«equal¦*deepEqual»(words("rice, eggs"), ["rice", "«*eggs¦ eggs»"]);
});`, 'equal asks whether it is the very same list in memory. Two lists with the same content are not. deepEqual compares what is inside.'),
];
