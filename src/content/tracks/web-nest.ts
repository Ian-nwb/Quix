import { patch } from './patch.ts';

const start = (use: string, body: string, module: string, more = '') => `
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ${use}, Module } from "@nestjs/common";
${body}
@Module({ ${module} })
class Shop {}

NestFactory.create(Shop, { logger: ["error"] })
  .then((app) => ${more ? `${more}\n  .then((app) => ` : ''}app.listen(process.env.PORT!));`;
export const NEST = [
  patch('nest.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', start('Controller, Get, Param, ParseIntPipe, NotFoundException', `
const products = new Map([[7, { id: 7, name: "Mango juice" }]]);

@Controller("products")
class Products {
  @Get("«id¦*:id»")
  one(@Param("id"«¦*, ParseIntPipe») id: number) {
    const p = products.get(id);
    if (!p) «return¦*throw» new NotFoundException();
    return p;
  }
}
`, 'controllers: [Products]'), 'The type number is only a promise to the compiler. At runtime it is still the text "7". The ParseIntPipe really turns it into a number, and answers with a 400 if it cannot. In Nest you throw errors, you do not return them.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('nest.body', 'A new order', 'A good order gives 201. A bad quantity gives 400. And nobody may smuggle in a role.', start('Body, Controller, Post, ValidationPipe', `
import { IsInt, Min } from "class-validator";

class NewOrder {
  «¦*@IsInt()» «¦*@Min(1)»
  qty: number;
}
@Controller("orders")
class Orders {
  @Post()
  create(@Body() order: «any¦*NewOrder») {
    return { id: 812, ...order };
  }
}
`, 'controllers: [Orders]', 'app.useGlobalPipes(new ValidationPipe({ whitelist: true })) && app)').replace('.then((app) => app.useGlobalPipes', '.then((app) => app.useGlobalPipes'), 'The class describes what may come in, and the ValidationPipe checks it before your method runs. With any it has nothing to check. whitelist throws out all fields that are not described.', [['POST /orders', { qty: 2, role: 'admin' }], ['POST /orders', { qty: -1 }], ['POST /orders', { qty: 'two' }]]),
  patch('nest.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', start('Controller, Get, Query, DefaultValuePipe, ParseIntPipe', `
@Controller("products")
class Products {
  @Get()
  list(@Query("limit", «ParseIntPipe, new DefaultValuePipe(20)¦*new DefaultValuePipe(20), ParseIntPipe») limit: number) {
    return { limit: Math.«max¦*min»(limit, 100) };
  }
}
`, 'controllers: [Products]'), 'Pipes run from left to right. First fill in what is missing, then turn it into a number. The other way round, the ParseIntPipe complains because there is nothing.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('nest.guard', 'Who may come in?', '/health is open for everybody. /me needs the token, and without it the answer is 401.', start('CanActivate, Controller, ExecutionContext, Get, UnauthorizedException, UseGuards', `
class Auth implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const token = ctx.switchToHttp().getRequest().headers.authorization;
    if (token !== "Bearer mango") «return false¦return true¦*throw new UnauthorizedException()»;
    return true;
  }
}
«@UseGuards(Auth)¦*»
@Controller()
class Site {
  @Get("health") health() { return { ok: true }; }

  «¦*@UseGuards(Auth)»
  @Get("me") me() { return { name: "Ana" }; }
}
`, 'controllers: [Site]'), 'A guard says yes or no before the method runs. A plain false becomes a 403: "I know you, and you may not." If somebody is not logged in at all, throw the 401 yourself. Above the class it holds for all methods, above a method only for this one.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('nest.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else stays a 500 that gives nothing away.', start('ArgumentsHost, Catch, Controller, ExceptionFilter, Get, Post, UseFilters', `
class SoldOut extends Error {}

@Catch(«¦*SoldOut»)
class SoldOutFilter implements ExceptionFilter {
  catch(e: SoldOut, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    res.status(«200¦*409»).json({ error: e.message });
  }
}
@Controller()
@UseFilters(SoldOutFilter)
class Site {
  @Post("orders") create() { throw new SoldOut("nothing left"); }
  @Get("report") report() { return JSON.parse("{"); }
}
`, 'controllers: [Site]'), 'The service throws errors in the words of the business, and a filter turns them into HTTP. With empty brackets the filter catches everything, real bugs as well, and sends their text out into the world.', [['POST /orders', {}], ['GET /report']]),
  patch('nest.inject', 'Who makes the service?', 'It should find order 1.', start('Controller, Get, Injectable', `
@Injectable()
class OrderRepo {
  find(id: number) { return { id, state: "new" }; }
}
«¦*@Injectable()»
class OrderService {
  constructor(private repo: OrderRepo) {}
  first() { return this.repo.find(1); }
}
@Controller("orders")
class Orders {
  constructor(private service: OrderService) {}
  @Get() first() { return this.service.first(); }
}
`, 'controllers: [Orders], providers: [«OrderService¦OrderRepo¦*OrderService, OrderRepo»]'), 'You never write new. Nest reads the types in the constructor, makes everything that is needed, and hands it over. For that every class needs a decorator, or its types are lost, and it has to stand in providers. Forget one there, and the error says exactly which one is missing.', [['GET /orders']]),
  patch('nest.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', start('Controller, Get', `
const ask = (x: number) => new Promise<number>((ok) => setTimeout(() => ok(x), 100));

@Controller("page")
class Page {
  @Get()
  async show() {
    const start = Date.now();
    const [stock, price] = «[await ask(60), await ask(35)]¦[ask(60), ask(35)]¦*await Promise.all([ask(60), ask(35)])»;
    return { stock, price, fast: Date.now() - start < 150 };
  }
}
`, 'controllers: [Page]'), 'Nest waits for the promise that your method returns, but not for promises hidden inside of an object. Those become empty brackets.', [['GET /page']]),
];
