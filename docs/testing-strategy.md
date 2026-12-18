# Testing Strategy

> Original design proposal. Actual commands use node --test and Supertest. See the README verification table.

## Overview

This document defines the testing strategy for Resolvo, covering unit testing, integration testing, functional testing, and negative testing approaches.

## Testing Pyramid

```
         E2E / Functional Tests (few)
       /                              \
   Integration Tests (some)
 /                                      \
Unit Tests (many)
```

## Unit Testing

### Scope
Test individual functions, services, and utilities in isolation.

### Tools
- **Jest** as test runner and assertion library
- **ts-jest** for TypeScript support
- **mocking** for external dependencies

### Coverage Targets
- **Services**: 90%+ coverage (business logic critical)
- **Utilities**: 95%+ coverage
- **Models**: 80%+ coverage (schema validation)

### Test Categories

#### Service Layer Tests
Test each service function with various inputs:

```javascript
// Example: BugService.createBug
describe('BugService.createBug', () => {
  it('should create bug with valid data', async () => {
    const bug = await bugService.createBug(validInput);
    expect(bug.title).toBe(validInput.title);
  });

  it('should throw on invalid severity', async () => {
    await expect(bugService.createBug(invalidSeverity)).rejects.toThrow('Invalid severity');
  });

  it('should calculate TF-IDF vector on creation', async () => {
    const bug = await bugService.createBug(validInput);
    expect(bug.tfidfVector).toBeDefined();
    expect(Array.isArray(bug.tfidfVector)).toBe(true);
  });
});
```

#### Utility Function Tests
Test pure functions:

```javascript
// Example: Risk Scoring
describe('calculateRiskScore', () => {
  it('should return high score for critical severity with recent history', () => {
    const score = calculateRiskScore({ severity: 'critical', frequency: 5, recency: 5 });
    expect(score).toBeGreaterThanOrEqual(70);
  });

  it('should return low score for low severity with no history', () => {
    const score = calculateRiskScore({ severity: 'low', frequency: 0, recency: 100 });
    expect(score).toBeLessThan(40);
  });
});
```

#### Duplicate Detection Tests
```javascript
describe('duplicateDetection', () => {
  it('should flag similar bugs as duplicates', () => {
    const similarity = detectDuplicate(bugA, bugB);
    expect(similarity).toBeGreaterThanOrEqual(0.75);
  });

  it('should not flag dissimilar bugs', () => {
    const similarity = detectDuplicate(bugA, unrelatedBug);
    expect(similarity).toBeLessThan(0.75);
  });

  it('should handle short descriptions gracefully', () => {
    const similarity = detectDuplicate(shortBug, bugB);
    expect(similarity).toBeNull(); // Below minimum threshold
  });
});
```

#### Model Validation Tests
```javascript
describe('Bug model validation', () => {
  it('should reject invalid status', () => {
    const bug = new Bug({ ...validBug, status: 'invalid' });
    await expect(bug.validate()).rejects.toThrow();
  });

  it('should accept valid enum values', () => {
    ['open', 'in_progress', 'resolved', 'closed'].forEach(status => {
      const bug = new Bug({ ...validBug, status });
      expect(bug.validate()).resolves.not.toThrow();
    });
  });
});
```

## Integration Testing

### Scope
Test API endpoints, database interactions, and middleware chains.

### Tools
- **Supertest** for HTTP request testing
- **MongoDB Memory Server** or test database for isolated tests
- **Jest** for test runner

### Test Database Strategy
- Use in-memory MongoDB for fast, isolated tests
- Seed database with test fixtures before each test suite
- Clean database between tests

### API Endpoint Tests

#### Authentication Tests
```javascript
describe('POST /api/v1/auth/register', () => {
  it('should register new user and return token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'test@test.com', password: 'Password123!', name: 'Test User' });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeDefined();
  });

  it('should reject duplicate email', async () => {
    await request(app).post('/api/v1/auth/register').send(existingUser);
    const res = await request(app).post('/api/v1/auth/register').send(existingUser);
    expect(res.status).toBe(409);
  });

  it('should validate password strength', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'new@test.com', password: 'weak', name: 'Test' });
    expect(res.status).toBe(400);
  });
});
```

#### Project Tests
```javascript
describe('Project endpoints', () => {
  let authToken;
  let projectId;

  beforeAll(async () => {
    authToken = await getAuthToken();
  });

  it('should create project', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Test Project' });
    expect(res.status).toBe(201);
    projectId = res.body.data._id;
  });

  it('should reject project without auth', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .send({ name: 'Test Project' });
    expect(res.status).toBe(401);
  });

  it('should list only user projects', async () => {
    const res = await request(app)
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.every(p => p.members.includes(userId))).toBe(true);
  });
});
```

#### Bug Tests
```javascript
describe('Bug endpoints', () => {
  let authToken;
  let projectId;
  let bugId;

  it('should create bug and detect duplicates', async () => {
    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/bugs`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Login fails', description: 'Cannot login with special chars', severity: 'high' });
    expect(res.status).toBe(201);
    bugId = res.body.data._id;
    expect(res.body.data.tfidfVector).toBeDefined();
  });

  it('should flag duplicate bug', async () => {
    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/bugs`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Login fails', description: 'Login fails with special characters in password', severity: 'high' });
    expect(res.status).toBe(201);
    expect(res.body.data.duplicateOf).toBeDefined();
  });
});
```

#### Scoring Tests
```javascript
describe('Scoring endpoints', () => {
  it('should calculate risk score for bug', async () => {
    const res = await request(app)
      .get(`/api/v1/projects/${projectId}/bugs/${bugId}/score`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.riskScore).toBeGreaterThanOrEqual(0);
    expect(res.body.data.riskScore).toBeLessThanOrEqual(100);
  });
});
```

## Functional Testing

### Scope
Test complete user workflows from UI perspective or via API sequences.

### Critical User Flows

#### Flow 1: User Registration to Bug Creation
1. Register new user
2. Create project
3. Create bug
4. Verify bug appears in project

#### Flow 2: Bug Lifecycle
1. Create bug (Open)
2. Assign to developer (In Progress)
3. Developer resolves (Resolved)
4. QA verifies (Closed)
5. Verify release readiness updates

#### Flow 3: Duplicate Detection Workflow
1. Create first bug
2. Create similar bug
3. Verify duplicate flag
4. Verify original bug referenced

#### Flow 4: Release Readiness Check
1. Create project with multiple bugs
2. Resolve and verify bugs
3. Check readiness score
4. Verify blocker rules

#### Flow 5: Access Control
1. User A creates project
2. User B tries to access (should fail)
3. User A adds User B as member
4. User B accesses project (should succeed)

### Test Implementation
```javascript
describe('Functional: Bug Lifecycle', () => {
  it('should complete full bug lifecycle', async () => {
    // 1. Create project and users
    const adminToken = await registerAndLogin({ role: 'admin' });
    const devToken = await registerAndLogin({ role: 'developer' });
    const qaToken = await registerAndLogin({ role: 'qa_tester' });
    
    const project = await createProject(adminToken, 'Test Project');
    await addMember(adminToken, project._id, devUser._id, 'developer');
    await addMember(adminToken, project._id, qaUser._id, 'qa_tester');
    
    // 2. Create bug
    const bug = await createBug(devToken, project._id, { title: 'Test Bug' });
    expect(bug.status).toBe('open');
    
    // 3. Assign to developer
    await updateBug(devToken, project._id, bug._id, { status: 'in_progress', assignedTo: devUser._id });
    
    // 4. Developer resolves
    await updateBug(devToken, project._id, bug._id, { status: 'resolved' });
    const resolvedBug = await getBug(devToken, project._id, bug._id);
    expect(resolvedBug.status).toBe('resolved');
    
    // 5. QA verifies and closes
    await updateBug(qaToken, project._id, bug._id, { status: 'closed' });
    const closedBug = await getBug(qaToken, project._id, bug._id);
    expect(closedBug.status).toBe('closed');
  });
});
```

## Negative Testing

### Scope
Test invalid inputs, unauthorized access, and edge cases that should be rejected.

### Categories

#### Invalid Input Tests
```javascript
describe('Negative: Invalid inputs', () => {
  it('should reject bug with missing title', async () => {
    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/bugs`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'No title', severity: 'high' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('should reject invalid ObjectId', async () => {
    const res = await request(app)
      .get(`/api/v1/projects/invalid-id/bugs`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('should reject SQL injection attempt', async () => {
    const res = await request(app)
      .get(`/api/v1/projects/${projectId}/bugs`)
      .query({ search: 'test; DROP TABLE users' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
```

#### Unauthorized Access Tests
```javascript
describe('Negative: Unauthorized access', () => {
  it('should reject access to other user project', async () => {
    const project = await createProject(tokenA, 'Project A');
    const res = await request(app)
      .get(`/api/v1/projects/${project._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(403);
  });

  it('should reject admin-only action by developer', async () => {
    const res = await request(app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${devToken}`);
    expect(res.status).toBe(403);
  });

  it('should reject expired token', async () => {
    const expiredToken = generateExpiredToken();
    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
  });
});
```

#### Business Logic Edge Cases
```javascript
describe('Negative: Business logic violations', () => {
  it('should reject invalid bug transition', async () => {
    const bug = await createBug(token, projectId, { title: 'Test' });
    // Try Open -> Resolved (invalid)
    const res = await request(app)
      .put(`/api/v1/projects/${projectId}/bugs/${bug._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'resolved' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_TRANSITION');
  });

  it('should reject duplicate bug creation', async () => {
    await createBug(token, projectId, { title: 'Bug', description: 'Description' });
    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/bugs`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Bug', description: 'Description' });
    expect(res.status).toBe(409);
  });

  it('should reject release with critical open bugs', async () => {
    await createBug(token, projectId, { title: 'Critical', severity: 'critical' });
    const res = await request(app)
      .get(`/api/v1/projects/${projectId}/release-readiness`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.gateFactor).toBe(0); // Blocked
  });
});
```

## Test Organization

### Directory Structure
```
tests/
├── unit/
│   ├── services/
│   ├── utils/
│   └── models/
├── integration/
│   ├── auth/
│   ├── projects/
│   ├── bugs/
│   └── scoring/
├── functional/
│   └── workflows/
└── negative/
    ├── inputs/
    ├── auth/
    └── business-logic/
```

### Test Commands
```json
{
  "scripts": {
    "test": "jest --coverage",
    "test:unit": "jest tests/unit",
    "test:integration": "jest tests/integration",
    "test:functional": "jest tests/functional",
    "test:negative": "jest tests/negative",
    "test:watch": "jest --watch"
  }
}
```

### CI Integration
- Run all tests on every PR
- Enforce minimum 80% coverage
- Fail build on test failures
- Separate test suites for fast feedback

## Test Data Management

### Fixtures
- Centralized test data in `tests/fixtures/`
- Factory functions for creating test entities
- Reset between test suites

### Mocking Strategy
- Mock external services (email, file storage)
- Use in-memory database for unit/integration tests
- Avoid mocking internal modules when possible

## Performance Testing (Optional)

### Load Testing
- Use **Artillery** or **k6** for API load testing
- Target: 1000 requests/second for read operations
- Target: 200 requests/second for write operations

### Metrics to Monitor
- Response time (p50, p95, p99)
- Error rate
- Database query performance
- Memory usage

## Test Reporting

### Coverage Reports
- HTML report for detailed coverage
- LCOV for CI integration
- Per-file coverage thresholds

### Test Results
- JUnit XML for CI dashboard
- Summary in console output
- Failed test details with stack traces