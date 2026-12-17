# Usable

Evidence-led usability testing SaaS. **Sprint 1 development build, not production ready.**

## Included
- Responsive designer-focused landing page and research workspace
- GitHub OAuth login using Auth.js with PostgreSQL sessions
- Organization creation and membership model
- Project creation and project listing with server-side tenant membership checks
- Prisma schema prepared for studies, tasks, participant sessions and events
- Basic schema tests and CI workflow

## Run locally
Prerequisites: Node.js 22+, Docker Desktop, GitHub OAuth app credentials.

1. `npm install` (creates `package-lock.json`; commit it before enabling CI)
2. `cp .env.example .env`
3. Set `AUTH_SECRET` to a cryptographically random value; set `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` from a GitHub OAuth app. Local callback URL: `http://localhost:3000/api/auth/callback/github`.
4. `docker compose up -d db`
5. `npx prisma migrate dev --name init`
6. `npm run dev` and open http://localhost:3000
7. Run `npm test` and `npm run typecheck`.

## API
- `GET /api/organizations`: list only signed-in user's organizations.
- `POST /api/organizations`: `{ "name": "Acme Research" }`.
- `GET /api/projects`: list projects for signed-in user's organizations.
- `POST /api/projects`: `{ "organizationId": "...", "name": "Checkout usability", "description": "..." }`; viewer role is forbidden.

## Production gates (not yet satisfied)
- Complete automated integration, E2E, accessibility, security and tenant-isolation tests; rate limiting and abuse protection
- Implement study builder, task execution, consent flows, SDK ingestion, PII masking and deletion/retention policies
- Add authorization for all future endpoints and protect against IDOR; consider dedicated organization role management
- Monitoring, audit trail, backups, incident response, migrations, staging and production environment separation
- Payment integration, legal/privacy review, data-processing agreements, recording jurisdiction requirements
- Pin dependencies and generate lockfile; run `npm ci`, build and deploy checks in a connected environment

## Repository
Target: https://github.com/harshawesco-ux/usable.git
No remote push has been performed. Extract into the empty repository, then install dependencies and commit generated lockfile.
