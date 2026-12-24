# Install check: end-to-end test

Runs the real install check against pretend customer sites on another origin (a page with the script, without it, for another project, with a blocking Content-Security-Policy, with a Cross-Origin-Opener-Policy header, a page that rewrites its own address, and a hostile page trying to intercept the reply).

```bash
npm run build && npm start                 # the app on http://localhost:3000
python3 tests/install-e2e/site_server.py   # pretend customer sites on :4100 and :4200
pip install playwright && playwright install chromium
CHROME_PATH=/path/to/chrome python3 tests/install-e2e/test_install.py   # CHROME_PATH is optional
```
It takes about two minutes because the "not detected" cases wait the full 15 seconds. The app must run on port 3000 (the pretend pages load `usable.js` from there).
