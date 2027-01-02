import { FileCheck2, Hourglass, Wallet } from 'lucide-react';
import { useState } from 'react';

import { api, type Me, type Reservation } from './api';
import { exactPkr, timeLeft } from './format';
import { PaymentsSheet } from './Payments';
import { Badge, Bar, Card, Cards, Empty, Loading, Problem, QuickContact, Switch, useAction, useLive } from './ui';

const NAMES: Record<Reservation['status'], string> = {
  HELD: 'On hold',
  PENDING: 'Waiting for approval',
  CONFIRMED: 'Confirmed',
  RELEASED: 'Released',
  EXPIRED: 'Hold expired',
  CANCELLED: 'Cancelled',
};

export const Bookings = ({ me, openId }: { me: Me; openId: string | undefined }) => {
  const { data, error, refresh } = useLive(api.reservations);
  const [paymentsId, setPaymentsId] = useState<string | null>(null);
  const [show, setShow] = useState<'active' | 'ended'>('active');
  if (!data) return error ? <Problem text={error} /> : <Loading text="Loading bookings…" />;
  const ended = (r: Reservation) => ['RELEASED', 'EXPIRED', 'CANCELLED'].includes(r.status);
  // The one opened from Home comes first.
  const shown = data.filter((r) => ended(r) === (show === 'ended'))
    .sort((a, b) => Number(b.id === openId) - Number(a.id === openId));
  const paying = data.find((r) => r.id === paymentsId);
  return (
    <>
      <Problem text={error} />
      <div className="bar-top">
        <Switch name="Show" value={show} onChange={setShow} options={{ active: 'Holds and bookings', ended: 'Ended' }} />
      </div>
      {shown.length === 0 && (
        <Empty icon={<FileCheck2 />}>{show === 'ended' ? 'Nothing released, expired or cancelled.' : 'No holds or bookings yet. Hold a unit from the Units tab.'}</Empty>
      )}
      <Cards>
        {shown.map((r, i) => <Item key={r.id} index={i} r={r} me={me} onChanged={refresh} onPayments={() => setPaymentsId(r.id)} />)}
      </Cards>
      {paying && <PaymentsSheet key={paying.id} booking={paying} me={me} onClose={() => setPaymentsId(null)} />}
    </>
  );
};

type ItemProps = { index: number; r: Reservation; me: Me; onChanged: () => Promise<void>; onPayments: () => void };

const STEPS = ['HELD', 'PENDING', 'CONFIRMED'];

const Item = ({ r, index, me, onChanged, onPayments }: ItemProps) => {
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState<string | null>(null);
  const act = (action: () => Promise<unknown>) => run(() => action().finally(onChanged));
  const manager = me.role === 'MANAGER';

  return (
    <Card index={index} className="booking">
      <span className="row"><h2>{r.unitName}</h2><Badge kind={r.status}>{NAMES[r.status]}</Badge></span>
      {STEPS.includes(r.status) && <span className="steps" aria-hidden>{STEPS.map((s, i) => <i key={s} className={i <= STEPS.indexOf(r.status) ? 'done' : ''} />)}</span>}
      {manager && <span className="muted">Agent: {r.agentName}</span>}
      {r.status === 'HELD' && <span className="due"><Hourglass />{timeLeft(r.holdExpiresAt)}</span>}
      {r.buyerName && <span className="row"><span><strong>{r.buyerName}</strong><span className="muted">{r.buyerPhone}</span></span><QuickContact name={r.buyerName} phone={r.buyerPhone} /></span>}
      {r.tokenAmount !== null && r.totalPrice !== null && (
        <span className="money"><strong>{exactPkr(r.totalPrice)}</strong><Bar part={r.tokenAmount / r.totalPrice} /><span className="muted">Token {exactPkr(r.tokenAmount)}</span></span>
      )}
      {r.cancelReason && <span className="muted">Reason: {r.cancelReason}</span>}
      {r.syncing && <span className="muted">Saved. Updating the CRM…</span>}
      <Problem text={error} />
      {r.status === 'HELD' && (
        <button className="secondary" disabled={busy} onClick={() => act(() => api.release(r.id))}>Release hold</button>
      )}
      {manager && r.status === 'PENDING' && (
        <button disabled={busy} onClick={() => act(() => api.confirm(r.id))}>Confirm booking</button>
      )}
      {r.status === 'CONFIRMED' && <button onClick={onPayments}><Wallet />Payments</button>}
      {manager && (r.status === 'PENDING' || r.status === 'CONFIRMED') && (
        reason === null ? (
          <button className="secondary" onClick={() => setReason('')}>Cancel booking…</button>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void act(() => api.cancel(r.id, reason)); }}>
            <label>Why is it cancelled?
              <input required minLength={3} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button className="danger" disabled={busy}>Cancel booking and free the unit</button>
            <button type="button" className="secondary" onClick={() => setReason(null)}>Keep booking</button>
          </form>
        )
      )}
    </Card>
  );
};
