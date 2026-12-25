import type { Fun } from './types.ts';

export const STRUCTURES: Fun[] = [
  {
    id: 'insertAt',
    title: 'Make room in an array',
    job: 'The array has one free place at the end. Put v at place i and move the others one to the right.',
    src: `
fn insertAt(a: arr<int>, i: int, v: int)
    for k in a.len - 1 downto i + 1
        a[k] = a[k - 1]
    a[i] = v`,
    tests: [[[1, 2, 3, 0], 1, 9], [[1, 2, 3, 0], 0, 9], [[1, 2, 3, 0], 3, 9], [[0], 0, 5]],
    bugs: [
      { from: 'a[k] = a[k - 1]', to: 'a[k - 1] = a[k]', why: 'It copied the free place over the numbers. Move to the right, from the back.' },
      { from: 'downto i + 1', to: 'downto i', why: 'At place 0 it reached for a neighbour at -1.' },
    ],
    view: [{ list: 'a', at: ['k', 'i'] }],
    hand: [[4, 6, 8, 0], 1, 5],
  },
  {
    id: 'reverse',
    title: 'Turn a list around',
    job: 'Reverses the array in place, with two pointers that walk towards each other.',
    src: `
fn reverse(a: arr<int>)
    left = 0
    right = a.len - 1
    while left < right
        swap a[left], a[right]
        left += 1
        right -= 1`,
    tests: [[[1, 2, 3, 4]], [[1, 2, 3]], [[7]], [[]]],
    bugs: [
      { from: 'right = a.len - 1', to: 'right = a.len', why: 'The last place is the length minus one.' },
      { from: '        right -= 1\n', to: '', why: 'Both pointers have to walk, or the right end is swapped again and again.' },
      { from: 'left += 1', to: 'left -= 1', why: 'The left pointer walked out of the list.' },
    ],
    watch: ['left', 'right'],
    view: [{ list: 'a', at: ['left', 'right'] }],
    hand: [[1, 2, 3, 4, 5]],
  },
  {
    id: 'pair',
    title: 'Two prices that fit the voucher',
    job: 'The prices are sorted. Are there two that add up to exactly the voucher?',
    src: `
fn hasPair(prices: arr<int>, voucher: int) -> bool
    left = 0
    right = prices.len - 1
    while left < right
        sum = prices[left] + prices[right]
        if sum == voucher
            return true
        if sum < voucher
            left += 1
        else
            right -= 1
    return false`,
    tests: [[[1, 3, 5, 8, 12], 13], [[1, 3, 5, 8, 12], 14], [[2, 4], 6], [[5], 10], [[1, 2, 9, 10], 11], [[1, 2, 3, 9], 5]],
    bugs: [
      { from: 'sum < voucher', to: 'sum > voucher', why: 'Too small means you need more, so the left pointer has to go up.' },
      { from: 'while left < right', to: 'while left <= right', why: 'One price was used twice.' },
    ],
    watch: ['sum'],
    view: [{ list: 'prices', at: ['left', 'right'] }],
    hand: [[1, 3, 5, 8, 12], 13],
  },
  {
    id: 'palindrome',
    title: 'Same from both ends',
    job: 'Says whether a word reads the same forwards and backwards.',
    src: `
fn isPalindrome(word: str) -> bool
    left = 0
    right = word.len - 1
    while left < right
        if word[left] != word[right]
            return false
        left += 1
        right -= 1
    return true`,
    tests: [['kayak'], ['noon'], ['suki'], ['a'], ['ab']],
    bugs: [
      { from: 'word[left] != word[right]', to: 'word[left] == word[right]', why: 'Equal ends are good news. Only a difference ends the search.' },
      { from: 'return true', to: 'return false', why: 'If no difference was found, the answer is yes.' },
    ],
    view: [{ list: 'word', at: ['left', 'right'] }],
    hand: ['noon'],
  },
  {
    id: 'window',
    title: 'The best k days in a row',
    job: 'Finds the highest total of k days in a row, without adding everything up again.',
    src: `
fn bestDays(sales: arr<int>, k: int) -> int
    sum = 0
    for i in 0..k
        sum += sales[i]
    best = sum
    for i in k..sales.len
        sum += sales[i] - sales[i - k]
        best = max(best, sum)
    return best`,
    tests: [[[2, 1, 5, 1, 3, 2], 3], [[4, 4], 2], [[1, 9, 1], 1], [[5, 1, 1, 1, 9], 2]],
    bugs: [
      { from: 'sales[i - k]', to: 'sales[i]', why: 'The day that leaves the window has to be taken away.' },
      { from: 'max(best, sum)', to: 'min(best, sum)', why: 'It looked for the worst days.' },
      { from: 'best = sum', to: 'best = 0', why: 'If the first window is the best one, it was forgotten.' },
    ],
    watch: ['sum', 'best'],
    view: [{ list: 'sales', at: ['i'] }],
    hand: [[2, 1, 5, 1, 3], 2],
  },
  {
    id: 'unique',
    title: 'Longest stretch without a repeat',
    job: 'The length of the longest part of a word in which no letter comes twice.',
    src: `
fn longestUnique(word: str) -> int
    seen: set<char> = set()
    left = 0
    best = 0
    for right in 0..word.len
        while word[right] in seen
            seen.remove(word[left])
            left += 1
        seen.add(word[right])
        best = max(best, right - left + 1)
    return best`,
    tests: [['abcabcbb'], ['bbbb'], ['pwwkew'], [''], ['suki']],
    bugs: [
      { from: 'while word[right] in seen', to: 'if word[right] in seen', why: 'Taking out one letter may not be enough. Go on until the double one is gone.' },
      { from: 'right - left + 1', to: 'right - left', why: 'From place 2 to place 4 there are three letters, not two.' },
    ],
    watch: ['left', 'best'],
    view: [{ list: 'word', at: ['left', 'right'] }],
    hand: ['abba'],
  },
  {
    id: 'listLen',
    title: 'Count the chain',
    job: 'Counts the nodes of a linked list.',
    src: `
fn count(head: node) -> int
    n = 0
    at = head
    while at != nil
        n += 1
        at = at.next
    return n`,
    tests: [[[4, 8, 15]], [[]], [[7]]],
    bugs: [
      { from: 'at = at.next', to: 'at = head.next', why: 'It went back to the second node every time.' },
      { from: 'while at != nil', to: 'while at.next != nil', why: 'The last node has no next, so it was never counted. An empty list even crashed.' },
    ],
    watch: ['n'],
    hand: [[4, 8, 15]],
  },
  {
    id: 'reverseList',
    title: 'Turn the arrows around',
    job: 'Reverses a linked list by pointing every arrow backwards.',
    src: `
fn reverseList(head: node) -> node
    prev: node = nil
    at = head
    while at != nil
        after = at.next
        at.next = prev
        prev = at
        at = after
    return prev`,
    tests: [[[1, 2, 3]], [[]], [[5]], [[9, 8, 7, 6]]],
    bugs: [
      { from: 'return prev', to: 'return head', why: 'The old head is the new tail. The new head is the last node that you visited.' },
      { from: 'at = after', to: 'at = at.next', why: 'That arrow was already turned around, so the walk went backwards.' },
      { from: '        prev = at\n', to: '', why: 'Without prev, every node pointed at nothing and the list fell apart.' },
    ],
    hand: [[1, 2, 3]],
  },
  {
    id: 'middle',
    title: 'Find the middle in one walk',
    job: 'One pointer walks one step, the other two. When the fast one is done, the slow one is in the middle.',
    src: `
fn middle(head: node) -> int
    slow = head
    fast = head
    while fast.next != nil and fast.next.next != nil
        slow = slow.next
        fast = fast.next.next
    return slow.val`,
    tests: [[[1, 2, 3]], [[1, 2, 3, 4]], [[9]], [[1, 2, 3, 4, 5]]],
    bugs: [
      { from: 'slow = slow.next', to: 'slow = fast.next', why: 'The slow pointer has to walk its own steps.' },
      { from: 'fast.next != nil and', to: 'fast.next != nil or', why: 'Both steps have to exist. With "or" it stepped off the end.' },
    ],
    hand: [[1, 2, 3, 4, 5]],
  },
  {
    id: 'mergeLists',
    title: 'Join two sorted chains',
    job: 'Joins two sorted linked lists into one sorted list.',
    src: `
fn mergeLists(a: node, b: node) -> node
    if a == nil
        return b
    if b == nil
        return a
    if a.val <= b.val
        a.next = mergeLists(a.next, b)
        return a
    b.next = mergeLists(a, b.next)
    return b`,
    tests: [[[1, 4], [2, 3]], [[], [1]], [[5], []], [[1, 1], [1]]],
    bugs: [
      { from: 'a.val <= b.val', to: 'a.val >= b.val', why: 'The smaller head has to come first.' },
      { from: 'mergeLists(a, b.next)', to: 'mergeLists(a.next, b.next)', why: 'Only the node that was used may be skipped. Here one of a got lost.' },
    ],
    hand: [[1, 4], [2, 3]],
  },
  {
    id: 'balanced',
    title: 'Do the brackets match?',
    job: 'Every opening bracket has to be closed by the same kind, in the right order.',
    src: `
fn isBalanced(code: str) -> bool
    open: stack<char> = stack()
    for c in code
        if c == '(' or c == '['
            open.push(c)
        else
            if open.len == 0
                return false
            last = open.pop()
            if c == ')' and last != '('
                return false
            if c == ']' and last != '['
                return false
    return open.len == 0`,
    tests: [['([])'], ['([)]'], ['(('], [')'], [''], ['[]()']],
    bugs: [
      { from: 'return open.len == 0', to: 'return true', why: 'Brackets that were never closed are still on the stack.' },
      { from: "c == ')' and last != '('", to: "c == ')' and last == '('", why: 'It refused exactly the pairs that fit.' },
      { from: '            if open.len == 0\n                return false\n', to: '\u0000', why: '' },
    ].filter((b) => b.why),
    view: [{ list: 'open' }],
    hand: ['([])'],
  },
  {
    id: 'warmer',
    title: 'Days until it is warmer',
    job: 'For every day: how many days until a warmer one? 0 if it never comes. A stack holds the days that still wait.',
    src: `
fn daysToWait(temps: arr<int>) -> arr<int>
    wait = arr(temps.len, 0)
    open: stack<int> = stack()
    for i in 0..temps.len
        while open.len > 0 and temps[open.top()] < temps[i]
            day = open.pop()
            wait[day] = i - day
        open.push(i)
    return wait`,
    tests: [[[30, 31, 29, 33]], [[33, 32, 31]], [[20]], [[25, 25, 26]]],
    bugs: [
      { from: 'temps[open.top()] < temps[i]', to: 'temps[open.top()] <= temps[i]', why: 'The same temperature is not warmer.' },
      { from: 'i - day', to: 'day - i', why: 'The later day minus the earlier one.' },
      { from: 'open.push(i)', to: 'open.push(temps[i])', why: 'The stack needs the day, not its temperature.' },
    ],
    watch: ['day'],
    view: [{ list: 'temps', at: ['i'] }, { list: 'open' }, { list: 'wait' }],
    hand: [[30, 29, 33]],
  },
  {
    id: 'lastOne',
    title: 'Hot potato',
    job: 'n players stand in a circle. Every k-th leaves. Who is left? A queue plays the circle.',
    src: `
fn lastPlayer(n: int, k: int) -> int
    line: queue<int> = queue()
    for i in 1..=n
        line.push(i)
    while line.len > 1
        for step in 1..k
            player = line.pop()
            line.push(player)
        line.pop()
    return line.pop()`,
    tests: [[5, 2], [1, 3], [6, 3], [7, 1]],
    bugs: [
      { from: 'for i in 1..=n', to: 'for i in 1..n', why: 'The last player never joined the circle.' },
      { from: 'for step in 1..k', to: 'for step in 0..k', why: 'One player too many was sent to the back.' },
    ],
    view: [{ list: 'line' }],
    hand: [4, 2],
  },
  {
    id: 'hash',
    title: 'From a word to a drawer',
    job: 'Mixes all letters into one number and picks a drawer with it.',
    src: `
fn drawer(key: str, drawers: int) -> int
    h = 0
    for c in key
        h = (h * 31 + code(c)) % 1000003
    return h % drawers`,
    tests: [['suki', 8], ['ikus', 8], ['a', 4], ['', 5], ['order:17', 16]],
    bugs: [
      { from: 'h * 31 + code(c)', to: 'h + code(c)', why: 'Plain adding puts "suki" and "ikus" into the same drawer. The 31 makes the order count.' },
      { from: 'h % drawers', to: 'h / drawers', why: 'The rest after dividing always lands on an existing drawer.' },
    ],
    watch: ['h'],
    hand: ['ab', 8],
  },
  {
    id: 'twoSum',
    title: 'Find the partner',
    job: 'Finds the places of two numbers that add up to the goal, in one pass. The map remembers what was seen.',
    src: `
fn twoSum(nums: arr<int>, goal: int) -> arr<int>
    seen: map<int, int> = {}
    for i in 0..nums.len
        need = goal - nums[i]
        if need in seen
            return [seen[need], i]
        seen[nums[i]] = i
    return []`,
    tests: [[[2, 7, 11, 15], 9], [[3, 2, 4], 6], [[3, 3], 6], [[1, 2], 9]],
    bugs: [
      { from: 'need = goal - nums[i]', to: 'need = nums[i] - goal', why: 'The partner is what is missing to the goal.' },
      { from: 'seen[nums[i]] = i', to: 'seen[i] = nums[i]', why: 'You will search by number, so the number has to be the key.' },
      { from: '        seen[nums[i]] = i\n', to: '', why: 'Nothing was ever remembered.' },
    ],
    watch: ['need'],
    view: [{ list: 'nums', at: ['i'] }],
    hand: [[2, 9, 7], 9],
  },
  {
    id: 'firstUnique',
    title: 'The first letter that is alone',
    job: 'Gives the place of the first letter that appears only once, or -1.',
    src: `
fn firstUnique(word: str) -> int
    count: map<char, int> = {}
    for c in word
        count[c] = count.get(c, 0) + 1
    for i in 0..word.len
        if count[word[i]] == 1
            return i
    return -1`,
    tests: [['suess'], ['aabb'], ['level'], ['z'], ['']],
    bugs: [
      { from: 'count.get(c, 0) + 1', to: 'count.get(c, 0)', why: 'It never counted up.' },
      { from: 'count[word[i]] == 1', to: 'count[word[i]] > 1', why: 'It looked for letters that come back.' },
    ],
    view: [{ list: 'word', at: ['i'] }],
    hand: ['noon'],
  },
  {
    id: 'anagram',
    title: 'Same letters, other order',
    job: 'Says whether two words are made of exactly the same letters.',
    src: `
fn sameLetters(a: str, b: str) -> bool
    if a.len != b.len
        return false
    count: map<char, int> = {}
    for c in a
        count[c] = count.get(c, 0) + 1
    for c in b
        left = count.get(c, 0)
        if left == 0
            return false
        count[c] = left - 1
    return true`,
    tests: [['listen', 'silent'], ['aab', 'abb'], ['ab', 'abc'], ['', '']],
    bugs: [
      { from: 'count[c] = left - 1', to: 'count[c] = left', why: 'Every letter may be used only as often as it is there.' },
      { from: 'left == 0', to: 'left == 1', why: 'It gave up one letter too early.' },
    ],
    watch: ['left'],
    hand: ['aab', 'aba'],
  },
  {
    id: 'duplicate',
    title: 'Is anything there twice?',
    job: 'Finds out in one pass whether a number is repeated.',
    src: `
fn hasDouble(nums: arr<int>) -> bool
    seen: set<int> = set()
    for x in nums
        if x in seen
            return true
        seen.add(x)
    return false`,
    tests: [[[1, 2, 3, 1]], [[1, 2, 3]], [[]], [[5, 5]]],
    bugs: [
      { from: 'if x in seen', to: 'if x not in seen', why: 'The first new number already counted as a double.' },
      { from: '        seen.add(x)\n', to: '', why: 'A set that nothing goes into has never seen anything.' },
    ],
    hand: [[4, 7, 4]],
  },
  {
    id: 'duplicateSlow',
    title: 'Is anything there twice? The slow way',
    job: 'Compares every number with every other one.',
    src: `
fn hasDouble(nums: arr<int>) -> bool
    for i in 0..nums.len
        for k in i + 1..nums.len
            if nums[i] == nums[k]
                return true
    return false`,
    tests: [[[1, 2, 3, 1]], [[1, 2, 3]], [[]], [[5, 5]]],
    bugs: [
      { from: 'k in i + 1..', to: 'k in i..', why: 'Every number is equal to itself. Start with the next one.' },
      { from: 'nums[i] == nums[k]', to: 'nums[i] != nums[k]', why: 'Two different numbers are no double.' },
    ],
    view: [{ list: 'nums', at: ['i', 'k'] }],
  },
  {
    id: 'height',
    title: 'How tall is the tree?',
    job: 'Counts the levels of a tree.',
    src: `
fn height(root: tree) -> int
    if root == nil
        return 0
    left = height(root.left)
    right = height(root.right)
    return max(left, right) + 1`,
    tests: [[[5, 3, 8, 1]], [[]], [[1]], [[1, null, 2, null, 3]]],
    bugs: [
      { from: 'max(left, right)', to: 'min(left, right)', why: 'A tree is as tall as its longest branch.' },
      { from: 'height(root.right)', to: 'height(root.left)', why: 'The right side was never visited.' },
      { from: 'return 0', to: 'return 1', why: 'An empty place has no level.' },
    ],
    watch: ['left', 'right'],
    hand: [[5, 3, 8]],
  },
  {
    id: 'treeHas',
    title: 'Search the tree',
    job: 'Smaller numbers are on the left, larger ones on the right. Is v in the tree?',
    src: `
fn has(root: tree, v: int) -> bool
    at = root
    while at != nil
        if v == at.val
            return true
        if v < at.val
            at = at.left
        else
            at = at.right
    return false`,
    tests: [[[8, 3, 10, 1, 6], 6], [[8, 3, 10, 1, 6], 7], [[], 1], [[8, 3, 10], 10]],
    bugs: [
      { from: 'v < at.val', to: 'v > at.val', why: 'It turned the wrong way at every node.' },
      { from: 'at = at.right', to: 'at = at.left', why: 'Both roads led to the left.' },
    ],
    hand: [[8, 3, 10, 1, 6], 6],
  },
  {
    id: 'treeInsert',
    title: 'Hang a new number into the tree',
    job: 'Walks down to the free place and puts the number there. Doubles are ignored.',
    src: `
fn insert(root: tree, v: int) -> tree
    if root == nil
        return Tree(v)
    if v < root.val
        root.left = insert(root.left, v)
    if v > root.val
        root.right = insert(root.right, v)
    return root`,
    tests: [[[8, 3, 10], 6], [[], 5], [[8], 9], [[8, 3], 3]],
    bugs: [
      { from: 'v > root.val', to: 'v < root.val', why: 'Larger numbers never found a place.' },
      { from: 'root.left = insert(root.left, v)', to: 'root.left = insert(root.right, v)', why: 'It walked right and hung the result on the left.' },
    ],
    hand: [[8, 3, 10], 6],
  },
  {
    id: 'searchTree',
    title: 'Is this really a search tree?',
    job: 'Every number has to fit between the limits that its parents set.',
    src: `
fn fits(root: tree, low: int, high: int) -> bool
    if root == nil
        return true
    if root.val <= low or root.val >= high
        return false
    return fits(root.left, low, root.val) and fits(root.right, root.val, high)`,
    tests: [[[8, 3, 10], 0, 99], [[8, 3, 10, 1, 9], 0, 99], [[5, 7], 0, 99], [[], 0, 99]],
    bugs: [
      { from: 'fits(root.left, low, root.val)', to: 'fits(root.left, low, high)', why: 'A 9 below the 3 looked fine, although it is left of the 8. The limit has to travel down.' },
      { from: 'low or root.val', to: 'low and root.val', why: 'One broken limit is enough.' },
    ],
    hand: [[8, 3, 10], 0, 99],
  },
  {
    id: 'siftUp',
    title: 'Let the small one rise',
    job: 'A min-heap got a new number at the end. Swap it up while it is smaller than its parent.',
    src: `
fn siftUp(heap: arr<int>)
    i = heap.len - 1
    while i > 0
        parent = (i - 1) / 2
        if heap[parent] <= heap[i]
            break
        swap heap[parent], heap[i]
        i = parent`,
    tests: [[[2, 5, 4, 9, 1]], [[1, 2, 3]], [[7]], [[5, 8, 6, 9, 10, 3]]],
    bugs: [
      { from: '(i - 1) / 2', to: 'i / 2', why: 'With places from 0, the parent of 1 and of 2 is 0.' },
      { from: 'heap[parent] <= heap[i]', to: 'heap[parent] >= heap[i]', why: 'It stopped when it should climb.' },
      { from: '        i = parent\n', to: '', why: 'It never moved up, so it swapped the same two for ever.' },
    ],
    watch: ['parent'],
    view: [{ list: 'heap', at: ['i', 'parent'] }],
    hand: [[2, 5, 4, 9, 1]],
  },
  {
    id: 'siftDown',
    title: 'Let the big one sink',
    job: 'The top of a min-heap was replaced. Swap it with its smaller child until it fits.',
    src: `
fn siftDown(heap: arr<int>)
    i = 0
    while 2 * i + 1 < heap.len
        child = 2 * i + 1
        if child + 1 < heap.len and heap[child + 1] < heap[child]
            child += 1
        if heap[i] <= heap[child]
            break
        swap heap[i], heap[child]
        i = child`,
    tests: [[[9, 2, 4, 5, 3]], [[1, 2, 3]], [[7]], [[8, 6, 5, 7]]],
    bugs: [
      { from: 'heap[child + 1] < heap[child]', to: 'heap[child + 1] > heap[child]', why: 'The smaller child has to come up, or it sits below a bigger parent.' },
      { from: 'child = 2 * i + 1', to: 'child = 2 * i', why: 'The children of place i are 2i + 1 and 2i + 2.' },
      { from: 'heap[i] <= heap[child]', to: 'heap[i] >= heap[child]', why: 'It stopped at the wrong moment.' },
    ],
    watch: ['child'],
    view: [{ list: 'heap', at: ['i', 'child'] }],
    hand: [[9, 2, 4, 5, 3]],
  },
];
