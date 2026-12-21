# Technical architecture

React and TypeScript render the role-specific portal. Vite compiles the browser bundle. Express serves the bundle and JSON API from one loopback origin. Node 24 provides SQLite, password derivation and secure random values. The services own permission checks, SQL transactions and status rules. SQLite migrations are shared by development, production builds and tests. Dates display in Asia/Kuala_Lumpur and persist as UTC ISO strings.

- Foundation: setup and migrations, authentication, UI shell and typed contracts.
- D3: concrete slot scheduling, filtered list/calendar, booking lifecycle, in-app inbox and history.
- D4: statuses and conflict recovery, type guidance, smart search, attendance ledger and waiting list.
- D5: full regression, release evidence, code walkthroughs and presentation.

```mermaid
flowchart LR
    Student & Lecturer --> React
    React -->|same-origin JSON and session cookie| Express
    Express --> Auth
    Express --> Slots
    Express --> Appointments
    Express --> Notifications
    Auth & Slots & Appointments & Notifications --> SQLite
```
