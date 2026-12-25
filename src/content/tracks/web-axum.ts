import { patch } from './patch.ts';

const main = (router: string) => `
#[tokio::main]
async fn main() {
    let app = ${router};
    let port = std::env::var("PORT").unwrap();
    let l = tokio::net::TcpListener::bind(format!("127.0.0.1:{port}")).await.unwrap();
    axum::serve(l, app).await.unwrap();
}`;
export const AXUM = [
  patch('axum.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', `
use axum::{extract::Path, http::StatusCode, routing::get, Json, Router};
use serde_json::{json, Value};

async fn one(«id: u32¦*Path(id): Path<u32>») -> Result<Json<Value>, StatusCode> {
    match id {
        7 => Ok(Json(json!({ "id": 7, "name": "Mango juice" }))),
        _ => «Ok(Json(json!("not found")))¦*Err(StatusCode::NOT_FOUND)»,
    }
}
${main('Router::new().route("/products/«*{id}¦id»", get(one))')}`, 'The parameters of a handler are extractors: each one says in its type where it comes from. If abc does not fit u32, Axum answers with a 400, and your function does not even run. And a Result says that it can go two ways.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('axum.body', 'A new order', 'A good order gives 201. One without a quantity, or with a negative one, gives 422.', `
use axum::{http::StatusCode, routing::post, Json, Router};
use serde::{Deserialize, Serialize};

#[derive(«Serialize¦*Serialize, Deserialize»)]
struct NewOrder {
    product: u32,
    qty: «i32¦Option<u32>¦*u32»,
}

async fn create(Json(order): Json<NewOrder>) -> (StatusCode, Json<NewOrder>) {
    (StatusCode::«OK¦*CREATED», Json(order))
}
${main('Router::new().route("/orders", post(create))')}`, 'Serde reads the JSON into the struct, and the types are the rules. u32 has no negative numbers, so -1 is refused by itself. With Option it may be missing, and that is not what you want here.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('axum.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', `
use axum::{extract::Query, routing::get, Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
struct Page {
    limit: «u32¦*Option<u32>»,
}

async fn list(Query(page): Query<Page>) -> Json<Value> {
    let limit = page.limit«¦.unwrap()¦*.unwrap_or(20)».«max¦*min»(100);
    Json(json!({ "limit": limit }))
}
${main('Router::new().route("/products", get(list))')}`, 'If it may be missing, say so in the type: Option. unwrap would crash the request as soon as somebody leaves it out. unwrap_or gives you the default.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('axum.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', `
use axum::{extract::Request, http::StatusCode, middleware::{from_fn, Next}, response::Response, routing::get, Router};

async fn auth(req: Request, next: Next) -> Result<Response, StatusCode> {
    let token = req.headers().get("authorization").and_then(|v| v.to_str().ok());
    if token «==¦*!=» Some("Bearer mango") {
        return Err(StatusCode::UNAUTHORIZED);
    }
    Ok(next.run(req).await)
}
${main(`Router::new()
        «.route("/health", get(|| async { "ok" }))¦*»
        .route("/me", get(|| async { "Ana" }))
        «¦*.layer(from_fn(auth))»
        «¦*.route("/health", get(|| async { "ok" }))»`)}`, 'layer wraps everything that was added before it. What comes after it stays open. That is the other way round than in Express, and a popular way to leave a door open.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('axum.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', `
use axum::{http::StatusCode, response::{IntoResponse, Response}, routing::get, Router};

enum Problem {
    SoldOut,
    Broken(String),
}
impl IntoResponse for Problem {
    fn into_response(self) -> Response {
        match self {
            Problem::SoldOut => (StatusCode::«OK¦*CONFLICT», "nothing left").into_response(),
            «Problem::Broken(why) => (StatusCode::INTERNAL_SERVER_ERROR, why).into_response(),¦*Problem::Broken(_) => (StatusCode::INTERNAL_SERVER_ERROR, "something went wrong").into_response(),»
        }
    }
}
impl From<std::num::ParseIntError> for Problem {
    fn from(e: std::num::ParseIntError) -> Self { Problem::Broken(e.to_string()) }
}
async fn order() -> Result<String, Problem> { Err(Problem::SoldOut) }
async fn report() -> Result<String, Problem> {
    let n: u32 = "many".parse()«.unwrap()¦*?»;
    Ok(n.to_string())
}
${main('Router::new().route("/order", get(order)).route("/report", get(report))')}`, 'One enum lists everything that can go wrong, and one place says what HTTP makes of it. With From, the question mark turns foreign errors into yours. unwrap would break the connection instead of answering.', [['GET /order'], ['GET /report']]),
  patch('axum.state', 'What all of them share', 'The counter has to count on from request to request: 1, 2, 3', `
use axum::{extract::State, routing::post, Router};
use std::sync::{Arc, Mutex};

type Visits = Arc<Mutex<u32>>;

async fn visit(State(visits): State<Visits>) -> String {
    let mut n = visits.lock().unwrap();
    *n += 1;
    n.to_string()
}
${main(`Router::new()
        .route("/visits", post(visit))
        «¦*.with_state(Visits::default())»`)}`, 'Handlers run at the same time, on several threads. So what they share needs an Arc, so that everybody can own it, and a Mutex, so that only one changes it. And if you forget to hand it over, the compiler says so, not your customers.', [['POST /visits'], ['POST /visits'], ['POST /visits']]),
  patch('axum.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', `
use axum::{routing::get, Json, Router};
use serde_json::{json, Value};
use std::time::{Duration, Instant};

async fn ask(x: u32) -> u32 {
    «std::thread::sleep(Duration::from_millis(100));¦*tokio::time::sleep(Duration::from_millis(100)).await;»
    x
}
async fn page() -> Json<Value> {
    let start = Instant::now();
    let (stock, price) = «(ask(60).await, ask(35).await)¦*tokio::join!(ask(60), ask(35))»;
    Json(json!({ "stock": stock, "price": price, "fast": start.elapsed().as_millis() < 150 }))
}
${main('Router::new().route("/page", get(page))')}`, 'Futures in Rust do nothing until somebody awaits them. join! drives both at once. thread::sleep holds the whole worker thread, and no other request can use it meanwhile.', [['GET /page']]),
];
