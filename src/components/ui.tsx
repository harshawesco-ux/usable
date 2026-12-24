'use client';
import Link from '@/components/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { useRoute } from '@/lib/useRoute';
import { VERDICT } from '@/lib/model';
import type { VerifyResult } from '@/lib/types';

/* ---------- actions: one visible action, the rest in a menu ---------- */
export interface ActionItem {
  label: string; href?: string; onClick?: () => void; external?: boolean; title?: string; danger?: boolean; disabled?: boolean;
  /** Extra data-act / data-id attributes (kept for automated tests). */
  act?: string; actId?: string;
}
function ItemEl({ item, kind, onDone }: { item: ActionItem; kind: 'primary' | 'small' | 'menu'; onDone?: () => void }) {
  const cls = kind === 'menu' ? 'mi' + (item.danger ? ' danger' : '') : kind === 'primary' ? (item.href ? 'btnlink' : 'primary') : item.href ? 'sbtn' : 'link';
  const role = kind === 'menu' ? 'menuitem' : undefined;
  const data = { 'data-act': item.act, 'data-id': item.actId };
  const click = () => { if (onDone) onDone(); if (item.onClick) item.onClick(); };
  if (item.href && item.external) return <a className={cls} role={role} href={item.href} target="_blank" rel="noopener noreferrer" title={item.title} onClick={onDone} {...data}>{item.label}</a>;
  if (item.href) return <Link className={cls} role={role} href={item.href} title={item.title} onClick={onDone} {...data}>{item.label}</Link>;
  return <button type="button" className={cls} role={role} title={item.title} disabled={item.disabled} aria-disabled={item.disabled ? true : undefined} onClick={click} {...data}>{item.label}</button>;
}

function MoreMenu({ items, page }: { items: ActionItem[]; page: boolean }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const close = useCallback(() => setOpen(false), []);

  useLayoutEffect(() => {
    const b = btn.current, m = menu.current; if (!open || !b || !m) return;
    const r = b.getBoundingClientRect();
    m.style.minWidth = Math.max(190, r.width) + 'px'; m.style.left = '0px'; m.style.top = '0px';
    const mw = m.offsetWidth, mh = m.offsetHeight;
    const left = Math.min(Math.max(8, r.right - mw), window.innerWidth - mw - 8);
    let top = r.bottom + 4; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
    m.style.left = left + 'px'; m.style.top = top + 'px';
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { const t = e.target as Node; if (btn.current && btn.current.contains(t)) return; if (menu.current && menu.current.contains(t)) return; close(); };
    const onScroll = (e: Event) => { if (Date.now() - openedAt.current < 300) return; if (menu.current && e.target instanceof Node && menu.current.contains(e.target)) return; close(); };
    document.addEventListener('click', onDoc, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => { document.removeEventListener('click', onDoc, true); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', close); };
  }, [open, close]);

  const focusItem = (i: number) => { const its = menu.current ? Array.from(menu.current.querySelectorAll<HTMLElement>('[role="menuitem"]')) : []; if (its.length) its[(i + its.length) % its.length].focus(); };
  const idx = () => { const its = menu.current ? Array.from(menu.current.querySelectorAll<HTMLElement>('[role="menuitem"]')) : []; return its.indexOf(document.activeElement as HTMLElement); };
  const toggle = (detail: number) => { if (open) { setOpen(false); return; } openedAt.current = Date.now(); setOpen(true); if (detail === 0) setTimeout(() => focusItem(0), 0); };
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(idx() + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(idx() - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusItem(0); }
    else if (e.key === 'End') { e.preventDefault(); focusItem(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); if (btn.current) btn.current.focus(); }
    else if (e.key === 'Tab') close();
  };
  return (
    <div className="more">
      <button ref={btn} type="button" className="sbtn more-btn" data-menu="1" aria-haspopup="menu" aria-expanded={open} aria-label="More actions"
        onClick={(e) => toggle(e.detail)} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) toggle(0); else focusItem(0); } else if (e.key === 'Escape') close(); }}>
        {page ? <>More <span aria-hidden="true">▾</span></> : <span aria-hidden="true">⋯</span>}
      </button>
      <div ref={menu} className="menu" role="menu" hidden={!open} onKeyDown={onMenuKey}>
        {items.map((it, i) => <ItemEl key={i} item={it} kind="menu" onDone={close} />)}
      </div>
    </div>
  );
}

/**
 * The one pattern for groups of actions: the first item is shown, everything else goes into a menu.
 * variant "page": filled primary + "More ▾". variant "row": small bordered button + "⋯".
 * menuOnly: nothing is shown directly (use for destructive actions).
 */
export function Actions({ items, variant = 'row', menuOnly = false, className }: { items: (ActionItem | null | false | undefined)[]; variant?: 'page' | 'row'; menuOnly?: boolean; className?: string }) {
  const list = items.filter(Boolean) as ActionItem[];
  if (!list.length) return null;
  const page = variant === 'page';
  const first = menuOnly ? null : list[0], rest = menuOnly ? list : list.slice(1);
  const wrap = className || (page ? 'actions agroup page' : 'agroup');
  return (
    <div className={wrap} style={page ? { margin: 0 } : undefined}>
      <div className={'acts' + (page ? ' page-acts' : '')}>
        {first ? <ItemEl item={first} kind={page ? 'primary' : 'small'} /> : null}
        {rest.length ? <MoreMenu items={rest} page={page && !menuOnly} /> : null}
      </div>
    </div>
  );
}

/** A small bordered link-button (for stand-alone calls to action). */
export function LinkButton({ href, children, primary, external, title, className }: { href: string; children: ReactNode; primary?: boolean; external?: boolean; title?: string; className?: string }) {
  const cls = primary ? 'btnlink' : 'sbtn';
  if (external) return <a className={cls + (className ? ' ' + className : '')} href={href} target="_blank" rel="noopener noreferrer" title={title}>{children}</a>;
  return <Link className={cls + (className ? ' ' + className : '')} href={href} title={title}>{children}</Link>;
}
export function Btn({ children, onClick, kind = 'primary', disabled, type = 'button', id, act, actId }: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'secondary' | 'link'; disabled?: boolean; type?: 'button' | 'submit'; id?: string; act?: string; actId?: string }) {
  return <button type={type} id={id} className={kind} disabled={disabled} aria-disabled={disabled ? true : undefined} onClick={onClick} data-act={act} data-id={actId}>{children}</button>;
}

/* ---------- layout pieces ---------- */
export function PageHead({ eyebrow, title, desc, actions }: { eyebrow: string; title: ReactNode; desc?: ReactNode; actions?: ReactNode }) {
  const { study } = useRoute();
  return (
    <div className="head">
      <div>
        <p className="eyebrow">{study ? eyebrow.replace(/^PROJECT/, 'STUDY') : eyebrow}</p>
        <h1>{title}</h1>
        {desc ? <p className="muted">{desc}</p> : null}
      </div>
      {actions}
    </div>
  );
}
export const Notice = ({ warn, children }: { warn?: boolean; children: ReactNode }) => <div className={'notice' + (warn ? ' warning' : '')}>{children}</div>;
export const Synth = ({ text }: { text?: string }) => <Notice warn><b>Synthetic demo evidence.</b> {text || 'These sessions, metrics and visuals are illustrative and are not real participant data.'}</Notice>;
export const Metric = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => <div className="metric"><small>{label}</small><strong>{value}</strong><span className="kpi-sub">{sub || ''}</span></div>;
export const Chip = ({ children, cls }: { children: ReactNode; cls?: string }) => <span className={'chip' + (cls ? ' ' + cls : '')}>{children}</span>;
export const Severity = ({ level }: { level: string }) => <span className={'severity ' + level}>{level}</span>;
export const Badge = ({ children }: { children: ReactNode }) => <span className="badge">{children}</span>;
export const Cnt = ({ n }: { n: number }) => <span className="cnt">{n}</span>;
export function EmptyBox({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3><p>{children}</p>{actions ? <div className="linkrow nocollapse">{actions}</div> : null}</div>;
}
export function Tabs({ items, active }: { items: [string, string, string][]; active: string }) {
  return <div className="tabs">{items.map((t) => <Link key={t[0]} href={t[2]} className={t[0] === active ? 'active' : ''} aria-current={t[0] === active ? 'page' : undefined}>{t[1]}</Link>)}</div>;
}
export const Panel = ({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) => <section className={'panel' + (className ? ' ' + className : '')} style={style}>{children}</section>;
export const Page = ({ children }: { children: ReactNode }) => <div className="page">{children}</div>;
export function DataTable({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return <div className="tblwrap"><table className={'tbl' + (className ? ' ' + className : '')}><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
export const VerdictChip = ({ v }: { v: VerifyResult }) => { const d = VERDICT[v.verdict]; return <><span className={'chip st-' + d[1]}>{d[0]}</span>{v.strength ? <> <span className={'chip ' + (v.strength === 'Clear' ? 'ok' : 'warn')}>{v.strength}</span></> : null}</>; };

/* ---------- form controls (ids follow f-<name>, as the rest of the app and its tests expect) ---------- */
type FieldProps = { label: string; name: string; textarea?: boolean } & InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>;
export function Field({ label, name, textarea, ...rest }: FieldProps) {
  const id = 'f-' + name;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {textarea ? <textarea id={id} name={name} {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input id={id} name={name} {...(rest as InputHTMLAttributes<HTMLInputElement>)} />}
    </div>
  );
}
export type Option = [string, string];
export type OptionGroup = { group: string; options: Option[] };
type SelProps = { id: string; name?: string; options: (Option | OptionGroup)[]; value?: string; defaultValue?: string; onChange?: (v: string) => void; className?: string; 'aria-label'?: string; style?: React.CSSProperties };
export function Select({ id, name, options, value, defaultValue, onChange, className = 'filter', ...rest }: SelProps) {
  const ctl = value !== undefined ? { value } : { defaultValue };
  const opt = (o: Option) => <option key={o[0]} value={o[0]}>{o[1]}</option>;
  return (
    <select id={id} name={name || id} className={className} {...ctl} onChange={onChange ? (e) => onChange(e.target.value) : undefined} {...rest}>
      {options.map((o, i) => (Array.isArray(o) ? opt(o) : <optgroup key={i} label={o.group}>{o.options.map(opt)}</optgroup>))}
    </select>
  );
}
/** A select that writes its choice into the URL (filters, scope, round). */
export function QSelect({ id, name, options, value, label, style }: { id: string; name: string; options: (Option | OptionGroup)[]; value: string; label?: string; style?: React.CSSProperties }) {
  const { setQ } = useRoute();
  return <Select id={id} name={name} options={options} value={value} aria-label={label} style={style} onChange={(v) => setQ(name === 'study' ? { study: v, page: '' } : { [name]: v })} />;
}
export function SelectField({ label, name, ...rest }: { label: string; name: string } & Omit<SelProps, 'id' | 'name'>) {
  return <div className="field"><label htmlFor={'f-' + name}>{label}</label><Select id={'f-' + name} name={name} {...rest} /></div>;
}
