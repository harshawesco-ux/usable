'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Btn, Chip, DataTable, EmptyBox, Notice, PageHead, Panel } from '@/components/ui';
import { useToast } from '@/components/toast';
import { fmtWhen, uid } from '@/lib/format';
import { CHECK_WAIT_MS, SCRIPT_VERSION, STATUS_CLASS, STATUS_LABEL, buildCheckUrl, buildNextSnippet, buildSnippet, checkWindowName, interpretReply, latestCheck, newToken, originOf, parseScriptUrl, parseSiteUrl, scriptSrc } from '@/lib/install';
import { hasTele } from '@/lib/model';
import type { InstallCheck, Project } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NotFound, useM } from './common';
import { Frame } from './frame';
import Link from '@/components/link';

type Phase = { name: 'idle' } | { name: 'checking'; url: string } | { name: 'done'; check: InstallCheck };

/** Pages worth offering for a check: the address of each live-app study, one per site. */
function studySites(m: ReturnType<typeof useM>, p: Project) {
  const out: { url: string; label: string }[] = [], seen: Record<string, 1> = {};
  m.studiesOf(p.id).filter((s) => hasTele(s) && s.environment !== 'Figma prototype' && s.target).forEach((s) => { const o = originOf(s.target); if (o && !seen[o]) { seen[o] = 1; out.push({ url: s.target, label: s.name }); } });
  return out;
}

const OUTCOME: Record<InstallCheck['status'], (c: InstallCheck, p: Project) => { title: string; body: string; warn: boolean }> = {
  installed: (c) => ({ title: 'Installed', body: `The Usable script (version ${c.version}) answered from ${c.origin}, and its project key matches this project.`, warn: false }),
  'wrong-project': (c) => ({ title: 'A Usable script is on the page, but for a different project', body: `The page answered with project key “${c.foundProject}”. Replace its snippet with the one above for this project.`, warn: true }),
  'not-detected': () => ({ title: 'The script did not answer', body: 'Usable waited ' + CHECK_WAIT_MS / 1000 + ' seconds. The usual causes are below.', warn: true }),
  'popup-blocked': () => ({ title: 'Your browser blocked the check window', body: 'Allow pop-ups for this address and try again. If you are viewing Usable inside another page or preview frame, open Usable in its own browser tab first.', warn: true }),
  cancelled: () => ({ title: 'The check window closed before the script answered', body: 'If you closed it yourself, run the check again. If you did not, the page probably sends a Cross-Origin-Opener-Policy header, which cuts its link to Usable (see below). If a check window is still open, close it.', warn: true }),
};

export function InstallPage() {
  const m = useM(), a = useActions(), toast = useToast(), { project: p, q, ph } = useRoute();
  const [origin, setOrigin] = useState(''), [site, setSite] = useState(q.site || ''), [siteErr, setSiteErr] = useState('');
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [override, setOverride] = useState(''), [overrideErr, setOverrideErr] = useState('');
  const run = useRef<{ stop: () => void } | null>(null);
  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => { setOverride(p && p.scriptUrl ? p.scriptUrl : ''); }, [p && p.id, p && p.scriptUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (run.current) run.current.stop(); }, []);

  const finish = useCallback((proj: Project, url: string, status: InstallCheck['status'], extra: Partial<InstallCheck> = {}) => {
    const check: InstallCheck = { id: uid(), at: new Date().toISOString(), url, origin: extra.origin || originOf(url), status, ...extra };
    a.recordInstallCheck(proj, check); setPhase({ name: 'done', check });
  }, [a]);

  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const src = origin ? scriptSrc(p, origin) : '', snippet = src ? buildSnippet(p.id, src) : '';
  const scriptOrigin = originOf(src), canVerify = !origin || scriptOrigin === origin;
  const sites = studySites(m, p), checking = phase.name === 'checking';

  const start = () => {
    if (!canVerify) return;
    const parsed = parseSiteUrl(site);
    if (!parsed.ok) { setSiteErr(parsed.error); return; }
    setSiteErr(''); if (run.current) run.current.stop();
    const token = newToken(), target = buildCheckUrl(parsed.url, token, origin), plain = parsed.url.href.split('#')[0];
    // Must be opened directly from the click, or the browser treats it as an unwanted pop-up. Not "noopener": the page needs window.opener to reply.
    const win = window.open(target, checkWindowName(token, origin), 'popup=yes,width=1100,height=800');
    if (!win) { finish(p, plain, 'popup-blocked', { origin: parsed.url.origin }); return; }
    setPhase({ name: 'checking', url: plain });
    let done = false;
    const end = (status: InstallCheck['status'], extra: Partial<InstallCheck> = {}) => {
      if (done) return; done = true; window.removeEventListener('message', onMsg); clearInterval(poll); clearTimeout(timer); run.current = null;
      try { win.close(); } catch { /* already closed */ }
      finish(p, plain, status, { origin: parsed.url.origin, ...extra });
    };
    const onMsg = (e: MessageEvent) => {
      if (e.source !== win) return;
      const r = interpretReply(e.data, token, p.id); if (!r) return;
      end(r.status, { version: r.version, foundProject: r.foundProject, origin: e.origin || parsed.url.origin });
    };
    window.addEventListener('message', onMsg);
    // A page that sends Cross-Origin-Opener-Policy cuts the link to this window, and the browser then reports it as "closed"
    // even though it is still open. That looks the same as the researcher closing it, so the message below covers both.
    const poll = setInterval(() => { if (win.closed) end('cancelled'); }, 250);
    const timer = setTimeout(() => end('not-detected'), CHECK_WAIT_MS);
    run.current = { stop: () => { if (done) return; done = true; window.removeEventListener('message', onMsg); clearInterval(poll); clearTimeout(timer); try { win.close(); } catch { /* ignore */ } } };
  };
  const cancel = () => { if (run.current) run.current.stop(); setPhase({ name: 'idle' }); };
  const copy = (text: string, what: string) => a.copyText(text).then(() => toast(what + ' copied'), () => toast('Copy failed. Select the text and copy it.'));
  const saveOverride = () => { const r = parseScriptUrl(override); if (!r.ok) { setOverrideErr(r.error); return; } setOverrideErr(''); a.saveScriptUrl(p, r.url ? r.url.href : ''); toast(r.url ? 'Script address saved' : 'Using this app’s address'); };

  const out = phase.name === 'done' ? OUTCOME[phase.check.status](phase.check, p) : null;
  return (
    <Frame>
      <PageHead eyebrow="PROJECT / INSTALL SCRIPT" title="Install script" desc={`Add one line to the website you want to study, then check that it is in place. One snippet covers every study in ${p.name}.`} />
      <Notice warn><b>What this version does.</b> The script only answers the install check below. It records no clicks, sessions or personal data and makes no network requests. Replay, heatmaps and paths in this prototype remain synthetic until capture is built.</Notice>

      <Panel>
        <h2>1. Add the snippet to your site</h2>
        <p className="muted">Paste this line into every page you want to study, just before <code>&lt;/head&gt;</code> or <code>&lt;/body&gt;</code>. It loads in the background and does not slow the page.</p>
        {src ? <pre className="code snippet" id="snippet" tabIndex={0}><code>{snippet}</code></pre> : <p className="muted">Preparing…</p>}
        <div className="actions agroup" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
          <Btn onClick={() => copy(snippet, 'Snippet')} act="copy-snippet">Copy snippet</Btn>
        </div>
        <p className="muted" style={{ fontSize: 12 }}>Project key <code>{p.id}</code> tells Usable which project the page belongs to. Script version {SCRIPT_VERSION}.</p>
        {origin && /^http:\/\/(localhost|127\.)/.test(origin) ? <Notice warn>This copy of Usable runs on <code>{origin}</code>, which other computers cannot reach. For a real site, serve Usable at a permanent address and set it under “Script address” below.</Notice> : null}
        <details className="panel" style={{ marginTop: 14 }}><summary><b>Using Next.js, a tag manager or a framework?</b></summary>
          <p className="muted">Next.js (App Router): add this to <code>app/layout.tsx</code>.</p>
          {src ? <pre className="code" tabIndex={0}><code>{buildNextSnippet(p.id, src)}</code></pre> : null}
          <p className="muted">Tag managers (for example Google Tag Manager): create a Custom HTML tag with the snippet and fire it on all pages. Single-page apps only need it once, in the page shell.</p>
        </details>
        <details className="panel" style={{ marginTop: 14 }}><summary><b>Script address</b> <span className="muted">(advanced)</span></summary>
          <div className="field"><label htmlFor="f-scriptUrl">Where usable.js is served from</label>
            <input id="f-scriptUrl" value={override} onChange={(e) => setOverride(e.target.value)} placeholder={origin ? origin + '/usable.js' : '/usable.js'} inputMode="url" /></div>
          {overrideErr ? <p role="alert" className="warnText">{overrideErr}</p> : null}
          <p className="muted" style={{ fontSize: 12 }}>Leave empty to use this app’s address. If this app runs on a temporary preview address, set your permanent address here before installing. The install check only works when the script is served from the same address as the app you are using, because the script replies to that address and no other.</p>
          <div className="actions agroup" style={{ justifyContent: 'flex-start' }}><Btn kind="secondary" onClick={saveOverride} act="save-script-url">Save address</Btn></div>
        </details>
      </Panel>

      <Panel style={{ marginTop: 18 }}>
        <h2>2. Check that it is installed</h2>
        <p className="muted">Usable opens the page in a small window. If the script is there, it answers and the window closes by itself. Nothing is stored on your site.</p>
        {!canVerify ? <Notice warn><b>The check is unavailable for this script address.</b> The script is served from <code>{scriptOrigin}</code>, but you are using Usable at <code>{origin}</code>. Open Usable at the script’s address to run the check, or clear the script address above.</Notice> : null}
        {sites.length ? <div className="linkrow nocollapse" style={{ marginBottom: 8 }}><span className="muted">Pages from your studies:</span>{sites.map((s) => <button key={s.url} type="button" className="sbtn" onClick={() => { setSite(s.url); setSiteErr(''); }} title={s.label}>{originOf(s.url).replace(/^https?:\/\//, '')}</button>)}</div> : null}
        <form onSubmit={(e) => { e.preventDefault(); start(); }}>
          <div className="field"><label htmlFor="f-site">Page address</label>
            <input id="f-site" name="site" value={site} onChange={(e) => { setSite(e.target.value); setSiteErr(''); }} placeholder="https://your-site.example.com/page-with-the-snippet" inputMode="url" autoComplete="off" aria-invalid={!!siteErr} aria-describedby={siteErr ? 'site-err' : undefined} /></div>
          {siteErr ? <p id="site-err" role="alert" className="warnText">{siteErr}</p> : null}
          <div className="actions agroup" style={{ justifyContent: 'flex-start' }}>
            <button className="primary" type="submit" disabled={checking || !canVerify} data-act="run-check">{checking ? 'Checking…' : 'Check installation'}</button>
            {checking ? <Btn kind="secondary" onClick={cancel} act="cancel-check">Cancel</Btn> : null}
          </div>
        </form>
        <div role="status" aria-live="polite" id="check-status">
          {checking ? <Notice>Waiting for the page at <b>{phase.url}</b> to answer (up to {CHECK_WAIT_MS / 1000} seconds)…</Notice> : null}
          {out && phase.name === 'done' ? (
            <div className={'notice' + (out.warn ? ' warning' : '')} data-status={phase.check.status}><b>{out.title}.</b> {out.body}</div>
          ) : null}
        </div>
        {phase.name === 'done' && (phase.check.status === 'not-detected' || phase.check.status === 'wrong-project' || phase.check.status === 'cancelled') ? (
          <div className="causes"><h3>If it keeps failing</h3>
            <ul className="rules">
              <li>The snippet is not on <b>this exact page</b>, or the site has not been republished since you added it.</li>
              <li>The page redirected to a sign-in or another address before the script ran. Use the address of a page that loads without signing in, or one participants reach directly.</li>
              <li>The site’s <b>Content-Security-Policy</b> blocks scripts from <code>{scriptOrigin || 'the script address'}</code>. Allow it under <code>script-src</code>.</li>
              <li>The site sends <b>Cross-Origin-Opener-Policy: same-origin</b>, which stops the page from replying to the window that opened it. Check with the browser’s developer tools (Network, response headers).</li>
              <li>An ad or privacy blocker in this browser blocked the script. Try a private window with extensions off.</li>
              <li>The script address is not reachable from the site (for example <code>localhost</code>).</li>
            </ul></div>
        ) : null}

        <h3 style={{ marginTop: 22 }}>Recent checks</h3>
        {(p.checks || []).length ? (
          <>
            <DataTable head={['When', 'Site', 'Result', 'Script version']}>
              {(p.checks || []).map((c) => <tr key={c.id}><td>{fmtWhen(c.at)}</td><td>{c.url.replace(/^https?:\/\//, '') || c.origin}</td><td><Chip cls={STATUS_CLASS[c.status]}>{STATUS_LABEL[c.status]}</Chip></td><td>{c.version || '—'}</td></tr>)}
            </DataTable>
            <div className="actions agroup" style={{ justifyContent: 'flex-start' }}><Btn kind="secondary" onClick={() => a.clearInstallChecks(p)} act="clear-checks">Clear history</Btn></div>
          </>
        ) : <EmptyBox title="No checks yet">Add the snippet to a page, then run a check. Results are listed here so you can see when each site was last confirmed.</EmptyBox>}
      </Panel>

      <Panel style={{ marginTop: 18 }}>
        <h2>What the script cannot do</h2>
        <ul className="rules">
          <li><b>Figma prototypes</b> cannot run it. They need a separate way to capture interactions.</li>
          <li><b>Single-page apps:</b> Usable will need route changes reported before paths can be built from them. The current script does not report them.</li>
          <li><b>Checking is not capturing.</b> A green result means the script loads. It does not mean sessions are being recorded.</li>
        </ul>
        <div className="linkrow"><Link className="sbtn" href={ph(p.id, '')}>Back to the project</Link></div>
      </Panel>
    </Frame>
  );
}

/** One line under a study's page address: what the last install check said about that site. */
export function ScriptStatusLine({ project, url }: { project: Project; url: string }) {
  const { ph } = useRoute();
  if (!originOf(url)) return null;
  const c = latestCheck(project, url);
  return (
    <p className="muted scriptline" style={{ marginTop: -8, fontSize: 12 }}>
      {c ? <><Chip cls={STATUS_CLASS[c.status]}>{STATUS_LABEL[c.status]}</Chip> {c.status === 'installed' ? `Usable script v${c.version}` : 'Usable script'} · checked {fmtWhen(c.at)}. </> : <>Usable script not checked yet. </>}
      <Link href={ph(project.id, 'install', { site: url })}>{c ? 'Check again' : 'Install and check'} →</Link>
    </p>
  );
}
