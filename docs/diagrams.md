# Editable diagrams

The ER diagram is in [database-design.md](database-design.md) and the system diagram is in [architecture.md](architecture.md).

## Use cases

```mermaid
flowchart LR
  S([Student]) --> L[Sign in and out]
  T([Lecturer]) --> L
  S --> F[Browse and filter availability]
  S --> B[Request consultation]
  S --> V[View own requests and approved details]
  S --> C[Cancel prior to start]
  T --> A[Create, edit and remove unused slots]
  T --> R[Review and decide own requests]
  T --> U[View upcoming consultations]
  T --> D[Complete after end]
  S & T --> I[View profile, history and inbox]
  B --> G[Enforce one reservation]
  A --> M[Validate mode and time]
```

## Class and service diagram

```mermaid
classDiagram
  direction LR
  class Profile {
    id
    role
    email
    name
  }
  class Slot {
    lecturerId
    startsAt
    endsAt
    mode
  }
  class Appointment {
    studentId
    slotId
    status
    topic
  }
  class Activity {
    previousStatus
    status
    at
  }
  class Auth {
    sessionProfile()
    loginService()
    logout()
  }
  class Slots {
    availableSlots()
    lecturerSlots()
    saveSlot()
    removeSlot()
  }
  class Appointments {
    book()
    transition()
    activity()
    notifications()
  }
  Auth ..> Profile
  Slots ..> Slot
  Appointments ..> Appointment
  Appointments ..> Activity
  Profile "1" --> "*" Slot : lecturer owns
  Profile "1" --> "*" Appointment : student requests
  Slot "1" --> "*" Appointment : history
  Appointment "1" --> "*" Activity : logs
```

## Booking sequence

```mermaid
sequenceDiagram
  actor Student
  participant Portal
  participant API
  participant Service as Appointment service
  participant DB as SQLite
  Student->>Portal: Filter by lecturer, date or mode
  Portal->>API: GET /api/slots
  API->>DB: Select future unreserved slots
  DB-->>Portal: Slots without private details
  Student->>Portal: Submit topic and notes
  Portal->>API: POST /api/appointments
  API->>Service: Validate Student session and request
  Service->>DB: BEGIN IMMEDIATE and recheck slot
  alt Reservable
    Service->>DB: Insert Pending, activity and notifications
    Service->>DB: COMMIT
    API-->>Portal: 201 Pending and appointment ID
  else Unavailable
    Service->>DB: ROLLBACK
    API-->>Portal: 409 consultation slot no longer available
  end
```
