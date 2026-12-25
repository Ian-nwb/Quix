import { boss, chip, lab, order, outage, race, say, sort, type Board } from '../types.ts';

export const ARCHITECTURE_BOARD: Board = {
  id: 'architecture',
  title: 'Architecture',
  sub: 'Cutting systems apart and putting them together',
  mask: ['#46530d', '#333c12'],
  chips: [
    chip('coupling', 'What sticks together', 'Coupling and cohesion', [
      say('How many places do you have to touch?', ['Good architecture is not a nice drawing. It shows on the day when something changes: do you touch one file, or twelve?', 'What changes together belongs **together** (cohesion). What changes for different reasons should know **little** of each other (loose coupling). Nearly every rule of good design is a version of these two sentences.']),
      sort('coupling'),
    ], ['High cohesion inside, loose coupling outside.', 'Ask of each module: for what reason would it change? If there are three answers, it is three modules.', 'A shared database is the tightest knot of all.']),
    chip('ports', 'A border around your rules', 'Ports and adapters', [
      say('The core does not know who is calling', ['Your most valuable code are the **rules**: what an order costs, when it can be cancelled. They should not depend on Express, on PostgreSQL or on a payment company, because those will change.', 'So the core only says what it needs: "somebody who can save orders". That is a **port**. An **adapter** plugs in: PostgreSQL in production, a simple list in the test.'], { f: 'layers', items: [['Outside: adapters', 'HTTP controller, queue reader, PostgreSQL repository, payment client. All of them know the core. The core knows none of them.'], ['Ports', 'Interfaces in the words of the core: OrderStore.save(order), Payment.charge(amount).'], ['Core', 'Entities and rules. No import of a framework, no SQL. It can be tested in milliseconds.']] }),
      sort('bridge'),
      sort('layers'),
    ], ['Dependencies point inwards, always.', 'Dependency injection: you are handed what you need, instead of making it yourself.', 'Hexagonal, onion, clean architecture: three names for the same idea.', 'For a small CRUD app this is too much. Controller, service, repository is enough there.']),
    chip('states', 'What is allowed when?', 'State machines', [
      say('An order has a life', ['new, paid, packed, shipped, delivered. Not every step is possible at every time. If you check that with loose ifs, sooner or later somebody will cancel a parcel that is already on the scooter.', 'So write it down **once**: which states there are, and which events lead from where to where.']),
      lab('states'),
    ], ['List the states and the allowed steps in one place.', 'One column with the state is better than five yes-or-no columns that contradict each other.', 'Changing it in the database: UPDATE … WHERE id = 7 AND state = \'packed\'.', 'Save every step with its time. Support will love you for it.']),
    chip('mono', 'One program or twenty?', 'Monolith and microservices', [
      say('The most expensive fashion in our trade', ['A **monolith** is one program with everything in it. That is not an insult. It is easy to start, easy to test, and one transaction covers everything.', '**Microservices** are small programs that talk over the network. Big teams can work independently with them. In exchange you get a distributed system, with everything that you have learned on the last few boards.'], { f: 'table', cols: ['', 'Monolith', 'Services'], rows: [['A call', 'nanoseconds', 'milliseconds, can fail'], ['Transaction', 'one', 'sagas'], ['Deploy', 'all together', 'each on its own'], ['Good for', 'up to a few dozen people', 'many teams']] }),
      sort('mono'),
    ], ['Begin with one program and clean modules. Cut out later what really needs it.', 'A service has its own data. If two share a database, they are one service in two pieces.', 'The structure of the software follows the structure of the teams (Conway).']),
    chip('events', 'Ask, or tell the world?', 'Events', [
      say('An order was placed', ['When you **call**, you say who has to do what, and wait. When you publish an **event**, you only say what has happened. Who cares about it, you do not even know.', 'That unties the services from each other. But now nobody sees the whole process in one place any more, and the truth arrives everywhere a little later.']),
      sort('events'),
      race('outbox'),
    ], ['A command: "send the mail". An event: "order was placed", always in the past.', 'Eventual consistency: for a moment the parts know different things.', 'Put what the receivers need into the event. Otherwise all of them ask back at once.', 'Give each event an ID, a time and a version.']),
    chip('saga', 'Book it, or undo it', 'Sagas', [
      say('A transaction over three services', ['Order, payment and delivery each have their own database. There is no common BEGIN and COMMIT. If the last step fails, you have to **make up for** the ones before.', 'Either one conductor tells everybody what to do (orchestration), or everyone listens to the events of the others (choreography).']),
      order('saga'),
    ], ['Every step needs a second one that makes up for it.', 'Undoing runs backwards, and has to be possible more than once.', 'With a conductor you see the state in one place. From three or four steps on, that is worth it.']),
    chip('contracts', 'What the others rely on', 'Contracts between teams', [
      say('A promise in writing', ['As soon as another team calls you, your API is a contract. Write it down in a form that machines can read: **OpenAPI** for REST, **Protobuf** for gRPC, a schema for events.', 'Then client code, documentation and tests can be made from it. And the build can tell you before the deploy that you are about to break somebody.']),
      sort('breaking'),
    ], ['Contract first, then the code. So both sides can start at the same time.', 'In Protobuf the numbers count, not the names. Never use a number again.', 'Contract tests: the caller writes down what it needs, and you check it with every build.']),
    chip('legacy', 'Something old in the cellar', 'Replacing it bit by bit', [
      say('Do not blow it up', ['There is something old everywhere, and it earns the money. The dream of building it all anew fails nearly always: while you are building, the old one goes on growing.', 'So build **around** it. Piece by piece, until nothing is left inside.']),
      order('strangler'),
    ], ['Small steps, each one useful on its own, each one with a way back.', 'Tests around the old behaviour first, even around its bugs.', 'An anti-corruption layer keeps the strange words of the old system out of your new one.']),
    boss('boss-mesh', 'Outage: too many friends', 'More servers, and everything is worse', [outage('mesh')], ['If everybody talks to everybody, each new one is a burden for all.', 'Look for hidden limits before they find you.']),
  ],
};
