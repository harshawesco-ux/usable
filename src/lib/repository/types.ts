import type { Collection, Settings, Snapshot } from '../types';

export type Change =
  | { op: 'upsert'; collection: Collection; entity: { id: string } }
  | { op: 'remove'; collection: Collection; id: string }
  | { op: 'settings'; settings: Settings };

export const up = (collection: Collection, entity: { id: string }): Change => ({ op: 'upsert', collection, entity });
export const rm = (collection: Collection, id: string): Change => ({ op: 'remove', collection, id });

/**
 * The only thing the UI knows about storage. Implement this to connect a backend.
 * `load` is called once at start-up. `apply` is called after every edit with just what changed;
 * the local adapter also receives the whole snapshot so it can persist it in one write.
 */
export interface Repository {
  readonly kind: 'local' | 'http';
  load(): Promise<Snapshot>;
  apply(changes: Change[], snapshot: Snapshot): Promise<void>;
  /** Local demo only: discard saved edits and return to the demo data. */
  reset?(): Promise<Snapshot>;
}
