# D3 verification results

## Hesshan's test run, 21 December 2026

I ran these checks on my own laptop (Windows 11, Node.js 26.13.1) before submitting D3.

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed |
| Production build | `npm run build` | Passed |
| API tests | `npm test` | 14 of 14 passed |
| Browser tests in Microsoft Edge | `npx playwright test --project=edge` | 4 of 4 passed |
| 100 slot searches at once | `npm run test:perf` | 95% within 221 ms, 0 errors |
| 100 bookings at once | `npm run test:perf` | 95% within 241 ms, 0 errors |

## Latest run, 21 December 2026

Windows 11, Node.js 26.13.1, after the D2 consistency changes. Run by Claude Code on Hesshan's laptop.

| Check | Result |
| --- | --- |
| `npm test` (AUTH, SLOT, BOOK, DB cases below) | 14 of 14 passed |
| Browser suite in Microsoft Edge (UI-01 to UI-04) | 4 of 4 passed |
| Lint, type check, production build | Passed |
| 100 simultaneous GET /slots | p95 163 ms, 0 errors |
| 100 simultaneous POST /appointments | p95 266 ms, 0 errors |
| Chromium, Firefox and WebKit after these changes | Not Run |

UI-04 covers the new list actions: a lecturer rejects a request from the list, the student sees Rejected and no Cancel button. Screenshots are in [evidence/d3](evidence/d3).

## Earlier run, 12 December 2026

Executed on 12 December 2026 (Malaysia time) with Windows 10.0.26300 and Node.js 26.13.1. The local Windows sandbox blocked loopback in the first API and performance runs. Results below are from runs with local loopback enabled. See the accompanying test evidence ZIP for raw reports and screenshots.

## API and database

14 of 14 passed with Vitest and Supertest. The tests isolate their data from the demo and use independent authenticated HTTP agents where ownership matters.

| Test case | Requirement | Input | Expected | Actual | Result and evidence |
| --- | --- | --- | --- | --- | --- |
| AUTH-01 | FR01, NFR01 | Valid student and lecturer login, then student logout | Own roles and protected cookie, then protected access denied | Both roles, HttpOnly and SameSite=Lax, logout returned 204 and access returned 401 | Pass, api-tests.log |
| AUTH-02 | FR01, NFR01 | Invalid accounts and credentials repeated | Generic credential error and rate limit | Twelve 401 responses, then 429 | Pass, api-tests.log |
| AUTH-03 | NFR01 | Anonymous request, wrong role, foreign origin, expired session | 401/403, expired cookie session unusable | Each rejected as expected | Pass, api-tests.log |
| AUTH-04 | NFR01 | Login with HTTPS cookie mode enabled | Secure cookie flag | Secure present in Set-Cookie | Pass, api-tests.log |
| SLOT-01 | FR02–04, FR06 | Create both types and filter by lecturer/date/mode | Exact match, venue visible after approval | Both modes created, matched slot omitted venue, approved booking included it | Pass, api-tests.log |
| SLOT-02 | FR02–03 | Wrong time order, past date, impossible date, unknown mode, missing/inapplicable detail and malformed URL | Validation rejection | Each returned 400 | Pass, api-tests.log |
| SLOT-03 | FR02, FR08, FR12 | Overlap, adjacent times, other owner, remove open slot | 409 overlap, allowed boundary, 404 other owner, removed slot disappears | All HTTP outcomes and slot visibility matched expected | Pass, api-tests.log |
| BOOK-01 | FR05–06, FR08–10, FR13, NFR01 | Valid Online booking, owner/outsider review, approval, logs and inbox | Pending row, private link until approval, authorized history and notifications | 201 Pending, permitted owner approval, link then shown, outsider and reserved-slot mutations denied | Pass, api-tests.log |
| BOOK-02 | FR12, NFR02 | Two separate student sessions submit the same slot concurrently | Exactly one 201, one 409, one reserved row | One each and one row. Direct duplicate insert also hit the unique index | Pass, api-tests.log |
| BOOK-03 | FR07, FR12–13 | Cancel Pending and Approved requests, cancel twice, then edit released slot | Release, 409 on repeat, preserve historical mode | Both cases released, repeated action denied, historical Online records retained after Face-to-Face edit | Pass, api-tests.log |
| BOOK-04 | FR09, FR12–13 | Reject without reason, then with reason, attempt illegal status changes | 400 without reason, 409 for illegal transitions and released availability | Exact responses, reason persisted and slot released | Pass, api-tests.log |
| BOOK-05 | FR07, FR11–13 | Complete early and after end, cancel after start, rebook past/completed slot | Early completion/cancel/rebooking refused, completion after end allowed | Refused with 409, proper completion returned 200 | Pass, api-tests.log |
| DB-01 | FR05, NFR02 | Force a notification insert failure in the transaction | No booking or log persists, retry succeeds | Both counts zero after failure, retried booking returned 201 | Pass, api-tests.log |
| DB-02 | NFR02 | Close and reopen a disk fixture and rerun seed | Historical rows intact, no dangling foreign keys | Same rows and statuses, foreign key check empty | Pass, api-tests.log |

## Browser, build and packaging

| Test case | Requirement | Input | Expected | Actual | Result and evidence |
| --- | --- | --- | --- | --- | --- |
| UI-01 | FR01, FR04, FR08, NFR06 | Role sign-in/out, directory filter handoff, calendars | Both roles load and expected navigation works | Passed in Chromium, Firefox, WebKit and installed Microsoft Edge | Pass, browser-tests.log and Playwright report |
| UI-02 | FR02–11, FR13, NFR04 | Separate Chromium lecturer/student contexts | Publish, search, file a request, approve, expose link, cancel, rebook, reject, complete and read notifications | All actions succeeded, separate roles observed correct details and browser page exceptions remained zero | Pass, Playwright report and workflow screenshots |
| UI-03 | NFR04 | Chromium with both roles at 360, 390, 768, 820, 1024, 1280, 1440 and 1920px, keyboard navigation | No page overflow, mobile drawer keyboard-opens and returns focus | All role pages passed tested widths, drawer opened with Enter and closed with Escape, focus returned | Pass, Playwright report and mobile/tablet screenshots |
| QA-01 | NFR07 | ESLint, TypeScript and Vite production compilation | Zero check failures | All three commands exited successfully. Vite removed two non-fatal annotations in a Zod dependency | Pass, browser-tests.log and source commands |
| ZIP-01 | D3 packaging | Extract a fresh source-only ZIP, install with npm ci from cached tarballs and start both server modes | Fresh build and successful role workflows, data and sessions persist after restart | See the separate clean-extraction.log in the evidence ZIP for the run | Evidence in clean-extraction.log |

The two Chromium-only tests were intentionally skipped by the other three browser projects. Playwright WebKit exercise is browser-engine evidence. Real Safari and physical iOS/Android checks are **Not Run**. Bootstrap dependency installation emitted a deprecation notice for ESLint 9 and an npm install-script notice for esbuild. Checks passed with the locked dependencies.

## PERF-01 local workload

100 authenticated student sessions sent 100 simultaneous GET /slots requests. A second burst sent 100 POST /appointments requests to distinct slots. Requests ran on one Windows laptop using a local SQLite WAL database and loopback HTTP. Intel Core i5-1135G7 at 2.40 GHz, 8 logical CPUs and 11.7 GiB RAM. The target was at least 95% successful responses within 2,000 ms.

| Action | p50 | p95 | Maximum | Successful within 2 s | Errors |
| --- | ---: | ---: | ---: | ---: | ---: |
| Load slots | 198.52 ms | 250.75 ms | 255.23 ms | 100/100 | 0 |
| Create booking | 303.14 ms | 304.38 ms | 305.72 ms | 100/100 | 0 |

**Pass for the measured workload.** This benchmark measures a single machine without browser rendering, TLS, internet latency or multi-process contention. Results and original environment are in performance.log. The teaching-week 99% availability target is **Not Run** and requires deployment monitoring.

## D4 planned cases

| Test cases | Actual | Result |
| --- | --- | --- |
| D4-01–10 in testing-plan.md | D4 attendance, evidence, waitlist, scoring and smart-search functionality is scheduled for subsequent development | Not Run |
