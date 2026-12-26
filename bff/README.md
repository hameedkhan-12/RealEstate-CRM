# bff

API for the sales app (NestJS). Owns the Twenty API key, checks what each person
may do, and makes sure a unit is never booked twice. It also serves the built
mobile app, so there is one address to open.

## First run

In PowerShell, from `infra\local`, with Twenty running:

1. **Back up:** `.\sales-app.ps1 backup`
2. **Deploy `twenty-app`** in WSL, the usual way: `twenty app plan`, then
   `twenty app apply`. This adds the **BFF Service** role and makes bookings
   read-only for people in Twenty. Stop if the plan deletes anything.
3. **Create the API key** in Twenty: Settings → API keys, role **BFF Service**.
4. **Start:** `.\sales-app.ps1 start`. It asks for the key, checks its
   permissions, starts the app and shows the address for phones.

Sign in with a Twenty account that has the Sales Agent, Sales Manager or Admin
role. After changing code or updating, run `start` again.

If something fails: `docker compose --profile app logs bff`. To undo the
deployment: `.\sales-app.ps1 restore -File backups\<file>`.

If Windows blocks the script, start it with
`powershell -ExecutionPolicy Bypass -File .\sales-app.ps1 backup`.

## Booking rules

| Rule | Value | Change it |
|---|---|---|
| Hold length | 24 hours, then released automatically | `HOLD_HOURS` |
| Holds per agent | 3 | `MAX_HOLDS_PER_AGENT` |
| Hold → booking | Buyer name, phone, token amount, total price | |
| Confirm / cancel a booking | Sales Manager or Admin; cancelling needs a reason | |
| Release a hold | The agent who made it, or a manager | |

`HELD` → `PENDING` (sent for approval) → `CONFIRMED`. Ends: `RELEASED`, `EXPIRED`,
`CANCELLED`. A booking waiting for approval does not expire.

## How double booking is prevented

- A unique index in the BFF's Postgres allows one active hold or booking per unit.
  If two requests arrive together, the database accepts one.
- Twenty gets a copy in the background, retried while it is down. The app shows
  "Updating the CRM…" until then.
- A unit can only be held if Twenty shows it as Available. Units the office marks
  **Sold** or **Blocked** are never changed by the BFF.
- **Limit:** office staff should not set a unit to Held or Booked, or edit bookings,
  by hand in Twenty. It can't cause a double booking in the app, but the two will
  disagree.

Back up the `bff-db` database too: it is the record of who holds what.

## Leads

- Agents see the leads they own, managers see all. Whoever adds a lead owns it;
  to give it to someone else, change **Owner** in Twenty.
- A phone number can have one open lead at a time. Adding it again is refused with
  the name of the agent who has it. Once that lead is booked or lost, a new one can
  be added, linked to the same person.

## Site visits

- Scheduled from a lead. Agents see their own visits, managers see all. A visit a
  manager schedules goes to the lead's owner.
- Scheduling moves the lead to **Site visit scheduled**; a done visit moves it to
  **Site visit done**. Leads never move backwards.
- Visits are stored only in Twenty. The app lists scheduled ones, plus any dated
  in the last 7 days or later.
- Needs `twenty-app` applied with this version: it lets the **BFF Service** role
  write site visits and add leads.

## Good to know

- Twenty allows about 100 API calls a minute by default. The unit list is shared
  between agents for 30 seconds to stay under that. For larger teams raise
  `API_RATE_LIMITING_LONG_LIMIT` on the Twenty server.
- Accounts with two-factor sign-in can't use the app yet.
- A role change in Twenty applies at the next sign-in (at most 12 hours). Removing
  someone from the workspace applies within 5 minutes.
- Without https, phones can open the app but not install it, and passwords cross the
  network unencrypted. Local testing only. With https set `COOKIE_SECURE=true`, and
  `TRUST_PROXY_HOPS=1` behind one reverse proxy.

## Development

```bash
npm install
cp .env.example .env    # add the API key
npm run dev             # http://localhost:4000
npm run typecheck
npm test                # needs Postgres: docker compose --profile app up -d bff-db
```

Tests create and drop their own databases. Set `TEST_DATABASE_URL` to use another
server.
