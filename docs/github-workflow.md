# GitHub workflow

This repository holds the working system. The D1 README and early foundation work are in the group's earlier repository, benedictCode/palatau_se_project.

1. Update `main`, then create a branch for one change, for example `feature/consultation-type`.
2. Capture the behaviour before the change (a screenshot or a failing test).
3. Make the change, add a test, and run `npm.cmd run lint`, `npm.cmd run typecheck` and `npm.cmd test`.
4. Commit only the related files with a message that says what changed, for example `Validate meeting link domain for online slots`. Avoid `update`, `final` and `changes`.
5. Push the branch, open a pull request with the template, record the test result, then merge.
6. Tag a milestone only after its tests pass: `v1.0.0-d3`, `v1.1.0-d4`, `v2.0.0-final`.

Commits use the real author and real date. Every member commits from their own account, including documentation and test evidence.

## D4 branches

| Branch | Change |
| --- | --- |
| feature/booking-status | Modification 1 |
| feature/double-booking | Modification 2 |
| feature/consultation-type | Modification 3 |
| feature/smart-search | Modification 4 |
| feature/attendance-reliability | Innovation: consultation reliability score |
