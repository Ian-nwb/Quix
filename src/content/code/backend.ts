import type { Fun } from './types.ts';

export const BACKEND: Fun[] = [
  {
    id: 'pages',
    title: 'Page numbers',
    job: 'How many pages do you need for all items?',
    src: `
fn pageCount(items: int, perPage: int) -> int
    full = items / perPage
    if items % perPage > 0
        full += 1
    return full`,
    tests: [[20, 10], [21, 10], [0, 10], [9, 10], [100, 25]],
    bugs: [
      { from: 'items % perPage > 0', to: 'items % perPage > 1', why: 'One item left over still needs a page.' },
      { from: 'items / perPage', to: 'perPage / items', why: 'It was divided the wrong way round.' },
    ],
    watch: ['full'],
    hand: [21, 10],
  },
  {
    id: 'skip',
    title: 'Where does the page begin?',
    job: 'Page 1 begins at item 0. How many items does the database have to skip? Pages below 1 count as page 1.',
    src: `
fn offset(page: int, size: int) -> int
    page = max(page, 1)
    return (page - 1) * size`,
    tests: [[1, 20], [2, 20], [0, 20], [-3, 10], [5, 10]],
    bugs: [
      { from: '(page - 1) * size', to: 'page * size', why: 'Everybody missed the first page.' },
      { from: 'max(page, 1)', to: 'min(page, 1)', why: 'It never went past page 1.' },
    ],
    hand: [3, 20],
  },
  {
    id: 'window429',
    title: 'Too many requests',
    job: 'Requests come at these seconds. In any stretch of "span" seconds only "limit" get through. How many are let in?',
    src: `
fn letIn(times: arr<int>, limit: int, span: int) -> int
    recent: queue<int> = queue()
    count = 0
    for now in times
        while recent.len > 0 and recent[0] <= now - span
            recent.pop()
        if recent.len < limit
            recent.push(now)
            count += 1
    return count`,
    tests: [[[1, 2, 3, 4], 2, 10], [[1, 2, 12, 13], 2, 10], [[1, 11, 21], 1, 10], [[], 3, 10], [[5, 5, 5], 2, 1]],
    bugs: [
      { from: 'recent.len < limit', to: 'recent.len <= limit', why: 'One request too many slipped through.' },
      { from: 'recent[0] <= now - span', to: 'recent[0] >= now - span', why: 'It forgot the new requests and kept the old ones.' },
    ],
    watch: ['count'],
    view: [{ list: 'times' }, { list: 'recent' }],
    hand: [[1, 2, 3, 12], 2, 10],
  },
  {
    id: 'bucket',
    title: 'The token bucket',
    job: 'The bucket holds up to "size" tokens and gets one back every second. A request needs one token. How many get in?',
    src: `
fn letIn(times: arr<int>, size: int) -> int
    tokens = size
    last = 0
    count = 0
    for now in times
        tokens = min(size, tokens + now - last)
        last = now
        if tokens > 0
            tokens -= 1
            count += 1
    return count`,
    tests: [[[0, 0, 0, 0], 3], [[0, 0, 5, 5, 5], 2], [[1, 2, 3], 1], [[], 4], [[0, 100, 100, 100], 2]],
    bugs: [
      { from: 'min(size, tokens + now - last)', to: 'max(size, tokens + now - last)', why: 'A full bucket spills over. Without that limit, a quiet night would allow a flood in the morning.' },
      { from: '        last = now\n', to: '', why: 'The same seconds were paid out again and again.' },
      { from: 'tokens > 0', to: 'tokens >= 0', why: 'An empty bucket has nothing to give.' },
    ],
    watch: ['tokens', 'count'],
    view: [{ list: 'times' }],
    hand: [[0, 0, 0, 2], 2],
  },
  {
    id: 'backoff',
    title: 'Wait longer each time',
    job: 'How many milliseconds to wait before try number n (from 0)? It doubles each time, up to a limit.',
    src: `
fn waitFor(tryNo: int, first: int, limit: int) -> int
    wait = first
    for i in 0..tryNo
        wait *= 2
    return min(wait, limit)`,
    tests: [[0, 100, 5000], [1, 100, 5000], [4, 100, 5000], [9, 100, 5000]],
    bugs: [
      { from: 'wait *= 2', to: 'wait += 2', why: '100, 102, 104: that gives a tired server no rest.' },
      { from: 'min(wait, limit)', to: 'max(wait, limit)', why: 'The limit is the longest wait, not the shortest.' },
    ],
    watch: ['wait'],
    hand: [3, 100, 5000],
  },
  {
    id: 'lru',
    title: 'The least recently used one goes',
    job: 'A cache with room for "size" pages. How many requests are answered from the cache?',
    src: `
fn hits(size: int, pages: arr<int>) -> int
    used: map<int, int> = {}
    count = 0
    for now in 0..pages.len
        page = pages[now]
        if page in used
            count += 1
        else if used.len == size
            oldest = -1
            for p in used
                if oldest == -1 or used[p] < used[oldest]
                    oldest = p
            used.remove(oldest)
        used[page] = now
    return count`,
    tests: [[2, [1, 2, 1, 3, 1, 2]], [1, [5, 5, 5]], [3, [1, 2, 3, 4, 1]], [2, []]],
    bugs: [
      { from: 'used[p] < used[oldest]', to: 'used[p] > used[oldest]', why: 'It threw out the page that was just used.' },
      { from: '            used.remove(oldest)\n', to: '', why: 'Nothing ever left, so the cache grew without end.' },
      { from: 'used.len == size', to: 'used.len > size', why: 'It made room one page too late.' },
    ],
    watch: ['count', 'oldest'],
    view: [{ list: 'pages' }],
    hand: [2, [1, 2, 1, 3, 2]],
  },
  {
    id: 'ring',
    title: 'Who owns this key?',
    job: 'Servers sit on a ring at these sorted points. A key belongs to the first server at or after it, and past the end it goes round to the first.',
    src: `
fn owner(ring: arr<int>, key: int) -> int
    for i in 0..ring.len
        if ring[i] >= key
            return i
    return 0`,
    tests: [[[10, 40, 80], 25], [[10, 40, 80], 40], [[10, 40, 80], 95], [[10, 40, 80], 3]],
    bugs: [
      { from: 'ring[i] >= key', to: 'ring[i] <= key', why: 'A key goes forward to the next server, not back to the last one.' },
      { from: 'return 0', to: 'return -1', why: 'After the last server the ring starts again.' },
    ],
    view: [{ list: 'ring', at: ['i'] }],
    hand: [[10, 40, 80], 55],
  },
  {
    id: 'once',
    title: 'Do it once',
    job: 'The queue may deliver a message twice. Adds up the payments, but every message id counts only once.',
    src: `
fn collected(ids: arr<int>, amounts: arr<int>) -> int
    seen: set<int> = set()
    sum = 0
    for i in 0..ids.len
        if ids[i] in seen
            continue
        seen.add(ids[i])
        sum += amounts[i]
    return sum`,
    tests: [[[1, 2, 1], [100, 50, 100]], [[1, 2, 3], [5, 5, 5]], [[], []], [[7, 7, 7], [10, 10, 10]], [[1, 1, 2], [10, 10, 20]]],
    bugs: [
      { from: 'continue', to: 'break', why: 'One double message stopped all the ones after it.' },
      { from: 'ids[i] in seen', to: 'ids[i] not in seen', why: 'It skipped exactly the new payments.' },
      { from: '        seen.add(ids[i])\n', to: '', why: 'Nothing was written down, so the customer paid twice.' },
    ],
    watch: ['sum'],
    view: [{ list: 'ids', at: ['i'] }, { list: 'amounts', at: ['i'] }],
    hand: [[1, 2, 1], [100, 50, 100]],
  },
  {
    id: 'leastBusy',
    title: 'Send it to the least busy',
    job: 'Gives the number of the server with the fewest open requests. If two are equal, the first one.',
    src: `
fn pick(open: arr<int>) -> int
    best = 0
    for i in 1..open.len
        if open[i] < open[best]
            best = i
    return best`,
    tests: [[[4, 2, 7]], [[3, 3]], [[9]], [[5, 6, 1, 1]]],
    bugs: [
      { from: 'open[i] < open[best]', to: 'open[i] > open[best]', why: 'Everything went to the busiest server.' },
      { from: 'best = i', to: 'best = open[i]', why: 'You need the number of the server, not how busy it is.' },
    ],
    watch: ['best'],
    view: [{ list: 'open', at: ['i', 'best'] }],
    hand: [[4, 2, 7, 1]],
  },
  {
    id: 'clock',
    title: 'A clock without time',
    job: 'Each entry is the clock that a message brings, or 0 if the server just does something itself. Gives the final Lamport clock.',
    src: `
fn lamport(events: arr<int>) -> int
    clock = 0
    for got in events
        clock = max(clock, got) + 1
    return clock`,
    tests: [[[0, 0, 0]], [[5]], [[0, 7, 0]], [[3, 1]], [[]]],
    bugs: [
      { from: 'max(clock, got) + 1', to: 'max(clock, got)', why: 'Every event moves the clock, or two events get the same number.' },
      { from: 'max(clock, got)', to: 'min(clock, got)', why: 'A message from the future has to pull the clock forward.' },
    ],
    watch: ['clock'],
    view: [{ list: 'events' }],
    hand: [[0, 5, 0, 2]],
  },
  {
    id: 'mostly',
    title: 'What do most of them say?',
    job: 'Five copies of the data answered. Gives the newest version that at least "need" of them have, or -1.',
    src: `
fn agreed(versions: arr<int>, need: int) -> int
    best = -1
    for v in versions
        count = 0
        for w in versions
            if w >= v
                count += 1
        if count >= need and v > best
            best = v
    return best`,
    tests: [[[3, 3, 2, 3, 1], 3], [[5, 4, 4, 1, 1], 3], [[1, 2, 3, 4, 5], 3], [[7, 7], 3]],
    bugs: [
      { from: 'w >= v', to: 'w <= v', why: 'A copy with a newer version has the older one too.' },
      { from: 'count >= need', to: 'count > need', why: 'Exactly enough is enough.' },
    ],
    watch: ['count', 'best'],
    view: [{ list: 'versions' }],
    hand: [[3, 2, 3], 2],
  },
];
