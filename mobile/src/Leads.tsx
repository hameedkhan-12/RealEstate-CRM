import { useCallback, useState, type FormEvent } from 'react';

import { api, type Lead, type LeadChange, type Me } from './api';
import { label, pkr, toInput, when } from './format';
import { Badge, ContactButtons, newId, Problem, Rupees, Sheet, useAction, useLive } from './ui';
import { ProjectPicker, ScheduleVisit } from './Visits';

const STAGES = ['NEW_LEAD', 'CONTACTED', 'QUALIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_DONE', 'NEGOTIATION', 'BOOKED', 'LOST'];
const LOST = ['BUDGET', 'LOCATION', 'BOUGHT_ELSEWHERE', 'NOT_RESPONDING', 'NOT_INTERESTED', 'INVALID_NUMBER', 'OTHER'];
const SOURCES = ['WALK_IN', 'REFERRAL', 'WHATSAPP', 'DEALER', 'PORTAL', 'WEBSITE', 'INSTAGRAM', 'META_ADS', 'OTHER'];

const TEMPERATURES = ['HOT', 'WARM', 'COLD'];
const UNIT_TYPES = ['APARTMENT', 'SHOP', 'OFFICE', 'VILLA', 'PLOT'];
const KINDS = { CALL: 'Call', WHATSAPP: 'WhatsApp', MEETING: 'Meeting', NOTE: 'Note' };

export const Leads = ({ me, openId: first }: { me: Me; openId: string | undefined }) => {
  const { data: leads, error, refresh } = useLive(api.leads);
  const [openId, setOpenId] = useState<string | null>(first ?? null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [owner, setOwner] = useState('');
  if (!leads) return error ? <Problem text={error} /> : <p className="empty">Loading leads…</p>;
  const open = leads.find((l) => l.id === openId);
  const manager = me.role === 'MANAGER';
  const owners = [...new Map(leads.map((l) => [l.owner?.id ?? 'none', l.owner?.name ?? 'Unassigned']))];
  const text = search.trim().toLowerCase();
  // Numbers match however they are typed: 0300 1234567 or +92 300 1234567.
  const digits = text.replace(/\D/g, '').replace(/^(0|92)/, '');
  const shown = leads.filter(
    (l) =>
      (!stage || l.stage === stage) &&
      (!owner || (l.owner?.id ?? 'none') === owner) &&
      (!text || `${l.name} ${l.person?.name ?? ''}`.toLowerCase().includes(text)
        || (digits.length >= 3 && !!l.person?.phone?.includes(digits))),
  );
  return (
    <>
      <Problem text={error} />
      <button className="wide" onClick={() => setAdding(true)}>Add a lead</button>
      {leads.length > 0 && (
        <div className="filters">
          <input type="search" placeholder="Search name or phone" aria-label="Search leads" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className={manager ? '' : 'full'} aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">All stages</option>
            {STAGES.slice(0, -2).map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          {manager && (
            <select aria-label="Agent" value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">All agents</option>
              {owners.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </div>
      )}
      {leads.length > 0 && shown.length === 0 && <p className="empty">No leads match these filters.</p>}
      {leads.length === 0 && <p className="empty">No open leads. Add one, or wait for one to be assigned to you.</p>}
      <ul className="cards">
        {shown.map((l) => (
          <li key={l.id}>
            <button className="card" onClick={() => setOpenId(l.id)}>
              <span className="row">
                <strong>{l.name || 'Unnamed lead'}</strong>
                {l.temperature && <Badge kind={l.temperature}>{label(l.temperature)}</Badge>}
              </span>
              <span className="muted">{label(l.stage)}{manager && ` · ${l.owner?.name ?? 'Unassigned'}`}</span>
              {l.nextFollowUpAt && (
                <span className={new Date(l.nextFollowUpAt) < new Date() ? 'late' : 'muted'}>
                  Follow up {when(l.nextFollowUpAt)}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {adding && (
        <AddLead
          onClose={() => setAdding(false)}
          onAdded={async (lead) => { await refresh(); setAdding(false); setOpenId(lead.id); }}
        />
      )}
      {open && <LeadSheet key={open.id} lead={open} me={me} onClose={() => setOpenId(null)} onSaved={refresh} />}
    </>
  );
};

const AddLead = ({ onClose, onAdded }: { onClose: () => void; onAdded: (lead: Lead) => Promise<void> }) => {
  const { busy, error, run } = useAction();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('');
  const [temperature, setTemperature] = useState('');
  const [projectId, setProjectId] = useState('');

  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => onAdded(await api.addLead({
      name, phone, source, temperature: temperature || null, projectId: projectId || null,
    })));
  };
  return (
    <Sheet title="Add a lead" onClose={onClose}>
      <form onSubmit={save}>
        <label>Buyer's name
          <input required minLength={2} maxLength={120} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>Phone
          <input required type="tel" autoComplete="off" placeholder="0300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label>Where did they come from?
          <select required value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">Choose a source</option>
            {SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>
        <label>Interest
          <select value={temperature} onChange={(e) => setTemperature(e.target.value)}>
            <option value="">Not sure yet</option>
            {TEMPERATURES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
          </select>
        </label>
        <ProjectPicker value={projectId} onChange={setProjectId} />
        <Problem text={error} />
        <button disabled={busy}>{busy ? 'Saving…' : 'Add lead'}</button>
      </form>
    </Sheet>
  );
};

type LeadSheetProps = { lead: Lead; me: Me; onClose: () => void; onSaved: () => Promise<void> };
type Part = 'log' | 'visit' | 'details';

const LeadSheet = ({ lead, me, onClose, onSaved }: LeadSheetProps) => {
  const { data: notes, error, refresh } = useLive(useCallback(() => api.notes(lead.id), [lead.id]), 60_000);
  const [part, setPart] = useState<Part | null>(null);
  const facts = [
    label(lead.stage), lead.temperature && label(lead.temperature), lead.budget && `Budget ${pkr(lead.budget)}`,
    lead.unitTypes.map(label).join(', '), lead.project?.name, lead.source && `From ${label(lead.source)}`,
  ].filter(Boolean).join(' · ');
  const back = <button type="button" className="secondary" onClick={() => setPart(null)}>Back</button>;

  return (
    <Sheet title={lead.name || 'Unnamed lead'} onClose={onClose}>
      <p className="muted">
        {facts}
        {me.role === 'MANAGER' && <><br />Agent: {lead.owner?.name ?? 'Unassigned'}</>}
        {lead.nextFollowUpAt && <><br />Follow up {when(lead.nextFollowUpAt)}</>}
      </p>
      <ContactButtons phone={lead.person?.phone} />
      {part === null && (
        <>
          <button onClick={() => setPart('log')}>Log a call or note</button>
          <p className="row">
            <button className="secondary" onClick={() => setPart('visit')}>Schedule a visit</button>
            <button className="secondary" onClick={() => setPart('details')}>Edit lead</button>
          </p>
        </>
      )}
      {part === 'log' && <LogForm lead={lead} onDone={async () => { await Promise.all([refresh(), onSaved()]); setPart(null); }} />}
      {part === 'visit' && <ScheduleVisit lead={lead} onDone={async () => { await onSaved(); onClose(); }} />}
      {part === 'details' && <EditLead lead={lead} me={me} onDone={async () => { await onSaved(); onClose(); }} />}
      {part !== null && back}

      <h3>History</h3>
      <Problem text={error} />
      {!notes && !error && <p className="muted">Loading…</p>}
      {notes?.length === 0 && <p className="muted">No calls or notes yet.</p>}
      <ul className="lines">
        {notes?.map((n) => (
          <li key={n.id}>
            <span className="row"><strong>{n.title || 'Note'}</strong><span className="muted">{when(n.createdAt)}</span></span>
            <span className="notes" dir="auto">{n.text}</span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
};

const LogForm = ({ lead, onDone }: { lead: Lead; onDone: () => Promise<void> }) => {
  const { busy, error, run } = useAction();
  const [id] = useState(newId); // kept for retries, so one call is never logged twice
  const [kind, setKind] = useState('CALL');
  const [text, setText] = useState('');
  const [followUp, setFollowUp] = useState('');
  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.addNote(lead.id, { id, kind, text, ...(followUp ? { nextFollowUpAt: new Date(followUp).toISOString() } : {}) });
      await onDone();
    });
  };
  return (
    <form className="box" onSubmit={save}>
      <label>What was it?
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KINDS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
      <label>What was discussed?
        <textarea required dir="auto" rows={3} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <label>Next follow-up (optional)
        <input type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
      </label>
      <Problem text={error} />
      <button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
    </form>
  );
};

const EditLead = ({ lead, me, onDone }: { lead: Lead; me: Me; onDone: () => Promise<void> }) => {
  const { busy, error, run } = useAction();
  const before = {
    name: lead.name, stage: lead.stage, followUp: toInput(lead.nextFollowUpAt), temperature: lead.temperature ?? '',
    budget: lead.budget === null ? '' : String(lead.budget), unitTypes: lead.unitTypes, projectId: lead.project?.id ?? '',
    ownerId: lead.owner?.id ?? '',
  };
  const [form, setForm] = useState(before);
  const [reason, setReason] = useState('');
  const set = (change: Partial<typeof before>) => setForm((f) => ({ ...f, ...change }));

  const save = (event: FormEvent) => {
    event.preventDefault();
    // Only what changed, so an edit made in the CRM meanwhile is not undone.
    const change: LeadChange = {
      ...(form.name !== before.name && { name: form.name }),
      ...(form.stage !== before.stage && { stage: form.stage }),
      ...(form.stage === 'LOST' && { lostReason: reason }),
      ...(form.followUp !== before.followUp && { nextFollowUpAt: form.followUp ? new Date(form.followUp).toISOString() : null }),
      ...(form.temperature !== before.temperature && { temperature: form.temperature || null }),
      ...(form.budget !== before.budget && { budget: Number(form.budget) || null }),
      ...(form.unitTypes !== before.unitTypes && { unitTypes: form.unitTypes }),
      ...(form.projectId !== before.projectId && { projectId: form.projectId || null }),
      ...(form.ownerId !== before.ownerId && { ownerId: form.ownerId }),
    };
    void run(async () => {
      if (Object.keys(change).length) await api.updateLead(lead.id, change);
      await onDone();
    });
  };
  const toggle = (type: string) =>
    set({ unitTypes: form.unitTypes.includes(type) ? form.unitTypes.filter((t) => t !== type) : [...form.unitTypes, type] });

  return (
    <form className="box" onSubmit={save}>
      <label>Stage
        <select value={form.stage} onChange={(e) => set({ stage: e.target.value })}>
          {STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </label>
      {form.stage === 'LOST' && (
        <label>Why was it lost?
          <select required value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Choose a reason</option>
            {LOST.map((r) => <option key={r} value={r}>{label(r)}</option>)}
          </select>
        </label>
      )}
      <label>Next follow-up
        <input type="datetime-local" value={form.followUp} onChange={(e) => set({ followUp: e.target.value })} />
      </label>
      {me.role === 'MANAGER' && <AgentPicker lead={lead} value={form.ownerId} onChange={(ownerId) => set({ ownerId })} />}
      <label>Lead name
        <input required minLength={2} maxLength={120} value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <label>Interest
        <select value={form.temperature} onChange={(e) => set({ temperature: e.target.value })}>
          <option value="">Not sure yet</option>
          {TEMPERATURES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
        </select>
      </label>
      <Rupees label="Budget (Rs)" optional value={form.budget} onChange={(budget) => set({ budget })} />
      <fieldset>
        <legend>Looking for</legend>
        {UNIT_TYPES.map((type) => (
          <label className="check" key={type}>
            <input type="checkbox" checked={form.unitTypes.includes(type)} onChange={() => toggle(type)} />{label(type)}
          </label>
        ))}
      </fieldset>
      <ProjectPicker value={form.projectId} onChange={(projectId) => set({ projectId })} />
      <Problem text={error} />
      <button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
    </form>
  );
};

const AgentPicker = ({ lead, value, onChange }: { lead: Lead; value: string; onChange: (id: string) => void }) => {
  const { data: members, error } = useLive(api.members, 300_000);
  const known = members ?? (lead.owner ? [lead.owner] : []);
  return (
    <label>Agent
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {!lead.owner && <option value="" disabled>Unassigned</option>}
        {known.map((m) => <option key={m.id} value={m.id}>{m.name || 'Unnamed member'}</option>)}
      </select>
      {error && <small>Couldn't load the team.</small>}
      {value !== (lead.owner?.id ?? '') && <small>Coming visits move to the new agent too.</small>}
    </label>
  );
};
