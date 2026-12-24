import os, re, sys, time
from playwright.sync_api import sync_playwright
APP='http://localhost:3000'; SITE='http://localhost:4100'
errors=[]; fails=[]; passed=[0]
def chk(name, cond, extra=''):
    if cond: passed[0]+=1
    else: fails.append(name); print('FAIL', name, '|', str(extra)[:240], flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1440,'height':900}); ctx.grant_permissions(['clipboard-read','clipboard-write'], origin=APP)
    app_reqs=[]; ctx.on('request', lambda r: app_reqs.append(r.url) if r.url.startswith(APP) and 'localhost:4' not in (r.headers.get('referer') or '') else None)
    sitereqs=[]; ctx.on('request', lambda r: sitereqs.append((r.url, r.headers.get('referer',''))) if r.url.startswith(APP) and (r.headers.get('referer','').startswith(SITE)) else None)
    pg=ctx.new_page(); pg.on('pageerror', lambda e: errors.append('app pageerror: '+str(e))); pg.on('console', lambda m: errors.append('app console: '+m.text) if m.type=='error' and 'favicon' not in m.text else None)
    pg.on('dialog', lambda d: d.accept())
    def go(path): pg.goto(APP+path); pg.wait_for_selector('#view', timeout=20000); pg.wait_for_function("document.querySelector('#view').innerText.trim().length>20", timeout=20000); pg.wait_for_timeout(300)
    def T(sel='#view'): return pg.inner_text(sel)
    def reset(): pg.goto(APP+'/'); pg.evaluate('localStorage.clear()')
    def run_check(url, wait=22):
        pg.fill('#f-site', url); n0=len(ctx.pages)
        pg.click('[data-act="run-check"]'); pg.wait_for_selector('#check-status [data-status]', timeout=wait*1000); pg.wait_for_timeout(250)
        return pg.get_attribute('#check-status [data-status]','data-status')
    reset(); go('/p/p1/install')

    # ---------- page, snippet ----------
    nav=T('#side nav'); chk('sidebar has Install script', 'Install script' in nav)
    chk('page renders with the three sections', all(x in T() for x in ['Add the snippet to your site','Check that it is installed','What the script cannot do']))
    snip=T('#snippet').strip(); expected='<script async src="%s/usable.js" data-project="p1"></script>'%APP
    chk('snippet is one line, with this app\'s address and the project key', snip==expected, snip)
    chk('honest about what this version does', 'records no clicks' in T() and 'no network requests' in T())
    chk('Copy snippet puts the snippet on the clipboard', (pg.click('[data-act="copy-snippet"]'), pg.wait_for_timeout(400), pg.evaluate('navigator.clipboard.readText()')==expected and 'Snippet copied' in T('#toast'))[2])
    pg.locator('details:has-text("Using Next.js")').locator('summary').click(); chk('Next.js alternative shows the same key and address', 'data-project="p1"' in T('details:has-text("Using Next.js") pre') and APP+'/usable.js' in T('details:has-text("Using Next.js") pre'))
    chk('localhost is flagged as unreachable for real sites', 'other computers cannot reach' in T())
    go('/p/p2/install'); chk('one snippet per project: p2 has its own key', 'data-project="p2"' in T('#snippet'))
    go('/p/nope/install'); chk('unknown project is handled', 'Project not found' in T())
    go('/p/p1/install')

    # ---------- validation: nothing opens for bad input ----------
    opened=[]; ctx.on('page', lambda pp: opened.append(pp))
    pg.fill('#f-site',''); pg.click('[data-act="run-check"]'); pg.wait_for_timeout(300); chk('empty address shows an error and opens nothing', 'Enter the address' in T('#view') and not opened)
    for bad in ['javascript:alert(1)','file:///etc/passwd','ftp://x.test']:
        pg.fill('#f-site',bad); pg.click('[data-act="run-check"]'); pg.wait_for_timeout(200)
    chk('unsafe schemes are refused and nothing opens', 'Only http:// and https://' in T('#view') and not opened, len(opened))
    chk('error is announced (role=alert) and field marked invalid', pg.get_attribute('#f-site','aria-invalid')=='true' and pg.locator('[role=alert]').count()>=1)

    # ---------- the check against real pages on another origin ----------
    n_before=len(sitereqs)
    s=run_check(SITE+'/good.html'); chk('installed page is detected', s=='installed', s)
    chk('result explains version and origin', 'version 0.1.1' in T('#check-status') and 'localhost:4100' in T('#check-status'), T('#check-status'))
    chk('check window closed itself', all(pp.is_closed() for pp in opened), [pp.url for pp in opened if not pp.is_closed()])
    reqs=[u for u,r in sitereqs[n_before:]]; chk('the customer page asked Usable for exactly one file: usable.js', reqs==[APP+'/usable.js'], reqs)
    chk('history lists the check with its version', pg.locator('#view tbody tr').count()==1 and 'Installed' in T('#view tbody') and '0.1.1' in T('#view tbody') and 'localhost:4100' in T('#view tbody'))
    s=run_check(SITE+'/other.html'); chk('script for a different project is reported as such', s=='wrong-project' and 'zzz-other' in T('#check-status'), T('#check-status'))
    s=run_check(SITE+'/spa.html'); chk('a page that rewrites its own address on load (hash dropped) is still detected', s=='installed', s)
    s=run_check(SITE+'/hash.html#existing-hash'); chk('an existing hash on the address does not break the check', s=='installed', s)
    chk('history keeps newest first', pg.locator('#view tbody tr').count()==4 and 'Installed' in pg.locator('#view tbody tr').first.inner_text())

    t0=time.time(); s=run_check(SITE+'/none.html', 25); dt=time.time()-t0
    chk('page without the script: not detected after about 15 seconds', s=='not-detected' and 13<dt<19, (s,dt))
    chk('failure lists the likely causes', 'If it keeps failing' in T() and 'Content-Security-Policy' in T() and 'Cross-Origin-Opener-Policy' in T())
    s=run_check(SITE+'/csp.html', 25); chk('a Content-Security-Policy that blocks the script is not detected', s=='not-detected', s)
    t0=time.time(); s=run_check(SITE+'/coop.html', 25); dt=time.time()-t0
    chk('Cross-Origin-Opener-Policy page ends quickly with an honest "window closed" result', s=='cancelled' and dt<8, (s,dt))
    chk('the message names the opener header and says to close a leftover window', 'Cross-Origin-Opener-Policy' in T('#check-status') and 'still open, close it' in T('#check-status'), T('#check-status'))
    chk('the causes list appears for a closed window too', 'If it keeps failing' in T())
    for pp in list(ctx.pages):
        if pp is not pg and 'localhost:4' in pp.url:
            try: pp.close()
            except Exception: pass
    s=run_check(SITE+'/redir', 25); chk('a redirect to a page without the script is not detected', s=='not-detected', s)

    # ---------- window control ----------
    pg.fill('#f-site', SITE+'/none.html')
    with ctx.expect_page() as pi: pg.click('[data-act="run-check"]')
    win=pi.value; chk('button is disabled and labelled while checking', pg.is_disabled('[data-act="run-check"]') and 'Checking' in pg.inner_text('[data-act="run-check"]') and 'Waiting for the page' in T('#check-status'))
    win.close(); pg.wait_for_selector('#check-status [data-status="cancelled"]', timeout=5000); chk('closing the window yourself is recorded as cancelled', True)
    chk('a closed window does not count as a verdict about the page', 'check window closed' in T('#check-status') and 'Installed' not in T('#check-status'))
    pg.fill('#f-site', SITE+'/none.html')
    with ctx.expect_page() as pi2: pg.click('[data-act="run-check"]')
    win2=pi2.value; pg.click('[data-act="cancel-check"]'); pg.wait_for_timeout(500)
    chk('Cancel closes the window and returns to idle without recording', win2.is_closed() and not pg.is_disabled('[data-act="run-check"]') and pg.locator('#check-status [data-status]').count()==0)
    ctx2=b.new_context(viewport={'width':1440,'height':900}); ctx2.add_init_script("window.open=function(){return null}"); p2=ctx2.new_page(); p2.goto(APP+'/p/p1/install'); p2.wait_for_selector('#view h1'); p2.fill('#f-site', SITE+'/good.html'); p2.click('[data-act="run-check"]'); p2.wait_for_selector('#check-status [data-status]')
    chk('a blocked pop-up is explained, not shown as a site failure', p2.get_attribute('#check-status [data-status]','data-status')=='popup-blocked' and 'Allow pop-ups' in p2.inner_text('#check-status'))
    ctx2.close()

    # ---------- security of the handshake ----------
    ev=ctx.new_page(); ev.goto('http://localhost:4200/evil.html'); ev.wait_for_timeout(2500)
    got=ev.evaluate('window.got'); chk('a hostile page that opens a customer page receives nothing', got==[], got)
    cp=ctx.new_page(); errs=[]; cp.on('pageerror', lambda e: errs.append(str(e))); cp.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    cp.goto(SITE+'/good.html#usable-check=abcdefgh1234&usable-origin='+'http%3A%2F%2Flocalhost%3A3000'); cp.wait_for_timeout(800)
    chk('opened directly (no opener): script loads, host page works, no errors', cp.evaluate('window.usable&&window.usable.loaded')==True and cp.evaluate('document.getElementById("ok").textContent')=='hello' and not errs, errs)
    chk('without an opener the page hash is left alone', cp.evaluate('location.hash').startswith('#usable-check='))
    chk('script exposes only version and project', cp.evaluate('Object.keys(window.usable).sort().join(",")')=='loaded,project,version', cp.evaluate('Object.keys(window.usable)'))
    cp.close(); ev.close()

    # ---------- persistence and plan integration ----------
    pg.reload(); pg.wait_for_selector('#view h1'); pg.wait_for_timeout(400); chk('history survives a reload', pg.locator('#view tbody tr').count()>=5)
    go('/p/p1/s/s1/plan'); chk('plan shows "not checked yet" for an unchecked site with a link', 'not checked yet' in T('.scriptline') and pg.locator('.scriptline a').count()==1, T('.scriptline') if pg.locator('.scriptline').count() else 'none')
    chk('Figma-prototype and interview studies show no script line', (go('/p/p1/s/s2/plan'), pg.locator('.scriptline').count()==0)[1] and (go('/p/p1/s/s4/plan'), pg.locator('.scriptline').count()==0)[1])
    go('/p/p1/s/s1/plan'); pg.fill('#f-target', SITE+'/good.html'); pg.click('form[data-form="setup"] button[type=submit]'); pg.wait_for_timeout(600); go('/p/p1/s/s1/plan')
    chk('after a successful check the plan shows Installed and the version', 'Installed' in T('.scriptline') and 'v0.1.1' in T('.scriptline'), T('.scriptline'))
    pg.click('.scriptline a'); pg.wait_for_selector('#f-site'); pg.wait_for_timeout(300); chk('the plan link opens the install page with that address prefilled', '/p/p1/install' in pg.url and pg.input_value('#f-site')==SITE+'/good.html', (pg.url, pg.input_value('#f-site')))
    go('/p/p1/s/s1/plan'); pg.fill('#f-target', SITE+'/none.html'); pg.click('form[data-form="setup"] button[type=submit]'); pg.wait_for_timeout(600); go('/p/p1/s/s1/plan')
    chk('the verdict shown is for exactly that page (none.html failed)', 'Not detected' in T('.scriptline'), T('.scriptline'))
    go('/p/p1/s/s1/plan'); pg.fill('#f-target', SITE+'/never-checked.html'); pg.click('form[data-form="setup"] button[type=submit]'); pg.wait_for_timeout(600); go('/p/p1/s/s1/plan')
    chk('another page on a checked site does not inherit its result', 'not checked yet' in T('.scriptline'), T('.scriptline'))
    go('/p/p2/install'); chk('checks belong to their project (p2 history is empty)', 'No checks yet' in T())

    # ---------- script address override ----------
    go('/p/p1/install'); pg.locator('details:has-text("Script address")').locator('summary').click()
    pg.fill('#f-scriptUrl','https://x.test/foo.js'); pg.click('[data-act="save-script-url"]'); pg.wait_for_timeout(200); chk('script address must end with /usable.js', 'must end with /usable.js' in T() and 'foo.js' not in T('#snippet'))
    pg.fill('#f-scriptUrl','javascript:alert(1)'); pg.click('[data-act="save-script-url"]'); pg.wait_for_timeout(200); chk('unsafe script address refused', pg.locator('[role=alert]').count()>=1 and 'javascript' not in T('#snippet'))
    pg.fill('#f-scriptUrl','https://cdn.example.com/usable.js?v=2#x'); pg.click('[data-act="save-script-url"]'); pg.wait_for_timeout(300)
    chk('a valid override changes the snippet (query and hash dropped)', T('#snippet').strip()=='<script async src="https://cdn.example.com/usable.js" data-project="p1"></script>', T('#snippet'))
    chk('check is disabled with a clear reason when the script is served elsewhere', pg.is_disabled('[data-act="run-check"]') and 'unavailable for this script address' in T())
    pg.reload(); pg.wait_for_selector('#view h1'); pg.wait_for_timeout(500); chk('override persists after reload', 'cdn.example.com' in T('#snippet'))
    pg.locator('details:has-text("Script address")').locator('summary').click(); pg.fill('#f-scriptUrl',''); pg.click('[data-act="save-script-url"]'); pg.wait_for_timeout(300)
    chk('clearing the override returns to this app\'s address and re-enables the check', T('#snippet').strip()==expected and not pg.is_disabled('[data-act="run-check"]'))
    pg.click('[data-act="clear-checks"]'); pg.wait_for_timeout(300); chk('Clear history empties the list', 'No checks yet' in T())

    # ---------- layout ----------
    pg.set_viewport_size({'width':390,'height':800}); go('/p/p1/install'); chk('mobile: no horizontal overflow', pg.evaluate('document.documentElement.scrollWidth')<=392, pg.evaluate('document.documentElement.scrollWidth'))
    pg.set_viewport_size({'width':1440,'height':900}); go('/p/p1/install'); pg.fill('#f-site', SITE+'/good.html'); pg.screenshot(path='/home/claude/w/i_page.png', full_page=True)
    chk('no console errors on the app side', not errors, errors[:3])
    b.close()
print('\npassed',passed[0],'| failed',len(fails),'| errors:', errors[:4] or 'none', flush=True)
