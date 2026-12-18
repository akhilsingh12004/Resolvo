# Development Progress

## Current results on 2026-12-18

The [README](../README.md) is the current runbook. Recovery details follow the historical ledger. Local MERN workflows verified. Atlas and external deployment were not tested. The tracked Code0 checklist supports three selected design activities. Akhil reported successful manual application testing. Automated checks are recorded separately.

| Sequential check | Result |
|---|---|
| Backend tests | 18 of 18 passed |
| Local MongoDB integration | 1 of 1 passed, random isolated database, connection closed |
| npm.cmd --prefix frontend test | 3/3 issue policy and 3/3 React component tests passed |
| npm.cmd --prefix frontend run test:e2e | 1/1 Playwright workflow passed after Vite build |
| Vite production build and Oxlint | Passed, no lint warnings |
| Backend build | Entry syntax passed |
| Backend and frontend npm audits | Zero vulnerabilities reported for each |
| Direct and Vite-proxied health | HTTP 200 connected |

The integration test includes invalid credentials, profile, membership, role denial, cross-project access and release rejection, module edits, invalid status jumps, mandatory fix text, rejection and retry, self-approval prevention, closure, CI failure, duplicate scoring, atomic keys, membership removal and token revocation. See backend/tests/workflow.test.js. Baseline and final checks exited. There is no evidence identifying a specific cause for the earlier interruption.

## Authentication hardening verification (2026-12-18)

The approved authentication and project-authorization hardening work is implemented. Registration returns the same generic 202 response for new and existing addresses and no longer signs users in automatically. Login uses comparable scrypt work for unknown accounts; versioned hashes declare their scrypt parameters, and legacy hashes are upgraded on successful login. Tokens remain valid for 24 hours, carry validated claims and a persisted session ID, and are checked against the session record on each authenticated request. `/auth/logout` revokes the current session; `/auth/logout-all` invalidates every token for the account.

Authentication IP limits and normalized-account login limits use shared MongoDB-backed buckets whose persisted identifiers are hashed and whose documents expire through a TTL index. Membership additions atomically reject concurrent duplicates. Archived projects remain readable; project, issue, release, membership and comment writes are rejected until an admin explicitly reactivates the project.

The final sequential plan verification completed:

| Command | Observed result |
|---|---|
| `npm.cmd --prefix backend test` | Passed, 18/18 tests |
| `npm.cmd --prefix backend run test:integration` | Passed, 1/1 isolated MongoDB workflow, including generic registration response, session revocation, legacy hash upgrade, concurrent shared rate-limit increments, duplicate membership race, archive restrictions and reactivation |
| `npm.cmd --prefix frontend run build` | Passed, Vite production bundle |
| `npm.cmd --prefix frontend run lint` | Passed, Oxlint with no warnings |
| `npm.cmd --prefix backend run build` | Passed, backend entry-point syntax check |
| `npm.cmd --prefix backend audit --fetch-retries=0 --fetch-timeout=10000` | Passed, zero vulnerabilities |

During implementation, the first integration attempt for the rate-limit store exposed Mongoose's requirement for `updatePipeline: true`; after adding the option, the integration check passed. The archive test was corrected to use the implemented release-list/readiness endpoints and the comment endpoint's 201 response. No application services were left running.

The submission tree uses backend/ and frontend/ with a single root README.md. See the Git cleanup record below. Local credentials remain ignored.

## Historical snapshot from 2026-12-17


Updated: 2026-12-17 (verification recovery)

## Phase status

| Phase | Status | Completed in this workspace | Follow-up / blocker |
|---|---|---|---|
| 1. Foundation | Partial | Express/Mongoose setup, environment checks, health endpoint, CORS/Helmet/rate limit, standard responses, separate app/server, current-directory root scripts, frontend proxy and global ignore rules. Latest backend syntax/test and frontend build checks pass. | Atlas URI is not configured; cannot verify real DB connection. |
| 2. Authentication | Partial | Register/login/current-account/logout endpoints, 24-hour signed bearer token, password hashing, frontend sign-in/register. | Uses scrypt instead of required bcrypt; uses handwritten validation rather than Zod; browser stores token in sessionStorage; logout doesn't revoke tokens; add token revocation and lockout. |
| 3. Projects and teams | Partial | Create/list/read/update/archive projects; add/remove registered members; project role enforcement and membership-scoped project reads. | Search/filter, owner transfer, safe delete semantics, project statistics endpoint, robust member administration tests. |
| 4. Issues | Partial | Issue model, create/list/detail/edit, project-scoped keys, filters, severity/priority/module fields, admin assignment to project developers, comments/activity, and project release association. | Key allocation can race under concurrent creates; no full field-level Zod validation or polished issue editing interface. |
| 5. Kanban | Partial | Responsive status columns, risk/severity indicators, search/filter, server-persisted transition actions, and QA pass/reopen form. | No drag-and-drop; actions are buttons. Server rejects unauthorized transitions; browser workflows/rollback behavior need E2E verification. |
| 6. Duplicate detection | Partial | Pure TF-IDF/cosine service with exact title matches and top-five threshold results; invoked while creating issues and potential matches are surfaced in a notice. Comparisons use existing issues from that project. | Text similarity is advisory and corpus-limited; validation and UI review needed for edge cases and explanations. |
| 7. Risk scoring | Partial | Documented severity/frequency/recency formula and factor breakdown; list responses include severity-based baseline risk. | Frequency and recency are not derived from stored project issue history; update persistence/display and full factor tests. Category bands follow requested 0–24/25–49/50–74/75–100. |
| 8. QA quality gates | Partial | Mandatory test-case, pass, regression, and documentation checks enforced on QA transitions; verification history and reopening invalidation are recorded; QA form supports pass/reopen. | No independent fix-submitter field; QA actor separation and evidence persistence need database-backed tests and review. |
| 9. Releases | Partial | Release model, admin create/update APIs, project-scoped issue association, readiness API, blocker/coverage/CI calculation, and Releases UI. | No release editing UI, override workflow, release-level QA history, or DB integration tests. |
| 10. Dashboard and analytics | Partial | Dashboard reads current project issues; project list statistics use aggregation; Analytics page shows real issue status/severity/module breakdowns. | No time trends, team workload, hotspot history, Recharts, or dedicated aggregation endpoint. |
| 11. Frontend | Partial | Responsive sign-in/register, overview, projects, issues/search/filter, details/comments/activity, board, team, releases, analytics, loading/empty/error states. | No React Router/deep links, true drag-drop, light/dark theme control, several requested account/landing/QA pages, accessibility or browser automation. |
| 12. Security/code quality | Partial | Helmet, explicit CORS, limits, rate limiting, signed tokens, project membership checks, safe public user projections, ignored env/dependencies. | bcrypt/Zod and robust token revocation/rate controls needed; perform end-to-end authorization/security review. |
| 13. Testing | Partial | Backend health/auth/unknown-route and business-logic tests use Node test runner + Supertest. Recovery run: 15/15 passed. Frontend build and lint executed. | User requested Vitest; install remains pending. Atlas-backed integration tests and frontend unit/E2E remain. |
| 14. Demo data | Not started | No fake accounts/data are presented. | Add an idempotent opt-in seed script and separately document test-only credentials. |
| 15. Documentation | Partial | This progress ledger and root README describe implementation and known limits. | API docs, verified setup/test report, screenshots, deployment evidence. |
| 16. Deployment | Partial | Env-based frontend API base and Vite local proxy. | Configure and test Vercel/Render rewrites/CORS/secrets only after approval; no deployment performed. |

## Verification recovery record (2026-12-17)

Checks were run one at a time; no dependencies were installed and no application code was changed except the confirmed malformed-JSON error-code mapping in `backend/src/middleware/error.js`.

| Check | Result |
|---|---|
| `npm --prefix backend test -- --test-timeout=15000` | First run: 14/15 passed; malformed JSON returned `INVALID_REQUEST` instead of `VALIDATION_ERROR`. After fixing that mapping, rerun: **15/15 passed** in about 1.1 seconds. npm's displayed script line did not show the timeout option, so do not treat it as a verified runner-level timeout. |
| `npm --prefix frontend run build` | **Passed**, Vite production build completed in under one second. |
| `npm --prefix frontend run lint` | **Passed with one warning** at `frontend/src/App.jsx:135`: `react(set-state-in-effect)` for an effect calling `setError`. |
| `npm --prefix backend run build` | **Passed**, `node --check src/server.js`. |
| `npm --prefix backend start` | **Cannot start**: exits immediately with `Missing required environment variable: MONGODB_URI`. No `backend/.env` exists and the process has no `MONGODB_URI` or `JWT_SECRET`. No secret values were read. |
| Frontend dev server | An existing Vite process (PID 37812) was already listening on IPv6 `::1:5173`; `curl.exe --noproxy "*"... http://localhost:5173` returned **HTTP 200**. It was left running and not terminated. |
| `npm audit` | Not run during recovery; left pending rather than add a network-dependent check. |

### Previous interruption investigation

- At recovery start, PowerShell reported **no active shell sessions**. The previously interrupted commands had no surviving test/build process to collect.
- Backend tests use `node --test`, not watch mode. Tests use Supertest and an injected Mongo status function; they do not call `mongoose.connect`, so they create no database connection.
- Backend connection setup has `serverSelectionTimeoutMS: 5000`, but startup did not reach MongoDB because required environment validation failed first.
- The recorded prior check batch launched tests, build, lint, syntax check, and audit concurrently. The runtime later reported the tool executions were interrupted. This establishes that the checks were parallel and then interrupted, but does **not** prove which process caused the interruption or that the tests themselves hung.
- The frontend Vite process was already active outside the current PowerShell sessions. A second Vite start was refused by its project lock; the existing listener was confirmed healthy and left untouched.

No Atlas connectivity, database-backed workflow, or browser end-to-end result is claimed.

## Known inconsistencies and decisions

- The user specified top-level `backend/` and `frontend/`; those are the active application roots. The prior `resolvo-backend/` and `resolvo-frontend/` trees appear as deleted in Git and should be reviewed before commit; they were not restored.
- `development-roadmap.md` puts JWT setup in Phase 0 while the current implementation request separates auth. This progress follows the current request.
- Older docs use `bugs`; current implementation uses `issues` as the user-facing term and model.
- Older QA lifecycle says `Resolved → Closed`, while the newer workflow includes `Ready for QA` and `Testing`. The implementation uses `open → in_progress → ready_for_qa → testing → resolved → closed`; update docs and test the role-specific transitions.
- Older risk formula/categories differ from the latest requested category thresholds; retain explainable 40/30/30 formula but use the latest category bands.
- No database-backed or user acceptance outcomes are claimed.

The original follow-up suggestions for additional Code0 reviews were optional. The [activity log](code0-experience.md) identifies three documented activities and their evidence.

## Recovery audit on 2026-12-18

Codex inspected main at 22c0d82. HEAD root scripts point to resolvo-* health scaffolds, already absent on disk. Current scripts and imports use untracked backend/ and frontend/. Both README paths have the same HEAD blob and share a Windows file. No cleanup performed. Both npm ls checks passed. Node 22.16.0, npm 10.9.2. Existing Vite PID 37812 returned 200 on localhost:5173. Local MongoDB listens on loopback 27017. No backend environment file or process credentials. Code0 task checklist exists, experience file empty. Priorities are isolated integration tests, assignment and QA enforcement, historical risk, release evidence, stale client data, editing, logout and documentation.

### Baseline and workflow recovery

All 15 existing tests passed, frontend build and backend syntax passed, lint warned on workspace loading, backend audit reported zero vulnerabilities. No stall reproduced. Generated ignored backend/.env for local MongoDB. Direct and proxied health returned 200 connected. Added token version checks, atomic issue sequence, role checks, scoped duplicate references, fix attribution and strict QA transitions. Isolated Supertest/MongoDB workflow passed, including concurrent keys and QA retry. Mongoose warned about deprecated update options.

### Risk, readiness and UI

Connected history to 40/30/30 risk. Added issue-specific blockers, explicit missing evidence, closure and QA rates, release editing, project modules, issue editing, sorting, drag actions and fix descriptions. Repaired sign-out and refreshed affected data. Build and lint passed. Browser smoke on a disposable database covered registration, project with modules, release with 95% coverage and CI passed, insufficient data, critical issue creation/edit, board button transitions to Ready for QA, named blocker and sign-out. Disposed test database and listener. Corrected the empty QA gate label afterward. Drag gesture, mobile and multi-account QA UI were not exercised.

### Final startup and repository checks

A fresh Vite instance returned 200 on 5183. Backend health returned 200 connected directly on 3000 and via both Vite ports 5173 and 5183. Closed temporary servers and Mongoose. The existing 5173 listener was preserved. Both package manifests matched lockfile direct dependencies. Git diff whitespace check passed with Windows line-ending warnings. Checked tracked HEAD and current Git-visible files for common credential patterns. No real credentials identified. Replaced the URI template with a credential-free loopback example. Confirmed backend/.env, frontend/.env and new .code0 files are ignored. Pattern checks are limited and do not certify every historical commit.

## Git cleanup on 2026-12-18

Compared all 27 scaffold files at 22c0d82 with current counterparts. Seventeen matched after normalizing line endings. Ten differed in environment examples, backend setup and tests, and the React interface and styling. Both lockfiles matched. The old backend exposed health only and the old frontend displayed that check. The active application retains the health API and expands the workflows. The prefixed folders were already absent on disk and are removed from the submission tree. Their history remains available.

The two original README entries shared blob 04b0b13. Retained the updated uppercase README.md and removed the lowercase index entry. Replaced the frontend template guide with a link to the runbook. Verified a temporary export of the Git index using npm ci in each package. Root npm test passed 18/18, the isolated MongoDB suite passed 1/1, frontend production build and lint passed, backend syntax passed and both audits reported zero vulnerabilities.

## Submission review on 2026-12-18

Akhil reported checking controls, functions and connections, adding a member, reporting a problem and assigning work successfully. Codex separately reran the current workspace checks sequentially. All 18 backend unit and HTTP tests and the isolated MongoDB integration workflow passed. Vite built the production bundle, Oxlint passed, the backend entry point passed its syntax check and both npm audits reported zero vulnerabilities.

Two screenshots show the production bundle using synthetic accounts and project data created via the API in a disposable local database. The release screen showed a score of 86 and a critical blocker. The temporary database and test listener were closed after capture. The application development servers were left running.

The public GitHub repository was accessible at commit 105fd70 during review. That revision predates the local session and authorization changes and the screenshot documentation.

### Screenshot refresh

Rebuilt the frontend and captured the overview and release screens using disposable demo records with sample dates. Verified both screenshots visually, including the same critical payment issue and blocked release score of 86. Closed the test listener and removed the temporary database.

## Issue workflow and structure review

Confirmed inconsistent report permissions, missing rejection notes on Resolved → In progress drops, and no admin UI for closing open reports without a fix. The list and board now share role and transition rules. Rejecting from Testing or Resolved requires notes. Admins choose Duplicate with a different project-local original, or Won’t fix. The selector uses the 200 recently updated issues loaded for the project. The API remains authoritative.

Extracted page views, forms, board, dialogs, sidebar, authentication and workspace loading from App.jsx. Moved inline route handlers into controllers and services. Removed the unused frontend health client and empty root scaffold directories. Both API health endpoints remain available.

Verification passed sequentially with 18 backend tests, one expanded isolated MongoDB workflow, three frontend policy tests, Vite production build, Oxlint and backend entry syntax. Both npm audits reported zero vulnerabilities. A headless Chrome check with temporary admin and QA accounts confirmed report controls on three pages, simulated drag/drop requesting notes, saved reopening, duplicate and won’t-fix closures and navigation. The API confirmed the resulting statuses. This used synthetic drag events, not physical pointer input. The temporary database and listener were cleaned up.

## Submission verification on 2026-12-18

Codex added admin archive and restore controls to Projects and a separate account-wide sign-out action. Both ask for confirmation. The two health URLs now share a handler. Removed four unused Vite assets and confirmed the old root src directory was absent. The preceding issue workflow and component refactor is included in this run.

Sequential checks from the root passed in this order. Backend unit and HTTP checks passed 18/18, isolated MongoDB integration 1/1, frontend tests 6/6, Vite build, Chrome workflow 1/1, Oxlint and backend entry syntax. Both npm audits reported zero vulnerabilities. React rendering tests check project controls for admins, developers and QA. Playwright used three separate browser contexts, an ephemeral local server and a random test database. It exercised sign-in, archive and restore, pointer drag, the fix form, four QA gates at 390 × 844, persisted closure and a 401 for a second owner session after logout-all. Test processes exited with teardown enabled.

This is automated Codex verification. Akhil separately reported checking buttons, functions and connections, adding a member, assigning work and reporting an issue. No additional Code0 use or personal testing is attributed to this run. Chrome emulation does not establish physical-device or cross-browser support. Session storage, the bounded issue list and state-based navigation remain as documented in the README.
