import { boss, chip, fix, lab, order, outage, race, redis, say, sort, system, trace, type Board } from '../types.ts';

export const TOGETHER_BOARD: Board = {
  id: 'together',
  title: 'At the same time',
  sub: 'Threads, queues, and messages that come twice',
  mask: ['#8a2450', '#5a1c39'],
  chips: [
    chip('races', 'One plus one is one', 'Race conditions', [
      say('Three steps that look like one', ['`count = count + 1` is one line. But the processor reads, adds and writes: three steps. If two threads do that at the same time, both can read 5, and both write 6.', 'Such bugs are nasty: they show up once in a thousand times, never on your laptop, and always on a Friday evening.']),
      race('counter'),
    ], ['Shared + changeable + at the same time = a race.', 'The cure: do not share, do not change, or one after the other.', 'Atomic operations do read, add and write in one single step.', 'Tests hardly ever find races. Think through the orders, just as you do here.']),
    chip('locks', 'One after the other', 'Locks', [
      say('A key for the room', ['A **lock** (or mutex) lets only one in at a time. The others wait at the door. That makes it right, and it makes it slower. So only lock what has to be locked, and hold it as briefly as possible.', 'Two locks bring a new danger: each has one and waits for the other. You know that from the databases: a deadlock.']),
      race('deadlock'),
      race('stampede'),
    ], ['Lock briefly, and never call anybody else while you hold it.', 'Always take several locks in the same order.', 'A lock in your program only works inside of this one process. Several servers need one in the database or in Redis.']),
    chip('loop', 'One worker or many', 'Event loop, threads, goroutines', [
      say('Ways to wait', ['Backends wait most of the time: for databases, for other services. The question is who else can work in the meantime.', '**Node** has one worker who puts every wait aside and goes on with the next thing. **Java** has a thread for each request, and lately very light ones. **Go** starts a goroutine for each one, which only costs a few KB.'], { f: 'table', cols: ['Language', 'How it waits', 'Watch out for'], rows: [['Node', 'one event loop', 'long calculations stop everybody'], ['Python', 'asyncio, or several processes', 'only one thread runs Python code at a time in the usual build'], ['Go', 'goroutines', 'shared data without a lock'], ['Java', 'threads, virtual threads', 'the size of the pools'], ['C#', 'async and await', 'blocking with .Result'], ['Rust', 'async with a runtime', 'blocking inside of async'], ['PHP', 'one process per request', 'nothing is shared, and nothing stays']] }),
      order('eventloop'),
      sort('io'),
    ], ['Waiting can be shared, calculating cannot.', 'await does not block the program. It lets the others go first.', 'Ask three services at once instead of one after the other: Promise.all, gather, errgroup.']),
    chip('queues', 'Put it in the line', 'Queues and workers', [
      say('Not now, but surely', ['The order has to be saved right now. The mail, the invoice and the points can wait a few seconds. So put a note into a **queue**, and say "thank you" at once. A **worker** takes the notes and does the work.', 'If a big wave comes, the line gets longer, but nobody is sent away. And if the mail server is down, the notes just wait.']),
      system('mails'),
      redis('rqueue'),
    ], ['Takes the slow things out of the request.', 'Evens out waves: the workers go at their own speed.', 'Watch the length of the line and the age of the oldest note.', 'Notes that fail again and again go to a dead letter queue, so that they do not block the others.']),
    chip('ack', 'Done, or not done?', 'At least once', [
      say('Nobody can promise "exactly once"', ['The worker takes a note, does the work, and says "done". But what if it dies right before "done"? The queue gives the note to somebody else, and the work is done **twice**. And if it says "done" first? Then the work may not be done **at all**.', 'So take "at least once", and see to it that twice does no harm.']),
      race('ack'),
      fix('once', 0),
      trace('once'),
    ], ['First the work, then the confirmation.', 'Every message has an ID. Remember which ones are done, in the same transaction as the work.', '"Exactly once" always means: at least once, and done in a way that a repeat has no effect.']),
    chip('kafka', 'A log instead of a line', 'Kafka', [
      say('Nothing is crossed out', ['In a normal queue a note disappears when it is done. **Kafka** just keeps writing at the end, and everybody remembers how far they have read. So ten different readers can read the same thing, and you can go back to yesterday.', 'The log is cut into **partitions**. Inside of one the order is right. Between them there is no order.']),
      lab('kafka'),
    ], ['The same key always goes to the same partition. So everything about one order stays in order.', 'In one group each partition has one reader. More readers than partitions are idle.', 'How far you have read is the offset. Save it after the work.', 'A classic queue for jobs, a log for events that many want to read.']),
    chip('outbox', 'Saved, but nobody heard', 'The outbox', [
      say('Two places, no common transaction', ['Save the order in the database, then send an event to Kafka. If the program dies in between, the order exists and nobody knows about it. The other way round is just as bad: everybody knows of an order that does not exist.', 'The trick: write the event into a table of the **same** database, in the same transaction. Somebody else reads this table and sends it.']),
      race('outbox'),
    ], ['Order and event in one transaction. A second program sends what is in the outbox.', 'It can send twice, if it dies after sending. So the receivers have to put up with that.', 'Or read the log of the database: change data capture, for example Debezium.']),
    chip('retry2', 'Try again, but wisely', 'Backoff', [
      say('Do not kick it when it is down', ['A service is struggling. A thousand clients notice that and try again at once, and again. Now it has three times the load and is really dead.', 'So wait longer after each attempt: 1 second, 2, 4, 8. Add some **chance**, so that they do not all come back at the same moment. And at some point, give up.'], { f: 'code', id: 'backoff' }),
      trace('backoff'),
      fix('backoff', 0),
      lab('breaker'),
    ], ['Wait longer each time, with a limit and with chance.', 'Only repeat what is idempotent.', 'Only one layer should try again. If three layers try three times each, that is 27 requests.', 'A circuit breaker stops calling for a while, if nearly everything fails.']),
    chip('lease', 'A lock across several servers', 'Leases and fencing', [
      say('What if the one with the key falls asleep?', ['Only one server shall do the monthly bills. It gets a lock in Redis. If it dies, nobody gives the key back, so the lock ends by itself after 30 seconds. That is a **lease**.', 'But what if it was only asleep for 40 seconds? It wakes up and thinks that it still has the lock, while somebody else is already at work.']),
      redis('rlock'),
      race('lease'),
    ], ['A lock with an end protects against dead owners, not against slow ones.', 'A fencing token helps: a number that grows with each lock. The database refuses older ones.', 'Often a UNIQUE key in the database is simpler than any lock.']),
    chip('clock', 'Who was first?', 'Time between machines', [
      say('There is no "now"', ['The clocks of two servers never agree completely. A few milliseconds are enough to put things into the wrong order. So do not compare times of different machines when it really matters.', 'A **Lamport clock** simply counts. Every message carries the count along, and the receiver goes on from the larger number. So a cause always has a smaller number than its effect.'], { f: 'code', id: 'clock' }),
      trace('clock'),
      fix('clock', 0),
    ], ['Clocks drift apart, and sometimes they jump backwards.', 'For durations use a monotonic clock, not the time of day.', 'If A caused B, then A has the smaller number. The other way round does not hold.', 'Store times in UTC. Only turn them into local time when you show them.']),
    boss('boss-dyn', 'Outage: the empty address', 'Half of the internet is gone', [race('dnsPlans'), outage('emptydns')], ['Two workers that tidy up after each other are a race.', 'Before you delete something, check whether it is in use right now, in the same step.']),
  ],
};
