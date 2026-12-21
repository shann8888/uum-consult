# Working on UUM Consult

Use the submitted D1 requirements and D2 designs with the change record in docs. Keep the original PDFs outside the repository. Update the implementation, tests, API contract and traceability together when behavior changes.

- Keep server-side role and ownership checks for all protected actions.
- Put booking state changes, including associated activity and notification writes, in one SQLite transaction.
- Keep the database reservation constraint and Malaysia timezone handling. Add versioned migrations for schema changes.
- Use fictional fixtures and isolated test databases. Keep generated data, credentials, dependencies and test caches out of Git.
- Run lint, typecheck, build and API tests. Run the browser suites for UI changes and record observed results.
- Each contributor reviews, tests, explains and commits their own work with their own account. Record AI-assisted work and human changes using the evidence templates.
