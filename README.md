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
npm run test:snippet      # the website snippet (public/usable.js), no browser needed
```
Node 18 or newer. No environment variable is required.

## Environment (all optional, see `.env.example`)
| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Empty = demo data saved in the browser. Set it to your backend (for example a Payload adapter) to load and save there. See `docs/BACKEND.md`. |
| `NEXT_PUBLIC_JIRA_CREATE_TICKET_URL` | Where **Create Jira ticket** goes. Placeholder by default (`jira.example.com`). |

These are read at build time; restart `npm run dev` or rebuild after changing them.

## How it is organised
```
src/app/            Next.js routes (one thin file per screen; all screens are client components)
src/features/       the screens, grouped by step (study, people, session, insights, analytics, cohorts, ai, issues, resolutions)
src/features/actions.tsx   every edit and dialog in one place (the only code that changes data)
src/components/     shell, UI pieces (menus, tables, tabs), dialogs, charts, toasts
src/lib/types.ts    the data model: this is the contract with a backend
src/lib/model.ts    read-only selectors over the loaded data (progress, scope, verification)
src/lib/engines/    the analysis: detected patterns, cohorts, AI observability, verification statistics
src/lib/repository/ storage: local (demo) and http (your backend). The one seam to a backend
db/                 SQL schema and Payload collections + adapter (reference code, not built with the app)
docs/               BACKEND.md, FIGMA.md, SNIPPET.md
public/usable.js    the website snippet for URL + snippet studies
tests/              repository tests
```
Routes: `/p/:project`, `/p/:project/issues`, `/p/:project/s/:study/{plan,participants,sessions,insights,issues,resolutions}`, and so on. Links are built in one place (`src/lib/route.ts`).

## What is real and what is not
- **Real:** all screens and flows, saving edits (browser or your backend), the issue lifecycle (open → assigned → fixed → verified or won't fix), the handoff text, interview notes with a clock, the fix-verification statistics.
- **Synthetic demo data:** recorded sessions, their replay, heatmaps, patterns, ratings, AI interactions, the seeded interview notes, and a staged "Round 2". They are labelled in the app. Notes, issues and everything you create are yours.
- **Website snippet:** the Plan → Setup step offers URL only or URL + snippet for live web studies (docs/SNIPPET.md). Verification is simulated until a backend implements the two event calls.
- **Not built:** sign-in and permissions; notifications to issue owners; the Jira integration (the button opens a placeholder address); recording or running the interview call; the receiving end of the snippet, session replay, the task widget; recruiting and invitations; real-time collaboration.
- Verification needs at least 5 sessions in each round. A result is "Clear" only when the 95% intervals do not overlap; with 10–14 sessions most results are "Directional", and the screen says so.

## Verified
`next build` passes (24 routes); `tsc` is clean; 15 repository tests; 150+ browser checks (both use cases end to end, menus and keyboard use, Jira placeholder, branding, tables, persistence, mobile layout); the Payload collections and adapter run against a real Payload 3.93 instance (22 checks).
