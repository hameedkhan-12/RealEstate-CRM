# Real estate CRM

Twenty CRM (self-hosted, unmodified) plus our own sales app for agents' phones.

**Work in progress: read `docs/HANDOFF.md` first.** It says what is untested and
what to do next.

| Folder | What it is | Read |
|---|---|---|
| `twenty-app/` | Objects, fields, views and roles in Twenty, as code | `twenty-app/README.md` |
| `bff/` | NestJS API between the app and Twenty; owns holds and bookings | `bff/README.md` |
| `mobile/` | React web app for agents, served by the BFF | `mobile/README.md` |
| `infra/local/` | Docker Compose, `.env`, `sales-app.ps1` | `bff/README.md`, First run |
| `infra/deploy/` | The same on a server: https, backups | `infra/deploy/README.md` |

Overall design: `docs/architecture.md`.

## Rules

- Never patch Twenty or write to its database directly. Use its API or `twenty-app/`.
- Holds and bookings live in the BFF's own Postgres. Its unique index is what
  prevents double booking; Twenty only gets a copy. Don't bypass it.
- Leads, their notes and site visits live only in Twenty.
- Payment plans and payments live only in the BFF. Void payments, never delete them.
- The mobile app talks only to the BFF. The BFF checks what each person may do;
  don't rely on Twenty's row-level rules (paid plan).
- When the BFF writes to a new Twenty object, also grant it in
  `twenty-app/src/roles/bff-service.role.ts` and add it to `bff/src/check.ts`.
- Never change a deployed ID in `twenty-app/src/constants/ids.ts`.
- Never run `twenty app uninstall`, or `plan`/`apply` with `--prune`: they delete data.
- Before every `twenty app apply`: `.\sales-app.ps1 backup`, then read the plan.
- Don't back up with `pg_dump ... > file` in Windows PowerShell. It damages Urdu text.
- Never edit a released migration in `bff/src/db/migrations.ts`; add a new one.
- Never commit `.env`, API keys or backups.

## Test data

`cd bff && npm run demo` runs the sales app with invented data, without Docker or
Twenty (`bff/demo/`). Use it on the office PC, which is too short of memory for
Twenty. When adding a feature, add test data for it there.

## Checks

```bash
cd bff && npm run typecheck && npm test      # needs bff-db, see bff/README.md
cd mobile && npm run build && npm test
cd twenty-app && yarn typecheck && yarn lint && yarn test   # in WSL
```

The BFF tests use a fake Twenty (`bff/test/support.ts`). After changing
`twenty.client.ts`, also try it against a real Twenty.
