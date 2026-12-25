/** The API gate: requests arrive, and the person answers them. The rules decide, not a list of answers. */
import { int, pick } from '../labs/lab.ts';

export interface Req {
  method: string;
  path: string;
  headers: [string, string][];
  body?: string;
  /** What only the server knows. */
  inside?: string;
  want: number;
  why: string;
}
export const CODES: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  301: 'Moved Permanently',
  304: 'Not Modified',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  412: 'Precondition Failed',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Content',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};
type R = () => number;
const token = (who: string): [string, string] => ['Authorization', `Bearer ${who}`];
const JSON_: [string, string] = ['Content-Type', 'application/json'];

const KINDS: Record<string, (r: R) => Req> = {
  list: (r) => ({ method: 'GET', path: pick(r, ['/products', '/products?page=2', '/orders']), headers: [token('ana')], want: 200, why: 'A normal question, and there is an answer. 200 with the data in the body.' }),
  empty: () => ({ method: 'GET', path: '/products?search=unicorn', headers: [], inside: 'The search finds nothing.', want: 200, why: 'The list exists, it is just empty. Send 200 and []. A 404 would say that there is no such thing as a product search.' }),
  create: (r) => ({ method: 'POST', path: '/orders', headers: [token('ana'), JSON_], body: `{ "product": ${int(r, 1, 40)}, "qty": 2 }`, inside: 'The order was saved.', want: 201, why: 'Something new exists now. 201, and a Location header that says where.' }),
  remove: (r) => ({ method: 'DELETE', path: `/orders/${int(r, 10, 60)}`, headers: [token('ana')], inside: 'Her own order. It was deleted, and there is nothing to send back.', want: 204, why: 'It worked and there is nothing to say. 204 has no body at all.' }),
  later: () => ({ method: 'POST', path: '/reports', headers: [token('ana'), JSON_], body: '{ "year": 2026 }', inside: 'The report takes ten minutes. A worker will make it.', want: 202, why: 'You took the job, but it is not done. 202, with a link where the client can look later.' }),
  gone: (r) => ({ method: 'GET', path: `/products/${int(r, 900, 999)}`, headers: [], inside: 'There is no product with this number.', want: 404, why: 'The address is well formed, but nothing lives there.' }),
  method: () => ({ method: 'DELETE', path: '/products', headers: [token('ana')], inside: '/products only knows GET and POST.', want: 405, why: 'The path exists, but not with this method. 405, and an Allow header with the methods that work.' }),
  broken: (r) => ({ method: 'POST', path: '/orders', headers: [token('ana'), JSON_], body: pick(r, ['{ "product": 7, "qty": ', '{ product: 7 }', '"product" = 7']), want: 400, why: 'This is not JSON. You cannot even read it, so it is a bad request.' }),
  invalid: (r) => ({ method: 'POST', path: '/orders', headers: [token('ana'), JSON_], body: pick(r, ['{ "product": 7, "qty": -3 }', '{ "product": 7, "qty": 0 }']), inside: 'The JSON is fine, but qty has to be at least 1.', want: 422, why: 'You can read it, but it makes no sense. That is 422. Many APIs use 400 for this too. What counts is that you always do the same and say which field is wrong.' }),
  nobody: () => ({ method: 'GET', path: '/orders', headers: [], inside: 'Only for people who are logged in.', want: 401, why: 'You do not know who this is. 401 means: log in first. The name "Unauthorized" is misleading, it is about who you are.' }),
  expired: () => ({ method: 'GET', path: '/orders', headers: [token('ana, ran out 5 minutes ago')], want: 401, why: 'A token that has run out proves nothing any more. The client has to get a new one.' }),
  forbidden: () => ({ method: 'GET', path: '/admin/sales', headers: [token('ana')], inside: 'Ana is a customer. This page is for admins.', want: 403, why: 'You know exactly who it is, and she may not. Logging in again would change nothing. That is 403.' }),
  other: (r) => ({ method: 'GET', path: `/orders/${int(r, 100, 199)}`, headers: [token('ana')], inside: 'This order belongs to Ben.', want: 404, why: 'Do not even admit that the order exists. 404 gives nothing away. 403 is also common, but then a stranger learns which numbers are real. Never 200: that hole is number 1 on the OWASP list for APIs.' }),
  double: () => ({ method: 'POST', path: '/users', headers: [JSON_], body: '{ "email": "ana@suki.ph" }', inside: 'This e-mail already has an account.', want: 409, why: 'The request is fine, but it collides with what is already there.' }),
  etagSame: () => ({ method: 'GET', path: '/products/7', headers: [['If-None-Match', '"v3"']], inside: 'Product 7 still has the ETag "v3".', want: 304, why: 'The client already has this version. 304 without a body, and it uses its own copy. That saves the whole transfer.' }),
  etagOld: () => ({ method: 'GET', path: '/products/7', headers: [['If-None-Match', '"v2"']], inside: 'Product 7 has the ETag "v3" by now.', want: 200, why: 'Its copy is old. Send the new version with 200 and the new ETag.' }),
  stale: () => ({ method: 'PUT', path: '/products/7', headers: [token('admin'), JSON_, ['If-Match', '"v2"']], body: '{ "price": 60 }', inside: 'Somebody else changed it. It is "v3" now.', want: 412, why: 'The admin wanted to change version 2, and that is gone. 412 keeps the work of the other one from being overwritten.' }),
  xml: () => ({ method: 'POST', path: '/orders', headers: [token('ana'), ['Content-Type', 'text/xml']], body: '<order product="7"/>', inside: 'We only read JSON.', want: 415, why: 'Wrong kind of content. 415 says: send it in another format.' }),
  flood: (r) => ({ method: 'GET', path: '/products', headers: [], inside: `Request number ${int(r, 101, 140)} from this address in one minute. The limit is 100.`, want: 429, why: 'Too many. 429 with a Retry-After header.' }),
  crash: () => ({ method: 'GET', path: '/orders/12', headers: [token('ana')], inside: 'TypeError in line 88. Nobody expected that.', want: 500, why: 'This is your fault, not the client\'s. 500, and the details go into the log, not into the answer.' }),
  upstream: () => ({ method: 'POST', path: '/payments', headers: [token('ana'), JSON_], body: '{ "order": 12 }', inside: 'You passed it on to the payment service. It sent back garbage.', want: 502, why: 'You are only the one in the middle. Whoever stands behind you gave a bad answer: 502.' }),
  slow: () => ({ method: 'POST', path: '/payments', headers: [token('ana'), JSON_], body: '{ "order": 12 }', inside: 'You passed it on to the payment service. No answer for 10 seconds.', want: 504, why: 'Whoever stands behind you did not answer in time: 504. Careful, the payment may still have gone through.' }),
  busy: () => ({ method: 'GET', path: '/products', headers: [], inside: 'Maintenance until 4 AM.', want: 503, why: 'You are not broken, you are just not open right now. 503 with a Retry-After header.' }),
  moved: () => ({ method: 'GET', path: '/items/7', headers: [], inside: '/items is called /products now, for ever.', want: 301, why: 'It lives somewhere else now. 301 and a Location header, and clients will remember it.' }),
};

export interface GateLevel {
  id: string;
  title: string;
  /** What the person can stamp with. */
  codes: number[];
  kinds: string[];
}
export const GATES: GateLevel[] = [
  { id: 'gate1', title: 'It worked, or it did not', codes: [200, 201, 204, 400, 404, 500], kinds: ['list', 'create', 'remove', 'broken', 'gone', 'crash', 'empty'] },
  { id: 'gate2', title: 'Who are you, and may you?', codes: [200, 201, 401, 403, 404, 405, 409], kinds: ['nobody', 'forbidden', 'other', 'expired', 'list', 'method', 'double'] },
  { id: 'gate3', title: 'Read the fine print', codes: [200, 202, 304, 400, 412, 415, 422], kinds: ['etagSame', 'etagOld', 'stale', 'xml', 'invalid', 'broken', 'later'] },
  { id: 'gate4', title: 'The one in the middle', codes: [200, 301, 429, 500, 502, 503, 504], kinds: ['upstream', 'slow', 'busy', 'flood', 'crash', 'moved', 'list'] },
  { id: 'gate5', title: 'The night shift', codes: [200, 201, 204, 304, 400, 401, 403, 404, 405, 409, 412, 415, 422, 429, 500, 502, 504], kinds: Object.keys(KINDS).filter((k) => !['later', 'moved', 'busy'].includes(k)) },
];
export const gateById = (id: string): GateLevel => GATES.find((g) => g.id === id)!;
export function gateRun(level: GateLevel, rnd: R, n = 7): Req[] {
  const kinds = [...level.kinds].map((k) => ({ k, x: rnd() })).sort((a, b) => a.x - b.x);
  return kinds
    .map(({ k }) => KINDS[k]!(rnd))
    .filter((q) => level.codes.includes(q.want))
    .slice(0, n);
}
export const gateKinds = KINDS;
