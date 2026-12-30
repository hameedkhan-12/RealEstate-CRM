// Applied in order, once each. Never edit a released migration; add a new one.
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE reservation (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id             uuid NOT NULL,
    unit_name           text NOT NULL,
    status              text NOT NULL CHECK (status IN
                          ('HELD','PENDING','CONFIRMED','RELEASED','EXPIRED','CANCELLED')),
    agent_id            uuid NOT NULL,
    agent_name          text NOT NULL,
    lead_id             uuid,
    hold_expires_at     timestamptz NOT NULL,
    -- Filled when the hold becomes a booking.
    buyer_name          text,
    buyer_phone         text,
    person_id           uuid,
    creates_person      boolean NOT NULL DEFAULT false,
    -- Minor units as Twenty stores them (amount x 1,000,000).
    token_amount_micros bigint CHECK (token_amount_micros > 0),
    total_price_micros  bigint CHECK (total_price_micros > 0),
    booked_at           timestamptz,
    decided_by          text,
    cancel_reason       text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    -- Copying to Twenty. version grows with every change; the copy is up to
    -- date when synced_version has caught up.
    version             integer NOT NULL DEFAULT 1,
    synced_version      integer NOT NULL DEFAULT 0,
    sync_attempts       integer NOT NULL DEFAULT 0,
    next_sync_at        timestamptz NOT NULL DEFAULT now(),
    sync_error          text,
    CHECK (status NOT IN ('PENDING','CONFIRMED','CANCELLED') OR (
      buyer_name IS NOT NULL AND buyer_phone IS NOT NULL AND person_id IS NOT NULL
      AND token_amount_micros IS NOT NULL AND total_price_micros IS NOT NULL
      AND booked_at IS NOT NULL))
  );

  -- THE double-booking guard: Postgres itself refuses a second active hold or
  -- booking on a unit, whatever the application code does.
  CREATE UNIQUE INDEX reservation_one_active_per_unit
    ON reservation (unit_id) WHERE status IN ('HELD','PENDING','CONFIRMED');

  CREATE INDEX reservation_agent ON reservation (agent_id, created_at DESC);
  CREATE INDEX reservation_unit ON reservation (unit_id, created_at DESC);
  CREATE INDEX reservation_to_sync ON reservation (next_sync_at)
    WHERE synced_version < version;

  CREATE TABLE reservation_event (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reservation_id uuid NOT NULL REFERENCES reservation (id),
    status         text NOT NULL,
    actor          text NOT NULL,
    at             timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX reservation_event_reservation ON reservation_event (reservation_id);

  CREATE TABLE session (
    token_hash  bytea PRIMARY KEY,
    member_id   uuid NOT NULL,
    member_name text NOT NULL,
    role        text NOT NULL CHECK (role IN ('AGENT','MANAGER')),
    expires_at  timestamptz NOT NULL
  );
  CREATE INDEX session_expires ON session (expires_at);
  `,
  `
  -- Payment plan of a booking: what is due when. The token is not part of it,
  -- so the amounts add up to total price minus token.
  CREATE TABLE installment (
    reservation_id uuid NOT NULL REFERENCES reservation (id),
    seq            integer NOT NULL,
    label          text NOT NULL,
    due_on         date NOT NULL,
    amount_micros  bigint NOT NULL CHECK (amount_micros > 0),
    PRIMARY KEY (reservation_id, seq)
  );

  -- Money received after the token. Never deleted: a mistake is voided.
  CREATE TABLE payment (
    id             uuid PRIMARY KEY,
    reservation_id uuid NOT NULL REFERENCES reservation (id),
    amount_micros  bigint NOT NULL CHECK (amount_micros > 0),
    paid_on        date NOT NULL,
    method         text NOT NULL,
    reference      text NOT NULL DEFAULT '',
    recorded_by    text NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    voided_at      timestamptz,
    voided_by      text,
    void_reason    text
  );
  CREATE INDEX payment_reservation ON payment (reservation_id);

  -- One row per phone or browser that allowed notifications.
  CREATE TABLE push_subscription (
    endpoint   text PRIMARY KEY,
    member_id  uuid NOT NULL,
    role       text NOT NULL CHECK (role IN ('AGENT','MANAGER')),
    p256dh     text NOT NULL,
    auth       text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX push_subscription_member ON push_subscription (member_id);

  -- Keeps a reminder from being sent twice, also by two copies of the BFF.
  CREATE TABLE reminder_sent (
    key text PRIMARY KEY,
    at  timestamptz NOT NULL DEFAULT now()
  );
  `,
];
