import type { Fun } from './types.ts';

export const ALGORITHMS: Fun[] = [
  {
    id: 'find',
    title: 'Binary search',
    job: 'Finds the place of a number in a sorted list, or -1. Every look halves what is left.',
    src: `
fn find(nums: arr<int>, goal: int) -> int
    low = 0
    high = nums.len - 1
    while low <= high
        mid = (low + high) / 2
        if nums[mid] == goal
            return mid
        if nums[mid] < goal
            low = mid + 1
        else
            high = mid - 1
    return -1`,
    tests: [[[1, 3, 5, 7, 9], 7], [[1, 3, 5, 7, 9], 1], [[1, 3, 5, 7, 9], 9], [[1, 3, 5, 7, 9], 4], [[], 1], [[4], 4]],
    bugs: [
      { from: 'while low <= high', to: 'while low < high', why: 'When one number is left, low and high are equal. It still has to be looked at.' },
      { from: 'low = mid + 1', to: 'low = mid', why: 'If low does not pass mid, two numbers can be left for ever.' },
      { from: 'nums[mid] < goal', to: 'nums[mid] > goal', why: 'It threw away the half with the answer.' },
      { from: 'high = nums.len - 1', to: 'high = nums.len', why: 'The last place is the length minus one.' },
    ],
    watch: ['mid'],
    view: [{ list: 'nums', at: ['low', 'mid', 'high'] }],
    hand: [[2, 5, 8, 12, 16, 23, 38], 23],
  },
  {
    id: 'lowerBound',
    title: 'The first one that is big enough',
    job: 'Gives the first place whose number is at least the goal. This is how an index finds where a range begins.',
    src: `
fn firstAtLeast(nums: arr<int>, goal: int) -> int
    low = 0
    high = nums.len
    while low < high
        mid = (low + high) / 2
        if nums[mid] < goal
            low = mid + 1
        else
            high = mid
    return low`,
    tests: [[[1, 3, 3, 5], 3], [[1, 3, 3, 5], 4], [[1, 3, 3, 5], 9], [[], 1], [[2, 2, 2], 2], [[2, 4], 4]],
    bugs: [
      { from: 'high = mid\n', to: 'high = mid - 1\n', why: 'mid may be the answer, so it has to stay in the race.' },
      { from: 'nums[mid] < goal', to: 'nums[mid] <= goal', why: 'That gives the first one that is bigger, not the first one that is big enough.' },
    ],
    watch: ['mid'],
    view: [{ list: 'nums', at: ['low', 'mid'] }],
    hand: [[1, 3, 3, 5, 8], 3],
  },
  {
    id: 'gcd',
    title: 'The oldest algorithm',
    job: 'The biggest number that divides both. Euclid wrote it down about 2,300 years ago.',
    src: `
fn gcd(a: int, b: int) -> int
    if b == 0
        return a
    return gcd(b, a % b)`,
    tests: [[12, 18], [7, 3], [10, 5], [9, 0]],
    bugs: [
      { from: 'gcd(b, a % b)', to: 'gcd(a, a % b)', why: 'b has to move to the front, or it never gets smaller.' },
      { from: 'return a', to: 'return b', why: 'When b is 0, the answer is a.' },
    ],
    hand: [12, 18],
  },
  {
    id: 'power',
    title: 'Power in few steps',
    job: 'Works out b to the power of e by halving e, so 2 to the 1000 needs about 10 steps.',
    src: `
fn power(b: int, e: int) -> int
    if e == 0
        return 1
    half = power(b, e / 2)
    if e % 2 == 0
        return half * half
    return half * half * b`,
    tests: [[2, 10], [3, 3], [5, 0], [2, 1], [7, 2]],
    bugs: [
      { from: 'e % 2 == 0', to: 'e % 2 == 1', why: 'The extra b belongs to the odd exponents.' },
      { from: 'power(b, e / 2)', to: 'power(b, e - 2)', why: 'Taking away 2 can jump over 0 and never stop.' },
    ],
    watch: ['half'],
    hand: [2, 5],
  },
  {
    id: 'insertion',
    title: 'Insertion sort',
    job: 'Sorts like you sort cards in your hand: take the next one and slide it to its place.',
    src: `
fn insertionSort(a: arr<int>)
    for i in 1..a.len
        card = a[i]
        k = i
        while k > 0 and a[k - 1] > card
            a[k] = a[k - 1]
            k -= 1
        a[k] = card`,
    tests: [[[5, 2, 4, 1]], [[1, 2, 3]], [[2, 1]], [[]], [[3, 3, 1]]],
    bugs: [
      { from: 'a[k - 1] > card', to: 'a[k - 1] < card', why: 'That sorts from big to small.' },
      { from: 'k > 0 and', to: 'k > 1 and', why: 'The card could never reach the first place.' },
      { from: '            k -= 1\n', to: '', why: 'The gap stayed where it was, so the loop never ended.' },
    ],
    watch: ['card'],
    view: [{ list: 'a', at: ['i', 'k'] }],
    hand: [[5, 2, 4, 1]],
  },
  {
    id: 'bubble',
    title: 'Bubble sort',
    job: 'Swaps neighbours that stand the wrong way round until nothing is left to swap.',
    src: `
fn bubbleSort(a: arr<int>)
    for end in a.len - 1 downto 1
        for i in 0..end
            if a[i] > a[i + 1]
                swap a[i], a[i + 1]`,
    tests: [[[5, 2, 4, 1]], [[1, 2, 3]], [[2, 1]], [[]], [[3, 3, 1]]],
    bugs: [
      { from: 'a[i] > a[i + 1]', to: 'a[i] < a[i + 1]', why: 'That sorts from big to small.' },
      { from: 'for i in 0..end', to: 'for i in 1..end', why: 'The first two were never compared.' },
    ],
    view: [{ list: 'a', at: ['i', 'end'] }],
    hand: [[5, 2, 4, 1]],
  },
  {
    id: 'merge',
    title: 'Merge sort',
    job: 'Splits the list in halves, sorts both, and then merges two sorted lists by always taking the smaller head.',
    src: `
fn merge(a: arr<int>, b: arr<int>) -> arr<int>
    made = arr(a.len + b.len, 0)
    i = 0
    k = 0
    for n in 0..made.len
        if k == b.len or i < a.len and a[i] <= b[k]
            made[n] = a[i]
            i += 1
        else
            made[n] = b[k]
            k += 1
    return made`,
    tests: [[[1, 4, 6], [2, 3, 9]], [[], [1, 2]], [[5], []], [[1, 1], [1]]],
    bugs: [
      { from: 'a[i] <= b[k]', to: 'a[i] >= b[k]', why: 'It always took the bigger head.' },
      { from: '            k += 1\n', to: '', why: 'It took the same number again and again.' },
      { from: 'i < a.len and', to: 'i <= a.len and', why: 'It looked at a place behind the end.' },
    ],
    watch: ['i', 'k'],
    view: [{ list: 'a', at: ['i'] }, { list: 'b', at: ['k'] }, { list: 'made', at: ['n'] }],
    hand: [[1, 4, 6], [2, 3]],
  },
  {
    id: 'partition',
    title: 'Quicksort, the clever half',
    job: 'Puts everything smaller than the pivot to its left. After that the pivot is where it belongs for ever.',
    src: `
fn partition(a: arr<int>, low: int, high: int) -> int
    pivot = a[high]
    wall = low
    for i in low..high
        if a[i] < pivot
            swap a[i], a[wall]
            wall += 1
    swap a[wall], a[high]
    return wall

fn quickSort(a: arr<int>, low: int, high: int)
    if low < high
        p = partition(a, low, high)
        quickSort(a, low, p - 1)
        quickSort(a, p + 1, high)`,
    tests: [[[5, 2, 8, 1, 4], 0, 4], [[1, 2, 3], 0, 2], [[2, 1], 0, 1], [[3], 0, 0], [[3, 3, 1], 0, 2]],
    bugs: [
      { from: 'a[i] < pivot', to: 'a[i] > pivot', why: 'The big ones ended up on the left.' },
      { from: '            wall += 1\n', to: '', why: 'The wall never moved, so everything landed on one place.' },
      { from: 'quickSort(a, p + 1, high)', to: 'quickSort(a, p, high)', why: 'With the pivot inside, the same part can come back for ever.' },
      { from: 'swap a[wall], a[high]', to: 'swap a[low], a[high]', why: 'The pivot belongs right at the wall.' },
    ],
    watch: ['wall', 'pivot'],
    view: [{ list: 'a', at: ['i', 'wall'] }],
    hand: [[5, 2, 8, 4], 0, 3],
  },
  {
    id: 'bfs',
    title: 'Fewest stops',
    job: 'Finds the fewest rides from one stop to another. The queue makes sure that near stops come first.',
    src: `
fn fewestStops(roads: arr<arr<int>>, start: int, goal: int) -> int
    dist = arr(roads.len, -1)
    dist[start] = 0
    line: queue<int> = [start]
    while line.len > 0
        at = line.pop()
        if at == goal
            return dist[at]
        for next in roads[at]
            if dist[next] == -1
                dist[next] = dist[at] + 1
                line.push(next)
    return -1`,
    tests: [[[[1, 2], [3], [3], [4], []], 0, 4], [[[1], [0], []], 0, 2], [[[]], 0, 0], [[[1, 2], [2], [0]], 1, 0]],
    bugs: [
      { from: 'dist[next] == -1', to: 'dist[next] != -1', why: 'Only stops that nobody has reached yet are new.' },
      { from: 'dist[at] + 1', to: 'dist[next] + 1', why: 'One ride more than the stop you came from.' },
      { from: '                line.push(next)\n', to: '', why: 'New stops have to join the line, or the search ends at the start.' },
    ],
    watch: ['at'],
    view: [{ list: 'line' }, { list: 'dist' }],
    hand: [[[1, 2], [3], [3], []], 0, 3],
  },
  {
    id: 'islands',
    title: 'Count the islands',
    job: 'Counts groups of 1s that touch. Whenever it finds land, it sinks the whole island so it is not counted again.',
    src: `
fn sink(sea: arr<arr<int>>, r: int, c: int)
    if r < 0 or c < 0 or r >= sea.len or c >= sea[0].len
        return
    if sea[r][c] == 0
        return
    sea[r][c] = 0
    sink(sea, r + 1, c)
    sink(sea, r - 1, c)
    sink(sea, r, c + 1)
    sink(sea, r, c - 1)

fn islands(sea: arr<arr<int>>) -> int
    count = 0
    for r in 0..sea.len
        for c in 0..sea[0].len
            if sea[r][c] == 1
                count += 1
                sink(sea, r, c)
    return count`,
    tests: [[[[1, 1, 0], [0, 0, 0], [0, 1, 1]]], [[[1, 0, 1]]], [[[0]]], [[[1, 1], [1, 1]]], [[[0, 1], [1, 1]]]],
    bugs: [
      { from: '    sea[r][c] = 0\n', to: '', why: 'Without a mark it walks in circles.' },
      { from: 'r >= sea.len', to: 'r > sea.len', why: 'The row with the number sea.len does not exist any more.' },
      { from: 'sink(sea, r, c - 1)', to: 'sink(sea, r, c + 1)', why: 'It never looked to the left.' },
    ],
    watch: ['count'],
  },
  {
    id: 'loop',
    title: 'Is there a circle?',
    job: 'A depends on B depends on A: nobody can start. Finds such a circle. 0 is new, 1 is on the way, 2 is done.',
    src: `
fn circleFrom(needs: arr<arr<int>>, state: arr<int>, at: int) -> bool
    if state[at] == 1
        return true
    if state[at] == 2
        return false
    state[at] = 1
    for next in needs[at]
        if circleFrom(needs, state, next)
            return true
    state[at] = 2
    return false

fn hasCircle(needs: arr<arr<int>>) -> bool
    state = arr(needs.len, 0)
    for i in 0..needs.len
        if circleFrom(needs, state, i)
            return true
    return false`,
    tests: [[[[1], [2], [0]]], [[[1, 2], [2], []]], [[[]]], [[[1], [], [1]]]],
    bugs: [
      { from: '    state[at] = 2\n', to: '', why: 'Two roads to the same place are no circle. Finished places need a mark of their own.' },
      { from: 'state[at] = 1', to: 'state[at] = 2', why: 'Everything looked finished, so no circle was ever found.' },
    ],
    view: [{ list: 'state' }],
    hand: [[[1, 2], [2], []]],
  },
  {
    id: 'topo',
    title: 'What has to come first?',
    job: 'Puts jobs into an order in which every job comes after the ones it needs. This is how build tools and migrations do it.',
    src: `
fn order(unlocks: arr<arr<int>>) -> arr<int>
    waiting = arr(unlocks.len, 0)
    for row in unlocks
        for job in row
            waiting[job] += 1
    ready: queue<int> = queue()
    for i in 0..unlocks.len
        if waiting[i] == 0
            ready.push(i)
    done = arr(unlocks.len, -1)
    n = 0
    while ready.len > 0
        job = ready.pop()
        done[n] = job
        n += 1
        for next in unlocks[job]
            waiting[next] -= 1
            if waiting[next] == 0
                ready.push(next)
    return done`,
    tests: [[[[1, 2], [3], [3], []]], [[[], [0]]], [[[1], [0]]], [[[]]]],
    bugs: [
      { from: 'waiting[next] -= 1', to: 'waiting[next] += 1', why: 'A finished job means one thing less to wait for.' },
      { from: '        if waiting[i] == 0\n            ready', to: '        if waiting[i] == 1\n            ready', why: 'Only jobs that wait for nothing can start.' },
    ],
    watch: ['job'],
    view: [{ list: 'waiting' }, { list: 'ready' }, { list: 'done' }],
    hand: [[[1, 2], [3], [3], []]],
  },
  {
    id: 'dijkstra',
    title: 'The cheapest route',
    job: 'cost[a][b] is the price of the road from a to b, 0 means no road. Finds the cheapest price from stop 0 to every stop.',
    src: `
fn cheapest(cost: arr<arr<int>>) -> arr<int>
    n = cost.len
    best = arr(n, INF)
    done = arr(n, false)
    best[0] = 0
    for round in 0..n
        at = -1
        for i in 0..n
            if not done[i] and (at == -1 or best[i] < best[at])
                at = i
        done[at] = true
        for to in 0..n
            if cost[at][to] > 0
                best[to] = min(best[to], best[at] + cost[at][to])
    return best`,
    tests: [
      [[[0, 4, 1, 0], [0, 0, 0, 1], [0, 2, 0, 5], [0, 0, 0, 0]]],
      [[[0, 3], [0, 0]]],
      [[[0, 9, 1], [0, 0, 0], [0, 1, 0]]],
    ],
    bugs: [
      { from: 'min(best[to], best[at] + cost[at][to])', to: 'max(best[to], best[at] + cost[at][to])', why: 'It kept the most expensive way.' },
      { from: 'best[i] < best[at]', to: 'best[i] > best[at]', why: 'The nearest open stop is the only one whose price is final.' },
      { from: 'best[at] + cost[at][to]', to: 'cost[at][to]', why: 'The way to the last stop costs something too.' },
    ],
    watch: ['at'],
    view: [{ list: 'best' }, { list: 'done' }],
    hand: [[[0, 4, 1], [0, 0, 0], [0, 2, 0]]],
  },
  {
    id: 'union',
    title: 'Who belongs together?',
    job: 'Everyone points to a boss. Joining two groups means that one boss points to the other. Counts the groups that are left.',
    src: `
fn boss(up: arr<int>, x: int) -> int
    while up[x] != x
        x = up[x]
    return x

fn groups(n: int, a: arr<int>, b: arr<int>) -> int
    up = arr(n, 0)
    for i in 0..n
        up[i] = i
    count = n
    for i in 0..a.len
        x = boss(up, a[i])
        y = boss(up, b[i])
        if x != y
            up[x] = y
            count -= 1
    return count`,
    tests: [[5, [0, 1, 3], [1, 2, 4]], [3, [], []], [4, [0, 1, 0], [1, 0, 1]], [2, [0], [1]], [4, [0, 0, 1], [1, 2, 2]]],
    bugs: [
      { from: 'up[x] = y\n', to: 'up[a[i]] = b[i]\n', why: 'The bosses have to be joined, or the old group is torn apart.' },
      { from: 'if x != y', to: 'if x == y', why: 'Only two different groups can become one.' },
      { from: 'up[i] = i', to: 'up[i] = 0', why: 'At the start everyone is their own boss.' },
    ],
    watch: ['count'],
    view: [{ list: 'up' }],
    hand: [4, [0, 2], [1, 3]],
  },
  {
    id: 'meetings',
    title: 'As many bookings as possible',
    job: 'The bookings are sorted by their end. Always take the next one that starts after the last one ended.',
    src: `
fn mostBookings(start: arr<int>, end: arr<int>) -> int
    count = 0
    free = 0
    for i in 0..start.len
        if start[i] >= free
            count += 1
            free = end[i]
    return count`,
    tests: [[[1, 3, 0, 5], [2, 4, 6, 7]], [[1], [2]], [[], []], [[1, 2, 3], [2, 3, 4]], [[0, 1], [3, 4]]],
    bugs: [
      { from: 'start[i] >= free', to: 'start[i] > free', why: 'A booking may start in the minute in which the last one ends.' },
      { from: 'free = end[i]', to: 'free = start[i]', why: 'The room is free again at the end, not at the start.' },
    ],
    watch: ['count', 'free'],
    view: [{ list: 'start', at: ['i'] }, { list: 'end', at: ['i'] }],
    hand: [[1, 3, 0, 5], [2, 4, 6, 7]],
  },
  {
    id: 'canSum',
    title: 'Take it or leave it',
    job: 'Can some of the numbers add up to exactly the goal? Tries both ways for each number and goes back when it fails.',
    src: `
fn canPay(coins: arr<int>, i: int, goal: int) -> bool
    if goal == 0
        return true
    if i == coins.len or goal < 0
        return false
    if canPay(coins, i + 1, goal - coins[i])
        return true
    return canPay(coins, i + 1, goal)`,
    tests: [[[5, 3, 9], 0, 8], [[5, 3, 9], 0, 7], [[], 0, 0], [[4], 0, 4], [[2, 2, 3], 0, 4], [[2, 3], 0, 4]],
    bugs: [
      { from: 'canPay(coins, i + 1, goal - coins[i])', to: 'canPay(coins, i, goal - coins[i])', why: 'The same coin was spent twice.' },
      { from: 'or goal < 0', to: 'and goal < 0', why: 'Either one is a dead end.' },
    ],
    hand: [[5, 3], 0, 3],
  },
  {
    id: 'queens',
    title: 'Queens that leave each other alone',
    job: 'In how many ways can n queens stand on an n by n board without attacking each other?',
    src: `
fn safe(cols: arr<int>, row: int, col: int) -> bool
    for r in 0..row
        if cols[r] == col or abs(cols[r] - col) == row - r
            return false
    return true

fn place(cols: arr<int>, row: int) -> int
    if row == cols.len
        return 1
    ways = 0
    for col in 0..cols.len
        if safe(cols, row, col)
            cols[row] = col
            ways += place(cols, row + 1)
    return ways

fn queens(n: int) -> int
    board = arr(n, 0)
    return place(board, 0)`,
    tests: [[4], [1], [2], [5]],
    bugs: [
      { from: 'cols[r] == col or', to: 'cols[r] == col and', why: 'The same column or a diagonal: either one is an attack.' },
      { from: 'ways += place', to: 'ways = place', why: 'It forgot the ways it had already found.' },
      { from: 'place(cols, row + 1)', to: 'place(cols, row)', why: 'It put queens into the same row for ever.' },
    ],
  },
  {
    id: 'climb',
    title: 'Ways up the stairs',
    job: 'You take 1 or 2 steps at a time. In how many ways can you climb n stairs?',
    src: `
fn climb(n: int) -> int
    ways = arr(n + 1, 1)
    for i in 2..=n
        ways[i] = ways[i - 1] + ways[i - 2]
    return ways[n]`,
    tests: [[1], [2], [3], [5], [10]],
    bugs: [
      { from: 'ways[i - 1] + ways[i - 2]', to: 'ways[i - 1] + ways[i - 1]', why: 'The last move was 1 step or 2 steps. So it counts from both of these stairs.' },
      { from: 'for i in 2..=n', to: 'for i in 2..n', why: 'The last stair was never worked out.' },
    ],
    view: [{ list: 'ways', at: ['i'] }],
    hand: [5],
  },
  {
    id: 'coins',
    title: 'Fewest coins',
    job: 'The fewest coins that make up an amount, or -1. Works out every smaller amount first and builds on it.',
    src: `
fn fewestCoins(coins: arr<int>, amount: int) -> int
    best = arr(amount + 1, INF)
    best[0] = 0
    for a in 1..=amount
        for c in coins
            if c <= a
                best[a] = min(best[a], best[a - c] + 1)
    if best[amount] >= INF
        return -1
    return best[amount]`,
    tests: [[[1, 5, 10], 13], [[1, 3, 4], 6], [[5], 3], [[2], 0], [[2, 5], 11]],
    bugs: [
      { from: 'best[a - c] + 1', to: 'best[a - c]', why: 'The coin that you just used counts too.' },
      { from: 'c <= a', to: 'c < a', why: 'A coin that fits exactly is the best case.' },
      { from: 'best[0] = 0', to: 'best[0] = 1', why: 'Nothing costs no coins.' },
    ],
    view: [{ list: 'best', at: ['a'] }],
    hand: [[1, 3, 4], 6],
  },
  {
    id: 'paths',
    title: 'Ways through the grid',
    job: 'You only walk right or down. How many ways lead from one corner to the other?',
    src: `
fn paths(rows: int, cols: int) -> int
    ways = grid(rows, cols, 0)
    for r in 0..rows
        for c in 0..cols
            if r == 0 or c == 0
                ways[r][c] = 1
            else
                ways[r][c] = ways[r - 1][c] + ways[r][c - 1]
    return ways[rows - 1][cols - 1]`,
    tests: [[2, 2], [3, 3], [1, 5], [3, 7]],
    bugs: [
      { from: 'r == 0 or c == 0', to: 'r == 0 and c == 0', why: 'Along both edges there is exactly one way.' },
      { from: 'ways[r][c - 1]', to: 'ways[r - 1][c - 1]', why: 'You cannot come from the diagonal.' },
    ],
    hand: [3, 3],
  },
  {
    id: 'common',
    title: 'What two texts share',
    job: 'The length of the longest row of letters that both words have in the same order. Tools that compare versions of a file use this.',
    src: `
fn shared(a: str, b: str) -> int
    best = grid(a.len + 1, b.len + 1, 0)
    for i in 1..=a.len
        for k in 1..=b.len
            if a[i - 1] == b[k - 1]
                best[i][k] = best[i - 1][k - 1] + 1
            else
                best[i][k] = max(best[i - 1][k], best[i][k - 1])
    return best[a.len][b.len]`,
    tests: [['abcde', 'ace'], ['abc', 'xyz'], ['', 'a'], ['suki', 'ski'], ['aa', 'a']],
    bugs: [
      { from: 'best[i - 1][k - 1] + 1', to: 'best[i - 1][k] + 1', why: 'A pair uses up one letter of both words.' },
      { from: 'max(best[i - 1][k], best[i][k - 1])', to: 'min(best[i - 1][k], best[i][k - 1])', why: 'Skip the letter that hurts less.' },
    ],
    hand: ['ski', 'suki'],
  },
  {
    id: 'search',
    title: 'Find a word in a text',
    job: 'Gives the first place where the word begins, or -1.',
    src: `
fn indexOf(text: str, word: str) -> int
    for i in 0..=text.len - word.len
        k = 0
        while k < word.len and text[i + k] == word[k]
            k += 1
        if k == word.len
            return i
    return -1`,
    tests: [['tindahan', 'dah'], ['aaab', 'ab'], ['suki', 'x'], ['ab', 'abc'], ['abc', 'c']],
    bugs: [
      { from: '0..=text.len - word.len', to: '0..text.len - word.len', why: 'The word may sit right at the end.' },
      { from: 'text[i + k] == word[k]', to: 'text[i] == word[k]', why: 'It compared the same letter every time.' },
      { from: 'k == word.len', to: 'k == word.len - 1', why: 'All letters have to match, not all but one.' },
    ],
    watch: ['k'],
    view: [{ list: 'text', at: ['i'] }, { list: 'word', at: ['k'] }],
    hand: ['aab', 'ab'],
  },
];
