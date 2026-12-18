# Resolvo

Akhil Singh's MERN assessment for Frigga Cloud. Prioritise working, defensible submission workflows. Read README and docs/development-progress.md first. Older design docs include proposals. Check actual routes and tests before relying on them.

- Use backend/ (ES modules, Express, Mongoose) and frontend/ (React, Vite). Root scripts delegate. Keep routes thin, check membership before resource access, scope every query to its project, keep lifecycle and scores in services. Never trust role or gate claims from the UI.
- Preserve the existing UI and six-state lifecycle. Require independent verification. Use project-local TF-IDF and transparent scoring, no external AI.
- Preserve uncommitted work and Code0 evidence. Use only backend/ and frontend/ as application roots and README.md at the root. Keep earlier scaffolds in Git history. No destructive cleanup, publishing, remote resources or deployment without approval.
- Never expose .env, keys, tokens or private tool records. Use isolated local tests only, never clear development or production databases. Close listeners and connections.
- Run sequentially with time limits from root using npm.cmd on Windows. Run npm --prefix backend test, npm --prefix backend run test:integration (local MongoDB on 27017), npm --prefix frontend run build, npm --prefix frontend run lint, npm --prefix backend run build and npm --prefix backend audit --fetch-retries=0 --fetch-timeout=10000. Backend build is a syntax check. Inspect listeners before starting npm run dev:backend or npm run dev:frontend.
- Record actual results and limitations in docs/development-progress.md. Distinguish Code0 records, Codex changes and the developer's personal checks. Never invent evidence.
