# Development Roadmap

> Original design proposal. For verified implementation status see development-progress.md.

## Overview

This roadmap breaks down the Resolvo implementation into manageable phases, prioritizing essential MVP features for delivery within the 72-hour deadline. Each phase has clear dependencies and deliverables.

## Phase 0: Setup & Infrastructure (Hours 0-8)

### Goal
Establish the development environment and basic project structure.

### Tasks
1. Initialize Node.js project with Express.js
2. Configure MongoDB connection (Mongoose)
3. Set up folder structure (config, models, routes, controllers, services, middleware, utils)
4. Configure environment variables (.env.example, .gitignore)
5. Set up Express app with basic middleware (CORS, JSON parsing, security headers)
6. Configure JWT authentication middleware
7. Install required dependencies (express, mongoose, bcryptjs, jsonwebtoken, express-validator, dotenv)

### Deliverables
- Running Express server on localhost:3000
- MongoDB connection established
- Environment configuration in place
- Basic health check endpoint (`GET /api/health`)

### Dependencies
- None (foundation phase)

### Removal Candidates
- None — all essential

---

## Phase 1: Authentication & User Management (Hours 8-20)

### Goal
Enable user registration, login, and role-based access control.

### Tasks
1. Create User Mongoose schema (email, password_hash, name, role)
2. Implement password hashing with bcrypt (salt rounds: 12)
3. Implement JWT token generation and verification middleware
4. Create auth controller (register, login, verify, me)
5. Create auth routes (/api/v1/auth/register, /login, /verify, /me)
6. Implement role-based middleware (admin, developer, qa_tester)
7. Create user profile update endpoint

### Deliverables
- User registration with validation
- User login with JWT token issuance
- Protected routes requiring authentication
- Role-based access control middleware
- User profile management

### Dependencies
- Phase 0 complete

### Removal Candidates
- Refresh token rotation (can use simple JWT expiration only)
- Email verification (skip for MVP; users auto-verified on registration)

---

## Phase 2: Project Management (Hours 20-36)

### Goal
Enable project creation, member management, and project-level access control.

### Tasks
1. Create Project Mongoose schema (name, description, status, members, created_by)
2. Create project controller (create, get, list, update, delete)
3. Create project routes (/api/v1/projects/*)
4. Implement project membership middleware (check user belongs to project)
5. Add member management endpoints (add/remove members)
6. Enforce project-level access on all project endpoints

### Deliverables
- CRUD operations for projects
- Member add/remove with admin-only restriction
- Project membership enforced on all project-related endpoints
- Users can only access projects they belong to

### Dependencies
- Phase 1 complete (authentication)

### Removal Candidates
- Project archiving (status field covers this)
- Project tags (nice-to-have for filtering)

---

## Phase 3: Bug Tracking (Hours 36-52)

### Goal
Enable bug creation, lifecycle management, and duplicate detection.

### Tasks
1. Create Bug Mongoose schema (title, description, severity, priority, status, project_id, reported_by, assigned_to, duplicate_of, tfidf_vector)
2. Create bug controller (create, get, list, update, delete)
3. Create bug routes (/api/v1/projects/:id/bugs/*)
4. Implement bug lifecycle state machine (Open → In Progress → Resolved → Closed)
5. Implement valid transition validation (reject invalid transitions)
6. Implement TF-IDF + cosine similarity duplicate detection service
7. Implement duplicate flagging on bug creation
8. Implement bug assignment and status change permissions

### Deliverables
- CRUD operations for bugs
- Bug lifecycle with valid/invalid transition enforcement
- Duplicate detection using TF-IDF + cosine similarity
- Bug assignment to developers
- Status change permissions by role

### Dependencies
- Phase 2 complete (project management)
- Phase 1 complete (authentication and roles)

### Removal Candidates
- Advanced duplicate detection tuning (use default threshold 0.75)
- Bug comments/attachments (can be added post-MVP)
- Bug history/audit trail (basic version only)

---

## Phase 4: Quality Scoring & Risk Assessment (Hours 52-64)

### Goal
Implement defect risk scoring, QA verification gates, and release readiness scoring.

### Tasks
1. Create Score Mongoose schema (user_id, project_id, bug_count, defect_risk_score, quality_gate_passed)
2. Implement defect risk scoring service (severity × frequency × recency weights)
3. Implement release readiness scoring service (bug penalty × coverage factor × gate factor)
4. Implement QA verification gate logic (mandatory checks before Resolved → Closed)
5. Create scoring routes (/api/v1/projects/:id/score, /api/v1/users/me/score)
6. Implement release blocker rules (critical bugs block release)

### Deliverables
- Defect risk scoring (0-100 scale with risk categories)
- Release readiness scoring with blocker rules
- QA verification requirements enforcement
- Score retrieval endpoints

### Dependencies
- Phase 3 complete (bug tracking)
- Phase 2 complete (project management)

### Removal Candidates
- Historical score trends (current snapshot only)
- Automated coverage calculation (manual entry for MVP)

---

## Phase 5: Frontend Integration & Polish (Hours 64-72)

### Goal
Connect React frontend to backend APIs and ensure core workflows function end-to-end.

### Tasks
1. Set up React application with routing
2. Implement authentication UI (login/register forms)
3. Implement project dashboard (list, create, view projects)
4. Implement bug management UI (create, view, update bugs)
5. Implement scoring dashboard (risk scores, release readiness)
6. Connect API calls with JWT token handling
7. Add loading states and error handling
8. Basic responsive design

### Deliverables
- React frontend connected to Express backend
- Core user workflows functional end-to-end
- Authentication state management
- Basic UI for all major features

### Dependencies
- Phase 4 complete (all API endpoints available)

### Removal Candidates
- Dark mode/theme switching
- Advanced charts/graphs (use simple tables/lists)
- Print/export functionality
- User settings/preferences

---

## Feature Prioritization Matrix

| Feature | Phase | Priority | Removable If Time-Critical |
|---------|-------|----------|---------------------------|
| User registration/login | 1 | P0 | No |
| JWT authentication | 1 | P0 | No |
| Role-based access control | 1 | P0 | No |
| Project CRUD | 2 | P0 | No |
| Project membership enforcement | 2 | P0 | No |
| Bug CRUD | 3 | P0 | No |
| Bug lifecycle transitions | 3 | P0 | No |
| Duplicate detection (TF-IDF) | 3 | P1 | Yes (simplify to title match) |
| Defect risk scoring | 4 | P1 | Yes (simplify to severity only) |
| QA verification gates | 4 | P1 | Yes (manual process only) |
| Release readiness scoring | 4 | P1 | Yes (basic bug count only) |
| React frontend | 5 | P0 | No |
| API documentation | All | P2 | Yes |

---

## Dependencies Between Phases

```
Phase 0 (Setup)
    ↓
Phase 1 (Auth) ← Phase 0
    ↓
Phase 2 (Projects) ← Phase 1
    ↓
Phase 3 (Bugs) ← Phase 2, Phase 1
    ↓
Phase 4 (Scoring) ← Phase 3, Phase 2
    ↓
Phase 5 (Frontend) ← Phase 4
```

---

## Features That Can Be Removed If Time Becomes Limited

### Tier 1 (Remove First - Minimal Impact)
1. **Project tags** — filtering convenience only
2. **Dark mode/theme** — cosmetic
3. **Refresh token rotation** — use simple JWT expiration
4. **Email verification** — auto-verify on registration
5. **Advanced charts** — use simple tables
6. **Print/export** — not core to assessment

### Tier 2 (Remove If Severely Time-Constrained)
1. **TF-IDF duplicate detection** — replace with exact title match
2. **Defect risk scoring** — replace with severity-based only
3. **QA verification gates** — manual process, no enforcement
4. **Release readiness scoring** — replace with simple bug count
5. **Bug comments/attachments** — text description only
6. **Bug history/audit trail** — current state only

### Tier 3 (Do Not Remove — Core MVP)
1. User authentication and authorization
2. Project creation and membership
3. Bug creation and lifecycle
4. Project-level access control
5. Basic scoring (even if simplified)

---

## Time Buffer Strategy

| Buffer Category | Hours | Purpose |
|-----------------|-------|---------|
| Setup buffer | 4 | Unexpected environment issues |
| Testing buffer | 6 | Fix bugs found during manual testing |
| Integration buffer | 4 | Frontend-backend connection issues |
| **Total buffer** | **14** | **Within 72-hour limit** |

---

## Definition of Done (MVP)

- [ ] User can register and login
- [ ] User can create a project and add members
- [ ] User can create, view, update bugs within their projects
- [ ] Bug lifecycle transitions are enforced (valid/invalid)
- [ ] Duplicate detection flags similar bugs
- [ ] QA verification gates enforced before closing bugs
- [ ] Release readiness score calculated with blocker rules
- [ ] Users cannot access projects they don't belong to
- [ ] All API endpoints return proper status codes
- [ ] Frontend connects to backend for all major workflows
- [ ] Passwords hashed with bcrypt
- [ ] JWT authentication on all protected routes
- [ ] Environment variables managed securely

---

## Rollback Plan

If a phase cannot be completed on time:
1. Remove Tier 1 features first
2. Simplify Tier 2 features (replace complex algorithms with simple versions)
3. Keep Tier 3 features intact (core MVP)
4. Document removed features as post-MVP enhancements