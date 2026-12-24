# Loading Usable into Figma, then connecting a Payload backend

This app is a standard Next.js project (App Router, TypeScript) with no server features of its own: no API routes, no sign-in, no database calls in the default setup. That keeps it easy to run in a preview. **I could not test it inside Figma from where I built it**, so treat the steps below as the documented route plus what I verified locally (build, type-check, 150+ browser checks, and the Payload adapter against a real Payload instance).

## What Figma supports (from Figma's help centre)
- **Figma Make and code layers can use your own code.** Connect GitHub and clone a repository, or upload a local folder (up to 1 GB). Any web framework works if the project can be installed, run and built (`package.json` with a `build` script). Private npm packages and VPN-only repositories are not supported. Usable uses public packages only.
- **Figma Make can create a Payload backend** from a prompt (database, file storage, sign-in, admin panel). Figma hosts the app and its data, and you manage content from the CMS tab.
- Third-party option: the community plugin "Code to Figma: HTML, React & Next.js" imports a project ZIP as editable layers. It sends your source to the plugin author's servers, so check your data policy first.

## Steps
1. **Get the code into GitHub.** Create a repository and push this folder (`git init`, `git add .`, `git commit`, `git push`). The folder already has a `.gitignore`.
2. **Connect Figma to GitHub** once: in a Make file, *Make settings → GitHub → Connect*.
3. **Clone the repo into Figma Make** (or into a code layer in Figma Design). If Make asks for the install and run commands: `npm install` and `npm run dev` (build: `npm run build`).
4. **Check the preview.** You should see the projects list. Leave `NEXT_PUBLIC_API_BASE_URL` empty for now so it runs on the built-in demo data.
5. **Design changes:** edit in Figma Make or the code layer, then push changes to a branch and open a pull request.

If the preview does not load, check in this order: Node 18 or newer; `npm install` finished without errors; no environment variable is required (all are optional).

## Adding the Payload backend
Pick one:

**A. Ask Make to create it (simplest).** In the Make chat, ask for a Payload backend for Usable and paste the contents of `db/payload/collections.ts` as the data model so the collections match the app's records exactly. Then add the adapter route from `db/payload/usable-api-route.ts` at `app/api/usable/v1/[...path]/route.ts` and set `NEXT_PUBLIC_API_BASE_URL=/api/usable`. *Not verified:* whether a Make-hosted Payload accepts a custom route and a data model you supply. If it does not, use option B or Supabase.

**B. Run Payload yourself.** Follow `docs/BACKEND.md`. This is the path I tested end to end (collections and adapter against Payload 3.93 with a SQLite database).

Either way you must sign in at the Payload admin (`/admin`) in the same browser once: the app has no sign-in of its own and the adapter only answers signed-in Payload users.

## Things that can differ in Figma
- **Navigation is handled in the browser.** The whole app is served by one Next.js route and switches screens client-side, so moving between pages never waits on the server or on a per-page compile. In dev mode a first visit to a page used to take 2.5–5 seconds; it now takes about 0.2–0.3 seconds. The first load in dev mode still takes about 30 seconds because Next compiles the app once.
- **The app must be served from the root of its address** (for example `https://preview.example.com/`). Links, fonts, the logo and `usable.js` use root-relative paths, so hosting under a sub-path such as `/usable/` is not supported in this version.
- Fonts and the Wesco logo are bundled in `public/` and need no network access.
- Data saved in the browser (demo mode) is per browser and per preview address.

- **Install script:** `public/usable.js` is served from the app's own address. If the Figma preview address is temporary, set your permanent address under *Script address* before installing the snippet on a real site. The install check opens a pop-up, which some preview frames block: open Usable in its own tab to run it.
