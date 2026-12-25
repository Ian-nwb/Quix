import { patch, type Call } from './patch.ts';

const start = (body: string) => `
import express from "express";
const app = express();
${body}
app.listen(process.env.PORT);`;
const order: Call[] = [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]];
export const EXPRESS = [
  patch('express.route', 'One product', 'Product 7 exists, 99 does not.', start(`
const products = new Map([[7, { id: 7, name: "Mango juice" }]]);

app.get("/products«¦*/:id»", (req, res) => {
  const p = products.get(«req.params.id¦req.query.id¦*Number(req.params.id)»);
  if (!p) return res.status(«200¦*404»).json({ error: "not found" });
  res.json(p);
});
`), 'The colon makes a placeholder, and its value is in req.params. It is always text, "7" and not 7. So turn it into a number before you look for it.', [['GET /products/7'], ['GET /products/99']]),
  patch('express.body', 'A new order', 'A good order gives 201, a bad one 422.', start(`
«¦*app.use(express.json());»

app.post("/orders", (req, res) => {
  const { product, qty } = req.body ?? {};
  if (!product || «qty < 1¦*!(qty >= 1)») {
    return res.status(«500¦*422»).json({ error: "qty must be 1 or more" });
  }
  res.status(«200¦*201»).json({ id: 812, product, qty });
});
`), 'Express does not read the body by itself. Without express.json() it stays empty. And qty < 1 has a hole: if there is no quantity at all, undefined < 1 is false, and the order slips through. So ask for what you want, and turn it around.', order),
  patch('express.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', start(`
app.get("/products", (req, res) => {
  const wanted = Number(req.query.limit «&&¦*??» 20);
  const limit = Math.«max¦*min»(wanted, 100);
  res.json({ limit });
});
`), 'Everything behind the question mark is in req.query, as text or not at all. The upper limit protects your database from somebody who asks for a million.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('express.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', start(`
const auth = (req, res, next) => {
  if (req.get("authorization") !== "Bearer mango")
    «*return¦» res.status(401).json({ error: "log in first" });
  «¦*next();»
};
«app.use(auth);¦*»
app.get("/health", (req, res) => res.json({ ok: true }));
«¦*app.use(auth);»
app.get("/me", (req, res) => res.json({ name: "Ana" }));
`), 'Middleware runs in the order in which it stands there. Whatever comes before app.use(auth) is open. And each one has to do exactly one of two things: answer, or call next(). If it does neither, the customer waits for ever.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('express.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', start(`
class SoldOut extends Error {
  status = 409;
}
app.post("/orders", async () => {
  throw new SoldOut("nothing left");
});
app.get("/report", () => JSON.parse("{"));

app.use((err, req, res«¦*, next») => {
  const status = err.status ?? 500;
  const error = status === 500 ? «err.stack¦*"something went wrong"» : err.message;
  res.status(status).json({ error });
});
`), 'Express recognizes an error handler by its four parameters, even if you do not need the last one. Since version 5 it also catches errors from async functions. The details belong into your log, not into the answer.', [['POST /orders', {}], ['GET /report']]),
  patch('express.layers', 'The service knows no HTTP', 'Order 1 has been shipped already, order 9 does not exist.', start(`
class Problem extends Error {
  constructor(status, text) { super(text); this.status = status; }
}
class Orders {
  constructor(repo) { this.repo = repo; }
  cancel(id) {
    const order = this.repo.get(id);
    if (!order) «return res.sendStatus(404)¦*throw new Problem(404, "no such order")»;
    if (order.state === "shipped") throw new Problem(409, "too late");
    return { ...order, state: "cancelled" };
  }
}
const orders = new Orders(«¦Map¦*new Map([[1, { id: 1, state: "shipped" }]])»);

app.post("/orders/:id/cancel", (req, res) => res.json(orders.cancel(Number(req.params.id))));
app.use((e, req, res, next) => res.status(e.status ?? 500).json({ error: e.message }));
`), 'The service gets handed what it needs, here a Map in place of a database. So you can test it without a server. And it says what is wrong in its own words. It does not know res, and it should not.', [['POST /orders/1/cancel'], ['POST /orders/9/cancel']]),
  patch('express.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', start(`
const ask = (x) => new Promise((ok) => setTimeout(() => ok(x), 100));

app.get("/page", async (req, res) => {
  const start = Date.now();
  const [stock, price] = «[await ask(60), await ask(35)]¦[ask(60), ask(35)]¦*await Promise.all([ask(60), ask(35)])»;
  res.json({ stock, price, fast: Date.now() - start < 150 });
});
`), 'If two questions have nothing to do with each other, ask both at once. And if you forget await altogether, you send promises, and in JSON they are only empty brackets.', [['GET /page']]),
];
