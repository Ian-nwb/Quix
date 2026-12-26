import { boss, chip, dial, fix, lab, outage, say, sort, trace, type Board } from '../types.ts';

export const IDEAS_BOARD: Board = {
  id: 'ideas',
  title: 'The big ideas',
  sub: 'Logic, codes, secrets, and what no computer can do',
  mask: ['#5c450a', '#3b2d0d'],
  chips: [
    chip('logic', 'True and false', 'Logic', [
      say('Three words for everything', ['Every condition in every program is made of three words: **and**, **or**, **not**. If you are not sure about one, make a **truth table**: write down all cases there are, and look.', 'One rule is worth gold: "not (A and B)" is the same as "not A or not B". If the not goes into the brackets, and becomes or, and or becomes and. That is called De Morgan.']),
      lab('truth'),
      sort('demorgan'),
    ], ['Order: brackets, not, and, or.', 'not (A and B) = not A or not B. not (A or B) = not A and not B.', 'n values have 2 to the power of n cases.', 'Name your conditions: canCancel = isPaid and not isShipped.']),
    chip('chances', 'How likely is that?', 'Chance and birthdays', [
      say('Your feeling is wrong', ['How many people have to be in a room until two of them probably have the same birthday? You have a feeling for that, and it is wrong. Nearly everybody\'s is.', 'What counts: you do not compare **yourself** with the others. Everybody is compared with everybody. With each new person, more pairs come in than the last time.']),
      dial('birthday'),
      say('And in a backend?', ['Random IDs, short links, invitation codes: you hope that no two are ever the same. It is the birthday question again, only with more days in the year.', 'So the first two equal ones come much earlier than you would think. How long does a code have to be?']),
      dial('codes'),
    ], ['With N possibilities the first double comes after about the square root of N.', 'A UUID is an ID with 122 random bits. That is enough for everybody.', 'Rare × often = certain. What happens once in a million happens ten times a day with ten million requests.']),
    chip('automaton', 'A machine that only knows where it is', 'Finite automata', [
      say('No memory, only a place', ['The simplest machine of all has a few **states**. With every letter it jumps to the next one. It does not remember how it got there. At the end it stands in a good state, or it does not.', 'A traffic light is one, a vending machine, the life of an order. And every simple regular expression can be turned into such a machine. Some languages really do that, Go for example, and there a pattern can never explode.']),
      lab('automaton'),
    ], ['States, arrows, one start, a few good ends.', 'It reads every letter only once: O(n).', 'It cannot count without limit. So it cannot check whether brackets match. For that you need a stack.']),
    chip('zip', 'Shorter without losing anything', 'Compression', [
      say('Whatever repeats can be said shorter', ['"aaaaaaaabbbb" can be said shorter: 8 a, 4 b. Whatever repeats can be packed. Pure chance cannot be packed, and what has been packed once does not get smaller a second time.', '**Huffman** had another idea: give frequent letters short codes and rare ones long codes. Take the two rarest and tie them together, again and again, until a single tree is left.']),
      trace('packed'),
      fix('packed', 0),
      lab('huffman'),
    ], ['It can also get longer: abc becomes a1b1c1.', 'Lossless: ZIP, gzip, PNG. You get back every bit.', 'Lossy: JPEG, MP3. What nobody notices is thrown away.', 'JSON and HTML shrink to about a fifth. A web server can pack every answer by itself, with gzip or Brotli. Switch it on.', 'Pictures and films are packed already. Do not do it again.']),
    chip('noise', 'A bit has flipped', 'Finding and repairing errors', [
      say('One more bit, and you notice', ['A scratch, bad wifi, a ray from space: now and then a 0 becomes a 1. So the sender adds one bit and makes the number of ones **even**. If it is odd at the other end, something went wrong. That is a **parity** bit.', 'It does not say where. But if several of them watch different places, the wrong checks together point at the exact bit. Then you simply turn it back.']),
      lab('parity'),
    ], ['Parity: notices one flipped bit. Several together can repair it.', 'A checksum is a number calculated from all the bytes. If it is different at the other end, something was damaged on the way.', 'Against people who change something on purpose it does not help. For that you need a signature, as in a JWT.', 'Disks that work together can calculate what was on a broken one.']),
    chip('exchange', 'A secret in front of everybody', 'Key exchange', [
      say('Mixing colors', ['Ana and Ben have never met, and everybody can listen. How do they agree on a secret? Think of paint. Both take the same yellow. Each stirs in a secret color of their own, and they swap pots. Now each stirs in the own color once more, and both have the same brown.', 'Whoever was watching has seen three pots, but nobody can take a color out again. With numbers, the stirring is done with powers and remainders. It happens each time you open a page with HTTPS.']),
      fix('powMod', 0),
      lab('exchange'),
    ], ['Symmetric: one key for locking and unlocking. Fast, AES. But how does it get to the other one?', 'Asymmetric: a public key and a private one. Slow, RSA and elliptic curves. For exchanging keys and for signatures.', 'In practice both: exchange a key with the slow one, then use the fast one.', 'Never invent your own cryptography. Use what is there.']),
    chip('random', 'Chance out of a machine', 'Random numbers', [
      say('It only does what it is told', ['A computer does exactly what it is told. So where does chance come from? Mostly from a formula: take a number, stir it, and the result is the next one. It looks like chance. But whoever knows the start, the **seed**, knows everything that follows.', 'For a game that is fine, and sometimes even handy: the same start gives the same level. For passwords and tokens you need the other kind, **secure** chance, which the system collects from the real world.'], { f: 'code', id: 'stir' }),
      trace('stir'),
      sort('random'),
    ], ['The same seed, the same numbers. Good for tests, bad for secrets.', 'Would somebody like to guess it? Then secure chance.', 'Math.random() is never good enough for a token.']),
    chip('floats', 'Nearly right', 'Floating point', [
      say('One third, only different', ['One third cannot be written down completely: 0.3333 and so on. In binary the same happens to one **tenth**. So the computer takes the nearest number that it can write, and 0.1 + 0.2 becomes 0.30000000000000004.', 'For measuring that is fine. For money and for "is it equal?" it is not. And if you calculate with whole numbers and have to round, then round properly.']),
      dial('tenth'),
      fix('rounded', 0),
    ], ['Money in whole centavos, or in a decimal type.', 'Compare with a small distance, never with ==.', 'A double has about 15 to 17 correct digits. Whole numbers are exact up to 2 to the power of 53.', 'Round once, at the end, and always in the same way.']),
    chip('hard', 'Easy to check, hard to find', 'P and NP', [
      say('The sudoku question', ['Somebody hands you a finished sudoku. To check it takes a minute. To solve it yourself takes much longer. Many problems are like that: an answer is quickly checked, but nobody knows a quick way to find it.', '**P** is what can be solved quickly. **NP** is what can be checked quickly. Are the two the same? That is the most famous open question in computer science, and there is a million dollars for the answer.']),
      dial('cities'),
      sort('npp'),
    ], ['Quick means: a bit more data, a bit more time. Not twice the time for one more thing.', 'NP-complete: the hardest ones. If you can solve one of them quickly, you can solve all of them.', 'In practice: smaller, nearly right, or a good rule of thumb.']),
    chip('halt', 'What no program can do', 'The halting problem', [
      say('A question without an answer', ['It would be nice: a program that looks at any other program and says whether it will ever stop. In 1936 Alan Turing proved that it cannot exist. Not because computers are too slow. **Never**.', 'The proof is a trick. Suppose there were one. Then you build a program that asks it about itself, and then does the opposite. If it says "stops", it goes on forever. If it says "goes on forever", it stops. So it was wrong both times.']),
      sort('halting'),
    ], ['There are questions that no program can answer in all cases.', 'Nearly every question about what a program will do is one of them.', 'That is why checkers warn too often or miss something.', 'So set time limits. You cannot find out beforehand whether something will ever finish.']),
    boss('boss-index', 'Outage: the number that only falls', 'Half of it is gone, and no line is wrong', [outage('cutoff')], ['Errors that always go the same way add up.', 'Round, do not cut off.', 'Now and then, calculate it anew from the source.']),
  ],
};
