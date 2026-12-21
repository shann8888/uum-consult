# UUM Consult

[![Checks](https://github.com/shann8888/uum-consult/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/shann8888/uum-consult/actions/workflows/checks.yml)

**Student Consultation Booking System** by group **PALATAU**, for STIWK2014(A) Software Engineering, Universiti Utara Malaysia.

Students find a free consultation time and send a request. Lecturers publish their times and approve or reject requests. It replaces requests scattered across WhatsApp, email and face-to-face conversations.

> This is a student project. It is not an official UUM system, and all accounts and data are fictional.

![Student dashboard](docs/evidence/d3/02-student-dashboard.png)

**Contents:** [Team](#team) | [Features](#features) | [Screenshots](#screenshots) | [Quick start](#quick-start) | [Demo accounts](#demo-accounts) | [Project structure](#project-structure) | [Testing](#testing) | [Documentation](#documentation) | [Project status](#project-status)

## Team

| Role | Name | Matric no. | Module |
| --- | --- | --- | --- |
| A | Hesshan A/L Panjacharam | 308688 | Foundation and student module, system implementation |
| B | Lee Kar Kit | 298566 | Lecturer module and scheduling |
| C | Muhammad Ilyas Bin Mohamad Sofi | 307111 | Booking status and attendance |

Lecturer: Prof. Madya Dr. Mazni Binti Omar. See [team responsibilities](docs/team-responsibilities.md) for who does what.

## Features

| Student | Lecturer |
| --- | --- |
| Sign in to a student portal | Sign in to a lecturer portal |
| Search slots by lecturer, date and type | Create, edit and remove consultation slots |
| Request a consultation with a topic and notes | Approve a request, or reject it with a reason |
| Follow the status and cancel before it starts | See upcoming consultations and mark them completed |
| See the venue or meeting link after approval | View the schedule by day or week |
| Read notifications and past consultations | Read notifications and booking statistics |

**Main rules, checked on the server**

- **No double booking.** One slot can hold only one active request, even when two students press the button at the same moment.
- **Clear status flow.** Pending to Approved to Completed, or Pending to Rejected. A student can cancel a Pending or Approved request.
- **Two consultation types.** Face-to-Face needs a venue. Online needs a meeting link.
- **Private by role.** Students see only their own requests. Lecturers manage only their own slots.

## Screenshots

| Find a slot | Slot already taken |
| --- | --- |
| ![Find a slot](docs/evidence/d3/03-find-slot.png) | ![Slot no longer available](docs/evidence/d3/16-double-booking.png) |

| Lecturer requests | Create a slot |
| --- | --- |
| ![Lecturer request list](docs/evidence/d3/10-requests.png) | ![Create a consultation slot](docs/evidence/d3/14-create-slot.png) |

More pictures are in [docs/evidence/d3](docs/evidence/d3).

## Quick start

You need Windows and [Node.js](https://nodejs.org) 24.15 or newer.

1. Download or clone this repository.
2. Double-click `start-demo.cmd`. The first run installs the libraries, so it needs internet.
3. Open http://127.0.0.1:4173 in a browser.
4. Press Ctrl+C in the window to stop.

<details>
<summary>Run the steps yourself, or develop with live reload</summary>

```powershell
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

| Command | What it does |
| --- | --- |
| `npm.cmd run dev` | Start with live reload while coding |
| `npm.cmd run build` then `npm.cmd start` | Build and start the finished version |
| `npm.cmd run db:reset:demo -- --confirm` | Delete demo bookings and load fresh sample data |

The demo database is `data/demo.sqlite`. It is created on your laptop and never uploaded. Optional settings are listed in [.env.example](.env.example).

</details>

## Demo accounts

The sign-in page has buttons that fill these in. The password for every demo account is `UUM-Demo-2026!`.

| Role | Email |
| --- | --- |
| Student | aina@student.example |
| Student | daniel@student.example |
| Lecturer | mira@lecturer.example |
| Lecturer | rafiq@lecturer.example |
| Lecturer | nadia@lecturer.example |

The [demo guide](docs/demo-guide.md) has a step-by-step walkthrough.

## Project structure

```text
uum-consult/
|-- src/                  Web pages (React)
|   |-- App.tsx             Sign-in, menus, profile and notifications
|   |-- Student.tsx         Student dashboard, slot search and booking form
|   |-- Lecturer.tsx        Lecturer dashboard and slot management
|   |-- Consultations.tsx   Request list, details and decisions
|   |-- ui.tsx              Shared cards, badges and dialogs
|   |-- api.ts              Sends requests to the server
|   `-- styles.css          Theme and mobile layout
|-- server/               Server and business rules (Express)
|   |-- app.ts              API routes and role checks
|   |-- auth.ts             Login, password hashing and sessions
|   |-- slots.ts            Slot creation, search and overlap check
|   |-- appointments.ts     Booking, status changes and notifications
|   |-- db.ts               Database connection and transactions
|   `-- seed.ts             Fictional demo data
|-- shared/               Rules used by both the pages and the server
|-- database/migrations/  Database tables (SQLite)
|-- tests/                API, browser and performance tests
|-- docs/                 Project documents and screenshots
`-- start-demo.cmd        One-click start for Windows
```

**Built with** React, TypeScript, Vite, Express, SQLite and Zod. Tested with Vitest, Supertest and Playwright.

## Testing

| Check | Command | Result on 21 December 2026 |
| --- | --- | --- |
| API tests | `npm.cmd test` | 14 of 14 passed |
| Browser tests in Microsoft Edge | `$env:TEST_EDGE='1'; npx.cmd playwright test --project=edge` | 4 of 4 passed |
| 100 requests at once | `npm.cmd run test:perf` | 95% within 0.25 seconds |
| Code checks | `npm.cmd run lint` and `npm.cmd run typecheck` | Passed |

GitHub runs the code checks, API tests and browser tests again after every push. See the [latest runs](https://github.com/shann8888/uum-consult/actions).

Run `npm.cmd run build` before the browser tests. Every test case is in the [test results](docs/test-results.md), including what has not been tested yet.

## Documentation

Start with the [documentation guide](docs/README.md).

| Looking for | Open |
| --- | --- |
| Where each requirement is built and tested | [Requirements traceability](docs/requirements-traceability.md) |
| Use case, class and sequence diagrams | [Diagrams](docs/diagrams.md) |
| Database tables and ER diagram | [Database design](docs/database-design.md) |
| What changed from our D2 design | [Design changes](docs/design-changes.md) |
| How we used AI | [AI usage log](docs/ai-usage-log.md) |

## Project status

| Stage | Status |
| --- | --- |
| D1 Requirements analysis | Submitted |
| D2 Software design | Submitted |
| D3 Working system version 1 | Completed, tag [v1.0.0-d3](https://github.com/shann8888/uum-consult/tree/v1.0.0-d3) |
| D4 Code modification and testing | Next, see the [roadmap](docs/d4-d5-roadmap.md) |
| D5 Final system and presentation | Planned |

The first foundation work is in the group's [earlier repository](https://github.com/benedictCode/palatau_se_project).
