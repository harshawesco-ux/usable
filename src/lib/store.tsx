'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { makeModel, type Model } from './model';
import { createRepository, type Change, type Repository } from './repository';
import type { Snapshot } from './types';

interface StoreValue {
  data: Snapshot | null; version: number; ready: boolean; error: string | null; kind: 'local' | 'http';
  /** Call after changing entities in place. Re-renders the UI and saves the listed changes through the repository. */
  commit(changes: Change[]): void;
  reset(): void;
}
const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children, repository, apiBaseUrl }: { children: ReactNode; repository?: Repository; apiBaseUrl?: string }) {
  const repo = useRef<Repository | null>(null);
  if (!repo.current) repo.current = repository || createRepository(apiBaseUrl);
  const [data, setData] = useState<Snapshot | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef<Snapshot | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    repo.current!.load().then((s) => { if (!live) return; dataRef.current = s; setData(s); setVersion((v) => v + 1); }, (e) => { if (live) setError(String(e && e.message ? e.message : e)); });
    return () => { live = false; };
  }, []);

  const commit = useCallback((changes: Change[]) => {
    const s = dataRef.current; if (!s) return;
    setVersion((v) => v + 1);
    repo.current!.apply(changes, s).then(() => setError(null), (e) => { const m = 'Could not save your change: ' + String(e && e.message ? e.message : e); setError(m); setToastMsg(m); });
  }, []);
  const reset = useCallback(() => {
    const r = repo.current!; if (!r.reset) return;
    r.reset().then((s) => { dataRef.current = s; setData(s); setVersion((v) => v + 1); });
  }, []);

  const value = useMemo<StoreValue>(() => ({ data, version, ready: !!data, error, kind: repo.current!.kind, commit, reset }), [data, version, error, commit, reset]);
  return <Ctx.Provider value={value}>{children}<SaveErrorBridge message={toastMsg} /></Ctx.Provider>;
}

// Shows a save failure through the same toast the rest of the app uses.
import { useToast } from '@/components/toast';
function SaveErrorBridge({ message }: { message: string | null }) {
  const toast = useToast();
  useEffect(() => { if (message) toast(message); }, [message, toast]);
  return null;
}

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside <StoreProvider>');
  return v;
}
/** The read model: selectors over the loaded data, rebuilt whenever something is committed. */
export function useModel(): Model | null {
  const { data, version } = useStore();
  return useMemo(() => (data ? makeModel(data) : null), [data, version]); // eslint-disable-line react-hooks/exhaustive-deps
}
