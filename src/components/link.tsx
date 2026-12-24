'use client';
import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '@/lib/navigate';

/**
 * Every in-app link goes through here. A plain click is handled in the browser (no server round trip, no page compile);
 * ctrl/cmd-click, middle-click, "open in new tab" and external addresses keep their normal browser behaviour.
 */
export default function Link({ href, onClick, target, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (target && target !== '_self')) return;
    if (!href.startsWith('/') || href.startsWith('//')) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} target={target} onClick={handle} {...rest} />;
}
