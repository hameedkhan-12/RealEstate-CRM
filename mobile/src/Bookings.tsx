import { useState } from 'react';

import { api, type Me, type Reservation } from './api';
import { exactPkr, timeLeft } from './format';
import { PaymentsSheet } from './Payments';
import { Badge, Problem, useAction, useLive } from './ui';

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
  if (!data) return error ? <Problem text={error} /> : <p className="empty">Loading bookings…</p>;
  const ended = (r: Reservation) => ['RELEASED', 'EXPIRED', 'CANCELLED'].includes(r.status);
  // The one opened from Home comes first.
  const shown = data.filter((r) => ended(r) === (show === 'ended'))
    .sort((a, b) => Number(b.id === openId) - Number(a.id === openId));
  const paying = data.find((r) => r.id === paymentsId);
  return (
    <>
      <Problem text={error} />
      <select className="wide" aria-label="Show" value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
        <option value="active">Holds and bookings</option>
        <option value="ended">Released, expired and cancelled</option>
      </select>
      {shown.length === 0 && (
        <p className="empty">{show === 'ended' ? 'Nothing here yet.' : 'No holds or bookings yet. Hold a unit from the Units tab.'}</p>
      )}
      <ul className="cards">
        {shown.map((r) => <Item key={r.id} r={r} me={me} onChanged={refresh} onPayments={() => setPaymentsId(r.id)} />)}
      </ul>
      {paying && <PaymentsSheet key={paying.id} booking={paying} me={me} onClose={() => setPaymentsId(null)} />}
    </>
  );
};

type ItemProps = { r: Reservation; me: Me; onChanged: () => Promise<void>; onPayments: () => void };

const Item = ({ r, me, onChanged, onPayments }: ItemProps) => {
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState<string | null>(null);
  const act = (action: () => Promise<unknown>) => run(() => action().finally(onChanged));
  const manager = me.role === 'MANAGER';

  return (
    <li className="card">
      <span className="row"><strong>{r.unitName}</strong><Badge kind={r.status}>{NAMES[r.status]}</Badge></span>
      {manager && <span className="muted">Agent: {r.agentName}</span>}
      {r.status === 'HELD' && <span>{timeLeft(r.holdExpiresAt)}</span>}
      {r.buyerName && <span>{r.buyerName} · <a href={`tel:${r.buyerPhone}`}>{r.buyerPhone}</a></span>}
      {r.tokenAmount !== null && r.totalPrice !== null && (
        <span className="muted">Token {exactPkr(r.tokenAmount)} of {exactPkr(r.totalPrice)}</span>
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
      {r.status === 'CONFIRMED' && <button onClick={onPayments}>Payments</button>}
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
    </li>
  );
};
