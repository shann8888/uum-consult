# AI usage log

| Date | Activity | Output and attribution | Evidence |
| --- | --- | --- | --- |
| 12 December 2026 | Codex assisted with document review, D3 implementation, architecture, UI, seed fixtures, tests and documentation | Generated integration reference in the working copy. Individual review, edits and ownership evidence remain to be entered by each member | Source files, traceability and executed test results |
| 21 December 2026 | Claude Code compared the system with the rubric and D2, then edited code and documents at Hesshan's request | Added list actions (Approve, Reject, Cancel, Mark completed), the status guide and held-slot note from D2 Figures 1 to 3, a Windows starter file and Edge browser tests. Hesshan still has to review and record personal changes | src/Consultations.tsx, src/Student.tsx, tests/browser/portal.spec.ts UI-04 |
| 21 December 2026 | Claude Code suggested three wordings for the approval confirmation message and gave the edit script | Hesshan chose the wording, ran the change, passed the type check and committed it | src/Consultations.tsx, commit 6cf030f |
| 26 December 2026 | Claude Code planned the four D4 modifications, wrote each change and its tests as a copy-paste script, ran it on a temporary copy first, and drafted the pull request descriptions and docs/d4-modifications.md | Hesshan ran every script, the type check, lint, API tests and Edge browser tests, made every commit and merged pull requests #6 to #9 | Commits 6ce9443 to e7ecb83, pull requests #6 to #9 |

For each new entry record date, AI tool and purpose, files suggested/generated, what the student independently reviewed or changed, associated tests and observed results, commit link and any limitations. Add the evidence only after the work occurs.
