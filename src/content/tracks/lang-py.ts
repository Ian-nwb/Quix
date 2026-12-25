import { patch } from './patch.ts';

export const PY = [
  patch('py.list', 'The big orders', 'The ids of all orders over 300: [1, 3]', `
orders = [(1, 370), (2, 190), (3, 530)]

ids = [«total¦*id» for id, total in orders «if total < 300¦*if total > 300¦while total > 300»]
print(ids)`, 'A list comprehension: what you want, from where, and under which condition. It reads like a sentence, and it is quicker than a loop with append.'),
  patch('py.default', 'Whose basket is this?', 'Everybody gets a new basket. It should print [\'rice\'] and then [\'eggs\'].', `
def add(item, basket=«[]¦list¦*None»):
    «¦*if basket is None: basket = []»
    basket.append(item)
    return basket

print(add("rice"))
print(add("eggs"))`, 'The default value is made once, when the function is defined, and not at every call. So all calls would share the same list. This is the most famous trap in Python.'),
  patch('py.pages', 'How many pages?', '45 things, 20 on each page. It should print 3', `
items, size = 45, 20

pages = «items / size¦items // size¦*-(-items // size)»
print(pages)`, 'One slash gives a fraction, 2.25. Two slashes always round down. With the two minus signs you round down on the other side of zero, and that is up. math.ceil(items / size) does it as well, but it gets inexact with huge numbers.'),
  patch('py.get', 'Ben has no city', 'It should print "unknown", without crashing.', `
customer = {"name": "Ben"}

city = customer«["city"]¦.city¦*.get("city", "unknown")»
print(city)`, 'Square brackets demand that the key is there. get is content with less, and takes the second value if it is missing. With a dot you reach attributes of an object, not keys of a dict.'),
  patch('py.truth', 'Zero is a number, too', 'If nothing was asked for, take 20. But 0 has to stay 0. It should print 5 20 0', `
def limit(wanted=None):
    if «wanted¦wanted == True¦*wanted is not None»:
        return wanted
    return 20

print(limit(5), limit(), limit(0))`, '0, "", [] and None all count as false. If you want to know whether something was given at all, ask for exactly that: is not None.'),
  patch('py.data', 'A price does not change', 'Two equal prices are equal, and nobody may change one. It should print True, then FrozenInstanceError.', `
from dataclasses import dataclass

«¦@dataclass¦*@dataclass(frozen=True)»
class Price:
    amount: int = 100

a, b = Price(), Price()
print(a == b)
try:
    a.amount = 5
    print("changed")
except Exception as e:
    print(type(e).__name__)`, 'A dataclass writes the boring parts for you: __init__, __repr__ and __eq__. With frozen nobody can change it any more, and it can be used as a key in a dict.'),
  patch('py.errors', 'Sold out', 'Print "ordered", then "409 nothing left", then "done".', `
class SoldOut(Exception):
    pass

def order(stock):
    if stock < 1:
        «return¦*raise» SoldOut("nothing left")
    return "ordered"

try:
    print(order(3))
    print(order(0))
except «ValueError¦*SoldOut» as e:
    print(409, e)
finally:
    print("done")`, 'Catch exactly what you expect. A bare except also swallows typing errors in your own code, and then you look for hours. finally runs in any case.'),
  patch('py.with', 'Always close it', 'The connection has to be closed even if something goes wrong. Print open, saving, closed, disk full.', `
class Connection:
    def __enter__(self):
        print("open")
        return self

    def «__del__¦close¦*__exit__»(self, *error):
        print("closed")

try:
    with Connection() as db:
        print("saving")
        raise OSError("disk full")
except OSError as e:
    print(e)`, 'with calls __enter__ at the beginning and __exit__ at the end, no matter how the block is left. That is why you open files, locks and transactions this way.'),
  patch('py.async', 'Both at once', 'Two questions of 100 ms each. It should take 0.1 s, not 0.2 s.', `
import asyncio, time

async def ask(what):
    «time.sleep(0.1)¦*await asyncio.sleep(0.1)»
    return what

async def main():
    start = time.perf_counter()
    a, b = «await ask("stock"), await ask("price")¦*await asyncio.gather(ask("stock"), ask("price"))»
    fast = time.perf_counter() - start < 0.15
    print(a, b, "in 0.1 s" if fast else "in 0.2 s")

asyncio.run(main())`, 'gather starts both and waits for both. But a single blocking call such as time.sleep, or an old database driver, stops the whole event loop, and with it all the other customers.'),
  patch('py.copy', 'My basket, your basket', 'Eggs go into the copy, not into the original. It should print 1 2', `
import copy

cart = {"items": ["rice"]}
mine = «cart¦cart.copy()¦*copy.deepcopy(cart)»
mine["items"].append("eggs")
print(len(cart["items"]), len(mine["items"]))`, 'mine = cart only gives the same thing a second name. copy() copies the first level, and the list inside is still shared. deepcopy copies everything.'),
  patch('py.sorted', 'The best seller', 'It should print (\'soap\', 90)', `
sold = {"rice": 40, "eggs": 60, "soap": 90}

top = sorted(«sold¦sold.values()¦*sold.items()», key=«len¦*lambda p: p[1]», reverse=True)
print(top[0])`, 'If you walk through a dict, you only get the keys. items() gives you pairs. key says by what to sort: here by the second part of each pair.'),
  patch('py.test', 'The first test', 'It should print "3 checks passed".', `
def words(text):
    return [w.strip() for w in text.split(",")]

def test_words():
    assert words("rice, eggs") «is¦*==» ["rice", "eggs"]
    assert words("rice") == ["rice"]
    assert words("") == «[]¦*[""]»

test_words()
print("3 checks passed")`, 'is asks whether it is the very same list in memory, == compares what is inside. And the edges are where you learn something: cutting up an empty text gives you one empty piece, not none. pytest finds all functions that begin with test_ by itself.'),
];
