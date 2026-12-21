# Code explanation and rehearsal

## What the system does

A student or lecturer signs in and receives their own portal. Express validates the session on every protected API request. It calls a service that applies business rules and persists changes in SQLite. React shows the confirmed result, including status and timeline.

| Topic or likely question | File and answer |
| --- | --- |
| Where does login verify the password? | server/auth.ts, loginService derives scrypt from the submitted password and stored salt. It compares two fixed-length hashes and stores a hash of the random session token |
| How is privacy enforced? | server/app.ts, user checks role. server/appointments.ts, ownerClause scopes all reads and mutations. The frontend contains no authorization substitute |
| What is the relationship between a slot and a booking? | database/migrations/001-foundation.sql and server/appointments.ts. A slot references one lecturer. A student can request it. The slot may retain many historical appointments but has at most one reservation |
| What if two people request it at nearly the same time? | appointments.ts book and db.ts atomic use BEGIN IMMEDIATE and recheck availability. The partial index one_reserved_appointment independently prevents duplicate reservations |
| How does a status change? | appointments.ts transition loads the current status and owner, checks the allowed map and time, then updates status, activity and recipient notification together |
| Where is the type validated? | shared/contracts.ts slotForm and meetingUrl validate in both UI and API. slots.ts saves exactly one detail and database checks enforce the pair |
| What about changing a slot? | slots.ts editableSlot rejects booked or past slots and saveSlot checks overlap within a write transaction |
| What shows a student the link? | appointments.ts listAppointments projects link or venue only in Approved and only for the signed-in student’s appointment. Consultations.tsx renders the returned fields |
| How is the reliability score calculated? | D4 plan. Use a chronological event ledger, replay bounded 0–100 adjustments and link reversals to prior events. No D3 scoring UI or event mutation exists |
| How would waiting lists keep booking safe? | D4 plan. Keep waitlist entries separate and route accepted offers through the reservation invariant |
| What was generated, reviewed and changed? | docs/ai-usage-log.md and each member's contribution summary. Show a specific diff and measured result from actual work |
| How did you test the difficult paths? | tests/api.test.ts BOOK-02 and DB-01, tests/browser/portal.spec.ts UI-02 and docs/test-results.md |

## Small live rehearsal exercises

- Hesshan can add a stricter min-length hint for Location, make frontend and backend agree, and demonstrate SLOT-02 with a fixture.
- Lee can add a visible explanation to conflict handling in Manage slots, then demonstrate rejected overlaps and adjacent time boundaries.
- Muhammad Ilyas can change the rejection notice wording and update a test to verify the recorded reason and recipient.
- Each member should be able to demonstrate the two portals, explain the reservation and activity rules, show one authored GitHub commit, and explain how a failing case was diagnosed.
