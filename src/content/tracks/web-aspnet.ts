import { patch } from './patch.ts';

const start = (body: string, services = '', types = '') => `
var builder = WebApplication.CreateBuilder(args);
${services}var app = builder.Build();
${body}
app.Run();
${types}`;
export const ASPNET = [
  patch('aspnet.route', 'One product', 'Product 7 exists, 99 does not, and abc does not even fit the route.', start(`
var products = new Dictionary<int, Product> { [7] = new(7, "Mango juice") };

app.MapGet("/products/«id¦{id}¦*{id:int}»", (int id) =>
    products.TryGetValue(id, out var p)
        ? Results.Ok(p)
        : «Results.Ok("not found")¦*Results.NotFound(new { error = "not found" })»);
`, '', '\nrecord Product(int Id, string Name);'), 'The curly brackets make a placeholder, and the name leads to the parameter. With :int the route only fits numbers, so for abc there is no such page: 404. Without it, abc fits, cannot be turned into a number, and that is a 400.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('aspnet.body', 'A new order', 'A good order gives 201 and says where it lives. A bad one gives 400.', start(`
app.MapPost("/orders", (NewOrder order) =>
{
    if (order.Qty «> 1¦*< 1»)
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["qty"] = ["must be 1 or more"],
        });
    return Results.«Ok¦*Created»(«¦*"/orders/812", »new { id = 812, order.Product, order.Qty });
});
`, '', '\nrecord NewOrder(int Product, int Qty);'), 'A record as a parameter is filled from the JSON. If qty is missing, it becomes 0, and your check catches it. Created wants the address of the new thing, and puts it into the Location header.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('aspnet.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', start(`
app.MapGet("/products", («int¦*int?» limit) =>
    new { limit = Math.«Max¦*Min»(limit «*?? 20¦», 100) });
`), 'What is not in the route comes from behind the question mark. A plain int has to be there, otherwise the answer is 400. With int? it may be missing, and ?? steps in.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('aspnet.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', start(`
async ValueTask<object?> Auth(EndpointFilterInvocationContext c, EndpointFilterDelegate next)
{
    if (c.HttpContext.Request.Headers.Authorization «==¦*!=» "Bearer mango")
        return Results.«Forbid()¦*Unauthorized()»;
    return await next(c);
}
app.MapGet("/health", () => new { ok = true })«.AddEndpointFilter(Auth)¦*»;
app.MapGet("/me", () => new { name = "Ana" })«¦*.AddEndpointFilter(Auth)»;
`), 'A filter stands right in front of an endpoint: it answers itself, or calls next. In real projects UseAuthentication and RequireAuthorization do this for you. Forbid needs that machinery as well, and without it there is only a crash.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('aspnet.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', start(`
«¦*app.UseExceptionHandler(e => e.Run(Explain));»
app.MapPost("/orders", () => { throw new SoldOut("nothing left"); });
app.MapGet("/report", () => int.Parse("many"));

async Task Explain(HttpContext c)
{
    var error = c.Features.Get<IExceptionHandlerFeature>()?.Error;
    c.Response.StatusCode = error is SoldOut ? «500¦*409» : 500;
    var text = error is «*SoldOut¦Exception» ? error.Message : "something went wrong";
    await c.Response.WriteAsJsonAsync(new { error = text });
}
`, '', '\nclass SoldOut(string why) : Exception(why);').replace('\nvar builder', '\nusing Microsoft.AspNetCore.Diagnostics;\n\nvar builder'), 'The handler stands at the very outside and catches whatever falls through. The customer learns the reason only if it is meant for him. Everything else goes into the log.', [['POST /orders', {}], ['GET /report']]),
  patch('aspnet.inject', 'How long does it live?', 'The counter has to count on from request to request: 1, 2, 3', start(`
app.MapPost("/visits", (Counter c) => new { visits = c.Next() });
`, 'builder.Services.Add«Transient¦Scoped¦*Singleton»<Counter>();\n', `
class Counter
{
    int n;
    public int Next() => «n++¦*Interlocked.Increment(ref n)»;
}`), 'Transient: a new one each time somebody asks. Scoped: one per request, which is right for a database connection. Singleton: one for all, and then many requests touch it at the same time. So count with Interlocked, not with a plain ++.', [['POST /visits'], ['POST /visits'], ['POST /visits']]),
  patch('aspnet.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', start(`
async Task<int> Ask(int x) { await Task.Delay(100); return x; }

app.MapGet("/page", async () =>
{
    var watch = System.Diagnostics.Stopwatch.StartNew();
    int[] r = «[await Ask(60), await Ask(35)]¦[Ask(60).Result, Ask(35).Result]¦*await Task.WhenAll(Ask(60), Ask(35))»;
    return new { stock = r[0], price = r[1], fast = watch.ElapsedMilliseconds < 190 };
});
`), '.Result holds on to the thread while it waits. With many customers all threads are held at some point, and nothing moves any more. WhenAll starts both and waits for both, without holding on to anything.', [['GET /page']]),
];
