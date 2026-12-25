import { patch } from './patch.ts';

const main = (app: string, before = '', workers = 1) => `
#[actix_web::main]
async fn main() -> std::io::Result<()> {
    let port: u16 = std::env::var("PORT").unwrap().parse().unwrap();${before}
    HttpServer::new(move || {
        ${app}
    })
    .workers(${workers}).bind(("127.0.0.1", port))?.run().await
}`;
export const ACTIX = [
  patch('actix.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', `
use actix_web::{get, web, App, HttpResponse, HttpServer, Responder};
use serde_json::json;

#[get("/products/«id¦*{id}»")]
async fn one(id: web::Path<«String¦*u32»>) -> impl Responder {
    match id.to_string().as_str() {
        "7" => HttpResponse::Ok().json(json!({ "id": 7, "name": "Mango juice" })),
        _ => HttpResponse::«Ok¦*NotFound»().json(json!({ "error": "not found" })),
    }
}
${main('App::new().service(one)').replace('App::new().service(one)', 'App::new().app_data(web::PathConfig::default().error_handler(|e, _| actix_web::error::ErrorBadRequest(e))).service(one)')}`, 'The type in web::Path is the check. If abc does not fit u32, your function does not run at all. Without a PathConfig Actix answers with a 404 then, here it is a 400.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('actix.body', 'A new order', 'A good order gives 201. One without a quantity, or with a negative one, gives 400.', `
use actix_web::{post, web, App, HttpResponse, HttpServer, Responder};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
struct NewOrder {
    product: u32,
    «#[serde(default)]¦*»
    qty: «i32¦*u32»,
}

#[post("/orders")]
async fn create(order: web::«Query¦*Json»<NewOrder>) -> impl Responder {
    HttpResponse::Created().json(&*order)
}
${main('App::new().service(create)')}`, 'web::Json reads the body, web::Query reads what is behind the question mark. The types are the rules: u32 has no negative numbers. With serde(default) a missing quantity would quietly become 0.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('actix.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', `
use actix_web::{get, web, App, HttpServer, Responder};
use serde::Deserialize;
use serde_json::json;

#[derive(Deserialize)]
struct Page {
    limit: «u32¦*Option<u32>»,
}

#[get("/products")]
async fn list(page: web::Query<Page>) -> impl Responder {
    let limit = page.limit«¦.unwrap()¦*.unwrap_or(20)».«max¦*min»(100);
    web::Json(json!({ "limit": limit }))
}
${main('App::new().service(list)')}`, 'If it may be missing, say so in the type: Option. unwrap would crash the request as soon as somebody leaves it out. unwrap_or gives you the default.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('actix.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', `
use actix_web::{body::MessageBody, dev::{ServiceRequest, ServiceResponse}, error, middleware::{from_fn, Next}, web, App, Error, HttpServer};

async fn auth(req: ServiceRequest, next: Next<impl MessageBody>) -> Result<ServiceResponse<impl MessageBody>, Error> {
    let token = req.headers().get("authorization").and_then(|v| v.to_str().ok());
    if token «==¦*!=» Some("Bearer mango") {
        return Err(error::«ErrorForbidden¦*ErrorUnauthorized»("log in first"));
    }
    next.call(req).await
}
${main(`App::new()
            «.wrap(from_fn(auth))¦*»
            .route("/health", web::get().to(|| async { "ok" }))
            .service(web::scope("")
                «¦*.wrap(from_fn(auth))»
                .route("/me", web::get().to(|| async { "Ana" })))`)}`, 'wrap on the App holds for everything, no matter where it stands. If only a part needs protection, put that part into a scope and wrap the scope.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('actix.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', `
use actix_web::{get, http::StatusCode, App, HttpResponse, HttpServer, ResponseError};
use std::fmt;

#[derive(Debug)]
enum Problem {
    SoldOut,
    Broken(String),
}
impl fmt::Display for Problem {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Problem::SoldOut => write!(f, "nothing left"),
            Problem::Broken(«why¦*_») => write!(f, "{}", «why¦*"something went wrong"»),
        }
    }
}
impl ResponseError for Problem {
    fn status_code(&self) -> StatusCode {
        match self {
            Problem::SoldOut => StatusCode::«OK¦*CONFLICT»,
            Problem::Broken(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}
#[get("/order")]
async fn order() -> Result<HttpResponse, Problem> { Err(Problem::SoldOut) }
#[get("/report")]
async fn report() -> Result<HttpResponse, Problem> {
    let n: u32 = "many".parse().map_err(|e: std::num::ParseIntError| Problem::Broken(e.to_string()))?;
    Ok(HttpResponse::Ok().body(n.to_string()))
}
${main('App::new().service(order).service(report)')}`, 'One enum lists everything that can go wrong. ResponseError says which status belongs to it, and Display what the customer gets to read. So the details of Broken stay inside.', [['GET /order'], ['GET /report']]),
  patch('actix.state', 'One counter, or one for each worker?', 'Four workers, one counter. It should count 1, 2, 3, 4', `
use actix_web::{post, web, App, HttpServer};
use std::sync::Mutex;

#[post("/visits")]
async fn visit(n: web::Data<Mutex<u32>>) -> String {
    let mut n = n.lock().unwrap();
    *n += 1;
    n.to_string()
}
${main('App::new()«.app_data(web::Data::new(Mutex::new(0u32)))¦¦*.app_data(visits.clone())».service(visit)', '\n    let visits = web::Data::new(Mutex::new(0u32));', 4)}`, 'The function inside HttpServer::new runs once for every worker. What you make in there exists four times, and each worker counts for itself. So make it outside and hand in a clone. That only copies the pointer.', [['POST /visits'], ['POST /visits'], ['POST /visits'], ['POST /visits']]),
  patch('actix.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', `
use actix_web::{get, rt::time::sleep, web, App, HttpServer, Responder};
use serde_json::json;
use std::time::{Duration, Instant};

async fn ask(x: u32) -> u32 {
    «std::thread::sleep(Duration::from_millis(100));¦*sleep(Duration::from_millis(100)).await;»
    x
}
#[get("/page")]
async fn page() -> impl Responder {
    let start = Instant::now();
    let (stock, price) = «(ask(60).await, ask(35).await)¦*futures::join!(ask(60), ask(35))»;
    web::Json(json!({ "stock": stock, "price": price, "fast": start.elapsed().as_millis() < 150 }))
}
${main('App::new().service(page)')}`, 'Every worker of Actix is one thread that looks after many requests. thread::sleep, or a long calculation, stops all of them. Heavy work belongs into web::block.', [['GET /page']]),
];
