import { boss, chip, dial, fix, lab, order, outage, say, sort, system, trace, type Board } from '../types.ts';

export const DESIGN_BOARD: Board = {
  id: 'design',
  title: 'System design',
  sub: 'Put it all together, from a feed to a big sale',
  mask: ['#2f3ca3', '#242c6c'],
  chips: [
    chip('howto', 'Where do I begin?', 'Seven steps', [
      say('Do not begin with the boxes', ['"Design a photo app." Most people draw a box called "load balancer" at once. But why should there be one? For ten people a single small server is enough.', 'System design is not drawing. It is **asking and deciding**: what has to work, how many come, what may never go wrong, and what may be left out? The boxes come out of that nearly by themselves.']),
      order('design'),
    ], ['Questions, numbers, endpoints, data, simple picture, narrowest place, failures.', 'Every box answers a problem. If you do not know which one, leave it out.', 'There is no right answer, only good reasons.', 'The simplest version that works is where you begin, not where you give up.']),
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
      say('Small, but complete', ['**What does it have to do?** Make a short code from a long address, and lead everybody there who opens it. **How much?** 5 million new ones a day, 100 times as many clicks. **What matters?** Opening has to be fast, and it must not fail.', 'So: a table code → address, a cache in front of it, and a clever way to make codes.'], { f: 'flow', h: 50, nodes: [['b', 'Browser', 14, 24], ['a', 'App', 48, 24], ['c', 'Cache', 88, 8], ['d', 'Database', 86, 41]], hops: [['b', 'a', '`GET /x7Kq2pA`'], ['a', 'c', 'Do you know x7Kq2pA?'], ['a', 'd', 'Only if the cache does not know it. One look by primary key.'], ['a', 'b', '`302 Found`, `Location: https://…`. With **301** the browser would remember it, and you would never count this visitor again.']] }),
      dial('short'),
      system('links'),
    ], ['301: the browser remembers it. Saves load, but you cannot count or change it any more. 302: it asks each time.', 'Code from a counter in base 62, or by chance with a check.', 'Count clicks through a queue, not while redirecting.']),
    chip('feed', 'Design: a feed', 'Push or pull', [
      say('Who does the work?', ['You open the app and see the newest posts of 300 people whom you follow. Collect them at that moment from 300 places? That is slow. Or write each post into the feeds of all followers beforehand? With 40 million followers that is a lot of writing.']),
      sort('feedways'),
      system('feed'),
    ], ['Push for most people, pull for the few very big ones.', 'The feed only holds IDs. The posts themselves come from a cache.', 'Pictures go to object storage and a CDN, never through your app.', 'Next page by cursor, not by offset.']),
    chip('chat', 'Design: a chat', 'An open line to everybody', [
      say('The server has to speak first', ['With HTTP the phone asks and the server answers. In a chat it has to be the other way round: Ben gets a message without asking for it. So every phone keeps a line open, a **WebSocket**.', 'Two hundred thousand open lines do not fit into one server. So Ana is connected to one, and Ben to another. And in between, not a single message may get lost.'], { f: 'flow', h: 46, nodes: [['a', 'Ana', 10, 22], ['x', 'Server 1', 38, 10], ['y', 'Server 2', 68, 36], ['b', 'Ben', 92, 22], ['r', 'Who is where?', 72, 8]], hops: [['a', 'x', '"hi", with an ID that the phone has made up.'], ['x', 'a', 'One tick: it is saved, as number 4,711 in this chat.'], ['x', 'r', 'Where is Ben? On server 2.'], ['x', 'y', 'Please hand it to Ben.'], ['y', 'b', 'Pushed through the open line.'], ['b', 'y', 'Got it. Now Ana sees two ticks.']] }),
      order('message'),
      dial('sockets'),
    ], ['Save first, then confirm, then hand it on.', 'The phone gives the message its ID, the server gives it its number.', 'Whoever comes back asks: what came after the last number I have?', 'Big groups are like a feed: for ten thousand members, let them fetch it.']),
    chip('uploads', 'Design: a place for files', 'Big things past the server', [
      say('Do not carry it yourself', ['A friend sends you a wardrobe. You do not have it delivered to your office just to send it on from there to your apartment. You give the driver the address and the key.', 'It is the same with a video of 2 GB. Your server checks who may do what, and gives out a **signed address**. The file goes straight to the storage.'], { f: 'table', cols: ['What', 'Where'], rows: [['name, owner, size, who may see it', 'database'], ['the bytes', 'object storage, such as S3'], ['small previews', 'object storage and CDN'], ['the text inside, for searching', 'search index']] }),
      order('upload'),
    ], ['The database only knows where the file is, never what is in it.', 'A file under the hash of its content is stored only once, however many people have it.', 'Big files in parts, so that you can go on after a break.', 'Never serve what strangers upload from your own address without checking it.']),
    chip('wallet', 'Design: a wallet', 'Money never just appears', [
      say('Do not overwrite the balance', ['`UPDATE wallets SET balance = 620`: and if somebody asks why it is 620, nobody knows. With money you write down every single movement, and never change it again: from whom, to whom, how much. The balance is the sum of it.', 'Every movement has two sides. What one loses, the other one gets. So everything together always adds up to **zero**. If it does not, something is wrong, and you notice at once. Merchants have been doing this for more than five hundred years.']),
      trace('ledger'),
      fix('ledger', 0),
      fix('ledger', 1),
    ], ['Double-entry: every booking takes from one account and gives to another.', 'Bookings are never changed. A mistake gets a second booking that takes it back.', 'You may store the balance as well, for speed. But it has to be possible to calculate it again.', 'Every transfer carries an idempotency key.', 'Whole centavos, never floating point.']),
    chip('notify', 'Design: notifications', 'The right one, once, and not at night', [
      say('Easy to send, hard to do well', ['An event comes in: "parcel delivered". Who wants to know about it? By push, mail or text message? In which language? Has she switched it off? Is it three in the morning where she is? Have we told her already?', 'The sending itself is done by others: Apple, Google, a mail service. Your work is all the questions before that.'], { f: 'layers', items: [['Event', 'Something happened. It lands in a queue.'], ['Who and how?', 'Settings of the person: which channel, which language.'], ['Now, or later?', 'Quiet hours in her time zone. Ten of the same kind become one.'], ['Once only', 'A key of event, person and channel, with a UNIQUE rule.'], ['Send', 'One line per channel, so that slow mails do not hold up the push. Try again wisely.']] }),
      fix('quiet', 0),
      trace('quiet'),
    ], ['A line of its own for each channel.', 'Important first: the login code must not wait behind the newsletter.', 'Save the time zone of the person, not only the hour.', 'Addresses die. If the mail comes back, stop sending there.']),
    chip('near', 'Design: who is near?', 'Drivers on a map', [
      say('Do not measure to everybody', ['Fifty thousand drivers send their position every few seconds. A customer asks: who is near me? Calculating the distance to all fifty thousand for each question is far too much.', 'So cut the map into **squares**, and remember for each one who is in it. Then you only look into the square of the customer and the eight around it. If too few are there, take bigger squares.'], { f: 'cells', items: ['A7', 'B7', 'C7', 'A8', 'you', 'C8', 'A9', 'B9', 'C9'], on: [4], label: 'Your square and the eight around it' }),
      trace('nearby'),
      fix('nearby', 0),
    ], ['Never only the own square. The nearest driver may be right across the border.', 'Geohash and H3 give every square a short name. Neighbors often share its beginning.', 'Positions belong into memory, for example Redis with GEOADD. The old ones may disappear.', 'PostGIS can do it in the database, with a GiST index.']),
    chip('search2', 'Design: a search', 'The inverted index', [
      say('Not: what is in this text? But: where is this word?', ['LIKE \'%rice%\' reads every product. With ten million of them that takes forever, and it does not find "rcie". A search engine makes a list for every **word** while saving: which texts contain it?', 'Searching then only means comparing a few short lists.']),
      lab('inverted'),
    ], ['The work is done while writing, so that reading is fast.', 'The search is a copy. The truth stays in the database, and events keep the copy fresh.', 'Before you set up Elasticsearch, try the text search of PostgreSQL.']),
    chip('tickets', 'Design: concert tickets', 'A wave at noon', [
      say('Few seats, many hands', ['At 12:00 a hundred thousand people want 5,000 seats. Nobody may get a seat that is already sold, and whoever only reserves must not block it forever.', 'Reserve with an end: UPDATE seats SET held_by = 7, until = now() + 10 minutes WHERE id = 12 AND (held_by IS NULL OR until < now()). If one row changes, the seat is yours.'], { f: 'layers', items: [['Waiting room', 'Lets in only as many as the shop can handle. The others see their place in the line.'], ['Reserve', 'One atomic UPDATE per seat, with an end after ten minutes.'], ['Pay', 'With an idempotency key. If it fails, the seat becomes free by itself.'], ['Everything else', 'Mail, PDF, statistics: into the queue.']] }),
      system('tickets'),
    ], ['The narrowest place is the row of the seat. Keep that step as short as possible.', 'A waiting room protects the system and is fairer than chance.', 'Reservations need an end.']),
    boss('boss-split', 'Outage: forty-three seconds', 'And two truths', [outage('split')], ['Switching over automatically can lose data.', 'Correct data is worth more than a quick end.']),
    boss('boss-sale', 'Boss: the 12.12 sale', 'Everything at once', [system('sale')], ['Protection at the door, CDN, cache, queue, copies: each part takes away a different load.', 'First find out what kills you, then build against exactly that.']),
  ],
};
