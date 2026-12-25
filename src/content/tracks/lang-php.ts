import { patch } from './patch.ts';

export const PHP = [
  patch('php.pos', 'Found at the very beginning', 'It should print "found at 0"', `
<?php
$pos = strpos("rice 5 kg", "rice");

if ($pos «==¦*===» false) {
    echo "not found\\n";
} else {
    echo "found at $pos\\n";
}`, '== first makes both sides the same kind, and then 0 counts as false. === also compares the type. In PHP take === unless you have a very good reason.'),
  patch('php.filter', 'The big orders', 'It should print [370,530]', `
<?php
$totals = [370, 190, 530];
$big = «array_map¦*array_filter»(«fn($t) => $t > 300, $totals¦*$totals, fn($t) => $t > 300»);

echo json_encode(«$big¦*array_values($big)»), "\\n";`, 'array_filter keeps the old numbers, 0 and 2, and then JSON makes an object out of it. array_values numbers them anew. And yes, array_map takes the function first, and array_filter takes it last.'),
  patch('php.null', 'Ben has no city', 'It should print "unknown", without a warning.', `
<?php
$customer = ["name" => "Ben"];

echo $customer["city"] «?:¦||¦*??» "unknown", "\\n";`, '?? is content if the key does not even exist. ?: reads it first, complains, and also replaces 0 and "". || only gives you true or false.'),
  patch('php.types', 'Say what you expect', 'Text must not be accepted as a number. It should print 6, then TypeError', `
<?php
«¦*declare(strict_types=1);»

function twice(«$n¦*int $n»): int {
    return $n * 2;
}
echo twice(3), "\\n";
try {
    echo twice("3"), "\\n";
} catch (TypeError $e) {
    echo get_class($e), "\\n";
}`, 'Without strict_types PHP quietly turns "3" into 3. With it, a wrong type is an error, right where it happens. It holds for the file in which it stands, so it belongs into every file.'),
  patch('php.class', 'A price does not change', 'It should print 265, then "Cannot modify readonly property Price::$amount"', `
<?php
class Price {
    public function __construct(
        public «¦*readonly» int $amount,
    ) {}
}
$p = new Price(265);
echo $p«.¦*->»amount, "\\n";
try {
    $p->amount = 5;
    echo "changed\\n";
} catch (Error $e) {
    echo $e->getMessage(), "\\n";
}`, 'If you write public in the brackets of the constructor, PHP makes the property and fills it. readonly: once and never again. The dot glues texts together, the arrow leads into an object.'),
  patch('php.errors', 'Sold out', 'Print "ordered", then "409 nothing left", then "done".', `
<?php
class SoldOut extends Exception {}

function order(int $stock): string {
    if ($stock < 1) «return¦*throw» new SoldOut("nothing left");
    return "ordered";
}
try {
    echo order(3), "\\n";
    echo order(0), "\\n";
} catch («InvalidArgumentException¦*SoldOut» $e) {
    echo "409 ", $e->getMessage(), "\\n";
} finally {
    echo "done\\n";
}`, 'Exceptions are what you expect and can deal with. An Error, like a TypeError, is a mistake in your code. Throwable catches both, and that belongs in only one place: at the very outside.'),
  patch('php.sql', 'An evil name', 'One customer is called Ana. Nobody is called  x\' OR \'1\'=\'1  . It should print 1, then 0.', `
<?php
$db = new PDO("sqlite::memory:");
$db->exec("CREATE TABLE customers (name TEXT)");
$db->exec("INSERT INTO customers VALUES ('Ana'), ('Ben')");

foreach (["Ana", "x' OR '1'='1"] as $name) {
    $q = $db->prepare("SELECT * FROM customers WHERE name = «'$name'¦'?'¦*?»");
    $q->execute(«¦*[$name]»);
    echo count($q->fetchAll()), "\\n";
}`, 'With the text glued in, the input becomes a part of the query, and suddenly everybody is found. With a question mark it is only a value, whatever stands in it. No quotes around the question mark, or it is just a question mark.'),
  patch('php.password', 'Keep it safe', 'It should print "bcrypt", "right" and "wrong".', `
<?php
$hash = «md5("mango")¦*password_hash("mango", PASSWORD_BCRYPT)»;
echo password_get_info($hash)["algoName"], "\\n";

foreach (["mango", "rice"] as $typed) {
    $ok = «$hash === md5($typed)¦$hash === password_hash($typed, PASSWORD_BCRYPT)¦*password_verify($typed, $hash)»;
    echo $ok ? "right\\n" : "wrong\\n";
}`, 'With md5 the comparison works as well, and that is the trap: it is so fast that a thief tries billions of words per second. password_hash is slow on purpose and adds a salt. So the same word gives another hash each time, and only password_verify can compare them.'),
  patch('php.ref', 'It stays at zero', 'It should print 405', `
<?php
$sum = 0;
$add = function (int $price) «¦use ($sum)¦*use (&$sum)» {
    $sum += $price;
};
foreach ([250, 120, 35] as $p) $add($p);
echo $sum, "\\n";`, 'A function in PHP does not see the variables outside. With use it gets a copy, with & the original. Even better: do not change anything outside, and use array_sum.'),
  patch('php.match', 'What does it cost?', 'Free from 500, 40 from 200, otherwise 80. It should print 0 40 80', `
<?php
function fee(int $order): int {
    return match (true) {
        «$order >= 200 => 40,¦*$order >= 500 => 0,»
        «$order >= 500 => 0,¦*$order >= 200 => 40,»
        «¦*default => 80,»
    };
}
echo fee(500), " ", fee(200), " ", fee(199), "\\n";`, 'match gives something back, compares strictly, and needs no break. The first line that fits wins. If nothing fits, there is an UnhandledMatchError, and that is better than silence.'),
];
