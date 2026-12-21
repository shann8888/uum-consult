# Requirements analysis

PALATAU's submitted D1 (six pages) defines scope and requirements. D2 (eight pages) supplies interface and design evidence. The seven-page course rubric defines assessment evidence and timing. The user’s development brief requests a secure integrated D3 reference and leaves assessed modifications and participation to the group.

## Problem, actors and boundaries

Booking via messages or in person scatters information and creates conflicts. UUM Consult centralizes availability and decisions. Students search, request, track and cancel their consultations. Lecturers publish time slots, review their own requests, see confirmed appointments in date order and record completion. Booking requires authentication. Payments, public booking, official identity integration, an administrator role and external notifications are outside the D3 scope.

| D1 identity | Required behavior |
| --- | --- |
| FR01 | Both roles sign in to authorized functions |
| FR02–03 | Lecturer creates dated slots with valid times and Online URL or Face-to-Face location |
| FR04–07 | Search by lecturer, date and mode, request a Pending booking, view own status and approved details, cancel an eligible booking |
| FR08–11 | Review own requests, approve or reject Pending, see scheduled Approved in order, complete after end |
| FR12–13 | One live request per slot, past slots stay closed, cancellation and rejection release eligible slots, exact five allowed state transitions |
| NFR01–02 | Role and ownership checks, hashed passwords, simultaneous requests cannot double book |
| NFR03 | 95% of ordinary actions within two seconds at up to 100 concurrent users |
| NFR04 | At most four action clicks from dashboard for the basic booking path, desktop and mobile |
| NFR05–06 | 99% availability during teaching weeks, current Chrome, Firefox, Edge and Safari |
| NFR07 | Modularity and documented extension points |

## D1 and D2 reconciliation

- D2 p. 3 depicts FR01–FR12 by actor. D1 FR13 remains authoritative for state rules. D2 p. 8 illustrates the same branches in a status guide.
- D2 p. 4 models concrete slots and an availability flag. D2 pp. 5–6 describe recurring availability and exceptions without a concrete slots table. D3 materializes lecturer-created slots and derives effective availability from state and time.
- D2 p. 6 models appointment participants and includes ADMIN in the role field. D1 describes one requesting student, one lecturer and two roles. D3 uses a student foreign key and derives the lecturer through the slot.
- D2 p. 6 duplicates timing and mode in appointments and includes a lecturer default URL. Each D3 appointment points to its slot and preserves the submitted schedule and details as a snapshot for history. Students see location or URL after approval under FR06.
- D2 p. 5 shows the student's availability search, transactional conflict detection, a Pending insert and an activity log. The sequence leaves authentication implicit. D3 enforces role checks and adds notification writes while preserving the conflict outcome.
- D2 pp. 7–8 establish lecturer/date/type controls, date cards, request lists, status pills and lecturer actions. D3 extends those patterns with dashboards, a calendar, profile and in-app inbox. The student-facing availability cards omit the detailed venue until approval.
