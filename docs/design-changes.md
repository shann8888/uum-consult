# Design change record

| Decision | Basis | Validation |
| --- | --- | --- |
| Concrete slots using one lecturer FK | D1 FR02 and D2 class/UI. D2 rules and exceptions are optional later scheduling features | Slot creation, overlap and owner tests |
| Derive open/held/booked from time and persisted state | Reconciles class flag with database, avoids two mutable sources of availability | Concurrent reservation and release tests |
| Snapshot booking time, mode and detail | Retain historical appointment context when an unused slot is edited after cancellation or rejection | Integration test compares historical and edited snapshots |
| Two role profiles and no participants junction | D1 actors and D2 use cases | API ownership tests |
| Cancel before start, complete after end, approve future slots | FR07/11/13 and requested lifecycle guardrails. Lecturer can reject a Pending request that was left open past its start | State tests |
| Close already-booked slot edits and keep soft-removed slots | Preserve all bookings and their references | Mutation tests |
| Hide student venue or link until Approved | D1 FR06 takes precedence over D2 availability example. Completed records keep mode and status in student history | Approved detail visibility and privacy tests |
| Local auth, notes, inbox and audit trail | User’s D3 additions and D2 booking timeline | Session, transaction and notification checks |
| Decision buttons in the list, status guide and held-slot note | D2 Figures 1 to 3 show them, the first build only had them inside the details dialog | UI-04 |
