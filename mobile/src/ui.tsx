import { MessageCircle, Phone, X } from 'lucide-react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { exactPkr, initials, pkr } from './format';

const REFRESH_MS = 20_000;

// Loads data, refreshes it while the app is on screen, and keeps showing the
// last good copy if a refresh fails.
export const useLive = <T,>(load: () => Promise<T>, every = REFRESH_MS) => {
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
    const timer = setInterval(whenVisible, every);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      latest.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [refresh, every]);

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

export const Loading = ({ text }: { text: string }) => (
  <div className="loading" role="status"><span className="hidden">{text}</span><i /><i /><i /></div>
);

export const Empty = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="empty"><span className="emblem">{icon}</span><p>{children}</p></div>
);

export const Avatar = ({ name }: { name: string }) => <span className="avatar" aria-hidden>{initials(name)}</span>;

// A list whose cards arrive one after another; later ones don't keep you waiting.
export const Cards = ({ children }: { children: ReactNode }) => <ul className="cards">{children}</ul>;
export const Card = ({ index = 0, className = '', children }: { index?: number; className?: string; children: ReactNode }) => (
  <motion.li className={`card ${className}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
    transition={{ type: 'spring', stiffness: 320, damping: 30, delay: Math.min(index, 8) * 0.035 }}>
    {children}
  </motion.li>
);

// A number that counts up to its value.
export const Count = ({ value, show = String }: { value: number; show?: (n: number) => string }) => {
  const still = useReducedMotion() || document.visibilityState === 'hidden';
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(shown);
  useEffect(() => {
    if (still) { setShown(value); return; }
    const run = animate(from.current, value, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1], onUpdate: (n) => { from.current = n; setShown(Math.round(n)); } });
    return () => run.stop();
  }, [value, still]);
  return <><span className="hidden">{show(value)}</span><span aria-hidden>{show(shown)}</span></>;
};

export const Bar = ({ part, className = '' }: { part: number; className?: string }) => (
  <span className={`bar ${className}`} aria-hidden>
    <motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(Math.max(part, 0), 1) * 100}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
  </span>
);

type SwitchProps<T extends string> = { name: string; value: T; options: Record<T, ReactNode>; onChange: (v: T) => void };
export const Switch = <T extends string>({ name, value, options, onChange }: SwitchProps<T>) => (
  <div className="switch" role="group" aria-label={name}>
    {(Object.keys(options) as T[]).map((o) => (
      <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>
        {o === value && <motion.i layoutId={`switch-${name}`} transition={{ type: 'spring', stiffness: 480, damping: 36 }} />}
        <span>{options[o]}</span>
      </button>
    ))}
  </div>
);

const LEAVE_MS = 180;
// Slides up from the bottom on phones and in from the side on wide screens.
export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const leave = () => {
    setLeaving(true);
    setTimeout(() => ref.current?.close(), LEAVE_MS);
  };
  return (
    <dialog ref={ref} className={leaving ? 'leaving' : ''} aria-label={title}
      onCancel={(e) => { e.preventDefault(); leave(); }} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={leave}><X /></button>
      </header>
      {children}
    </dialog>
  );
};

const whatsApp = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

export const ContactButtons = ({ phone }: { phone: string | null | undefined }) =>
  phone ? (
    <p className="row">
      <a className="button" href={`tel:${phone}`}><Phone />Call</a>
      <a className="button secondary" target="_blank" rel="noreferrer" href={whatsApp(phone)}><MessageCircle />WhatsApp</a>
    </p>
  ) : null;

// The same, small enough for a card.
export const QuickContact = ({ name, phone }: { name: string; phone: string | null | undefined }) =>
  phone ? (
    <span className="quick">
      <a className="icon" aria-label={`Call ${name}`} href={`tel:${phone}`}><Phone /></a>
      <a className="icon" aria-label={`WhatsApp ${name}`} target="_blank" rel="noreferrer" href={whatsApp(phone)}><MessageCircle /></a>
    </span>
  ) : null;

type RupeesProps = { label: string; value: string; onChange: (v: string) => void; optional?: boolean };

export const Rupees = ({ label: text, value, onChange, optional = false }: RupeesProps) => (
  <label>{text}
    <input required={!optional} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    {/* Spelled out, because one zero too many is easy to miss. */}
    {value && <small>{exactPkr(Number(value))} · {pkr(Number(value))}</small>}
  </label>
);

// crypto.randomUUID is missing on phones that open the app without https.
export const newId = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
};
