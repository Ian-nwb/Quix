/** Boss fights. Every one is built after something that really happened, and says so at the end. */
export interface Clue {
  id: string;
  /** The tool that finds it. */
  tool: 'graphs' | 'logs' | 'changes' | 'traces' | 'database' | 'config';
  title: string;
  /** Lines as the tool would print them. */
  lines: string[];
  /** Minutes that looking takes. */
  mins: number;
  /** This one shows the cause. */
  key?: boolean;
}
export interface Move {
  id: string;
  text: string;
  mins: number;
  /** ok ends the pain, part helps a little, bad makes it worse. */
  does: 'ok' | 'part' | 'none' | 'bad';
  say: string;
}
export interface Outage {
  id: string;
  title: string;
  /** What the phone says when it rings. */
  call: string;
  /** Requests that fail while it lasts, in percent. */
  pain: number;
  /** What the bar shows, if it is not failed requests. */
  gauge?: string;
  clues: Clue[];
  moves: Move[];
  /** The chain of causes, in the right order. */
  chain: string[];
  lesson: string;
  real: { text: string; source: string };
}
const c = (id: string, tool: Clue['tool'], title: string, mins: number, lines: string[], key?: boolean): Clue => ({ id, tool, title, mins, lines, key });
const m = (id: string, text: string, mins: number, does: Move['does'], say: string): Move => ({ id, text, mins, does, say });

export const OUTAGES: Outage[] = [
  {
    id: 'int32',
    title: 'The number that ran out',
    call: 'Nobody can place an order any more. Looking at old orders works fine.',
    pain: 40,
    clues: [
      c('g', 'graphs', 'Orders per minute', 2, ['08:00  212', '08:30  224', '09:00  219', '09:12    0', '09:15    0']),
      c('l', 'logs', 'Order service', 3, ['INSERT INTO order_items … failed', 'ERROR: integer out of range', 'order_id = 2147483648'], true),
      c('d', 'database', 'Columns', 3, ['orders.id              bigint', 'order_items.order_id   integer', 'free disk space        61%'], true),
      c('x', 'changes', 'Changes today', 2, ['none']),
      c('t', 'traces', 'A failed order', 4, ['POST /orders            500   31 ms', '  INSERT orders          ok     4 ms', '  INSERT order_items  error     2 ms']),
    ],
    moves: [
      m('restart', 'Restart the order service', 5, 'none', 'It starts, takes the next number, and fails again. The program is not broken, the number is too big.'),
      m('bigger', 'Move the database to a bigger machine', 40, 'none', 'Faster, and still the same error.'),
      m('alter', 'Change order_items.order_id to bigint', 25, 'ok', 'The column is rebuilt with 8 bytes per number. On a big table that takes time and locks it, so the store says "back in 25 minutes". Then the orders come in again.'),
      m('delete', 'Delete old orders to make room', 15, 'bad', 'The next number is not taken from the gaps. You have lost history for nothing.'),
    ],
    chain: ['order_items.order_id was made as a 32-bit integer', 'orders.id was changed to 64 bits years ago, its partner was forgotten', 'Order number 2,147,483,648 came', 'The number did not fit, and every insert failed'],
    lesson: 'A 32-bit integer ends at 2,147,483,647. Use bigint for keys from the start, and for everything that points to them. And set an alarm at 70% of the way.',
    real: { text: 'In May 2021 a foreign key at GitHub reached the largest 32-bit number. Parts of GitHub, among them Actions, had failures for almost ten hours until the column was changed to 64 bits.', source: 'GitHub Availability Report, May 2021' },
  },
  {
    id: 'regex',
    title: 'One line of text, 100% busy',
    call: 'Every server is at 100%, all over the world, at the same second. Every page is slow or dead.',
    pain: 80,
    clues: [
      c('g', 'graphs', 'Processor load', 2, ['13:40   22%', '13:41   21%', '13:42  100%', '13:43  100%   on all machines']),
      c('x', 'changes', 'Changes today', 2, ['13:42  new filter rule against bad scripts', '       sent to all servers at once', '09:10  text on the help page'], true),
      c('l', 'logs', 'Web server', 3, ['filter rule 118 took 28,411 ms', 'filter rule 118 took 31,002 ms', 'request timed out'], true),
      c('d', 'database', 'Queries', 3, ['load 4%, nearly nothing arrives']),
      c('c', 'config', 'Filter rule 118', 3, ['pattern:  .*.*=.*', 'text of 20 letters:      231 steps', 'text of 40 letters:   11,480 steps', 'text of 80 letters:   88,560 steps'], true),
    ],
    moves: [
      m('scale', 'Start twice as many servers', 10, 'none', 'The new ones load the same rule and are at 100% as well.'),
      m('off', 'Switch the new filter rule off everywhere', 3, 'ok', 'The load falls back to 22% within seconds. Then you repair the pattern in peace.'),
      m('db', 'Restart the database', 6, 'bad', 'It had nothing to do with this. Now the few pages that still worked are down too.'),
      m('block', 'Block the visitors with long texts', 15, 'part', 'Better for a moment, but honest people write long texts, too.'),
    ],
    chain: ['Somebody wrote a pattern with two ".*" in a row', 'The test only had short texts, so it looked fast', 'The rule went to all servers at once', 'On normal texts the pattern tries every way to split them', 'All processors were busy with nothing else'],
    lesson: 'Two ".*" next to each other can be split in very many ways, and the engine tries them all. That is Big O in a single line of text. Use an engine without backtracking, and give every change to a few servers first.',
    real: { text: 'On July 2, 2019 a single firewall rule with a pattern that caused heavy backtracking used up the processors at Cloudflare worldwide. Its services were down for 27 minutes.', source: 'Cloudflare: Details of the outage on July 2, 2019' },
  },
  {
    id: 'dnsgone',
    title: 'The phone book is empty',
    call: 'The site is gone. Not slow, gone. "Server not found", for everybody. Even your own office tools are dead.',
    pain: 100,
    clues: [
      c('g', 'graphs', 'Requests per second', 2, ['15:38  8,900', '15:39  9,100', '15:40      0', '15:41      0']),
      c('l', 'logs', 'Web server', 3, ['no errors', 'no requests either']),
      c('n', 'config', 'dig suki.ph', 2, ['status: SERVFAIL', 'no name server could be reached'], true),
      c('x', 'changes', 'Changes today', 3, ['15:39  network: maintenance command on the backbone', '15:39  all links between data centers down', '15:40  name servers cannot reach the data centers,', '       and take themselves off the network'], true),
      c('d', 'database', 'State', 3, ['healthy, 0 connections']),
    ],
    moves: [
      m('restart', 'Restart all web servers', 10, 'none', 'They were never broken. Nobody finds the way to them.'),
      m('ttl', 'Ask the customers to clear their DNS cache', 5, 'none', 'There is no answer that they could get instead.'),
      m('back', 'Bring the links between the data centers back, by hand, on site', 45, 'ok', 'The tools for that needed the network that was down. So somebody drives there. The links come up, the name servers announce themselves again, and traffic is let back in step by step.'),
      m('cloud', 'Move everything to another provider', 600, 'bad', 'In the middle of an outage? With what, if you cannot even log in?'),
    ],
    chain: ['A maintenance command cut the links between all data centers', 'The check that should have stopped such a command had a bug', 'The name servers saw no data center and withdrew themselves', 'No resolver in the world could find the name any more', 'The repair tools depended on the same network'],
    lesson: 'DNS stands before everything. If it fails, healthy servers are worth nothing. And the tools for an emergency must not depend on the thing that is broken.',
    real: { text: 'On October 4, 2021 a maintenance command disconnected the backbone of Facebook. Its DNS servers then withdrew their routes, and Facebook, Instagram and WhatsApp were gone for about six hours.', source: 'Engineering at Meta: More details about the October 4 outage' },
  },
  {
    id: 'loopui',
    title: 'We are attacking ourselves',
    call: 'The dashboard is down, and with it the API. It looks like an attack: 40 times the normal traffic.',
    pain: 60,
    clues: [
      c('g', 'graphs', 'Requests to /tenant', 2, ['16:50     900 a second', '17:10   1,100 a second', '17:50  38,000 a second']),
      c('w', 'logs', 'Who sends them?', 3, ['same user, same page, 14 requests a second', 'user agent: a normal browser', 'all of them come from our own dashboard'], true),
      c('x', 'changes', 'Changes today', 2, ['16:32  new version of the dashboard', '17:50  new version of the tenant service'], true),
      c('c', 'config', 'The new dashboard code', 4, ['useEffect(() => loadTenant(filter), [filter])', '// filter = { … } is made anew on each render'], true),
      c('d', 'database', 'Load', 3, ['99%, all from the tenant service']),
    ],
    moves: [
      m('ban', 'Block the addresses with the most requests', 5, 'bad', 'Those are your customers.'),
      m('more', 'Start more servers for the tenant service', 12, 'part', 'It answers again, slowly. As long as the pages are open, they keep on asking.'),
      m('roll', 'Roll back the dashboard and limit requests per user', 8, 'ok', 'The old version asks once per page. The limit holds back the tabs that are still open with the new one.'),
      m('restart', 'Restart the tenant service', 4, 'none', 'It comes up, and thousands of open tabs fall over it in the same second.'),
    ],
    chain: ['A component made a new object on each render', 'The effect thought that something had changed, and loaded again', 'Loading caused a render, and so on forever', 'Thousands of open tabs asked again and again', 'The service had no limit per user and went down'],
    lesson: 'The worst attacker is often your own client. Every API needs a limit, also for friends. And a retry needs a pause.',
    real: { text: 'On September 12, 2025 a mistake in a React effect made the Cloudflare dashboard call one of its own APIs again and again. That overloaded the service, and the dashboard and several APIs failed.', source: 'Cloudflare: Deep dive into the September 12 dashboard and API outage' },
  },
  {
    id: 'stats',
    title: 'Nothing changed, except everything',
    call: 'Last night the database got a new version. All tests were green. This morning everything takes forty times as long.',
    pain: 50,
    clues: [
      c('g', 'graphs', 'Reads from the disk', 2, ['yesterday    40 MB a second', 'today     3,900 MB a second']),
      c('x', 'changes', 'Changes today', 2, ['02:00  database moved to the new version', '02:40  second version step', '02:55  switched over, everything green'], true),
      c('q', 'database', 'EXPLAIN of a slow query', 4, ['Seq Scan on orders   (rows expected: 1)', '                     (rows found: 8,214,008)', 'an index on customer_id exists, but is not used'], true),
      c('s', 'database', 'Statistics of the tables', 3, ['last analyzed: never'], true),
      c('l', 'logs', 'App', 3, ['canceling statement due to statement timeout']),
    ],
    moves: [
      m('index', 'Build all indexes again', 90, 'none', 'They are fine. The planner just does not use them.'),
      m('analyze', 'Run ANALYZE', 6, 'ok', 'The database counts again what is in its tables. The planner sees 8 million rows instead of 1, picks the index, and the load is gone.'),
      m('bigger', 'Take a machine with four times the memory', 30, 'part', 'It helps a little. Everything is still read from start to end.'),
      m('back', 'Go back to the old version', 60, 'part', 'The old one still has its statistics, and it works. But the orders of this morning are only in the new one.'),
    ],
    chain: ['The upgrade copied the data but not the statistics', 'ANALYZE ran after the first step, not after the second one', 'The planner thought the tables were nearly empty', 'It read whole tables instead of using the index', 'The disk was busy, and everything else had to wait'],
    lesson: 'A planner decides by numbers that it has written down about your data. Without them it is blind. ANALYZE belongs at the very end of each upgrade.',
    real: { text: 'In April 2025 CircleCI upgraded a database in two steps and ran ANALYZE after the first one. After the second step the statistics were out of date, every query went to the disk, and workflows started late. In the end the team switched back to the old database.', source: 'CircleCI incident report, April 4, 2025' },
  },
  {
    id: 'ttlcut',
    title: 'A small change on Saturday',
    call: 'Monday, 10 AM, the busiest hour of the week. Nobody can log in. The database with the users is at its limit.',
    pain: 70,
    clues: [
      c('g', 'graphs', 'Queries to the user database', 2, ['last Monday    21,000 a second', 'today         118,000 a second']),
      c('x', 'changes', 'Changes of the last days', 3, ['Sat  TTL for user settings: 12 h → 2 h', 'Fri  new version of two popular client apps', 'Thu  new logo'], true),
      c('h', 'graphs', 'Hit rate of the cache', 2, ['Friday  98.4%', 'today   87.0%'], true),
      c('d', 'database', 'What is it doing?', 3, ['83%  SELECT … FROM user_settings', '12%  writes, because the cache is refilled there', ' 5%  everything else'], true),
      c('l', 'logs', 'Login', 3, ['timeout while waiting for a connection']),
    ],
    moves: [
      m('flush', 'Clear the cache, just in case', 2, 'bad', 'Now nothing is in the cache at all, and every single request goes to the database.'),
      m('ttl', 'Set the TTL back to 12 hours, and hold back the two chatty apps', 6, 'ok', 'With each minute more is answered from the cache, and the database can breathe.'),
      m('replica', 'Add another read copy', 40, 'part', 'It helps, but it takes 40 minutes until it is up to date. And writes stay where they are.'),
      m('restart', 'Restart the database', 8, 'bad', 'Its own memory is empty now as well, so it has to read everything from the disk.'),
    ],
    chain: ['Two popular apps had quietly begun to ask much more often', 'On Saturday the TTL was cut from 12 to 2 hours', 'On the weekend nobody noticed, there was little traffic', 'On Monday six times as many entries ran out', 'Misses and refills together were too much for the database'],
    lesson: 'From 98.4 to 87 looks small. But the misses went from 1.6 to 13%, which is eight times the load. Whoever changes a TTL changes the load on the database. Look at Monday, not at Saturday.',
    real: { text: 'In February 2026 GitHub had an outage after the life of a cache for user settings had been shortened from 12 to 2 hours on a Saturday, while two popular clients were already asking ten times as much as before. On Monday the database for users was overloaded, and everything that needs it went down with it.', source: 'GitHub: Addressing recent availability issues' },
  },
  {
    id: 'emptydns',
    title: 'Two robots and an address book',
    call: 'The database service cannot be reached. The machines are healthy. New servers do not start either, because they need this database.',
    pain: 90,
    clues: [
      c('n', 'config', 'dig db.region-1', 2, ['status: NOERROR', 'answers: 0', 'the name exists, but it has no address'], true),
      c('l', 'logs', 'The robots that write DNS', 5, ['robot 1  23:48:10  checks: my plan is newer than the active one: yes', 'robot 2  23:48:41  writes the newest plan', 'robot 1  23:48:52  writes its plan (slow today)', 'robot 2  23:48:53  cleans up plans that are far too old'], true),
      c('g', 'graphs', 'Machines of the database', 2, ['healthy, load 3%']),
      c('x', 'changes', 'Changes today', 2, ['none by people']),
      c('t', 'traces', 'A failed call', 3, ['look up the name ... failed', 'connect             never tried']),
    ],
    moves: [
      m('restart', 'Restart the machines of the database', 20, 'none', 'They were fine. Nobody finds them.'),
      m('hand', 'Stop both robots and write the addresses by hand', 15, 'ok', 'The name has addresses again. Now you let the clients back in slowly, or they all fall over it at once.'),
      m('robots', 'Start the robots again', 5, 'none', 'They see a state that they do not know, and stop with an error.'),
      m('ttl', 'Wait until the DNS caches have run out', 30, 'none', 'What they would fetch is empty.'),
    ],
    chain: ['Robot 1 checked that its plan was newer, and then was very slow', 'Robot 2 wrote a much newer plan in the meantime', 'Robot 1 still wrote its old plan over it, on the strength of its old check', 'Robot 2 deleted old plans, also the one that was now active', 'The name pointed to nothing'],
    lesson: 'Between checking and acting, the world can change. Compare and write in one step, and never delete what is in use.',
    real: { text: 'On October 20, 2025 a race between two such programs emptied the DNS record of DynamoDB in the AWS region us-east-1. DynamoDB, then EC2, Lambda and many other services were disturbed, most of them until the afternoon.', source: 'AWS: Summary of the DynamoDB service disruption in us-east-1' },
  },
  {
    id: 'split',
    title: 'Forty-three seconds',
    call: 'The connection between two data centers was gone for 43 seconds. It is back. But some customers miss things that they saved a minute ago.',
    pain: 45,
    clues: [
      c('x', 'changes', 'Changes today', 2, ['22:52  a network part was swapped']),
      c('d', 'database', 'Who is the leader?', 4, ['before 22:52   East', 'since  22:52   West, chosen automatically', 'East has writes that West has never seen'], true),
      c('r', 'graphs', 'Lag of the copies', 3, ['East: cannot follow West any more', 'both have gone different ways'], true),
      c('l', 'logs', 'App in the East', 3, ['every query now travels 60 ms to the West']),
      c('g', 'graphs', 'Errors', 2, ['3%, but the complaints are about missing data']),
    ],
    moves: [
      m('flip', 'Make East the leader again at once', 5, 'bad', 'Now everything that was written in the West for ten minutes is gone.'),
      m('merge', 'Let both write, it will sort itself out', 5, 'bad', 'Two leaders give out the same order numbers for different orders. Nobody can untangle that.'),
      m('careful', 'Stop some features, restore East from a backup, and let it catch up with West', 240, 'ok', 'It takes hours, and the status page says so honestly. In the end both are the same again, and the few seconds of lost writes are sorted out one by one.'),
      m('restart', 'Restart the network', 10, 'none', 'It is fine. The data is not.'),
    ],
    chain: ['The link between East and West broke for 43 seconds', 'The automatic system thought East was dead and made West the leader', 'The last seconds of writes in the East had not been copied yet', 'West took new writes, and both histories went apart', 'They had to be put back together slowly and carefully'],
    lesson: 'Copying in the background is fast, but the last seconds can be missing. A switch to the other side of a continent is a decision about data, not only about machines. Correct data was more important here than a quick end.',
    real: { text: 'On October 21, 2018 a 43-second break in the network of GitHub led to a switch of the MySQL leader to the other coast, with writes on both sides that the other did not have. It took more than 24 hours to repair.', source: 'GitHub: October 21 post-incident analysis' },
  },
  {
    id: 'poolout',
    title: 'Waiting for a free line',
    call: 'All pages time out in the evening. The database itself is bored.',
    pain: 65,
    clues: [
      c('g', 'graphs', 'Connections', 2, ['limit  100', 'in use 100', 'waiting 2,300'], true),
      c('d', 'database', 'What do the connections do?', 4, ['3   active', '97  idle in transaction, for 9 seconds'], true),
      c('t', 'traces', 'POST /orders', 4, ['BEGIN                          1 ms', 'INSERT orders                  2 ms', 'call the payment service   9,200 ms', 'COMMIT                         1 ms'], true),
      c('x', 'changes', 'Changes today', 2, ['none']),
      c('l', 'logs', 'App', 3, ['timeout: no free connection after 5,000 ms']),
    ],
    moves: [
      m('more', 'Raise the limit to 1,000 connections', 6, 'bad', 'Each one costs memory. Now the database gets slow as well.'),
      m('restart', 'Restart the app servers', 4, 'part', 'All lines are free, and full again after three minutes.'),
      m('move', 'Call the payment service outside of the transaction, with a timeout of 2 seconds', 15, 'ok', 'The transaction takes 4 milliseconds now instead of 9 seconds. Five connections would be enough.'),
      m('cache', 'Cache the product pages', 20, 'none', 'It is a good idea, but the lines are held by orders.'),
    ],
    chain: ['The payment service became slow', 'The code called it in the middle of a database transaction', 'Every order held a connection for 9 seconds', 'All 100 connections were taken', 'Even pages that had nothing to do with orders got none'],
    lesson: 'Never wait for somebody else while you hold a transaction. Connections are few, and a transaction should be as short as a breath.',
    real: { text: 'In March 2022 GitHub had several outages in one week, because at busy hours one database cluster ran out of connections.', source: 'GitHub: An update on recent service disruptions' },
  },
  {
    id: 'oldflag',
    title: 'Seven new, one old',
    call: 'The new sale has been on for four minutes, and the system is giving away money. Thousands of orders a minute that nobody placed.',
    pain: 90,
    clues: [
      c('x', 'changes', 'Changes today', 2, ['new version on server 1 2 3 4 5 6 7', 'server 8: not done', 'switch "flag_9" turned on for everybody'], true),
      c('l', 'logs', 'Who places these orders?', 3, ['server 8   order placed', 'server 8   order placed', 'server 8   order placed'], true),
      c('c', 'config', 'What does flag_9 mean?', 4, ['new version:  "start the new sale"', 'old version:  "test robot, buys everything"', 'the robot has not been used for 8 years'], true),
      c('d', 'database', 'Load', 2, ['normal']),
      c('g', 'graphs', 'Orders per minute', 2, ['before      200', 'now       9,400']),
    ],
    moves: [
      m('rollback', 'Put the old version on all eight servers', 5, 'bad', 'The switch is still on. Now all eight run the old robot.'),
      m('off', 'Turn flag_9 off, and take server 8 out', 2, 'ok', 'The robot stops at once. Then you put the new version on server 8 as well, and delete the old code for good.'),
      m('db', 'Stop the database', 3, 'part', 'That stops the robot, and the whole store with it.'),
      m('wait', 'Watch it a little longer to understand it', 10, 'bad', 'Every minute costs a fortune. First stop, then understand.'),
    ],
    chain: ['Old code that nobody needed was never deleted', 'Its switch was used again for something new', 'The release was done by hand, and one server was forgotten', 'The switch was turned on, and woke the old robot on server 8', 'Rolling back spread the old code to all servers'],
    lesson: 'Delete dead code. Never use a switch twice. Let a machine do the release, and let it check that all servers run the same. And know beforehand where the red button is.',
    real: { text: 'On August 1, 2012 the trading company Knight Capital lost about 460 million dollars in 45 minutes. One of eight servers had not received the new code, and a reused switch started an old function on it.', source: 'US SEC order against Knight Capital, 2013, and Doug Seven: Knightmare' },
  },
  {
    id: 'backup',
    title: 'Five backups, and none of them works',
    call: 'Somebody tired has typed "rm -rf" on the wrong server. 300 GB of the main database are gone in two seconds.',
    pain: 100,
    clues: [
      c('b1', 'config', 'Nightly dump', 4, ['size of the last file: a few bytes', 'error for weeks: wrong version of pg_dump', 'the warning mails were rejected'], true),
      c('b2', 'config', 'Copy to the cloud', 3, ['bucket is empty'], true),
      c('b3', 'config', 'Snapshots of the disk', 3, ['never switched on for this database']),
      c('b4', 'database', 'The second server', 3, ['its data was the thing that should be deleted', 'copying had been broken for hours']),
      c('b5', 'changes', 'Changes today', 3, ['six hours ago, by hand:', 'a copy of the database for the test system'], true),
    ],
    moves: [
      m('undo', 'Run a program that brings deleted files back', 60, 'none', 'The disk has written over them already.'),
      m('test', 'Restore from the copy on the test system', 180, 'ok', 'It is six hours old and slow to copy, but it is complete. Everything from the last six hours is lost, and you tell everybody so.'),
      m('empty', 'Start with an empty database', 5, 'bad', 'And say what to a million customers?'),
      m('dump', 'Restore the nightly dump', 20, 'none', 'It is empty. It has been for weeks.'),
    ],
    chain: ['The copy to the second server had stopped', 'To repair it, somebody wanted to delete the data on the second one', 'The window was open on the first one', 'The nightly backups had failed for weeks, and nobody knew', 'Only a copy made by chance was left'],
    lesson: 'A backup that you have never restored is only a hope. Restore one every month, and measure how long it takes. Name your servers so that nobody mixes them up at midnight.',
    real: { text: 'On January 31, 2017 a tired engineer at GitLab deleted the data of the primary database by mistake. Several kinds of backup turned out not to work. A six-hour-old copy saved most of it, and GitLab wrote about it openly.', source: 'GitLab: Postmortem of the database outage of January 31' },
  },
  {
    id: 'slowlist',
    title: 'The import that gets slower every week',
    call: 'In spring the nightly import of the price list took two minutes. This morning it is still running, and the stores are open. Half of the prices are from yesterday.',
    pain: 45,
    clues: [
      c('g', 'graphs', 'Length of the import', 2, [' 20,000 products     31 s', ' 40,000 products    2 min', ' 80,000 products    8 min', '160,000 products   34 min', '320,000 products   still running'], true),
      c('x', 'changes', 'Changes this month', 2, ['none to the import', 'the partner sends more products every week']),
      c('t', 'traces', 'Last week\'s import', 4, ['read the file              3 s', 'is this product new?   2,035 s', 'write to the database      9 s'], true),
      c('d', 'database', 'Load', 3, ['processor 3%', 'slow queries: none']),
      c('c', 'config', 'The code of "is it new?"', 4, ['for each product p in the file:', '  for each product k in known:', '    if k.id == p.id: skip p', '  known.append(p)'], true),
    ],
    moves: [
      m('early', 'Start the import at midnight instead of 4 AM', 5, 'part', 'That buys you a few weeks. Every time the list doubles, it takes four times as long.'),
      m('cpu', 'Rent a processor that is twice as fast', 45, 'part', 'Half the time. If the list grows by 40%, everything that you have won is gone again.'),
      m('index', 'Add an index to the database', 10, 'none', 'The database is bored. The time is lost in your own loop.'),
      m('set', 'Keep the known IDs in a set instead of a list', 15, 'ok', 'One look per product instead of up to 320,000. The import takes 25 seconds, and next year perhaps 50.'),
    ],
    chain: ['The partner adds products every week', 'Every new one is compared with all that came before it', 'Twice as many products mean four times as many comparisons', 'The import no longer fits into the night'],
    lesson: 'A loop inside a loop works well with test data and falls over with real data. Watch out for "is it already in there?" inside a loop, and use a set for it.',
    real: { text: 'For years GTA Online took about six minutes to load. In 2021 a player found out why: 63,000 items were each compared with all the others, almost two billion checks, and a text of 10 MB was measured again for every single value. His patch cut the loading time by 70%. Rockstar built it in and paid him 10,000 dollars.', source: 'T0ST: How I cut GTA Online loading times by 70%' },
  },
  {
    id: 'mesh',
    title: 'Too many friends',
    call: 'Last night you added servers so that everything gets faster. Now none of them knows any more who is responsible for what.',
    pain: 75,
    clues: [
      c('g', 'graphs', 'All servers', 2, ['processor 30%', 'memory    45%', 'errors on ALL servers,', 'not only on the new ones']),
      c('x', 'changes', 'Changes since yesterday', 2, ['02:44  start: 140 more servers', '03:47  done: all of them have joined', '05:15  first alarm'], true),
      c('l', 'logs', 'An old server', 3, ['cannot finish my address book', 'could not create thread:', '  resource temporarily unavailable'], true),
      c('c', 'config', 'How they talk to each other', 4, ['every server keeps 2 threads open', '  for every other server', 'servers yesterday  1,920', 'servers today      2,060', 'threads allowed    4,096'], true),
      c('d', 'database', 'Database', 3, ['answers in 2 ms, load 20%']),
    ],
    moves: [
      m('more', 'Add even more servers', 20, 'bad', 'Now every server needs still more threads. It is worse than before.'),
      m('all', 'Restart all of them at once', 10, 'bad', 'All of them ask for the address book in the same second. The place that hands it out falls over as well.'),
      m('limit', 'Raise the limit on all servers, without a test', 15, 'part', 'It may work. It may also be the next outage, because nobody knows what the system does with so many threads. You try it on one server first.'),
      m('back', 'Take the new servers out, restart the others in small groups', 60, 'ok', 'Below the limit again. One group after the other gets a complete address book. It is slow, and it holds.'),
    ],
    chain: ['Every server keeps a line open to every other server', 'New servers join', 'Each old server now needs more threads than the system allows', 'Their address books stay incomplete', 'Requests go to the wrong place and fail'],
    lesson: 'When everybody talks to everybody, each new one is a burden for all the others. Find limits like this before they find you, set an alarm at 70%, and build small groups that do not depend on each other.',
    real: { text: 'On November 25, 2020 a small addition of servers pushed the whole front of Amazon Kinesis over a thread limit of the operating system. It lasted from the early morning until 10:23 PM, and other AWS services that rely on Kinesis had trouble along with it.', source: 'AWS: Summary of the Amazon Kinesis Event, November 25, 2020' },
  },
  {
    id: 'scaledown',
    title: 'The first Monday',
    call: 'First working day after the holidays. Everything is slow, then nothing loads any more. And your servers are getting fewer, not more.',
    pain: 70,
    clues: [
      c('g', 'graphs', 'Web servers', 2, ['08:50  40 servers  processor 55%', '09:00  40 servers  processor 31%', '09:10  28 servers  processor 24%', '09:20  19 servers  processor 22%'], true),
      c('t', 'traces', 'One slow request', 4, ['GET /home              9.8 s', '  own work             0.04 s', '  wait for users       4.9 s', '  wait for messages    4.8 s'], true),
      c('c', 'config', 'The program that starts and stops servers', 3, ['looks at:     processor', 'below 35%:    stop servers', 'above 70%:    start servers'], true),
      c('n', 'graphs', 'Network between your zones', 3, ['08:50  lost packets  0.0%', '09:00  lost packets  2.1%', '09:10  lost packets  6.4%'], true),
      c('d', 'database', 'Database', 3, ['answers in 3 ms, load 20%']),
      c('x', 'changes', 'Changes since Friday', 2, ['none, everybody was on holiday']),
    ],
    moves: [
      m('db', 'Add two read copies of the database', 15, 'none', 'It was at 20%. Now it is at 7%, and everything is as slow as before.'),
      m('stop', 'Forbid the program to stop servers', 2, 'part', 'It does not get worse any more. But the 19 that are left are full of requests that wait.'),
      m('all', 'Start 1,200 servers at once', 14, 'bad', 'Each new one has to fetch its settings from one small service. Under 1,200 questions that breaks down as well. The new servers stay half finished, but they are counted, so no others are started.'),
      m('fix', 'Set the number to 60 by hand, start them in groups of ten, and have the network repaired', 25, 'ok', 'With enough servers the waiting requests find a place. The provider widens the network, the lost packets stop, and the line gets shorter.'),
    ],
    chain: ['Under the first big load of the year the network loses packets', 'Requests wait for answers instead of calculating', 'The processors have little to do', 'The program thinks: too many servers, and stops half of them', 'The rest is full of waiting requests'],
    lesson: 'Waiting looks like being idle. Do not scale by the processor alone, but by how many requests are inside or how long they wait. Never stop servers while errors are high. And try out beforehand how fast you can really start a hundred of them.',
    real: { text: 'On January 4, 2021, the first working day of the year, Slack was down for hours. A network gateway of its cloud provider was overloaded, the processors of the web servers had less to do, and servers were taken away automatically. Then it tried to add 1,200 servers within 14 minutes, and the service that sets them up ran into its own limits.', source: 'Slack Engineering: Slack\'s Outage on January 4th 2021' },
  },
  {
    id: 'units',
    title: 'The wrong unit',
    call: 'The new parcel company is on the phone. Three of their vans broke down under your parcels. Your system says that all of them were light.',
    pain: 100,
    gauge: 'Parcels with a wrong weight',
    clues: [
      c('l', 'logs', 'What you sent', 3, ['POST /shipments', '{ "item": "rice", "weight": 25 }', '201 Created'], true),
      c('m', 'config', 'Manual of the parcel company, page 14', 5, ['weight   number, in lb', 'length   number, in inches'], true),
      c('t', 'traces', 'What they answered', 3, ['{ "label": "PX-88",', '  "weight": "25 lb",', '  "price": 96 }'], true),
      c('g', 'graphs', 'Price per parcel', 2, ['November   ₱ 210', 'December   ₱  96', '(finance asked about it on Dec 4,', ' nobody answered)'], true),
      c('d', 'database', 'Your products', 3, ['rice    weight_kg  25', 'water   weight_kg  12']),
      c('x', 'changes', 'Changes this month', 2, ['Dec 1  connected the new parcel company', 'Dec 3  new color for the buttons']),
    ],
    moves: [
      m('db', 'Multiply all weights in your database by 2.2', 10, 'bad', 'Now your shop sells bags of rice with 55 kilograms, and every other system that reads this table is wrong as well.'),
      m('van', 'Ask them for stronger vans', 30, 'none', 'They can do that. They still calculate with less than half of the weight.'),
      m('hold', 'Hold back everything above 5 kg for now', 5, 'part', 'No more vans break down. But many customers are waiting.'),
      m('conv', 'Turn kilograms into pounds right before sending, and test it with one real parcel', 20, 'ok', 'You put a bag of rice on the scales, send it, and the label says 55 lb. That is right.'),
    ],
    chain: ['The manual said pounds, your code sent kilograms', 'A number without a unit looks right to both sides', 'No test compared a real parcel with its label', 'The price fell by half, somebody asked, and nobody looked into it', 'The vans carried more than twice of what they calculated with'],
    lesson: 'Write the unit into the name: weight_kg, timeout_ms, price_centavos. Test across the border with one real example, all the way through. And if a number looks odd, follow it until you understand it.',
    real: { text: 'On September 23, 1999 NASA lost the Mars Climate Orbiter. One program on the ground gave out its numbers in pound-force seconds, the next one expected newton-seconds. That is a factor of 4.45. Some people had noticed odd numbers during the flight, but nobody followed them up to the end.', source: 'Mars Climate Orbiter Mishap Investigation Board, Phase I Report, November 1999' },
  },
  {
    id: 'pad',
    title: 'Eleven lines',
    call: 'Since 2:30 PM every build fails, for everybody. Nobody has changed anything. And now servers are missing, although it is getting busy.',
    pain: 25,
    clues: [
      c('l', 'logs', 'Build 4,411', 3, ['npm install', '404 Not Found: pad-left@0.0.3', '  needed by line-tools@1.2.0', '  needed by report-kit@3.1.4'], true),
      c('x', 'changes', 'Changes today', 2, ['none', 'yesterday: new color for the footer']),
      c('g', 'graphs', 'Servers', 2, ['13:00  12 running', '14:40  12 running,  3 starting', '15:10   9 running,  6 do not start'], true),
      c('c', 'config', 'What a server does when it starts', 3, ['1. fetch the code', '2. npm install, from the internet', '3. node server.js'], true),
      c('d', 'database', 'Database', 3, ['answers in 3 ms, load 25%']),
    ],
    moves: [
      m('back', 'Go back to the version of last week', 8, 'none', 'It needs the same package. The build fails in the same place.'),
      m('all', 'Restart all servers', 5, 'bad', 'Now all twelve want to install first, and not one of them comes up.'),
      m('own', 'Write the eleven lines yourself, instead of the package', 25, 'part', 'The build works again. But the next package can disappear tomorrow.'),
      m('image', 'Start servers from the finished image of the last good build', 6, 'ok', 'Everything is in there already, nothing has to be fetched. Within a minute there are twelve again.'),
    ],
    chain: ['A package with eleven lines is deleted from the registry', 'Another package needs it, and your program needs that one', 'Every server installs all of it anew when it starts', 'The package cannot be fetched, so the server does not start', 'Servers that go away are not replaced any more'],
    lesson: 'Build once, put everything into the image, and start from that. Keep a lock file and a copy of the packages in a registry of your own. And ask yourself with every package whether you could write it in ten minutes.',
    real: { text: 'On March 22, 2016 a developer took all of his packages out of npm after a dispute about a name. One of them, left-pad, had eleven lines. Builds failed all over the world, hundreds per minute, until npm brought the old version back.', source: 'npm blog: kik, left-pad, and npm' },
  },
  {
    id: 'cutoff',
    title: 'The number that only falls',
    call: 'A number on your home page shows how the prices in your store are changing. It began at 1,000. For almost two years it has been falling, down to 525, although everything has become more expensive. A newspaper is on the phone.',
    pain: 100,
    gauge: 'People who see a wrong number',
    clues: [
      c('g', 'graphs', 'The index', 2, ['Jan 2025   1000.000', 'Jan 2026    725.104', 'Nov 2026    524.811'], true),
      c('d', 'database', 'Average price of all products', 3, ['Jan 2025   ₱ 100', 'Jan 2026   ₱ 104', 'Nov 2026   ₱ 110'], true),
      c('l', 'logs', 'A single update', 4, ['old index      524.812', 'one price      +0.0004', 'calculated     524.8124', 'stored         524.812'], true),
      c('c', 'config', 'How it is stored', 3, ['digits after the dot:  3', 'the rest:              cut off', 'updates a day:         about 3,000'], true),
      c('x', 'changes', 'Changes this year', 2, ['none in this program']),
    ],
    moves: [
      m('reset', 'Set the index back to 1,000', 2, 'none', 'It begins to fall again, about one point every day.'),
      m('more', 'Store five digits instead of three', 20, 'part', 'Now it falls a hundred times more slowly. It still only falls.'),
      m('daily', 'Update it only once a day', 15, 'part', 'Fewer steps, fewer losses. The number is still wrong, and now it is old as well.'),
      m('fix', 'Round instead of cutting off, and calculate it anew from all the prices', 45, 'ok', 'Over the weekend it jumps from 524.811 to 1,098.892. That is what the prices say.'),
    ],
    chain: ['Each new index is calculated from the last one', 'Only three digits are kept, and the rest is cut off', 'Cutting off always goes down, never up', 'Each time about half a thousandth is lost', '3,000 times a day that makes more than a point a day'],
    lesson: 'Small errors in both directions cancel each other out. Small errors that always go the same way add up. So round, do not cut off. And do not calculate a number from its own last value for years. Begin at the source again now and then.',
    real: { text: 'The index of the Vancouver Stock Exchange began with 1,000 in January 1982. It was calculated anew after each trade and cut off after three digits. In November 1983 it stood at 524.811. Calculated correctly it was 1,098.892.', source: 'The Wall Street Journal, November 8, 1983, and The Toronto Star, November 29, 1983' },
  },
  {
    id: 'bot',
    title: 'The bot that promised too much',
    call: 'A customer wants 2,400 pesos back, and has a screenshot: your chat bot has promised it. Your rules say something else. And it is not the only case.',
    pain: 40,
    gauge: 'Answers about refunds that are wrong',
    clues: [
      c('l', 'logs', 'The chat from Tuesday', 3, ['Q: can I return opened headphones?', 'A: Of course! You have 90 days,', '   and you get all of your money back.'], true),
      c('d', 'database', 'The rules of your store', 3, ['opened headphones    no return', 'everything else      14 days', 'last changed         March 1'], true),
      c('c', 'config', 'What the bot gets with each question', 3, ['1. "You are friendly and helpful."', '2. the question', 'documents: none'], true),
      c('g', 'graphs', 'Questions about refunds', 2, ['100 a day', '60 answers fit the rules', '40 answers do not']),
      c('x', 'changes', 'Changes this month', 2, ['Dec 14  the chat bot goes live', 'Dec 18  new photos of the headphones']),
    ],
    moves: [
      m('tell', 'Write into the instructions: "Never say anything wrong"', 2, 'none', 'It does not know that it is wrong. So it goes on in the same way, only more friendly.'),
      m('bigger', 'Take a bigger model', 15, 'part', 'It invents less. But it has never seen your rules either, so it still guesses.'),
      m('small', 'Write under the chat: "All answers without guarantee"', 3, 'none', 'Nobody reads it, and it does not make a single answer better.'),
      m('off', 'Switch the bot off', 1, 'part', 'No new promises. But 800 people a day are waiting for a person now.'),
      m('ground', 'With questions about money: fetch the rule, answer only with it, or hand over to a person', 25, 'ok', 'It quotes the rule and links to it. If there is no rule, a person takes over.'),
    ],
    chain: ['The bot is asked about refunds', 'Nobody has given it the rules', 'A language model says what sounds likely', 'Many stores take things back for 90 days, so that sounds likely', 'The customer believes it, because your name stands above it'],
    lesson: 'A model does not look anything up by itself. Give it the source, let it answer only from there, and let normal code decide about money. And pay the customers what you promised them. What your bot says, you have said.',
    real: { text: 'In 2022 the chat bot of Air Canada told a man that he could ask for a cheaper fare after his flight. The rules said the opposite. In February 2024 a tribunal in Canada decided that the airline has to pay him the difference, because it is responsible for everything on its website.', source: 'Civil Resolution Tribunal, British Columbia: Moffatt v. Air Canada, 2024 BCCRT 149' },
  },
];
export const outageById = (id: string): Outage => OUTAGES.find((o) => o.id === id)!;
