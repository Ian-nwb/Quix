import type { Act, Actor, RaceTask, World } from '../engines/race.ts';

const act = (text: string, f: Act['do']): Act => ({ text, do: f });
const n = (w: World, k: string) => w[k] as number;
/** Waits until nobody else holds the lock. */
const lock = (key: string, who: string, text = `lock ${key}`) =>
  act(text, (w) => {
    if (w[key] && w[key] !== who) return false;
    w[key] = who;
  });
const unlock = (key: string, text = `unlock ${key}`) => act(text, (w) => void (w[key] = null));
const two = (names: [string, string], f: (me: string) => Act[]): Actor[] => names.map((name) => ({ name, acts: f(name) }));

export const RACES: RaceTask[] = [
  {
    id: 'counter',
    title: 'One plus one is one',
    story: 'Two threads each add 1 to the same counter. "count = count + 1" looks like one step, but the processor needs three.',
    never: 'Two visits, but the counter says 1.',
    start: () => ({ count: 0, lock: null, Thread1: 0, Thread2: 0 }),
    actors: (g) =>
      two(['Thread1', 'Thread2'], (me) => {
        if (g === 'atomic') return [act('add 1 to count in one go', (w) => void (w.count = n(w, 'count') + 1))];
        const three = [act('read count', (w) => void (w[me] = w.count!)), act('add 1 to my copy', (w) => void (w[me] = n(w, me) + 1)), act('write my copy back', (w) => void (w.count = w[me]!))];
        return g === 'mutex' ? [lock('lock', me, 'take the lock'), ...three, unlock('lock', 'give the lock back')] : three;
      }),
    bad: (w) => (w.count === 2 ? null : `The counter says ${w.count}. One visit is lost.`),
    show: (w) => [['count', String(w.count)], ['Copy of thread 1', String(w.Thread1)], ['Copy of thread 2', String(w.Thread2)], ['Lock', w.lock ? String(w.lock) : 'free']],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'mutex', text: 'A lock around the three steps', price: 'The other thread has to wait.' },
      { id: 'atomic', text: 'One atomic instruction', price: 'Only works for small things like adding.' },
    ],
    end: 'Read, change, write back: if somebody gets in between, their work is overwritten. This is called a lost update, and you will meet it in threads, in databases and in caches.',
  },
  {
    id: 'lastItem',
    title: 'The last bag of rice',
    story: 'One bag is left. Ana and Ben press "Buy" in the same second. Each request reads the stock, checks it, and then writes.',
    never: 'Two people bought the last bag.',
    start: () => ({ stock: 1, sold: 0, row: null, Ana: 0, Ben: 0, AnaV: 0, BenV: 0, version: 1 }),
    actors: (g) =>
      two(['Ana', 'Ben'], (me) => {
        if (g === 'atomic') return [act('UPDATE … SET stock = stock - 1 WHERE stock > 0', (w) => void (n(w, 'stock') > 0 ? ((w.stock = n(w, 'stock') - 1), (w[me] = 1)) : (w[me] = 0))), act('one row changed? then save the order', (w) => void (w[me] && (w.sold = n(w, 'sold') + 1)))];
        if (g === 'version')
          return [
            act('read stock and version', (w) => void ((w[me] = w.stock!), (w[`${me}V`] = w.version!))),
            act('stock > 0? else stop', (w) => (n(w, me) > 0 ? undefined : 'end')),
            act('UPDATE … WHERE version is still mine', (w) => {
              if (w.version !== w[`${me}V`]) return 'end';
              w.stock = n(w, me) - 1;
              w.version = n(w, 'version') + 1;
            }),
            act('save the order', (w) => void (w.sold = n(w, 'sold') + 1)),
          ];
        const plain = [act('SELECT stock', (w) => void (w[me] = w.stock!)), act('stock > 0? else stop', (w) => {
          if (n(w, me) > 0) return undefined;
          if (w.row === me) w.row = null;
          return 'end';
        }), act('UPDATE stock = what I read - 1', (w) => void (w.stock = n(w, me) - 1)), act('save the order', (w) => void (w.sold = n(w, 'sold') + 1))];
        if (g === 'lock') return [lock('row', me, 'SELECT … FOR UPDATE (locks the row)'), ...plain, unlock('row', 'COMMIT (frees the row)')];
        if (g === 'tx') return [act('BEGIN', () => undefined), ...plain, act('COMMIT', () => undefined)];
        return plain;
      }),
    bad: (w) => (n(w, 'sold') > 1 ? `${w.sold} orders were saved for one bag.` : null),
    show: (w) => [['Stock', String(w.stock)], ['Orders', String(w.sold)], ['Ana read', String(w.Ana)], ['Ben read', String(w.Ben)], ['Row lock', w.row ? String(w.row) : 'free']],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'tx', text: 'BEGIN and COMMIT around it', price: 'On the usual level, READ COMMITTED.' },
      { id: 'lock', text: 'SELECT … FOR UPDATE', price: 'Everybody who wants this row has to wait in line.' },
      { id: 'version', text: 'A version number that must not have changed', price: 'The loser has to try again.' },
      { id: 'atomic', text: 'Check and subtract in one UPDATE', price: 'The rule has to fit into the WHERE.' },
    ],
    end: 'BEGIN and COMMIT alone do not help: both may read before either writes. Lock the row, compare a version, or do it in one statement. The last one is the shortest and often the best.',
  },
  {
    id: 'transfer',
    title: 'The report that is wrong for a second',
    story: '100 pesos move from Ana to Leo. In the same moment, a report adds up all accounts.',
    never: 'The report says that money has vanished or appeared.',
    start: () => ({ ana: 500, leo: 500, sum: 0, newAna: null, newLeo: null, snapAna: null, snapLeo: null }),
    actors: (g) => {
      const tx = g !== 'none';
      const read = (k: string, snap: string) => (w: World) => void (w.sum = n(w, 'sum') + (g === 'snapshot' ? n(w, snap) : n(w, k)));
      return [
        {
          name: 'Transfer',
          acts: tx
            ? [act('BEGIN, take 100 from Ana', (w) => void (w.newAna = n(w, 'ana') - 100)), act('give 100 to Leo', (w) => void (w.newLeo = n(w, 'leo') + 100)), act('COMMIT: both become visible', (w) => void ((w.ana = w.newAna!), (w.leo = w.newLeo!)))]
            : [act('take 100 from Ana', (w) => void (w.ana = n(w, 'ana') - 100)), act('give 100 to Leo', (w) => void (w.leo = n(w, 'leo') + 100))],
        },
        {
          name: 'Report',
          acts: [...(g === 'snapshot' ? [act('BEGIN, freeze what I see', (w) => void ((w.snapAna = w.ana!), (w.snapLeo = w.leo!)))] : []), act('read the account of Ana', read('ana', 'snapAna')), act('read the account of Leo', read('leo', 'snapLeo'))],
        },
      ];
    },
    bad: (w) => (w.sum === 1000 ? null : `The report says ${w.sum}. It should always be 1000.`),
    show: (w) => [['Ana', String(w.ana)], ['Leo', String(w.leo)], ['Not committed yet', w.newAna === null ? 'nothing' : `Ana ${w.newAna}`], ['Report', String(w.sum)]],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'tx', text: 'Only the transfer runs in a transaction', price: 'READ COMMITTED: the report sees each row as it is at that moment.' },
      { id: 'snapshot', text: 'The report reads from one snapshot, too', price: 'REPEATABLE READ: it sees slightly old, but consistent data.' },
    ],
    end: 'With READ COMMITTED every statement sees the newest committed data, so two reads can see two different worlds. REPEATABLE READ freezes the picture at the start. Reports and backups want that.',
  },
  {
    id: 'skew',
    title: 'Nobody is on call',
    story: 'At least one rider has to be on call at night. Ana and Ben are both on call and both want to go home. Each checks first whether there are two.',
    never: 'Nobody is on call.',
    start: () => ({ ana: 1, ben: 1, Ana: 0, Ben: 0, lock: null, first: null }),
    actors: (g) =>
      two(['Ana', 'Ben'], (me) => {
        const mine = me.toLowerCase();
        const quit = act('fewer than two? then stay', (w) => {
          if (n(w, me) >= 2) return undefined;
          if (w.lock === me) w.lock = null;
          return 'end';
        });
        const base = [act('count who is on call', (w) => void (w[me] = n(w, 'ana') + n(w, 'ben'))), quit, act('take myself off the list', (w) => void (w[mine] = 0))];
        if (g === 'lock') return [lock('lock', me, 'lock the whole list'), ...base, unlock('lock', 'COMMIT')];
        if (g === 'serial')
          return [
            act('count who is on call', (w) => void (w[me] = n(w, 'ana') + n(w, 'ben'))),
            quit,
            act('take myself off the list, COMMIT', (w) => {
              // The database notices that what we read has changed in the meantime.
              if (n(w, 'ana') + n(w, 'ben') !== n(w, me)) return 'end';
              w[mine] = 0;
            }),
          ];
        return base;
      }),
    bad: (w) => (n(w, 'ana') + n(w, 'ben') > 0 ? null : 'Both went home. The customers wait.'),
    show: (w) => [['Ana on call', w.ana ? 'yes' : 'no'], ['Ben on call', w.ben ? 'yes' : 'no'], ['Ana counted', String(w.Ana)], ['Ben counted', String(w.Ben)]],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'repeat', text: 'REPEATABLE READ', price: 'Each one sees a frozen picture.' },
      { id: 'serial', text: 'SERIALIZABLE', price: 'The database may stop one of them. That one has to try again.' },
      { id: 'lock', text: 'Lock everything the decision depends on', price: 'The second one waits.' },
    ],
    end: 'They never touched the same row, so row locks and frozen pictures see no conflict. This is called write skew. SERIALIZABLE behaves as if one came after the other, and stops one of them when that is not true.',
  },
  {
    id: 'deadlock',
    title: 'After you. No, after you.',
    story: 'Ana sends money to Ben, and Ben sends money to Ana. Each transfer locks both accounts, one after the other.',
    never: 'Both wait for ever.',
    start: () => ({ lockA: null, lockB: null, done: 0 }),
    actors: (g) => {
      const t = (me: string, one: string, other: string): Actor => ({
        name: me,
        acts: [lock(one, me, `lock account ${one.at(-1)}`), lock(other, me, `lock account ${other.at(-1)}`), act('move the money, free both', (w) => void ((w.lockA = null), (w.lockB = null), (w.done = n(w, 'done') + 1)))],
      });
      return g === 'order' ? [t('Ana to Ben', 'lockA', 'lockB'), t('Ben to Ana', 'lockA', 'lockB')] : g === 'one' ? [t('Ana to Ben', 'lockA', 'lockB'), t('Ben to Ana', 'lockB', 'lockA')].map((a) => ({ ...a, acts: [act('wait for my turn at the one big lock', (w) => {
        if (w.lockA || w.lockB) return false;
        w.lockA = a.name;
        w.lockB = a.name;
        return undefined;
      }), a.acts[2]!] })) : [t('Ana to Ben', 'lockA', 'lockB'), t('Ben to Ana', 'lockB', 'lockA')];
    },
    bad: () => null,
    show: (w) => [['Account A', w.lockA ? `held by ${w.lockA}` : 'free'], ['Account B', w.lockB ? `held by ${w.lockB}` : 'free'], ['Transfers done', String(w.done)]],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'order', text: 'Always lock the smaller account number first', price: 'Everybody in the whole code has to keep to it.' },
      { id: 'one', text: 'One big lock for all accounts', price: 'Only one transfer at a time in the whole bank.' },
    ],
    end: 'A deadlock needs a circle: I hold what you want, and you hold what I want. If everyone locks in the same order, there is no circle. Databases notice one after a moment and throw one of the two out, so be ready to try again.',
  },
  {
    id: 'signup',
    title: 'One e-mail, two accounts',
    story: 'Somebody double-clicks on "Sign up". Two requests with the same e-mail. The code first checks whether it is taken.',
    never: 'The same e-mail has two accounts.',
    start: () => ({ users: 0, First: 0, Second: 0 }),
    actors: (g) =>
      two(['First', 'Second'], (me) => [
        act('is there a user with this e-mail?', (w) => void (w[me] = w.users!)),
        act('if so, stop', (w) => (n(w, me) ? 'end' : undefined)),
        act(g === 'unique' ? 'INSERT (the column is UNIQUE)' : 'INSERT', (w) => {
          if (g === 'unique' && n(w, 'users') > 0) return 'end';
          w.users = n(w, 'users') + 1;
          return undefined;
        }),
      ]),
    bad: (w) => (n(w, 'users') > 1 ? `There are ${w.users} accounts with the same e-mail.` : null),
    show: (w) => [['Accounts', String(w.users)], ['First saw', String(w.First)], ['Second saw', String(w.Second)]],
    guards: [
      { id: 'none', text: 'Nothing, the code checks already', price: '' },
      { id: 'button', text: 'Grey out the button after one click', price: 'Only helps people who use your button.' },
      { id: 'unique', text: 'A UNIQUE constraint in the database', price: 'You have to catch the error and answer 409.' },
    ],
    end: 'Between "is it free?" and "take it" there is always a gap. Only the database sees everybody. Keep the check for a friendly message, and the constraint for the truth.',
  },
  {
    id: 'staleCache',
    title: 'The cache remembers the wrong thing',
    story: 'The price changes from 50 to 60. At the same moment, somebody reads it, and the cache is empty.',
    never: 'The database says 60, and the cache says 50 for ever.',
    start: () => ({ db: 50, dbV: 1, cache: null, cacheV: 0, got: 0, gotV: 0 }),
    actors: (g) => {
      const reader: Actor = {
        name: 'Reader',
        acts: [
          act('look into the cache', (w) => (w.cache === null ? undefined : 'end')),
          act('not there, read the database', (w) => void ((w.got = w.db!), (w.gotV = w.dbV!))),
          act(g === 'version' ? 'put it into the cache, if nothing newer is there' : 'put it into the cache', (w) => {
            if (g === 'version' && n(w, 'cacheV') >= n(w, 'gotV')) return;
            w.cache = w.got!;
            w.cacheV = w.gotV!;
          }),
        ],
      };
      const save = act('write 60 to the database', (w) => void ((w.db = 60), (w.dbV = 2)));
      const drop = act('delete it from the cache', (w) => void (w.cache = null));
      const mark = act('write 60 with version 2 into the cache', (w) => {
        if (n(w, 'cacheV') < 2) (w.cache = 60), (w.cacheV = 2);
      });
      return [reader, { name: 'Writer', acts: g === 'first' ? [drop, save] : g === 'version' ? [save, mark] : [save, drop] }];
    },
    bad: (w) => (w.cache !== null && w.cache !== w.db ? `The cache says ${w.cache}, the database says ${w.db}.` : null),
    show: (w) => [['Database', `₱${w.db}`], ['Cache', w.cache === null ? 'empty' : `₱${w.cache}`], ['Reader holds', w.got ? `₱${w.got}` : 'nothing']],
    guards: [
      { id: 'none', text: 'Write the database, then delete the cache', price: 'The usual way.' },
      { id: 'first', text: 'Delete the cache first, then write', price: 'Sounds safer.' },
      { id: 'version', text: 'Keep a version and never overwrite a newer one', price: 'Each entry carries a version number.' },
    ],
    end: 'Deleting after the write is good, and the gap is tiny. But it is there: a slow reader can bring back the old price. That is why every entry also gets a TTL. Then "for ever" becomes "for a minute".',
  },
  {
    id: 'stampede',
    title: 'Everybody at once',
    story: 'The most popular page has just run out of the cache. Three requests arrive, and each one needs a slow query.',
    never: 'The slow query runs more than once.',
    start: () => ({ cache: null, queries: 0, lock: null }),
    actors: (g) =>
      ['A', 'B', 'C'].map((me) => ({
        name: `Request ${me}`,
        acts: [
          act('look into the cache', (w) => (w.cache ? 'end' : undefined)),
          ...(g === 'single'
            ? [act('try to be the one who fetches it, else wait', (w) => {
                if (w.cache) return 'end' as const;
                if (w.lock) return false as const;
                w.lock = me;
                return undefined;
              })]
            : []),
          act('run the slow query', (w) => void (w.queries = n(w, 'queries') + 1)),
          act('put it into the cache', (w) => void ((w.cache = 'page'), (w.lock = null))),
        ],
      })),
    bad: (w) => (n(w, 'queries') > 1 ? `The slow query ran ${w.queries} times. With a thousand requests it would be a thousand times.` : null),
    show: (w) => [['Cache', w.cache ? 'filled' : 'empty'], ['Slow queries', String(w.queries)], ['Fetching', w.lock ? `request ${w.lock}` : 'nobody']],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'longer', text: 'A longer TTL', price: 'It happens less often, but it still happens.' },
      { id: 'single', text: 'One fetches, the others wait for it', price: 'Known as single flight or request coalescing.' },
    ],
    end: 'This is a stampede. One fetches and the rest wait for that one answer. Two more things help: a little chance in the TTL, so that not everything runs out in the same second, and showing the old page while the new one is being made.',
  },
  {
    id: 'outbox',
    title: 'Saved, but nobody heard',
    story: 'The order service saves an order and then sends a message, so that the warehouse packs it. The power can go off at any moment.',
    never: 'An order without a message, or a message without an order.',
    start: () => ({ order: 0, note: 0, sent: 0, dead: false }),
    actors: (g) => {
      const alive = (text: string, f: (w: World) => void) => act(text, (w) => (w.dead ? 'end' : void f(w)));
      const save = alive('save the order', (w) => void (w.order = 1));
      const send = alive('send the message', (w) => void (w.sent = 1));
      return [
        { name: 'Service', acts: g === 'outbox' ? [alive('save the order and a note "to send" in one transaction', (w) => void ((w.order = 1), (w.note = 1)))] : g === 'first' ? [send, save] : [save, send] },
        { name: 'Power cut', acts: [act('the power goes off', (w) => void (w.dead = true))] },
        ...(g === 'outbox'
          ? [{ name: 'Relay', acts: [act('after the restart: send every open note, then cross it out', (w) => {
              if (!w.dead) return false;
              if (w.note) (w.sent = 1), (w.note = 0);
              return undefined;
            })] }]
          : []),
      ];
    },
    bad: (w) => (w.order && !w.sent ? 'The order is there, but the warehouse never hears of it.' : !w.order && w.sent ? 'The warehouse packs something that nobody ordered.' : null),
    show: (w) => [['Order in the database', w.order ? 'yes' : 'no'], ['Note "to send"', w.note ? 'yes' : 'no'], ['Message sent', w.sent ? 'yes' : 'no'], ['Power', w.dead ? 'was off' : 'on']],
    guards: [
      { id: 'none', text: 'Save, then send', price: '' },
      { id: 'first', text: 'Send, then save', price: 'The other way round.' },
      { id: 'outbox', text: 'Write the message into a table, in the same transaction', price: 'A second program sends it. It may send twice.' },
    ],
    end: 'You cannot do two things in two systems at once. So do both in one: the database. This is the outbox pattern. The relay may send a message twice, if it dies right after sending, so the receiver has to cope with that.',
  },
  {
    id: 'ack',
    title: 'Done, or not done?',
    story: 'A worker takes a job "charge ₱100" from the queue, charges the card and confirms the job. It may crash once. A job that was not confirmed comes back.',
    never: 'The customer is charged twice or not at all.',
    start: () => ({ inQueue: 1, charged: 0, seen: 0, dead: false, down: false }),
    actors: (g) => {
      const live = (text: string, f: (w: World) => void | 'end') => act(text, (w) => (w.dead ? 'end' : f(w)));
      const charge = (w: World) => {
        if (g === 'once') {
          if (w.seen) return;
          w.seen = 1;
        }
        w.charged = n(w, 'charged') + 1;
      };
      const ack = (w: World) => void (w.inQueue = 0);
      const label = g === 'once' ? 'charge and write down the job number, together' : 'charge the card';
      const again = (text: string, f: (w: World) => void) =>
        act(text, (w) => {
          if (!w.dead) return false;
          f(w);
          return undefined;
        });
      const redo = again('a new worker does what is still in the queue', (w) => {
        if (!w.inQueue) return;
        charge(w);
        ack(w);
      });
      return [
        { name: 'Worker', acts: g === 'ackFirst' ? [live('confirm the job', ack), live(label, charge)] : [live(label, charge), live('confirm the job', ack)] },
        { name: 'Crash', acts: [act('the worker dies', (w) => void (w.dead = true))] },
        { name: 'New worker', acts: [redo] },
      ];
    },
    bad: (w) => (w.charged === 1 ? null : w.charged === 0 ? 'The job is gone and nobody was charged.' : `The customer was charged ${w.charged} times.`),
    show: (w) => [['Job in the queue', w.inQueue ? 'yes' : 'no'], ['Charged', `${w.charged} times`], ['Worker', w.dead ? 'dead' : 'alive']],
    guards: [
      { id: 'none', text: 'Charge first, then confirm', price: 'At least once.' },
      { id: 'ackFirst', text: 'Confirm first, then charge', price: 'At most once.' },
      { id: 'once', text: 'Remember the job number together with the charge', price: 'You keep a list of finished jobs.' },
    ],
    end: 'At most once can lose a job, at least once can do it twice. A queue cannot give you more than that. "Exactly once" is something you build: at least once, plus a consumer that notices what it has already done.',
  },
  {
    id: 'lease',
    title: 'The lock that ran out',
    story: 'Only the holder of a lock may write the file. The lock runs out after a while, in case its holder dies. Worker A gets it and then freezes for a long time.',
    never: 'The old worker overwrites what the new one wrote.',
    start: () => ({ holder: null, token: 0, A: 0, B: 0, file: 'old', top: 0, out: false }),
    actors: (g) => {
      const write = (me: string) =>
        act(g === 'fence' ? 'write the file and show my number' : 'write the file', (w) => {
          if (g === 'fence' && n(w, me) < n(w, 'top')) return;
          w.top = Math.max(n(w, 'top'), n(w, me));
          w.file = `by ${me}`;
        });
      const take = (me: string) =>
        act('take the lock', (w) => {
          if (w.holder) return false;
          w.holder = me;
          w.token = n(w, 'token') + 1;
          w[me] = w.token;
          return undefined;
        });
      return [
        { name: 'Worker A', acts: [take('A'), ...(g === 'check' ? [act('check that the lock is still mine', (w) => (w.holder === 'A' ? undefined : 'end'))] : []), write('A')] },
        {
          name: 'Clock',
          acts: [
            act('the time is up, the lock of A is free again', (w) => {
              if (w.holder !== 'A') return false;
              w.holder = null;
              w.out = true;
              return undefined;
            }),
          ],
        },
        { name: 'Worker B', acts: [act('take the lock, after A lost it', (w) => {
          if (!w.out || w.holder) return false;
          w.holder = 'B';
          w.token = n(w, 'token') + 1;
          w.B = w.token;
          return undefined;
        }), write('B')] },
      ];
    },
    bad: (w) => (w.file === 'by B' ? null : 'B wrote the file, and then A woke up and wrote over it.'),
    show: (w) => [['Lock', w.holder ? `worker ${w.holder}` : 'free'], ['File', String(w.file)], ['Number of A', String(w.A)], ['Number of B', String(w.B)]],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'check', text: 'Check the lock again right before writing', price: 'One more question to the lock server.' },
      { id: 'fence', text: 'Every lock gets a higher number, and the file refuses lower ones', price: 'The storage has to compare the number.' },
    ],
    end: 'A can freeze between checking and writing, and then the check is worthless. The number is called a fencing token. Only the place where you write can really stop an old one.',
  },
  {
    id: 'dnsPlans',
    title: 'Two workers, one address book',
    story: 'Two workers keep the address of the service up to date. Each takes a plan, checks that it is newer than the current one, writes it, and then cleans up plans that are much older. Worker A is slow today.',
    never: 'The service has no address at all.',
    start: () => ({ active: 1, plans: [1, 2, 9], A: 0, B: 0, okA: false }),
    actors: (g) => {
      const apply = (me: 'A' | 'B') =>
        act(g === 'again' ? 'compare and write in one step' : 'write my plan as the active one', (w) => {
          if (g === 'again' && n(w, 'active') > n(w, me)) return 'end';
          w.active = w[me]!;
          return undefined;
        });
      return [
        { name: 'Worker A', acts: [act('take plan 2', (w) => void (w.A = 2)), act('is it newer than the active one?', (w) => (n(w, 'active') < 2 ? undefined : 'end')), apply('A')] },
        {
          name: 'Worker B',
          acts: [
            act('take plan 9', (w) => void (w.B = 9)),
            act('is it newer? then write it', (w) => void (n(w, 'active') < 9 && (w.active = 9))),
            act(g === 'keep' ? 'delete very old plans, but never the active one' : 'delete very old plans: 1 and 2', (w) => {
              w.plans = (w.plans as number[]).filter((p) => p > 5 || (g === 'keep' && p === w.active));
            }),
          ],
        },
      ];
    },
    bad: (w) => ((w.plans as number[]).includes(n(w, 'active')) ? (w.active === 9 ? null : null) : `Plan ${w.active} is active, but it was deleted. The name points to nothing.`),
    show: (w) => [['Active plan', String(w.active)], ['Plans that exist', (w.plans as number[]).join(', ')], ['Address', (w.plans as number[]).includes(n(w, 'active')) ? 'works' : 'empty']],
    guards: [
      { id: 'none', text: 'Nothing', price: '' },
      { id: 'keep', text: 'Never delete the active plan', price: 'A slow worker can still switch back to an old plan afterwards.' },
      { id: 'again', text: 'Compare and write in one step that nobody can interrupt', price: 'The store has to offer it.' },
    ],
    end: 'The check was right when it was made, and wrong when it was used. In October 2025 this very pattern emptied the DNS record of DynamoDB in one AWS region, and many services on the internet were disturbed for hours.',
  },
  {
    id: 'cursor',
    title: 'The order that nobody copied',
    story: 'Every minute a program copies the new orders: "give me all that are later than the last one I have seen". An order gets its time when its transaction begins. But others can only see it after the commit.',
    never: 'An order is never copied.',
    start: () => ({ one: 0, two: 0, last: 0, got: [], runs: 0 }),
    actors: (g) => {
      const fetch = (text: string, late: boolean) =>
        act(text, (w) => {
          if (late && !(w.one === 2 && w.two === 2)) return false;
          const got = w.got as number[];
          // Order 1 has the earlier time, order 2 the later one. Only what was committed can be seen.
          for (const [k, t] of [['one', 1], ['two', 2]] as const) if (w[k] === 2 && !got.includes(t) && (g === 'back' || g === 'log' || t > n(w, 'last'))) got.push(t);
          w.last = Math.max(n(w, 'last'), ...got);
          w.runs = n(w, 'runs') + 1;
          return undefined;
        });
      const what = g === 'back' ? 'copy all from the last 10 minutes that I do not know yet' : g === 'log' ? 'read on in the log of the database' : g === 'id' ? 'copy all with a higher number' : 'copy all that are later';
      const stamp = g === 'id' ? ['begin: gets number 1', 'begin: gets number 2'] : ['begin: gets the time 10:00:01', 'begin: gets the time 10:00:02'];
      return [
        { name: 'Order 1', acts: [act(stamp[0]!, (w) => void (w.one = 1)), act('commit', (w) => void (w.one = 2))] },
        { name: 'Order 2', acts: [act(stamp[1]!, (w) => (w.one ? void (w.two = 1) : false)), act('commit', (w) => void (w.two = 2))] },
        { name: 'Copy program', acts: [fetch(what, false), fetch(`a minute later: ${what}`, true)] },
      ];
    },
    bad: (w) => ((w.got as number[]).length === 2 ? null : `Only order ${(w.got as number[]).join(', ')} was copied. The other one was committed later, but it carries an earlier time. Nobody will ever ask for it again.`),
    show: (w) => [['Order 1', ['not there', 'open, nobody sees it', 'committed'][n(w, 'one')]!], ['Order 2', ['not there', 'open, nobody sees it', 'committed'][n(w, 'two')]!], ['Copied', (w.got as number[]).join(', ') || 'nothing'], ['Last one seen', w.last ? `10:00:0${w.last}` : 'none']],
    guards: [
      { id: 'none', text: 'Ask by time', price: '' },
      { id: 'id', text: 'Ask by number instead of by time', price: 'The numbers go up one by one.' },
      { id: 'back', text: 'Always look back 10 minutes, and skip what you know', price: 'You read many rows twice. And no transaction may be open for longer than that.' },
      { id: 'log', text: 'Read the change log of the database', price: 'One more program to look after, such as Debezium.' },
    ],
    end: 'Time and number are given out at the beginning, but a row becomes visible at the end. Whoever is slow slips through. This mistake is in countless import jobs, and it only shows when somebody compares the totals. Look back a little, or read the log, which has the commits in the right order.',
  },
  {
    id: 'hooks',
    title: 'First paid, then created',
    story: 'A partner sends two webhooks right after each other: "created", then "paid". Two of your workers take one each, and nobody promises that the first one is done first.',
    never: 'The order is paid, but you show "created".',
    start: () => ({ state: 'unknown', ver: 0, partner: 'created', A: null, B: null }),
    actors: (g) => {
      const save = (me: 'A' | 'B', state: string, v: number) =>
        act(g === 'version' ? `UPDATE … WHERE version < ${v}` : 'save the state', (w) => {
          if (g === 'version' && n(w, 'ver') >= v) return;
          w.state = g === 'ask' ? w[me]! : state;
          w.ver = v;
        });
      const before = (me: 'A' | 'B', v: number): Act[] =>
        g === 'look'
          ? [act('look: is there already something newer?', (w) => (n(w, 'ver') > v ? 'end' : undefined))]
          : g === 'ask'
            ? [act('ask the partner: what is the state right now?', (w) => void (w[me] = w.partner!))]
            : [];
      return [
        { name: 'Worker 1', acts: [act('take the webhook "created"', () => undefined), ...before('A', 1), save('A', 'created', 1)] },
        {
          name: 'Worker 2',
          acts: [act('the customer pays, take the webhook "paid"', (w) => void (w.partner = 'paid')), ...before('B', 2), save('B', 'paid', 2)],
        },
      ];
    },
    bad: (w) => (w.state === 'paid' ? null : 'The customer has paid, and your shop says "created". The parcel never leaves.'),
    show: (w) => [['Your order', String(w.state)], ['Version', String(w.ver)], ['At the partner', String(w.partner)]],
    guards: [
      { id: 'none', text: 'Save what the webhook says', price: '' },
      { id: 'look', text: 'Look first whether something newer is there', price: 'One more query.' },
      { id: 'ask', text: 'Take the webhook only as a hint and ask the partner', price: 'One more call. Good against forged and lost ones.' },
      { id: 'version', text: 'Each event has a number, and only a higher one may overwrite', price: 'Checked and written in one single UPDATE.' },
    ],
    end: 'Looking first and writing afterwards leaves a gap, and in this gap the other one gets through. The same goes for asking the partner. Only the comparison inside of the UPDATE closes it. If the events have no number, use their time, or let one worker handle all events of the same order.',
  },
];
export const raceById = (id: string): RaceTask => {
  const r = RACES.find((x) => x.id === id);
  if (!r) throw new Error(`No race ${id}`);
  return r;
};
