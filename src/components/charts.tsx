'use client';
import { sankeyLayout } from '@/lib/model';
import type { Session, SessionEvent } from '@/lib/types';
import { pct } from '@/lib/format';

/** A schematic page with the clicks drawn on it. Real heatmaps must normalise against the real page geometry. */
export function Heatmap({ events, page, type = 'all' }: { events: SessionEvent[]; page: string; type?: string }) {
  const pts = events.filter((e) => Number.isFinite(e.x) && Number.isFinite(e.y) && (type === 'all' || e.type === type));
  return (
    <>
      <div className="heatmap">
        <div className="mockheader">{page} · schematic page</div>
        <div className="mockcontent"><div className="mockitem">Header / navigation</div><div className="mockitem">Primary content</div><div className="mockitem">Actions</div></div>
        {pts.map((e, i) => { const d = e.type === 'rage' ? 170 : 115; return <div key={i} className="spot" style={{ left: e.x + '%', top: e.y + '%', width: d, height: d }} title={e.label} />; })}
      </div>
      <p className="muted" style={{ fontSize: 12 }}>{pts.length} synthetic interaction{pts.length === 1 ? '' : 's'}. Schematic overlay – production heatmaps must normalise coordinates against the real page geometry and viewport.</p>
    </>
  );
}

export function Sankey({ sessions }: { sessions: Session[] }) {
  if (!sessions.length) return null;
  const g = sankeyLayout(sessions);
  return (
    <svg viewBox={`0 0 ${g.W} ${g.H}`} role="img" aria-label={g.label}>
      <rect width={g.W} height={g.H} fill="#fff" />
      {g.paths.map((p, i) => <path key={i} d={p.d} fill="none" stroke={p.stroke} strokeWidth={p.w} opacity={0.5}><title>{p.title}</title></path>)}
      {g.nodes.map((n, i) => (
        <g key={i}>
          <rect x={n.x} y={n.y} width={16} height={n.h} rx={3} fill={n.fill} />
          <text x={n.lx} y={n.ly} textAnchor={n.anchor} fontSize={12} fill="#1d252d" stroke="#fff" strokeWidth={3} paintOrder="stroke">{n.label}</text>
        </g>
      ))}
    </svg>
  );
}

/** Share of sessions with a problem, with its 95% interval and the researcher's target. */
export function RateBar({ label, k, n, ci, target }: { label: string; k: number; n: number; ci: [number, number]; target?: number | null }) {
  const r = n ? k / n : 0;
  return (
    <div className="rbar">
      <label>{label}</label>
      <div className="rtrack" role="img" aria-label={`${label}: ${k} of ${n} sessions (${pct(k, n)}%), 95% interval ${Math.round(ci[0] * 100)} to ${Math.round(ci[1] * 100)}%`}>
        <div className="rfill" style={{ width: r * 100 + '%' }} />
        <i className="rci" style={{ left: ci[0] * 100 + '%', width: Math.max(1, (ci[1] - ci[0]) * 100) + '%' }} />
        {target != null ? <i className="rtarget" style={{ left: Math.min(1, target) * 100 + '%' }} /> : null}
      </div>
      <b>{pct(k, n)}% <small>{k}/{n}</small></b>
    </div>
  );
}
