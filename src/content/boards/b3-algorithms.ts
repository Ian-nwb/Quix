import { boss, build, chip, dial, fix, lab, outage, say, trace, type Board } from '../types.ts';

export const ALGORITHM_BOARD: Board = {
  id: 'algorithms',
  title: 'Algorithms',
  sub: 'Recipes that save years of waiting',
  mask: ['#9c2430', '#64202d'],
  chips: [
    chip('bigo', 'How work grows', 'Big O', [
      say('Not how fast, but how it grows', ['A faster computer makes everything twice as fast. A better algorithm can make it a million times faster. So do not ask "how many milliseconds?" but: "what happens when there are ten times as many?"', 'That is what **O** is about. O(n): ten times as much. O(n²): a hundred times as much. O(log n): just a few steps more. Constants are left out, because in the end the growth always wins.'], { f: 'curves' }),
      lab('growth'),
      dial('bigo'),
    ], ['Count the loops: one is O(n), one inside the other is O(n²).', 'Halving again and again is O(log n).', 'If two things come one after the other, the bigger one counts.', 'For a hundred things nearly everything is fast enough. For a million it is not.'], [['O(1)', 'look by key'], ['O(log n)', 'halve it'], ['O(n)', 'look at each once'], ['O(n log n)', 'sort'], ['O(n²)', 'each with each'], ['O(2ⁿ)', 'every combination']]),
    chip('binary', 'Binary search', 'Halve it', [
      say('Like in a thick dictionary', ['You open it in the middle. The word you look for comes earlier? Then the whole second half is out. After 20 looks you have searched a million words, after 30 a billion.', 'There is one condition: it has to be sorted. And one trap: the edges. Nearly everybody gets them wrong the first time.']),
      lab('binarySearch'),
      trace('find'),
      fix('find', 0),
      fix('lowerBound', 1),
    ], ['Only works on something sorted.', 'A million: 20 steps. A billion: 30 steps.', 'You can also search for an answer: "what is the smallest server that is enough?"', 'Finding the version that broke something works like this, too: git bisect.'], [['Time', 'O(log n)'], ['Memory', 'O(1)']]),
    chip('numbers', 'Old and clever', 'Euclid and fast powers', [
      say('Make the problem smaller', ['The biggest number that divides both 48 and 18 also divides the rest of 48 / 18, which is 12. So you may look at 18 and 12 instead, then 12 and 6, then 6 and 0. Done: 6.', 'The same trick works for powers: 3 to the 16 is 9 to the 8. So 1,000 multiplications become about 10. Every HTTPS connection relies on that.'], { f: 'code', id: 'gcd' }),
      trace('gcd'),
      fix('gcd', 0),
      fix('power', 0),
    ], ['If you can turn a big problem into a smaller one of the same kind, you are nearly done.', 'Halving the exponent makes powers O(log e).']),
    chip('sort1', 'Simple sorting', 'Insertion and bubble', [
      say('The way you hold your cards', ['Take the next card and slide it to the left until it fits. That is **insertion sort**. With 10 cards it is great. With a million it takes hundreds of billions of steps, because each card may have to walk past all the others.', 'If the list is nearly sorted already, it is unbeatable. That is why real sorting functions use it for short pieces.']),
      lab('insertionSort'),
      trace('insertion'),
      fix('insertion', 0),
      fix('bubble', 0),
    ], ['Both are O(n²): good up to about 50 things.', 'Nearly sorted: insertion sort needs only O(n).', 'Stable means that equal things keep their order. Insertion sort is stable.'], [['Insertion sort', 'O(n²)'], ['Nearly sorted', 'O(n)'], ['Extra memory', 'none']]),
    chip('mergesort', 'Merge sort', 'Split, then zip', [
      say('Two sorted halves are easy', ['Putting two sorted lists together is simple: compare the two at the front and take the smaller one. So split the list into halves until single numbers are left, and zip them together on the way back.', 'Divide, solve, combine. A whole family of algorithms works like this.']),
      lab('merge'),
      trace('mergeLists'),
      fix('merge', 0),
    ], ['Always O(n log n), even on a bad day.', 'It needs a second list as space to work in.', 'Databases sort like this if the data does not fit into memory: sort pieces, write them to disk, merge them.'], [['Time', 'O(n log n)'], ['Extra memory', 'O(n)'], ['Stable', 'yes']]),
    chip('quicksort', 'Quicksort', 'Around the pivot', [
      say('Smaller left, bigger right', ['Take any number, the **pivot**, and put everything smaller on its left and everything bigger on its right. Now the pivot is in its final place. Do the same with both sides.', 'With a good pivot both sides are about the same size. With a bad one, one side is empty every time. So choose it by chance.']),
      lab('partition'),
      trace('partition'),
      fix('partition', 0),
    ], ['Usually O(n log n), and very fast, because it needs no second list.', 'Always the worst pivot: O(n²). Choosing by chance makes that practically impossible.', 'In real life use the sort function of your language. It mixes several of these.'], [['Usually', 'O(n log n)'], ['Worst case', 'O(n²)'], ['Stable', 'no']]),
    chip('bfs', 'Search in circles', 'Breadth first', [
      say('Like a stone in the water', ['A **graph** is just things with lines between them: friends, streets, web pages. Breadth-first search looks at all neighbours first, then at the neighbours of the neighbours. Ring by ring.', 'So the first time you reach something, you have come the shortest way. The line of those waiting is a queue.']),
      lab('bfs'),
      trace('bfs'),
      fix('bfs', 0),
    ], ['Finds the fewest steps, as long as every step counts the same.', 'Queue plus a list of what you have seen.', 'O(V + E): every point once, every line once.']),
    chip('dfs', 'Search in depth', 'Go until you are stuck', [
      say('Hand on the wall', ['Depth-first search takes one way and follows it to the end. Only when it cannot go on does it turn back to the last fork. It needs a stack, and the call stack will do.', 'It is good for questions like: what belongs together? Is there a circle? Is there a way at all?']),
      lab('dfs'),
      fix('islands', 0),
      trace('loop'),
      fix('loop', 0),
    ], ['Stack or recursion, plus a list of what you have seen.', 'Finds circles: if you meet something that is still open, you have gone round.', 'Good for mazes, file trees and dependencies.']),
    chip('topo', 'What comes first?', 'Topological order', [
      say('Socks before shoes', ['Some things have to wait for others. Start with everything that waits for nobody. When something is done, cross it off everywhere. Whatever waits for nobody now is next.', 'If something is left at the end and nothing can start, there is a circle.']),
      lab('topo'),
      fix('topo', 0),
    ], ['Only possible without circles.', 'npm, Docker, Make and every CI work out their order like this.', 'Things that are ready at the same moment can run at the same time.']),
    chip('dijkstra', 'The cheapest way', 'Dijkstra', [
      say('Not every road is the same length', ['If roads have different lengths, the fewest stops are not always the shortest way. **Dijkstra** always goes on from the place that is cheapest to reach so far. When you arrive somewhere like that, there is no cheaper way left.', 'Why? Any other way would start at a place that is already more expensive.']),
      lab('dijkstra'),
      trace('dijkstra'),
      fix('dijkstra', 0),
    ], ['Always take the cheapest open place next. A heap finds it quickly.', 'It does not work with negative prices.', 'With a guess of how far it still is, it becomes A*, which is what games and maps use.'], [['With a heap', 'O((V + E) log V)']]),
    chip('spanning', 'Everybody connected', 'Spanning trees and union-find', [
      say('The cheapest net', ['Five villages need power. Which cables do you lay, so that all are connected and it costs as little as possible? Take the cheapest cable, again and again, but never one between two villages that are already connected.', 'To know whether two belong together, everyone points to a boss. The same boss means the same group.']),
      lab('spanning'),
      trace('union'),
      fix('union', 0),
    ], ['n points need exactly n - 1 lines.', 'Union-find answers "do they belong together?" in practically no time.', 'It is used for networks, for grouping pictures, and for finding duplicates.']),
    chip('greedy', 'Greedy', 'Take the best right now', [
      say('Sometimes greed is good', ['A **greedy** algorithm takes what looks best at the moment and never looks back. For bookings in one room it works: always take the one that ends first, and you fit in the most.', 'But be careful. With coins of 1, 3 and 4, greed pays 6 as 4 + 1 + 1. Better would be 3 + 3. You have to know why it works before you trust it.'], { f: 'code', id: 'meetings' }),
      trace('meetings'),
      fix('meetings', 0),
    ], ['Fast and simple, but only right if you can say why.', 'Most bookings: sort by the end, not by the beginning.', 'Dijkstra and the cheapest net are greedy, too, and there it works.']),
    chip('backtrack', 'Try it and take it back', 'Backtracking', [
      say('Like a sudoku with a pencil', ['Try something. If it goes on well, go deeper. If you are stuck, rub out the last step and try the next one. That finds every solution, if there is one.', 'The number of ways doubles with each step. So the art is to notice early that a way cannot work any more.']),
      trace('canSum'),
      fix('canSum', 0),
      fix('queens', 0),
    ], ['Choose, go deeper, take it back.', 'O(2ⁿ) or worse. Cut off hopeless ways as early as you can.', 'Timetables, puzzles, and the search for matching package versions.']),
    chip('dp', 'Do not work twice', 'Dynamic programming', [
      say('Write it down', ['How many ways are there to climb 40 stairs, with one or two steps at a time? Try it out, and you calculate the same small answers over and over, hundreds of millions of times.', 'Write each answer down the first time. Then 40 additions are enough. That is all behind the big name **dynamic programming**.'], { f: 'cells', label: 'Ways for 0, 1, 2, … stairs: each is the sum of the two before', items: ['1', '1', '2', '3', '5', '8', '13'], on: [4, 5] }),
      trace('climb'),
      fix('climb', 0),
      trace('coins'),
      fix('coins', 0),
    ], ['It works when a big answer is made from smaller answers of the same kind.', 'Find the smallest cases, then the rule that leads from small to big.', 'From above with a memory, or from below with a table. Both are the same idea.']),
    chip('dpgrid', 'Tables of answers', 'Dynamic programming in 2D', [
      say('What do two texts have in common?', ['Every box in the table answers a small question: how much do the first few letters of both words have in common? If the two letters are the same, take the box diagonally before it, plus one. If not, take the better one of the two neighbours.', 'The last box is the answer. That is how `git diff` finds out which lines stayed the same.']),
      lab('dpGrid'),
      fix('paths', 0),
      fix('common', 0),
    ], ['n times m boxes, each filled in once: O(n × m).', 'Typing errors, similar genes and changes between two files are all found like this.']),
    chip('text2', 'Search in text', 'And what patterns cost', [
      say('Lay it on top and compare', ['To find a word, lay it on the text at place 0 and compare letter by letter. If it does not fit, push it one place on. That is simple, and usually fast enough.', '**Regular expressions** can do much more. But many of them try out combinations. A pattern like `(a+)+b` on a row of 30 a without a b takes about a billion attempts.'], { f: 'code', id: 'search' }),
      trace('search'),
      fix('search', 1),
      build('ones'),
    ], ['n letters of text, m letters of a word: O(n × m) at worst.', 'Never put a repetition inside a repetition in a regular expression.', 'Go and Rust have regular expressions that never explode. The ones in JavaScript, Python and Java can.']),
    boss('boss-regex', 'Outage: 100% busy, everywhere', 'All servers at the same second', [outage('regex')], ['A bad pattern can freeze a whole processor.', 'Never send a change to every server at once.']),
  ],
};
