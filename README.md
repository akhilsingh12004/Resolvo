# Resolvo

**Software Quality Intelligence & Release Readiness Platform**

Find defects. Validate fixes. Release with confidence.

Teams can spend hours triaging duplicate reports and still ship a fix that nobody verified. Resolvo gives a small team a shared defect queue, shows why an issue deserves attention and identifies what still blocks a release.

## Documentation

- **[Implementation walkthrough](docs/walkthrough.md)** follows a payment bug from reporting to independent QA and explains authentication, risk scoring and release decisions.
- **[Code0 activity log](docs/code0-experience.md)** describes five design tasks, what Akhil checked independently and how the implementation evolved.
- **[Screenshots](#screenshots)** follow a checkout bug from the initial report to the release decision, with examples of team roles, QA and analytics.

The [docs folder](docs/) also contains the original design proposals for [requirements](docs/requirements.md), [architecture](docs/architecture.md), [database](docs/database-design.md), [API](docs/api-design.md), [business rules](docs/business-logic.md), [security](docs/security-design.md) and [testing](docs/testing-strategy.md). Some details changed during development. For current behavior, start with the walkthrough and [API quick reference](#api-quick-reference).

## What you can do

- Register, sign in and view your identity. Choose **Sign out** for this session or **Sign out all devices** to invalidate every current login. Each project has its own admins, developers and QA testers.
- Create projects, edit module suggestions, add registered members by email and assign developers. Project lists include MongoDB issue counts.
- Report a defect with steps, expected and actual outcomes, impact, severity, priority, module and target release. Search the list, filter severity, sort by risk or priority, discuss findings and inspect activity.
- Move issues with board buttons or drag cards. The API checks the transition and actor before persisting changes. Review current status, severity and module distributions in Analytics.
- Review ranked textual matches after filing, inspect risk contributions, test a fix, reject it with notes or approve it. Inspect missing evidence and named blockers for each release.

## Run locally

Tested with Node.js 22.16.0, npm 10.9.2 and a local MongoDB service on port 27017. Start MongoDB first or supply a reachable Atlas database. Run these PowerShell commands from the repository root.

~~~powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
if (-not (Test-Path backend/.env)) {
  Copy-Item backend/.env.example backend/.env
  node -e "const fs=require('node:fs'),p='backend/.env'; fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('replace-with-random-secret',require('node:crypto').randomBytes(48).toString('hex')))"
}
~~~

Review backend/.env locally. Keep it out of Git. No root dependency installation is needed.

| Setting | Where | Purpose |
|---|---|---|
| MONGODB_URI | backend, required | Local example uses mongodb://127.0.0.1:27017/resolvo. For Atlas use a dedicated database user and an allowed client address. |
| JWT_SECRET | backend, required | Unique random signing secret of at least 32 characters |
| PORT | backend | Defaults to 3000 |
| NODE_ENV | backend | Set development for local startup logging |
| CORS_ORIGINS | backend | Comma-separated explicit origins, defaults to http://localhost:5173 |
| VITE_API_BASE_URL | frontend, optional | Defaults to /api/v1. Set a full public API base including /api/v1 for separate hosting. |
| VITE_BACKEND_PROXY_TARGET | Vite process environment, optional | Defaults to http://localhost:3000. Set in the shell before starting Vite if the backend port changes. |

Run **npm.cmd run dev:backend** and **npm.cmd run dev:frontend** in separate terminals at the root. Open [Resolvo](http://localhost:5173) and check [proxied database health](http://localhost:5173/api/health). A connected database returns HTTP 200. For a non-watching backend use **npm.cmd start**. Vite's development proxy does not ship with the production bundle.

## Screenshots

These eight screenshots come from the running React production build with sample Storefront data in an isolated MongoDB database. Select any image to see it at full size.

### Project overview

Akhil Singh sees five issues across Storefront. Two are awaiting QA, and one critical payment failure needs attention.

![Storefront overview showing five issues, their status, risk and assignee](docs/screenshots/overview.png)

### From report to tracked issue

A customer requests a second one-time password (OTP) during checkout. The new code arrives, but the payment page rejects it as expired. Akhil records the steps and links the report to release 1.0.

| Report form | Saved issue |
|---|---|
| ![Payment report with reproduction steps, expected and actual results, priority and target release](docs/screenshots/report.png) | ![Saved payment issue showing risk contributions, assignment controls, discussion and activity](docs/screenshots/issue-details.png) |
| The developer can reproduce the failure from the report. | The risk score of 40 comes entirely from critical severity. No similar reports contributed to this score. |

### Issue board

The payment bug is still open. Atul Singh is working on delivery charges, the PDF receipt fix is ready for QA, and a password reset fix is in testing. The board scrolls horizontally to the final Closed column.

![First five board columns with four active issues and actions for moving or reopening cards](docs/screenshots/board.png)

### Independent QA

The password reset email promises a 30-minute window, but the original link expired after five minutes. The reviewer records checks on both sides of the expiry time before approving the fix.

![Verification form with all four QA checks selected and notes on expiry and link reuse](docs/screenshots/qa-checks.png)

### Team and analytics

| Who owns the work? | Where are defects concentrated? |
|---|---|
| ![Storefront team listing Akhil Singh as admin, Atul Singh as developer and Neha Sharma as QA tester](docs/screenshots/team.png) | ![Issue charts by severity, status and module showing three checkout issues](docs/screenshots/analytics.png) |
| Project roles separate development and independent verification. | Checkout accounts for three of the five issues, making it a useful place to focus regression testing. |

### Release decision

Only two of the five issues belong to version 1.0. One is closed. The open payment failure costs 10 points, so 95% coverage gives a rounded score of 86. **The critical issue still blocks the release**, even with passing CI.

![Release 1.0 blocked by the card payment failure despite a score of 86 and passing CI](docs/screenshots/release.png)

## Short demonstration

Start with a fresh project for this single-issue walkthrough.

1. Register three accounts in separate browser profiles, signing in after each registration prompt. As the first user create Storefront with a Checkout module. Under Team add the second account as Developer and the third as QA Tester.
2. As admin create release 1.0 with 95% coverage and passing CI. With no issues it shows insufficient data. Report a critical payment failure linked to 1.0. Releases now lists its key as a blocker.
3. Open the issue, assign the developer and inspect the severity contribution of 40. In the developer session click Refresh, open My issues, start work and submit a fix description.
4. As QA refresh the Board, start testing and choose **Reject & reopen**. Enter rejection notes to return the issue to In progress. Resubmit as developer, then test again as QA, choose **Record QA checks**, check all four gates, pass verification and close.
5. Refresh Releases. With this single issue closed the score is 95, closure is 100% and one of two QA attempts passed. File another report with the same title to see the advisory 100% title match.

## Architecture and decisions

Resolvo uses the MERN stack (MongoDB, Express.js, React.js and Node.js). React 19 and Vite serve the client in **frontend/**. The fetch client in frontend/src/services/api.js sends bearer tokens to an Express 4 modular monolith in **backend/**. Routes apply authentication and membership checks, controllers delegate to services, and Mongoose persists users, projects, issues, releases, sessions and rate-limit buckets in MongoDB. Roles live on project memberships. Issues embed comments, transitions and QA attempts. An atomic project counter reserves issue numbers and a compound unique index protects project keys. Failed writes may leave gaps.

### Four decisions you can inspect

1. **Duplicate detection** compares the title and description with up to 200 recent reports in the same project. Exact titles ignore case and surrounding spaces. Otherwise, after ten prior reports, smoothed TF-IDF downweights common words and cosine similarity compares vector directions. Up to five matches at 0.75 or higher appear after submission. This measures word overlap and can miss paraphrases.
2. **Risk** uses the design's 40/30/30 weighting. Severity contributes 10, 20, 30 or 40 points. Each similar report in the last 30 days adds six points up to 30. A recent similar verification contributes up to 30, decaying by 0.6 per day. With recent repeats but no verification, recency contributes 30. A first report gets severity alone. The total is rounded and bounded to 100. Display bands start at 0, 25, 50 and 75. Release policy independently flags scores of 70 or above.
3. **QA** follows Open → In progress → Ready for QA → Testing → Resolved → Closed. An admin or assigned developer submits a described fix. A different QA tester or admin verifies the test case, test result, regression check and documentation. Rejection clears current evidence and preserves attempt history. The same independent reviewer may close. Admins can select **Close without a fix** on an open issue or drag it to Closed. Choose **Duplicate** and select another issue from the project, or choose **Won’t fix**. Neither decision counts as QA verification.
4. **Readiness** deducts 10/5/2/1 per unclosed critical/high/medium/low issue, capped at 100, then multiplies by coverage fraction with a 0.5 floor. Incomplete verification of recorded fixes zeros the score. Missing issues, coverage, CI or verified QA history leave the score unavailable. Critical or high-risk unclosed issues, high severity open over seven days, failed CI, coverage below 50%, rejected fixes awaiting resubmission and incomplete recorded fixes block readiness regardless of score. Otherwise 80+ is ready, 60–79 conditional and lower scores are not ready. Closure and historical QA pass rates are shown separately so earlier failures remain visible after a successful retest.

## API quick reference

All paths below use /api/v1. Send JSON and Authorization with a Bearer token except for health, registration and login. Responses use success, data, message and error. Project routes require membership. P stands for /projects/:projectId.

| Methods | Paths |
|---|---|
| GET | /health, /auth/me, /projects, P, P/team |
| POST | /auth/register, /auth/login, /auth/logout, /auth/logout-all, /projects |
| PATCH, DELETE | P (update or archive) |
| POST, DELETE | P/members (add), P/members/:userId (remove) |
| GET, POST | P/issues, P/releases |
| GET, PATCH | P/issues/:issueId |
| PATCH, POST | P/issues/:issueId/status (transition), P/issues/:issueId/comments (comment) |
| PATCH, GET | P/releases/:releaseId (edit), P/releases/:releaseId/readiness (evaluate) |

See the [implementation walkthrough](docs/walkthrough.md) for design decisions and the [executable API workflow](backend/tests/workflow.test.js) for payloads. Earlier design documents describe proposals including /bugs, separate roles, bcrypt and Jest. The routes, models and tests above describe the current implementation.

## Verification on 18 December 2026

Run sequentially from root. The integration and browser suites each use a fresh database on local MongoDB at 127.0.0.1:27017 and remove it during teardown. The browser test requires installed Google Chrome, both dependency sets and a fresh frontend build with the default relative API path. It starts its own loopback server.

| Command | Observed result |
|---|---|
| npm.cmd --prefix backend test | 18/18 Node runner unit and Supertest HTTP checks passed |
| npm.cmd --prefix backend run test:integration | 1/1 multi-account MongoDB workflow passed |
| npm.cmd --prefix frontend test | 3/3 permission and transition checks and 3/3 React component checks passed |
| npm.cmd --prefix frontend run build | Vite production bundle passed |
| npm.cmd --prefix frontend run test:e2e | 1/1 Playwright workflow passed in headless Chrome |
| npm.cmd --prefix frontend run lint | Oxlint passed without warnings |
| npm.cmd --prefix backend run build | Entry-point syntax check passed |
| npm.cmd --prefix backend audit | Zero reported vulnerabilities |
| npm.cmd --prefix frontend audit | Zero reported vulnerabilities |

Direct and proxied health returned 200 connected. A browser smoke test covered registration, project and release creation, critical issue creation and editing, board buttons through fix submission, blocker display and sign-out. The automated browser workflow signs in three users, archives and reactivates a project, drags an assigned card, submits a fix, completes independent QA at 390 × 844 and checks that account-wide sign-out invalidates another session. See the [API integration test](backend/tests/workflow.test.js) and [browser test](frontend/e2e/workflow.mjs).

## AI development experience

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) with OpenRouter and GitHub Copilot CLI to plan five parts of Resolvo. I checked the core workflows manually. The table identifies where automated tests provided additional evidence.

| Development activity | How Code0 helped | What I independently checked | Final outcome |
|---|---|---|---|
| Application architecture | Mapped the React interface to Express routes and services. | I exercised the app’s buttons and functions and checked the connections while using it. | The interface responded and I could complete the project workflow. |
| Project data model | Identified how projects, members and issues relate to each other. | I added a member to a project. | The member was available for task assignment. |
| Issue API | Planned project-specific endpoints for reporting and assigning defects. | I reported an issue and assigned a task to the member. | I could complete reporting and assignment from the application. |
| Security design | Identified which project actions need membership and role checks. | I added a member and assigned work from my project account. | The integration test also confirmed that outsiders could not read the project and developers could not assign issues. |
| Testing strategy | Broke the issue workflow into steps to test across the interface, API and database. | I exercised the controls, reported a problem and assigned work to a member. | The manual workflow succeeded. Separate browser tests covered fix submission, independent QA and closure. |

The [activity log](docs/code0-experience.md) links each task to its design document and explains how the implementation evolved. Codex assisted with recovery, fixes, automated verification and documentation. The test results above exclude the interrupted development run.

## Limitations and next steps

- Atlas and deployment remain unverified. No hosted services or demo credentials are supplied. CI and coverage are manually entered. Readiness is advisory.
- The board, dashboard, duplicate original selector and client search show up to 200 recently updated issues. Release checks include all linked issues, with a bounded project history for similarity. Add pagination and cached similarity indexes for larger teams.
- Membership roles are assigned on addition. To change a non-owner role, remove and re-add the user. Archived projects are read-only until an admin reactivates them with **Reactivate project** under Projects. Use **Archive project** there to freeze changes. Live updates require Refresh. Editing is limited to open and in-progress reports.
- Passwords use versioned Node scrypt hashes; existing hashes are upgraded on successful login. HS256 tokens expire after 24 hours and each token is tied to a revocable database session. Browser sessionStorage is accessible to scripts. API logout revokes the current session; `/auth/logout-all` revokes all account tokens. Registration uses the same response for new and existing addresses and asks the user to sign in. Login and registration limits are shared through MongoDB; login also has a normalized-account limit. Offline, ordinary sign-out clears local state only. Signing out all devices requires a server response. Account recovery and reducing script-accessible token exposure remain future hardening work.
- Navigation uses React state. Pages do not have shareable URLs or browser history entries. Browser automation covers Chrome and one phone viewport. Review access control and configuration again before production use.
