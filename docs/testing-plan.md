# Testing plan

1. Install from the lockfile, then run lint, TypeScript and the production build.
2. Run Vitest and Supertest for API ownership, lifecycle, reservation, errors, rollback and reopening. API fixtures create no demo data outside data/ and only clean their own temporary directory.
3. Install Playwright Chromium, Firefox, WebKit and optionally use installed Edge. Run browser suites against a disposable in-memory seeded database.
4. Test Chromium at 360, 390, 768, 820, 1024, 1280, 1440 and 1920px. Screenshot login, dashboards, booking, and tablet/mobile views.
5. Run a local performance burst of 100 different session tokens on /slots and /appointments. Measure p50, p95, max and errors. Record the environment and benchmark limitations.
6. Reopen the demo server and check persisted data. Install and run from a fresh extraction of the ZIP using the lockfile.
7. During D4 rerun these tests and add cases against the actual changes. During D5 exercise real supported mobile browsers and rehearse with all three presenters.

## D4 tests to add after implementation

| ID | Requirement or extension | Input | Expected |
| --- | --- | --- | --- |
| D4-01 | Attendance eligibility | Scheduled end time still in the future | Refuse to mark attendance |
| D4-02 | Accepted explanation | Owner lecturer accepts a student's submitted explanation | No penalty and student sees decision |
| D4-03 | Rejected explanation | Owner rejects with a valid reason | Exactly one penalty and decision shown |
| D4-04 | Ledger idempotency and bounds | Repeat finalization, corrections, scores near 0 or 100 | Single score event per decision, reversal event where relevant, chronological bounded score |
| D4-05 | Evidence access | Another student or lecturer requests an attachment | Deny access |
| D4-06 | Evidence validation | Unsafe file contents, misleading extension, oversized file | Reject; no public file exists |
| D4-07 | Waiting list collision | Two qualifying users accept the same released slot | One active booking, loser receives conflict |
| D4-08 | Search recommendation | Date range, preferred time and booked candidate | Earliest matching option plus sorted alternatives |
| D4-09 | Revised FR13 and concurrency | Decision race and multi-connection contention | Consistent current state, stable errors and accurate activity |
| D4-10 | Revised FR03 | Switch type and enter malformed URL or irrelevant data | Action-specific guidance and rejected invalid input |
