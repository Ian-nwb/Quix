import { patch } from './patch.ts';

const php = (use: string[], body: string) => `
<?php
${[...use, 'Illuminate\\Support\\Facades\\Route'].sort().map((u) => `use ${u};`).join('\n')}
${body}`;
export const LARAVEL = [
  patch('laravel.route', 'One product', 'Product 7 exists, 99 and abc do not.', php([], `
Route::get('/products/«:id¦*{id}»', function (int $id) {
    $products = [7 => ['id' => 7, 'name' => 'Mango juice']];
    return $products[$id] ?? «'not found'¦*abort(404, 'not found')»;
})«¦*->whereNumber('id')»;`), 'Laravel turns arrays into JSON by itself. abort throws an exception that becomes the right answer. With whereNumber the route only fits numbers. Without it, abc fits, cannot be an int, and that is a 500.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('laravel.body', 'A new order', 'A good order gives 201, a bad one 422.', php(['Illuminate\\Http\\Request'], `
Route::post('/orders', function (Request $request) {
    $order = $request->validate([
        'product' => 'required|integer',
        'qty' => '«integer¦min:1¦*required|integer|min:1»',
    ]);
    return «$order¦*response()->json(['id' => 812] + $order, 201)»;
});`), 'validate gives back only the fields that you have named. If something does not fit, it stops here and answers with 422 and a message for each field. Without "required" a missing field is fine.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('laravel.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', php(['Illuminate\\Http\\Request'], `
Route::get('/products', function (Request $request) {
    $wanted = $request->integer('limit'«¦*, 20»);
    return ['limit' => «max¦*min»($wanted, 100)];
});`), 'integer turns the text into a number, and takes the second value if nothing is there. The upper limit protects your database from somebody who wants a million.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('laravel.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', php(['Illuminate\\Http\\Request'], `
class LoggedIn {
    public function handle(Request $request, Closure $next) {
        if ($request->bearerToken() !== 'mango')
            «¦*return» response()->json(['error' => 'log in first'], 401);
        return «$next¦*$next($request)»;
    }
}
Route::get('/health', fn () => ['ok' => true])«->middleware(LoggedIn::class)¦*»;
Route::get('/me', fn () => ['name' => 'Ana'])«¦*->middleware(LoggedIn::class)»;`), 'A middleware gets the request and the rest of the way, $next. Either it gives back an answer of its own, or that of $next($request). Making an answer without return does nothing at all.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('laravel.error', 'Errors that explain themselves', 'Sold out is a 409 with the reason. Everything else stays a 500 that gives nothing away.', php([], `
class SoldOut extends Exception {
    public function «report¦*render»() {
        return response()->json(['error' => $this->getMessage()], «200¦*409»);
    }
}
Route::post('/orders', function () {
    «return¦*throw» new SoldOut('nothing left');
});
Route::get('/report', fn () => intdiv(1, 0));`), 'If an exception has a render method, Laravel uses it for the answer. report is for the log. With APP_DEBUG=true a 500 shows your code to everybody, so switch it off in production.', [['POST /orders', {}], ['GET /report']]),
  patch('laravel.eager', 'Four queries, or two?', 'Three orders with the names of their customers. Two queries are enough.', php(['App\\Shop', 'App\\Order', 'Illuminate\\Support\\Facades\\DB'], `
Route::get('/orders', function () {
    Shop::fill();
    $queries = 0;
    DB::listen(function () use (&$queries) { $queries++; });

    $orders = Order::«all()¦with('name')->get()¦*with('customer')->get()»;
    $names = $orders->map(fn ($o) => $o->customer->name);

    return ['names' => $names, 'queries' => $queries];
});`), '$o->customer looks like a property, but each time it is a new query, if nobody has loaded the customers before. with loads them all at once. Model::preventLazyLoading() in development shows you every place where you have forgotten it.', [['GET /orders']]),
  patch('laravel.inject', 'Ask for it by its type', '600 pesos ship free, 300 cost 40.', php([], `
interface Fees { public function fee(int $total): int; }

class Normal implements Fees {
    public function fee(int $total): int { return $total «<¦*>=» 500 ? 0 : 40; }
}
«¦*app()->bind(Fees::class, Normal::class);»

Route::get('/fee/{total}', fn (int $total, Fees $fees) => ['fee' => $fees->fee($total)]);`), 'You write down the type, and the container hands you the thing. For a class it finds out by itself how to make it. For an interface you have to say which one to take. In a real project this line is in a service provider, and a test can put another one in its place.', [['GET /fee/600'], ['GET /fee/300']]),
];
