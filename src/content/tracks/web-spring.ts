import { patch } from './patch.ts';

const app = (imports: string[], body: string) => `
package shop;

${imports.sort().map((i) => `import ${i};`).join('\n')}
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.*;
${body}
@SpringBootApplication
public class Shop {
  public static void main(String[] args) { SpringApplication.run(Shop.class, args); }
}`;
export const SPRING = [
  patch('spring.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', app(['java.util.Map', 'org.springframework.http.HttpStatus', 'org.springframework.web.server.ResponseStatusException', 'org.springframework.stereotype.Controller'], `
record Product(int id, String name) {}

@«Controller¦*RestController»
class Products {
  Map<Integer, Product> all = Map.of(7, new Product(7, "Mango juice"));

  @GetMapping("/products/{id}")
  Product one(«int id¦@RequestParam int id¦*@PathVariable int id») {
    var p = all.get(id);
    if (p == null) «return null¦*throw new ResponseStatusException(HttpStatus.NOT_FOUND)»;
    return p;
  }
}
`), '@RestController: what a method returns becomes JSON. With a plain @Controller Spring looks for a page with that name. @PathVariable reads from the path, @RequestParam from behind the question mark. And returning null is a friendly 200 with nothing in it.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('spring.body', 'A new order', 'A good order gives 201, a bad one 400.', app(['jakarta.validation.Valid', 'jakarta.validation.constraints.*', 'org.springframework.http.HttpStatus'], `
record NewOrder(@NotNull Integer product, «¦*@Min(1)» int qty) {}
record Order(int id, int product, int qty) {}

@RestController
class Orders {
  @PostMapping("/orders")
  «¦*@ResponseStatus(HttpStatus.CREATED)»
  Order create(«¦*@Valid» @RequestBody NewOrder o) {
    return new Order(812, o.product(), o.qty());
  }
}
`), 'The rules stand in the record, but nobody looks at them without @Valid. That is easy to miss, because everything compiles and works, until somebody orders minus one.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('spring.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', app([], `
record Page(int limit) {}

@RestController
class Products {
  @GetMapping("/products")
  Page list(«@RequestParam¦@PathVariable¦*@RequestParam(defaultValue = "20")» int limit) {
    return new Page(Math.«max¦*min»(limit, 100));
  }
}
`), '@RequestParam has to be there, or the answer is 400. With a default value it may be missing. The upper limit protects your database from somebody who wants a million.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('spring.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', app(['jakarta.servlet.http.*', 'org.springframework.context.annotation.Configuration', 'org.springframework.web.servlet.HandlerInterceptor', 'org.springframework.web.servlet.config.annotation.*'], `
class Auth implements HandlerInterceptor {
  public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object h) {
    if ("Bearer mango".equals(req.getHeader("Authorization"))) return true;
    res.setStatus(«403¦*401»);
    return «true¦*false»;
  }
}
«¦*@Configuration»
class Web implements WebMvcConfigurer {
  public void addInterceptors(InterceptorRegistry r) {
    r.addInterceptor(new Auth()).addPathPatterns("«/**¦*/me»");
  }
}
@RestController
class Site {
  @GetMapping("/health") String health() { return "ok"; }
  @GetMapping("/me") String me() { return "Ana"; }
}
`), 'preHandle runs before the controller. false means: stop here, the answer is finished. In real projects Spring Security does this, and it works the same way: a chain of filters in front of everything. Without @Configuration Spring never sees the class, and all doors are open.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('spring.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else stays a 500 that gives nothing away.', app(['org.springframework.http.HttpStatus', 'org.springframework.stereotype.Component'], `
class SoldOut extends RuntimeException {
  SoldOut(String why) { super(why); }
}
record Problem(String error) {}

@«Component¦*RestControllerAdvice»
class Explain {
  @ExceptionHandler(«RuntimeException¦*SoldOut».class)
  @ResponseStatus(HttpStatus.«OK¦*CONFLICT»)
  Problem soldOut(RuntimeException e) { return new Problem(e.getMessage()); }
}
@RestController
class Site {
  @PostMapping("/orders") String order() { throw new SoldOut("nothing left"); }
  @GetMapping("/report") int report() { return Integer.parseInt("many"); }
}
`), 'The service throws exceptions in the words of the business. The advice stands around all controllers and turns them into HTTP. Catch only what you know. If you catch every RuntimeException, your real bugs look like a friendly 409.', [['POST /orders', {}], ['GET /report']]),
  patch('spring.inject', 'Who makes the service?', 'It should find order 1.', app(['org.springframework.stereotype.*'], `
record Order(int id, String state) {}

«¦*@Repository»
class OrderRepo {
  Order find(int id) { return new Order(id, "new"); }
}
«¦*@Service»
class OrderService {
  private final OrderRepo repo;
  OrderService(OrderRepo repo) { this.repo = repo; }
  Order first() { return repo.find(1); }
}
@RestController
class Orders {
  private final OrderService service;
  Orders(OrderService service) { this.service = service; }

  @GetMapping("/orders") Order first() { return service.first(); }
}
`), 'You never write new for these. At the start Spring looks for all classes with a mark, makes one of each, and hands them to the constructors that ask for them. If a mark is missing, it does not even start, and the message says what it was looking for.', [['GET /orders']]),
  patch('spring.shared', 'One for all', 'Add up 1 + 2 + 3. It should be 6, for everybody and every time.', app([], `
@RestController
class Calculator {
  «private int sum = 0;¦*»

  @GetMapping("/sum/{n}")
  String sum(@PathVariable int n) {
    «¦*int sum = 0;»
    for (int i = 1; i <= n; i++) sum += i;
    return "sum " + sum;
  }
}
`), 'There is only one single controller, and all requests share it. So a field is shared by all your customers. What belongs to one request stays in local variables. Fields are only for things that never change, like the service.', [['GET /sum/3'], ['GET /sum/3'], ['GET /sum/3']]),
  patch('spring.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', app(['java.util.concurrent.*'], `
record Page(int stock, int price, boolean fast) {}

@RestController
class Site {
  @GetMapping("/page")
  Page page() throws Exception {
    long start = System.nanoTime();
    try (var pool = Executors.«newSingleThreadExecutor¦*newVirtualThreadPerTaskExecutor»()) {
      var stock = pool.submit(() -> ask(60));
      var price = pool.submit(() -> ask(35));
      int a = «stock.resultNow()¦*stock.get()», b = price.get();
      return new Page(a, b, System.nanoTime() - start < 170_000_000);
    }
  }
  static int ask(int x) throws Exception { Thread.sleep(100); return x; }
}
`), 'Virtual threads cost hardly anything, so take a new one for each question. get waits for the answer, resultNow insists that it is already there. With spring.threads.virtual.enabled=true every request runs on one of them, too.', [['GET /page']]),
];
