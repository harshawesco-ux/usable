# Connecting a backend (Payload CMS or any API)

Usable uses the `Repository` interface in `src/lib/repository/types.ts`. A configured Payload instance uses PostgreSQL. Without a backend, the demo still saves changes in the current browser. Use the following variable only to override Payload with another API:

```
NEXT_PUBLIC_API_BASE_URL=https://your-backend.example.com/api/usable
```

The URL override is read at build time. Rebuild or restart `next dev` after changing it.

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

Failed saves show a toast and the edit remains visible in memory. The built-in Payload API requires a staff session. For an external API, enforce authentication and permissions on that server before using real data.

## Option A: Built-in Payload CMS

1. Configure `DATABASE_URI` and a `PAYLOAD_SECRET` of at least 32 characters in the server environment. Use a PostgreSQL connection that permits creating and migrating the dedicated `usable_payload` schema. Never put either value in a `NEXT_PUBLIC_` variable.
2. Make preview startup runs `npm run payload -- migrate` when both variables are available. On another host, run that command before starting the app. Schema push is disabled. If your host needs an explicit canonical origin, set `PAYLOAD_PUBLIC_URL` to its HTTPS origin.
3. Open `/admin` on the same origin. Create the first staff administrator on a private instance before exposing it to others. Then return to `/` in the same browser. The built-in workspace uses the Payload session and `/api/usable` automatically.
4. Create projects in Usable or manage records in Payload. The initial database is empty. Existing demo edits remain in the originating browser; they are not imported automatically.

All CMS accounts are trusted staff for this shared workspace; there is no public sign-up or project-level access separation. App string IDs are retained, and the workspace API reads but does not write recorded sessions.

## Option B: any other backend

Implement the four calls above in any stack (Express, FastAPI, .NET, Supabase edge function…). `db/schema.sql` gives a PostgreSQL schema that mirrors the types (one table per collection; nested data stays JSONB). If your API cannot match the paths, copy `src/lib/repository/http.ts`, change the URLs, and register it in `src/lib/repository/index.ts`; the interface is only `load()` and `apply(changes, snapshot)`.

## Supabase server verification

`GET /api/supabase/me` accepts a Supabase Auth user access token in `Authorization: Bearer <access_token>` and returns `{ "id": "<user-id>" }` after verification. It checks the configured project issuer and the `authenticated` audience. A publishable key or secret key is not a user token. Responses are not cached.

Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_JWKS_URL` in the Next.js server environment; `.env.example` lists the expected format. Keep `SUPABASE_SECRET_KEY` in Make’s environment settings or your host’s secret store, never in Git or a `NEXT_PUBLIC_` variable. This route does not use the elevated Supabase client. The SDK also provides a caller-scoped Supabase client for future server routes that need row-level security.

This endpoint does not change Payload Admin login, grant access to Payload records, deploy the existing Supabase Edge Function, or switch workspace storage.

## What is not included
- Authentication, roles and per-project permissions.
- Real-time sync between two people editing at once (last save wins).
- Recording or ingesting real sessions. The `sessions` collection expects the shape in `types.ts`; capturing them needs the SDK that does not exist yet.
- Notifications to issue owners, and the Jira integration (the "Create Jira ticket" button opens a placeholder address).
- Migrating data the app saved in a browser to the backend.
