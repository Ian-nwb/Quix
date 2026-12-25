import { boss, chip, guard, lab, mongo, outage, say, sort, sql, type Board } from '../types.ts';

export const SQL_BOARD: Board = {
  id: 'sql',
  title: 'Databases: asking',
  sub: 'Tables, SQL and documents, on a real database',
  mask: ['#2b3148', '#1c2033'],
  chips: [
    chip('tables', 'Tables', 'Rows, columns, keys', [
      say('A place that does not forget', ['Variables are gone when the program ends. A **database** keeps data, finds it again quickly, and watches out that nothing contradicts itself, even if a hundred people write at the same time.', 'In a relational database everything is a **table**. A row is a thing, a column is a property. The **primary key** is the number by which everybody knows a row.'], { f: 'table', cols: ['id', 'name', 'category', 'price', 'stock'], rows: [['1', 'Rice 5 kg', 'staples', '265', '40'], ['4', 'Coffee 3 in 1', 'drinks', '12', '300'], ['5', 'Mango juice', 'drinks', '35', '80'], ['11', 'Banana chips', 'snacks', '45', '0']], caption: 'You will work with this store on the whole board. It is a real SQLite database inside the app.' }),
      sql('cheap'),
      sql('andor'),
    ], ['SELECT which columns, FROM which table, WHERE which rows.', 'You say what you want, not how to find it. The database works out the way.', 'AND is worked out before OR. Use brackets.', 'Names of tables usually in the plural, keys called id.']),
    chip('sorting', 'In which order?', 'ORDER BY, LIMIT, NULL', [
      say('Without a wish there is no order', ['A table has no order. If you do not say **ORDER BY**, you get the rows in any order the database finds handy, and tomorrow perhaps in another one.', 'And then there is **NULL**. It does not mean zero, and not an empty text. It means "unknown". So every comparison with it is unknown as well.', '**LIKE** compares a text with a pattern. The sign % stands for "anything at all", so \'%juice%\' finds everything with juice in it.']),
      sql('top3'),
      sql('nulls'),
      sql('like'),
    ], ['ORDER BY … DESC is downward. LIMIT cuts at the end.', 'IS NULL, never = NULL.', 'LIKE with % at the front cannot use an ordinary index.']),
    chip('joins', 'Two tables', 'JOIN and LEFT JOIN', [
      say('Pairs that belong together', ['An order does not hold the name of the customer, only the customer\'s number: customer_id. That is a **foreign key**. A **JOIN** puts together the rows that belong together.', 'JOIN only keeps pairs. **LEFT JOIN** keeps everybody on the left, even without a partner.'], { f: 'table', cols: ['orders.id', 'customer_id', 'customers.id', 'name'], rows: [['1', '1', '1', 'Ana'], ['2', '2', '2', 'Ben'], ['3', '1', '1', 'Ana'], ['NULL', 'NULL', '3', 'Carlo']], caption: 'Ana has two orders, so she appears twice. Carlo has none and only shows up if you ask him to.' }),
      sql('join'),
      sql('left'),
      sql('countstar'),
      sql('never'),
    ], ['ON says which rows belong together: key and foreign key.', 'One to many makes one row for each of the many.', 'Who has nothing? LEFT JOIN and then IS NULL.', 'COUNT(*) counts rows, COUNT(column) skips NULL.']),
    chip('groups', 'Piles', 'GROUP BY and HAVING', [
      say('First pile up, then count', ['**GROUP BY** puts all rows with the same value on one pile. Out of every pile comes one row, with its number, its sum, its average.', 'WHERE sorts out rows before the piles are made. **HAVING** sorts out whole piles afterwards.'], { f: 'layers', items: [['1. FROM and JOIN', 'Which rows are there at all?'], ['2. WHERE', 'Which of them do we keep?'], ['3. GROUP BY', 'Put equal ones on a pile.'], ['4. HAVING', 'Which piles do we keep?'], ['5. SELECT', 'What is shown? Only now do the new names from AS exist.'], ['6. ORDER BY and LIMIT', 'Sort, and then cut.']] }),
      sql('group'),
      sql('revenue'),
      sql('having'),
      sql('distinct'),
    ], ['Every column in SELECT is either in GROUP BY or inside a SUM, COUNT and so on.', 'WHERE before the piles, HAVING after them.', 'The price at the time of the order belongs into the order.']),
    chip('nested', 'Queries inside queries', 'Subqueries and their traps', [
      say('An answer that becomes a question', ['"More expensive than the average" needs two steps: first the average, then the comparison. A query in brackets is worked out first, and is then used like a value or a list.', 'Two traps wait here: NOT IN with a NULL in the list, and joins that multiply rows before you add them up.']),
      sql('above'),
      sql('notin'),
      sql('fanout'),
      sql('union'),
    ], ['Is a sum too high? Some join has multiplied the rows.', 'NOT EXISTS is safer than NOT IN.', 'UNION removes doubles, UNION ALL does not, and is faster.']),
    chip('windows', 'Look at the neighbours', 'Window functions and WITH', [
      say('Count without squashing', ['GROUP BY makes one row out of many. Sometimes you want to keep all rows, and still know: what place does this one have? How much is it so far? That is what **window functions** are for: OVER says which neighbours count.', 'And **WITH** gives a query a name, so that a long question becomes a few short ones.']),
      sql('rank'),
      sql('running'),
      sql('with'),
    ], ['PARTITION BY: who competes with whom. ORDER BY inside OVER: in which order.', 'ROW_NUMBER never gives the same place twice. RANK leaves gaps. DENSE_RANK does not.', 'The best of each group: ROW_NUMBER, and then keep the 1.']),
    chip('writing', 'Change it', 'INSERT, UPDATE, DELETE', [
      say('There is no undo', ['Reading never breaks anything. An UPDATE without a WHERE hits **every** row, and the database says "OK, 20,000 rows" quite politely.', 'So make it a habit: first write the WHERE as a SELECT and look at the rows. **BEGIN** opens a draft that only you can see. Change, look again, and only then **COMMIT** makes it real. ROLLBACK throws the draft away.']),
      sql('update'),
      sql('delete'),
      sql('upsert'),
    ], ['First SELECT, then UPDATE with the same WHERE.', 'BEGIN … ROLLBACK gives you a second chance.', 'ON CONFLICT DO UPDATE: insert, or change if it is there. MySQL calls it ON DUPLICATE KEY UPDATE.', 'Many systems do not delete. They set deleted_at.']),
    chip('rules', 'Rules in the table', 'Constraints', [
      say('The last one who watches', ['Your program checks its input. But there will be a second program, an import, and somebody with a console at midnight. Only the **database** sees everything that is written.', 'So put what always has to be true into the table: NOT NULL, UNIQUE, CHECK, and foreign keys.']),
      guard('rules'),
      guard('foreign'),
    ], ['NOT NULL: must be there. UNIQUE: only once. CHECK: a condition. REFERENCES: has to exist.', 'ON DELETE CASCADE deletes the children as well. ON DELETE RESTRICT forbids it.', 'Two people can never register the same e-mail if UNIQUE stands guard, no matter how unlucky the timing.']),
    chip('normal', 'Say it once', 'Normal forms', [
      say('Two truths are no truth', ['If the address of Ana stands in each of her 40 orders, then she moves, and you change 39. Which one is right now?', 'So every fact is stored in **one** place: what depends on the customer goes to the customer, what depends on the order goes to the order. That is all behind the word **normalization**.']),
      lab('normalize'),
    ], ['Each column depends on the key, on the whole key, and on nothing but the key.', 'Many to many needs a table in between.', 'Copying on purpose is allowed if you know who keeps the copy fresh. Do it when you have measured, not before.']),
    chip('documents', 'Documents', 'MongoDB', [
      say('The whole folder instead of the cards', ['A relational database cuts an order into rows in several tables. **MongoDB** keeps it as one document, just the way your program uses it. Reading it is one single step.', 'The question is not "tables or documents", but: what is read together, and what is shared?'], { f: 'read', lines: [['{', ''], ['  _id: 4,', 'The key. MongoDB makes one by itself if you do not give any.'], ['  customer: { id: 4, name: "Dina", city: "Cebu" },', 'A document inside the document. The name is a copy, and the id leads to the original.'], ['  status: "delivered",', 'Documents of one collection may look different. So your program has to be careful, or you set up a schema that checks.'], ['  items: [', 'A list right inside. No join needed.'], ['    { sku: "rice", qty: 1, price: 265 },', ''], ['    { sku: "water", qty: 2, price: 25 }', ''], ['  ]', ''], ['}', '']] }),
      mongo('mfind'),
      mongo('mpath'),
      mongo('melem'),
      sort('embed'),
    ], ['Read together, stored together.', 'Embed what belongs to one document and stays short. Reference what is shared or grows.', 'A document has at most 16 MB.', 'Without a schema in the database, the schema is in your head. Better to write it down.']),
    chip('mongowrite', 'Changing documents', 'Atomic in one document', [
      say('One document, one step', ['A change to one document happens completely or not at all, and nobody sees it half done. So if everything that has to fit together is in **one** document, you do not need a transaction.', 'The trick is to put the condition into the filter: "take 3 out, but only if there are at least 3."']),
      mongo('mset'),
      mongo('mstock'),
      mongo('mtag'),
      mongo('mupsert'),
    ], ['$set changes fields, $inc adds, $push appends, $addToSet only if it is not there yet.', 'Condition and change in the same call. Then look at matchedCount.', 'Transactions over several documents exist, but they cost something.']),
    chip('pipeline', 'Pipelines', 'Aggregation in MongoDB', [
      say('An assembly line', ['The documents run past one station after the other. Each one takes what the last one has left over: $match sorts out, $unwind takes lists apart, $group piles up, $sort sorts.', 'It is the same as SQL, only that you write down the order yourself. So first throw out what you do not need.']),
      mongo('mgroup'),
      mongo('munwind'),
      mongo('mlookup'),
      mongo('msort'),
    ], ['$match is WHERE, $group is GROUP BY, $project is SELECT, $lookup is LEFT JOIN.', '$match and $sort at the front can use an index. Later on they cannot.', 'If you need $lookup everywhere, the data is cut in the wrong place.']),
    boss('boss-stats', 'Outage: the plan has changed', 'Nobody has changed a single line', [outage('stats')], ['The planner guesses from statistics. If they are old, it guesses wrong.', 'The same query can be a thousand times slower from one day to the next.']),
  ],
};
