import { useEffect, useState, type FormEvent } from 'react';

import { api, type Lead, type Me, type Unit } from './api';
import { label, pkr, timeLeft } from './format';
import { Badge, Problem, Rupees, Sheet, useAction, useLive } from './ui';

const about = (u: Unit) =>
  [
    u.unitType && label(u.unitType),
    u.bedrooms && `${u.bedrooms} bed`,
    u.areaSqft && `${u.areaSqft.toLocaleString('en-PK')} sq ft`,
    u.floor !== null && `Floor ${u.floor}`,
    u.facing && `${label(u.facing)} facing`,
  ].filter(Boolean).join(' · ');

const place = (u: Unit) => [u.project?.name, u.tower?.name].filter(Boolean).join(' · ');

// What a buyer needs to know, ready to send.
const offer = (u: Unit) => [`*${u.name}*`, place(u), about(u), pkr(u.price)].filter(Boolean).join('\n');

export const Units = ({ me }: { me: Me }) => {
  const { data: units, error, refresh } = useLive(api.units);
  const [search, setSearch] = useState('');
  const [project, setProject] = useState('');
  const [type, setType] = useState('');
  const [max, setMax] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  if (!units) return error ? <Problem text={error} /> : <p className="empty">Loading units…</p>;

  const projects = [...new Map(units.flatMap((u) => (u.project ? [[u.project.id, u.project.name]] : []))).entries()];
  const types = [...new Set(units.flatMap((u) => u.unitType ?? []))];
  const text = search.trim().toLowerCase();
  const shown = units.filter(
    (u) =>
      (!onlyAvailable || u.status === 'AVAILABLE' || u.reservation?.mine) &&
      (!project || u.project?.id === project) &&
      (!type || u.unitType === type) &&
      (!max || (u.price !== null && u.price <= Number(max))) &&
      (!text || `${u.name} ${place(u)}`.toLowerCase().includes(text)),
  );
  const open = units.find((u) => u.id === openId);

  return (
    <>
      <div className="filters">
        <input type="search" placeholder="Search unit or tower" aria-label="Search units" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Project" value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="">All projects</option>
          {projects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select aria-label="Unit type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {types.map((t) => <option key={t} value={t}>{label(t)}</option>)}
        </select>
        <select className="full" aria-label="Highest price" value={max} onChange={(e) => setMax(e.target.value)}>
          <option value="">Any price</option>
          {[5, 10, 20, 30, 50, 100].map((m) => <option key={m} value={m * 1e6}>Up to {pkr(m * 1e6)}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />
          Only available and mine
        </label>
      </div>
      <Problem text={error} />
      {shown.length === 0 && <p className="empty">No units match these filters.</p>}
      <ul className="cards">
        {shown.map((u) => (
          <li key={u.id}>
            <button className="card" onClick={() => setOpenId(u.id)}>
              <span className="row">
                <strong>{u.name}</strong>
                <Badge kind={u.status}>{u.reservation?.mine && u.status === 'HELD' ? 'Held by you' : label(u.status)}</Badge>
              </span>
              <span className="muted">{place(u)}</span>
              <span className="muted">{about(u)}</span>
              <span className="price">{pkr(u.price)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <UnitSheet key={open.id} unit={open} me={me} onClose={() => setOpenId(null)} onChanged={refresh} />}
    </>
  );
};

type SheetProps = { unit: Unit; me: Me; onClose: () => void; onChanged: () => Promise<void> };

const UnitSheet = ({ unit, me, onClose, onChanged }: SheetProps) => {
  const { busy, error, run } = useAction();
  const held = unit.reservation;
  const canAct = held?.status === 'HELD' && (held.mine || me.role === 'MANAGER');

  // Refresh after failures too: "already taken" means this screen is stale.
  const act = (action: () => Promise<unknown>) => run(() => action().finally(onChanged));

  return (
    <Sheet title={unit.name} onClose={onClose}>
      <Badge kind={unit.status}>{label(unit.status)}</Badge>
      <p className="muted">{place(unit)}<br />{about(unit)}</p>
      <p className="price big">{pkr(unit.price)}</p>
      {held && (
        <p>
          {held.mine ? 'Yours' : `With ${held.agentName}`}
          {held.status === 'HELD' && ` · ${timeLeft(held.holdExpiresAt)}`}
          {held.status === 'PENDING' && ' · waiting for manager approval'}
          {held.status === 'CONFIRMED' && ' · booking confirmed'}
        </p>
      )}
      <a className="button secondary" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(offer(unit))}`}>
        Share on WhatsApp
      </a>
      <Problem text={error} />
      {unit.status === 'AVAILABLE' && (
        <button disabled={busy} onClick={() => act(() => api.hold(unit.id))}>
          {busy ? 'Holding…' : 'Hold this unit'}
        </button>
      )}
      {canAct && (
        <>
          <BookForm unit={unit} reservationId={held.id} busy={busy} submit={act} />
          <button className="secondary" disabled={busy} onClick={() => act(() => api.release(held.id))}>
            Release hold
          </button>
        </>
      )}
    </Sheet>
  );
};

type BookProps = { unit: Unit; reservationId: string; busy: boolean; submit: (a: () => Promise<unknown>) => void };

const BookForm = ({ unit, reservationId, busy, submit }: BookProps) => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadId, setLeadId] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [token, setToken] = useState('');
  const [total, setTotal] = useState(unit.price === null ? '' : String(Math.round(unit.price)));

  useEffect(() => {
    // Booking still works without the list, as a walk-in buyer.
    api.leads().then(setLeads, () => {});
  }, []);

  const chooseLead = (id: string) => {
    setLeadId(id);
    const person = leads.find((l) => l.id === id)?.person;
    if (person) {
      setBuyerName(person.name);
      setBuyerPhone(person.phone ?? '');
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(() =>
      api.book(reservationId, {
        buyerName, buyerPhone, tokenAmount: Number(token), totalPrice: Number(total),
        ...(leadId ? { leadId } : {}),
      }),
    );
  };

  return (
    <form onSubmit={onSubmit}>
      <h3>Book this unit</h3>
      <label>Lead
        <select value={leadId} onChange={(e) => chooseLead(e.target.value)}>
          <option value="">Walk-in buyer (no lead)</option>
          {leads.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>
      <label>Buyer name
        <input required minLength={2} autoComplete="off" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
      </label>
      <label>Buyer phone
        <input required type="tel" autoComplete="off" placeholder="03xx xxxxxxx" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} />
      </label>
      <Rupees label="Token received (Rs)" value={token} onChange={setToken} />
      <Rupees label="Total price (Rs)" value={total} onChange={setTotal} />
      <button disabled={busy}>{busy ? 'Saving…' : 'Send booking for approval'}</button>
    </form>
  );
};
