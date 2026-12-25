import { patch, type Call } from './patch.ts';

const token: Call = ['GET /me', undefined, { authorization: 'Bearer mango' }];
const start = (body: string, use = 'Elysia') => `
import { ${use} } from "elysia";
${body}
  .listen(process.env.PORT!);`;
export const ELYSIA = [
  patch('elysia.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', start(`
const products = new Map([[7, { id: 7, name: "Mango juice" }]]);

new Elysia()
  .get("/products/:id", ({ params, status }) => {
    const p = products.get(params.id);
    return p ?? «{ error: "not found" }¦*status(404, { error: "not found" })»;
  }«¦*, { params: t.Object({ id: t.Number() }) }»)
`, 'Elysia, t'), 'What is in the path is always text. The schema t.Number() checks it and turns it into a real number, and TypeScript knows about it as well. If it does not fit, Elysia answers with a 422 by itself.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('elysia.body', 'A new order', 'A good order gives 201, a bad one 422.', start(`
new Elysia()
  .post("/orders", ({ body, set }) => {
    «¦*set.status = 201;»
    return { id: 812, ...body };
  }, {
    «query¦*body»: t.Object({
      product: t.Number(),
      qty: t.Number(«{ maximum: 1 }¦*{ minimum: 1 }»),
    }),
  })
`, 'Elysia, t'), 'One schema does three jobs: it checks what comes in, it gives your handler the right types, and it can write the OpenAPI page. Without it, body is just whatever somebody has sent.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('elysia.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', start(`
new Elysia()
  .get("/products", ({ query }) => ({
    limit: Math.«max¦*min»(query.limit, 100),
  }), {
    query: t.Object({
      limit: t.«String¦*Numeric»(«¦*{ default: 20 }»),
    }),
  })
`, 'Elysia, t'), 'The default stands in the schema, so the handler never has to ask whether something is there. The upper limit protects your database from somebody who wants a million.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('elysia.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', start(`
new Elysia()
  «.onBeforeHandle(({ headers, status }) => { if (headers.authorization !== "Bearer mango") return status(401); })¦*»
  .get("/health", () => ({ ok: true }))
  «¦.onBeforeHandle(({ headers, status }) => { if (headers.authorization !== "Bearer mango") status(401); })¦*.onBeforeHandle(({ headers, status }) => { if (headers.authorization !== "Bearer mango") return status(401); })»
  .get("/me", () => ({ name: "Ana" }))
`), 'A hook only holds for the routes that come after it. If it returns something, that is the answer, and the handler does not run any more. Forget the return, and everybody gets in.', [['GET /health'], ['GET /me'], token]),
  patch('elysia.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', start(`
class SoldOut extends Error {
  status = «200¦*409»;
}
new Elysia()
  .onError(({ error, code, status }) => {
    if (error instanceof SoldOut) return status(error.status, { error: error.message });
    if (code === "NOT_FOUND") return status(404, { error: "no such page" });
    return status(500, { error: «String(error)¦*"something went wrong"» });
  })
  .post("/orders", () => { «return¦*throw» new SoldOut("nothing left"); })
  .get("/report", () => JSON.parse("{"))
`), 'onError catches everything that is thrown after it. Known errors get their own answer, and for all others the customer only learns that something went wrong. The details belong into your log.', [['POST /orders', {}], ['GET /report'], ['GET /nowhere']]),
  patch('elysia.inject', 'Hand it over', 'Order 1 has been shipped already, order 9 does not exist.', start(`
class Orders {
  constructor(private rows: Map<number, string>) {}
  cancel(id: number) {
    const state = this.rows.get(id);
    if (!state) return { code: 404, text: "no such order" };
    if (state === "shipped") return { code: 409, text: "too late" };
    return { code: 200, text: "cancelled" };
  }
}
new Elysia()
  .«state¦*decorate»("orders", new Orders(«new Map()¦*new Map([[1, "shipped"]])»))
  .post("/orders/:id/cancel", ({ params, orders, set }) => {
    const r = orders.cancel(«params.id¦*Number(params.id)»);
    set.status = r.code;
    return { result: r.text };
  })
`), 'decorate puts something into the context, and every handler gets it by name. state is for values that change, and lies in store. The service itself knows nothing about HTTP, so you can test it without a server.', [['POST /orders/1/cancel'], ['POST /orders/9/cancel']]),
  patch('elysia.group', 'A plugin', 'The product routes live in a file of their own. All of them begin with /products.', start(`
const products = new Elysia(«¦*{ prefix: "/products" }»)
  .get("/", () => ["rice", "eggs"])
  .get("/top", () => "rice");

new Elysia()
  «¦.get("/", products)¦*.use(products)»
  .get("/", () => "Suki")
`), 'Every Elysia instance can be plugged into another one with use. So a big API is made of small ones, each with its own prefix, its own hooks, and its own tests.', [['GET /'], ['GET /products'], ['GET /products/top']]),
  patch('elysia.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', start(`
const ask = async (x: number) => {
  await Bun.sleep(100);
  return x;
};
new Elysia()
  .get("/page", async () => {
    const start = Bun.nanoseconds();
    const [stock, price] = «[await ask(60), await ask(35)]¦[ask(60), ask(35)]¦*await Promise.all([ask(60), ask(35)])»;
    return { stock, price, fast: Bun.nanoseconds() - start < 150e6 };
  })
`), 'Bun brings a lot along by itself: Bun.sleep, Bun.file, Bun.password, a test runner and a SQLite driver. Waiting works as everywhere: two questions that have nothing to do with each other are asked at once.', [['GET /page']]),
];
