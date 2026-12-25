import { boss, chip, dial, gate, lab, order, outage, say, sort, type Board } from '../types.ts';

export const RUNNING_BOARD: Board = {
  id: 'running',
  title: 'Running it',
  sub: 'From your laptop to 3 AM',
  mask: ['#74371a', '#4c2715'],
  chips: [
    chip('git', 'Working together', 'Git and pull requests', [
      say('A history that you can walk back', ['**Git** keeps every state of your project. A commit is a snapshot with a reason. A **branch** is only a name that points to a commit, so it costs nothing to make one.', 'And if you break something, the way back is always there. That takes away the fear of trying things out.'], { f: 'read', lines: [['git switch -c fix-rounding', 'A new branch. From now on your commits land here.'], ['git add -p', 'Choose what belongs into this commit, piece by piece.'], ['git commit -m "Round the fee up, not down"', 'Say why, not what. The what is in the diff.'], ['git push -u origin fix-rounding', 'Now the others can see it.'], ['git rebase main', 'Puts your commits on top of the newest main. Only for branches that nobody else uses.'], ['git revert 3fa9c1', 'Undoes a commit with a new one. The right way on main.'], ['git reflog', 'Everything that you have lost is still here.']] }),
      order('git'),
    ], ['Small commits with a reason. Small pull requests with a description.', 'main always works.', 'On shared branches: revert, not reset.', 'Passwords never go into the repository. If it has happened, change them at once.']),
    chip('config', 'The same everywhere', 'Configuration', [
      say('One program, three places', ['The same build runs on your laptop, in the test system and in production. What is different comes from outside: address of the database, port, keys.', 'So nobody has to build it anew, and the thing that you tested is exactly the thing that runs.']),
      sort('config'),
    ], ['What differs from place to place comes from the environment.', 'Check at the start whether everything is there, and stop at once if not.', 'A .env.example without values shows what is needed.', 'Secrets have an owner and a date when they are changed.']),
    chip('docker', 'It works on my machine', 'Containers', [
      say('Then ship your machine', ['An **image** contains your program with everything that it needs: language, packages, settings. A **container** is a running image. It shares the kernel with its host, so it starts in a second, unlike a virtual machine.', 'It is built in **layers**. If a line has not changed, its layer is taken from the cache.'], { f: 'read', lines: [['FROM node:24-slim', 'The base. Fixed version, small image.'], ['WORKDIR /app', ''], ['COPY package*.json ./', 'First only the list of packages. It rarely changes.'], ['RUN npm ci --omit=dev', 'So this slow step nearly always comes from the cache.'], ['COPY . .', 'Your code changes all the time. That is why it comes so late.'], ['USER node', 'Not as root.'], ['CMD ["node", "server.js"]', 'What runs. In this form it gets the signals to stop, and can finish its work.']] }),
      order('docker'),
    ], ['Rarely changed things at the top, the code at the bottom.', 'Two stages: build in a big image, run in a small one.', 'A container forgets everything. Data goes into a volume or a database.', 'One container, one job.']),
    chip('k8s', 'Somebody who looks after it', 'Kubernetes', [
      say('You describe, it does', ['With 50 containers on 10 machines, somebody has to decide where they run, start them again when they die, and replace them one by one when there is a new version. That is what **Kubernetes** does.', 'You write into a file how it **should** be. A loop compares that with how it is, and takes one step after the other.']),
      lab('keeper'),
    ], ['Pod: one or a few containers. Deployment: how many, and which version. Service: a fixed name for them.', 'Readiness: may it get traffic? Liveness: does it have to be restarted?', 'Set limits for memory and processor, or one container eats up the others.', 'For one app on one server it is far too much. A simple host or Docker Compose will do.']),
    chip('release', 'Out into the world', 'CI and CD', [
      say('Often and small', ['Whoever deploys twice a year trembles twice a year. Whoever deploys ten times a day has small changes, and finds a bug at once, because only twenty lines have changed.', 'For that a machine has to do everything that people forget: build, test, check, deliver. And there has to be a way back.']),
      order('release'),
      sort('deploy'),
    ], ['Build once, and carry the same image through all stages.', 'Delivering and switching on are two different things.', 'Going back has to be faster than repairing.', 'Database changes always work with the old and the new version.']),
    chip('linux', 'On the server', 'The most important commands', [
      say('When the nice tools are gone', ['At some point you are on a server, with a black window, and something does not work. You do not need a hundred commands. A dozen will do.', 'Think in resources: processor, memory, disk, network. One of them is nearly always full.'], { f: 'table', cols: ['Command', 'Shows'], rows: [['top', 'who uses processor and memory'], ['df -h', 'how full the disks are'], ['ss -ltnp', 'who listens at which port'], ['journalctl -u app -f', 'the log of a service, live'], ['curl -v', 'a request with all its details'], ['dig', 'what DNS says'], ['ps aux', 'all processes'], ['kill', 'asks a process to stop. -9 does not ask']] }),
      sort('linux'),
    ], ['Processor, memory, disk, network. In this order.', 'SIGTERM asks politely, SIGKILL does not. Your program should react to the first one: take no more work, finish what is there, stop.', 'Exit code 0 means fine. 137 means it was killed, often for too much memory.']),
    chip('signals', 'What is going on in there?', 'Logs, metrics, traces', [
      say('Three kinds of windows', ['A **metric** is a number over time: requests per second. It tells you **that** something is wrong. A **trace** follows one request through all services and tells you **where**. A **log** tells you **what** exactly happened.', 'You have to put the windows in before the fire breaks out.'], { f: 'read', lines: [['{', 'One line of JSON for each event. Machines can search it.'], ['  "time": "2026-12-12T12:00:03.114Z",', 'Always UTC.'], ['  "level": "error",', 'error: somebody has to look. warn: strange. info: normal life. debug: only while searching.'], ['  "requestId": "c81f",', 'The most important field. With it you find everything about this one request.'], ['  "msg": "payment failed",', 'Always the same text, so that you can count it.'], ['  "orderId": 812, "ms": 2004', 'The details as fields of their own. Never passwords, tokens or card numbers.'], ['}', '']] }),
      sort('signals'),
    ], ['Watch four things: how many requests, how many errors, how long they take, how full it is.', 'Not the average, but the slowest: p95 and p99.', 'Wake somebody up only if customers feel it, and if there is something to do.', 'Give every request a number and pass it on to each service.']),
    chip('slo', 'How good is good enough?', 'SLO and error budget', [
      say('100% is the wrong goal', ['Nobody notices the difference between 99.99% and 100%, because the phone network is worse anyway. But the last step costs a fortune.', 'So agree on a number, the **SLO**, for example 99.9% of the requests in a month. What is missing up to 100% is your **error budget**. You may use it up, for new things.']),
      dial('slo'),
    ], ['SLI: what you measure. SLO: what you aim for. SLA: what you have promised in the contract, with money.', 'Budget left: be brave. Budget used up: be careful.', 'Measure it from where the customer stands.']),
    chip('incident', 'It is 3 AM', 'Incidents', [
      say('First stop the bleeding', ['The phone rings. Your first job is **not** to find out why. It is to end the pain: roll back, switch off, redirect. The why can wait until the morning.', 'And afterwards you write down what happened, without blaming anybody. People make mistakes. The question is why the system let that one mistake through.']),
      order('incident'),
      gate('gate5'),
    ], ['What has changed? That is nearly always the right first question.', 'One person leads, one repairs, one tells the others.', 'A report without blame: what happened, why was it possible, what do we change?', 'A list of steps for the usual cases is worth gold at 3 AM.']),
    boss('boss-flag', 'Outage: seven new, one old', '460 million dollars in 45 minutes', [outage('oldflag')], ['A deploy is only finished when all servers have it.', 'Remove old switches and dead code. Never use an old switch for something new.']),
  ],
};
