'use client';
import { useEffect, useMemo, useState } from 'react';
import { Btn, Chip, Notice, Panel } from '@/components/ui';
import { useToast } from '@/components/toast';
import { API_BASE_URL } from '@/lib/config';
import type { Study } from '@/lib/types';

/**
 * "Website and analytics" panel, shown in Plan → Setup for live-web studies.
 * Two modes: URL only (recordings only) or URL + snippet (heatmaps, paths, drop-offs, friction signals, task success).
 * State is kept in this browser (localStorage), so the data model and backend contract are unchanged.
 * With NEXT_PUBLIC_API_BASE_URL set, "Verify installation" calls GET {API}/v1/projects/{key}/status
 * and expects { installed: boolean, lastEventAt?: string, origin?: string } (see docs/SNIPPET.md).
 */
type Status = 'not-installed' | 'checking' | 'detected';
interface Saved { key: string; status: Status; origin?: string; lastEventAt?: string; mode: 'snippet' | 'url' }

const lsKey = (id: string) => 'usable.integration.' + id;
const newKey = () => 'prj_' + Math.random().toString(36).slice(2, 10);

function read(id: string): Saved {
  try { const raw = window.localStorage.getItem(lsKey(id)); if (raw) return JSON.parse(raw) as Saved; } catch { /* ignore */ }
  return { key: newKey(), status: 'not-installed', mode: 'snippet' };
}

export function IntegrationPanel({ study }: { study: Study }) {
  const toast = useToast();
  const [s, setS] = useState<Saved | null>(null);
  const [host, setHost] = useState('');

  useEffect(() => { setS(read(study.id)); setHost(window.location.origin); }, [study.id]);
  useEffect(() => { if (s) { try { window.localStorage.setItem(lsKey(study.id), JSON.stringify(s)); } catch { /* ignore */ } } }, [s, study.id]);

  const snippet = useMemo(() => (s ? [
    '<script async',
    '  src="' + (host || 'https://YOUR-USABLE-HOST') + '/usable.js"',
    '  data-project="' + s.key + '"',
    '  data-endpoint="' + (API_BASE_URL || 'https://YOUR-USABLE-API') + '"></script>',
  ].join('\n') : ''), [s, host]);

  const url = (study.target || '').trim();
  const studyLink = useMemo(() => (url ? url + (url.includes('?') ? '&' : '?') + 'usable_study=' + encodeURIComponent(study.id) : ''), [url, study.id]);

  if (!s) return null;
  const set = (p: Partial<Saved>) => setS({ ...s, ...p });
  const copy = async (text: string, done: string) => {
    try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('Copy failed. Select the text and copy it.'); }
  };

  const verify = async () => {
    set({ status: 'checking' });
    if (!API_BASE_URL) return; // demo mode: use "Simulate first event"
    try {
      const r = await fetch(API_BASE_URL + '/v1/projects/' + encodeURIComponent(s.key) + '/status', { credentials: 'omit' });
      const j = (await r.json()) as { installed?: boolean; lastEventAt?: string; origin?: string };
      set(j.installed ? { status: 'detected', lastEventAt: j.lastEventAt, origin: j.origin } : { status: 'not-installed' });
    } catch { set({ status: 'not-installed' }); }
  };
  const simulate = () => set({ status: 'detected', origin: url || host, lastEventAt: new Date().toISOString() });

  const chip = s.status === 'detected' ? <Chip cls="ok">Detected</Chip> : s.status === 'checking' ? <Chip cls="new">Checking…</Chip> : <Chip>Not detected</Chip>;

  return (
    <Panel style={{ marginTop: 18 }}>
      <div className="toolbar"><h2>Website and analytics</h2>{chip}</div>

      <div role="radiogroup" aria-label="Integration mode" style={{ display: 'grid', gap: 4, margin: '4px 0 12px' }}>
        <label className="choice" style={{ margin: '6px 0' }}><input type="radio" name="imode" checked={s.mode === 'url'} onChange={() => set({ mode: 'url' })} />
          <span><b>URL only</b> · recordings only. Use for sites you cannot edit.</span></label>
        <label className="choice" style={{ margin: '6px 0' }}><input type="radio" name="imode" checked={s.mode === 'snippet'} onChange={() => set({ mode: 'snippet' })} />
          <span><b>URL + snippet</b> · adds heatmaps, paths, drop-offs, friction signals and task success.</span></label>
      </div>

      {s.mode === 'url' ? (
        <Notice>Without the snippet, expected paths and heatmaps are not available, and findings rely on recordings. Switch to “URL + snippet” on your own product.</Notice>
      ) : (
        <>
          <ol style={{ paddingLeft: 20, lineHeight: 1.6 }}>
            <li><b>Add the study URL</b> above and save{url ? <> (now: <code>{url}</code>)</> : <> (not set yet)</>}. The snippet collects only on that site.</li>
            <li><b>Ask the site’s developer to paste this once</b> into the <code>&lt;head&gt;</code> of every page, or into the root layout in Next.js.
              <pre className="code" tabIndex={0} aria-label="Usable snippet" style={{ margin: '8px 0' }}><code>{snippet}</code></pre>
              <Btn kind="secondary" onClick={() => copy(snippet, 'Snippet copied')} act="copy-snippet" actId={study.id}>Copy snippet</Btn>
            </li>
            <li style={{ marginTop: 10 }}><b>Send participants this study link.</b> Arriving through it counts as consent, because they already agreed on the welcome screen.
              {studyLink ? <pre className="code" tabIndex={0} aria-label="Study link" style={{ margin: '8px 0' }}><code>{studyLink}</code></pre> : <p className="muted">Save a study URL first.</p>}
              {studyLink ? <Btn kind="secondary" onClick={() => copy(studyLink, 'Study link copied')} act="copy-study-link" actId={study.id}>Copy study link</Btn> : null}
            </li>
            <li style={{ marginTop: 10 }}><b>Verify.</b> Open the study link once; Usable waits for the first event.
              <div style={{ margin: '8px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Btn kind="secondary" onClick={verify} act="verify-snippet" actId={study.id}>Verify installation</Btn>
                {API_BASE_URL ? null : <Btn kind="secondary" onClick={simulate} act="simulate-snippet" actId={study.id}>Simulate first event (demo)</Btn>}
              </div>
              {s.status === 'detected' ? <p className="muted">First event received{s.origin ? ' from ' + s.origin : ''}{s.lastEventAt ? ' · ' + new Date(s.lastEventAt).toLocaleString() : ''}.</p> : null}
              {!API_BASE_URL ? <p className="muted" style={{ fontSize: 12 }}>Demo mode: no backend is connected, so nothing is received. Set NEXT_PUBLIC_API_BASE_URL to verify for real.</p> : null}
            </li>
          </ol>

          <details>
            <summary><b>What the snippet collects</b></summary>
            <ul>
              <li>Page views and route changes, time on page, scroll depth</li>
              <li>Click positions (as % of the page), rage clicks, clicks on non-interactive elements</li>
              <li>Form submits and JavaScript errors, never typed values or page text</li>
              <li>Task start and finish, when the product calls <code>usable(&apos;task&apos;, …)</code></li>
            </ul>
            <p className="muted">Collection starts only after consent: through a study link, or your own banner calling <code>usable(&apos;consent&apos;, true)</code>. Add <code>data-usable-mask</code> to any element that must never be described.</p>
          </details>

          <details>
            <summary><b>Advanced · AI observability</b></summary>
            <p>Needs a call from your product’s code. The snippet cannot infer AI behaviour from the page.</p>
            <pre className="code" tabIndex={0}><code>{"usable('ai', { feature: 'AI draft assistant', latencyMs: 3120, outcome: 'accepted' });"}</code></pre>
          </details>

          <Notice warn>Sites that block embedding, or that need a login, are opened in a new window; put test credentials in the task description. Page paths are only meaningful when the address changes between screens.</Notice>
        </>
      )}
    </Panel>
  );
}
