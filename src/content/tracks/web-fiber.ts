import { patch } from './patch.ts';

const main = (imports: string[], body: string, before = '', config = '') => `
package main

import (
${[...imports, 'os'].sort().map((i) => `\t"${i}"`).join('\n')}

	"github.com/gofiber/fiber/v3"
)
${before}
func main() {
	app := fiber.New(${config})
${body}
	app.Listen("127.0.0.1:" + os.Getenv("PORT"))
}`;
export const FIBER = [
  patch('fiber.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', main(['strconv'], `	products := map[int]string{7: "Mango juice"}

	app.Get("/products/«{id}¦*:id»", func(c fiber.Ctx) error {
		id, err := strconv.Atoi(c.«Query¦*Params»("id"))
		if err != nil {
			return c.Status(400).JSON(fiber.Map{"error": "not a number"})
		}
		name, ok := products[id]
		if !ok {
			«c.SendStatus(404)¦*return c.Status(404).JSON(fiber.Map{"error": "not found"})»
		}
		return c.JSON(fiber.Map{"id": id, "name": name})
	})`), 'It looks like Express, and that is on purpose. The big difference: every handler gives back an error. With return in front of each answer you cannot forget to stop.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('fiber.body', 'A new order', 'A good order gives 201, a bad one 422.', main([], `	app.Post("/orders", func(c fiber.Ctx) error {
		var o NewOrder
		if err := c.Bind().Body(«o¦*&o»); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": "cannot read it"})
		}
		if o.Product == 0 || o.Qty «> 1¦*< 1» {
			return c.Status(422).JSON(fiber.Map{"error": "qty must be 1 or more"})
		}
		return c.«JSON¦*Status(201).JSON»(fiber.Map{"id": 812, "qty": o.Qty})
	})`, `
type NewOrder struct {
	Product int \`json:"product"\`
	Qty     int \`json:"qty"\`
}
`), 'Bind fills the struct, and for that it needs the address. What is missing stays at 0, so your check catches it. For bigger structs you can plug in a validator and write the rules into the tags.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('fiber.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', main([], `	app.Get("/products", func(c fiber.Ctx) error {
		limit := fiber.Query[«string¦*int»](c, "limit"«¦*, 20»)
		return c.JSON(fiber.Map{"limit": «max¦*min»(limit, 100)})
	})`), 'The type in the square brackets says what you want to have, and Fiber turns the text into it. The last value steps in if it is missing or makes no sense.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('fiber.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', main([], `	auth := func(c fiber.Ctx) error {
		if c.Get("Authorization") != "Bearer mango" {
			«¦*return» c.Status(401).JSON(fiber.Map{"error": "log in first"})
		}
		return «nil¦*c.Next()»
	}
	«app.Use(auth)¦*»
	app.Get("/health", func(c fiber.Ctx) error { return c.JSON(fiber.Map{"ok": true}) })
	«¦*app.Use(auth)»
	app.Get("/me", func(c fiber.Ctx) error { return c.JSON(fiber.Map{"name": "Ana"}) })`), 'c.Next goes on to the next one. If you return nil without calling it, the request ends right here with an empty 200. And without return in front of the 401 it simply goes on, and everybody gets in.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('fiber.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', main(['errors', 'strconv'], `	app.Post("/orders", func(c fiber.Ctx) error {
		return «errors.New("nothing left")¦*fiber.NewError(409, "nothing left")»
	})
	app.Get("/report", func(c fiber.Ctx) error {
		_, err := strconv.Atoi("many")
		return err
	})`, `
func explain(c fiber.Ctx, err error) error {
	var e *fiber.Error
	if errors.As(err, &e) {
		return c.Status(e.Code).JSON(fiber.Map{"error": e.Message})
	}
	return c.Status(500).JSON(fiber.Map{"error": «err.Error()¦*"something went wrong"»})
}
`, '«¦*fiber.Config{ErrorHandler: explain}»'), 'Because every handler gives back its error, one single function at the end can deal with all of them. errors.As asks: is this one of ours? Without your own handler Fiber sends the text of every error out into the world.', [['POST /orders', {}], ['GET /report']]),
  patch('fiber.clone', 'Borrowed text', 'Remember the names. It should print ["ana","ben"]', main(['strings'], `	var names []string

	app.Post("/names/:name", func(c fiber.Ctx) error {
		names = append(names, strings.«TrimSpace¦*Clone»(c.Params("name")))
		return c.SendStatus(201)
	})
	app.Get("/names", func(c fiber.Ctx) error {
		return c.JSON(names)
	})`), 'Fiber is that fast because it uses the same memory again for the next request. So the text that you get from c only belongs to you until your handler returns. If you want to keep it, copy it. Here you see what is left of it otherwise.', [['POST /names/ana'], ['POST /names/ben'], ['GET /names']]),
  patch('fiber.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', main(['time'], `	app.Get("/page", func(c fiber.Ctx) error {
		start := time.Now()
		stock, price := ask(60), ask(35)
		a, b := «<-stock¦stock¦*<-stock», «price¦*<-price»
		fast := time.Since(start) < 150*time.Millisecond
		return c.JSON(fiber.Map{"stock": a, "price": b, "fast": fast})
	})`, `
func ask(x int) chan int {
	answer := make(chan int«¦*, 1»)
	«¦*go» func() {
		time.Sleep(100 * time.Millisecond)
		answer <- x
	}()
	return answer
}
`), 'go starts it, and the channel brings the answer back. Without go the function runs right here: it waits 100 ms, and then again for the next one. And without a place in the channel it even waits for somebody who never comes.', [['GET /page']]),
];
