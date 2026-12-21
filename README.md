# UUM Consult

UUM Consult is PALATAU's Student Consultation Booking System for STIWK2014(A) Software Engineering at Universiti Utara Malaysia. It is a student project. The D3 integration reference replaces scattered scheduling messages with a private portal for booking and managing consultations.

| Name | Matric no. | Module |
| --- | --- | --- |
| Lee Kar Kit | 298566 | B. Lecturer module and scheduling |
| Hesshan A/L Panjacharam | 308688 | A. Foundation and student module, system implementation |
| Muhammad Ilyas Bin Mohamad Sofi | 307111 | C. Booking status and attendance |

![Student dashboard](docs/evidence/d3/02-student-dashboard.png)

## Start on Windows

Install Node.js 24.15 or newer, then double-click `start-demo.cmd`. To run the steps yourself in PowerShell:

```powershell
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run build
npm.cmd start
```

Open [UUM Consult](http://127.0.0.1:4173). To work with Vite hot reload instead of the built application, run `npm.cmd run dev` after migrating and seeding. Stop the running instance with Ctrl+C before switching commands on the same port.

| Main demo account | Email |
| --- | --- |
| Student Aina | aina@student.example |
| Lecturer Dr Mira | mira@lecturer.example |

The fictional password for both roles is **UUM-Demo-2026!**. See the [demo guide](docs/demo-guide.md) for additional independent accounts and the walkthrough. The demo stores data in `data/demo.sqlite`. The seed command is idempotent. To deliberately replace the marked local demo's rows, stop the app and run `npm.cmd run db:reset:demo -- --confirm`. That command checks the exact demo path and marker and retains the database file and migration history.

The default bind address is loopback. Settings are process environment variables as shown in [.env.example](.env.example). All presentation assets, database files and account functions run locally once dependencies are installed. Meeting URLs may connect to third-party sites when opened. Use fictional data in demo mode.

## Main workflows

- **Student.** Sign in, filter available time slots, send a Pending request, see an approved meeting link or venue, cancel before start, review history and read inbox updates.
- **Lecturer.** Create and maintain unreserved slots, use daily or weekly calendar views, approve or reject requests, review upcoming consultations and mark past consultations completed.
- **Booking.** Role and ownership checks are enforced on the server. SQLite accounts for overlap and reserves slots with a transaction and partial unique index. Status changes record activity and notify the relevant user.

## Development and verification

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npx.cmd playwright install chromium firefox webkit
npm.cmd run test:e2e
npm.cmd run test:perf
```

Set `$env:TEST_EDGE = '1'` before the browser tests to include installed Microsoft Edge. Automated tests and the benchmark require Windows loopback access. Open `playwright-report/index.html` after the browser run. Test artifacts are kept outside source control. See [test results](docs/test-results.md) for the recorded execution.

## Project documentation

- [Requirements analysis](docs/requirements-analysis.md), [traceability](docs/requirements-traceability.md) and [rubric checklist](docs/rubric-compliance.md)
- [Architecture](docs/architecture.md), [database design](docs/database-design.md), [editable diagrams](docs/diagrams.md), [API contract](docs/api-contract.md) and [design decisions](docs/design-changes.md)
- [Milestones](docs/development-milestones.md), [D4/D5 roadmap](docs/d4-d5-roadmap.md), [team responsibilities](docs/team-responsibilities.md) and [GitHub workflow](docs/github-workflow.md)
- [Testing plan](docs/testing-plan.md), [AI usage log](docs/ai-usage-log.md), [code explanation guide](docs/code-explanation-guide.md) and [individual contribution template](docs/individual-contribution-template.md)

The group's [earlier repository](https://github.com/benedictCode/palatau_se_project) holds the D1 README and the first foundation work.
