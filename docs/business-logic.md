# Business Logic

> Original design proposal. The current workflow uses six states and independent approval. See the README for scoring, missing evidence and blocker rules.

## Overview

This document defines the core business logic for Resolvo, including bug lifecycle transitions, duplicate detection, defect risk scoring, QA verification requirements, and release readiness scoring.

## Bug Lifecycle Transitions

### Valid States
- **Open**: Bug reported, not yet triaged
- **In Progress**: Developer actively working on fix
- **Resolved**: Fix implemented, awaiting QA verification
- **Closed**: Verified and confirmed fixed

### Valid Transitions
```
Open → In Progress (assigned to developer)
In Progress → Resolved (developer marks complete)
Resolved → Closed (QA verifies fix)
Resolved → In Progress (QA rejects fix, reopens)
Open → Closed (admin closes without fix - e.g., duplicate, wontfix)
```

### Invalid Transitions (Blocked)
- Open → Resolved (must go through In Progress)
- In Progress → Closed (must go through Resolved)
- Closed → Any state (terminal state)

### Transition Rules
1. Only Project Admin or assigned Developer can move Open → In Progress
2. Only assigned Developer can move In Progress → Resolved
3. Only QA Tester or Project Admin can move Resolved → Closed
4. Only QA Tester can move Resolved → In Progress (reject fix)
5. Project Admin can force any transition with audit log

### Edge Cases
- **Duplicate bug**: Open → Closed (duplicate_of set to original bug)
- **Won't fix**: Open → Closed (admin decision, resolution field = 'wontfix')
- **Cannot reproduce**: Resolved → In Progress (QA cannot reproduce, returns to dev)

## Duplicate Detection

### Algorithm: TF-IDF + Cosine Similarity

#### Step 1: Text Preprocessing
```javascript
function preprocess(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopwords.includes(word));
}
```

#### Step 2: TF-IDF Vector Calculation
- **TF (Term Frequency)**: Count of term in document / total terms in document
- **IDF (Inverse Document Frequency)**: log(total documents / documents containing term)
- **TF-IDF**: TF × IDF

#### Step 3: Cosine Similarity
```
similarity = (A · B) / (||A|| × ||B||)
```
Where A and B are TF-IDF vectors of the two bug descriptions.

#### Step 4: Threshold
- **Threshold**: 0.75 (configurable)
- If similarity ≥ 0.75, flag as potential duplicate
- Return top 5 most similar bugs with scores

### Example
**Bug A**: "Login fails when password contains special characters"
**Bug B**: "Cannot login with special characters in password"

Preprocessing:
- Bug A tokens: ["login", "fails", "password", "contains", "special", "characters"]
- Bug B tokens: ["cannot", "login", "special", "characters", "password"]

TF-IDF vectors calculated → Cosine similarity = 0.82 → **Flagged as duplicate**

### Edge Cases
1. **Short descriptions**: Minimum 10 words required for reliable comparison
2. **New project (no history)**: Skip duplicate detection until ≥10 bugs exist
3. **Identical titles**: Exact title match → immediate duplicate flag (similarity = 1.0)
4. **Cross-project**: Only compare within same project

## Defect Risk Scoring

### Formula
```
Risk Score = (Severity Weight × 0.4) + (Frequency Weight × 0.3) + (Recency Weight × 0.3)
```

### Components

#### Severity Weight (0-100)
| Severity | Weight |
|----------|--------|
| Critical | 100 |
| High | 75 |
| Medium | 50 |
| Low | 25 |

#### Frequency Weight (0-100)
- Count of similar bugs in last 30 days
- Formula: `min(100, count × 20)`
- Cap at 100 (5+ similar bugs)

#### Recency Weight (0-100)
- Days since last resolved similar bug
- Formula: `max(0, 100 - days × 2)`
- Recent fixes → higher risk of regression

### Example Calculation
Bug: "Memory leak in data processing"
- Severity: High (75)
- Similar bugs last 30 days: 3 → Frequency = 60
- Last resolved similar bug: 10 days ago → Recency = 80
- Risk Score = (75×0.4) + (60×0.3) + (80×0.3) = 30 + 18 + 24 = **72**

### Risk Categories
- **High Risk**: ≥ 70
- **Medium Risk**: 40-69
- **Low Risk**: < 40

### Edge Cases
1. **New project (no history)**: Default to severity weight only (frequency=0, recency=0)
2. **First occurrence of bug type**: Frequency = 0
3. **No previous resolution**: Recency = 100 (highest risk)

## QA Verification Requirements

### Quality Gates
Before a bug can move from Resolved → Closed, the following must pass:

#### Mandatory Checks
1. **Test Case Created**: QA must create a test case covering the bug scenario
2. **Test Execution**: Test case passes on fixed version
3. **Regression Check**: No new bugs introduced in related functionality
4. **Documentation Updated**: Release notes reflect the fix

#### Optional Checks (Project Admin Configurable)
5. **Code Review Approved**: Linked PR has approval
6. **Automated Tests Pass**: CI pipeline passes for affected modules
7. **Performance Impact Verified**: No performance regression

### Verification Process
1. Developer marks bug as Resolved with fix commit hash
2. QA receives notification
3. QA creates test case (linked to bug)
4. QA executes test on staging environment
5. If pass → mark Closed; if fail → move to In Progress with notes
6. Audit log records all verification steps

### Edge Cases
- **Flaky test**: If test fails intermittently, QA can run 3 times; 2/3 pass = pass
- **Cannot verify in staging**: QA marks "cannot verify" → Project Admin decides
- **Multiple QA testers**: First to complete verification claims the bug

## Release Readiness Scoring

### Formula
```
Readiness Score = (100 - Bug Penalty) × Coverage Factor × Gate Factor
```

### Components

#### Bug Penalty (0-100)
```
Bug Penalty = (Critical × 10) + (High × 5) + (Medium × 2) + (Low × 1)
```
- Capped at 100 (blocking score = 0)

#### Coverage Factor (0.5-1.0)
- Code coverage percentage / 100
- Minimum 0.5 (50% coverage)
- Formula: `max(0.5, coverage / 100)`

#### Gate Factor (0 or 1)
- 1 if all mandatory quality gates pass
- 0 if any mandatory gate fails (blocks release)

### Example Calculation
Project status:
- 2 Critical bugs, 3 High, 5 Medium, 10 Low
- Code coverage: 85%
- All gates pass

Bug Penalty = (2×10) + (3×5) + (5×2) + (10×1) = 20 + 15 + 10 + 10 = 55
Coverage Factor = 0.85
Gate Factor = 1

Readiness Score = (100 - 55) × 0.85 × 1 = 45 × 0.85 = **38.25**

### Release Blocker Rules
**Mandatory Blockers (Gate Factor = 0)**:
- Any Critical bug with status Open or In Progress
- Any High bug with status Open and age > 7 days
- Code coverage < 50%
- Failed CI pipeline on release branch

**Advisory Warnings (reduce score but don't block)**:
- Medium bugs > 10
- Coverage < 80%
- Unverified resolved bugs

### Release Decision Matrix
| Readiness Score | Decision |
|-----------------|----------|
| ≥ 80 | Ready for release |
| 60-79 | Conditional release (monitor post-release) |
| 40-59 | Delay release, address high-priority issues |
| < 40 | Block release, significant work needed |

### Edge Cases
1. **Zero bugs**: Bug Penalty = 0, score depends on coverage and gates
2. **All bugs resolved but unverified**: Gate Factor = 0 (blocks release)
3. **Emergency hotfix**: Project Admin can override with documented justification
4. **Partial coverage**: If only frontend tests run, coverage factor uses frontend coverage only

## Summary of Algorithms

| Algorithm | Input | Output | Threshold |
|-----------|-------|--------|-----------|
| Duplicate Detection | Bug title + description | Similar bugs list + score | ≥ 0.75 |
| Risk Scoring | Severity, frequency, recency | 0-100 score | ≥ 70 = High |
| QA Gates | Test results, checks | Pass/Fail | All mandatory must pass |
| Release Readiness | Bug counts, coverage, gates | 0-100 score | ≥ 80 = Ready |

## Configuration
All thresholds and weights are configurable via environment variables:
- `DUPLICATE_THRESHOLD=0.75`
- `SEVERITY_WEIGHT=0.4`
- `FREQUENCY_WEIGHT=0.3`
- `RECENCY_WEIGHT=0.3`
- `MIN_COVERAGE=50`