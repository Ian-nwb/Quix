import { dial, boss, chip, fix, lab, outage, say, sort, trace, type Board } from '../types.ts';

export const STRUCTURE_BOARD: Board = {
  id: 'structures',
  title: 'Data structures',
  sub: 'Ways to keep things, and what each is good at',
  mask: ['#0b6040', '#0d4431'],
  chips: [
    chip('bigo', 'How work grows', 'Big O', [
      say('Not how fast, but how it grows', ['A faster computer makes everything twice as fast. A better algorithm can make it a million times faster. So do not ask "how many milliseconds?" but: "what happens when there are ten times as many?"', 'That is what **O** is about. O(n): ten times as much. O(n²): a hundred times as much. O(log n): just a few steps more. Constants are left out, because in the end the growth always wins.'], { f: 'curves' }),
      lab('growth'),
      dial('bigo'),
    ], ['Count the loops: one is O(n), one inside the other is O(n²).', 'Halving again and again is O(log n).', 'If two things come one after the other, the bigger one counts.', 'For a hundred things nearly everything is fast enough. For a million it is not.'], [['O(1)', 'look by key'], ['O(log n)', 'halve it'], ['O(n)', 'look at each once'], ['O(n log n)', 'sort'], ['O(n²)', 'each with each'], ['O(2ⁿ)', 'every combination']]),
    chip('arrays', 'Lists in a row', 'Boxes side by side', [
      say('Same size, side by side', ['An **array** is a row of boxes of the same size. If the first one begins at address 1000 and each has 4 bytes, then number 5 is at 1000 + 5 × 4. No searching, only one multiplication.', 'The price for it: if something has to go into the front, all the others have to move. And when the row is full, a new, longer one has to be found, and everything is copied over.'], { f: 'cells', label: 'Addresses of an array of 4-byte numbers', items: ['17', '4', '23', '8', '42'], subs: ['1000', '1004', '1008', '1012', '1016'], on: [2] }),
      trace('insertAt'),
      fix('insertAt', 0),
      fix('reverse', 0),
    ], ['Read by place: O(1). Insert or delete at the front: O(n).', 'Add at the end: O(1) most of the time. When it is full, it doubles.', 'Things side by side are read quickly, because the processor loads the neighbours along with them.'], [['Read number i', 'O(1)'], ['Search', 'O(n)'], ['Insert in front', 'O(n)'], ['Add at the end', 'O(1)']]),
    chip('pointers2', 'Two pointers', 'One from each side', [
      say('One walk instead of many', ['Looking for two prices that add up to 100? You could try each with each. But if the list is **sorted**, start with the smallest and the largest. Too little? Move the left one up. Too much? Move the right one down.', 'Every step rules out one price for good, so a single walk is enough.'], { f: 'cells', label: 'Looking for 100: 15 + 90 is too much', items: ['15', '30', '45', '55', '70', '90'], subs: ['left', '', '', '', '', 'right'], on: [0, 5] }),
      trace('pair'),
      fix('pair', 0),
      fix('palindrome', 0),
    ], ['Works when moving a pointer can rule something out for good.', 'Usually the list has to be sorted first.', 'From O(n²) down to O(n).']),
    chip('window', 'The sliding window', 'Look at a stretch, not at everything', [
      say('Take one in, let one out', ['What were the best three days in a row? Do not add up three days again and again. Keep the sum. When the window moves on, add the new day and take away the one that drops out.', 'A window can also grow and shrink: make it longer on the right as long as all is well, and pull in the left side when a rule is broken.'], { f: 'cells', label: 'Three days: 5 + 2 + 8 = 15. Next: 15 + 1 - 5', items: ['5', '2', '8', '1', '9', '3'], on: [0, 1, 2] }),
      trace('window'),
      fix('window', 0),
      fix('unique', 0),
    ], ['For questions about stretches: the best, the longest, the shortest.', 'Every element goes in once and out once: O(n).', 'Rate limiters count requests the same way.']),
    chip('linked', 'Linked lists', 'Everyone knows the next one', [
      say('A treasure hunt', ['In a **linked list** the boxes lie anywhere in memory. Each one holds a value and the address of the next. To get to number 5, you have to walk past the first four.', 'But if you are already there, you can put something in by changing two arrows. Nothing has to move.']),
      lab('linkedList'),
      trace('listLen'),
      trace('reverseList'),
      fix('reverseList', 1),
      fix('middle', 0),
    ], ['Insert and delete at a place you already hold: O(1). Finding the place: O(n).', 'Always save the next arrow before you change one, or the rest of the list is lost.', 'In real life arrays usually win, because they lie side by side. Linked lists live on inside of caches and queues.'], [['Read number i', 'O(n)'], ['Insert where you are', 'O(1)']]),
    chip('stack2', 'Stacks', 'Last in, first out', [
      say('A pile of plates', ['You only put things **on top**, and you only take them **from the top**. That sounds poor, and it is exactly what you need to undo things, to go back, and to check whether everything that was opened is closed again.', 'You already know the most important one: the call stack.']),
      lab('brackets'),
      fix('balanced', 0),
      fix('warmer', 0),
    ], ['push puts on top, pop takes from the top. Both O(1).', 'Whenever the last one opened has to be closed first, it is a stack.', 'Undo, the back button, brackets, HTML tags, depth-first search.']),
    chip('queue', 'Queues', 'First in, first out', [
      say('A fair line', ['New ones go to the end, and the one at the front is served. Printers, tickets, and requests that wait for a free worker all work like that.', 'If you build it from an array, do not move everybody forward each time. Let two marks walk around in a **circle** instead. That is a ring buffer.'], { f: 'cells', label: 'A ring with 6 places: the line wraps around', items: ['Lea', 'Tom', '', '', 'Ana', 'Ben'], subs: ['', 'end', '', '', 'front', ''], on: [4] }),
      trace('lastOne'),
      fix('lastOne', 1),
    ], ['Put in at the end, take out at the front. Both O(1).', 'A queue evens out waves: many come at once, and they are served one after the other.', 'A queue without a limit only hides the problem until the memory is full.']),
    chip('hash', 'Hash tables', 'Straight to the drawer', [
      say('A number made from the name', ['You want to find "mango" among a million products with one look. So make a number out of the word: that is a **hash function**. The rest after dividing by the number of drawers tells you the drawer.', 'The same word always leads to the same drawer. Sometimes two words get the same one. That is a **collision**, and then both of them lie in there.']),
      lab('hashTable'),
      fix('hash', 0),
      fix('twoSum', 0),
    ], ['Find, insert, delete: O(1) on average, no matter how many there are.', 'It gets slow if too many share a drawer. So it grows before it is full.', 'It has no order. "All between 5 and 9" is not possible.', 'Dictionary, map, object, HashMap: all the same thing.'], [['Find', 'O(1)'], ['Insert', 'O(1)'], ['Worst case', 'O(n)'], ['In order', 'not possible']]),
    chip('counting', 'Count and remember', 'What maps and sets are for', [
      say('Remember it instead of searching again', ['Most of the slow loops in the world ask the same question: "have I seen this before?" A **set** answers it with one look. A **map** also tells you how often, or where.', 'You pay with memory and win time. That is the most common trade in programming.'], { f: 'code', id: 'duplicate' }),
      trace('duplicate'),
      fix('duplicateSlow', 0),
      fix('firstUnique', 0),
      fix('anagram', 0),
    ], ['Seen before? Use a set.', 'How often? A map from the thing to a number.', 'Where? A map from the thing to its place.', 'O(n²) becomes O(n), at the price of some memory.']),
    chip('tree', 'Search trees', 'Smaller left, bigger right', [
      say('A question at every fork', ['In a **search tree** everything smaller is on the left of a number, and everything bigger is on the right. So one comparison rules out half of what is left.', 'In a tree with a million numbers you need about 20 steps. And unlike a hash table it is in order: walk from left to right, and you get everything sorted.']),
      lab('searchTree'),
      trace('treeHas'),
      fix('treeInsert', 0),
      fix('searchTree', 0),
    ], ['Find, insert, delete: O(log n), as long as the tree is balanced.', 'From left to right it is sorted, so it can answer "all between".', 'If you put in sorted numbers, it turns into a long chain, and everything is O(n).'], [['Find', 'O(log n)'], ['All in order', 'O(n)'], ['A chain', 'O(n)']]),
    chip('balance', 'Trees that stay flat', 'Rotations', [
      say('Before it tips over', ['Put 1, 2, 3, 4, 5 into a simple search tree, and each one hangs to the right of the one before. That is no longer a tree, it is a list.', 'So trees like AVL and red-black check after every change whether one side got too long, and turn a few arrows. That is a **rotation**. The order stays the same.']),
      lab('rotation'),
      fix('height', 0),
    ], ['A rotation changes three arrows and keeps the order from left to right.', 'Balanced trees never get deeper than about 2 log n.', 'TreeMap in Java and std::map in C++ are red-black trees. Databases use a relative with hundreds of children: the B-tree.']),
    chip('heap', 'Heaps', 'Who is most urgent?', [
      say('Only half sorted, and that is enough', ['If you always need the smallest one and do not care about the rest, sorting everything is a waste. In a **heap** every parent is only smaller than its children. So the smallest one is on top.', 'And you do not even need arrows. The children of place i are at 2i + 1 and 2i + 2 in a simple array.'], { f: 'cells', label: 'The children of place 1 are at 3 and 4', items: ['2', '5', '3', '9', '6', '8', '7'], on: [1, 3, 4] }),
      lab('heap'),
      trace('siftUp'),
      fix('siftDown', 0),
    ], ['Look at the smallest: O(1). Take it out or put one in: O(log n).', 'The best way to get the ten largest out of a billion: a heap with ten places.', 'Priority queues are heaps. They are used for timers, job queues and finding routes.'], [['Smallest', 'O(1)'], ['Insert', 'O(log n)'], ['Remove the smallest', 'O(log n)'], ['Find any other', 'O(n)']]),
    chip('trie', 'Tries', 'Words that begin the same', [
      say('Share the beginning', ['"car", "card" and "care" begin alike. In a **trie** they share the way: c, a, r. After that it splits up. Every letter is one step, so finding a word takes as long as the word is, no matter how many there are.', 'The suggestions while you type come from something like this.']),
      lab('trie'),
    ], ['Find a word of k letters: O(k).', 'Good for "everything that begins with", for suggestions, and for routes.', 'Many web frameworks keep their routes in a tree like this, piece by piece of the path.']),
    chip('bloom', 'Bloom filters', 'Surely not, or maybe', [
      say('A tiny memory with a small mistake', ['Ten million usernames, and you want to know whether one is taken, without asking the database each time. A **Bloom filter** needs about ten bits per name. It says "surely not" or "maybe".', 'It never says no when the answer is yes. Now and then it says maybe when the answer is no, and then you ask the database after all.']),
      lab('bloom'),
      sort('shapes'),
    ], ['"No" is certain. "Yes" is only a maybe.', 'You cannot take anything out again, because bits are shared.', 'Databases like Cassandra and RocksDB ask one before they open a file.']),
    boss('boss-list', 'Outage: every week a bit slower', 'The import never ends', [outage('slowlist')], ['"Is it already in there?" inside a loop needs a set.', 'Twice the data and four times the time: that is O(n²).']),
  ],
};
