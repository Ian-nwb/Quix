import { patch } from './patch.ts';

export const RUST = [
  patch('rust.mut', 'Add them up', 'It should print 405', `
fn main() {
    let «total¦*mut total» = 0;
    for price in [250, 120, 35] {
        total += price;
    }
    println!("{«*total¦&mut total»}");
}`, 'In Rust nothing changes unless you say so. mut says: this one will. So a reader sees at once where to be careful.'),
  patch('rust.borrow', 'Only lend it', 'The list is still needed afterwards. It should print 405 3', `
fn sum(prices: «Vec<i32>¦*&[i32]») -> i32 {
    prices.iter().sum()
}

fn main() {
    let prices = vec![250, 120, 35];
    let total = sum(«prices¦*&prices»);
    println!("{} {}", total, prices.len());
}`, 'Every value has exactly one owner. If you hand it over, it is gone. With & you only lend it. That is how Rust knows when to free memory, without a garbage collector and without you having to think of it.'),
  patch('rust.option', 'Ben has no city', 'It should print "unknown", without crashing.', `
fn city(name: &str) -> Option<&str> {
    if name == "Ana" { Some("Cebu") } else { «""¦null¦*None» }
}

fn main() {
    println!("{}", city("Ben").«unwrap()¦*unwrap_or("unknown")»);
}`, 'There is no null in Rust. If something may be missing, the type says so: Option. And before you can use it, you have to say what happens if it is not there. unwrap means: then crash.'),
  patch('rust.result', 'Hand the error on', 'It should print Ok(6), then Err(ParseIntError { kind: InvalidDigit })', `
use std::num::ParseIntError;

fn twice(text: &str) -> Result<i32, ParseIntError> {
    let n: i32 = text.parse()«¦.unwrap()¦*?»;
    «n * 2¦*Ok(n * 2)»
}

fn main() {
    println!("{:?}", twice("3"));
    println!("{:?}", twice("three"));
}`, 'The question mark means: if it went wrong, leave the function right now and give the error back. If not, take the value out. So errors travel upwards, and you can still see every place where that can happen.'),
  patch('rust.iter', 'The big orders', 'The ids of all orders over 300: [1, 3]', `
fn main() {
    let orders = [(1, 370), (2, 190), (3, 530)];
    let ids: Vec<i32> = orders
        .iter()
        .«map¦*filter»(|o| o.1 > 300)
        .map(|o| o.0)
        «¦*.collect()»;
    println!("{:?}", ids);
}`, 'Iterators do nothing until somebody collects. The compiler turns the whole chain into one loop that is as fast as if you had written it by hand.'),
  patch('rust.match', 'It worked, or it did not', 'It should print "order 812" and "failed: sold out".', `
enum Outcome {
    Done(u32),
    Failed(String),
}

fn show(o: Outcome) -> String {
    match o {
        Outcome::Done(id) => format!("order {id}"),
        «¦Outcome::Failed => "failed".to_string(),¦*Outcome::Failed(why) => format!("failed: {why}"),»
    }
}

fn main() {
    println!("{}", show(Outcome::Done(812)));
    println!("{}", show(Outcome::Failed("sold out".to_string())));
}`, 'An enum in Rust can carry data. match has to deal with every case, or it does not compile. Add a third case next year, and the compiler shows you every place that you have to look at.'),
  patch('rust.string', 'Two kinds of text', 'It should print "Ana from Cebu"', `
struct Customer {
    name: String,
}

fn label(c: &Customer, city: «String¦*&str») -> String {
    «c.name + " from " + city¦*format!("{} from {}", c.name, city)»
}

fn main() {
    let ana = Customer { name: «"Ana"¦*"Ana".to_string()» };
    println!("{}", label(&ana, "Cebu"));
}`, 'String owns its text and can grow. &str is only a look at text that belongs to somebody else. Rule of thumb: fields of a struct are String, parameters are &str.'),
  patch('rust.threads', 'Four at once', 'Four threads, each adds 1,000. It should print 4000', `
use std::sync::{Arc, Mutex};
use std::rc::Rc;
use std::thread;

fn main() {
    let sum = «Rc¦*Arc»::new(Mutex::new(0));
    let hands: Vec<_> = (0..4).map(|_| {
        let sum = «sum¦*sum.clone()»;
        thread::spawn(move || for _ in 0..1000 { *sum.lock().unwrap() += 1 })
    }).collect();
    for h in hands { h.join().unwrap() }
    println!("{}", sum.lock().unwrap());
}`, 'Rust does not let you share something across threads unless that is safe. Arc counts the owners in a way that works across threads, Rc does not, and the compiler notices. The value sits inside the Mutex, so nobody gets at it without the lock.'),
  patch('rust.under', 'Less than nothing', 'Take 3 out of 2. It should print "not enough"', `
fn take(stock: u32, n: u32) -> Option<u32> {
    «Some(stock - n)¦Some(stock.wrapping_sub(n))¦*stock.checked_sub(n)»
}

fn main() {
    match take(2, 3) {
        Some(left) => println!("{left} left"),
        None => println!("not enough"),
    }
}`, 'u32 knows no numbers below zero. In a debug build 2 - 3 crashes, in a release build it quietly becomes 4 billion. checked_sub gives you None instead, and then you have to decide.'),
  patch('rust.derive', 'Show me what is inside', 'It should print Order { id: 1, total: 370 } and true', `
«¦#[derive(Debug)]¦*#[derive(Debug, PartialEq)]»
struct Order {
    id: u32,
    total: u32,
}

fn main() {
    let a = Order { id: 1, total: 370 };
    let b = Order { id: 1, total: 370 };
    println!("{«*:?¦»}", a);
    println!("{}", a == b);
}`, 'derive lets the compiler write the boring parts: Debug for printing, PartialEq for comparing, Clone for copying. {:?} prints for you, {} prints for customers, and what that looks like you have to say yourself.'),
];
