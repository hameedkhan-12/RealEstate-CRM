import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

const REFRESH_MS = 20_000;

// Loads data, refreshes it while the app is on screen, and keeps showing the
// last good copy if a refresh fails.
export const useLive = <T,>(load: () => Promise<T>) => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const fresh = await load();
      if (turn !== latest.current) return; // a newer refresh is under way
      setData(fresh);
      setError(null);
    } catch (e) {
      if (turn === latest.current) setError((e as Error).message);
    }
  }, [load]);

  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    void refresh();
    const timer = setInterval(whenVisible, REFRESH_MS);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      latest.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [refresh]);

  return { data, error, refresh };
};

// Runs one action at a time and keeps its error message for display.
export const useAction = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
};

export const Problem = ({ text }: { text: string | null }) =>
  text ? <p className="problem" role="alert">{text}</p> : null;

export const Badge = ({ kind, children }: { kind: string; children: ReactNode }) => (
  <span className={`badge ${kind.toLowerCase()}`}>{children}</span>
);

export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button className="plain" onClick={() => ref.current?.close()}>Close</button>
      </header>
      {children}
    </dialog>
  );
};

export const ContactButtons = ({ phone }: { phone: string | null | undefined }) =>
  phone ? (
    <p className="row">
      <a className="button" href={`tel:${phone}`}>Call</a>
      <a className="button secondary" target="_blank" rel="noreferrer" href={`https://wa.me/${phone.replace(/\D/g, '')}`}>WhatsApp</a>
    </p>
  ) : null;
