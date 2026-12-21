# Database consistency review

A user has exactly one seeded role profile. Slots are owned by lecturer profiles and appointments by student profiles. Each appointment references its slot for lecturer ownership and uniqueness. Its scheduling fields preserve history across edits made after all active requests have been closed. A partial unique index reserves a slot for one Pending, Approved or Completed appointment. Slot queries and write checks exclude times that have started and removed slots. Overlap checks run under serialized SQLite writes. Logs and notifications are inserted in the same transaction as the booking change. Soft removal preserves foreign keys.

```mermaid
erDiagram
    USERS ||--o| STUDENTS : describes
    USERS ||--o| LECTURERS : describes
    USERS ||--o{ SESSIONS : authenticates
    USERS ||--o{ APPOINTMENT_LOGS : acts
    USERS ||--o{ NOTIFICATIONS : receives
    LECTURERS ||--o{ SLOTS : publishes
    STUDENTS ||--o{ APPOINTMENTS : requests
    SLOTS ||--o{ APPOINTMENTS : receives
    APPOINTMENTS ||--o{ APPOINTMENT_LOGS : records
    APPOINTMENTS ||--o{ NOTIFICATIONS : triggers
```
