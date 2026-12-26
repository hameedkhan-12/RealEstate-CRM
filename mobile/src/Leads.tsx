import { useState, type FormEvent } from 'react';

import { api, type Lead, type Me } from './api';
import { label, toInput, when } from './format';
import { Badge, ContactButtons, Problem, Sheet, useAction, useLive } from './ui';
import { ProjectPicker, ScheduleVisit } from './Visits';

const STAGES = ['NEW_LEAD', 'CONTACTED', 'QUALIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_DONE', 'NEGOTIATION', 'BOOKED', 'LOST'];
const LOST = ['BUDGET', 'LOCATION', 'BOUGHT_ELSEWHERE', 'NOT_RESPONDING', 'NOT_INTERESTED', 'INVALID_NUMBER', 'OTHER'];
const SOURCES = ['WALK_IN', 'REFERRAL', 'WHATSAPP', 'DEALER', 'PORTAL', 'WEBSITE', 'INSTAGRAM', 'META_ADS', 'OTHER'];

export const Leads = ({ me }: { me: Me }) => {
  const { data: leads, error, refresh } = useLive(api.leads);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!leads) return error ? <Problem text={error} /> : <p className="empty">Loading leads…</p>;
  const open = leads.find((l) => l.id === openId);
  return (
    <>
      <Problem text={error} />
      <button className="wide" onClick={() => setAdding(true)}>Add a lead</button>
      {leads.length === 0 && <p className="empty">No open leads. Add one, or wait for one to be assigned to you.</p>}
      <ul className="cards">
        {leads.map((l) => (
          <li key={l.id}>
            <button className="card" onClick={() => setOpenId(l.id)}>
              <span className="row">
                <strong>{l.name || 'Unnamed lead'}</strong>
                {l.temperature && <Badge kind={l.temperature}>{label(l.temperature)}</Badge>}
              </span>
              <span className="muted">{label(l.stage)}{me.role === 'MANAGER' && ` · ${l.owner?.name ?? 'Unassigned'}`}</span>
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
      {open && <LeadSheet key={open.id} lead={open} onClose={() => setOpenId(null)} onSaved={refresh} />}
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
            {['HOT', 'WARM', 'COLD'].map((x) => <option key={x} value={x}>{label(x)}</option>)}
          </select>
        </label>
        <ProjectPicker value={projectId} onChange={setProjectId} />
        <Problem text={error} />
        <button disabled={busy}>{busy ? 'Saving…' : 'Add lead'}</button>
      </form>
    </Sheet>
  );
};

const LeadSheet = ({ lead, onClose, onSaved }: { lead: Lead; onClose: () => void; onSaved: () => Promise<void> }) => {
  const { busy, error, run } = useAction();
  const [stage, setStage] = useState(lead.stage);
  const [reason, setReason] = useState('');
  const [followUp, setFollowUp] = useState(toInput(lead.nextFollowUpAt));
  const [scheduling, setScheduling] = useState(false);

  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.updateLead(lead.id, {
        stage,
        nextFollowUpAt: followUp ? new Date(followUp).toISOString() : null,
        ...(stage === 'LOST' ? { lostReason: reason } : {}),
      });
      await onSaved();
      onClose();
    });
  };

  return (
    <Sheet title={lead.name || 'Unnamed lead'} onClose={onClose}>
      {lead.person && <p>{lead.person.name}</p>}
      <ContactButtons phone={lead.person?.phone} />
      {scheduling ? (
        <ScheduleVisit lead={lead} onDone={async () => { await onSaved(); onClose(); }} />
      ) : (
        <button className="secondary" onClick={() => setScheduling(true)}>Schedule a site visit</button>
      )}
      {!scheduling && <form onSubmit={save}>
        <label>Stage
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            {STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>
        {stage === 'LOST' && (
          <label>Why was it lost?
            <select required value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Choose a reason</option>
              {LOST.map((r) => <option key={r} value={r}>{label(r)}</option>)}
            </select>
          </label>
        )}
        <label>Next follow-up
          <input type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
        </label>
        <Problem text={error} />
        <button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>}
    </Sheet>
  );
};
