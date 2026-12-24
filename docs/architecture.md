# Architecture

## Goals

- Own the CRM and its data, with a vendor-neutral, self-hosted setup.
- Keep every Twenty feature, and extend it without forking its core.
- Give field agents a fast mobile experience that a generic desktop CRM can't.

## System overview

```
Sales mobile app  ──HTTPS──►  BFF (NestJS)  ──REST/GraphQL──►  Twenty (server + worker)
                                  │                               │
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
6. **Anything needing strict transactions** (two agents holding the same unit) goes to a small domain service if Twenty can't guarantee it. Decide during the spike.

## Where each concern lives

| Concern | Home |
|---|---|
| Leads, contacts, pipeline, activities, users, roles | Twenty (built in) |
| Project, Tower, Unit, Site Visit, Booking, Payment Plan | Twenty custom objects, defined in `twenty-app/` |
| Assignment, SLA timers, lead ingestion | Twenty logic functions |
| Unit availability panel, booking button | Twenty front components |
| Mobile screens and offline queue | `mobile/` |
| Aggregated, screen-shaped API for the mobile app | `bff/` |

## Decisions pending

- Hosting provider (kept host-neutral until chosen).
- Whether unit holds and bookings need a separate domain service.
- Whether SSO is required (may need a Twenty Enterprise license).
- Mobile stack: PWA vs React Native.
