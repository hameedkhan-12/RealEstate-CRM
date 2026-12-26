import { useState, type FormEvent } from 'react';

import { api, type Lead, type Me } from './api';
import { label, toInput, when } from './format';
import { Badge, ContactButtons, Problem, Sheet, useAction, useLive } from './ui';
import { ScheduleVisit } from './Visits';

const STAGES = ['NEW_LEAD', 'CONTACTED', 'QUALIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_DONE', 'NEGOTIATION', 'BOOKED', 'LOST'];
const LOST = ['BUDGET', 'LOCATION', 'BOUGHT_ELSEWHERE', 'NOT_RESPONDING', 'NOT_INTERESTED', 'INVALID_NUMBER', 'OTHER'];

export const Leads = ({ me }: { me: Me }) => {
  const { data: leads, error, refresh } = useLive(api.leads);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!leads) return error ? <Problem text={error} /> : <p className="empty">Loading leads…</p>;
  const open = leads.find((l) => l.id === openId);
  return (
    <>
      <Problem text={error} />
      {leads.length === 0 && <p className="empty">No open leads. New leads appear here when they are assigned to you.</p>}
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
      {open && <LeadSheet key={open.id} lead={open} onClose={() => setOpenId(null)} onSaved={refresh} />}
    </>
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
