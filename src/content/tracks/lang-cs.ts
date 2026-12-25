import { patch } from './patch.ts';

export const CS = [
  patch('cs.linq', 'The big orders', 'The ids of all orders over 300: 1, 3', `
var orders = new[] {
    (Id: 1, Total: 370), (Id: 2, Total: 190), (Id: 3, Total: 530),
};
var ids = orders
    .«Select¦*Where»(o => o.Total > 300)
    .«Where¦First¦*Select»(o => o.Id);
Console.WriteLine(string.Join(", ", ids));`, 'LINQ has the names of SQL: Where keeps some, Select turns each one into something else. With Entity Framework the very same lines become a query for the database.'),
  patch('cs.lazy', 'When does it run?', 'Count what is big right now, before the next price arrives. It should print 1', `
var prices = new List<int> { 95, 310 };
var big = prices.Where(p => p > 100)«¦*.ToList()»;
prices.Add(1200);
Console.WriteLine(big.Count());`, 'Where does not do anything yet. It only remembers what to do, and does it when somebody asks. ToList asks right away. If you walk through a query twice, it runs twice, and with a database that means two trips.'),
  patch('cs.null', 'Ben has no address', 'It should print "unknown", without crashing.', `
var ben = new Customer("Ben", null);
Console.WriteLine(ben.Address«.¦!.¦*?.»City «&&¦*??» "unknown");

record Address(string City);
record Customer(string Name, Address? Address);`, '?. stops if there is nothing. ?? steps in for null. The ! only silences the compiler. It does not make the address appear.'),
  patch('cs.record', 'A new price', 'The old order must stay as it was. It should print 370 400', `
var old = new Order(1, 370);
var changed = old «as Order¦*with { Total = 400 }»;
Console.WriteLine($"{old.Total} {changed.Total}");

record Order(int Id, int Total);`, 'A record cannot be changed. with makes a copy in which one thing is different. That avoids a whole family of bugs in which somebody changes an object that others are still using.'),
  patch('cs.await', 'Both at once', 'Two questions of 100 ms each. It should take 0.1 s, not 0.2 s.', `
using System.Diagnostics;

async Task<string> Ask(string what)
{
    «Task.Delay(100).Wait()¦Task.Delay(100)¦*await Task.Delay(100)»;
    return what;
}
await Ask("warm up");
var watch = Stopwatch.StartNew();
var both = «new[] { await Ask("stock"), await Ask("price") }¦*await Task.WhenAll(Ask("stock"), Ask("price"))»;
var ms = watch.ElapsedMilliseconds;
Console.WriteLine($"{string.Join(" ", both)} {(ms < 50 ? "in no time" : ms < 160 ? "in 0.1 s" : "in 0.2 s")}");`, 'await lets the thread go while it waits. .Wait() and .Result hold on to it, and under load you run out of threads. A Task that nobody awaits simply goes on by itself, and nobody notices its errors.'),
  patch('cs.errors', 'Sold out', 'Print "ordered", then "409 nothing left", then "done".', `
string Order(int stock)
{
    if (stock < 1) «return¦*throw» new SoldOut("nothing left");
    return "ordered";
}
try
{
    Console.WriteLine(Order(3));
    Console.WriteLine(Order(0));
}
catch («ArgumentException¦*SoldOut» e)
{
    Console.WriteLine($"409 {e.Message}");
}
finally
{
    Console.WriteLine("done");
}
class SoldOut(string why) : Exception(why);`, 'Catch exactly what you expect. When you pass an exception on, write throw; and not throw e;, or you lose the place where it came from.'),
  patch('cs.using', 'Always close it', 'It should print open, saving, closed, disk full.', `
void Save()
{
    «var db = new Connection();¦*using var db = new Connection();»
    Console.WriteLine("saving");
    throw new IOException("disk full");
}
try { Save(); }
catch (IOException e) { Console.WriteLine(e.Message); }

class Connection : «ICloneable¦*IDisposable»
{
    public Connection() => Console.WriteLine("open");
    public void Dispose() => Console.WriteLine("closed");
}`, 'using calls Dispose when the block is left, by whichever way. Connections that are not given back are one of the most common causes of outages.'),
  patch('cs.switch', 'What does it cost?', 'Free from 500, 40 from 200, otherwise 80. It should print 0 40 80', `
int Fee(int order) => order switch
{
    «>= 200 => 40,¦*>= 500 => 0,»
    «>= 500 => 0,¦*>= 200 => 40,»
    «¦*_ => 80,»
};
Console.WriteLine($"{Fee(500)} {Fee(200)} {Fee(199)}");`, 'The first line that fits wins. The compiler even notices when a line can never be reached. The underscore catches all the rest.'),
  patch('cs.dict', 'Zero, or unknown?', 'Rice is sold out, mango does not exist. It should print "rice 0" and "mango unknown".', `
var stock = new Dictionary<string, int> { ["rice"] = 0, ["eggs"] = 60 };
foreach (var name in new[] { "rice", "mango" })
{
    if («stock[name] is var n¦*stock.TryGetValue(name, out var n)»)
        Console.WriteLine($"{name} {n}");
    else
        Console.WriteLine($"{name} unknown");
}`, 'Square brackets throw an exception if the key is missing. TryGetValue says yes or no, and hands you the value on the side. One look instead of two.'),
  patch('cs.money', 'Money is not a fraction', 'It should print True', `
«double¦*decimal» a = «0.1¦*0.1m», b = «0.2¦*0.2m», c = «0.3¦*0.3m»;
Console.WriteLine(a + b == c);`, 'double counts in halves, quarters and eighths, and 0.1 cannot be written that way. decimal counts in tenths, like people do. The m stands for money.'),
];
