# Database Design

> Original design proposal. Current models embed memberships and QA history and store releases separately. See backend/src/models.

## Overview

The application uses MongoDB as the primary database with Mongoose ODM for schema definition and interaction. The data model is designed to support project management, bug tracking, user roles, and quality metrics.

## Collections

### Projects
- **Purpose**: Store project metadata and configuration
- **Fields**:
  - `_id`: ObjectId (primary key)
  - `name`: String (required, unique)
  - `description`: String (optional)
  - `created_at`: Date (auto-generated)
  - `updated_at`: Date (auto-generated)
  - `created_by`: ObjectId (reference to Users collection)
  - `members`: Array of ObjectId (references to Users collection)
  - `status`: String (enum: 'active', 'archived', 'completed')
  - `tags`: Array of String (project tags)

### Bugs
- **Purpose**: Track software defects and issues
- **Fields**:
  - `_id`: ObjectId (primary key)
  - `project_id`: ObjectId (reference to Projects collection)
  - `title`: String (required)
  - `description`: String (required)
  - `severity`: String (enum: 'critical', 'high', 'medium', 'low')
  - `priority`: String (enum: 'p1', 'p2', 'p3', 'p4')
  - `status`: String (enum: 'open', 'in_progress', 'resolved', 'closed')
  - `reported_by`: ObjectId (reference to Users collection)
  - `assigned_to`: ObjectId (reference to Users collection)
  - `due_date`: Date (optional)
  - `created_at`: Date (auto-generated)
  - `updated_at`: Date (auto-generated)
  - `duplicate_of`: ObjectId (reference to Bugs collection, for duplicate detection)
  - `tfidf_vector`: Array of Number (for duplicate detection)

### Users
- **Purpose**: Store user account information
- **Fields**:
  - `_id`: ObjectId (primary key)
  - `email`: String (required, unique)
  - `password_hash`: String (required)
  - `name`: String (required)
  - `role`: String (enum: 'admin', 'developer', 'qa_tester')
  - `created_at`: Date (auto-generated)
  - `updated_at`: Date (auto-generated)

### Roles
- **Purpose**: Define user roles and permissions
- **Fields**:
  - `_id`: ObjectId (primary key)
  - `name`: String (required, unique)
  - `description`: String (optional)
  - `permissions`: Array of String (e.g., 'project_create', 'bug_create', 'user_manage')

### Scores
- **Purpose**: Store calculated metrics for quality assessment
- **Fields**:
  - `_id`: ObjectId (primary key)
  - `user_id`: ObjectId (reference to Users collection)
  - `project_id`: ObjectId (reference to Projects collection)
  - `bug_count`: Number (total bugs assigned to user)
  - `open_bug_count`: Number (open bugs)
  - `resolved_bug_count`: Number (resolved bugs)
  - `defect_risk_score`: Number (0-100 scale)
  - `quality_gate_passed`: Boolean (whether QA verification passed)
  - `last_updated`: Date (auto-generated)

## Indexes

- **Projects**: 
  - `email` index on Users (unique)
  - `name` index on Projects (unique)
  - `status` index on Projects
- **Bugs**:
  - `project_id` index
  - `status` index
  - `created_at` index
  - `tfidf_vector` text index (for duplicate detection)
- **Users**:
  - `email` index (unique)
- **Scores**:
  - `user_id` index
  - `project_id` index

## Relationships

- **Projects ↔ Users**: Many-to-many (a project has many members, a user belongs to many projects)
- **Bugs ↔ Projects**: Many-to-one (each bug belongs to one project)
- **Bugs ↔ Users**: Many-to-one (reported_by and assigned_to)
- **Scores ↔ Users**: Many-to-one
- **Scores ↔ Projects**: Many-to-one

## Embedded vs Reference Decision

- **Embedded documents**: Used for simple data that doesn't require complex queries or updates (e.g., project tags, role permissions)
- **References**: Used for relationships that may need to be updated independently (e.g., bug status changes without affecting the project document)
- **TF-IDF vectors**: Stored as arrays to enable efficient duplicate detection without complex text analysis at query time

## Validation Constraints

- All required fields are marked with `required: true` in Mongoose schemas
- Enum values restrict status and severity fields to predefined options
- Unique constraints on email fields to prevent duplicate accounts
- Date fields use ISO 8601 format for consistency