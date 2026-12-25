import { boss, chip, dial, fix, lab, outage, race, redis, say, sort, system, type Board } from '../types.ts';

export const CACHE_BOARD: Board = {
  id: 'caching',
  title: 'Caching',
  sub: 'Remember it instead of asking again',
  mask: ['#96480c', '#5f3110'],
  chips: [
    chip('why', 'Why remember?', 'Hits and misses', [
      say('The same question, again and again', ['Nine out of ten visitors look at the same few products. Why ask the database each time, if the answer has not changed? A **cache** keeps answers close by, mostly in memory.', 'A **hit** means that it is there. A **miss** means that you have to go the long way, and then you put the answer into the cache for the next one.'], { f: 'bars', items: [['Database with a big query', 60, '60 ms'], ['Database, simple query', 3, '3 ms'], ['Redis over the network', 0.5, '0.5 ms'], ['Memory of your own program', 0.001, '0.001 ms']] }),
      dial('hit'),
      lab('cache'),
    ], ['Caching pays off for things that are read often and change rarely.', 'Watch the misses, not the hits.', 'If your system only survives with a full cache, then an empty one is an outage.', 'There are two hard things: when to throw something out, and what to call it.']),
    chip('evict', 'Who has to go?', 'LRU and others', [
      say('It is always too small', ['A cache is small. If something new comes in and it is full, something has to go. **LRU** throws out what has not been used for the longest time. That works, because what was needed a moment ago is often needed again soon.', 'LFU counts how often something is used instead. FIFO simply throws out the oldest one.']),
      fix('lru', 0),
    ], ['LRU: a hash table to find things, and a linked list for the order. Both O(1).', 'Redis only throws something out if you tell it to: maxmemory-policy allkeys-lru.', 'A big scan can push out everything useful.']),
    chip('aside', 'Who keeps it fresh?', 'Cache-aside', [
      say('The usual recipe', ['**Reading:** look into the cache. Not there? Ask the database, put it into the cache, done.', '**Writing:** change the database, then **delete** the entry in the cache. Do not write the new value into it. Two writers at the same moment could overtake each other, and then the old value would stay for ever.'], { f: 'flow', h: 50, nodes: [['a', 'App', 14, 24], ['c', 'Cache', 62, 8], ['d', 'Database', 80, 41]], hops: [['a', 'c', 'Is `product:7` there?'], ['c', 'a', 'No. A miss.'], ['a', 'd', '`SELECT … WHERE id = 7`'], ['d', 'a', 'Here it is.'], ['a', 'c', '`SET product:7 … EX 60`. The next one gets it from here.']] }),
      race('staleCache'),
    ], ['Change the database first, then delete from the cache.', 'Every entry gets an end, as a safety net for everything that you have forgotten.', 'Put a version into the key if the format changes: product:v2:7.']),
    chip('ttl', 'How old may it be?', 'TTL', [
      say('A deal with the truth', ['The **TTL** says how long an entry lives. Short: nearly always right, but many questions to the database. Long: very fast, but perhaps out of date.', 'How old is still fine? That is not a technical question. Ask the people who know the business. For a product text an hour, for a price perhaps a minute, for the stock at checkout not a second.']),
      dial('ttl'),
      redis('rcache'),
    ], ['Queries per minute = 60 divided by the TTL in seconds, no matter how many visitors there are.', 'Never let many entries run out in the same second. Add a bit of chance.', 'Remember "does not exist" as well, but only briefly. Otherwise somebody asks a million times for things that are not there.']),
    chip('stampede', 'Everybody at once', 'Cache stampede', [
      say('The moment when it runs out', ['The most popular entry has just run out. In the same second a thousand requests come, and all of them find nothing. All thousand ask the database the same difficult question.', 'Only **one** should go, and the others wait for a moment or take the old value in the meantime.']),
      race('stampede'),
      dial('jitter'),
    ], ['One fetches, the others wait: a lock per key, or "single flight".', 'Or hand out the old value while one is fetching the new one: stale-while-revalidate.', 'Chance in the TTL, so that not everything runs out together.']),
    chip('redis1', 'Redis', 'A server full of drawers', [
      say('Memory that everybody shares', ['A cache inside your program is the fastest. But if you have five servers, there are five caches, and each knows something else. **Redis** is a memory of its own that all of them ask over the network.', 'And it can do more than keep text: lists, sets, hashes, rankings. Each command happens completely or not at all, one after the other.']),
      sort('redis'),
      redis('rhash'),
      redis('rlast'),
    ], ['Everything is in memory. So it is fast, and it is limited.', 'One command at a time: no two clients ever interrupt each other in the middle of one.', 'KEYS * stops everything on a big server. Use SCAN.', 'Valkey is an open source fork of Redis. It understands the same commands.']),
    chip('redis2', 'Counting and ranking', 'More than a cache', [
      say('Small commands, big effect', ['A rate limiter is `INCR` with an end. A top 10 is a sorted set. "Who is online?" is a set. All of these would be slow and complicated in a relational database.', 'If two servers count at the same time, nothing gets lost, because Redis does the adding, not you.']),
      redis('rcount'),
      redis('rtop'),
      redis('rset'),
      redis('rslide'),
    ], ['INCR plus EXPIRE … NX: a counter per minute.', 'Sorted set with the time as score: a window that slides.', 'Several commands that belong together: a Lua script, or MULTI.', 'Ask yourself: is it bad if this is gone? If so, it does not belong only into Redis.']),
    chip('edge', 'Caches that are not yours', 'Browser and CDN', [
      say('The fastest request is the one that never comes', ['Every browser has a cache, and in between there may be a **CDN** with servers in many cities. They all listen to the headers that you send along.', 'For files the trick is a name with a fingerprint: `app.3f9a1c.js`. What is behind this name never changes. So it can be kept for a year.']),
      sort('headers'),
      system('photos'),
    ], ['Cache-Control tells everybody in between what is allowed.', 'Never let personal pages get into a public cache.', 'ETag: "do you still have this one?" 304: "yes, keep it".']),
    boss('boss-ttl', 'Outage: a small change on Saturday', 'Monday morning, nobody can log in', [outage('ttlcut')], ['A TTL is a dial for the load on your database.', 'Changes to a cache show their effect only when it gets busy.']),
  ],
};
