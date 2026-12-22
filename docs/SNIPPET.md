## Website integration: URL + snippet

Usable studies of a live web application can run in two modes (Plan → Setup → *Website and analytics*):

| Mode | What the researcher gets | Needs |
|---|---|---|
| **URL only** | Recordings and task outcomes | The study URL |
| **URL + snippet** | Plus heatmaps, user paths (Sankey), drop-off pages, friction signals, task success | The study URL and one script tag on the site |

### The snippet
`public/usable.js` (served at `/usable.js`) is dependency-free, about 9 KB, and never breaks the host page.

    <script async src="https://YOUR-USABLE-HOST/usable.js"
            data-project="prj_xxxxxxxx"
            data-endpoint="https://YOUR-USABLE-API"></script>

The panel generates this with the project key and your configured `NEXT_PUBLIC_API_BASE_URL`. Install it once in the `<head>` of every page (in Next.js, the root layout).

**Consent.** Nothing is captured until consent exists:
- the participant arrives through a study link, `https://site/page?usable_study=<studyId>` (a session id is created for them), or
- the site's own banner calls `usable('consent', true)`. `usable('consent', false)` stops capture and drops anything unsent.

**Collected:** `ping`, `page_view`, `page_end` (ms, scroll %), `click` (x, y as fractions of the page, element tag/id/aria-label, `dead` = not interactive), `rage_click`, `form_submit` (no values), `js_error`. **Never collected:** typed values, page text, cookies. Elements inside `data-usable-mask` or `data-usable-ignore` are only reported by tag.

**API on the page:** `usable('consent', bool)`, `usable('task', {id, status})`, `usable('event', {name, props})`, `usable('ai', {...})` (AI observability), `usable('flush')`.

### Backend contract (not part of this static prototype)
Without `NEXT_PUBLIC_API_BASE_URL` the panel runs in demo mode ("Simulate first event"). To receive real events, your API needs two calls:

| Call | Body / response |
|---|---|
| `POST {base}/v1/events` | `text/plain` JSON `{ project, study, session, vw, vh, events[] }`. Respond 204. Sent as text/plain with no credentials so the browser does not need a CORS preflight. |
| `GET {base}/v1/projects/{key}/status` | `{ installed: boolean, lastEventAt?: string, origin?: string }`. `installed` is true once a `ping` has arrived for that project key. |

Both must allow the tested site's origin (CORS). Validate that `origin` of events matches the study's URL, rate-limit per project key, and treat the key as public (it identifies a project, it is not a secret). `db/schema.sql` has an `events` table for raw batches.

### Known limits
- No DOM recording or replay: that needs a recorder library and private media storage. Recordings still come from screen/audio capture.
- Heatmaps need page screenshots at the recorded viewport (`vw`, `vh` are sent for this).
- Pages with a strict Content-Security-Policy need `script-src` and `connect-src` allowances.
- Panel state (mode, project key, verification status) is stored in the researcher's browser only. Move it onto the study record when you connect the backend.
- The floating task widget on the tested site is not built yet.
