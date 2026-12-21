'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

export interface DialogOptions {
  title: string;
  content: ReactNode;
  /** Return false to keep the dialog open (for example when validation fails). */
  onSubmit?: (data: FormData, form: HTMLFormElement) => boolean | void;
  submitLabel?: string;
  hideSubmit?: boolean;
}
interface DialogApi { open(o: DialogOptions): void; close(): void }
const Ctx = createContext<DialogApi>({ open() {}, close() {} });
export const useDialog = () => useContext(Ctx);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<DialogOptions | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const open = useCallback((o: DialogOptions) => setOpts(o), []);
  const close = useCallback(() => { const d = ref.current; if (d && d.open) d.close(); setOpts(null); }, []);
  useEffect(() => { const d = ref.current; if (opts && d && !d.open) d.showModal(); }, [opts]);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!opts) return;
    const r = opts.onSubmit ? opts.onSubmit(new FormData(e.currentTarget), e.currentTarget) : undefined;
    if (r !== false) close();
  };
  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      <dialog id="dlg" ref={ref} onClose={() => setOpts(null)}>
        <form id="dform" onSubmit={submit}>
          <h2 id="dtitle">{opts ? opts.title : ''}</h2>
          <div id="dfields">{opts ? opts.content : null}</div>
          <div className="actions">
            <button type="button" className="secondary" id="dcancel" onClick={close}>Cancel</button>
            {opts && opts.hideSubmit ? null : <button className="primary" type="submit">{(opts && opts.submitLabel) || 'Save'}</button>}
          </div>
        </form>
      </dialog>
    </Ctx.Provider>
  );
}
