import { boss, chip, gate, lab, order, outage, say, sort, type Board } from '../types.ts';

export const NETWORK_BOARD: Board = {
  id: 'network',
  title: 'The network',
  sub: 'How a request finds its way',
  mask: ['#0a6575', '#0c4552'],
  chips: [
    chip('layers', 'Letters in envelopes', 'The layers of the net', [
      say('Everything is cut into pieces', ['Your message is cut into **packets** of about 1,500 bytes. Each gets an address and is sent off on its own. On the way every router looks at the address and passes it on to a neighbour that is closer to the goal.', 'Each layer adds its own envelope. The inner ones do not care how the outer ones work.'], { f: 'flow', h: 34, nodes: [['app', 'You', 8, 12], ['r1', 'Router', 32, 12], ['r2', 'Router', 60, 12], ['srv', 'Server', 90, 12]], hops: [['app', 'r1', 'Your phone puts the packet on the wifi. The envelope says: to the router. Inside it says: to 104.26.3.11.'], ['r1', 'r2', 'The router throws the outer envelope away, reads the IP address, and puts it into a new one for the next hop.'], ['r2', 'srv', 'After 10 to 20 hops it arrives. The port number says which program it is for.'], ['srv', 'app', 'The answer comes back the same way, or a completely different one.']] }),
      sort('netlayers'),
    ], ['The IP address finds the machine, the port finds the program.', 'Packets can get lost, come twice, or in the wrong order. That is normal.', 'Addresses like 10.x, 172.16.x to 172.31.x and 192.168.x are private. The internet does not know them.'], [['IPv4', '4 bytes, about 4 billion addresses'], ['IPv6', '16 bytes'], ['One packet', 'about 1,500 bytes']]),
    chip('dns', 'Names for addresses', 'DNS', [
      say('The phone book of the internet', ['People remember suki.ph, machines need 104.26.3.11. **DNS** translates. No single server knows everything. Each one only knows who knows more.', 'Every answer comes with a time it may be kept, the **TTL**. That makes it fast, and it is the reason why a change takes a while until everybody has noticed.']),
      lab('dns'),
    ], ['Root, then .ph, then suki.ph. Each one points to the next.', 'A is an IPv4 address, AAAA an IPv6 address, CNAME another name, MX the mail server, TXT any text.', 'Lower the TTL the day before you move, not on the day itself.'], [['A', 'name to IPv4'], ['AAAA', 'name to IPv6'], ['CNAME', 'name to name'], ['MX', 'mail server'], ['TXT', 'text, for proofs']]),
    chip('tcp', 'Did you get that?', 'TCP and UDP', [
      say('A reliable line over an unreliable net', ['Packets get lost. **TCP** numbers them, waits for a confirmation, and sends again whatever is missing. Before that both sides say hello: SYN, SYN-ACK, ACK.', '**UDP** does none of it: send and forget. For a video call that is better. A picture that comes too late is of no use to anybody.']),
      lab('tcp'),
    ], ['Opening a connection costs one round trip before anything useful happens. So keep it open and use it again.', 'TCP gives you a stream of bytes, not messages. Where one ends, you have to say yourself.', 'UDP: DNS, games, calls. HTTP/3 builds its own reliability on top of it.']),
    chip('http', 'HTTP is only text', 'Request and answer', [
      say('Read one', ['The one who asks is called the **client**, for example your browser or an app. The one who answers is the **server**. They talk in plain text, and the rules for it are called **HTTP**.', 'Tap the lines. The first one says what is wanted. Then come the headers, one piece of information per line, then an empty line, then the body.'], { f: 'read', lines: [['POST /orders HTTP/1.1', 'The **method** says what shall happen, the **path** says to what. GET reads, POST makes something new.'], ['Host: api.suki.ph', 'Several websites can live behind one address. This says which one is meant.'], ['Authorization: Bearer eyJhbGci…', 'Who I am. HTTP remembers nothing, so it has to be said every time.'], ['Content-Type: application/json', 'What the body is. **JSON** is data written as text: names and values in curly brackets, lists in square ones. Nearly every API speaks it.'], ['Accept: application/json', 'What I would like to get back.'], ['', 'An empty line. The headers end here.'], ['{ "product": 7, "qty": 2 }', 'The body. The server must not believe a word of it before it was checked.']] }),
      say('And the answer', ['Built the same way. Only that the first line now holds a **status code**. The first digit tells you nearly everything.'], { f: 'read', lines: [['HTTP/1.1 201 Created', '2 means it worked. **201** is even more exact: something new was made.'], ['Location: /orders/812', 'And this is where the new thing lives.'], ['Content-Type: application/json', 'JSON again.'], ['Cache-Control: no-store', 'Please do not keep a copy.'], ['', 'The empty line.'], ['{ "id": 812, "state": "new" }', 'The new order.']] }),
      gate('gate1'),
    ], ['HTTP remembers nothing. Every request has to bring everything along.', '2xx worked, 3xx look elsewhere, 4xx your mistake, 5xx our mistake.', 'HTTP/2 sends many requests at once over one connection. HTTP/3 does the same over UDP.']),
    chip('https', 'The lock in the browser', 'TLS and certificates', [
      say('Two promises', ['HTTPS is HTTP inside of **TLS**, and it promises two things. Nobody can read along or change anything. And you are really talking to suki.ph.', 'The second one is what the **certificate** is for. It says "this key belongs to suki.ph", signed by somebody that your browser trusts. The keys for the encryption are made fresh every time.']),
      order('https'),
      sort('crypto'),
    ], ['Without a valid certificate the best encryption is worthless. You might be talking to the thief.', 'Certificates run out. Renew them automatically and set an alarm two weeks before.', 'Often TLS ends at a server in front, the proxy. Behind it, plain HTTP runs inside your own net.']),
    chip('methods', 'What happens if I do it twice?', 'Safe and idempotent', [
      say('A promise about repeating', ['**Safe** means that nothing changes: GET. You may call it as often as you like.', '**Idempotent** means that twice has the same effect as once: PUT "the quantity is 3" and DELETE. But POST "one more order" is not. This matters because networks break off, and then you do not know whether it went through.'], { f: 'table', cols: ['Method', 'For', 'Safe', 'Twice is fine'], rows: [['GET', 'read', 'yes', 'yes'], ['POST', 'make new, start something', 'no', 'no'], ['PUT', 'replace completely', 'no', 'yes'], ['PATCH', 'change a part', 'no', 'not always'], ['DELETE', 'delete', 'no', 'yes']] }),
      sort('retry'),
      gate('gate2'),
    ], ['GET must never change anything. Browsers and search engines open links on their own.', 'After a broken connection you may only repeat what is idempotent.', '401: I do not know who you are. 403: I know it, and you may not.']),
    chip('codes', 'The fine print', '304, 409, 412, 415, 422', [
      say('Codes that save work', ['The browser has kept a page with an **ETag**, a kind of fingerprint. It asks: "still abc123?" If so, the answer is **304** without a body. That saves nearly all of the data.', 'The same trick prevents overwriting: "save this, but only if it is still version 5." If somebody was faster, the answer is **412**.']),
      gate('gate3'),
      sort('headers'),
    ], ['400: I cannot even read it. 422: I can read it, but it makes no sense.', '409: it clashes with the state of things right now.', '202: accepted, but not done yet.', 'If-None-Match saves traffic, If-Match prevents overwriting.']),
    chip('cookies', 'Remember me', 'Cookies and sessions', [
      say('A wristband for the browser', ['HTTP forgets you after every request. So the server says once: `Set-Cookie: session=9f2c…`. From then on the browser sends this number along with every request to this site, without being asked.', 'That is comfortable, and dangerous for the same reason: other sites can make your browser send requests as well.'], { f: 'flow', h: 34, nodes: [['b', 'Browser', 15, 12], ['s', 'Server', 55, 12], ['r', 'Sessions', 92, 12]], hops: [['b', 's', '`POST /login` with name and password.'], ['s', 'r', 'It is right. Save: 9f2c belongs to Ana.'], ['s', 'b', '`Set-Cookie: session=9f2c; HttpOnly; Secure; SameSite=Lax`'], ['b', 's', '`GET /orders` and the cookie comes along by itself.'], ['s', 'r', 'Who is 9f2c? Ana. Delete this line, and she is logged out everywhere.']] }),
      sort('cookies'),
    ], ['The cookie only holds a long random number. The rest is on the server.', 'HttpOnly, Secure, SameSite, and an end.', 'Sessions can be ended at once. That is their big advantage over tokens.']),
    chip('cors', 'CORS', 'Why the browser says no', [
      say('The most hated error message', ['A script on evil.example wants to read your mails from mail.example. Your browser would even send the cookies along. So there is a rule: a script may only read answers from its **own origin**, unless the other server allows it.', 'An origin is protocol, name and port together. http://localhost:3000 and http://localhost:4000 are two different ones.']),
      sort('cors'),
    ], ['The browser enforces it, not the server. In curl everything works.', 'The server allows it with Access-Control-Allow-Origin.', 'If the browser asks first (OPTIONS), answer with the allowed methods and headers.', 'It does not protect your API. Check every request yourself.']),
    chip('router', 'Which door?', 'Routes', [
      say('From the path to the right function', ['A **router** compares the path with patterns. `/orders/:id` fits `/orders/7`, and id is 7 then. Be careful with the order: if `/orders/:id` stands before `/orders/new`, then "new" suddenly is an ID.']),
      lab('router'),
    ], ['Fixed parts win over placeholders. In some frameworks only if you write them first.', 'Path parameters say which one, query parameters say how: filter, sort, page.', 'The path fits but the method does not: 405.']),
    chip('proxies', 'The ones in the middle', 'Proxy, balancer, gateway', [
      say('Hardly anybody talks to your app directly', ['In front of it stands a **reverse proxy** like Nginx. It takes care of encryption, hands out files, and passes requests on. If there are several app servers behind it, it is also a **load balancer**.', 'That is why your app sees the address of the proxy and not that of the customer. The real one is in the header X-Forwarded-For.'], { f: 'flow', h: 50, nodes: [['c', 'Customer', 14, 24], ['p', 'Nginx', 48, 24], ['a', 'App 1', 86, 8], ['b', 'App 2', 86, 24], ['f', 'Files', 86, 41]], hops: [['c', 'p', 'HTTPS up to here. Nginx has the certificate.'], ['p', 'a', '`/api/…` goes to an app server.'], ['p', 'b', 'The next one goes to the other.'], ['p', 'f', 'Pictures and scripts come right from the disk. The app does not even notice.']] }),
      gate('gate4'),
    ], ['502: the app gave a broken answer, or none. 503: it cannot right now. 504: it took too long.', 'Every hop needs a time limit, and the outer ones a longer one than the inner ones.', 'Only believe X-Forwarded-For if it comes from your own proxy. Anybody can write it.']),
    chip('live', 'When the server has news', 'Polling, SSE, WebSocket, webhook', [
      say('HTTP only answers', ['The server cannot begin a conversation. If something happens, it has to wait until somebody asks. There are four ways around it, and each one costs something else.'], { f: 'table', cols: ['Way', 'Who sends', 'Cost'], rows: [['Polling', 'client asks again', 'many empty answers'], ['Server-sent events', 'only the server', 'one open line per person'], ['WebSocket', 'both', 'open line, own protocol'], ['Webhook', 'server to server', 'you need a public address']] }),
      sort('live'),
    ], ['Start with polling. It is boring, and it works.', 'Behind a load balancer every open line hangs on one server. So the news has to reach all servers, for example over Redis, a fast memory that they share.', 'After a break, the client has to ask for what it has missed.']),
    boss('boss-dns', 'Outage: vanished from the internet', 'Not even the engineers get in', [outage('dnsgone')], ['If DNS is gone, everything is gone.', 'The way to repair things must not depend on what is broken.']),
  ],
};
