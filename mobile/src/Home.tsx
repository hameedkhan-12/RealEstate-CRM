import { useEffect, useState, type ReactNode } from 'react';

import { api, type Me } from './api';
import { exactPkr, label, onDate, pkr, timeLeft, when } from './format';
import type { Go } from './main';
import { disablePush, enablePush, pushEnabled, pushSupported } from './push';
import { Badge, Problem, useAction, useLive } from './ui';

export const Home = ({ me, go }: { me: Me; go: Go }) => {
  const { data, error } = useLive(api.home, 60_000);
  if (!data) return error ? <Problem text={error} /> : <p className="empty">Loading…</p>;
  const manager = me.role === 'MANAGER';
  const late = (iso: string | null) => iso !== null && new Date(iso) < new Date();
  const quiet = !data.approvals.length && !data.followUps.length && !data.visits.length
    && !data.holds.length && !data.overduePayments.length;

  return (
    <>
      <Problem text={error} />
      <div className="tiles">
        <Tile value={String(data.openLeads)} text="Open leads" />
        <Tile value={String(data.month.bookings)} text="Bookings this month" />
        <Tile value={data.month.value ? pkr(data.month.value) : 'Rs 0'} text="Sold this month" />
      </div>
      <Notifications />
      {quiet && <p className="empty">All caught up. Nothing needs you right now.</p>}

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

      {data.units && (
        <section>
          <h2>Units</h2>
          <p className="badges">
            {(['AVAILABLE', 'HELD', 'BOOKED', 'SOLD', 'BLOCKED'] as const).map((s) => (
              <Badge key={s} kind={s}>{label(s)} {data.units![s] ?? 0}</Badge>
            ))}
          </p>
        </section>
      )}
      {data.team && (
        <section>
          <h2>Team</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Agent</th><th>Leads</th><th>Late</th><th>Holds</th><th>Booked</th><th>Value</th></tr></thead>
              <tbody>
                {data.team.map((a) => (
                  <tr key={a.agentId}>
                    <th scope="row">{a.agentName}</th><td>{a.leads}</td>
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
    </>
  );
};

const Tile = ({ value, text }: { value: string; text: string }) => (
  <div className="tile"><strong>{value}</strong><span className="muted">{text}</span></div>
);

const Group = ({ title, items }: { title: string; items: ReactNode[] }) =>
  items.length ? <section><h2>{title} <span className="muted">{items.length}</span></h2><ul className="cards">{items}</ul></section> : null;

type RowProps = { title: string; text: string; side: string; late?: boolean; onClick: () => void };
const Row = ({ title, text, side, late, onClick }: RowProps) => (
  <li>
    <button className="card" onClick={onClick}>
      <span className="row"><strong>{title}</strong><span className={late ? 'late' : 'muted'}>{side}</span></span>
      {text && <span className="muted">{text}</span>}
    </button>
  </li>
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
      })}>{on ? 'Turn off notifications on this phone' : 'Turn on reminders and notifications'}</button>
      <Problem text={error} />
    </>
  );
};
