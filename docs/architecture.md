# Architecture

## Goals

- Own the CRM and its data, with a vendor-neutral, self-hosted setup.
- Keep every Twenty feature, and extend it without forking its core.
- Give field agents a fast mobile experience that a generic desktop CRM can't.

## System overview

```
Sales mobile app  ──HTTPS──►  BFF (NestJS)  ──REST/GraphQL──►  Twenty (server + worker)
                                  ├─ Postgres (holds, bookings)   │
                                  │                               ├─ Postgres
                                  └──► other services             └─ Redis
                                       (WhatsApp, lead sources)

Back office (managers/admins) use Twenty's own UI, extended by the twenty-app/ package.
```

## Rules

1. **Twenty runs unmodified**, from the official Docker image pinned to a release tag.
2. **Customizations live in this repo**: `twenty-app/` (objects, logic functions, front components), the BFF, and the mobile app.
3. **The mobile app only talks to the BFF.** The BFF owns the Twenty API key and maps our domain onto Twenty's API, so swapping or upgrading Twenty only touches the BFF.
4. **Never write to Twenty's database directly.** Use its API.
5. **Money is stored in minor units** (integers), never floats.
6. **Unit holds and bookings are decided in the BFF's own database**, where a unique index allows one active hold or booking per unit. Twenty receives a copy. People have read-only access to bookings in Twenty.

## Where each concern lives

| Concern | Home |
|---|---|
| Leads, contacts, pipeline, activities, users, roles | Twenty (built in) |
| Project, Tower, Unit, Site Visit, Booking | Twenty custom objects, defined in `twenty-app/` |
| Assignment, SLA timers, lead ingestion | Twenty logic functions |
| Holding, booking, confirming, cancelling units | `bff/` (own Postgres), copied to Twenty |
| Payment plans and payments received | `bff/` (own Postgres), not copied to Twenty |
| Calls and notes on a lead | Twenty notes, written through `bff/` |
| Phone notifications and reminders | `bff/` |
| Mobile screens | `mobile/` |
| Aggregated, screen-shaped API for the mobile app | `bff/` |

## Decisions pending

- Hosting provider (kept host-neutral until chosen).
- Whether SSO is required (may need a Twenty Enterprise license).

## Decisions made

- **Unit holds and bookings live in the BFF**, not in a separate service: one small database is enough, and there is one thing less to run.
- **Payments live next to the booking they belong to**, in the BFF. Payments fill installments oldest first; mistakes are voided, never deleted.
- **Offline is read-only.** The phone keeps the last lists for 24 hours and clears them on sign-out. Changes need a connection, so edits never conflict.
- **Mobile is a web app that agents add to their home screen (PWA)**, not React Native: one codebase, no app stores.
