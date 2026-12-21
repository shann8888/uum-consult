# Requirements traceability

D1 p. 4–5 defines the IDs. D2 p. 3 maps actor use cases, pp. 4–6 model the flow and data, and pp. 7–8 show interface patterns. Test IDs link to the [observed results](test-results.md).

| ID | D3 implementation and design | Test evidence or status |
| --- | --- | --- |
| FR01 | Login, D2 p. 3. App.tsx, auth.ts, sessions | AUTH-01–04, UI-01 |
| FR02 | Lecturer slot form, D2 pp. 3–4, 8. Lecturer.tsx and slots.ts | SLOT-01–03, UI-02 |
| FR03 | Conditional type detail, D2 pp. 4, 7–8. contracts.ts, slot checks and details dialog | SLOT-01–02, BOOK-01, UI-02 |
| FR04 | Filtered slot browsing, D2 pp. 5, 7. Student.tsx and slots.ts | SLOT-01, UI-01, UI-02 |
| FR05 | Pending booking, D2 pp. 3, 5. Student.tsx and appointments.ts | BOOK-01, UI-02 |
| FR06 | Own status/details, D2 p. 8. Consultations.tsx and appointments.ts | BOOK-01, SLOT-01, UI-02 |
| FR07 | Cancel and release, D2 pp. 3, 8. transition and booking dialog | BOOK-03, BOOK-05, UI-02 |
| FR08 | Lecturer review of owned requests, D2 p. 8. Consultations.tsx and appointments.ts | BOOK-01, UI-02 |
| FR09 | Approve/reject Pending, D2 p. 8. transition | BOOK-01, BOOK-04, UI-02 |
| FR10 | Chronologically ordered upcoming Approved requests, D2 pp. 3, 8. Lecturer.tsx | BOOK-01, UI-02 |
| FR11 | Complete only after consultation end, D2 p. 3. transition | BOOK-05, UI-02 |
| FR12 | One reservation, D2 p. 5. SQLite partial index, BEGIN IMMEDIATE, state guard | SLOT-03, BOOK-02–05, DB-01 |
| FR13 | Five permitted branches, D2 p. 8. centralized transition and log | BOOK-01, BOOK-03–05, UI-02 |
| NFR01 | Salted hashes, custom expiring sessions, cookies and API role/ownership | AUTH-01–04, SLOT-03, BOOK-01 |
| NFR02 | Atomic bookings and related rows with database state check | BOOK-02, DB-01, DB-02 |
| NFR03 | D1 performance threshold at 100 users | PERF-01 loopback benchmark with scope in results |
| NFR04 | Dashboard to Find a slot, Request slot, Send request. Text entry required | UI-02, UI-03 |
| NFR05 | 99% availability in teaching weeks | Not Run. Requires longitudinal monitoring of a deployment |
| NFR06 | Current desktop browser engines | UI-01, with browser limitations in results |
| NFR07 | Documented services and typed boundaries | Lint, typecheck, build, architecture and ownership documentation |

The D3 brief also adds profile, directory, approval-gated details, history search, inbox, slot maintenance and daily/weekly calendars. They are covered by implementation in the role interfaces and selectively exercised in UI-01–03. See the [design changes](design-changes.md) for interpretations and the [milestone plan](development-milestones.md) for scope.
