# API Design

> Original design proposal. Current routes use /issues, /auth/me and project-scoped releases. See the README API table.

## Overview

The API is a RESTful API built with Express.js, using JWT for authentication. All endpoints are versioned under `/api/v1/`. Request and response bodies use JSON.

## Authentication

- **Authentication**: JWT tokens
- **Authorization**: Depends on user role and project membership
- **Security**: All requests must include `Authorization: Bearer <token>` except for login/register endpoints

## Common Response Structure

All API responses follow a standard structure:
```json
{
  "success": true,
  "data": {},
  "message": "Success",
  "error": null
}
```

Error responses:
```json
{
  "success": false,
  "data": null,
  "message": "Error description",
  "error": "ERROR_CODE"
}
```

## Endpoints

### Authentication

#### Register
- `POST /api/v1/auth/register`
- Request body: `{ "email": "user@example.com", "password": "Password123!", "name": "John Doe" }`
- Response: 201 Created with user data and JWT token
- Errors: 400 (validation), 409 (email exists)

#### Login
- `POST /api/v1/auth/login`
- Request body: `{ "email": "user@example.com", "password": "Password123!" }`
- Response: 200 OK with JWT token
- Errors: 400 (validation), 401 (invalid credentials)

#### Verify Token
- `GET /api/v1/auth/verify`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with user info

### Users

#### Get Current User
- `GET /api/v1/users/me`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with current user data

#### Update Profile
- `PUT /api/v1/users/me`
- Headers: `Authorization: Bearer <token>`
- Request body: `{ "name": "New Name", "email": "new@email.com" }`
- Response: 200 OK with updated user data
- Errors: 400 (validation), 409 (email exists)

### Projects

#### Create Project
- `POST /api/v1/projects`
- Headers: `Authorization: Bearer <token>`
- Request body: `{ "name": "Project A", "description": "A project" }`
- Response: 201 Created with project data
- Errors: 400 (validation), 401 (unauthorized)

#### Get Project
- `GET /api/v1/projects/:id`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with project data
- Errors: 404 (not found), 401 (unauthorized)

#### List Projects
- `GET /api/v1/projects`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with list of projects

#### Update Project
- `PUT /api/v1/projects/:id`
- Headers: `Authorization: Bearer <token>`
- Request body: `{ "name": "Updated Name" }`
- Response: 200 OK with updated project data
- Errors: 400 (validation), 404 (not found), 401 (unauthorized)

#### Delete Project
- `DELETE /api/v1/projects/:id`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with success message
- Errors: 404 (not found), 401 (unauthorized)

#### Add Member
- `POST /api/v1/projects/:id/members`
- Headers: `Authorization: Bearer <token>` (admin of project)
- Request body: `{ "user_id": "user123" }`
- Response: 200 OK with updated project
- Errors: 400 (validation), 404 (project not found)

#### Remove Member
- `DELETE /api/v1/projects/:id/members/:user_id`
- Headers: `Authorization: Bearer <token>` (admin of project)
- Response: 200 OK with success message

### Bugs

#### Create Bug
- `POST /api/v1/projects/:id/bugs`
- Headers: `Authorization: Bearer <token>`
- Request body: `{ "title": "Bug title", "description": "Bug description", "severity": "high", "priority": "p1" }`
- Response: 201 Created with bug data
- Errors: 400 (validation), 401 (unauthorized)

#### Get Bug
- `GET /api/v1/projects/:id/bugs/:bug_id`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with bug data
- Errors: 404 (not found)

#### List Bugs
- `GET /api/v1/projects/:id/bugs`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with list of bugs

#### Update Bug
- `PUT /api/v1/projects/:id/bugs/:bug_id`
- Headers: `Authorization: Bearer <token>`
- Request body: `{ "title": "Updated title", "status": "in_progress" }`
- Response: 200 OK with updated bug data
- Errors: 400 (validation), 404 (not found)

#### Delete Bug
- `DELETE /api/v1/projects/:id/bugs/:bug_id`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with success message
- Errors: 404 (not found)

#### Get Bug Details
- `GET /api/v1/projects/:id/bugs/:bug_id/details`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with bug details including duplicate detection info
- Errors: 404 (not found)

### Scoring

#### Get Project Score
- `GET /api/v1/projects/:id/score`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with quality score data

#### Get User Score
- `GET /api/v1/users/me/score`
- Headers: `Authorization: Bearer <token>`
- Response: 200 OK with user's score data

## Status Codes

- 200 OK: Successful GET, PUT, DELETE
- 201 Created: Successful POST
- 400 Bad Request: Invalid input
- 401 Unauthorized: Missing or invalid token
- 403 Forbidden: Insufficient permissions
- 404 Not Found: Resource not found
- 409 Conflict: Duplicate resource

## Role-Based Access

- **Admin**: Full access to all projects and user management
- **Developer**: Create, update, and assign bugs; manage own projects
- **QA Tester**: View bugs, perform QA verification, cannot create/modify bugs
- Users can only access projects they belong to (enforced via middleware)