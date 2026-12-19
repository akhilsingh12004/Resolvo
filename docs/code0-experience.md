# Code0 development activities

I used the Code0 extension in VS Code with OpenRouter and GitHub Copilot CLI. The approved plan in commit d8812c7 records seven documentation tasks. These five examples connect that design work to the application, my manual checks and the automated test results.

| Development activity | How Code0 helped | What I independently checked | Final outcome |
|---|---|---|---|
| Application architecture | Mapped the React interface to Express routes and services. | I exercised the app’s buttons and functions and checked the connections while using it. | The interface responded and I could complete the project workflow. |
| Project data model | Identified how projects, members and issues relate to each other. | I added a member to a project. | The member was available for task assignment. |
| Issue API | Planned project-specific endpoints for reporting and assigning defects. | I reported an issue and assigned a task to the member. | I could complete reporting and assignment from the application. |
| Security design | Identified which project actions need membership and role checks. | I added a member and assigned work from my project account. | The integration test also confirmed that outsiders could not read the project and developers could not assign issues. |
| Testing strategy | Broke the issue workflow into steps to test across the interface, API and database. | I exercised the controls, reported a problem and assigned work to a member. | The manual workflow succeeded. Separate browser tests covered fix submission, independent QA and closure. |

## How the design became working software

1. **[Application architecture](architecture.md).** The client in [api.js](../frontend/src/services/api.js) calls Express through the development proxy. Authentication and project membership checks run before the issue controllers. This keeps access decisions on the server.
2. **[Project data model](database-design.md).** The proposal described separate role records. The [Project model](../backend/src/models/Project.js) stores a user reference and role together for each membership. This allows one person to hold different roles on different projects.
3. **[Issue API](api-design.md).** The proposal used a bugs resource. The [current routes](../backend/src/routes/issueRoutes.js) use issues. Reporting creates the issue, assignment updates its assignee, and a separate status endpoint applies lifecycle checks. This separation prevents ordinary edits from skipping QA.
4. **[Security design](security-design.md).** The [project routes](../backend/src/routes/projectRoutes.js) check membership before allowing access. The [issue routes](../backend/src/routes/issueRoutes.js) and [issue service](../backend/src/services/issueService.js) enforce permissions even when a request bypasses the interface.
5. **[Testing strategy](testing-strategy.md).** The plan covered individual rules, API requests and complete user journeys. The implementation uses Node’s test runner with [business rule tests](../backend/tests/businessLogic.test.js), [MongoDB integration tests](../backend/tests/workflow.test.js) and a [Playwright browser workflow](../frontend/e2e/workflow.mjs) with separate admin, developer and QA accounts.

## Additional verification and attribution

The manual checks above are Akhil Singh’s observations. Codex assisted with implementation fixes, recovery, documentation and automated testing. The [integration workflow](../backend/tests/workflow.test.js) separately confirmed that an outsider could not read a project, simultaneous membership requests produced one addition and one conflict, and developer assignment attempts were denied. It also exercised QA rejection, independent approval, closure and release blockers. These automated checks supplement the manual results.
