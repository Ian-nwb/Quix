import { boss, chip, dial, fix, lab, outage, say, sort, system, trace, type Board } from '../types.ts';

export const SCALING_BOARD: Board = {
  id: 'scaling',
  title: 'Scaling',
  sub: 'From 10 requests a second to 100,000',
  mask: ['#0a655c', '#0d4540'],
  chips: [
    chip('napkin', 'On the back of an envelope', 'RPS: requests per second', [
      say('Calculate before you build', ['How big is a system? People measure it in **RPS**, requests per second. Is it 10 or 100,000? The answer changes everything, and you can find it in two minutes. Round without mercy. It is only about the number of zeros.', 'A day has 86,400 seconds. Say **100,000**. So a million requests a day are 10 a second on average, and perhaps 40 at the busiest hour.'], { f: 'table', cols: ['Per day', 'Per second', 'At the busiest hour'], rows: [['1 million', '12', 'about 40'], ['10 million', '120', 'about 400'], ['100 million', '1,200', 'about 4,000'], ['1 billion', '12,000', 'about 40,000']] }),
      dial('estimate'),
    ], ['How many people, how many requests each, how large, how many at the busiest hour?', 'Reads and writes separately. Usually there are many more reads.', 'Storage: number per day × size × days.', 'In an interview they want to see how you think, not the exact number.'], [['1 day', '86,400 s, about 100,000'], ['1 million a day', 'about 12 a second'], ['1 KB × 1 million', '1 GB'], ['1 MB × 1 million', '1 TB']]),
    chip('inside', 'How many are inside?', 'Little\'s law', [
      say('A small shop with a door', ['Ten customers a minute walk into a shop, and each stays for five minutes. Then there are always about 50 inside. If each only stays for one minute, there are 10. Nobody has to count, you only multiply.', 'With a server it is the same: **RPS × seconds per request = how many are inside at once**. Each of them needs memory, a connection, and perhaps a thread. So there is an end to it, even if the processor is bored.'], { f: 'table', cols: ['RPS', 'Each takes', 'Inside at once'], rows: [['100', '50 ms', '5'], ['100', '2 s', '200'], ['1,000', '50 ms', '50'], ['1,000', '2 s', '2,000']] }),
      dial('inside'),
    ], ['Inside at once = arriving per second × seconds that each one stays.', 'Two ways out: more room, or faster out.', 'If a partner gets slow, your own server fills up, although no more people come.'], [['100 RPS × 0.05 s', '5 at once'], ['100 RPS × 2 s', '200 at once']]),
    chip('knee', 'Full is too full', 'Why 90% is a problem', [
      say('The line at the cashier', ['One cashier, and everybody takes a minute. If exactly one customer came every minute, nobody would ever wait. But they come as they like: three at once, and then nobody for a while. So there is a line, although there is enough time for all.', 'The busier the cashier is, the longer a line lasts, because there are hardly any gaps in which it can shrink. Half busy is fine. At 90% everybody waits, all the time.'], { f: 'bars', items: [['50% busy', 2, '2 × as long'], ['80% busy', 5, '5 × as long'], ['90% busy', 10, '10 × as long'], ['95% busy', 20, '20 × as long']] }),
      fix('cashier', 1),
      dial('knee'),
    ], ['Plan for 50 to 70% busy, not for 100%.', 'Waiting does not grow evenly. It is flat for a long time, and then it goes straight up.', 'What you see first is not an error. Everything just gets slower.']),
    chip('sharing', 'Sharing the work', 'Load balancers', [
      say('More hands', ['One server is not enough. You can buy a bigger one (that is **vertical**, and there is an end to it), or put several next to each other (**horizontal**). Then somebody has to share out the work: the **load balancer**.', 'It stands in front, takes every request and hands it on to one of the servers. If one of them does not answer any more, it gets nothing.']),
      lab('balancer'),
      fix('leastBusy', 0),
      system('grow'),
    ], ['Round robin: one after the other. Least connections: the one with the least to do.', 'A health check takes sick servers out.', 'A bigger machine is simple, but it stays alone. If it dies, everything is gone.', 'The balancer itself must not be alone, either.']),
    chip('stateless', 'Nobody may remember anything', 'Stateless servers', [
      say('The waiter who has your order in his head', ['In a restaurant one waiter remembers what you want. If somebody else comes to your table, you have to start again. If he writes it on a slip in the kitchen, anybody can bring your food.', 'With servers it is the same. Whatever matters must not be in the memory of **one** server. Put it where all of them can find it: into the database, into Redis, or into a signed token that the customer carries along.']),
      sort('state'),
    ], ['Stateless: every server can answer every request.', 'Sessions into Redis or a token, files into an object storage, jobs into a queue.', '"Sticky sessions" always send a customer to the same server. That is a crutch: if it dies, all its customers are logged out.']),
    chip('medicine', 'Which medicine helps?', 'Find the narrowest place', [
      say('A bottle with a narrow neck', ['Turn a bottle of water upside down. How fast it runs out depends on the neck alone. A wider belly changes nothing.', 'In every system one place is the narrowest: the **bottleneck**. Find it first, by measuring and not by guessing. Widen it. Then another place is the narrowest, and you start again.'], { f: 'table', cols: ['What is full?', 'Then look at'], rows: [['Processor of the app servers', 'what do they calculate? more servers'], ['Processor of the database', 'slow queries, missing indexes'], ['Disk of the database', 'memory, copies, a faster disk'], ['Nothing, and still slow', 'who is waiting for whom?']] }),
      sort('medicine'),
    ], ['Measure, change one thing, measure again.', 'More of what is already bored changes nothing.', 'The cheap medicine first: index, better query, cache. Then copies, bigger machines, and shards last of all.']),
    chip('hot', 'The database sweats', 'Cache first', [
      say('Look where it hurts', ['The app servers are bored, but the database is at 100%. More app servers would only make it worse, because they ask even more questions.', 'Before you buy a bigger database: do the same questions come up again and again? Then a **cache** takes them away.']),
      system('hot'),
    ], ['Only the narrowest place counts. Everything else is a waste of money.', 'The order: right index, better query, cache, read copies, bigger machine, shards.']),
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
    chip('spare', 'One of them dies', 'Redundancy', [
      say('Everything breaks at some point', ['If you have a thousand disks, one breaks nearly every month. So do not ask "will it break?", but "what happens when it breaks?" Anything that exists only **once** is where your outage will begin.', 'For every box in your drawing ask: what if I cross it out?']),
      dial('nines'),
      system('spare'),
    ], ['One after another the chances multiply, and it gets worse. Side by side it gets better.', 'Plan so that the rest is enough if one is missing.', 'Two servers on the same power plug are one server.'], [['99%', '3.65 days a year'], ['99.9%', '8.8 hours a year'], ['99.99%', '53 minutes a year']]),
    chip('auto', 'Servers that come and go', 'Autoscaling', [
      say('At night nobody needs forty servers', ['In the evening there are ten times as many visitors as at four in the morning. If you pay for the evening all day long, most of the money is wasted. So a program looks at the load every minute and starts or stops servers.', 'It sounds perfect, but it has a weak point: a new server needs **minutes** until it can work. A wave needs seconds. So it has to begin before it is too late.']),
      trace('scaler'),
      fix('scaler', 0),
      dial('night'),
    ], ['Start early, stop late. Stopping too fast makes it go up and down all the time.', 'Never fewer than two, or the first failure is an outage.', 'An upper limit protects your wallet.', 'Do not forget the database: fifty new servers bring fifty times their connections.']),
    chip('tail', 'The slowest one counts', 'p50, p95, p99', [
      say('The average lies', ['Nine requests take 20 ms, one takes 2 seconds. The average is 218 ms, and not one single customer has seen that. So look at **percentiles**: put all times in order, and look at a certain place in the line.', '**p50** is the middle one: half were faster. **p99** means: 99 of 100 were at least this fast. The other one is often your best customer, because he has the most orders.'], { f: 'cells', items: ['14', '15', '15', '16', '18', '20', '22', '25', '40', '1900'], subs: ['', '', '', '', 'p50', '', '', '', 'p90', 'p99'], on: [4, 8, 9], label: 'Ten answers in milliseconds, sorted' }),
      trace('percentile'),
      fix('percentile', 1),
      dial('fanout'),
    ], ['Always say which percentile: "p99 under 300 ms".', 'You cannot average percentiles of several servers. Collect the times and count anew.', 'The more services a page asks, the more often it meets a slow one.', 'Ask a second server if the first one does not answer in time: hedged request.']),
    chip('shed', 'Say no, so that you survive', 'Backpressure and load shedding', [
      say('Too friendly to live', ['Six hundred come, four hundred can be served. If you let all of them in, the line gets longer and longer. After a while everybody waits so long that they give up and try again. Now even more come, and you only work for people who have left.', 'The worst part: this does not end when the wave ends. The repeated requests are enough to keep it going. So say **no** early, clearly and quickly.']),
      dial('line'),
    ], ['Every line needs an end, and every wait needs a limit.', '503 with Retry-After is an honest answer. A spinner that never stops is not.', 'Throw out the unimportant first: recommendations before the checkout.', 'Backpressure: whoever is overloaded tells the one before him to slow down.', 'A failure that keeps itself alive is called metastable. Repeated requests are its most frequent fuel.']),
    chip('regions', 'Close to the people', 'Several regions', [
      say('The world is big', ['Your server stands in Virginia, your customer sits in Manila. There and back is more than 27,000 kilometres. Even light needs 137 milliseconds for that in glass fibre, and a page needs several trips.', 'So put copies closer to the people. That is easy for pictures, and hard for everything that has to be decided.']),
      dial('light'),
      sort('places'),
    ], ['One region with several data centers is enough for most.', 'Active and passive: the second region only waits. Active and active: both work, and both have to agree.', 'DNS or a common address leads people to the nearest region.', 'Practice the switch. A second region that was never used will not work when you need it.'], [['Manila to Singapore and back', 'at least 24 ms'], ['Manila to Frankfurt and back', 'at least 103 ms'], ['Manila to Virginia and back', 'at least 137 ms']]),
    boss('boss-monday', 'Outage: the first Monday', 'The servers are getting fewer', [outage('scaledown')], ['Waiting looks like being idle.', 'Do not scale by the processor alone.', 'Try out how fast you can really start many servers.']),
  ],
};
