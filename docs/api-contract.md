# API contract

The JSON API is mounted at /api on the same origin. Write requests use application/json, including an empty object for logout, remove and read actions. Authentication uses the HttpOnly uum_session cookie. Response types, enums and validators live in shared/contracts.ts. Instants are UTC ISO strings. Scheduling inputs use Malaysia dates and times.

| Method and route | Actor | Input | Output |
| --- | --- | --- | --- |
| POST /auth/login | Public | email, password | 200 Profile, Set-Cookie |
| GET /auth/me | Public | None | 200 Profile or null |
| POST /auth/logout | Public | Empty JSON object | 204, expires cookie and removes the session |
| GET /lecturers | Either | None | 200 Lecturer[] |
| GET /slots | Student | Optional lecturer ID, date YYYY-MM-DD, mode | 200 Slot[] without venue or URL |
| GET /lecturer/slots | Lecturer | None | 200 owned Slot[] including reservation state and type details |
| POST /lecturer/slots | Lecturer | date, start, end, mode and type-specific field | 201 { id } |
| PATCH /lecturer/slots/:id | Owning lecturer | Same full input | 200 { id } |
| DELETE /lecturer/slots/:id | Owning lecturer | Empty JSON object | 204 |
| GET /appointments | Either | None | 200 owned Appointment[] sorted by start. Students see venue or URL only in Approved |
| POST /appointments | Student | slotId, topic, optional notes | 201 { id, status: Pending } |
| PATCH /appointments/:id/status | Owning actor | status, plus reason for Rejected | 200 { status } |
| GET /appointments/:id/activity | Owning actor | None | 200 Activity[] |
| GET /notifications | Either | None | 200 own Notification[] |
| PATCH /notifications/:id/read | Recipient | Empty JSON object | 204 |
| PATCH /notifications/read | Either | Empty JSON object | 204, marks own inbox read |

A Face-to-Face input supplies location and an Online input supplies meetingLink. The time format is HH:mm and both times refer to the same date. Cancel is student-only. Approve, reject and complete are lecturer-only and use the owner scoped via the slot. Record details for another owner's record return 404.

Errors use JSON with an error string and may include a field path. Common statuses are 400 validation, 401 signed-out or invalid credentials, 403 wrong role or origin, 404 missing or outside ownership, 409 conflict, 415 wrong content type, 429 sign-in rate limit and 503 SQLite busy. A slot conflict returns the message defined by SLOT_UNAVAILABLE. For a stable D4 interface, review changes here and in the shared validators together.
