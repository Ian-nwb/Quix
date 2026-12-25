import { patch } from './patch.ts';

/** The class that is started has to stand first in the file. */
const main = (body: string, types = '', imports = 'java.util.*') => `
import ${imports};

class Main {
  public static void main(String[] args)${body}
}
${types}`;
export const JAVA = [
  patch('java.equals', 'The same text?', 'It should print true', main(` {
    String a = new String("rice");
    System.out.println(a«  == ¦*.equals»("rice"));
  }`), '== asks whether both names lead to the same object. equals compares what is inside. With short texts == sometimes works by chance, because Java keeps them only once. That makes this bug so nasty.'),
  patch('java.stream', 'The big orders', 'The ids of all orders over 300: [1, 3]', main(` {
    var orders = List.of(new Order(1, 370), new Order(2, 190), new Order(3, 530));
    var ids = orders.stream()
        .«map¦*filter»(o -> o.total() > 300)
        .«filter¦peek¦*map»(o -> o.id())
        .toList();
    System.out.println(ids);
  }`, `
record Order(int id, int total) {}`), 'filter keeps some, map turns each one into something else. A stream does nothing until somebody asks for the result, here with toList. A record is a small class that only holds values.'),
  patch('java.optional', 'Ben has no city', 'It should print "unknown", without crashing.', main(` {
    System.out.println(city("Ben").«get()¦toString()¦*orElse("unknown")»);
  }

  static Optional<String> city(String name) {
    return name.equals("Ana") ? Optional.of("Cebu") : «null¦*Optional.empty()»;
  }`), 'Optional says in the type that there may be nothing. So the caller has to think about it. But never give back null where an Optional is promised, or you have the worst of both worlds.'),
  patch('java.list', 'One more thing', 'It should print [rice, eggs, soap]', main(` {
    List<String> cart = «List.of("rice", "eggs")¦Arrays.asList("rice", "eggs")¦*new ArrayList<>(List.of("rice", "eggs"))»;
    cart.add("soap");
    System.out.println(cart);
  }`), 'List.of makes a list that can never change. That is good for constants and for handing things out. If you want to add something, you need an ArrayList.'),
  patch('java.sort', 'The dearest first', 'It should print [soap, rice, eggs]', main(` {
    var price = Map.of("rice", 265, "eggs", 98, "soap", 320);
    var names = new ArrayList<>(price.keySet());
    names.sort(Comparator.comparing(«String::length¦*price::get»)«¦*.reversed()»);
    System.out.println(names);
  }`), 'comparing takes a function that says what to sort by. price::get is short for n -> price.get(n). reversed turns it around.'),
  patch('java.count', 'Count the words', 'It should print {eggs=1, rice=2}', main(` {
    var count = new TreeMap<String, Integer>();
    for (var w : "rice eggs rice".split(" "))
      count.«put(w, 1)¦put(w, count.get(w) + 1)¦*merge(w, 1, Integer::sum)»;
    System.out.println(count);
  }`), 'get gives you null for something that is not there yet, and null + 1 is a NullPointerException. merge puts in the 1 if there is nothing, and otherwise adds it. TreeMap keeps the keys in order.'),
  patch('java.errors', 'Sold out', 'Print "ordered", then "409 nothing left", then "done".', main(` {
    try {
      System.out.println(order(3));
      System.out.println(order(0));
    } catch («IllegalArgumentException¦*SoldOut» e) {
      System.out.println("409 " + e.getMessage());
    } finally {
      System.out.println("done");
    }
  }

  static String order(int stock) {
    if (stock < 1) «return¦*throw» new SoldOut("nothing left");
    return "ordered";
  }`, `
class SoldOut extends RuntimeException {
  SoldOut(String why) { super(why); }
}`), 'A RuntimeException does not have to be announced. If you extend Exception, every caller has to catch it or pass it on. In backends most people use the first kind, and one central place turns them into answers.'),
  patch('java.close', 'Always close it', 'It should print open, saving, closed, disk full.', main(` {
    try («*var db = new Connection()¦var db = "db"») {
      System.out.println("saving");
      throw new IllegalStateException("disk full");
    } catch (IllegalStateException e) {
      System.out.println(e.getMessage());
    }
  }`, `
class Connection implements «Runnable¦*AutoCloseable» {
  Connection() { System.out.println("open"); }
  public void close() { System.out.println("closed"); }
}`), 'try with brackets closes everything that is opened in them, before the catch runs, and even if something goes wrong. For that the class has to be AutoCloseable. Connections, files and streams all are.'),
  patch('java.sealed', 'It worked, or it did not', 'It should print "order 812" and "failed: sold out".', main(` {
    System.out.println(show(new Ok(812)));
    System.out.println(show(new Failed("sold out")));
  }

  static String show(Result r) {
    return switch (r) {
      case Ok(int id) -> "order " + id;
      «¦case Failed f -> "order " + f;¦*case Failed(String why) -> "failed: " + why;»
    };
  }`, `
sealed interface Result permits Ok, Failed {}
record Ok(int id) implements Result {}
record Failed(String why) implements Result {}`), 'sealed says that there are exactly these two. So the compiler can check that you have thought of all of them. If a third one comes later, it shows you every place that you have to look at.'),
  patch('java.threads', 'Three at once', 'Three questions of 100 ms each. It should take 0.1 s.', main(` throws Exception {
    long start = System.nanoTime();
    try (var pool = Executors.«newSingleThreadExecutor¦*newVirtualThreadPerTaskExecutor»()) {
      for (var what : List.of("stock", "price", "points"))
        pool.submit(() -> ask(what));
    }
    long ms = (System.nanoTime() - start) / 1_000_000;
    System.out.println(ms < 200 ? "in 0.1 s" : "in 0.3 s");
  }

  static String ask(String what) throws Exception {
    Thread.sleep(100);
    return what;
  }`, '', 'java.util.concurrent.*;\nimport java.util.*'), 'Virtual threads cost hardly anything. You can have a hundred thousand of them, and while one is waiting, another one works. So you write simple code that waits, and it is still fast. Closing the pool waits until everything is done.'),
  patch('java.money', 'Money is not a fraction', 'It should print 0.3', main(` {
    var a = new BigDecimal(«0.1¦*"0.1"»);
    var b = new BigDecimal(«0.2¦*"0.2"»);
    System.out.println(a.add(b));
  }`, '', 'java.math.BigDecimal'), 'double cannot hold 0.1 exactly. If you hand the double to BigDecimal, it takes over the mistake with all its digits. So give it the text. Or count in whole centavos with a long.'),
  patch('java.test', 'Test the edges', 'It should print "all 3 pass".', main(` {
    var tests = new int[][] { {45, «2¦*3»}, {40, 2}, {0, «1¦*0»} };
    for (var t : tests)
      if (pages(t[0], 20) != t[1]) {
        System.out.println("pages(" + t[0] + ") is " + pages(t[0], 20) + ", not " + t[1]);
        return;
      }
    System.out.println("all " + tests.length + " pass");
  }

  static int pages(int items, int size) {
    return (items + size - 1) / size;
  }`), 'Look at the edges: exactly full, just over, and nothing at all. In a real project you write @Test above a method and assertEquals(3, pages(45, 20)), and JUnit does the rest.'),
];
