import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';

import { api, ApiError, SIGNED_OUT, type Me } from './api';
import { Bookings } from './Bookings';
import { Leads } from './Leads';
import './styles.css';
import { Problem, useAction } from './ui';
import { Units } from './Units';
import { Visits } from './Visits';

const TABS = { units: 'Units', bookings: 'Bookings', leads: 'Leads', visits: 'Visits' } as const;
type Tab = keyof typeof TABS;

const App = () => {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<'starting' | 'ready' | 'offline'>('starting');
  const [tab, setTab] = useState<Tab>('units');

  const begin = () => {
    setState('starting');
    api.me().then(
      (member) => { setMe(member); setState('ready'); },
      (e: ApiError) => setState(e.code === 'SIGNED_OUT' ? 'ready' : 'offline'),
    );
  };
  useEffect(() => {
    const signedOut = () => setMe(null);
    window.addEventListener(SIGNED_OUT, signedOut);
    begin();
    return () => window.removeEventListener(SIGNED_OUT, signedOut);
  }, []);

  if (state === 'starting') return <p className="empty">Loading…</p>;
  if (state === 'offline') {
    return <div className="empty"><p>Can't reach the server.</p><button onClick={begin}>Try again</button></div>;
  }
  if (!me) return <Login onLogin={setMe} />;

  return (
    <>
      <header className="top">
        <h1>{TABS[tab]}</h1>
        <button className="plain" onClick={() => api.logout().then(() => setMe(null), () => {})}>Sign out</button>
      </header>
      <main>
        {tab === 'units' && <Units me={me} />}
        {tab === 'bookings' && <Bookings me={me} />}
        {tab === 'leads' && <Leads me={me} />}
        {tab === 'visits' && <Visits me={me} />}
      </main>
      <nav>
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>{TABS[t]}</button>
        ))}
      </nav>
    </>
  );
};

const Login = ({ onLogin }: { onLogin: (me: Me) => void }) => {
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => onLogin(await api.login(email, password)));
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
      <Problem text={error} />
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
};

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
