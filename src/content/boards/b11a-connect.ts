import { boss, chip, dial, fix, order, outage, race, say, sort, trace, type Board } from '../types.ts';

export const CONNECT_BOARD: Board = {
  id: 'connect',
  title: 'Connecting systems',
  sub: 'Integration: when two systems have to understand each other',
  mask: ['#0c5a8c', '#0e3f61'],
  chips: [
    chip('styles', 'Four ways to talk', 'File, database, call, message', [
      say('Nobody lives alone', ['Your shop needs a payment company, a parcel company, the bank, the tax office, and the old warehouse program from 2009. All of them were built by other people, in other languages, with other ideas. **System integration** means that they work together all the same.', 'Every connection is one of four kinds. Learn to tell them apart, and half of the work is done.'], { f: 'layers', items: [['A file', 'One writes it, the other reads it later. Simple and robust, but slow.'], ['The same database', 'Both use the same tables. Quick to build. But whoever changes a table breaks the other one.'], ['A call', 'Ask and wait for the answer: REST, gRPC. Fresh, but the other one has to be awake.'], ['A message', 'Say what has happened and go on: queue, Kafka, webhook. Nobody waits, but nobody knows exactly when it arrives.']] }),
      sort('styles4'),
    ], ['File, shared database, call, message.', 'Do I need the answer to go on? Then a call. If not, a message.', 'Never let somebody else read your tables. A table is not a promise, an API is.']),
    chip('hub', 'Each with each?', 'Point to point, or a middle', [
      say('A ball of string', ['Three systems, three connections: no problem. Now a fourth one comes, then a tenth. If everybody talks to everybody, each new one brings a new connection to **all** the others. After a few years nobody knows any more who gets what from whom.', 'So put something in the middle that carries messages. Everybody only knows the middle.'], { f: 'table', cols: ['Systems', 'Each with each', 'Through a middle'], rows: [['3', '3', '3'], ['5', '10', '5'], ['10', '45', '10'], ['20', '190', '20']] }),
      dial('wires'),
    ], ['n systems, each with each: n × (n − 1) / 2 connections.', 'The middle carries messages. It does not decide anything.', 'The middle must not be alone, or its failure is everybody\'s failure.', 'Keep a list: who sends what to whom, and whom do I call if it stops?']),
    chip('frontdoor', 'One front door', 'API gateway', [
      say('Do not let everybody run through the house', ['Behind your shop there are eight services now. Should the app know all eight addresses, and should each service check by itself whether a token is real? Then you build the same thing eight times, and forget it once.', 'An **API gateway** is one door for all. It checks who you are, counts how often you come, and shows you the way.']),
      sort('door'),
    ], ['The same for all goes into the gateway: HTTPS, tokens, limits, the way, a request ID.', 'Whether **this** person may see **this** order is known only by the service.', 'A backend for frontend puts together what one certain app needs.', 'The gateway is a single point for everybody. Run at least two of them.']),
    chip('mapping', 'Their words, your words', 'Translating at the border', [
      say('7 means delivered', ['The parcel company sends `"st": 7`. You could write 7 into your database and `if state == 7` into your code, in forty places. Then they change something, or you change the parcel company, and you search for weeks.', 'So put a translator at the border. It alone knows their words. Behind it there are only yours. The strict name for it is **anti-corruption layer**.']),
      sort('mapping'),
      fix('cents', 0),
      trace('cents'),
    ], ['One place per partner that translates, in both directions.', 'Store the original message as well. You will need it when you argue about who was wrong.', 'Money as whole centavos, times in UTC, units in the name.', 'Refuse what you do not understand, and say so in the log. Do not guess.']),
    chip('pulling', 'Ask again and again', 'Polling with a cursor', [
      say('Anything new?', ['Many partners can only be asked. So every minute a program asks: "what has changed since the last time?" It remembers how far it has come, and next time it goes on from there. This mark is called a **cursor**.', 'It sounds harmless. But this small program loses orders in countless companies, and hardly anybody knows why.']),
      race('cursor'),
      dial('theirlimit'),
    ], ['Save the cursor only when the work is done, in the same transaction.', 'Look back a little, and skip what you already know.', 'Expect the same row twice. Decide by its key whether it is new.', 'Respect their limits. Read Retry-After.', 'Asking every minute means up to a minute late. If that is too slow, let them call you.']),
    chip('hooks', 'They call you', 'Webhooks', [
      say('Do not ring, we will ring you', ['Instead of asking a thousand times whether the money has come, you give the payment company an address. When something happens, it sends you a POST. That is a **webhook**: an ordinary request, only the other way round.', 'But now you are the server, and the internet is not polite. The same event comes twice, or too early, or from somebody who only pretends. You know the order of the steps already. Now for the wrong order of the events.'], { f: 'flow', h: 44, nodes: [['p', 'Partner', 16, 22], ['h', 'Webhook', 52, 22], ['q', 'Queue', 88, 8], ['w', 'Worker', 88, 36]], hops: [['p', 'h', '`POST /webhooks/pay`, event 812, signed.'], ['h', 'q', 'Signature good, not seen before. Save it.'], ['h', 'p', '`200`. All of that in a few milliseconds.'], ['q', 'w', 'Now the real work, in peace.'], ['p', 'h', 'Event 812 again! No problem, you know it already.']] }),
      race('hooks'),
    ], ['Check the signature over the raw bytes, and how old the message is.', 'Save, answer 200, and only then work.', 'Every event can come twice, late, or in the wrong order.', 'Do not rely on them alone. Ask once a night whether you have missed something.']),
    chip('files', 'The file at two in the morning', 'Batch imports', [
      say('Old, ugly, and everywhere', ['Banks, big stores and public offices exchange files at night, and they will still do so in twenty years. A CSV file looks simple: one line per row, commas in between. Until a product is called "rice, white, 5 kg".', 'And then the file is only half there because it is still being written, or it comes twice, or not at all. A good import expects all of this.']),
      order('nightly'),
      fix('csv', 0),
      trace('csv'),
    ], ['Do not cut CSV at the commas yourself. Use a library.', 'First into a table of its own, then check, then take it over in one go.', 'It must be possible to run it twice.', 'The most important alarm: the file did not come.']),
    chip('intwo', 'Keep two in step', 'CDC and ETL', [
      say('One truth, many copies', ['The search needs the products, the statistics need the orders, the warehouse needs both. So there are copies. The question is how the changes get there.', 'A database writes every change into a **log** first, the write-ahead log that you know already. Others can read along in this log: **change data capture**. Or a job copies everything once a night: extract, transform, load, in short **ETL**.']),
      sort('twins'),
    ], ['Write down who owns the truth. All the others are copies.', 'CDC sees every change, also those made by hand. It tells you what changed, not why.', 'Never write into two databases one after the other. Write into one, and let the rest follow.']),
    chip('recon', 'Trust, but count', 'Reconciliation', [
      say('Every evening they count the money', ['A cashier counts the drawer every evening, although every sale was typed in. Not because anybody steals, but because mistakes happen, and you want to know of them today and not in March.', 'Do the same with every partner. Once a day compare: which payments do **we** have, and which do **they** have? What is only on one side is a mistake that somebody has to look at.']),
      fix('differences', 1),
      trace('differences'),
      fix('differences', 0),
    ], ['Compare not only the sums. Two mistakes can cancel each other out.', 'Whatever goes over a border gets lost sometimes. The question is only whether you notice.', 'Repair by asking again, not by hand in the database.', 'Zero differences for a year? Check whether the comparison still runs.']),
    chip('poison', 'The note that nobody can read', 'Dead letter queue', [
      say('One bad apple stops them all', ['A message comes in with a product that does not exist. The worker fails, puts it back, takes it again, fails again. Meanwhile ten thousand good ones wait behind it.', 'So count the attempts. After three or five, the message goes into another line: the **dead letter queue**. The rest goes on, and tomorrow somebody looks at what is in there.']),
      trace('parked'),
      fix('parked', 1),
      fix('parked', 0),
    ], ['Try again if it may be better later: timeout, 503, 429.', 'Put it aside if it will never work: broken data, 400, 404.', 'A dead letter queue that nobody looks at is a dustbin. Set an alarm for the first message.', 'After the repair, put the messages back into the normal line.']),
    chip('caller', 'Who is calling?', 'Machine to machine', [
      say('Programs cannot type a password', ['Your warehouse program calls the shop every minute, at night as well. Some people simply give it the password of a colleague. Then this colleague leaves the company, the account is closed, and the warehouse stands still.', 'A program needs a key of its own, with only the rights it needs. And if it acts for a person, this person has to agree first.']),
      sort('caller'),
    ], ['Client credentials: a program logs in as itself.', 'Authorization code: a person allows a program to do something.', 'A different key for each partner, so that you can lock out just one.', 'Two keys may be valid at the same time. Only then can you exchange them without a break.']),
    boss('boss-units', 'Outage: the wrong unit', 'Both sides are sure that they are right', [outage('units')], ['A number without a unit is only half of the information.', 'One real example, all the way through, finds more than a hundred tests with made-up data.', 'If a number looks odd, follow it to the end.']),
  ],
};
