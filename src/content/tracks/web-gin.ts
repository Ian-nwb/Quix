import { patch } from './patch.ts';

const main = (imports: string[], body: string, before = '') => `
package main

import (
${[...imports, 'os'].sort().map((i) => `\t"${i}"`).join('\n')}

	"github.com/gin-gonic/gin"
)
${before}
func main() {
	r := gin.New()
${body}
	r.Run("127.0.0.1:" + os.Getenv("PORT"))
}`;
export const GIN = [
  patch('gin.route', 'One product', 'Product 7 exists, 99 does not, and abc is no number at all.', main(['strconv'], `	products := map[int]string{7: "Mango juice"}

	r.GET("/products/«{id}¦*:id»", func(c *gin.Context) {
		id, err := strconv.Atoi(c.«Query¦*Param»("id"))
		if err != nil {
			c.JSON(400, gin.H{"error": "not a number"})
			return
		}
		name, ok := products[id]
		if !ok {
			c.JSON(404, gin.H{"error": "not found"})
			«¦*return»
		}
		c.JSON(200, gin.H{"id": id, "name": name})
	})`), 'c.JSON only writes the answer. It does not leave the function. Forget the return, and the code goes on and writes a second one right behind the first. This is the most common mistake with Gin.', [['GET /products/7'], ['GET /products/99'], ['GET /products/abc']]),
  patch('gin.body', 'A new order', 'A good order gives 201, a bad one 422.', main([], `	r.POST("/orders", func(c *gin.Context) {
		var o NewOrder
		if err := c.ShouldBindJSON(«o¦*&o»); err != nil {
			c.JSON(422, gin.H{"error": err.Error()})
			return
		}
		c.JSON(«200¦*201», gin.H{"id": 812, "qty": o.Qty})
	})`, `
type NewOrder struct {
	Product int \`json:"product" binding:"required"\`
	Qty     int \`json:"qty" binding:"«omitempty¦*required,min=1»"\`
}
`), 'The rules stand in the tags of the struct. ShouldBindJSON needs the address, otherwise it cannot fill anything in. Its sister BindJSON writes a 400 by itself, and then you cannot decide any more.', [['POST /orders', { product: 7, qty: 2 }], ['POST /orders', { product: 7 }], ['POST /orders', { product: 7, qty: -1 }]]),
  patch('gin.query', 'How many per page?', '20 if nothing was asked for, and never more than 100.', main(['strconv'], `	r.GET("/products", func(c *gin.Context) {
		limit, err := strconv.Atoi(c.«Query("limit")¦*DefaultQuery("limit", "20")»)
		if err != nil {
			c.JSON(400, gin.H{"error": "limit must be a number"})
			return
		}
		c.JSON(200, gin.H{"limit": «max¦*min»(limit, 100)})
	})`), 'Everything from the address is text. DefaultQuery steps in if it is missing. And the upper limit protects your database from somebody who wants a million.', [['GET /products'], ['GET /products?limit=5'], ['GET /products?limit=1000']]),
  patch('gin.auth', 'Who may come in?', '/health is open for everybody. /me needs the token.', main([], `	auth := func(c *gin.Context) {
		if c.GetHeader("Authorization") != "Bearer mango" {
			c.«JSON¦*AbortWithStatusJSON»(401, gin.H{"error": "log in first"})
			return
		}
		c.Next()
	}
	«r.Use(auth)¦*»
	r.GET("/health", func(c *gin.Context) { c.JSON(200, gin.H{"ok": true}) })
	«¦*r.Use(auth)»
	r.GET("/me", func(c *gin.Context) { c.JSON(200, gin.H{"name": "Ana"}) })`), 'A return only leaves your middleware. The ones after it still run. Only Abort stops the chain. Look closely at what comes out without it: the secret is sent along right behind the error. And Use only holds for routes that come after it.', [['GET /health'], ['GET /me'], ['GET /me', undefined, { authorization: 'Bearer mango' }]]),
  patch('gin.error', 'One place for all errors', 'Sold out is a 409 with the reason. Everything else is a 500 that gives nothing away.', main(['errors', 'fmt', 'strconv'], `	r.Use(explain)
	r.POST("/orders", func(c *gin.Context) {
		c.Error(fmt.Errorf("order 7: %w", ErrSoldOut))
	})
	r.GET("/report", func(c *gin.Context) {
		_, err := strconv.Atoi("many")
		c.Error(err)
	})`, `
var ErrSoldOut = errors.New("nothing left")

func explain(c *gin.Context) {
	«¦*c.Next()»
	if len(c.Errors) == 0 {
		return
	}
	err := c.Errors.Last().Err
	if «err == ErrSoldOut¦*errors.Is(err, ErrSoldOut)» {
		c.JSON(409, gin.H{"error": err.Error()})
		return
	}
	c.JSON(500, gin.H{"error": «err.Error()¦*"something went wrong"»})
}
`), 'c.Next runs all the others, and what comes after it happens on the way back. Only then are there any errors to look at. errors.Is also finds an error that was wrapped up on the way.', [['POST /orders', {}], ['GET /report']]),
  patch('gin.inject', 'Hand it over', 'Order 1 has been shipped already, order 9 does not exist.', main(['strconv'], `	r.Use(gin.Recovery())
	h := Handler{«¦*Memory{1: "shipped"}»}
	r.POST("/orders/:id/cancel", h.Cancel)`, `
type Orders interface{ State(id int) (string, bool) }

type Memory map[int]string

func (m Memory) State(id int) (string, bool) {
	s, ok := m[id]
	return s, ok
}

type Handler struct{ orders Orders }

func (h Handler) Cancel(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	state, ok := h.orders.State(id)
	switch {
	case «ok¦*!ok»:
		c.JSON(404, gin.H{"error": "no such order"})
	case state == "shipped":
		c.JSON(409, gin.H{"error": "too late"})
	default:
		c.JSON(200, gin.H{"state": "cancelled"})
	}
}
`), 'Go needs no machinery for this. You hand over what is needed, in main, by hand. The handler only knows the interface. In the test you put a map in, in production PostgreSQL. If you forget it, the interface is nil, and the first request finds out.', [['POST /orders/1/cancel'], ['POST /orders/9/cancel']]),
  patch('gin.wait', 'Do not wait twice', 'Stock and price take 100 ms each. The page should be ready in 100 ms.', main(['sync', 'time'], `	r.GET("/page", func(c *gin.Context) {
		start := time.Now()
		var stock, price int
		var wg sync.WaitGroup
		«stock = ask(60)¦*wg.Go(func() { stock = ask(60) })»
		«price = ask(35)¦*wg.Go(func() { price = ask(35) })»
		«¦*wg.Wait()»
		fast := time.Since(start) < 150*time.Millisecond
		c.JSON(200, gin.H{"stock": stock, "price": price, "fast": fast})
	})`, `
func ask(x int) int {
	time.Sleep(100 * time.Millisecond)
	return x
}
`), 'Every request already runs in a goroutine of its own. So waiting blocks nobody else. If you want two things at once inside of one request, start goroutines, and wait for them at the end. Without Wait you send zeros. errgroup does the same and also brings the errors back.', [['GET /page']]),
];
