import { Briefcase, Building2, House, LandPlot, LayoutGrid, List, SearchX, Share2, Store } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { api, type Lead, type Me, type Unit } from './api';
import { floorName, toBuildings } from './buildings';
import { exactPkr, label, pkr, shortPkr, timeLeft } from './format';
import { Badge, Card, Cards, Empty, Loading, Problem, Rupees, Sheet, Switch, useAction, useLive } from './ui';

const TYPE_ICONS: Record<string, typeof House> = { SHOP: Store, OFFICE: Briefcase, VILLA: House, PLOT: LandPlot };
const TypeIcon = ({ unit }: { unit: Unit }) => {
  const Icon = TYPE_ICONS[unit.unitType ?? ''] ?? Building2;
  return <span className={`emblem ${unit.status.toLowerCase()}`}><Icon /></span>;
};
const state = (u: Unit) => (u.reservation?.mine && u.status === 'HELD' ? 'Held by you' : label(u.status));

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

export const Units = ({ me, openId: first }: { me: Me; openId: string | undefined }) => {
  const { data: units, error, refresh } = useLive(api.units);
  const [search, setSearch] = useState('');
  const [project, setProject] = useState('');
  const [type, setType] = useState('');
  const [max, setMax] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [openId, setOpenId] = useState<string | null>(first ?? null);
  const [view, setView] = useState<'map' | 'list'>('map');

  if (!units) return error ? <Problem text={error} /> : <Loading text="Loading units…" />;

  const projects = [...new Map(units.flatMap((u) => (u.project ? [[u.project.id, u.project.name]] : []))).entries()];
  const types = [...new Set(units.flatMap((u) => u.unitType ?? []))];
  const text = search.trim().toLowerCase();
  const matching = units.filter(
    (u) =>
      (!project || u.project?.id === project) &&
      (!type || u.unitType === type) &&
      (!max || (u.price !== null && u.price <= Number(max))) &&
      (!text || `${u.name} ${place(u)}`.toLowerCase().includes(text)),
  );
  // The map keeps taken units: their colour tells, and the building stays whole.
  const shown = view === 'map' ? matching : matching.filter((u) => !onlyAvailable || u.status === 'AVAILABLE' || u.reservation?.mine);
  const open = units.find((u) => u.id === openId);

  return (
    <>
      <div className="bar-top">
        <Switch name="View" value={view} onChange={setView} options={{ map: <><LayoutGrid />Floors</>, list: <><List />List</> }} />
        <p className="muted"><strong>{matching.filter((u) => u.status === 'AVAILABLE').length}</strong> available of {matching.length}</p>
      </div>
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
        <select aria-label="Highest price" value={max} onChange={(e) => setMax(e.target.value)}>
          <option value="">Any price</option>
          {[5, 10, 20, 30, 50, 100].map((m) => <option key={m} value={m * 1e6}>Up to {pkr(m * 1e6)}</option>)}
        </select>
        {view === 'list' && (
          <label className="check">
            <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />
            Only available and mine
          </label>
        )}
      </div>
      <Problem text={error} />
      {shown.length === 0 && <Empty icon={<SearchX />}>No units match these filters.</Empty>}
      {view === 'map' ? <FloorMap units={shown} onOpen={setOpenId} /> : (
        <Cards>
          {shown.map((u, i) => (
            <Card key={u.id} index={i} className="unit">
              <TypeIcon unit={u} />
              <span>
                <button className="open" onClick={() => setOpenId(u.id)}>{u.name}</button>
                <span className="muted">{place(u)}</span>
                <span className="muted">{about(u)}</span>
              </span>
              <span className="end"><span className="price">{pkr(u.price)}</span><Badge kind={u.status}>{state(u)}</Badge></span>
            </Card>
          ))}
        </Cards>
      )}
      {open && <UnitSheet key={open.id} unit={open} me={me} onClose={() => setOpenId(null)} onChanged={refresh} />}
    </>
  );
};

const FloorMap = ({ units, onOpen }: { units: Unit[]; onOpen: (id: string) => void }) => {
  const cell = (u: Unit, name: string) => (
    <button key={u.id} className={`cell ${u.status.toLowerCase()} ${u.reservation?.mine ? 'mine' : ''}`}
      aria-label={`${u.name}, ${state(u)}, ${pkr(u.price)}`} onClick={() => onOpen(u.id)}>
      <strong>{name}</strong>
      <span>{u.status === 'AVAILABLE' ? shortPkr(u.price) : u.status === 'HELD' && u.reservation?.mine ? 'Yours' : label(u.status)}</span>
    </button>
  );
  return (
    <div className="buildings">
      {toBuildings(units).map((b) => (
        <section key={b.id} className="building">
          <h2>{b.name} {b.project && <span className="muted">{b.project}</span>}</h2>
          {b.floors.length > 0 && (
            <div className="scroll">
              <div className="floors" style={{ gridTemplateColumns: `28px repeat(${b.widest}, minmax(68px, 1fr))` }}>
                {b.floors.map((f) => (
                  <div key={f.floor} className="floor">
                    <span className="muted" title={`Floor ${f.floor}`}>{floorName(f.floor)}</span>
                    {f.units.map((u) => cell(u, u.name.split(' ').at(-1)!))}
                  </div>
                ))}
              </div>
            </div>
          )}
          {b.land.length > 0 && <div className="land">{b.land.map((u) => cell(u, u.name))}</div>}
        </section>
      ))}
    </div>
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
      <div className="headline">
        <span><Badge kind={unit.status}>{state(unit)}</Badge><span className="muted">{place(unit)}</span></span>
        <p className="figure">{pkr(unit.price)}</p>
        {unit.price !== null && !!unit.areaSqft && <p className="muted">{exactPkr(Math.round(unit.price / unit.areaSqft))} per sq ft</p>}
      </div>
      <dl className="facts">
        {([
          ['Type', unit.unitType && label(unit.unitType)], ['Bedrooms', unit.bedrooms],
          ['Area', unit.areaSqft && `${unit.areaSqft.toLocaleString('en-PK')} sq ft`],
          ['Floor', unit.floor === 0 ? 'Ground' : unit.floor], ['Facing', unit.facing && label(unit.facing)],
        ] as const).filter(([, v]) => v !== null && v !== '').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {held && (
        <p className="box">
          {held.mine ? 'Yours' : `With ${held.agentName}`}
          {held.status === 'HELD' && ` · ${timeLeft(held.holdExpiresAt)}`}
          {held.status === 'PENDING' && ' · waiting for manager approval'}
          {held.status === 'CONFIRMED' && ' · booking confirmed'}
        </p>
      )}
      <a className="button secondary" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(offer(unit))}`}>
        <Share2 />Share on WhatsApp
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
