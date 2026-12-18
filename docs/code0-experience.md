# Code0 development activities

The repository contains a Code0-generated approved-plan checklist in commit d8812c7, with subsequent changes in 44a6135 and 112c5dd. It marks seven documentation tasks complete. Five are described below. These are design activities under one plan. The checklist does not establish the authorship of individual lines of application code or the original prompts.

| Activity and artifact | Code0 contribution | Independent check during Codex recovery | Outcome |
|---|---|---|---|
| [Architecture](architecture.md) | Planned a modular monolith and React to REST boundary | Traced the issue route through controller, service and model. Sent health requests directly and through Vite. | Kept the service architecture. Both requests returned 200 with MongoDB connected. |
| [Database design](database-design.md) | Proposed entities, references and indexing | Compared current Mongoose schemas with the design and exercised concurrent creates | Project memberships embed roles. A compound key and project sequence support distinct issue identifiers. |
| [API design](api-design.md) | Specified versioned routes, bearer authentication and response envelopes | Exercised anonymous, outsider and member requests | Current routes use issues. Tests confirmed 401 without a session, 404 outside a project and 403 for non-admin assignment. |
| [Business rules](business-logic.md) | Proposed TF-IDF, weighted risk, mandatory QA checks and release penalties | Ran similarity, score and independent-review tests. Checked a high-risk blocker with a numerical score of 98. | Retained explainable weights, extended the workflow to six states and separated the blocking decision from the score. |
| [Testing strategy](testing-strategy.md) | Identified isolation, functional flows and negative cases | Ran the local MongoDB workflow including rejection, retry, closure and revoked access | Node test runner and Supertest exercised real persistence. The original interrupted batch provides no proof of success. |

## Attribution and personal review

Codex performed the recovery checks above and implemented the counter, stricter QA and role rules, history-based scoring, release evidence checks, session revocation, UI changes and additional tests. The results describe this workspace after recovery.

Akhil's personal verification has not been recorded. Before submitting, review these five activities against the original Code0 session, run the README demonstration and record the date, what you checked independently, any discrepancy and the decision you made. Include prompts or screenshots only if genuine and safe to share. Keep private extension data out of the public repository.
