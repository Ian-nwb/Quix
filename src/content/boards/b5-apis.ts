import { boss, build, chip, dial, fix, gate, lab, order, outage, say, sort, type Board } from '../types.ts';

export const API_BOARD: Board = {
  id: 'apis',
  title: 'Backend APIs',
  sub: 'Doors that others can rely on',
  mask: ['#573299', '#38266c'],
  chips: [
    chip('request', 'The life of a request', 'From the door to the database and back', [
      say('One way in, one way out', ['A **backend** is the part of an app that you do not see: a program on a server that takes requests, checks them, does something, and answers. The list of things that others may ask it for is its **API**. Whatever the language or the framework: the stations are always the same.', 'Whoever knows them can find their way in any strange project within an hour. Just follow one request.']),
      order('request'),
      say('Three rooms', ['The **controller** speaks HTTP: it reads the request and writes the answer. The **service** knows the rules of the business. The **repository** speaks to the database.', 'No room does the work of another. Then you can test the rules without HTTP and without a database, and change one room without touching the others.'], { f: 'layers', items: [['Controller', 'Reads path, query and body. Checks the shape. Calls the service. Turns the result into a status code and JSON. No rules, no SQL.'], ['Service', 'Free delivery from 500. No order without stock. What belongs into one transaction. Knows nothing about HTTP or SQL.'], ['Repository', 'findById, save, listByCustomer. The only place that speaks SQL, the language of databases. Gives back objects, not rows.'], ['Database', 'Guards the truth with keys, constraints and transactions, even if the code above has a bug.']] }),
      sort('layers'),
    ], ['Controller, service, repository: from the outside to the inside.', 'The inner rooms do not know the outer ones.', 'Follow one request from the route to the query, and you know the project.']),
    chip('middleware', 'The hallway', 'Middleware', [
      say('Things that every request needs', ['The function that finally does the work for one route is called its **handler**. Logging, limits, login: you do not want to write that into each of them. **Middleware** is a function that stands in between. It can look at the request, stop it, or let it go on to the next one.', 'So the order is everything. What stands first runs first.'], { f: 'read', lines: [['app.use(requestId)', 'Gives the request a number, so that you find all of its log lines later.'], ['app.use(rateLimit)', 'Turns away whoever knocks too often, before anything expensive happens.'], ['app.use(auth)', 'Finds out who it is, or stops with a 401.'], ['app.use("/orders", orders)', 'Only now does your own code begin.'], ['app.use(onError)', 'Catches what went wrong before it. That is why it stands at the end.']] }),
      order('middleware'),
    ], ['Each one either answers or passes on. If it does neither, the request hangs for ever.', 'Cheap checks first, expensive ones later.', 'One place for errors: details into the log, a short message to the outside.']),
    chip('shape', 'Good names, good answers', 'Designing an API', [
      say('Things, not actions', ['Name things: `/orders`, `/orders/7`, `/orders/7/items`. What happens to them is said by the method. So not `/getOrder` and not `/deleteOrder?id=7`.', 'Always answer in the same shape, especially with errors. Whoever uses your API should have to learn it only once.'], { f: 'read', lines: [['HTTP/1.1 422 Unprocessable Content', 'The code says what kind of problem it is.'], ['content-type: application/problem+json', 'There is a standard for errors, RFC 9457. So you do not have to invent your own.'], ['{', ''], ['  "type": "/problems/out-of-stock",', 'A fixed name for this kind of error. Programs can rely on it, even if the text changes.'], ['  "title": "Not enough in stock",', 'For people.'], ['  "detail": "3 left, you want 5",', 'What exactly happened this time.'], ['  "requestId": "c81f"', 'The number from the log. Support will be very grateful.'], ['}', '']] }),
      sort('rest'),
      sort('style'),
    ], ['Nouns in the path, the verb is the method.', 'The plural for collections: /orders, /orders/7.', 'The same error format everywhere, with a fixed code, a text and the request number.', 'Times as ISO 8601 in UTC, money in the smallest unit.']),
    chip('validate', 'Do not believe a word', 'Checking input', [
      say('At the door, and once more', ['Everything that comes from outside can be wrong, missing, or meant badly: the body, the path, the headers, the file name. Check it **at the door** and turn it into a type that you can trust from then on.', 'Then the rest of your code does not need any "if it is there". And only take the fields that you know. Otherwise somebody sends along `"role": "admin"`.']),
      gate('gate3'),
      sort('threat'),
    ], ['Check type, length, range and format. Say all errors at once, not one after the other.', 'Take known fields only. Taking over everything is called mass assignment.', 'Queries always with parameters, never by gluing text together.', 'The check in the browser is only for comfort. The one that counts is on the server.']),
    chip('paging', 'Page by page', 'Offset and cursor', [
      say('Never send everything', ['Today there are 20 orders, next year there are 2 million. A list without a limit is a time bomb. So give out pages.', '**Offset**: "skip 40, give me 20". Simple, but the database really reads the 40 and throws them away. With page 5,000 that hurts. **Cursor**: "give me 20 after order 812". That is always fast, and nothing moves if a new one comes in between.'], { f: 'code', id: 'skip' }),
      fix('pages', 0),
      fix('skip', 0),
    ], ['Always a limit, and a largest limit as well.', 'Offset: page numbers are possible, but slow at the end, and rows can appear twice.', 'Cursor: always fast, but only forward and back.', 'WHERE id > last ORDER BY id LIMIT 20 needs an index on id.']),
    chip('idem', 'Charge only once', 'Idempotency keys', [
      say('The answer got lost', ['The customer pays, the money is taken, and then the connection breaks. The app does not know whether it worked, and tries again. Without protection the customer pays twice.', 'So the app makes up a number for this one payment, the **idempotency key**, and sends it along with every attempt. The server remembers it, together with the answer.']),
      lab('idempotency'),
    ], ['The client makes the key, once per action, not once per attempt.', 'The server saves the key and the answer together with the payment: all of it, or nothing.', 'The same key with another body is an error.', 'Keep the keys for a day or so.']),
    chip('versions', 'Do not break the others', 'Versions', [
      say('You cannot update their phones', ['As soon as somebody uses your API, you have given a promise. An old app does not know that you have changed something, and it cannot be called back.', 'So: **add** instead of change. If that is not possible, offer the new one next to the old one, and take your time.']),
      sort('breaking'),
    ], ['Adding a field: fine. Removing or renaming one: not.', 'Be generous with what you accept, strict with what you send.', 'Say until when the old version lives, and look in the logs whether anybody still uses it.']),
    chip('limits', 'Not all at once', 'Rate limiting', [
      say('A bucket full of tokens', ['Everybody gets a **bucket** with a few tokens. A request costs one, and every second a new one drops in. So a short rush is fine, but nobody can take more for long than what drops in.', 'If the bucket is empty: **429**, and say in Retry-After when to come back.']),
      lab('bucket'),
      fix('bucket', 0),
      fix('window429', 0),
    ], ['Per user or API key. Per address only for strangers, because a whole school may share one.', 'If you have several servers, they have to count together, for example in Redis.', 'Answer 429 with Retry-After.', 'Stricter limits for login and password reset.']),
    chip('passwords', 'Keeping passwords', 'Slow on purpose', [
      say('Assume that the table gets stolen', ['Someday somebody may read your users table. So never keep the password, only a **hash** from which it cannot be worked out. To compare, hash what was typed and look whether it is the same.', 'A thief will try billions of passwords. So the hash has to be slow. And every password gets its own bit of chance added, the **salt**, so that two equal passwords do not look equal.']),
      dial('bcrypt'),
      sort('crypto'),
    ], ['Argon2id, scrypt or bcrypt. Never MD5 or SHA-256 alone.', 'The salt is stored next to the hash. It is not a secret.', 'Say "name or password is wrong", not which of the two.', 'bcrypt only looks at the first 72 bytes.']),
    chip('jwt', 'Tokens', 'JWT', [
      say('A letter with a seal', ['A **JWT** says who you are and what you may do, and it is signed. The server does not have to look anything up, it only checks the seal. That is handy if many services have to know who is calling.', 'The price: you cannot take it back. Whoever steals it can use it until it runs out.'], { f: 'read', lines: [['eyJhbGciOiJIUzI1NiJ9', 'The header, as Base64: `{"alg":"HS256"}`. Everybody can read it.'], ['.eyJzdWIiOjcsInJvbGUiOiJjdXN0b21lciJ9', 'The payload: `{"sub":7,"role":"customer"}`. Everybody can read this one, too. So no secrets in here.'], ['.JJ297ATm1nTcFHRRPovLqVSrVs_Rg9bhmPMuWs1NyHY', 'The signature. Change one letter before it, and it no longer fits. Only the server knows the key.']] }),
      lab('jwt'),
    ], ['Signed, not encrypted. Anybody can read what is inside.', 'Check signature, time, issuer and audience. You decide on the algorithm, never the token.', 'Short life for the access token, about 15 minutes. A longer one for the refresh token, which you can block.', 'For a normal website a session cookie is simpler and safer.']),
    chip('oauth', 'Sign in with …', 'OAuth 2 and OpenID Connect', [
      say('A valet key', ['You want to let an app read your calendar, without giving it your Google password. **OAuth** is a key that only opens one door, and that you can take back. **OpenID Connect** puts a "this is Ana" on top of it.', 'The clever part: the app first only gets a short-lived **code** through the browser. The real token goes directly from server to server, where nobody is watching.']),
      order('oauth'),
    ], ['OAuth: what may this app do? OpenID Connect: who is this?', 'Always the authorization code flow, with PKCE.', 'state protects against forged answers. Redirect addresses are fixed beforehand.', 'Ask only for the rights that you need.']),
    chip('rights', 'And may you?', 'Authorization', [
      say('Number one on the list of holes', ['Ana is logged in and opens `/orders/812`. That works. Then she tries 813, and sees the order of somebody else. The login was right, but nobody asked **whose order** it is.', 'This is the most common hole in APIs of all. OWASP has it at place 1, as "broken object level authorization". So the question belongs right into the query: WHERE id = 813 AND customer_id = 7.']),
      gate('gate2'),
      gate('gate5'),
    ], ['Authentication: who are you? Authorization: may you do that?', 'Check it for every single thing, not only at the menu.', 'For things that belong to others, 404 is often better than 403. It does not give away that they exist.', 'Everything is forbidden, unless it is allowed.']),
    chip('jobs', 'This takes a while', 'Long work', [
      say('Do not let them wait', ['Making a report takes two minutes. Nobody keeps a request open that long, and every proxy in between gives up earlier. So accept the job, answer **202** at once with an address where the state can be seen, and do the work in the background.'], { f: 'flow', h: 50, nodes: [['c', 'Client', 14, 10], ['a', 'API', 54, 10], ['q', 'Queue', 90, 10], ['w', 'Worker', 90, 40]], hops: [['c', 'a', '`POST /reports`'], ['a', 'q', 'Put the job into the line.'], ['a', 'c', '`202 Accepted`, `Location: /jobs/55`. That took 20 ms.'], ['q', 'w', 'A worker takes it as soon as it is free.'], ['c', 'a', '`GET /jobs/55` now and then: "running, 40%". At the end it says where the report lies.']] }),
      order('webhook'),
    ], ['More than a second or two? Then 202 and a job.', 'Give every job a state: waiting, running, done, failed.', 'Whoever does not want to ask again and again gets a webhook. Signed, and with an ID.']),
    chip('apitests', 'Does it do what you think?', 'Tests', [
      say('Fast ones, and a few big ones', ['A **unit test** checks one function in a millisecond. An **integration test** starts the API with a real database. An **end-to-end test** clicks through the whole thing.', 'Most bugs in backends sit between the parts: a wrong query, a missing constraint, a forgotten transaction. So the ones in the middle are worth the most here.']),
      order('tdd'),
      sort('tests'),
      build('pages'),
    ], ['Arrange, act, assert.', 'Test against the real kind of database, in a container. Another one behaves differently.', 'A test that never fails is worth nothing. Break the code once, and look whether it notices.', 'Test the unhappy ways: not logged in, not yours, not there, twice.']),
    boss('boss-loop', 'Outage: we are attacking ourselves', 'Forty times the normal traffic', [outage('loopui')], ['Every API needs limits, for friends as well.', 'A retry without a pause is an attack.']),
  ],
};
