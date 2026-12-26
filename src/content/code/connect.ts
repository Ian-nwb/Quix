import type { Fun } from './types.ts';

/** Small functions from scaling systems and from connecting them. */
export const CONNECT: Fun[] = [
  {
    id: 'cashier',
    title: 'One cashier',
    job: 'Customers come at these seconds, sorted. Each one takes "work" seconds, one after the other. How long does the unluckiest one wait?',
    src: `
fn longestWait(arrivals: arr<int>, work: int) -> int
    free = 0
    worst = 0
    for t in arrivals
        start = max(free, t)
        worst = max(worst, start - t)
        free = start + work
    return worst`,
    tests: [[[0, 2, 4, 6], 2], [[0, 1, 2, 3], 2], [[0, 0, 0, 10], 3], [[5], 9], [[], 3]],
    bugs: [
      { from: 'max(free, t)', to: 'min(free, t)', why: 'It began before the customer was there, or before the last one was done.' },
      { from: 'free = start + work', to: 'free = t + work', why: 'If somebody had to wait, the next one has to wait for that, too.' },
      { from: 'start - t', to: 'start', why: 'The wait counts from when the customer came, not from the opening.' },
    ],
    watch: ['free', 'worst'],
    view: [{ list: 'arrivals' }],
    hand: [[0, 1, 2, 9], 2],
  },
  {
    id: 'percentile',
    title: 'The slowest one percent',
    job: 'The answer times are sorted. Gives the time within which at least p percent of all requests were done.',
    src: `
fn percentile(times: arr<int>, p: int) -> int
    rank = (times.len * p + 99) / 100
    return times[rank - 1]`,
    tests: [[[12, 14, 15, 15, 16, 18, 20, 22, 40, 900], 50], [[12, 14, 15, 15, 16, 18, 20, 22, 40, 900], 90], [[12, 14, 15, 15, 16, 18, 20, 22, 40, 900], 99], [[7], 99], [[5, 6, 7], 50]],
    bugs: [
      { from: '(times.len * p + 99) / 100', to: '(times.len * p + 100) / 100', why: 'When it comes out even, that is one place too far.' },
      { from: 'times[rank - 1]', to: 'times[rank]', why: 'Rank 1 sits in place 0.' },
    ],
    watch: ['rank'],
    view: [{ list: 'times' }],
    hand: [[12, 14, 15, 900], 50],
  },
  {
    id: 'scaler',
    title: 'How many servers now?',
    job: 'One server can take "each" requests a second, but should only be "full" percent busy. Gives the number of servers, and never less than "least".',
    src: `
fn servers(rps: int, each: int, full: int, least: int) -> int
    room = each * full / 100
    need = (rps + room - 1) / room
    return max(need, least)`,
    tests: [[1800, 400, 60, 2], [100, 400, 60, 2], [2400, 400, 60, 2], [0, 400, 60, 1], [2401, 400, 60, 2]],
    bugs: [
      { from: '(rps + room - 1) / room', to: 'rps / room', why: 'Seven and a half servers are not seven. Round up.' },
      { from: 'max(need, least)', to: 'min(need, least)', why: 'The smallest number became the largest.' },
      { from: 'each * full / 100', to: 'each', why: 'It planned for servers that are completely full.' },
    ],
    watch: ['room', 'need'],
    hand: [1800, 400, 60, 2],
  },
  {
    id: 'cents',
    title: 'Money that comes as text',
    job: 'The partner sends "1,250.50". Turn it into centavos: 125050. There can be no dot, or only one digit after it.',
    src: `
fn toCents(text: str) -> int
    sum = 0
    after = 0
    dot = false
    for c in text
        if c == '.'
            dot = true
        else if c != ','
            sum = sum * 10 + code(c) - code('0')
            if dot
                after += 1
    while after < 2
        sum *= 10
        after += 1
    return sum`,
    tests: [['1,250.50'], ['99'], ['0.5'], ['12.34'], ['7.05']],
    bugs: [
      { from: 'after < 2', to: 'after < 1', why: '"99" became 990. Two places are always needed.' },
      { from: "sum * 10 + code(c) - code('0')", to: "sum + code(c) - code('0')", why: 'Each new digit moves the others one place to the left.' },
      { from: '            dot = true\n', to: '            after = 0\n', why: 'It never noticed that the dot had come.' },
    ],
    watch: ['sum', 'after'],
    hand: ['7.5'],
  },
  {
    id: 'csv',
    title: 'A comma inside of quotes',
    job: 'How many fields does this line of a CSV file have? A comma between quotes belongs to the text.',
    src: `
fn fieldCount(line: str) -> int
    quoted = false
    count = 1
    for c in line
        if c == '"'
            quoted = not quoted
        else if c == ',' and not quoted
            count += 1
    return count`,
    tests: [['7,rice,250'], ['7,"rice, white",250'], ['"a,b,c"'], [',,'], ['']],
    bugs: [
      { from: "c == ',' and not quoted", to: "c == ','", why: '"rice, white" was cut in two, and every field after it moved over.' },
      { from: 'quoted = not quoted', to: 'quoted = true', why: 'After the first quote everything counted as text.' },
      { from: 'count = 1', to: 'count = 0', why: 'There is always one field more than commas.' },
    ],
    watch: ['quoted', 'count'],
    hand: ['7,"a,b",9'],
  },
  {
    id: 'differences',
    title: 'Whose list is right?',
    job: 'Your payments and those of the bank, as sorted numbers. How many are only on one of the two lists?',
    src: `
fn differences(ours: arr<int>, bank: arr<int>) -> int
    i = 0
    j = 0
    count = 0
    while i < ours.len and j < bank.len
        if ours[i] == bank[j]
            i += 1
            j += 1
        else if ours[i] < bank[j]
            count += 1
            i += 1
        else
            count += 1
            j += 1
    return count + ours.len - i + bank.len - j`,
    tests: [[[1, 2, 3], [1, 2, 3]], [[1, 2, 4], [1, 3, 4]], [[1, 2], [1, 2, 3, 4]], [[], [5]], [[1, 5, 9], [2, 5]]],
    bugs: [
      { from: 'count + ours.len - i + bank.len - j', to: 'count', why: 'What was left over at the end of the longer list was forgotten.' },
      { from: 'ours[i] < bank[j]', to: 'ours[i] > bank[j]', why: 'The smaller number has to move on. The other one may still meet its partner.' },
    ],
    watch: ['i', 'j', 'count'],
    view: [{ list: 'ours', at: ['i'] }, { list: 'bank', at: ['j'] }],
    hand: [[1, 2, 4], [1, 3, 4, 6]],
  },
  {
    id: 'parked',
    title: 'Three tries, then aside',
    job: 'Message number i only works at its needs[i]-th try. After "most" tries it is put aside. Which messages end up there?',
    src: `
fn parked(needs: arr<int>, most: int) -> list<int>
    aside: list<int> = []
    for i in 0..needs.len
        tries = 0
        while tries < needs[i] and tries < most
            tries += 1
        if tries < needs[i]
            aside.push(i)
    return aside`,
    tests: [[[1, 1, 9, 2], 3], [[3, 4], 3], [[1, 1], 1], [[], 3], [[5, 5], 2]],
    bugs: [
      { from: 'tries < needs[i] and tries < most', to: 'tries < needs[i]', why: 'It tried forever, and all the others waited behind this one message.' },
      { from: 'tries < needs[i]\n            aside', to: 'tries == most\n            aside', why: 'A message that worked at the very last try did work.' },
    ],
    watch: ['tries'],
    view: [{ list: 'needs', at: ['i'] }, { list: 'aside' }],
    hand: [[1, 4, 3], 3],
  },
  {
    id: 'quiet',
    title: 'Do not wake anybody',
    job: 'No notifications in the quiet hours, for example from 22 to 7. The hour of the start is quiet, the hour of the end is not.',
    src: `
fn isQuiet(hour: int, start: int, stop: int) -> bool
    if start <= stop
        return hour >= start and hour < stop
    return hour >= start or hour < stop`,
    tests: [[23, 22, 7], [3, 22, 7], [7, 22, 7], [12, 22, 7], [13, 12, 14], [14, 12, 14]],
    bugs: [
      { from: 'hour >= start or hour < stop', to: 'hour >= start and hour < stop', why: 'No hour is after 22 and before 7 at the same time. So the phone rang all night.' },
      { from: 'hour < stop\n    return', to: 'hour <= stop\n    return', why: 'The hour of the end is not quiet any more.' },
    ],
    hand: [3, 22, 7],
  },
  {
    id: 'nearby',
    title: 'Who is close?',
    job: 'The city is cut into squares of "size" meters. How many drivers are in the square of the customer, or in one of the eight around it?',
    src: `
fn nearby(xs: arr<int>, ys: arr<int>, x: int, y: int, size: int) -> int
    count = 0
    for i in 0..xs.len
        dx = abs(xs[i] / size - x / size)
        dy = abs(ys[i] / size - y / size)
        if max(dx, dy) <= 1
            count += 1
    return count`,
    tests: [[[50, 250, 950], [50, 250, 950], 150, 150, 100], [[10, 110, 210], [10, 110, 10], 110, 110, 100], [[], [], 5, 5, 100], [[500, 730], [500, 500], 510, 510, 100]],
    bugs: [
      { from: 'max(dx, dy) <= 1', to: 'dx + dy <= 1', why: 'The four squares at the corners were forgotten.' },
      { from: 'max(dx, dy) <= 1', to: 'max(dx, dy) < 1', why: 'Somebody right across the border of the square is close as well.' },
    ],
    watch: ['dx', 'dy', 'count'],
    view: [{ list: 'xs', at: ['i'] }, { list: 'ys', at: ['i'] }],
    hand: [[50, 250, 950], [50, 250, 150], 150, 150, 100],
  },
  {
    id: 'ledger',
    title: 'Every peso has a history',
    job: 'Each booking moves an amount from one account to another. Gives the balance of one account.',
    src: `
fn balance(giver: arr<int>, taker: arr<int>, amount: arr<int>, who: int) -> int
    sum = 0
    for i in 0..amount.len
        if taker[i] == who
            sum += amount[i]
        if giver[i] == who
            sum -= amount[i]
    return sum`,
    tests: [[[0, 1, 1], [1, 2, 3], [500, 120, 80], 1], [[0, 1, 1], [1, 2, 3], [500, 120, 80], 2], [[0, 1], [1, 1], [500, 50], 1], [[], [], [], 4], [[0, 1, 2], [1, 2, 1], [500, 200, 50], 1]],
    bugs: [
      { from: 'sum -= amount[i]', to: 'sum += amount[i]', why: 'Money that goes out was added.' },
      { from: '        if giver[i] == who', to: '        else if giver[i] == who', why: 'Whoever sends money to their own account must have as much as before. Here it became more.' },
    ],
    watch: ['sum'],
    view: [{ list: 'giver', at: ['i'] }, { list: 'taker', at: ['i'] }, { list: 'amount', at: ['i'] }],
    hand: [[0, 1, 2], [1, 2, 1], [500, 200, 50], 1],
  },
  {
    id: 'packed',
    title: 'Shorter without loss',
    job: '"aaaabb" can be written as a4b2: two signs for each row of equal letters. How long is the result?',
    src: `
fn packedSize(text: str) -> int
    size = 0
    last = ' '
    for c in text
        if c != last
            size += 2
            last = c
    return size`,
    tests: [['aaaabb'], ['abc'], ['zzzzzzzz'], [''], ['aabbaa']],
    bugs: [
      { from: '            last = c\n', to: '', why: 'It never remembered the last letter, so every letter counted as a new row.' },
      { from: 'c != last', to: 'c == last', why: 'A new row begins when the letter is a different one.' },
    ],
    watch: ['size'],
    hand: ['aabbba'],
  },
  {
    id: 'powMod',
    title: 'Powers that stay small',
    job: 'Multiplies a number with itself again and again, and gives what is left over after dividing by the limit. On the way the numbers must not explode.',
    src: `
fn powMod(num: int, times: int, limit: int) -> int
    result = 1
    for i in 0..times
        result = result * num % limit
    return result`,
    tests: [[5, 3, 23], [5, 6, 23], [2, 10, 1000], [7, 0, 13], [8, 15, 23]],
    bugs: [
      { from: 'result * num % limit', to: 'result * num', why: 'Without the rest, the number gets longer with every round, and soon it no longer fits.' },
      { from: 'result = 1', to: 'result = 0', why: 'Zero times anything stays zero.' },
      { from: 'result * num % limit', to: 'result + num % limit', why: 'That would be adding again and again, not multiplying.' },
    ],
    watch: ['result'],
    hand: [5, 4, 23],
  },
  {
    id: 'stir',
    title: 'Chance from a formula',
    job: 'Begins with the seed and stirs it n times: times 5, plus 3, and the rest after dividing by 16. Gives the last number.',
    src: `
fn chance(seed: int, n: int) -> int
    x = seed
    for i in 0..n
        x = (x * 5 + 3) % 16
    return x`,
    tests: [[1, 1], [1, 4], [7, 3], [0, 0], [9, 16]],
    bugs: [
      { from: '(x * 5 + 3) % 16', to: '(seed * 5 + 3) % 16', why: 'It began from the seed each time, so the same number came again and again.' },
      { from: '(x * 5 + 3) % 16', to: '(x * 5 + 3) / 16', why: 'The rest was wanted, not how often it fits.' },
    ],
    watch: ['x'],
    hand: [1, 4],
  },
  {
    id: 'rounded',
    title: 'To the nearest ten',
    job: 'Rounds to the nearest ten. 5 goes up: 14 becomes 10, 15 becomes 20.',
    src: `
fn nearestTen(amount: int) -> int
    return (amount + 5) / 10 * 10`,
    tests: [[14], [15], [19], [20], [0]],
    bugs: [
      { from: '(amount + 5) / 10 * 10', to: 'amount / 10 * 10', why: 'It only cut off, so it always went down. One time nobody notices. After a million times it is a lot of money.' },
      { from: '(amount + 5) / 10 * 10', to: '(amount + 5) / 10', why: 'Dividing makes it ten times smaller. It has to be multiplied again.' },
    ],
    hand: [17],
  },
  {
    id: 'mayCancel',
    title: 'Out early',
    job: 'May this order still be cancelled? Not once it is shipped. As long as it is not paid, always. After that, within 24 hours.',
    src: `
fn mayCancel(paid: bool, shipped: bool, hours: int) -> bool
    if shipped
        return false
    if not paid
        return true
    return hours <= 24`,
    tests: [[false, false, 90], [true, false, 3], [true, false, 24], [true, false, 25], [true, true, 1], [false, true, 1]],
    bugs: [
      { from: 'if not paid', to: 'if paid', why: 'While tidying up somebody turned the condition round, and forgot to turn the answer round as well.' },
      { from: 'hours <= 24', to: 'hours < 24', why: 'Exactly 24 hours still counts as within 24 hours.' },
      { from: 'return false', to: 'return true', why: 'What is already on the road cannot be cancelled any more.' },
    ],
    hand: [true, false, 30],
  },
  {
    id: 'fires',
    title: 'One nerve cell',
    job: 'Multiplies each input by its weight, adds everything up, and says yes if that is more than the cell needs.',
    src: `
fn fires(inputs: arr<int>, weights: arr<int>, needs: int) -> bool
    sum = 0
    for i in 0..inputs.len
        sum += inputs[i] * weights[i]
    return sum > needs`,
    tests: [[[1, 0], [3, 2], 2], [[1, 0], [3, 2], 3], [[1, 1], [2, -2], 1], [[2, 3, 1], [1, 4, -5], 8], [[0, 0], [5, 5], 0]],
    bugs: [
      { from: 'inputs[i] * weights[i]', to: 'inputs[i] + weights[i]', why: 'The weight says how much an input counts. An input of 0 must not count at all, however heavy it is. So multiply.' },
      { from: 'sum > needs', to: 'sum < needs', why: 'It fired when too little came together, and stayed quiet when there was enough.' },
    ],
    watch: ['sum'],
    hand: [[1, 2], [3, -1], 0],
  },
  {
    id: 'nearest',
    title: 'The nearest one',
    job: 'Each place is a list of numbers. Which place is closest to me? Gives its number, counted from 0.',
    src: `
fn nearest(places: arr<arr<int>>, me: arr<int>) -> int
    best = 0
    low = INF
    for i in 0..places.len
        far = 0
        for k in 0..me.len
            d = places[i][k] - me[k]
            far += d * d
        if far < low
            low = far
            best = i
    return best`,
    tests: [[[[1, 1], [5, 5], [9, 1]], [6, 4]], [[[0, 9], [2, 2]], [1, 1]], [[[4, 4], [4, 5], [0, 0]], [4, 4]], [[[9, 1], [1, 9], [6, 6]], [3, 3]], [[[1, 2, 3], [3, 2, 1]], [3, 3, 1]]],
    bugs: [
      { from: 'far += d * d', to: 'far += d', why: 'Too far left and too far right canceled each other out. A square is never negative, so nothing gets lost.' },
      { from: 'far < low', to: 'far > low', why: 'That looks for the one that is farthest away.' },
      { from: '            low = far\n', to: '', why: 'It never remembered how close the best one was. So the last one always won.' },
    ],
    watch: ['far', 'best'],
    hand: [[[1, 1], [4, 5]], [3, 4]],
  },
];
