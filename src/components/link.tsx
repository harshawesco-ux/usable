'use client';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';

/**
 * Every in-app link goes through this wrapper. Prefetching is off on purpose: all data lives on the client, the server only
 * returns a thin shell, and a prefetch that gets aborted can leave a later click waiting. Clicks fetch exactly what they need.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
