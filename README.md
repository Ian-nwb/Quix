# Quix, the backend board

Learn computer science and backend work from zero. You never write code. You play the machine, repair what is broken, build systems that survive a sale, and end outages.

Quix is an app for Android that also runs in the browser. It works completely offline and does not even ask for the internet permission. No account, no ads, no tracking.

![Five screens: a circuit board with lessons, a load test, real Java code, an outage, an interview question](docs/screens.webp)

## What is in it

| | |
| --- | --- |
| **17 boards, 222 lessons** | From the first bit to Kubernetes: data structures, algorithms, network, APIs, databases, caching, queues, scaling, system design, good code, architecture, integration, AI, operations. And the big ideas: encryption, compression, chance, and what no computer can do |
| **87 functions** to repair | Shown in plain words, TypeScript, Python, Go, Java, C#, PHP or Rust, whichever you like |
| **60 labs** | Be the hash table, the B-tree, the TCP connection, the load balancer, the language model |
| **Real databases** | SQL in SQLite, MongoDB pipelines, Redis commands |
| **14 races** | Find the order of steps that breaks it, then the cure |
| **13 load tests** | You get requests per second and a budget, and build the system |
| **18 outages** | Each one modeled on something that really happened, at GitHub, Slack, AWS, npm or NASA |
| **7 languages, 11 frameworks** | 157 puzzles in real code: Express, NestJS, Elysia on Bun, FastAPI, Gin, Fiber, Spring Boot, ASP.NET Core, Laravel, Axum, Actix Web |
| **170 interview questions** | Answer out loud, then tick what you really said. At the end there is a complete mock interview with a verdict |

You can begin anywhere. "Prove it" skips what you know already, and "Rounds" brings back what you have learned, before you forget it.

## Install it

1. Open **Actions**, then the newest green run of **Android app**.
2. Download `quix.apk` at the bottom of the page. You have to be logged in to GitHub for that.
3. Open the file on your phone and allow the installation.

If you publish a release with a tag such as `v1.0.0`, the APK is attached to it, with a link that everybody can use.

## Run it yourself

You need Node 24.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # every puzzle has a solution, every race breaks, every load test can be passed
npm run build      # into dist/
npm run android    # makes the Android project in android/
```

## How it is built

| Folder | What is in there |
| --- | --- |
| `src/lang` | A small language for the puzzle functions: parser, type check, interpreter, and printers for seven real languages |
| `src/engines` | SQL, MongoDB, Redis, races, load tests |
| `src/labs` | The machines that you play by hand |
| `src/content` | All lessons, tasks, outages and interview questions, as data |
| `src/ui` | React, and three.js for the boards |
| `scripts` | Checks against real compilers, real servers and a real Redis |

**Add a lesson.** Lessons are plain data in `src/content/boards`. The tests tell you if something is missing, too long, or never used.

**Real code.** The puzzles in `src/content/tracks` run on the real compiler or server beforehand, in every possible version, and the answers are stored in `recorded.json`. After a change, record them again:

```sh
npx tsx scripts/record/languages.ts go     # or ts, py, java, cs, php, rust
npx tsx scripts/record/web.ts gin          # or express, nest, elysia, fastapi, fiber, spring, …
```

If the tools are not on your computer, start the workflow **Record real answers**.

**Your own signing key.** Without one, the APK is signed with the public testing key in `mobile/`. For a store or for real updates, make your own and put it into the secrets of the repository: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

## Where it comes from

[docs/RESEARCH.md](docs/RESEARCH.md) lists the studies, standards and incident reports behind the lessons, and how the exercises are checked.
