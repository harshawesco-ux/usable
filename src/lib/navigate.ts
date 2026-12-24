'use client';

/**
 * Moves to another address inside the app WITHOUT asking the server for anything.
 * All data already lives in the browser, so a click should never wait on the server. Next.js keeps usePathname()
 * and useSearchParams() in sync with window.history.pushState / replaceState, so every screen updates as usual.
 */
export function navigate(href: string, opts: { replace?: boolean; scroll?: boolean } = {}): void {
  if (typeof window === 'undefined') return;
  const cur = window.location.pathname + window.location.search;
  if (href === cur) return;
  const pathChanged = href.split('?')[0] !== window.location.pathname;
  if (opts.replace) window.history.replaceState(null, '', href); else window.history.pushState(null, '', href);
  if (pathChanged && opts.scroll !== false) window.scrollTo(0, 0);
}
