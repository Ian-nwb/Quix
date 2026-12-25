import type { Fun } from './types.ts';

export const BASICS: Fun[] = [
  {
    id: 'total',
    title: 'Price with delivery',
    job: 'Gives the price of all pieces plus the delivery fee.',
    src: `
fn total(price: int, pieces: int, fee: int) -> int
    goods = price * pieces
    sum = goods + fee
    return sum`,
    tests: [[20, 3, 50], [100, 1, 0], [15, 0, 40], [7, 10, 35]],
    bugs: [
      { from: 'price * pieces', to: 'price + pieces', why: 'Three pieces of 20 cost 60. Adding gave 23.' },
      { from: 'goods + fee', to: 'goods - fee', why: 'The customer pays the fee on top. It is not a discount.' },
      { from: 'return sum', to: 'return goods', why: 'The function had the right answer and gave back the wrong name.' },
    ],
    watch: ['goods', 'sum'],
    hand: [20, 3, 50],
  },
  {
    id: 'delivery',
    title: 'Delivery fee',
    job: 'Orders of 500 pesos or more ship free. From 200 on it costs 40. Everything below that costs 80.',
    src: `
fn delivery(order: int) -> int
    if order >= 500
        return 0
    if order >= 200
        return 40
    return 80`,
    tests: [[500], [499], [200], [199], [900], [0]],
    bugs: [
      { from: 'order >= 500', to: 'order > 500', why: 'Exactly 500 has to ship free. Bugs love the edge, so test the edge.' },
      { from: 'order >= 200', to: 'order > 200', why: 'An order of exactly 200 paid too much.' },
      { from: 'return 40', to: 'return 80', why: 'Both cheaper orders paid the same.' },
    ],
    hand: [350],
  },
  {
    id: 'discount',
    title: 'Who gets the discount',
    job: 'Says yes for members who spend at least 300, and for everyone on payday.',
    src: `
fn getsDiscount(member: bool, spent: int, payday: bool) -> bool
    return member and spent >= 300 or payday`,
    tests: [[true, 300, false], [true, 299, false], [false, 900, false], [false, 0, true], [true, 500, true]],
    bugs: [
      { from: 'member and spent', to: 'member or spent', why: 'With "or", every member got it, even for one peso.' },
      { from: '300 or payday', to: '300 and payday', why: 'With "and", nobody got it except on payday.' },
    ],
  },
  {
    id: 'sum',
    title: 'Add up the basket',
    job: 'Adds up all prices in a list.',
    src: `
fn addUp(prices: arr<int>) -> int
    sum = 0
    for i in 0..prices.len
        sum += prices[i]
    return sum`,
    tests: [[[12, 30, 8]], [[5]], [[]], [[1, 2, 3, 4, 5]]],
    bugs: [
      { from: 'sum += prices[i]', to: 'sum = prices[i]', why: 'Without adding, only the last price was left.' },
      { from: 'for i in 0..prices.len', to: 'for i in 1..prices.len', why: 'Places are counted from 0. Starting at 1 skips the first price.' },
      { from: '0..prices.len', to: '0..=prices.len', why: 'A list of 3 has the places 0, 1 and 2. There is no place 3.' },
    ],
    watch: ['sum'],
    view: [{ list: 'prices', at: ['i'] }],
    hand: [[12, 30, 8]],
  },
  {
    id: 'cheapest',
    title: 'The cheapest one',
    job: 'Finds the lowest price in a list that has at least one price.',
    src: `
fn cheapest(prices: arr<int>) -> int
    best = prices[0]
    for i in 1..prices.len
        if prices[i] < best
            best = prices[i]
    return best`,
    tests: [[[30, 12, 45]], [[9]], [[4, 4, 4]], [[50, 40, 7, 60]]],
    bugs: [
      { from: 'prices[i] < best', to: 'prices[i] > best', why: 'The sign was turned around, so it found the most expensive.' },
      { from: 'best = prices[0]', to: 'best = 0', why: 'No price is below 0, so 0 always won. Start with something from the list.' },
    ],
    watch: ['best'],
    view: [{ list: 'prices', at: ['i'] }],
    hand: [[30, 12, 45, 9]],
  },
  {
    id: 'savings',
    title: 'Weeks until it is paid',
    job: 'You save the same amount every week. After how many weeks do you have enough?',
    src: `
fn weeks(goal: int, perWeek: int) -> int
    saved = 0
    count = 0
    while saved < goal
        saved += perWeek
        count += 1
    return count`,
    tests: [[100, 30], [100, 25], [0, 10], [7, 7]],
    bugs: [
      { from: 'saved += perWeek', to: 'saved -= perWeek', why: 'The money went the wrong way, so the loop could never end.' },
      { from: 'saved < goal', to: 'saved <= goal', why: 'With exactly enough money it still waited one more week.' },
      { from: '        count += 1\n', to: '', why: 'Nobody counted the weeks.' },
    ],
    watch: ['saved', 'count'],
    hand: [100, 30],
  },
  {
    id: 'square',
    title: 'Functions that call functions',
    job: 'The area of a square room with a smaller square cut out.',
    src: `
fn square(side: int) -> int
    return side * side

fn floor(room: int, hole: int) -> int
    all = square(room)
    gone = square(hole)
    return all - gone`,
    tests: [[5, 2], [10, 0], [4, 4], [7, 1]],
    bugs: [
      { from: 'side * side', to: 'side + side', why: 'One wrong sign inside square broke everyone who calls it.' },
      { from: 'gone = square(hole)', to: 'gone = square(room)', why: 'The same room was taken away from itself.' },
    ],
    watch: ['all', 'gone'],
    hand: [5, 2],
  },
  {
    id: 'factorial',
    title: 'A function that calls itself',
    job: 'Multiplies all numbers from 1 to n.',
    src: `
fn factorial(n: int) -> int
    if n <= 1
        return 1
    rest = factorial(n - 1)
    return n * rest`,
    tests: [[1], [3], [5], [0]],
    bugs: [
      { from: 'factorial(n - 1)', to: 'factorial(n)', why: 'It asked itself the same question for ever. Each call has to be smaller.' },
      { from: 'n * rest', to: 'n + rest', why: 'It added where it should multiply.' },
      { from: 'return 1', to: 'return 0', why: 'Anything times 0 is 0, so the whole tower fell down.' },
    ],
    watch: ['rest'],
    hand: [4],
  },
  {
    id: 'binary',
    title: 'Write a number in ones and zeros',
    job: 'Turns a number into its binary digits.',
    src: `
fn toBinary(n: int) -> str
    if n == 0
        return "0"
    digits = ""
    while n > 0
        if n % 2 == 1
            digits = "1" + digits
        else
            digits = "0" + digits
        n = n / 2
    return digits`,
    tests: [[0], [1], [5], [10], [255]],
    bugs: [
      { from: 'n % 2 == 1', to: 'n % 2 == 0', why: 'Ones and zeros were swapped.' },
      { from: 'n = n / 2', to: 'n = n - 2', why: 'Each binary digit is worth twice the one to its right, so you have to halve.' },
      { from: '"1" + digits', to: 'digits + "1"', why: 'You find the smallest digit first, so every new one goes to the front.' },
    ],
    watch: ['n', 'digits'],
    hand: [6],
  },
  {
    id: 'utf8',
    title: 'How many bytes is this letter?',
    job: 'UTF-8 uses 1 byte up to 127, 2 up to 2047, 3 up to 65535, and 4 above that.',
    src: `
fn byteCount(code: int) -> int
    if code <= 127
        return 1
    if code <= 2047
        return 2
    if code <= 65535
        return 3
    return 4`,
    tests: [[65], [127], [128], [241], [2047], [2048], [8369], [65535], [128512]],
    bugs: [
      { from: 'code <= 127', to: 'code < 127', why: '127 still fits into one byte.' },
      { from: 'code <= 2047', to: 'code <= 65535', why: 'The peso sign has code 8369 and needs three bytes.' },
    ],
    hand: [8369],
  },
  {
    id: 'ones',
    title: 'Count the ones',
    job: 'Counts how many bits of a number are switched on.',
    src: `
fn countOnes(n: int) -> int
    count = 0
    while n > 0
        count += n & 1
        n = n >> 1
    return count`,
    tests: [[0], [1], [7], [8], [255], [170]],
    bugs: [
      { from: 'n & 1', to: 'n | 1', why: '"And 1" keeps only the last bit. "Or 1" switches it on.' },
      { from: 'n >> 1', to: 'n << 1', why: 'Shifting left makes the number bigger, so it never reached 0.' },
    ],
    watch: ['count', 'n'],
    hand: [13],
  },
  {
    id: 'evenOnce',
    title: 'The one without a partner',
    job: 'Every number appears twice, except one. Find it without any extra memory.',
    src: `
fn onlyOnce(nums: arr<int>) -> int
    left = 0
    for x in nums
        left = left ^ x
    return left`,
    tests: [[[4, 1, 2, 1, 2]], [[7]], [[9, 3, 9]], [[5, 6, 5, 8, 6]]],
    bugs: [
      { from: 'left ^ x', to: 'left | x', why: 'XOR of a number with itself is 0, so pairs vanish. OR never forgets a bit.' },
      { from: 'left ^ x', to: 'left & x', why: 'AND with 0 is always 0.' },
    ],
    watch: ['left'],
    hand: [[4, 1, 4]],
  },
];
