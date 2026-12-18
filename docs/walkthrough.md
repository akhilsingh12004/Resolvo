# Explaining Resolvo

**What problem does it solve?** A developer can say a bug is fixed while the release still has an untested change. Resolvo records who fixed it, who verified it and what still blocks shipping.

## Follow one payment bug

1. A project admin creates a project and adds a developer and QA tester. React loads the signed-in user's projects in [useWorkspace](../frontend/src/useWorkspace.js). A user can have different roles in different projects.
2. An admin reports a failed payment and assigns the issue. The [API client](../frontend/src/services/api.js) sends JSON and the bearer token. Express authenticates the session, loads project membership and checks the action. The service looks up the issue within that project. Guessing another project's issue ID cannot grant access.
3. [Board controls](../frontend/src/issueActions.js) show available moves. The developer starts work and describes the fix. The API checks the transition again. A different reviewer starts testing and records the test case, result, regression check and documentation. A rejection needs notes and returns the issue to development. Earlier attempts stay in the history.
4. Once verified, the issue can close. Closing a duplicate links to another issue in the project. A duplicate or won't-fix decision does not provide evidence of a tested fix.

## Questions about the design

**Why scrypt?** [Node's built-in scrypt](../backend/src/services/authService.js) makes password guesses expensive in memory and CPU. A random salt gives identical passwords different hashes. The stored format includes a version and cost parameters so a successful login can upgrade an older hash. The earlier bcrypt proposal would require another dependency.

**Why keep sessions with JWTs?** A signature proves a token was issued by the server. It cannot tell us someone just signed out. [Authentication middleware](../backend/src/middleware/auth.js) checks the session ID, expiry and revocation plus the user's token version. Ordinary logout sets revokedAt on one session. Logout-all increments tokenVersion, making older tokens fail on their next request. This costs database reads. A script running in the page can read sessionStorage.

**Why store rate limits in MongoDB?** [MongoRateLimitStore](../backend/src/middleware/MongoRateLimitStore.js) hashes the limiter name and key together so different limits have separate counters. One atomic update increments the current window or starts a fresh window when resetAt passes. Multiple server processes can share the count. TTL cleanup can run later.

**Why custom validation and Node tests?** [request.js](../backend/src/validators/request.js) checks a small set of JSON shapes, including module lists and verification fields. Services enforce business rules and Mongoose validates saved data. As payloads grow, schemas such as Zod could make those contracts easier to maintain. Node's test runner supplies assertions via node:assert, hooks and timeouts without configuring Jest. Supertest exercises Express, MongoDB integration checks persistence and Playwright interacts with the built UI.

**Is a frequent bug always critical?** [Risk](../backend/src/services/riskScoring.js) combines severity (40%), similar reports in 30 days (30%) and recency (30%). For example, high severity contributes 30 points. Two similar reports contribute 12. A verified similar fix five days ago contributes 27, giving 69. Similarity uses project-local text, so different wording can hide a match. The score helps prioritise investigation.

**How can a release score 86 and still be blocked?** [Readiness](../backend/src/services/releaseReadiness.js) subtracts 10 for an unclosed critical issue. At 95% coverage, 90 × 0.95 rounds to 86. The critical issue independently blocks shipping. Missing required evidence leaves the score unavailable. Check the named blockers and missing inputs before making a release decision.
