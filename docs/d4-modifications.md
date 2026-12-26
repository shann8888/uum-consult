# D4 code modifications and testing

All four compulsory modifications were built on their own branch, linked to an issue, merged through a pull request, and tested in the API and in Microsoft Edge. The D3 version is kept as tag `v1.0.0-d3`, and its screenshots in [evidence/d3](evidence/d3) show the system before these changes.

Hesshan A/L Panjacharam (Role A) wrote and committed all the code, as agreed with the lecturer. Roles A, B and C below show module responsibility.

| Modification | Module responsibility | Issue | Branch | Pull request | Commits |
| --- | --- | --- | --- | --- | --- |
| 1. Consultation status | Role C, Muhammad Ilyas Bin Mohamad Sofi | #1 | feature/booking-status | [#6](https://github.com/shann8888/uum-consult/pull/6) | 6ce9443, 5e96448, 50a47cd |
| 2. Prevent double booking | Role B, Lee Kar Kit | #2 | feature/double-booking | [#7](https://github.com/shann8888/uum-consult/pull/7) | fbc6685, 43920e7, 95a735a |
| 3. Consultation type | Role A, Hesshan A/L Panjacharam | #3 | feature/consultation-type | [#8](https://github.com/shann8888/uum-consult/pull/8) | 7586108, 0a2e094 |
| 4. Improve an existing function (search) | All three members | #4 | feature/search-improvement | [#9](https://github.com/shann8888/uum-consult/pull/9) | 754b0e8, e7ecb83 |

## Modification 1: Consultation status

- **Original function:** the lecturer approves, rejects or completes a request, and the student cancels. Allowed changes: Pending to Approved to Completed, Pending to Rejected, and the student cancelling.
- **Problem:** if the request changed while another window was open, the user only saw "This status change is no longer available." Only the server code checked the flow; the database accepted any status.
- **Code modified:** `database/migrations/002-status-flow.sql` (trigger), `server/appointments.ts` (`alreadyDone` messages and `currentStatus`), `server/errors.ts`, `server/app.ts`, `src/api.ts`, `src/Consultations.tsx`, `src/styles.css`.
- **Improvement:** the database itself refuses any other status change. A stale action gets a clear message such as "This request was already cancelled by the student.", nothing is saved, and the open window shows the new status.

## Modification 2: Prevent double booking

- **Original function:** one slot can hold only one active request (unique index `one_reserved_appointment`), so two students cannot book the same slot.
- **Problem:** one student could still book two consultations at the same time with different lecturers.
- **Code modified:** `server/appointments.ts` (clash check inside the booking transaction), `database/migrations/003-student-clash.sql` (trigger), `shared/contracts.ts`, `server/app.ts`, `src/Student.tsx`, `src/styles.css`.
- **Improvement:** an overlapping request is refused with a message naming the clashing consultation. The database refuses it too. Find a slot shows "Clashes with your consultation" instead of the Request slot button. Back-to-back times are allowed, and cancelled or rejected requests free the time. The D3 unique index stays.

## Modification 3: Consultation type

- **Original function:** the lecturer chooses Face-to-Face (venue) or Online (meeting link) when creating a slot. Students see the venue or link only after approval.
- **Problem:** the form showed one general error at the bottom, switching type cleared what was typed, and a mixed-up detail gave `Unrecognized key: "meetingLink"`.
- **Code modified:** `shared/contracts.ts` (`fieldErrors()`), `server/app.ts`, `src/api.ts`, `src/Lecturer.tsx` (slot form), `src/styles.css`.
- **Improvement:** each wrong field shows its own message underneath, the venue and link are kept when switching type, hints explain when students see the details, and the server sends the same field messages.

## Modification 4: Improve an existing function (search)

- **Original function:** Find a slot searched by lecturer, one exact date and consultation type.
- **Problem:** a student had to check each day one by one, and nothing showed the soonest free time.
- **Code modified:** `shared/contracts.ts` (`until` and its rule), `server/slots.ts` (date range), `src/Student.tsx` (Until field, Earliest available badge, empty message), `src/styles.css`.
- **Improvement:** one search covers a range of days in time order (slot ID breaks ties). The first slot the student can actually book is marked "Earliest available". A range that ends before it starts gets a clear message.

## D4 test cases

| ID | Test case | Input | Expected result | Actual result | Pass/Fail |
| --- | --- | --- | --- | --- | --- |
| STATUS-01 | Database blocks a wrong status change | Direct database updates: Pending to Completed, Approved to Rejected, Approved to Pending, Completed to Cancelled | Each refused with "Invalid consultation status change"; Pending to Approved to Completed allowed | As expected | Pass |
| STATUS-02 | Action on an old screen | Student cancels, then the lecturer approves; lecturer rejects, then the student cancels | 409 with "This request was already cancelled by the student." or "...rejected by the lecturer." and `currentStatus`; history still 4 rows | As expected | Pass |
| UI-05 | Open window shows the new status (Edge) | Lecturer opens Approve, student cancels in another browser, lecturer confirms | Blue note, Cancelled badge, no Confirm button | As expected | Pass |
| BOOK-06 | Student time clash | Book Dr Mira 10:00-10:45, then Dr Rafiq 10:15-10:45, then Dr Nadia 10:45-11:15; cancel the first and retry Dr Rafiq | Dr Rafiq refused with a message naming the clash; Dr Nadia allowed; Dr Rafiq allowed after cancelling | As expected | Pass |
| BOOK-07 | Overlapping requests at the same moment | One student sends two overlapping requests together | One 201 and one 409; one Pending booking | As expected | Pass |
| BOOK-08 | Database blocks a clash | Direct database insert overlapping the same student's booking | Refused with "Student time clash" | As expected | Pass |
| UI-06 | Clash warning on Find a slot (Edge) | Student with "Database schema review" at 2:00-2:30 pm opens Find a slot for that day | 2:00 pm slot shows the clash note and no Request slot button; 10:00 am slot can be requested | As expected | Pass |
| TYPE-01 | One message per wrong field | Online slot with "not-a-link" and end 09:00; face-to-face venue "ab" plus a link; online slot plus a venue | `fields` gives one plain message for each wrong field | As expected | Pass |
| UI-07 | Slot form keeps details and shows field errors (Edge) | Type a venue, switch to Online, type "not-a-link", switch back and forth, end before start, publish | Venue and link kept; errors under Meeting URL and End time; corrected slot publishes | As expected | Pass |
| SEARCH-01 | Search a range of dates | Slots on day D, D+2 and D+5; search D to D+2; Until only; Until before the start date | D and D+2 in time order; the same with Until only; 400 with `fields.until` | As expected | Pass |
| UI-08 | Date range and earliest badge (Edge) | Date tomorrow, Until the day after | 3 slots, one "Earliest available" badge on the first row; a clear message for a wrong range | As expected | Pass |

## Minimum tests from the project brief

| Required test | Test IDs | Result |
| --- | --- | --- |
| Successful login | AUTH-01, UI-01 | Pass |
| Invalid login | AUTH-02 | Pass |
| Successful booking | BOOK-01, UI-02 | Pass |
| Double booking | BOOK-02, BOOK-06, BOOK-07, BOOK-08, UI-06 | Pass |
| Booking cancellation | BOOK-03, UI-05 | Pass |
| Approval and rejection | BOOK-01, BOOK-04, UI-04 | Pass |
| Completed consultation | BOOK-05 | Pass |
| Face-to-face consultation | SLOT-01, TYPE-01, UI-07 | Pass |
| Online consultation | SLOT-01, TYPE-01, UI-02, UI-07 | Pass |

## Test run, 26 December 2026

Run on Hesshan's laptop (Windows 11, Node.js 26.13.1) on the final D4 code in `main`.

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed |
| API tests | `npm test` | 21 of 21 passed |
| Browser tests in Microsoft Edge | `npx playwright test --project=edge` | 8 of 8 passed |
| Performance test | `npm run test:perf` | Not run for D4 |

GitHub Actions also runs the type check, lint, API tests, build and Edge browser tests on every pull request and on every push to `main`.
