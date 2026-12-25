import { boss, chip, dial, fix, lab, outage, say, sort, system, trace, type Board } from '../types.ts';

export const DESIGN_BOARD: Board = {
  id: 'design',
  title: 'System design',
  sub: 'From one server to a system that survives a sale',
  mask: ['#2f3ca3', '#242c6c'],
  chips: [
    chip('napkin', 'On the back of an envelope', 'Estimating', [
      say('Calculate before you build', ['Is it 10 requests a second or 100,000? The answer changes everything, and you can find it in two minutes. Round without mercy. It is only about the number of zeros.', 'A day has 86,400 seconds. Say **100,000**. So a million requests a day are 10 a second on average, and perhaps 30 at the busiest hour.'], { f: 'table', cols: ['Per day', 'Per second', 'At the busiest hour'], rows: [['1 million', '12', 'about 40'], ['10 million', '120', 'about 400'], ['100 million', '1,200', 'about 4,000'], ['1 billion', '12,000', 'about 40,000']] }),
      dial('estimate'),
    ], ['How many people, how many requests each, how large, how many at the busiest hour?', 'Reads and writes separately. Usually there are many more reads.', 'Storage: number per day × size × days.', 'In an interview they want to see how you think, not the exact number.'], [['1 day', '86,400 s, about 100,000'], ['1 million a day', 'about 12 a second'], ['1 KB × 1 million', '1 GB'], ['1 MB × 1 million', '1 TB']]),
    chip('sharing', 'Sharing the work', 'Load balancers', [
      say('More hands', ['One server is not enough. You can buy a bigger one (that is **vertical**, and there is an end to it), or put several next to each other (**horizontal**). Then somebody has to share out the work.', 'That only works if the servers remember nothing. If a session is in the memory of server 1, then server 2 does not know the customer. So put sessions into Redis or into the database.']),
      lab('balancer'),
      fix('leastBusy', 0),
      system('grow'),
    ], ['Round robin: one after the other. Least connections: the one with the least to do.', 'A health check takes sick servers out.', 'Stateless servers can come and go at any time.', 'The balancer itself must not be alone, either.']),
    chip('spare', 'One of them dies', 'Redundancy', [
      say('Everything breaks at some point', ['If you have a thousand disks, one breaks nearly every month. So do not ask "will it break?", but "what happens when it breaks?" Anything that exists only **once** is where your outage will begin.', 'For every box in your drawing ask: what if I cross it out?']),
      dial('nines'),
      system('spare'),
    ], ['One after another the chances multiply, and it gets worse. Side by side it gets better.', 'Plan so that the rest is enough if one is missing.', 'Two servers on the same power plug are one server.'], [['99%', '3.65 days a year'], ['99.9%', '8.8 hours a year'], ['99.99%', '53 minutes a year']]),
    chip('hot', 'The database sweats', 'Cache first', [
      say('Look where it hurts', ['The app servers are bored, but the database is at 100%. More app servers would only make it worse. So find the narrowest place first, and only widen that one.', 'Before you buy a bigger database: do the same questions come up again and again? Then a cache takes them away.']),
      system('hot'),
    ], ['Only the narrowest place counts. Everything else is a waste of money.', 'The order: right index, better query, cache, read copies, bigger machine, shards.', 'Measure, change one thing, measure again.']),
    chip('copies', 'Copies of the data', 'Replication', [
      say('One writes, many read', ['The **leader** takes all the writes and sends them on to the copies, the **followers**. They can answer reads, and one of them takes over if the leader dies.', 'The catch: the copies are a little behind, usually only milliseconds. You save your new address, the page loads from a copy, and the old address is there. So read your own changes from the leader.'], { f: 'flow', h: 50, nodes: [['a', 'App', 12, 24], ['l', 'Leader', 52, 24], ['f', 'Copy 1', 90, 8], ['g', 'Copy 2', 90, 41]], hops: [['a', 'l', 'Write: the new address.'], ['l', 'a', 'Saved.'], ['l', 'f', 'Here is the change. It takes 20 ms.'], ['a', 'f', 'Read 5 ms later: still the old address!'], ['l', 'g', 'The second copy is even later today.']] }),
      system('failover'),
      lab('quorum'),
      dial('sample'),
    ], ['Asynchronous: fast, but the last moments can be lost. Synchronous: safe, but each write waits for a copy.', 'Copies help with reading, never with writing.', 'W + R > N: then every read sees the last write.', 'A copy is not a backup. It copies your DELETE as well.']),
    chip('shards', 'Cut it up', 'Sharding', [
      say('When one is too small to write everything', ['Copies do not help with writing, because each one has to write everything as well. At some point the data itself has to be split: customers 1 to a million here, the rest there. That is **sharding**.', 'The most important decision is the **key**. If everything about a customer lies on one shard, most questions only need one. If you cut by day, all of today\'s writes hit the same one.']),
      lab('sharding'),
      system('writes'),
    ], ['Choose the key so that the usual questions only need one shard.', 'Joins and transactions across shards are painful.', 'It is very hard to undo. So do it last, not first.', 'A celebrity can overload a single shard: hot key.']),
    chip('ring', 'Who owns this key?', 'Consistent hashing', [
      say('Do not move everything', ['Key modulo number of servers: that is simple. But if a fourth server comes, nearly all keys move, and your cache is as good as empty.', 'So put servers and keys on a **ring**. A key belongs to the next server clockwise. A new server only takes over a piece from its neighbour.']),
      lab('ring'),
      fix('ring', 0),
    ], ['A new server only moves about 1/n of the keys.', 'Each server gets many places on the ring, so that it is shared out evenly.', 'Used in Cassandra, DynamoDB and in many caches.']),
    chip('agree', 'Who is in charge?', 'Consensus', [
      say('A vote', ['If the leader dies, somebody has to take over, and only **one**. Two leaders write two different truths. So the servers vote. Whoever gets more than half of the votes leads.', 'That is why such groups have 3 or 5 members, not 4. More than half of 4 is 3, so 4 cannot lose more than 3 can. And if nobody has a majority, everything stands still. That is on purpose.']),
      lab('raft'),
      sort('cap'),
      fix('mostly', 0),
    ], ['More than half has to agree. 3 can lose one, 5 can lose two.', 'Two majorities always share at least one member. So there can never be two.', 'Raft and Paxos do this. You find them in etcd, Consul, ZooKeeper and Kafka.', 'Do not build it yourself.']),
    chip('bots', 'Not only friends', 'Protection at the door', [
      say('Most visitors are not people', ['Scripts read your prices, try out passwords, or simply knock too often. If you let all of them through to the database, your customers pay for it.', 'So turn them away as **early** as possible, where it costs the least.']),
      system('bots'),
      trace('window429'),
    ], ['The earlier you say no, the cheaper it is.', 'Limits per user, per key, per address, and for the most expensive endpoints extra ones.', 'If it is too much, rather serve some well than all badly: load shedding.']),
    chip('slow', 'Slow is worse than dead', 'Timeouts and breakers', [
      say('How a small thing drags down everything', ['The payment service needs ten seconds instead of 0.1. Each of your requests waits for it and holds a thread and a connection. After a minute all of them are busy waiting, and now even people who only look around get nothing.', 'So: a **timeout** on every call, and a **circuit breaker** that stops asking for a while when nearly everything fails.']),
      system('partner'),
    ], ['No call over the network without a timeout. Ever.', 'The breaker is closed, open, or half open to try it out.', 'Think about what you show instead: an old price, "we will tell you by mail".', 'Bulkhead: give each partner its own small pool, so that it cannot take everything.']),
    chip('ids', 'A number for everything', 'IDs', [
      say('Who is counting?', ['1, 2, 3 is simple, as long as one database counts. With several, somebody would have to ask each time. So you make IDs that will never come twice, without asking anybody.', 'A **UUID** has 128 bits. Version 4 is pure chance. Version 7 begins with the time, so new ones are always at the end. Snowflake IDs put time, machine and a small counter into 64 bits.']),
      sort('ids'),
    ], ['Counter: short, but it gives away how many you have.', 'UUID v4 as a key makes inserts into large tables slow, v7 does not.', 'Never use the ID as a secret. Check who may see it.']),
    chip('links', 'Design: a link shortener', 'The classic interview question', [
      say('Small, but complete', ['**What shall it do?** Make a short code from a long address, and lead everybody there who opens it. **How much?** 5 million new ones a day, 100 times as many clicks. **What matters?** Opening has to be fast, and it must not fail.', 'So: a table code → address, a cache in front of it, and a clever way to make codes.'], { f: 'flow', h: 50, nodes: [['b', 'Browser', 14, 24], ['a', 'App', 48, 24], ['c', 'Cache', 88, 8], ['d', 'Database', 86, 41]], hops: [['b', 'a', '`GET /x7Kq2pA`'], ['a', 'c', 'Do you know x7Kq2pA?'], ['a', 'd', 'Only if the cache does not know it. One look by primary key.'], ['a', 'b', '`302 Found`, `Location: https://…`. With **301** the browser would remember it, and you would never count this visitor again.']] }),
      dial('short'),
      system('links'),
    ], ['301: the browser remembers it. Saves load, but you cannot count or change it any more. 302: it asks each time.', 'Code from a counter in base 62, or by chance with a check.', 'Count clicks through a queue, not while redirecting.']),
    chip('feed', 'Design: a feed', 'Push or pull', [
      say('Who does the work?', ['You open the app and see the newest posts of 300 people whom you follow. Collect them at that moment from 300 places? That is slow. Or write each post into the feeds of all followers beforehand? With 40 million followers that is a lot of writing.']),
      sort('feedways'),
      system('feed'),
    ], ['Push for most people, pull for the few very big ones.', 'The feed only holds IDs. The posts themselves come from a cache.', 'Pictures go to object storage and a CDN, never through your app.', 'Next page by cursor, not by offset.']),
    chip('search2', 'Design: a search', 'The inverted index', [
      say('Not: what is in this text? But: where is this word?', ['LIKE \'%rice%\' reads every product. With ten million of them that takes forever, and it does not find "rcie". A search engine makes a list for every **word** while saving: which texts contain it?', 'Searching then only means comparing a few short lists.']),
      lab('inverted'),
    ], ['The work is done while writing, so that reading is fast.', 'The search is a copy. The truth stays in the database, and events keep the copy fresh.', 'Before you set up Elasticsearch, try the text search of PostgreSQL.']),
    chip('tickets', 'Design: concert tickets', 'A wave at noon', [
      say('Few seats, many hands', ['At 12:00 a hundred thousand people want 5,000 seats. Nobody may get a seat that is already sold, and whoever only reserves must not block it for ever.', 'Reserve with an end: UPDATE seats SET held_by = 7, until = now() + 10 minutes WHERE id = 12 AND (held_by IS NULL OR until < now()). If one row changes, the seat is yours.'], { f: 'layers', items: [['Waiting room', 'Lets in only as many as the shop can handle. The others see their place in the line.'], ['Reserve', 'One atomic UPDATE per seat, with an end after ten minutes.'], ['Pay', 'With an idempotency key. If it fails, the seat becomes free by itself.'], ['Everything else', 'Mail, PDF, statistics: into the queue.']] }),
      system('tickets'),
    ], ['The narrowest place is the row of the seat. Keep that step as short as possible.', 'A waiting room protects the system and is fairer than chance.', 'Reservations need an end.']),
    boss('boss-split', 'Outage: forty-three seconds', 'And two truths', [outage('split')], ['Switching over automatically can lose data.', 'Correct data is worth more than a quick end.']),
    boss('boss-sale', 'Boss: the 12.12 sale', 'Everything at once', [system('sale')], ['Protection at the door, CDN, cache, queue, copies: each part takes away a different load.', 'First find out what kills you, then build against exactly that.']),
  ],
};
