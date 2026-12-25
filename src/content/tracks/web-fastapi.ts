import { patch } from './patch.ts';

const start = (use: string, body: string, more = '') => `
from fastapi import ${use}
${more}
app = FastAPI()
${body}`;
export const FASTAPI = [
  patch('fastapi.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', start('FastAPI, HTTPException', `
products = {7: {"id": 7, "name": "Mango juice"}}

@app.get("/products/«id¦*{id}»")
def one(id«¦: str¦*: int»):
    if id not in products:
        «return¦*raise» HTTPException(404, "not found")
    return products[id]
`), 'The type is not only a remark here. FastAPI reads it, turns the text into a number, and answers with a 422 if that is not possible. And an HTTPException has to be raised. If you return it, you send it out as a normal 200.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('fastapi.body', 'A new order', 'A good order gives 201, a bad one 422.', start('FastAPI', `
class NewOrder(«object¦*BaseModel»):
    product: int
    qty: int = Field(«le¦*ge»=1)

@app.post("/orders"«¦*, status_code=201»)
def create(order: NewOrder):
    return {"id": 812, **order.model_dump()}
`, 'from pydantic import BaseModel, Field\n'), 'A model says what an order looks like. Pydantic checks it before your function runs, and the answer says exactly which field is wrong. ge means "greater or equal", le "less or equal".', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('fastapi.query', 'How many per page?', '20 if nothing was asked for. More than 100 is refused.', start('FastAPI, Query', `
@app.get("/products")
def products(limit: int = Query(«100¦*20», «ge¦*le»=100)):
    return {"limit": limit}
`), 'What is not in the path comes from behind the question mark. The first value is the default, and le is the largest one that is allowed. Refusing is more honest than quietly giving less.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('fastapi.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', start('Depends, FastAPI, Header, HTTPException', `
def user(authorization: str = Header("")):
    if authorization != "Bearer mango":
        raise HTTPException(«403¦*401», "log in first")
    return {"name": "Ana"}

@app.get("/health"«, dependencies=[Depends(user)]¦*»)
def health():
    return {"ok": True}

@app.get("/me")
def me(who = Depends(«user()¦*user»)):
    return who
`), 'Depends takes the function itself, without brackets, and FastAPI calls it for every request. With brackets you call it yourself, once, when the program starts. What it returns ends up in who. What it raises ends the request.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('fastapi.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else stays a 500 that gives nothing away.', start('FastAPI, Request', `
class SoldOut(Exception):
    pass

@app.exception_handler(«ValueError¦Exception¦*SoldOut»)
async def sold_out(request: Request, e):
    return JSONResponse({"error": str(e)}, status_code=«200¦*409»)

@app.post("/orders")
def create():
    raise SoldOut("nothing left")

@app.get("/report")
def report():
    return json.loads("{")
`, 'from fastapi.responses import JSONResponse\nimport json\n'), 'The rules of the business raise errors in their own words, and one place turns them into HTTP. If you catch every Exception there, real bugs look like friendly answers, and their text goes out into the world.', [['POST /orders', {}], ['GET /report']]),
  patch('fastapi.inject', 'Hand it over', 'Order 1 has been shipped already, order 9 does not exist.', start('Depends, FastAPI, HTTPException', `
class Orders:
    def __init__(self, rows):
        self.rows = rows

    def cancel(self, id: int):
        if id not in self.rows:
            raise «HTTPException(404)¦*KeyError(id)»
        if self.rows[id] == "shipped":
            raise ValueError("too late")

def orders():
    return Orders(«[]¦*{1: "shipped"}»)

@app.post("/orders/{id}/cancel")
def cancel(id: int, service: Orders = Depends(orders)):
    try:
        service.cancel(id)
    except KeyError:
        raise HTTPException(404, "no such order")
    except ValueError as e:
        raise HTTPException(409, str(e))
`), 'The service knows orders, not HTTP. The route translates. And because the service comes in through Depends, a test can hand in another one: app.dependency_overrides[orders] = ...', [['POST /orders/1/cancel'], ['POST /orders/9/cancel']]),
  patch('fastapi.wait', 'Do not block the others', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', start('FastAPI', `
async def ask(x):
    «time.sleep(0.1)¦*await asyncio.sleep(0.1)»
    return x

@app.get("/page")
async def page():
    start = time.perf_counter()
    stock, price = «await ask(60), await ask(35)¦*await asyncio.gather(ask(60), ask(35))»
    return {"stock": stock, "price": price, "fast": time.perf_counter() - start < 0.15}
`, 'import asyncio, time\n'), 'Inside of async def you may only wait with await. A single time.sleep, or a database driver of the old kind, stops everybody. If you need such a thing, write a plain def: FastAPI then runs it in a thread of its own.', [['GET /page']]),
];
