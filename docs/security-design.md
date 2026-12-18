# Security Design

> Original design proposal. The current implementation uses salted scrypt, HS256, sessionStorage and token versions. See the README for remaining limitations.

## Overview

This document defines security practices for Resolvo, including authentication, authorization, input validation, access control, vulnerability protection, and environment variable management.

## Authentication

### Password Hashing
- **Algorithm**: bcrypt with salt factor 12
- **Minimum password length**: 8 characters
- **Password requirements**: At least one uppercase letter, one lowercase letter, one number, one special character
- **Password storage**: Store only the hash in database; never store plaintext

```javascript
// Example: Hashing password
const salt = await bcrypt.genSalt(12);
const hash = await bcrypt.hash(password, salt);
```

### JWT Tokens
- **Token type**: Bearer token
- **Secret**: Stored in environment variable `JWT_SECRET`
- **Expiration**: 24 hours (access token), 7 days (refresh token)
- **Algorithm**: HS256
- **Token payload**: `{ user_id, email, role, iat, exp }`

### Login Flow
1. User submits email and password via `POST /api/v1/auth/login`
2. Server validates credentials against database
3. Server issues JWT token on success
4. Client stores token in memory or HTTP-only cookie
5. Subsequent requests include `Authorization: Bearer <token>`

### Logout Flow
1. Client removes token from storage
2. Optional: Server maintains token blacklist for immediate revocation (Redis-based)

## Input Validation

### Validation Library
- **express-validator** for middleware-based validation
- Validation occurs before controller logic

### Validation Rules by Endpoint

| Endpoint | Fields | Rules |
|----------|--------|-------|
| Register | email | Required, valid email format, unique |
| Register | password | Required, min 8 chars, complexity rules |
| Register | name | Required, max 100 chars |
| Login | email | Required, valid format |
| Login | password | Required |
| Create Project | name | Required, max 200 chars, unique per user |
| Create Project | description | Optional, max 1000 chars |
| Create Bug | title | Required, max 200 chars |
| Create Bug | description | Required |
| Create Bug | severity | Required, enum: critical/high/medium/low |
| Create Bug | priority | Required, enum: p1/p2/p3/p4 |

### Sanitization
- Trim whitespace from all string inputs
- Escape HTML special characters to prevent XSS
- Validate ObjectId format for route parameters
- Reject requests with unexpected fields

## Project-Level Access Control

### Authorization Middleware
All project-related endpoints enforce access control:

1. **Project membership check**: User must be a member of the project to access its resources
2. **Role-based permissions**: Different roles have different capabilities within a project
3. **Ownership check**: Users can only modify resources they created or are assigned to

### Middleware Chain Example
```
Authentication → Project Membership → Role Check → Controller
```

### Access Control Rules

| Action | Project Admin | Developer | QA Tester |
|--------|--------------|-----------|-----------|
| Create project | ✓ | ✓ | ✗ |
| Delete project | ✓ | ✗ | ✗ |
| Add/remove members | ✓ | ✗ | ✗ |
| Create bug | ✓ | ✓ | ✗ |
| Edit own bug | ✓ | ✓ | ✗ |
| Edit any bug | ✓ | ✗ | ✗ |
| Assign bug | ✓ | ✗ | ✗ |
| Change bug status | ✓ | own only | resolve only |
| QA verification | ✓ | ✗ | ✓ |
| View all project bugs | ✓ | ✓ | ✓ |
| View project score | ✓ | ✓ | ✓ |
| Release readiness | ✓ | ✗ | ✗ |

### Cross-Project Isolation
- Users can only access projects they belong to
- `project_id` in request is validated against user's memberships
- No data leakage between projects via API responses

## Protection Against Common Vulnerabilities

### XSS (Cross-Site Scripting)
- Escape all user-generated content before rendering
- Use Content Security Policy headers
- Sanitize HTML in bug descriptions if HTML is allowed

### CSRF (Cross-Site Request Forgery)
- Use SameSite=Strict cookies for session management
- Implement CSRF tokens for state-changing operations if using cookies

### SQL Injection
- Use Mongoose ODM with parameterized queries (MongoDB native protection)
- Never concatenate user input into query strings

### NoSQL Injection
- Validate and sanitize all query parameters
- Use Mongoose schema validation to reject unexpected fields
- Reject requests containing MongoDB operators ($where, $ne, etc.) in user input

### Rate Limiting
- **express-rate-limit** middleware
- Auth endpoints: 5 requests per minute per IP
- General API: 100 requests per minute per IP
- Bug creation: 20 requests per minute per user

### CORS
- Configure CORS to allow only specific origins
- Allow credentials for authenticated requests
- Preflight requests handled properly

### Security Headers
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy: default-src 'self'`

### Brute Force Protection
- Account lockout after 5 failed login attempts (15 minutes)
- Track failed attempts by IP and email combination
- CAPTCHA optional for repeated failures

## Environment Variable Management

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/resolvo` |
| `JWT_SECRET` | Secret for signing JWT tokens | `your-256-bit-secret` |
| `JWT_EXPIRATION` | Token expiration time | `24h` |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment mode | `development`, `production` |
| `BCRYPT_SALT_ROUNDS` | bcrypt salt rounds | `12` |

### Security Practices
1. **Never commit `.env` file**: Add `.env` to `.gitignore`
2. **Use `.env.example`**: Template file with placeholder values (no real secrets)
3. **Production secrets**: Use environment-specific configuration management
4. **Rotate secrets**: Change JWT_SECRET periodically
5. **Minimum permissions**: Database user with least privilege

### .env Example
```
MONGODB_URI=mongodb://localhost:27017/resolvo
JWT_SECRET=change-this-in-production
JWT_EXPIRATION=24h
PORT=3000
NODE_ENV=development
BCRYPT_SALT_ROUNDS=12
```

### .gitignore
```
.env
.env.local
node_modules/
dist/
build/
*.log
```

## Security Checklist

- [ ] Passwords hashed with bcrypt (salt ≥ 12)
- [ ] JWT tokens signed with strong secret
- [ ] JWT expiration set (24 hours)
- [ ] All API endpoints authenticated except login/register
- [ ] Project membership enforced on all project endpoints
- [ ] Role-based access control implemented
- [ ] Input validation on all user inputs
- [ ] SQL/NoSQL injection protection via Mongoose
- [ ] Rate limiting on auth and general endpoints
- [ ] Security headers configured
- [ ] CORS configured for allowed origins only
- [ ] Environment variables not committed to version control
- [ ] `.env.example` provided for setup
- [ ] Account lockout after failed login attempts
- [ ] HTTPS enforced in production

## Error Handling for Security

### Authentication Errors
- Return generic messages ("Invalid credentials") to prevent user enumeration
- Do not reveal whether email exists or password is wrong
- Log detailed errors server-side for debugging

### Authorization Errors
- Return 403 Forbidden with clear message about required permissions
- Do not reveal project existence if user doesn't belong to it (return 404 instead)

### Validation Errors
- Return specific field-level validation messages
- Do not include sensitive data in error responses
- Sanitize error messages before sending to client