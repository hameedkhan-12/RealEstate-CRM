import type { UnitStatus } from '../twenty/types.js';

export type ReservationStatus =
  | 'HELD' | 'PENDING' | 'CONFIRMED' // active: these block the unit
  | 'RELEASED' | 'EXPIRED' | 'CANCELLED'; // ended

export type Reservation = {
  id: string;
  unitId: string;
  unitName: string;
  status: ReservationStatus;
  agentId: string;
  agentName: string;
  leadId: string | null;
  holdExpiresAt: Date;
  buyerName: string | null;
  buyerPhone: string | null;
  tokenAmount: number | null; // rupees
  totalPrice: number | null; // rupees
  bookedAt: Date | null;
  decidedBy: string | null;
  cancelReason: string | null;
  createdAt: Date;
  // Not yet copied to Twenty.
  syncing: boolean;
};

export const MICROS = 1_000_000;

// A hold past its time counts as expired even before the sweep marks it.
export const LIVE_STATUS = `CASE WHEN status = 'HELD' AND hold_expires_at <= now()
  THEN 'EXPIRED' ELSE status END`;

export const COLUMNS = `
  id, unit_id AS "unitId", unit_name AS "unitName", ${LIVE_STATUS} AS status,
  agent_id AS "agentId", agent_name AS "agentName", lead_id AS "leadId",
  hold_expires_at AS "holdExpiresAt", buyer_name AS "buyerName", buyer_phone AS "buyerPhone",
  (token_amount_micros / ${MICROS})::float8 AS "tokenAmount",
  (total_price_micros / ${MICROS})::float8 AS "totalPrice",
  booked_at AS "bookedAt", decided_by AS "decidedBy", cancel_reason AS "cancelReason",
  created_at AS "createdAt",
  (synced_version < version OR ${LIVE_STATUS} <> status) AS syncing`;

export const isActive = (status: ReservationStatus) =>
  status === 'HELD' || status === 'PENDING' || status === 'CONFIRMED';

// What a unit's status really is, given what Twenty says and the unit's most
// recent reservation. Our reservations win over Twenty, which lags slightly;
// SOLD and BLOCKED are set by the office and always win over availability.
export const unitStatus = (
  inTwenty: UnitStatus,
  latest: Pick<Reservation, 'status' | 'syncing'> | undefined,
): UnitStatus => {
  if (latest && isActive(latest.status)) return latest.status === 'HELD' ? 'HELD' : 'BOOKED';
  // Twenty still shows our ended reservation until the copy catches up.
  if (latest?.syncing && (inTwenty === 'HELD' || inTwenty === 'BOOKED')) return 'AVAILABLE';
  return inTwenty;
};
