# D4 and D5 roadmap

## Four compulsory D4 modifications

The integrated D3 baseline already implements the D1 lifecycle, type validation and simultaneous booking protection. Establish a reproducible weakness in the present implementation before modifying it. Keep a baseline revision and capture the relevant existing behavior, code location, weakness, actual improvement, before-and-after evidence, tested inputs and results, author and pull request.

| Modification | Candidate based on the D3 reference | Acceptance evidence |
| --- | --- | --- |
| 1. Consultation status | A user acting on stale data receives a broad conflict and must infer the new state. Role C can return a typed, permission-safe conflict, show changed state in the open dialog, and add idempotent operation or state-race evidence | Concurrent actor tests, status/log migration if needed, direct demonstration and audit output |
| 2. Double-booking | D3 serializes writes and tests simultaneous requests to one server. Role B can measure cross-process writer contention and add bounded handling of busy responses, including refreshed availability or an idempotent retry policy | Separate server/connection tests, fallbacks and exactly one reservation under contention. Retain the SQLite unique index |
| 3. Consultation type | D3 shows a generic validator issue. Role A can add field-specific type guidance, preserve drafts across type switches, and validate relevant details consistently | Browser and API tests for switching, invalid URL/venue and approved-only details |
| 4. Improve existing search | D3 filters by lecturer, exact date and mode. Add earliest available recommendation, date ranges, preferred time, and deterministic alternatives after conflict. Use chronological order with slot ID as tie-breaker. Retain list/calendar usability. A owns accessible controls, B owns filter/query and calendar behavior, and C owns stale booking alternatives and integration evidence | Baseline screenshots, per-member diffs, empty-state guidance, filter and recommendation tests, and the same D1 reservation rules |

## Reliability score and attendance

Use an attendance record separate from the original appointment status and keep FR13 transitions. Only the owning lecturer records outcomes after end. An elapsed clock alone has no scoring effect. Model the lifecycle: lecturer records missed consultation, student receives notice, student may explain within 48 configurable hours with optional evidence, lecturer accepts or rejects with a reason, finalize a score event and notify the student, and support reconsideration. Define explicit review and deadline behavior before implementation. Pending explanations create no penalty. Any extra status transition requires recorded design approval.

New students begin at 100. Attendance adds five; timely cancellation at least two hours before start, accepted reasons and lecturer cancellation add zero; an unjustified late cancellation subtracts five; a finalized unexcused miss subtracts twenty. Categories are Excellent 90–100, Good 75–89, Needs Improvement 60–74, Low Reliability below 60. Store appointment, adjustment, reason, timestamps and responsible actor in a ledger. Enforce uniqueness by source decision and reverse by an explicit event linked to the original. Recompute chronologically in a transaction with 0–100 bounds and deterministic ties. Show history to authorized parties only. Keep score advisory, explainable and recoverable.

If optional evidence is implemented, authorize access by appointment ownership, allowlist low-risk formats, validate signatures and maximum size, generate storage names outside the static tree, and use only fictional evidence in demos. Keep collection minimal and define retention with the team. Never publish rankings or use the score to exclude students automatically.

## Waiting list

Store distinct non-reservation entries per student and slot. Default to first come, first served. Allow join/leave and notify or offer after release. If a lecturer considers urgency or score, retain transparency and reviewability. Store offer and acceptance history. Use the booking transaction and unique reservation constraint when an offer is accepted. Allow at most one acceptance to create an active booking. The waiting list remains optional.

## D5

- Integrate D4 only after member review, traceability update and regression. Document remaining known limitations and confirm the correct release tag.
- Prepare final report, requirements and updated diagrams, test evidence, meaningful contribution summaries and a lecturer-accessible repository link.
- Run a clean Windows install and rehearsed offline demo. Test real devices and Safari where available and keep browser and performance claims scoped to observed evidence.
- Have all three members demonstrate both roles, open and explain their own code and commits, make a small independent code change, discuss AI assistance and answer likely questions from the code guide.
