import { boss, build, chip, fix, lab, order, outage, say, sort, trace, type Board } from '../types.ts';

export const MACHINE_BOARD: Board = {
  id: 'machine',
  title: 'The machine',
  sub: 'What a computer really does',
  mask: ['#1747a6', '#1b2f7d'],
  chips: [
    chip('bits', 'Bits and bytes', 'Everything is a switch', [
      say('A computer only knows on and off', ['A switch is on or off. That is a **bit**: 1 or 0. With one switch you can tell two things apart, with two switches four, with three eight. Each new switch doubles it.', 'Eight switches in a row are a **byte**. It has 256 different settings, enough for the numbers 0 to 255.'], { f: 'cells', label: 'The number 77 in one byte', items: ['0', '1', '0', '0', '1', '1', '0', '1'], subs: ['128', '64', '32', '16', '8', '4', '2', '1'], on: [1, 4, 5, 7] }),
      lab('bits'),
      say('The same thing, done by a program', ['To find the binary digits, divide by 2 again and again and look at what is left over. The rest is always 0 or 1.', 'You will never have to write code here. But you will have to **read** it, and repair it. Tap any underlined word to change it, then run the tests.'], { f: 'code', id: 'binary' }),
      fix('binary', 0),
    ], ['1 byte = 8 bits = 256 different values.', 'Each place in a binary number is worth twice the one to its right.', '1 KB is about a thousand bytes, 1 MB a million, 1 GB a billion.'], [['8 bits', '0 to 255'], ['32 bits, signed', 'up to 2,147,483,647'], ['64 bits, signed', 'up to 9.2 quintillion']]),
    chip('adder', 'How a computer adds', 'Gates and carries', [
      say('Arithmetic out of switches', ['A **gate** is a tiny circuit that answers one question. AND: are both on? OR: is at least one on? XOR: is exactly one on? All the arithmetic of a computer is made of gates like these.', 'You add in binary the way you learned it in school: column by column, from right to left. When a column is full, you carry one to the left. Only that a column is already full at 2.'], { f: 'table', cols: ['A', 'B', 'AND', 'OR', 'XOR'], rows: [['0', '0', '0', '0', '0'], ['0', '1', '0', '1', '1'], ['1', '0', '0', '1', '1'], ['1', '1', '1', '1', '0']] }),
      lab('adder'),
      say('And negative numbers?', ['The first bit counts as minus. In a signed byte the places are worth **-128**, 64, 32, 16, 8, 4, 2, 1. So 11111111 is -128 + 127 = -1.', 'The nice thing about it: the same gates that add also subtract. And the ugly thing: one more than the largest number is the smallest one. 127 + 1 is -128. That is called an **overflow**.'], { f: 'cells', label: 'One less than zero', items: ['1', '1', '1', '1', '1', '1', '1', '1'], subs: ['-128', '64', '32', '16', '8', '4', '2', '1'], on: [0] }),
      trace('evenOnce'),
    ], ['XOR is 1 when the two bits differ. AND is 1 when both are 1.', 'XOR with the same number twice changes nothing.', 'One more than the largest number is the smallest one: overflow.', 'Fractions are only nearly right. 0.1 + 0.2 gives 0.30000000000000004, so count money in whole centavos.']),
    chip('text', 'Letters are numbers', 'Unicode and UTF-8', [
      say('A table for every sign', ['The computer stores no letters. It stores numbers, and a big table says which sign belongs to which number. "A" is 65, "a" is 97. The table is called **Unicode** and it holds nearly every script on earth.', '**UTF-8** says how such a number becomes bytes. Common letters take one byte, others two to four.'], { f: 'table', cols: ['Sign', 'Number', 'Bytes'], rows: [['A', '65', '1'], ['ñ', '241', '2'], ['₱', '8369', '3'], ['😀', '128512', '4']], caption: 'So "length" can mean letters or bytes. That difference has broken many programs.' }),
      trace('utf8'),
      fix('utf8', 1),
    ], ['Text is a row of numbers. Unicode says which sign, UTF-8 says which bytes.', 'One sign can take 1 to 4 bytes. A limit of 100 bytes is not a limit of 100 letters.', 'If "ñ" turns into "Ã±", somebody read UTF-8 with the wrong table.']),
    chip('cpu', 'The processor', 'Fetch, decode, do', [
      say('A very fast, very simple worker', ['The processor reads one instruction, does it, and reads the next one. Each instruction is tiny: load a number, add, store, or jump somewhere else.', 'It has a **counter** that says where it is, and a few **registers** to hold numbers. Everything else lies in memory.'], { f: 'flow', nodes: [['mem', 'Memory', 16, 22], ['cpu', 'Processor', 50, 22], ['reg', 'Register', 84, 22]], hops: [['cpu', 'mem', 'Fetch: which instruction is at the place that the counter shows?'], ['mem', 'cpu', 'It says `ADD m2`. Decode: that means "add the number at place 2".'], ['cpu', 'mem', 'Get the number from place 2.'], ['mem', 'reg', 'Do it: the register now holds the sum. The counter moves on by one.']] }),
      lab('cpu'),
    ], ['A program is a list of tiny instructions in memory.', 'The program counter says which one is next. A jump just changes the counter.', 'if and while do not exist down here. There are only jumps.'], [['One simple step', 'less than a nanosecond']]),
    chip('compile', 'From text to a program', 'Compilers and interpreters', [
      say('Somebody has to translate', ['Nobody writes the instructions of the processor by hand. You write text, and a program translates it. A **compiler** does it beforehand, all at once. An **interpreter** reads the text and does what it says right away.', 'Both begin the same way: cut the text into words, then build a tree. `2 + 3 * 4` becomes a plus with a 2 on one side and a times on the other. So the times comes first, without any brackets.'], { f: 'flow', h: 50, nodes: [['src', '2 + 3 * 4', 18, 8], ['plus', '+', 70, 8], ['two', '2', 54, 26], ['mul', '*', 84, 26], ['three', '3', 74, 43], ['four', '4', 94, 43]], hops: [['src', 'plus', 'The text is cut into words: `2`, `+`, `3`, `*`, `4`. The plus is on top, because it is done last.'], ['plus', 'two', 'On its left stands the 2.'], ['plus', 'mul', 'On its right is not a number but another calculation.'], ['mul', 'three', 'That one needs a 3'], ['mul', 'four', 'and a 4. So 12 comes first, and then 14.']] }),
      order('compile'),
    ], ['Text, words, tree, types, instructions: every language does it in this order.', 'A syntax error means that no tree could be built. A type error means that the tree makes no sense.', 'Compiled: Go, Rust, C. Half and half: Java, C#. Translated while running: JavaScript, Python, PHP.']),
    chip('variables', 'Names for values', 'Variables and types', [
      say('A label on a box', ['A **variable** is a name for a place in memory. `goods = price * pieces` works out the right side first and then puts the result into the box named goods.', 'Every value has a **type**: a number, a text, yes or no. The type says what you can do with it. "2" + "2" is "22", but 2 + 2 is 4.'], { f: 'code', id: 'total' }),
      trace('total'),
      fix('total', 0),
      fix('total', 2),
    ], ['The right side is worked out first, then stored under the name on the left.', 'A type says which values are allowed and what you can do with them.', 'Money is counted in whole centavos, not in fractions: 0.1 + 0.2 is not exactly 0.3 in a computer.']),
    chip('conditions', 'Decisions', 'if, else, and, or', [
      say('Only one road is taken', ['An **if** asks a question that is true or false. If it is true, the program goes inside, otherwise it goes past.', 'The order matters: the first one that fits wins. And watch the edges. Is it "more than 500", or "500 or more"?'], { f: 'code', id: 'delivery' }),
      trace('delivery'),
      fix('delivery', 0),
      fix('discount', 0),
    ], ['`and` needs both to be true, `or` needs one.', 'and is worked out before or. If you are not sure, use brackets.', 'Test the edges: 499, 500 and 501.']),
    chip('loops', 'Again and again', 'for and while', [
      say('Do it for each one', ['A **loop** repeats its inside. A for loop knows how often. A while loop goes on as long as its question is true.', 'Places in a list are counted from **0**. A list with 3 things has the places 0, 1 and 2. Going one too far is the most famous bug there is.'], { f: 'code', id: 'sum' }),
      trace('sum'),
      fix('sum', 2),
      fix('savings', 0),
      build('cheapest'),
    ], ['Lists start at place 0 and end at length minus 1.', 'Something inside a while loop has to bring it closer to its end.', 'Start a "best so far" with something from the list, not with 0.']),
    chip('functions', 'Functions', 'Small machines with a name', [
      say('Give it something, get something back', ['A **function** is a piece of program with a name. You hand in values, it does its work and **returns** a result.', 'You can use it without knowing how it works inside. That is the most important idea in all of programming: hide the how, show the what.'], { f: 'code', id: 'square' }),
      trace('square'),
      fix('square', 1),
    ], ['Input goes in through parameters, the result comes out through return.', 'A good function does one thing, and its name says which.', 'If a function changes something outside of itself, that is called a side effect. Keep those few and visible.']),
    chip('stack', 'The call stack', 'Who called whom', [
      say('A pile of unfinished work', ['When a function calls another one, it has to wait. Its values are kept in a **frame**, and the frames are piled up. The one on top is working, and the others wait below.', 'A function may even call itself. That is **recursion**. It needs a smallest case that answers without asking again.'], { f: 'code', id: 'factorial' }),
      lab('callStack'),
      fix('factorial', 0),
    ], ['Each call puts a frame on the stack, each return takes one off.', 'Recursion needs a smallest case, and every call has to come closer to it.', 'An error message with a "stack trace" is this pile, printed from top to bottom.']),
    chip('memory', 'Memory', 'Stack, heap and pointers', [
      say('Two kinds of places', ['Small values live in the frame of their function, on the **stack**. They vanish when the function returns.', 'Lists and objects live on the **heap**. The variable only holds their **address**. So two names can lead to the same list.']),
      lab('pointers'),
      say('Who cleans up?', ['Things on the heap have to be freed when nobody needs them. In C you do it yourself. Java, JavaScript, Python, Go and C# have a **garbage collector** that looks for things that nobody points to any more.', 'If you keep pointing to things that you do not need, it can never clean up. That is a **memory leak**: a list that only ever grows, until the server falls over at 3 AM.']),
    ], ['A variable for a list holds an address, not the list.', 'Passing a list to a function lets that function change it.', 'A garbage collector frees what nobody can reach any more.']),
    chip('virtual', 'Virtual memory', 'Everyone has an address 0', [
      say('A numbering of its own for everyone', ['Two programs can both use address 7,340 and never get in each other\'s way. The address is only a private one. The system keeps a **page table** for every program, which says where each piece of 4,096 bytes really is.', 'That gives you three things at once: programs cannot read each other\'s memory, a program can have more memory than there is, and a shared library only has to be there once.'], { f: 'table', cols: ['Page of the app', 'Real place'], rows: [['0', 'frame 811'], ['1', 'on the disk'], ['2', 'frame 97'], ['3', 'not allowed']], caption: 'Touch page 1, and the system loads it. Touch page 3, and the system stops your program: segmentation fault.' }),
      order('boot'),
      trace('lru'),
    ], ['Every program sees its own addresses. The page table translates them.', 'A page that is missing is loaded from the disk: page fault.', 'If memory is full, a page that was not used for a long time has to go.', 'In a container with too little memory, the system kills the program instead: OOM killed, exit code 137.']),
    chip('speed', 'How fast is what?', 'Nanoseconds to milliseconds', [
      say('The distances are enormous', ['The processor is fast. Everything it has to wait for is slow. Memory is a hundred times slower than the cache in the processor, an SSD hundreds of times slower than memory, and the network slower still.', 'Backend work is mostly waiting. So the question is rarely "how do I calculate faster?" and nearly always "how do I wait less often?"'], { f: 'bars', log: true, items: [['Another continent and back', 150_000_000, '150 ms'], ['Same data center and back', 500_000, '0.5 ms'], ['Read from an SSD', 80_000, '0.08 ms'], ['Read from memory', 100, '100 ns'], ['Cache of the processor', 1, '1 ns']] }),
      sort('scale'),
    ], ['Rough numbers are enough, but you should know them by heart.', 'A trip over the network costs as much as thousands of reads from memory.', 'So: fewer trips, bigger bites, and keep things close.'], [['Processor cache', '1 ns'], ['Memory', '100 ns'], ['SSD', '20 to 100 µs'], ['Same data center', '0.5 ms'], ['Other continent', '150 ms']]),
    chip('os', 'Processes and threads', 'Who shares the processor', [
      say('A landlord for programs', ['The **operating system** starts programs and keeps them apart. Each running program is a **process** with memory of its own. If one crashes, the others go on.', 'Inside a process there can be several **threads**. They share the memory. That is fast, and it is dangerous. More about that on the board about doing things at once.']),
      lab('scheduler'),
      say('What a server is', ['A **server** is a process that waits. It has asked the system for a **port**, a numbered door, and sleeps until somebody knocks. Then it wakes up, answers, and sleeps again.', 'Port 443 is for HTTPS, 80 for HTTP, 5432 is the usual one for PostgreSQL. Two processes cannot have the same door: "address already in use" means exactly that.']),
    ], ['A process has its own memory, threads share it.', 'One core does one thing at a time and switches quickly.', 'A server is a process that listens at a port.'], [['HTTPS', 'port 443'], ['HTTP', 'port 80'], ['PostgreSQL', 'port 5432'], ['Redis', 'port 6379'], ['MongoDB', 'port 27017']]),
    boss('boss-int', 'Outage: the number that ran out', 'All orders fail since 9:12', [say('Your phone rings', ['Every board ends with an outage. All of them are modelled on things that really happened to big companies.', 'You have tools to look around, and things that you can do. Both cost minutes. So think first: what could it be, and which tool would show it?', 'Hint for this one: you have already met everything that you need.']), outage('int32')], ['A 32-bit number ends at 2,147,483,647.', 'If you change the type of a key, change everything that points to it.']),
  ],
};
