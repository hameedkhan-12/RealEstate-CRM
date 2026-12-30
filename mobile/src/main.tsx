import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';

import { api, ApiError, SIGNED_OUT, type Me } from './api';
import { when } from './format';
import { Home } from './Home';
import { OFFLINE } from './offline';
import { disablePush, refreshPush } from './push';
import { Bookings } from './Bookings';
import { Leads } from './Leads';
import './styles.css';
import { Problem, useAction } from './ui';
import { Units } from './Units';
import { Visits } from './Visits';

const TABS = { home: 'Home', units: 'Units', bookings: 'Bookings', leads: 'Leads', visits: 'Visits' } as const;
type Tab = keyof typeof TABS;
// Opens a tab, and in it one lead, visit or booking.
export type Go = (tab: Tab, id?: string) => void;

// A tapped notification opens the app at /#leads and the like.
const firstTab = (): Tab => {
  const wanted = location.hash.slice(1);
  history.replaceState(null, '', '/');
  return wanted in TABS ? (wanted as Tab) : 'home';
};

const App = () => {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<'starting' | 'ready' | 'offline'>('starting');
  const [{ tab, id, visit }, setPlace] = useState(() => ({ tab: firstTab(), id: undefined as string | undefined, visit: 0 }));
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // visit makes a repeated jump to the same place open it again.
  const go: Go = (nextTab, nextId) => {
    setPlace((p) => ({ tab: nextTab, id: nextId, visit: p.visit + 1 }));
    window.scrollTo(0, 0);
  };

  const begin = () => {
    setState('starting');
    api.me().then(
      (member) => { setMe(member); setState('ready'); },
      (e: ApiError) => setState(e.code === 'SIGNED_OUT' ? 'ready' : 'offline'),
    );
  };
  useEffect(() => {
    const signedOut = () => setMe(null);
    const offline = (e: Event) => setSavedAt((e as CustomEvent<number | null>).detail);
    const opened = (e: MessageEvent) => { if (e.data?.tab in TABS) go(e.data.tab); };
    window.addEventListener(SIGNED_OUT, signedOut);
    window.addEventListener(OFFLINE, offline);
    navigator.serviceWorker?.addEventListener('message', opened);
    begin();
    return () => {
      window.removeEventListener(SIGNED_OUT, signedOut);
      window.removeEventListener(OFFLINE, offline);
      navigator.serviceWorker?.removeEventListener('message', opened);
    };
  }, []);
  useEffect(() => {
    if (me) refreshPush().catch(() => {}); // tried again at the next start
  }, [me]);
  const signOut = async () => {
    try {
      await disablePush();
      await api.logout();
      setMe(null);
      go('home');
    } catch {
      alert("Couldn't sign out. Check your internet and try again.");
    }
  };

  if (state === 'starting') return <p className="empty">Loading…</p>;
  if (state === 'offline') {
    return <div className="empty"><p>Can't reach the server.</p><button onClick={begin}>Try again</button></div>;
  }
  if (!me) return <Login onLogin={setMe} />;

  return (
    <>
      <header className="top">
        <h1>{TABS[tab]}</h1>
        <button className="plain" onClick={signOut}>Sign out</button>
      </header>
      {savedAt !== null && (
        <p className="offline" role="status">No connection. Showing what was saved {when(new Date(savedAt).toISOString())}.</p>
      )}
      <main key={visit}>
        {tab === 'home' && <Home me={me} go={go} />}
        {tab === 'units' && <Units me={me} />}
        {tab === 'bookings' && <Bookings me={me} openId={id} />}
        {tab === 'leads' && <Leads me={me} openId={id} />}
        {tab === 'visits' && <Visits me={me} openId={id} />}
      </main>
      <nav>
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>{TABS[t]}</button>
        ))}
      </nav>
    </>
  );
};

const Login = ({ onLogin }: { onLogin: (me: Me) => void }) => {
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      try {
        onLogin(await api.login(email, password, needsCode ? code : undefined));
      } catch (e) {
        if ((e as ApiError).code !== 'TWO_FACTOR') throw e;
        setNeedsCode(true);
      }
    });
  };
  return (
    <form className="login" onSubmit={submit}>
      <h1>Real Estate Sales</h1>
      <p className="muted">Sign in with your CRM account.</p>
      <label>Email
        <input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>Password
        <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {needsCode && (
        <label>6-digit code from your authenticator app
          <input required autoFocus inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </label>
      )}
      <Problem text={error} />
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
};

// Only on https or localhost; elsewhere the app works without it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
