# Connecting a backend (Payload CMS or any API)

Usable talks to storage through **one seam**: the `Repository` interface in `src/lib/repository/types.ts`. Today it runs on built-in demo data saved in the browser. Setting one environment variable switches it to your backend; no screen changes.

```
NEXT_PUBLIC_API_BASE_URL=https://your-backend.example.com/api/usable
```

Leave it empty to run on demo data. The value is read at build time (Next inlines `NEXT_PUBLIC_*`), so rebuild or restart `next dev` after changing it.

## What the app calls (the contract)

All requests send cookies (`credentials: 'include'`) and JSON. Your API must allow the app's origin (CORS) and answer with JSON.

| Call | When | Body / response |
|---|---|---|
| `GET {base}/v1/workspace` | once at start-up | returns the whole `Snapshot` (below) |
| `PUT {base}/v1/{collection}/{id}` | after any create or edit | the whole entity as JSON (upsert by `id`). **A save replaces the record: a field that is missing means it was cleared.** |
| `DELETE {base}/v1/{collection}/{id}` | after a delete | no body |
| `PUT {base}/v1/settings` | dismissed patterns, AI prices | `{ "dismissed": {…}, "aiPrices": { "in": 2.5, "out": 10 } }` |

`collection` is one of: `projects`, `studies`, `findings`, `observations`, `insights`, `participants`, `interviews`, `team`, `cohorts`.

The `Snapshot` is exactly the types in `src/lib/types.ts`:
`{ projects, studies, sessions, findings, observations, insights, participants, interviews, team, cohorts, dismissed, aiPrices }`.
**`sessions` are read-only evidence** (recorded or synthetic); the app never writes them.

Failed saves show a toast ("Could not save your change…"); the screen keeps the edit so nothing is lost silently. There is **no sign-in**: add auth in your API (cookie session is supported) before using real data.

## Option A: Payload CMS (recommended for Figma Make prototypes)

Payload turns your collections into an admin UI and an API. In a Figma Make project you can ask it to "Configure Payload"; the files in `db/payload/` are ready-made collections that match the app's types, so you can paste or import them instead of describing the model again.

1. Add Payload to the project (Payload 3 runs inside Next.js): follow Payload's "Add to an existing Next.js app" guide. Use its Postgres or SQLite adapter.
2. Copy `db/payload/collections.ts` next to your `payload.config.ts` and add `...usableCollections` to `collections` and `Settings` to `globals` (see `db/payload/payload.config.example.ts`).
3. Payload's REST API is `/api/<slug>`, not the contract above. Add the thin adapter in `db/payload/usable-api.ts` as a route (`app/api/usable/v1/[...path]/route.ts`) that maps the contract onto Payload's Local API. It is ~80 lines and is the only place that knows about Payload.
4. Set `NEXT_PUBLIC_API_BASE_URL=/api/usable` (same origin, so no CORS) and restart.
5. Import your real research data through Payload's admin UI or its seed scripts. Real data in prototypes is the main benefit: replace the demo rows with an export from your data team.

Notes: the Payload collection **ids** are the app's string ids (`id` text field, not auto-increment), so links and references (`studyId`, `observationIds`) keep working. Sessions belong to Payload too (`sessions` collection) but are loaded read-only.

## Option B: any other backend

Implement the four calls above in any stack (Express, FastAPI, .NET, Supabase edge function…). `db/schema.sql` gives a PostgreSQL schema that mirrors the types (one table per collection; nested data stays JSONB). If your API cannot match the paths, copy `src/lib/repository/http.ts`, change the URLs, and register it in `src/lib/repository/index.ts`; the interface is only `load()` and `apply(changes, snapshot)`.

## What is not included
- Authentication, roles and per-project permissions.
- Real-time sync between two people editing at once (last save wins).
- Recording or ingesting real sessions. The `sessions` collection expects the shape in `types.ts`; capturing them needs the SDK that does not exist yet.
- Notifications to issue owners, and the Jira integration (the "Create Jira ticket" button opens a placeholder address).
- Migrating data the app saved in a browser to the backend.
