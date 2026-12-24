# Usable (Next.js)

A researcher workspace for usability studies and interviews: plan a study, run interviews or review recorded sessions, find and record issues, assign them, and follow each fix to a verified resolution. Wesco branding (official logo, Titillium Web headings, #3D4B59 primary buttons).

**Flow:** Project → Study → Plan → Participants → Sessions → Insights & observations → Issues → Resolutions.

## Run it
```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
npm run typecheck
npm run test:repository   # the storage layer, no browser needed
npm run test:install      # the install-script helpers, no browser needed
```
Node 22.12 or newer. No environment variables are required for the browser demo.

## Connecting a website
Each project has a one-line snippet and an **install check** (project sidebar → *Install script*). See `docs/INSTALL-SCRIPT.md`. This version of the script only answers the check; it records nothing.

## Environment (all optional, see `.env.example`)
| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Optional override for an external workspace API. Otherwise, Usable uses configured Payload or the browser demo. See `docs/BACKEND.md`. |
| `NEXT_PUBLIC_JIRA_CREATE_TICKET_URL` | Where **Create Jira ticket** goes. Placeholder by default (`jira.example.com`). |

These are read at build time; restart `npm run dev` or rebuild after changing them.

## How it is organised
```
src/app/(workspace)/[[...slug]]/ workspace route; src/features/router.tsx handles navigation between screens in the browser
src/app/(payload)/   Payload admin and API routes, including the Supabase token verification endpoint
src/features/       the screens, grouped by step (study, people, session, insights, analytics, cohorts, ai, issues, resolutions)
src/features/actions.tsx   every edit and dialog in one place (the only code that changes data)
src/components/     shell, UI pieces (menus, tables, tabs), dialogs, charts, toasts
src/lib/types.ts    the data model: this is the contract with a backend
src/lib/model.ts    read-only selectors over the loaded data (progress, scope, verification)
src/lib/engines/    the analysis: detected patterns, cohorts, AI observability, verification statistics
src/lib/repository/ storage: local (demo) and http (your backend). The one seam to a backend
db/                 SQL reference schema, shared Payload collections, and a reference adapter
docs/               BACKEND.md, FIGMA.md, INSTALL-SCRIPT.md
tests/              repository and install-check tests
```
Routes: `/p/:project`, `/p/:project/issues`, `/p/:project/s/:study/{plan,participants,sessions,insights,issues,resolutions}`, and so on. Links are built in one place (`src/lib/route.ts`). Moving between screens is done by `src/lib/navigate.ts` and `src/components/link.tsx`, not by Next's router.

## What is real and what is not
- **Real:** all screens and flows, saving edits (browser or your backend), the issue lifecycle (open → assigned → fixed → verified or won't fix), the handoff text, interview notes with a clock, the fix-verification statistics.
- **Synthetic demo data:** recorded sessions, their replay, heatmaps, patterns, ratings, AI interactions, the seeded interview notes, and a staged "Round 2". They are labelled in the app. Notes, issues and everything you create are yours.
- **Not built:** public sign-up or project-level permissions; notifications to issue owners; the Jira integration (the button opens a placeholder address); recording or running the interview call; the session-capture SDK; recruiting and invitations; real-time collaboration.
- Verification needs at least 5 sessions in each round. A result is "Clear" only when the 95% intervals do not overlap; with 10–14 sessions most results are "Directional", and the screen says so.

## Verified
Use the commands above to verify the build, types, repository, and install helpers. See `tests/install-e2e/README.md` for browser tests and `docs/BACKEND.md` for Payload and Supabase setup.
