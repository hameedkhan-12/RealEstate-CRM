import { useCallback, useState, type FormEvent } from 'react';

import { api, type Me, type Reservation, type Statement } from './api';
import { exactPkr, label, onDate, todayInput } from './format';
import { makePlan } from './plan';
import { Badge, Bar, Loading, newId, Problem, Rupees, Sheet, useAction, useLive } from './ui';

const METHODS = ['BANK_TRANSFER', 'CASH', 'CHEQUE', 'PAY_ORDER', 'ONLINE'];

export const PaymentsSheet = ({ booking, me, onClose }: { booking: Reservation; me: Me; onClose: () => void }) => {
  const { data, error, refresh } = useLive(useCallback(() => api.statement(booking.id), [booking.id]));
  const [open, setOpen] = useState<'pay' | 'plan' | null>(null);
  const canEdit = me.role === 'MANAGER' && booking.status === 'CONFIRMED';
  const done = async () => { await refresh(); setOpen(null); };

  return (
    <Sheet title={`${booking.unitName}: payments`} onClose={onClose}>
      <p className="muted">{booking.buyerName}</p>
      <Problem text={error} />
      {!data && !error && <Loading text="Loading payments…" />}
      {data && (
        <>
          <div className="headline">
            <p className="figure">{Math.floor((data.received / data.total) * 100)}% paid</p>
            <Bar part={data.received / data.total} />
          </div>
          <dl className="sums">
            <div><dt>Total price</dt><dd>{exactPkr(data.total)}</dd></div>
            <div><dt>Received, with token {exactPkr(data.token)}</dt><dd>{exactPkr(data.received)}</dd></div>
            <div><dt>Still to pay</dt><dd>{exactPkr(data.balance)}</dd></div>
            {data.overdue > 0 && <div className="late"><dt>Overdue</dt><dd>{exactPkr(data.overdue)}</dd></div>}
          </dl>
          {canEdit && open === null && (
            <p className="row">
              {data.balance > 0 && <button onClick={() => setOpen('pay')}>Record payment</button>}
              <button className="secondary" onClick={() => setOpen('plan')}>
                {data.installments.length ? 'Change plan' : 'Make payment plan'}
              </button>
            </p>
          )}
          {open === 'pay' && <PayForm data={data} onDone={done} onCancel={() => setOpen(null)} />}
          {open === 'plan' && <PlanForm data={data} onDone={done} onCancel={() => setOpen(null)} />}

          <h3>Payment plan</h3>
          {data.installments.length === 0 && <p className="muted">No plan yet.{!canEdit && ' A manager makes it once the booking is confirmed.'}</p>}
          <ul className="lines timeline">
            {data.installments.map((i) => (
              <li key={i.seq} className={i.status.toLowerCase()}>
                <span className="row"><strong>{i.label}</strong><Badge kind={i.status}>{label(i.status)}</Badge></span>
                <span className="row muted"><span>{onDate(i.dueOn)}</span><span>{exactPkr(i.amount)}</span></span>
                {i.paid > 0 && i.paid < i.amount && <span className="muted">{exactPkr(i.paid)} received so far</span>}
              </li>
            ))}
          </ul>
          <h3>Payments received</h3>
          <ul className="lines">
            {data.payments.map((p) => <Payment key={p.id} id={booking.id} p={p} canEdit={canEdit} onDone={refresh} />)}
            <li><span className="row"><strong>Token</strong><span>{exactPkr(data.token)}</span></span></li>
          </ul>
        </>
      )}
    </Sheet>
  );
};

type Received = Statement['payments'][number];
const Payment = ({ id, p, canEdit, onDone }: { id: string; p: Received; canEdit: boolean; onDone: () => Promise<void> }) => {
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState<string | null>(null);
  const voided = p.voidReason !== null;
  return (
    <li>
      <span className="row"><strong className={voided ? 'struck' : ''}>{exactPkr(p.amount)}</strong><span>{onDate(p.paidOn)}</span></span>
      <span className="muted">{[label(p.method), p.reference, `by ${p.recordedBy}`].filter(Boolean).join(' · ')}</span>
      {voided && <span className="late">Voided: {p.voidReason}</span>}
      {canEdit && !voided && (reason === null ? (
        <button className="plain start" onClick={() => setReason('')}>Void…</button>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api.voidPayment(id, p.id, reason); await onDone(); }); }}>
          <label>Why is it voided?
            <input required minLength={3} autoFocus placeholder="Cheque bounced" value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Problem text={error} />
          <p className="row">
            <button className="danger" disabled={busy}>Void payment</button>
            <button type="button" className="secondary" onClick={() => setReason(null)}>Keep it</button>
          </p>
        </form>
      ))}
    </li>
  );
};

type FormProps = { data: Statement; onDone: () => Promise<void>; onCancel: () => void };

const PayForm = ({ data, onDone, onCancel }: FormProps) => {
  const { busy, error, run } = useAction();
  const [id] = useState(newId); // kept for retries, so one payment is never recorded twice
  const next = data.installments.find((i) => i.status !== 'PAID');
  const [amount, setAmount] = useState(String(data.overdue || (next ? next.amount - next.paid : '')));
  const [paidOn, setPaidOn] = useState(todayInput);
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.recordPayment(data.reservationId, { id, amount: Number(amount), paidOn, method, reference });
      await onDone();
    });
  };
  return (
    <form className="box" onSubmit={save}>
      <Rupees label="Amount received (Rs)" value={amount} onChange={setAmount} />
      <label>Paid on
        <input required type="date" max={todayInput()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
      </label>
      <label>How was it paid?
        <select required value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">Choose one</option>
          {METHODS.map((m) => <option key={m} value={m}>{label(m)}</option>)}
        </select>
      </label>
      <label>Receipt or cheque number (optional)
        <input maxLength={100} autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} />
      </label>
      <Problem text={error} />
      <button disabled={busy}>{busy ? 'Saving…' : 'Save payment'}</button>
      <button type="button" className="secondary" onClick={onCancel}>Back</button>
    </form>
  );
};

const PlanForm = ({ data, onDone, onCancel }: FormProps) => {
  const { busy, error, run } = useAction();
  const due = data.total - data.token;
  const [down, setDown] = useState('');
  const [possession, setPossession] = useState('');
  const [count, setCount] = useState('12');
  const [everyMonths, setEvery] = useState('1');
  const [start, setStart] = useState(todayInput);

  let plan: ReturnType<typeof makePlan> = [];
  let problem: string | null = null;
  try {
    if (start) {
      plan = makePlan({
        due, down: Number(down), possession: Number(possession), count: Number(count), everyMonths: Number(everyMonths), start,
      });
    }
  } catch (e) {
    problem = (e as Error).message;
  }
  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => { await api.setPlan(data.reservationId, plan); await onDone(); });
  };
  return (
    <form className="box" onSubmit={save}>
      <p>{exactPkr(due)} to spread, after the token.</p>
      {data.installments.length > 0 && <p className="muted">This replaces the current plan. Payments already received stay.</p>}
      <Rupees label="Down payment (Rs, optional)" optional value={down} onChange={setDown} />
      <label>Number of installments
        <input required type="number" min={0} max={100} value={count} onChange={(e) => setCount(e.target.value)} />
      </label>
      <label>One every
        <select value={everyMonths} onChange={(e) => setEvery(e.target.value)}>
          <option value="1">Month</option><option value="3">3 months</option>
          <option value="6">6 months</option><option value="12">Year</option>
        </select>
      </label>
      <Rupees label="On possession (Rs, optional)" optional value={possession} onChange={setPossession} />
      <label>First payment on
        <input required type="date" value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <Problem text={problem ?? error} />
      {plan.length > 0 && (
        <details>
          <summary>{plan.length} payments, last on {onDate(plan.at(-1)!.dueOn)}</summary>
          <ul className="lines">
            {plan.map((i) => (
              <li key={i.label} className="row"><span>{i.label}<br /><span className="muted">{onDate(i.dueOn)}</span></span><span>{exactPkr(i.amount)}</span></li>
            ))}
          </ul>
        </details>
      )}
      <button disabled={busy || problem !== null || plan.length === 0}>{busy ? 'Saving…' : 'Save plan'}</button>
      <button type="button" className="secondary" onClick={onCancel}>Back</button>
    </form>
  );
};
