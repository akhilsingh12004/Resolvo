# Code0 development activities

I used Code0 in VS Code to plan how a project member could report an issue and assign work. The approved plan in commit d8812c7 records seven documentation tasks. These three activities are the ones I checked through the application on 18 December 2026.

| Development activity | How Code0 helped | What I independently checked | Final outcome |
|---|---|---|---|
| Application architecture | Mapped the React interface to Express routes and services. | I exercised the app’s buttons and functions and checked the connections while using it. | The interface responded and I could complete the project workflow. |
| Project data model | Identified how projects, members and issues relate to each other. | I added a member to a project. | The member was available for task assignment. |
| Issue API | Planned project-specific endpoints for reporting and assigning defects. | I reported an issue and assigned a task to the member. | I could complete reporting and assignment from the application. |

## How the design became working software

1. **[Application architecture](architecture.md).** The client in [api.js](../frontend/src/services/api.js) calls Express through the development proxy. Authentication and project membership checks run before the issue controllers. This keeps access decisions on the server.
2. **[Project data model](database-design.md).** The proposal described separate role records. The [Project model](../backend/src/models/Project.js) stores a user reference and role together for each membership. This allows one person to hold different roles on different projects.
3. **[Issue API](api-design.md).** The proposal used a bugs resource. The [current routes](../backend/src/routes/issueRoutes.js) use issues. Reporting creates the issue, assignment updates its assignee, and a separate status endpoint applies lifecycle checks. This separation prevents ordinary edits from skipping QA.

## Additional verification and attribution

The manual checks above are Akhil Singh’s observations. Codex assisted with implementation fixes, recovery, documentation and automated testing. The [integration workflow](../backend/tests/workflow.test.js) separately confirmed that an outsider could not read a project, simultaneous membership requests produced one addition and one conflict, and developer assignment attempts were denied. It also exercised QA rejection, independent approval, closure and release blockers. These automated checks supplement the manual results.
