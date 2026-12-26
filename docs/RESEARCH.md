# What Quix is built on

This page lists where the ideas and the facts in Quix come from, and what I decided because of them. It has three parts: how people learn this kind of thing, which topics belong into it, and where the stories and numbers come from.

## 1. How people learn it

| What studies found | What Quix does with it |
| --- | --- |
| Repairing and reordering given code teaches about as much as writing it, in less time. ([Ericson and others](https://escholarship.org/uc/item/8794g5s0), [review of 2022](https://doi.org/10.1145/3571785.3574127)) | You never write code. You repair functions, put loose lines in order, and turn the one word that is wrong. |
| With animations of algorithms, what learners **do** matters more than what they see. (24 studies, [Hundhausen, Douglas, Stasko 2002](https://doi.org/10.1006/jvlc.2002.0237)) | Nothing plays by itself. In the labs you are the hash table, the B-tree, the processor, the load balancer. |
| Testing yourself beats reading again. ([Adesope and others 2017](https://doi.org/10.3102/0034654316689306)) | Every lesson is a short explanation and then exercises, never a page of text with a quiz at the end. |
| Recalling something helps more than recognizing it. ([Rowland 2014](https://doi.org/10.1037/a0037559)) | No bank of answers to tap. You work out values, build systems, and answer interview questions out loud. |
| Practice that is spread over days lasts longer. ([Latimier, Peyre, Ramus 2021](https://doi.org/10.1007/s10648-020-09572-8)) | "Rounds" brings each lesson back after 1, 3, 7, 16, 35 and 90 days, mixed with others and with new numbers. |

**What the studies do not say.** The effects are smaller and less certain for subjects like mathematics than for learning facts. A meta-analysis of 2025 (Murray, Horner, Göbel) found a small effect of spacing there, and an uncertain one of testing. So Quix does not promise wonders. It gives you many short, real tasks and brings them back.

## 2. Which topics belong into it

The selection was checked against these lists:

- [Computer Science Curricula 2023](https://doi.org/10.1145/3664191) by ACM, IEEE and AAAI
- the public roadmaps for [backend](https://roadmap.sh/backend), [system design](https://roadmap.sh/system-design) and [computer science](https://roadmap.sh/computer-science)
- [OWASP API Security Top 10, 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- *Enterprise Integration Patterns* by Hohpe and Woolf, for the four ways to connect systems
- collections of interview questions for backend jobs. What comes up again and again: databases and indexes, API design, login, caching, queues, scaling, system design, and what you do when production is on fire

| Board | From | To |
| --- | --- | --- |
| The machine | a switch that is on or off | processes, memory, virtual memory |
| Data structures | how work grows | tries, Bloom filters |
| Algorithms | binary search | dynamic programming |
| The network | packets | HTTP, TLS, CORS, WebSocket |
| Backend APIs | the life of a request | OAuth, rate limits, idempotency |
| The big ideas | true and false | key exchange, P and NP, the halting problem |
| Databases: asking | SELECT | window functions, MongoDB pipelines |
| Databases: inside | pages on the disk | isolation, write-ahead log, LSM trees |
| Caching | hits and misses | stampedes, Redis |
| At the same time | one plus one is one | Kafka, outbox, fencing |
| Scaling | requests per second | sharding, autoscaling, p99, regions |
| System design | seven steps | feed, chat, wallet, tickets, a 12.12 sale |
| Good code | names | SOLID, design patterns, refactoring, Git |
| Architecture | coupling | ports and adapters, sagas |
| Connecting systems | files, calls, messages | change data capture, reconciliation |
| Machines that learn | rules or examples | embeddings, language models, RAG, agents |
| Running it | settings | Kubernetes, SLOs, incidents |

Left out on purpose: computer graphics, the design of user interfaces, and robots. They belong to computer science, but hardly to the work in a backend.

**Languages and frameworks.** The seven languages are the ones that backends are mostly written in. Express, ASP.NET Core and Spring Boot are among the most used backend frameworks in the [Stack Overflow survey of 2024](https://survey.stackoverflow.co/2024/technology). For Python there is FastAPI, because it is made for APIs, although Flask and Django are used more in that survey. Laravel, NestJS, Gin, Fiber, Axum and Actix Web are common choices in their languages, and Elysia is there for Bun.

## 3. Where the facts come from

**Standards.** [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) for HTTP methods and status codes, [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) for error answers, and the documentation of PostgreSQL, SQLite, MongoDB, Redis and each language and framework.

**Scaling.**

- Little's law: how many requests are inside equals requests per second times seconds per request.
- The curve in "Full is too full" is the M/M/1 model, the simplest model of a line. Real servers bend at a different place, but they all bend.
- "The slowest one counts" follows Dean and Barroso, *The Tail at Scale*, Communications of the ACM, 2013. With 100 services that are each slow once in 100 times, 63% of the pages are slow.
- Overloads that keep themselves alive: Bronson and others, *Metastable Failures in Distributed Systems*, HotOS 2021, and Huang and others, *Metastable Failures in the Wild*, OSDI 2022. Repeated requests are the most frequent reason.
- Distances and light: 200,000 km per second in glass fiber, distances along the surface of the earth.

**The big ideas.**

- Alan Turing, *On Computable Numbers*, 1936, for what no program can do.
- Richard Hamming, *Error Detecting and Error Correcting Codes*, 1950, and David Huffman, *A Method for the Construction of Minimum-Redundancy Codes*, 1952. In both labs you do by hand what they describe. The one about the flipped bit uses a simpler code than Hamming's.
- Whitfield Diffie and Martin Hellman, *New Directions in Cryptography*, 1976. The lab uses 5 and 23, real connections use numbers with hundreds of digits or elliptic curves.
- Agrawal, Kayal and Saxena, *PRIMES is in P*, 2002, for the question whether a number is a prime.

**Machines that learn.** The three labs are tiny models that show one idea each: a net of three cells that finds "exactly one of the two", a map with ten products, and a text of four sentences in which you count which word comes next. The numbers in "When does the alarm ring?" and "It remembers nothing" are made up, the relations are real. Prices for language models change every few months, so take the way of calculating with you, not the price.

**Good code.** *Design Patterns* by Gamma, Helm, Johnson and Vlissides, 1994. *Refactoring* by Martin Fowler. The five rules behind SOLID were collected by Robert C. Martin. [Semantic Versioning](https://semver.org) for the three numbers of a version.

**The outages.** Every board ends with one. The stories are set in a made-up store, but each is modeled on something that happened:

| In the game | What happened | Source |
| --- | --- | --- |
| The number that ran out | GitHub, May 2021 | GitHub Availability Report, May 2021 |
| One line of text, 100% busy | Cloudflare, July 2, 2019 | [Cloudflare](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/) |
| The phone book is empty | Facebook, October 4, 2021 | [Engineering at Meta](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/) |
| We are attacking ourselves | Cloudflare, September 12, 2025 | Cloudflare, deep dive into the dashboard and API outage |
| Nothing changed, except everything | CircleCI, April 4, 2025 | CircleCI incident report |
| A small change on Saturday | GitHub, February 9, 2026 | [GitHub](https://github.blog/news-insights/company-news/addressing-githubs-recent-availability-issues-2/) |
| Two robots and an address book | DynamoDB, October 20, 2025 | [AWS](https://aws.amazon.com/message/101925/) |
| Forty-three seconds | GitHub, October 21, 2018 | [GitHub](https://github.blog/2018-10-30-oct21-post-incident-analysis/) |
| Waiting for a free line | GitHub, March 2022 | [GitHub](https://github.blog/news-insights/company-news/an-update-on-recent-service-disruptions/) |
| The first Monday | Slack, January 4, 2021 | [Slack Engineering](https://slack.engineering/slacks-outage-on-january-4th-2021/) |
| Too many friends | Amazon Kinesis, November 25, 2020 | [AWS](https://aws.amazon.com/message/11201/) |
| The number that only falls | The index of the Vancouver Stock Exchange, January 1982 to November 1983 | The Wall Street Journal, November 8, 1983, and The Toronto Star, November 29, 1983 |
| The bot that promised too much | Air Canada, chat in 2022, decision in February 2024 | Civil Resolution Tribunal of British Columbia, *Moffatt v. Air Canada*, 2024 BCCRT 149 |
| Eleven lines | npm and left-pad, March 22, 2016 | [npm](https://blog.npmjs.org/post/141577284765/kik-left-pad-and-npm) |
| The wrong unit | Mars Climate Orbiter, September 23, 1999 | [Mishap Investigation Board](https://llis.nasa.gov/llis_lib/pdf/1009464main1_0641-mr.pdf) |
| Five backups, and none of them works | GitLab, January 31, 2017 | [GitLab](https://about.gitlab.com/blog/2017/02/10/postmortem-of-database-outage-of-january-31/) |
| Seven new, one old | Knight Capital, August 1, 2012 | US SEC order of 2013, [Doug Seven](https://dougseven.com/2014/04/17/knightmare-a-devops-cautionary-tale/) |
| The import that gets slower every week | GTA Online, found in 2021 | [T0ST](https://nee.lv/2021/02/28/How-I-cut-GTA-Online-loading-times-by-70/) |

**The interview.** Interviews with fixed questions and fixed criteria predict work better than free talks (McDaniel and others 1994, Sackett and others 2022). That is why every question in Quix has a list of points, and you tick only what you have really said.

## 4. How the exercises are checked

- **Puzzle functions.** They are written in a small language of their own and shown in seven real ones. `scripts/languages.sh` runs all of them with the real compilers and compares every answer.
- **Real code.** For the languages and frameworks, every possible version of a puzzle was run beforehand, on the real compiler or the real server. The app shows the recorded answer. See `scripts/record`.
- **SQL** runs live, in SQLite inside the app. Query plans are those of SQLite.
- **MongoDB** queries run in [mingo](https://github.com/kofrasa/mingo), an implementation of the query language in JavaScript.
- **Redis** commands run in a small model of my own. `scripts/redis.ts` compares it with a real server, command by command.
- **Races.** Every possible order of the steps is tried. "This protection holds" is not a guess.
- **Load tests** are a simulation. It is simple on purpose and behaves like the real thing where it counts. Its prices and limits are made up.
