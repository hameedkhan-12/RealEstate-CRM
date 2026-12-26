import { useState } from 'react';

import { api, type Me, type Reservation } from './api';
import { exactPkr, timeLeft } from './format';
import { Badge, Problem, useAction, useLive } from './ui';

const NAMES: Record<Reservation['status'], string> = {
  HELD: 'On hold',
  PENDING: 'Waiting for approval',
  CONFIRMED: 'Confirmed',
  RELEASED: 'Released',
  EXPIRED: 'Hold expired',
  CANCELLED: 'Cancelled',
};

export const Bookings = ({ me }: { me: Me }) => {
  const { data, error, refresh } = useLive(api.reservations);
  if (!data) return error ? <Problem text={error} /> : <p className="empty">Loading bookings…</p>;
  return (
    <>
      <Problem text={error} />
      {data.length === 0 && <p className="empty">No holds or bookings yet. Hold a unit from the Units tab.</p>}
      <ul className="cards">
        {data.map((r) => <Item key={r.id} r={r} me={me} onChanged={refresh} />)}
      </ul>
    </>
  );
};

const Item = ({ r, me, onChanged }: { r: Reservation; me: Me; onChanged: () => Promise<void> }) => {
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
