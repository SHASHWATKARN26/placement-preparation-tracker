<div align="center">

<img src="public/img/icon.svg" width="72" alt="">

# Placement Preparation Tracker

**Know where you stand before placement day.**<br>
Adaptive skill assessments, a study roadmap built around your gaps, and one place to track every company.

[![Open the live demo](https://img.shields.io/badge/Live_demo-Open_the_app-2a3f9d?style=for-the-badge&logo=render&logoColor=white)](https://placement-preparation-tracker-fueh.onrender.com)

**https://placement-preparation-tracker-fueh.onrender.com**

[![CI](https://github.com/SHASHWATKARN26/placement-preparation-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SHASHWATKARN26/placement-preparation-tracker/actions/workflows/ci.yml)
![Node.js 22.13+](https://img.shields.io/badge/Node.js-22.13%2B-1c7449)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-2a3f9d)
[![License: MIT](https://img.shields.io/badge/license-MIT-c4527c)](LICENSE)

[Quick start](#quick-start) · [Features](#features) · [How it works](#how-it-works) · [Architecture](#architecture) · [Docs](#documentation)

</div>

![Dashboard with readiness score, skill sheet, weekly tasks and upcoming interviews](docs/images/dashboard.png)

> **Try it:** open the [live demo](https://placement-preparation-tracker-fueh.onrender.com) and choose **Explore with sample data**. It sleeps when idle, so the first visit can take about a minute. Accounts there are erased from time to time.

## Why

Most placement preparation is a spreadsheet of solved problems. It shows how much you did, not whether you are ready, and it cannot tell you what to study next. This app answers three questions:

1. **How ready am I?** It measures each topic with adaptive tests.
2. **What should I study this week?** It schedules your gaps into the hours you have before your placement date.
3. **What is coming up?** It keeps every application and its next step in view.

## Quick start

You need [Node.js](https://nodejs.org) 22.13 or newer. There are no packages to install.

```bash
git clone https://github.com/SHASHWATKARN26/placement-preparation-tracker.git
cd placement-preparation-tracker
npm start
```

Open <http://localhost:3000> and choose **Explore with sample data** to see a filled account, or create your own.

<details>
<summary>Run it with Docker</summary>

```bash
docker build -t placement-tracker .
docker run -p 3000:3000 -v tracker-data:/app/data placement-tracker
```

</details>

<details>
<summary>Deploy to Render</summary>

In the Render dashboard, choose **New > Blueprint** and select this repository. The settings are in [render.yaml](render.yaml). The free plan has no disk, so accounts are erased on every restart. The file explains how to keep them on a paid plan.

</details>

<details>
<summary>Configuration</summary>

Every setting is optional. Copy `.env.example` to `.env` and run `node --env-file=.env server/index.js`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `HOST` | `127.0.0.1` | Address to listen on |
| `DATABASE_PATH` | `./data/tracker.db` | Where the SQLite file lives |
| `NODE_ENV` | `development` | `production` marks cookies as Secure, which needs HTTPS |
| `ENABLE_SAMPLE_ACCOUNTS` | `true` | Offer the sample account on the sign-in page |
| `TRUST_PROXY` | `false` | Read the client address from your own reverse proxy |
| `CLIENT_IP_HEADER` | none | Read the client address from a header your host sets |
| `DEMO_SERVER` | `false` | Warn on the sign-up page that data is erased from time to time |

</details>

## Features

| | |
| --- | --- |
| **Adaptive assessments** | 138 questions on 23 topics. Each question is picked from your answers so far. Timing and scoring happen on the server, and every answer is explained. |
| **Mastery model** | An estimate of whether you could answer an interview-level question today. It weighs difficulty, allows for guessing and fades with time. |
| **Personal roadmap** | A week-by-week plan from your gaps, topic prerequisites, weekly hours and placement date. It says why each topic is there and what does not fit. |
| **Five role profiles** | Software engineer, frontend, backend, data analyst and graduate trainee, each with its own topic weights. |
| **Practice log** | Record problems from any site. Practising a topic stops its mastery from fading. |
| **Application board** | Drag companies from wishlist to offer, with next steps and dates. |
| **Analytics** | Readiness over time, weekly study time, a study heatmap and accuracy by difficulty. |
| **Your data** | Export everything as JSON or delete the account at any time. |

It works on phones, has a dark theme and can be used with a keyboard.

## Screenshots

| Assessment | Roadmap |
| :---: | :---: |
| ![A JavaScript question with lettered answer bubbles and a timer](docs/images/assessment.png) | ![The current week open, with tasks and the reasons for each topic](docs/images/roadmap.png) |
| **Applications** | **Analytics in the dark theme** |
| ![Companies in six columns from wishlist to closed](docs/images/applications.png) | ![Study time, readiness, accuracy and mastery by subject](docs/images/analytics-dark.png) |

The look comes from the OMR answer sheet. What the form prints is rose, what you fill in is ink blue, and ten bubbles stand for ten steps of mastery on every page. On the sign-up page, typing your name fills in the name grid.

<img src="docs/images/sign-in.png" width="640" alt="Sign-in page beside an answer sheet with the word PLACED filled in">

## How it works

```mermaid
flowchart LR
  A[Adaptive assessment] -->|answers| B[Mastery per topic]
  P[Practice log] -->|slows forgetting| B
  B -->|gaps| C[Roadmap generator]
  R[Role weights] --> C
  H[Weekly hours and date] --> C
  C --> D[Weekly plan]
  D -->|checkpoint tests| A
```

**Mastery.** Student ability and question difficulty share one scale, as in item response theory, and ability is updated after each answer like an Elo rating. A right answer to a hard question moves it more than one to an easy question.

**Question choice.** The next question comes from the least-tested topic, at the difficulty closest to your current level, because that tells the model most.

**Roadmap.** Topics are selected by value per minute, always together with their missing prerequisites, then ordered by a priority-driven topological sort. Reviews return after one and three weeks.

The formulas, a worked example and the trade-offs are in [docs/ALGORITHMS.md](docs/ALGORITHMS.md).

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Pages, charts and forms]
  end
  subgraph Node.js
    API[Routes and validation] --> S[Services]
    S --> E[Engine: pure functions]
  end
  UI -->|JSON over HTTP| API
  S --> DB[(SQLite)]
```

| Layer | Built with |
| --- | --- |
| Frontend | HTML, CSS and JavaScript modules, hand-written SVG charts |
| Backend | Node.js `http`, a small router and validator |
| Database | SQLite through `node:sqlite`, with numbered migrations |
| Tests | `node:test`, run on Node.js 22 and 24 by GitHub Actions |

<details>
<summary>Project structure</summary>

```
server/
  app.js        HTTP server: security headers, sessions, errors
  routes/       API routes and input validation
  services/     Business logic and SQL, one file per area
  engine/       Mastery model, question picker, roadmap generator
  content/      Syllabus, role profiles, question bank
  db/           SQLite wrapper and migrations
  lib/          Router, validation, passwords, dates, static files
public/
  js/pages/     One module per page, loaded on demand
  js/ui/        Bubbles, charts, dialogs, forms
  css/          Design tokens, components, pages
test/           Content, engine and API tests
docs/           Algorithms, architecture, API
```

</details>

**Security.** Passwords are hashed with scrypt and session tokens are stored only as hashes. Cookies are HttpOnly and SameSite=Strict, a content security policy blocks inline scripts, templates escape by default, and sign-in is rate limited.

## Tests

```bash
npm test
```

32 tests cover the question bank, the engine and the API. One checks the roadmap's rules over 125 combinations of role, weeks and hours: no week goes over budget, and prerequisites always come first. Others check that users cannot reach each other's records and that answers never leak during a test.

## Documentation

- [How the algorithms work](docs/ALGORITHMS.md)
- [Architecture and design decisions](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)

## Contributing

Questions are the easiest way to help. Add rows at the end of a topic in `server/content/questions/`, with the correct option first (options are shuffled when served), then run `npm test`. New roles go in `server/content/roles.js`.

## Known limits

- With six questions per topic, regular users will see repeats. The picker avoids recent ones.
- Role weights, study hours and model constants are judgements, not values fitted to placement data.
- It runs as one server process: the database is a single file and the rate limiter lives in memory.
- Before a public launch it needs HTTPS, email verification, password reset and backups.

## License

[MIT](LICENSE). The Fira Sans typeface is under the [SIL Open Font License](public/fonts/OFL.txt).
