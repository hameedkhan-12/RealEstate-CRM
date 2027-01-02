import { ArrowRight, Bell, BellOff, CheckCheck, ChevronRight } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import { api, type Me } from './api';
import { exactPkr, label, monthName, onDate, pkr, timeLeft, when } from './format';
import type { Go } from './main';
import { disablePush, enablePush, pushEnabled, pushSupported } from './push';
import { Skyline } from './Skyline';
import { Avatar, Bar, Card, Cards, Count, Empty, Loading, Problem, useAction, useLive } from './ui';

const STATUSES = ['AVAILABLE', 'HELD', 'BOOKED', 'SOLD', 'BLOCKED'] as const;

export const Home = ({ me, go }: { me: Me; go: Go }) => {
  const { data, error } = useLive(api.home, 60_000);
  const { data: street } = useLive(api.units, 300_000); // for the picture; the page works without it
  if (!data) return error ? <Problem text={error} /> : <Loading text="Loading…" />;
  const manager = me.role === 'MANAGER';
  const late = (iso: string | null) => iso !== null && new Date(iso) < new Date();
  const quiet = !data.approvals.length && !data.followUps.length && !data.visits.length
    && !data.holds.length && !data.overduePayments.length;

  const total = Object.values(data.units ?? {}).reduce((n, c) => n + c, 0);
  const coming = data.dueByMonth ?? [];
  const most = Math.max(...coming.map((m) => m.amount));

  return (
    <>
      <Problem text={error} />
      <section className="hero">
        <div>
          <p>Sold this month</p>
          <p className="figure"><Count value={data.month.value} show={(n) => (n ? pkr(n) : 'Rs 0')} /></p>
          <dl>
            <div><dd><Count value={data.month.bookings} /></dd><dt>Bookings this month</dt></div>
            <div><dd><Count value={data.openLeads} /></dd><dt>Open leads</dt></div>
          </dl>
        </div>
        {street && street.length > 0 && (
          <button className="street" onClick={() => go('units')}>
            <Skyline units={street} />
            <span><i />{street.filter((u) => u.status === 'AVAILABLE').length} units available<ArrowRight /></span>
          </button>
        )}
      </section>
      <div className="columns">
        <div>
          {quiet && <Empty icon={<CheckCheck />}>All caught up. Nothing needs you right now.</Empty>}
          <Group title={manager ? 'Bookings to approve' : 'Waiting for approval'} items={data.approvals.map((r) => (
            <Row key={r.id} onClick={() => go('bookings', r.id)} title={r.unitName}
              text={[r.buyerName, manager && r.agentName].filter(Boolean).join(' · ')}
              side={r.totalPrice === null ? '' : pkr(r.totalPrice)} />
          ))} />
          <Group title="Follow-ups due" items={data.followUps.map((l) => (
            <Row key={l.id} onClick={() => go('leads', l.id)} title={l.name}
              text={[label(l.stage), manager && (l.owner?.name ?? 'Unassigned')].filter(Boolean).join(' · ')}
              late={late(l.nextFollowUpAt)} side={when(l.nextFollowUpAt!)} />
          ))} />
          <Group title="Visits today" items={data.visits.map((v) => (
            <Row key={v.id} onClick={() => go('visits', v.id)} title={v.person?.name || v.lead?.name || 'Unnamed visitor'}
              text={[late(v.scheduledAt) && 'Needs a result', v.project?.name, manager && v.agent?.name].filter(Boolean).join(' · ')}
              late={late(v.scheduledAt)} side={when(v.scheduledAt!)} />
          ))} />
          <Group title="Your holds" items={data.holds.map((r) => (
            <Row key={r.id} onClick={() => go('bookings', r.id)} title={r.unitName} text={timeLeft(r.holdExpiresAt)} side="" />
          ))} />
          <Group title="Overdue payments" items={data.overduePayments.map((p) => (
            <Row key={p.reservationId} onClick={() => go('bookings', p.reservationId)} title={`${p.unitName} · ${p.buyerName}`}
              text={`Since ${onDate(p.since)}${manager ? ` · ${p.agentName}` : ''}`} late side={exactPkr(p.amount)} />
          ))} />

        </div>
        <div>
          <Notifications />
          {most > 0 && (
            <section className="panel">
              <h2>Payments coming in</h2>
              <ul className="months">
                {coming.map((m) => (
                  <li key={m.month}><span>{monthName(m.month)}</span><Bar part={m.amount / most} /><strong>{m.amount ? pkr(m.amount) : '–'}</strong></li>
                ))}
              </ul>
              <p className="muted">Installments not yet paid, by month. Overdue ones are listed separately.</p>
            </section>
          )}
          {data.units && total > 0 && (
            <section className="panel">
              <h2>Units <span className="muted">{total}</span></h2>
              <p className="stack" aria-hidden>
                {STATUSES.filter((s) => data.units![s]).map((s) => <i key={s} className={s.toLowerCase()} style={{ flexGrow: data.units![s] }} />)}
              </p>
              <ul className="legend">
                {STATUSES.map((s) => <li key={s}><i className={s.toLowerCase()} />{label(s)}<strong>{data.units![s] ?? 0}</strong></li>)}
              </ul>
            </section>
          )}
          {data.team && (
            <section className="panel">
              <h2>Team</h2>
              <div className="scroll">
                <table>
                  <thead><tr><th>Agent</th><th>Leads</th><th>Late</th><th>Holds</th><th>Booked</th><th>Value</th></tr></thead>
                  <tbody>
                    {data.team.map((a) => (
                      <tr key={a.agentId}>
                        <th scope="row"><Avatar name={a.agentName} />{a.agentName}</th><td>{a.leads}</td>
                        <td className={a.late ? 'late' : ''}>{a.late}</td><td>{a.holds}</td><td>{a.bookings}</td>
                        <td>{a.value ? pkr(a.value) : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted">Late: follow-ups past their time. Booked and value: confirmed bookings this month.</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
};

const Group = ({ title, items }: { title: string; items: ReactNode[] }) =>
  items.length ? <section><h2>{title} <span className="muted">{items.length}</span></h2><Cards>{items}</Cards></section> : null;

type RowProps = { title: string; text: string; side: string; late?: boolean; onClick: () => void };
const Row = ({ title, text, side, late, onClick }: RowProps) => (
  <Card className={late ? 'task urgent' : 'task'}>
    <span><button className="open" onClick={onClick}>{title}</button>{text && <span className="muted">{text}</span>}</span>
    <span className={late ? 'late' : 'muted'}>{side}</span>
    <ChevronRight />
  </Card>
);

const Notifications = () => {
  const { busy, error, run } = useAction();
  const [key, setKey] = useState<string | null>(null);
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!pushSupported()) return;
    void Promise.all([api.notifications(), pushEnabled()]).then(([s, enabled]) => { setKey(s.publicKey); setOn(enabled); }, () => {});
  }, []);
  if (!key || on === null) return null;
  return (
    <>
      <button className="secondary wide" disabled={busy} onClick={() => run(async () => {
        if (on) await disablePush();
        else await enablePush(key);
        setOn(!on);
      })}>{on ? <BellOff /> : <Bell />}{on ? 'Turn off notifications on this phone' : 'Turn on reminders and notifications'}</button>
      <Problem text={error} />
    </>
  );
};
