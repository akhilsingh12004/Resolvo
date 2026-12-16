# Architecture

## Overview

This project follows a modular monolithic MERN architecture, where the frontend (React) and backend (Node.js with Express) are separate but communicate via RESTful APIs.

## Folder Structure

```
src/
├── config/          # Configuration files (e.g., database connection, environment variables)
├── models/          # Mongoose schemas for data models
├── routes/          # Express route definitions
├── controllers/     # Request handlers (e.g., authentication, project management)
├── services/        # Business logic layer (e.g., bug tracking, defect scoring)
├── middleware/      # Authentication, authorization, error handling
├── utils/           # Utility functions
├── app.js           # Express application setup
└── server.js        # Server entry point
```

## API Communication

The frontend communicates with the backend via HTTP requests using RESTful API endpoints. The backend exposes endpoints for CRUD operations on projects, bugs, and other entities.

## Component Responsibilities

- **Controllers**: Handle HTTP requests, validate input, and invoke services.
- **Services**: Contain business logic, interact with models, and handle validation and authorization.
- **Models**: Define data schemas and relationships using Mongoose.
- **Routes**: Map HTTP methods and paths to controller functions.
- **Validators**: Ensure input data meets requirements (e.g., email format, required fields).
- **Middleware**: Handle cross-cutting concerns like authentication, logging, and error handling.

## Mermaid Architecture Diagram

```mermaid
graph TD
    A[Frontend] -->|HTTP Requests| B[Express.js Server]
    B --> C[Controllers]
    C --> D[Services]
    D --> E[Models]
    E --> F[MongoDB]
    B -->|Validation| G[Validators]
    B -->|Auth| H[Middleware]
```

## Key Design Decisions

- **Modular Monolithic**: All components in one codebase, separated by functionality for maintainability.
- **REST API**: Simple, stateless communication between frontend and backend.
- **Mongoose**: Used for MongoDB interaction, providing schema validation and query abstractions.