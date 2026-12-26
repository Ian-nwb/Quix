import { boss, chip, fix, index, outage, race, say, sql, system, trace, type Board, type Step } from '../types.ts';
import type { Topic } from '../interview/index.ts';

const ask = (n: number, ...topics: Topic[]): Step => ({ t: 'ask', topics, n });

export const INTERVIEW_BOARD: Board = {
  id: 'interview',
  title: 'The interview',
  sub: 'Everything that you know, said out loud',
  mask: ['#1e2230', '#141722'],
  chips: [
    chip('iv-talk', 'Talk while you think', 'How an interview works', [
      say('They cannot hear you think', ['Most people know more than they say. An interviewer can only write down what was **said**. So this board has no choices to tap. You get a question, you answer it aloud, and after that you tick which points you have really mentioned.', 'It feels silly for the first five minutes. Do it all the same. What you have said aloud once, you find again when you are nervous.'], { f: 'layers', items: [['Short answer first', 'One sentence that really answers the question. "An index is a sorted copy of a column, so that the database can jump instead of read."'], ['Then why, or how', 'Two or three sentences with the most important points.'], ['An example of your own', '"In my attendance system the list of a month took four seconds. After an index on student and day it was 20 milliseconds."'], ['The other side', 'What does it cost? When would you not do it? This is what separates good answers from learned ones.'], ['If you do not know', '"I have not used that. I would guess …, because …" That is a good answer. Bluffing is not.']] }),
      ask(2, 'you'),
    ], ['Answer first, then explain.', 'Every "it depends" needs an "on what".', 'Two minutes, then stop. They will ask if they want more.', 'You may think for a moment. Say that you are thinking.']),
    chip('iv-cs', 'Round 1: the basics', 'Data structures, memory, algorithms', [ask(3, 'cs')], ['Name the price of everything: time, memory, or complexity.', 'Draw it, if there is something to draw on.']),
    chip('iv-net', 'Round 2: the web', 'HTTP, TCP, status codes', [ask(3, 'net')], ['"What happens when you type an address?" comes up all the time. Have a version of one minute and one of five.']),
    chip('iv-api', 'Round 3: APIs', 'Design, login, security', [ask(3, 'api')], ['Security questions: say what the attack is, then what really stops it.']),
    chip('iv-db', 'Round 4: databases', 'Questions and a query', [ask(3, 'db'), sql('left'), index('range')], ['With each query say aloud what you want: from which tables, which rows, which piles.', 'Ask about the size of the tables. It changes the answer.']),
    chip('iv-cache', 'Round 5: under load', 'Caches, queues, scaling', [ask(2, 'cache'), ask(3, 'scale'), race('lastItem')], ['Say what happens when a part is down, before they ask.', 'Numbers make a good impression: requests per second, milliseconds, how busy.']),
    chip('iv-code', 'Round 6: read this code', 'Live, with the clock running', [
      say('Do not touch anything yet', ['You get code with a bug in it. The usual mistake is to start changing things at once. Better: say aloud what the code **should** do. Then go through it with a tiny example. Only then point at the line.', 'Say what you see, even if it is small. "I am checking the edges now: what happens with an empty list?"'], { f: 'layers', items: [['1. Ask', 'What comes in, what goes out? How big can it get? Can it be empty?'], ['2. Example', 'Take three elements and go through it.'], ['3. Edges', 'Empty, one element, all the same, sorted already.'], ['4. Say how expensive it is', '"One pass, so O(n), and a set of the same size."'], ['5. How would you test it?', 'Name three cases.']] }),
      trace('find'),
      fix('twoSum'),
      fix('window'),
      fix('mergeLists'),
    ], ['Explain, example, edges, cost, tests.', 'A small thing that works beats a clever thing that is half finished.']),
    chip('iv-craft', 'Round 7: good code', 'Objects, patterns, reviews', [ask(3, 'code')], ['Always with an example from your own work. Definitions can be looked up.', 'Say what it cost, too. Every pattern has a price.']),
    chip('iv-design', 'Round 8: design it', '45 minutes, one big question', [
      say('Do not draw a box in the first five minutes', ['"Design a link shortener." If you begin with "I would take Kafka", you have already lost points. First find out **what** they want. Then calculate how big it gets. Then a simple version that works. And only then look for the place where it breaks.'], { f: 'layers', items: [['5 minutes: what exactly?', 'Who uses it, for what? What is not part of it? How many, how fast, what must never happen?'], ['5 minutes: how much?', 'Requests per second, reads against writes, storage for a year.'], ['10 minutes: the simplest version', 'API with two or three endpoints, tables, a drawing with few boxes. Follow one request through it.'], ['20 minutes: where does it break?', 'The narrowest place first. Cache, copies, queue, shards. Say what each one costs.'], ['5 minutes: what if?', 'A box dies. Ten times as many people. How do you notice that something is wrong?']] }),
      ask(2, 'design'),
      system('links'),
      ask(1, 'design'),
    ], ['Questions, numbers, simple version, narrowest place, failures.', 'There is no right answer, only reasons.', 'Name what you leave out on purpose.']),
    chip('iv-link', 'Round 9: other systems', 'Integration', [ask(3, 'link'), race('hooks')], ['A timeout is not a "no". Say what you do when you do not know what has happened.', 'Everything can come twice, late, or not at all. If you mention that by yourself, you have won.']),
    chip('iv-ai', 'Round 10: AI', 'Language models in a backend', [ask(3, 'ai')], ['Nobody expects that you can train a model. But they want to know what you do when it is wrong.', 'Say when you would not use one.']),
    chip('iv-ops', 'Round 11: on call', 'It is broken, what now?', [ask(3, 'ops'), outage('poolout')], ['First stop the pain, then look for the cause.', 'Think aloud: what do I suspect, and how do I check it?']),
    chip('iv-lang', 'Round 12: your tools', 'Your language and your framework', [ask(3, 'lang'), ask(2, 'frame')], ['Know the one big trap of your language, and how to avoid it.', 'Know what your framework does for you, and how you would do it without.']),
    chip('iv-you', 'Round 13: you', 'Stories from your own work', [
      say('Prepare five stories', ['"Tell me about a conflict." "About a mistake." "About something you are proud of." Nobody can make that up on the spot. So write down five true stories beforehand. They fit nearly every question.', 'Tell them in four steps, and say **I**, not only we.'], { f: 'layers', items: [['Situation', 'Where, when, who. Two sentences at most.'], ['Task', 'What was your part in it?'], ['Action', 'What did you do? This is the longest part.'], ['Result', 'What came out of it? A number, if you have one. And what did you learn?']] }),
      ask(4, 'you'),
    ], ['Situation, task, action, result.', 'True stories only. They will ask for details.', 'Have three questions of your own ready.']),
    boss('iv-real', 'The real thing', 'A whole interview in one go', [
      say('Take half an hour', ['Put the phone in front of you and sit down as if it were real. Speak aloud. There is no hint that you would not get from an interviewer, either.', 'At the end you get to see what they would have written down.']),
      ask(1, 'you'),
      ask(3, 'cs', 'net', 'api'),
      fix('firstUnique'),
      ask(1, 'code'),
      ask(2, 'db', 'cache'),
      sql('having'),
      ask(2, 'design', 'scale'),
      system('hot'),
      ask(1, 'link', 'ai'),
      outage('stats'),
      ask(2, 'lang', 'frame'),
      ask(1, 'you'),
      { t: 'report' },
    ], ['Come back to this one. The questions are different each time, and the ones that went badly come first.']),
  ],
};
