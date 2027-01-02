import '@fontsource-variable/schibsted-grotesk/wght.css';
import { Building2, CalendarDays, FileCheck2, House, LogOut, Users, WifiOff } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';

import { api, ApiError, SIGNED_OUT, type Me } from './api';
import { greeting, when } from './format';
import { Home } from './Home';
import { OFFLINE } from './offline';
import { disablePush, refreshPush } from './push';
import { Bookings } from './Bookings';
import { Leads } from './Leads';
import { Skyline } from './Skyline';
import './styles.css';
import { Avatar, Empty, Loading, Problem, useAction } from './ui';
import { Units } from './Units';
import { Visits } from './Visits';

const TABS = { home: 'Home', units: 'Units', bookings: 'Bookings', leads: 'Leads', visits: 'Visits' } as const;
type Tab = keyof typeof TABS;
const ICONS = { home: House, units: Building2, bookings: FileCheck2, leads: Users, visits: CalendarDays };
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

  if (state === 'starting') return <main><Loading text="Loading…" /></main>;
  if (state === 'offline') {
    return <main><Empty icon={<WifiOff />}>Can't reach the server.</Empty><p className="center"><button onClick={begin}>Try again</button></p></main>;
  }
  if (!me) return <Login onLogin={setMe} />;

  const first = me.name.split(' ')[0];
  return (
    <div className="app">
      <nav aria-label="Main">
        <p className="brand"><Building2 />Sales</p>
        {(Object.keys(TABS) as Tab[]).map((t) => {
          const Icon = ICONS[t];
          return (
            <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>
              {t === tab && <motion.i layoutId="tab" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
              <Icon /><span>{TABS[t]}</span>
            </button>
          );
        })}
      </nav>
      <div className="page">
        <header className="top">
          <h1>{tab === 'home' ? `${greeting()}${first ? `, ${first}` : ''}` : TABS[tab]}</h1>
          <span className="who">
            <Avatar name={me.name} />
            <span><strong>{me.name}</strong><small>{me.role === 'MANAGER' ? 'Sales manager' : 'Sales agent'}</small></span>
            <button className="icon" aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut /></button>
          </span>
        </header>
        {savedAt !== null && (
          <p className="offline" role="status"><WifiOff />No connection. Showing what was saved {when(new Date(savedAt).toISOString())}.</p>
        )}
        <motion.main key={visit} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
          {tab === 'home' && <Home me={me} go={go} />}
          {tab === 'units' && <Units me={me} openId={id} />}
          {tab === 'bookings' && <Bookings me={me} openId={id} />}
          {tab === 'leads' && <Leads me={me} openId={id} />}
          {tab === 'visits' && <Visits me={me} openId={id} />}
        </motion.main>
      </div>
    </div>
  );
};

// Invented buildings for the sign-in picture; no real units are shown there.
const STREET = ([['a', 7, 4], ['b', 11, 3], ['c', 5, 6], ['d', 9, 4], ['e', 3, 5]] as const).flatMap(([id, floors, wide]) =>
  Array.from({ length: floors * wide }, (_, i) => ({
    id: `${id}${i}`, name: String(i), floor: Math.floor(i / wide), price: null, unitType: null, bedrooms: null, areaSqft: null,
    facing: null, reservation: null, project: null, tower: { id, name: id },
    status: (i * 7 + floors) % 5 < 2 ? 'AVAILABLE' as const : 'SOLD' as const,
  })));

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
    <div className="login">
      <div className="poster"><p className="brand"><Building2 />Real Estate Sales</p><Skyline units={STREET} /></div>
      <form onSubmit={submit}>
      <h1>Welcome back</h1>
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
    </div>
  );
};

// Only on https or localhost; elsewhere the app works without it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

createRoot(document.getElementById('root')!).render(<StrictMode><MotionConfig reducedMotion="user"><App /></MotionConfig></StrictMode>);
