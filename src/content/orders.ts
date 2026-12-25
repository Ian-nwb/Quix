import type { OrderTask } from '../engines/order.ts';

const s = (...x: [string, string][]) => x.map(([id, text]) => ({ id, text }));
const r = (a: string, b: string, or: string) => ({ a, b, or });

export const ORDERS: Record<string, OrderTask> = {
  https: {
    title: 'Before the first byte of your page',
    ask: 'You type https://suki.ph. Put the steps in the order in which they have to happen.',
    steps: s(['dns', 'Ask DNS for the IP address'], ['tcp', 'Open a TCP connection to that address'], ['hello', 'TLS: agree on how to encrypt'], ['cert', 'Check the certificate of the server'], ['key', 'Both work out the same secret key'], ['get', 'Send GET / through the encrypted line'], ['html', 'The server sends the page']),
    rules: [r('dns', 'tcp', 'Without an address there is nobody to connect to.'), r('tcp', 'hello', 'TLS runs inside a TCP connection. It has to be open first.'), r('hello', 'cert', 'The certificate comes with the answer to your hello.'), r('cert', 'get', 'You would send your data to somebody whose name you have not checked.'), r('hello', 'key', 'First they have to agree on the method.'), r('key', 'get', 'Without a key the request would travel in plain text.'), r('get', 'html', 'The server only answers when it is asked.')],
    end: 'Address, connection, encryption, and only then HTTP. HTTP/3 puts the middle steps together, over UDP, and saves a round trip. That is why it feels faster on a phone.',
  },
  middleware: {
    title: 'The hallway to your code',
    ask: 'Every request walks through these doors before it reaches your handler. In which order do you hang them?',
    steps: s(['id', 'Give the request a number and log it'], ['limit', 'Rate limit'], ['auth', 'Who is it? Check the token'], ['role', 'May this person do that?'], ['body', 'Read and validate the body'], ['handler', 'The handler does the work'], ['error', 'Turn any error into a clean answer']),
    rules: [r('id', 'limit', 'Requests that were turned away would never show up in the log. You would not see the attack.'), r('limit', 'auth', 'Checking a token costs something. A flood of wrong tokens would keep you busy.'), r('auth', 'role', 'You cannot ask what somebody may do before you know who it is.'), r('role', 'handler', 'A stranger would already have done the damage.'), r('body', 'handler', 'The handler would work with data that nobody has checked.'), r('auth', 'body', 'Strangers could make you read huge bodies.'), r('handler', 'error', 'It has to stand at the end, so that it catches what goes wrong before it.')],
    end: 'Cheap checks first, expensive ones later, and nobody gets to the handler unchecked. In Express the error handler is added last. In other frameworks it wraps around everything from the outside, and the idea is the same.',
  },
  expand: {
    title: 'Rename a column while people are shopping',
    ask: 'The column "phone" shall be called "mobile". The old version of your app keeps running while the new one starts. Nobody may notice.',
    steps: s(['add', 'Add the new, empty column "mobile"'], ['both', 'Deploy code that writes to both columns'], ['copy', 'Copy the old values over, in small batches'], ['read', 'Deploy code that reads "mobile"'], ['stop', 'Deploy code that no longer touches "phone"'], ['drop', 'Drop the column "phone"']),
    rules: [r('add', 'both', 'The code writes to a column that does not exist yet.'), r('both', 'copy', 'Values that change after the copy would only land in the old column and get lost.'), r('copy', 'read', 'The new code finds empty numbers.'), r('read', 'stop', 'The old code still reads "phone", and now nobody writes it any more.'), r('stop', 'drop', 'Running code still uses the column. Every request crashes.')],
    end: 'Expand, move, contract. Each step works with the version before and after it, so you can stop or go back at any time. It takes six small steps instead of one brave one, and nobody has to get up at night.',
  },
  release: {
    title: 'A quiet release',
    ask: 'New code should reach the customers without anybody holding their breath. What comes first?',
    steps: s(['test', 'Run the tests'], ['build', 'Build one image and give it a version'], ['staging', 'Start exactly this image on the test system'], ['migrate', 'Run the migration, one that the old code can live with'], ['canary', 'Give 5% of the customers the new version'], ['watch', 'Compare errors and waiting times'], ['all', 'Give it to everybody']),
    rules: [r('test', 'build', 'You would build and store something that is broken.'), r('build', 'staging', 'There is nothing to start yet.'), r('staging', 'canary', 'Your customers would be the first ones to try it.'), r('migrate', 'canary', 'The new code looks for columns that are not there.'), r('staging', 'migrate', 'You would change the real database before the image has run anywhere.'), r('canary', 'watch', 'There is nothing to compare yet.'), r('watch', 'all', 'If something is wrong, now everybody has it.')],
    end: 'The same image from the first test to the last customer. Never build it again in between, or you test one thing and ship another. And a way back is part of the plan.',
  },
  oauth: {
    title: 'Sign in with somebody else',
    ask: 'A customer taps "Sign in with Google". Your server must never see the Google password.',
    steps: s(['go', 'Send the browser to Google, with your app id and a random "state"'], ['login', 'The customer logs in there and agrees'], ['back', 'Google sends the browser back to you with a short code'], ['state', 'Check that "state" is the one you made'], ['swap', 'Your server swaps the code for tokens, using its secret'], ['verify', 'Check the signature of the ID token'], ['session', 'Start your own session']),
    rules: [r('go', 'login', 'The customer has to be at Google first.'), r('login', 'back', 'Google gives out a code only after a login.'), r('back', 'state', 'You have nothing to compare yet.'), r('state', 'swap', 'Somebody could slip you the code of a stranger. That is a CSRF attack.'), r('swap', 'verify', 'The token arrives only with the swap.'), r('verify', 'session', 'You would let in anybody who sends you a token that looks good.')],
    end: 'The code passes through the browser, the tokens do not. The code is worth nothing without your secret, or without the PKCE proof that apps on phones use. This is the authorization code flow.',
  },
  saga: {
    title: 'Book it, or undo it',
    ask: 'Order, payment and delivery live in three services, so there is no common transaction. The delivery fails. Put the steps and the undoing in order.',
    steps: s(['order', 'Create the order as "waiting"'], ['pay', 'Charge the customer'], ['ship', 'Book a rider: that fails'], ['refund', 'Give the money back'], ['cancel', 'Set the order to "cancelled"'], ['tell', 'Tell the customer']),
    rules: [r('order', 'pay', 'You would charge for something that is written down nowhere.'), r('pay', 'ship', 'A rider would drive for an order that was never paid.'), r('ship', 'refund', 'Nothing has failed yet.'), r('refund', 'cancel', 'Undo it backwards. If you stop after "cancelled", the money is still gone.'), r('cancel', 'tell', 'You would promise something that is not done yet.')],
    end: 'A saga is a chain of small transactions, and each has a second one that makes up for it. Undoing runs backwards. It is not the same as "it never happened": the customer sees a charge and a refund.',
  },
  incident: {
    title: 'It is 3 AM and the phone rings',
    ask: 'The store is down. In which order do you act?',
    steps: s(['see', 'Look: who is affected, and since when?'], ['say', 'Tell people that you are on it'], ['change', 'What changed right before that?'], ['stop', 'Stop the pain: roll back or switch it off'], ['check', 'Check that it really is better'], ['cause', 'Find the root cause'], ['write', 'Write down what happened, without blaming anybody']),
    rules: [r('see', 'say', 'You do not know yet what to say.'), r('see', 'stop', 'You would repair something without knowing what is broken.'), r('change', 'stop', 'You do not know yet what to roll back.'), r('stop', 'check', 'There is nothing to check yet.'), r('stop', 'cause', 'Customers wait while you do research. First stop the bleeding.'), r('say', 'stop', 'Ten people try to find out on their own, and three of them change something.'), r('cause', 'write', 'The most important page would be empty.'), r('check', 'write', 'It may not even be over.')],
    end: 'First stop the pain, then understand it. Most outages begin with a change, so ask for that first. And the report asks "what made this possible?", not "who was it?", or next time nobody will tell you the truth.',
  },
  request: {
    title: 'The life of a request',
    ask: 'POST /orders arrives. Follow it through a well-built backend.',
    steps: s(['route', 'The router finds the right controller'], ['dto', 'The controller checks the input'], ['service', 'The service applies the business rules'], ['begin', 'The service opens a transaction'], ['repo', 'The repository runs the SQL'], ['commit', 'The transaction is committed'], ['event', 'The event "order created" goes out'], ['answer', 'The controller answers with 201']),
    rules: [r('route', 'dto', 'Nobody knows yet which input is expected.'), r('dto', 'service', 'The rules would have to deal with garbage.'), r('service', 'begin', 'A transaction holds a connection. Open it as late as you can.'), r('begin', 'repo', 'Half of the SQL would be saved if something goes wrong.'), r('repo', 'commit', 'There is nothing to commit yet.'), r('commit', 'event', 'Others would hear about an order that may still be rolled back.'), r('commit', 'answer', 'You would promise the customer something that is not safe yet.')],
    end: 'Controller, service, repository: each only talks to the next one. The controller knows HTTP, the service knows the business, the repository knows SQL. If you change the database, two of the three do not notice.',
  },
  docker: {
    title: 'An image that builds fast',
    ask: 'Docker keeps each step, and starts again from the first one that changed. Your code changes all day, the packages hardly ever.',
    steps: s(['from', 'FROM node:24-slim'], ['dir', 'WORKDIR /app'], ['lock', 'COPY package.json package-lock.json ./'], ['install', 'RUN npm ci'], ['code', 'COPY . .'], ['user', 'USER node'], ['cmd', 'CMD ["node", "server.js"]']),
    rules: [r('from', 'dir', 'There is no system yet in which a folder could be.'), r('dir', 'lock', 'The files would land somewhere in the root.'), r('lock', 'install', 'npm does not know yet what to install.'), r('install', 'code', 'Every changed letter in your code would install all packages again.'), r('code', 'user', 'After USER you may no longer write the files.'), r('user', 'cmd', 'The server would run as root.')],
    end: 'What changes rarely goes to the top. So a normal build only repeats the last steps and takes seconds. And the program does not run as root, so somebody who breaks in is not the boss at once.',
  },
  tdd: {
    title: 'A test that means something',
    ask: 'Put the lines of this test in order. It checks that nobody can buy what is sold out.',
    steps: s(['db', 'Start with an empty database'], ['stock', 'Put in a product with stock 0'], ['act', 'POST /orders for this product'], ['code', 'Expect the answer 409'], ['none', 'Expect that no order was saved'], ['clean', 'Throw the database away']),
    rules: [r('db', 'stock', 'What the last test left behind would still be in there.'), r('stock', 'act', 'The product does not exist yet, so you would get a 404.'), r('act', 'code', 'There is no answer yet.'), r('act', 'none', 'Of course there is no order. Nobody has ordered yet, so this would always pass.'), r('code', 'clean', 'You are not done looking.'), r('none', 'clean', 'You are not done looking.')],
    end: 'Arrange, act, assert. And check the effect as well as the answer: a server can say 409 and still save the order.',
  },
};
