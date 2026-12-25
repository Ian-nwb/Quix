import { boss, chip, dial, index, lab, order, outage, race, say, sort, type Board } from '../types.ts';

export const INSIDE_BOARD: Board = {
  id: 'inside',
  title: 'Databases: inside',
  sub: 'Indexes, transactions, and what happens on the disk',
  mask: ['#23405c', '#1a2d42'],
  chips: [
    chip('pages', 'Where the rows live', 'Pages and full scans', [
      say('A book without an index', ['A table is stored in **pages** of 8 KB, and in each of them there are perhaps a hundred rows, in the order in which they came in. The database always reads whole pages.', 'If you are looking for one row and there is no index, it has to read all of them. That is called a **full scan** (PostgreSQL says Seq Scan). With 100 rows nobody notices. With 100 million it is a coffee break.']),
      lab('indexScan'),
      index('one'),
    ], ['The disk is read in pages, not in rows.', 'A full scan is fine if you need most of the rows anyway.', 'EXPLAIN shows you what the database is up to. EXPLAIN ANALYZE also does it, and measures.'], [['One page', '8 KB in PostgreSQL'], ['Full scan', 'O(n)'], ['With an index', 'O(log n)']]),
    chip('btree', 'The B-tree', 'Four steps to a billion', [
      say('A tree with hundreds of children', ['A search tree with two children is deep: 30 levels for a billion. Each level could be a trip to the disk. So databases put **hundreds** of keys into one page. Then three or four levels are enough.', 'The leaves are linked to each other in order. So "from here on upward" is only walking along.']),
      lab('btree'),
    ], ['Each node is a page with hundreds of keys. So the tree is wide and flat.', 'Good for =, <, >, BETWEEN, ORDER BY, and for beginnings of words.', 'Every index has to be kept up to date with each write. Five indexes, five times the work.'], [['Levels for a billion rows', '4 or so'], ['Find', 'O(log n)'], ['Next one in order', 'O(1)']]),
    chip('index2', 'Two columns', 'The order matters', [
      say('Like a phone book', ['An index on (city, status) is sorted by city first, and only inside each city by status. So it helps you to find "Cebu" or "Cebu and waiting". For "waiting" alone it is useless, just like a phone book in which you look for everybody called Ana.', 'The rule: what is compared with **equal** goes first, then the **range**.'], { f: 'table', cols: ['city', 'status', 'row'], rows: [['Cebu', 'delivered', '1, 3, 4'], ['Cebu', 'waiting', '7, 10'], ['Davao', 'delivered', '9'], ['Manila', 'delivered', '2, 6'], ['Manila', 'waiting', '5']], caption: 'All the "waiting" ones are scattered. But within Cebu they lie next to each other.' }),
      index('two'),
      index('range'),
      index('prefix'),
    ], ['From left to right: (a, b, c) helps for a, for a and b, for all three. Not for b alone.', 'Equal first, then sorting, then ranges.', 'WHERE LOWER(email) = … does not use an index on email. It needs one on LOWER(email).']),
    chip('index3', 'What else an index can do', 'Sorting and covering', [
      say('Already sorted', ['An index is sorted. So if you need the newest five orders of a customer, and the index is on (customer, day), then they lie next to each other at the end. Nothing has to be sorted, and after five entries it is done.', 'And if everything that you ask for is already in the index, the table does not even have to be opened.']),
      index('sort'),
      index('cover'),
    ], ['ORDER BY with LIMIT and the right index: practically free.', 'A covering index answers all by itself.', 'An index that nobody uses costs something with every write. Look for them and drop them.', 'On a running system: CREATE INDEX CONCURRENTLY, otherwise writers have to wait.']),
    chip('nplus', 'A hundred and one queries', 'N + 1', [
      say('The bug of every ORM', ['Load 100 orders: one query. Then, in a loop, the name of the customer for each: 100 more queries. Each is fast. But 100 trips over the network are not.', 'You do not see it in the code, because `order.customer.name` looks so harmless. You see it in the log.'], { f: 'read', lines: [['SELECT * FROM orders LIMIT 100', '1 query, 3 ms.'], ['SELECT * FROM customers WHERE id = 1', 'And then, for every single order …'], ['SELECT * FROM customers WHERE id = 2', '… one more …'], ['SELECT * FROM customers WHERE id = 1', '… even if it was loaded already.'], ['… 97 more', 'Together about 100 ms, and most of it is waiting.']] }),
      dial('nplus'),
    ], ['Load what belongs together in one go: a JOIN, or WHERE id IN (…).', 'In ORMs: include, with, preload, joinedload, Include, JOIN FETCH.', 'Switch on the query log while you develop, and count.']),
    chip('tx', 'All or nothing', 'Transactions', [
      say('Two steps that belong together', ['Take 500 from Ana, give 500 to Ben. If the power goes out in between, the money is gone. So both steps go into a **transaction**: either both happen, or none.', 'BEGIN starts it, COMMIT makes it valid, ROLLBACK forgets it. And until the COMMIT nobody else sees any of it.'], { f: 'layers', items: [['Atomic', 'All or nothing. After a crash, half a transaction is undone.'], ['Consistent', 'All rules of the table hold before it and after it.'], ['Isolated', 'Transactions at the same time do not get in each other\'s way. How well they are kept apart, you can choose.'], ['Durable', 'What was confirmed stays, even if the plug is pulled a millisecond later.']] }),
      race('transfer'),
    ], ['Whatever only makes sense together belongs into one transaction.', 'Keep it short. Never call another service in the middle of one, because it holds its locks all that time.', 'An exception has to lead to a ROLLBACK.']),
    chip('lost', 'Two want the last one', 'Lost updates', [
      say('Read, think, write', ['There is one bag of rice left. Two people click at the same moment. Both programs read "1 left", both think "that is enough", both write 0. One bag, two buyers.', 'A transaction alone does **not** help here. In between reading and writing, somebody else can always slip in. You need a lock, a version, or you leave the arithmetic to the database.']),
      race('lastItem'),
      race('signup'),
    ], ['Best of all in one step: UPDATE … SET stock = stock - 1 WHERE id = 7 AND stock >= 1. Then look at the number of rows.', 'Pessimistic: SELECT … FOR UPDATE. The others wait.', 'Optimistic: a version column. Whoever comes second tries again.', '"First check whether it exists, then insert" is always a race. UNIQUE is the answer.']),
    chip('iso', 'What do I get to see?', 'Isolation and MVCC', [
      say('Everybody has their own photo', ['PostgreSQL does not overwrite rows. It writes a new **version** and keeps the old one. Every transaction sees the versions that fit its point in time, like a photo. So readers never wait for writers.', 'How old the photo may be is the **isolation level**.'], { f: 'table', cols: ['Level in PostgreSQL', 'New photo', 'Can still go wrong'], rows: [['Read committed', 'for every query', 'two reads, two answers; lost updates'], ['Repeatable read', 'one for all', 'write skew'], ['Serializable', 'one, and it watches', 'nothing, but it may ask you to try again']] }),
      lab('mvcc'),
      race('skew'),
    ], ['Read committed is the usual setting in PostgreSQL. MySQL uses repeatable read.', 'Two that check the same condition and change different rows: write skew. Only serializable or a lock helps.', 'Old versions are cleaned up by VACUUM. A transaction that stays open for hours prevents that.']),
    chip('dead', 'After you', 'Deadlocks', [
      say('Two people in a narrow door', ['Transaction A holds row 1 and wants row 2. Transaction B holds row 2 and wants row 1. Both wait for ever. The database notices after about a second, and throws one of them out.', 'The cure is a rule that everybody keeps: always lock in the **same order**.']),
      race('deadlock'),
    ], ['Always in the same order, for example by id.', 'The one that was thrown out simply tries again.', 'Short transactions meet less often.']),
    chip('wal', 'After the power cut', 'The write-ahead log', [
      say('First write down what you are going to do', ['Changing pages all over the disk is slow. And if the power fails in the middle, some are new and some are old. So the database first writes a short note at the end of a file: the **write-ahead log**. As soon as the note is safely on the disk, it says OK.', 'The pages themselves follow later. After a crash it reads the notes and catches up.']),
      lab('wal'),
    ], ['First the log, then the data. At COMMIT only the log has to be on the disk.', 'After a crash: do again what was confirmed, forget the rest.', 'The same log is sent to the copies. That is how replication works.', 'With the log and an old backup you can go back to any second.']),
    chip('lsm', 'Write first, tidy up later', 'LSM trees', [
      say('When there is much more writing than reading', ['A B-tree has to find the right page for every write. An **LSM tree** does not: it collects changes in memory, and now and then writes a sorted file. Files are never changed. They are only merged in the background.', 'That makes writing very fast. Reading has to look into several files, and a Bloom filter says which ones it can skip.']),
      lab('lsm'),
    ], ['Fast at writing: Cassandra, RocksDB, ScyllaDB.', 'Deleting means writing a tombstone. The data only goes away at the next merge.', 'B-tree for mixed work, LSM for floods of writes.']),
    chip('migrate', 'Change a running table', 'Migrations', [
      say('Two versions at the same time', ['When a new version goes live (that is a **deploy**), the old and the new one run side by side for a few minutes. Both have to get along with the table. So you can never simply rename a column.', 'Each change is a small numbered file, a **migration**. It is stored with the code, and it runs the same way everywhere.']),
      order('expand'),
    ], ['Expand, copy, switch, contract. Every step works with the version before and after it.', 'On big tables: make indexes CONCURRENTLY, copy in batches, and set a lock_timeout.', 'Never change a migration that has already run. Write a new one.']),
    chip('pool', 'Connections', 'The pool', [
      say('Do not dial anew every time', ['Opening a connection to PostgreSQL costs several milliseconds, and each one is a process of its own on the server with its own memory. So your program keeps a few open and lends them out: the **pool**.', 'More is not better. The database has perhaps 16 cores. 500 connections do not make it faster, they only get in each other\'s way.']),
      dial('pool'),
    ], ['A small pool with a short queue beats a big one.', 'All servers together count, not each one alone.', 'Always give them back, also after an error.', 'Many small functions in the cloud need a pooler in front, like PgBouncer.']),
    chip('stores', 'Which one shall it be?', 'Choosing a database', [
      say('Start with the boring one', ['One PostgreSQL can do more than most projects will ever need: tables, JSON, search in text, places on a map, queues. Every additional system has to be backed up, watched and understood at 3 AM.', 'So add another one only when you can say exactly which pain it takes away.']),
      sort('stores'),
    ], ['Relational for everything with money and relations.', 'Key and value for short-lived things and counting.', 'Object storage for files. Search engines for search.', 'Columns instead of rows for statistics over billions: ClickHouse, BigQuery.']),
    boss('boss-pool', 'Outage: nobody gets a connection', 'Everything waits', [outage('poolout')], ['A connection that is not given back is lost.', 'One slow query can use up the pool for everybody.']),
    boss('boss-backup', 'Outage: 300 GB in two seconds', 'And five backups that are none', [outage('backup')], ['A backup that was never restored is only a hope.', 'Practise it once a month, with a stopwatch.']),
  ],
};
