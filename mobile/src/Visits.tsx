import { CalendarDays } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { api, type Lead, type Me, type Visit, type VisitChange } from './api';
import { groupVisits, label, toInput, when } from './format';
import { Badge, Card, Cards, ContactButtons, Empty, Loading, newId, Problem, QuickContact, Sheet, useAction, useLive } from './ui';

const OUTCOMES = ['INTERESTED', 'NEEDS_FOLLOW_UP', 'NOT_INTERESTED', 'READY_TO_BOOK'];
const RESULTS = { COMPLETED: 'Visit done', NO_SHOW: "Buyer didn't come", CANCELLED: 'Cancelled' } as const;
type Result = keyof typeof RESULTS;

const title = (v: Visit) => v.person?.name || v.lead?.name || 'Unnamed visitor';

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });

const Day = ({ iso }: { iso: string | null }) => {
  const part = (options: Intl.DateTimeFormatOptions) => (iso ? new Date(iso).toLocaleDateString('en-GB', options) : '–');
  return <span className="day"><strong>{part({ day: 'numeric' })}</strong><span>{part({ weekday: 'short' })}</span><span>{part({ month: 'short' })}</span></span>;
};

export const Visits = ({ me, openId: first }: { me: Me; openId: string | undefined }) => {
  const { data: visits, error, refresh } = useLive(api.visits);
  const [openId, setOpenId] = useState<string | null>(first ?? null);
  if (!visits) return error ? <Problem text={error} /> : <Loading text="Loading visits…" />;
  const open = visits.find((v) => v.id === openId);
  return (
    <>
      <Problem text={error} />
      {visits.length === 0 && <Empty icon={<CalendarDays />}>No site visits yet. Open a lead to schedule one.</Empty>}
      {groupVisits(visits).map((group) => (
        <section key={group.title}>
          <h2>{group.title} <span className="muted">{group.visits.length}</span></h2>
          <Cards>
            {group.visits.map((v, i) => (
              <Card key={v.id} index={i} className={group.title === 'Needs a result' ? 'visit urgent' : 'visit'}>
                <Day iso={v.scheduledAt} />
                <span>
                  <button className="open" onClick={() => setOpenId(v.id)}>{title(v)}</button>
                  <span>{v.scheduledAt ? time(v.scheduledAt) : 'No time set'}</span>
                  <span className="muted">
                    {[v.project?.name, me.role === 'MANAGER' && (v.agent?.name ?? 'Unassigned')].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="end">
                  {v.status === 'SCHEDULED'
                    ? <QuickContact name={title(v)} phone={v.person?.phone} />
                    : <Badge kind={v.status}>{label(v.outcome ?? v.status)}</Badge>}
                </span>
              </Card>
            ))}
          </Cards>
        </section>
      ))}
      {open && <VisitSheet key={open.id} visit={open} onClose={() => setOpenId(null)} onSaved={refresh} />}
    </>
  );
};

const VisitSheet = ({ visit, onClose, onSaved }: { visit: Visit; onClose: () => void; onSaved: () => Promise<void> }) => {
  const { busy, error, run } = useAction();
  const [time, setTime] = useState(toInput(visit.scheduledAt));
  const [result, setResult] = useState<Result | ''>('');
  const [outcome, setOutcome] = useState('');
  const [notes, setNotes] = useState(visit.notes);

  const save = (change: VisitChange) => (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.updateVisit(visit.id, change);
      await onSaved();
      onClose();
    });
  };
  // Unchanged notes are not sent, so formatting added in the CRM survives.
  const noted = notes === visit.notes ? {} : { notes };
  const resultChange: VisitChange =
    result === 'COMPLETED' ? { status: result, outcome, ...noted } : { status: result || 'CANCELLED', ...noted };

  return (
    <Sheet title={title(visit)} onClose={onClose}>
      <p>{[visit.scheduledAt ? when(visit.scheduledAt) : 'No time set', visit.project?.name].filter(Boolean).join(' · ')}</p>
      <ContactButtons phone={visit.person?.phone} />
      <Problem text={error} />
      {visit.status !== 'SCHEDULED' ? (
        <>
          <p>{[label(visit.status), visit.outcome && label(visit.outcome)].filter(Boolean).join(' · ')}</p>
          {visit.notes && <p className="notes">{visit.notes}</p>}
        </>
      ) : (
        <>
          <form onSubmit={save(resultChange)}>
            <label>How did it go?
              <select required value={result} onChange={(e) => setResult(e.target.value as Result | '')}>
                <option value="">Choose a result</option>
                {Object.entries(RESULTS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
            {result === 'COMPLETED' && (
              <label>Buyer's interest
                <select required value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                  <option value="">Choose one</option>
                  {OUTCOMES.map((o) => <option key={o} value={o}>{label(o)}</option>)}
                </select>
              </label>
            )}
            {result && (
              <label>Notes
                <textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            )}
            <button disabled={busy || !result}>{busy ? 'Saving…' : 'Save result'}</button>
          </form>
          <form onSubmit={(e) => save({ scheduledAt: new Date(time).toISOString() })(e)}>
            <label>Move to another time
              <input required type="datetime-local" min={toInput(new Date().toISOString())} value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
            <button className="secondary" disabled={busy || time === toInput(visit.scheduledAt)}>Change time</button>
          </form>
        </>
      )}
    </Sheet>
  );
};

export const ScheduleVisit = ({ lead, onDone }: { lead: Lead; onDone: () => Promise<void> }) => {
  const { busy, error, run } = useAction();
  // Kept for retries, so a lost connection can't create the visit twice.
  const [id] = useState(newId);
  const [time, setTime] = useState('');
  const [projectId, setProjectId] = useState('');

  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.scheduleVisit({
        id, leadId: lead.id, scheduledAt: new Date(time).toISOString(), projectId: projectId || null,
      });
      await onDone();
    });
  };
  return (
    <form onSubmit={save}>
      <label>Visit time
        <input required type="datetime-local" min={toInput(new Date().toISOString())} value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <ProjectPicker value={projectId} onChange={setProjectId} />
      <Problem text={error} />
      <button disabled={busy}>{busy ? 'Saving…' : 'Schedule visit'}</button>
    </form>
  );
};

export const ProjectPicker = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => {
  const { data: projects, error } = useLive(api.projects);
  return (
    <label>Project
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{projects ? 'Not decided' : error ? "Couldn't load projects" : 'Loading projects…'}</option>
        {projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  );
};
