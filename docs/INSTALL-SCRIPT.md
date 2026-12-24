# Connecting a website to Usable (install script)

Each **project** has one line of code. Paste it into the website you want to study, then use **Install script** in the project's sidebar to check that it is in place.

```html
<script async src="https://YOUR-USABLE-ADDRESS/usable.js" data-project="PROJECT-KEY"></script>
```

- **One snippet per project, not per study.** The project key (`data-project`) is the project's id. Every study in the project can point at pages that carry the same snippet.
- **Where to put it:** every page you want to study, before `</head>` or `</body>`. For Next.js, the Install page shows a `next/script` version. Tag managers: a Custom HTML tag that fires on all pages.
- **The script address** defaults to the address this copy of Usable is served from (`/usable.js`, shipped in `public/`). If that is a temporary preview address, set your permanent address under *Script address* on the Install page before installing it on a real site.

## What version 0.1.1 does (and does not)
It **only answers the install check**. It records no clicks, sessions or personal data, stores nothing, and makes no network requests. Replay, heatmaps and paths in the prototype are still synthetic. Capturing real interactions is not built.

## How the install check works
1. You enter a page address and press **Check installation**.
2. Usable opens that page in a small window, with a one-time token added to the address hash and to the window name.
3. If the script is on the page, it posts one message back to the window that opened it: project key, script version, and the page address without query or hash. The message goes only to the address the script was loaded from, so a different site that opens your page cannot read it.
4. Usable checks the token and the project key, closes the window and records the result (last 10 checks, kept on the project).
5. If nothing arrives within 15 seconds, the page is reported as *not detected*.

Results: **Installed**, **Installed for another project** (wrong key), **Not detected**, **Window blocked** (browser pop-up blocker) and **Window closed**. A result belongs to one exact page; another page on the same site is checked separately.

## When a check fails
- The snippet is not on **that exact page**, or the site was not republished.
- The page redirected (for example to a sign-in) before the script ran. Check a page that loads without signing in.
- A **Content-Security-Policy** blocks scripts from the script address: allow it under `script-src`.
- **Cross-Origin-Opener-Policy: same-origin** (or similar) on the page cuts its link to Usable. The browser then reports the window as closed even if it is still open, so Usable shows *Window closed* and cannot tell that apart from you closing it. Close any leftover window and check the page's response headers.
- An ad or privacy blocker in your browser blocked the script.
- The script address is not reachable from the site (for example `localhost`).

## Limits
- The check needs pop-ups allowed, and does not work from inside a frame that forbids them (some preview frames). Open Usable in its own browser tab.
- It works only when you run it from the same address the script is served from. If you set a script address on a different host, the check is disabled with an explanation, because the script replies only to its own host.
- A green result means the script loads. It does not mean sessions are being recorded.
- Figma prototypes cannot run the script.
- Single-page apps: route changes are not reported yet, so paths cannot be built from them.

## Backend
Projects now carry two optional fields, `scriptUrl` and `checks`. `db/schema.sql` and `db/payload/collections.ts` include them (see `docs/BACKEND.md`). Nothing else changes for the backend.
