import { patch } from './patch.ts';

export const GO = [
  patch('go.short', 'Add them up', 'It should print 405', `
package main

import "fmt"

func main() {
	total «=¦*:=» 0
	for «i¦*_», price := range []int{250, 120, 35} {
		total += price
	}
	fmt.Println(total)
}`, ':= makes a new variable and finds out its type, = changes one that is already there. And Go does not let you keep a variable that you never use. The underscore says: I know that there is something, but I do not need it.'),
  patch('go.slice', 'The big ones', 'All prices over 100: [1200 310] 2', `
package main

import "fmt"

func main() {
	prices := []int{95, 1200, 310}
	var big []int
	for _, p := range prices {
		if p > 100 {
			«append(big, p)¦big.append(p)¦*big = append(big, p)»
		}
	}
	fmt.Println(big, len(big))
}`, 'If the slice is full, append has to move to a bigger place, and gives you the new one back. So you always store the result. Go has no filter and no map built in. A plain loop is the normal way.'),
  patch('go.alias', 'My list, your list', 'Changing mine must not change all. It should print rice coffee', `
package main

import "fmt"

func main() {
	all := []string{"rice", "eggs", "soap"}
	mine := «all¦all[:]¦*append([]string{}, all...)»
	mine[0] = "coffee"
	fmt.Println(all[0], mine[0])
}`, 'A slice is only a window onto an array. Two windows onto the same array see the same changes. To get your own, copy it: with append onto an empty one, or with slices.Clone.'),
  patch('go.map', 'Zero, or unknown?', 'Rice is sold out, mango does not exist. It should print "rice 0" and "mango unknown".', `
package main

import "fmt"

func main() {
	stock := map[string]int{"rice": 0, "eggs": 60}
	for _, name := range []string{"rice", "mango"} {
		n, ok := stock[name]
		if «ok¦*!ok¦ok && n == 0» {
			fmt.Println(name, "unknown")
			continue
		}
		fmt.Println(name, n)
	}
}`, 'A map gives you the zero value if the key is missing, without any complaint. So 0 can mean "sold out" or "never heard of it". The second value tells you which.'),
  patch('go.err', 'Errors are values', 'It should print "409 rice: sold out"', `
package main

import (
	"errors"
	"fmt"
)

var ErrSoldOut = errors.New("sold out")

func order(stock int) (string, error) {
	if stock < 1 {
		return "", fmt.Errorf("rice: «%v¦*%w»", ErrSoldOut)
	}
	return "ordered", nil
}

func main() {
	_, err := order(0)
	if «err == ErrSoldOut¦*errors.Is(err, ErrSoldOut)» {
		fmt.Println("409", err)
		return
	}
	fmt.Println("500", err)
}`, 'Go has no exceptions. A function gives the error back, and you look at it right away. With %w you wrap it up and add where it happened, and errors.Is still finds the original inside. With %v only the text would be left.'),
  patch('go.defer', 'Always unlock', 'It should print lock, write, unlock, disk full.', `
package main

import (
	"errors"
	"fmt"
)

func save() error {
	fmt.Println("lock")
	«¦fmt.Println("unlock")¦*defer fmt.Println("unlock")»
	fmt.Println("write")
	return errors.New("disk full")
}

func main() {
	if err := save(); err «== nil¦*!= nil» {
		fmt.Println(err)
	}
}`, 'defer puts a call aside until the function is left, by whichever way. So opening and closing stand right next to each other, and nobody forgets the second one.'),
  patch('go.iface', 'Who can save?', 'It should print [7 8]', `
package main

import "fmt"

type Store interface{ Save(id int) }

type Memory struct{ ids []int }

func (m «Memory¦**Memory») Save(id int) {
	m.ids = append(m.ids, id)
}

func main() {
	m := Memory{}
	var s Store = «m¦*&m»
	s.Save(7)
	s.Save(8)
	fmt.Println(m.ids)
}`, 'Nobody writes "implements". Whoever has the right methods fits. Without the star, Save works on a copy, and the change is gone afterwards. With the star it is the original, and then only the address, &m, fits into the interface.'),
  patch('go.chan', 'Three at once', 'Each worker sends one number. Add them up: 600', `
package main

import "fmt"

func main() {
	results := make(chan int)
	for _, id := range []int{1, 2, 3} {
		«results <- id * 100¦*go func() { results <- id * 100 }()»
	}
	sum := 0
	for range «results¦*3» {
		sum += <-results
	}
	fmt.Println(sum)
}`, 'A channel without a buffer hands things over from hand to hand: the sender waits until somebody takes it. If both are the same goroutine, it waits for itself for ever, and Go notices that. go starts a goroutine, and it costs hardly anything.'),
  patch('go.ctx', 'Do not wait for ever', 'The other service needs 300 ms. Give up after 50 ms. It should print "gave up: context deadline exceeded"', `
package main

import (
	"context"
	"fmt"
	"time"
)

func slow() <-chan string {
	c := make(chan string, 1)
	go func() { time.Sleep(300 * time.Millisecond); c <- "answer" }()
	return c
}

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.«Second¦*Millisecond»)
	defer cancel()
	select {
	case a := <-slow():
		fmt.Println(a)
	case «<-time.After(time.Second)¦*<-ctx.Done()»:
		fmt.Println("gave up:", ctx.Err())
	}
}`, 'select takes whatever comes first. A context carries the end of the time through all function calls, down to the database query. So if the customer closes the page, all the work for it can stop.'),
  patch('go.json', 'Names for the outside', 'It should print {"name":"Rice","price":265}', `
package main

import (
	"encoding/json"
	"fmt"
)

type Product struct {
	«name¦*Name»  string «¦*\`json:"name"\`»
	Price int \`json:"price"\`
}

func main() {
	b, _ := json.Marshal(Product{"Rice", 265})
	fmt.Println(string(b))
}`, 'Only names with a capital letter can be seen from other packages, and encoding/json is another package. Small ones are simply left out, without an error. The tag in backticks says what it is called in JSON.'),
  patch('go.div', 'How many pages?', '45 things, 20 on each page. It should print 3', `
package main

import "fmt"

func main() {
	items, size := 45, 20
	pages := «items / size¦float64(items) / float64(size)¦*(items + size - 1) / size»
	fmt.Println(pages)
}`, 'If you divide whole numbers, the rest is thrown away. With size - 1 added beforehand, a page that has just been begun counts as well. Go never mixes int and float64 by itself. You have to say it.'),
  patch('go.test', 'A table of tests', 'It should print "all 3 pass".', `
package main

import "fmt"

func pages(items, size int) int { return (items + size - 1) / size }

func main() {
	tests := []struct{ items, want int }{
		{45, «2¦*3»},
		{40, 2},
		{0, «1¦*0»},
	}
	for _, t := range tests {
		if got := pages(t.items, 20); got != t.want {
			fmt.Printf("pages(%d) = %d, want %d\\n", t.items, got, t.want)
			return
		}
	}
	fmt.Println("all", len(tests), "pass")
}`, 'Tests in Go are often tables: one line for each case, one loop for all. In a real project this lives in a file pages_test.go, in a function TestPages(t *testing.T), and "go test ./..." runs it.'),
];
