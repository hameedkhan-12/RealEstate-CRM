# RealEstate CRM

An owned CRM for our real estate sales team, built on top of [Twenty](https://github.com/twentyhq/twenty) (self-hosted, unmodified) and extended through its supported interfaces. We never fork or patch Twenty's core.

## Repository layout

```
.
├─ twenty-app/      Twenty configuration as code (workspace Custom application)
├─ bff/             Backend-for-frontend API for the sales app (NestJS)
├─ mobile/          Sales app for phones (installable web app)
├─ infra/
│  ├─ local/        Docker Compose + env for running Twenty locally
│  └─ deploy/       The same on a server: https, backups
└─ docs/            Architecture notes
```

Hosting is undecided, so everything is plain Docker Compose and runs on any VPS or cloud: see [infra/deploy](infra/deploy/README.md).

## What the sales app does

- **Home:** follow-ups due, today's visits, bookings to approve, overdue payments; team numbers for managers
- **Units:** search, share on WhatsApp, hold, book. A unit can never be booked twice
- **Bookings:** manager approval, payment plans, payments received
- **Leads:** add with duplicate check, call log, budget and interests, assign to an agent
- **Site visits:** schedule, reschedule, record the result
- **On the phone:** notifications, reading without signal, two-factor sign-in

## The .env files

None of them is in Git. Each has an `.env.example` beside it.

| File | For | You fill in |
|---|---|---|
| none | Demo with test data | Nothing |
| `infra/local/.env` | Running on your PC | Only the Twenty API key; `sales-app.ps1 start` asks for it |
| `infra/deploy/.env` | A real server | Two domain names and the Twenty API key |
| `bff/.env` | Developing the server code only | The Twenty API key |

## Git branches

**Current work is in `feat/site-visits`.** It is not in `main` yet.

| Branch | What it is | Use it? |
|---|---|---|
| `main` | Finished, merged work: local setup and the Twenty data model | Start new branches here, once the current work is merged |
| `feat/site-visits` | The sales app: units, holds, bookings, leads, site visits | **Yes, continue here** |
| `feat/safe-unit-booking` | An earlier part of the sales app | No, `feat/site-visits` includes all of it |
| `feat/real-estate-model` | Twenty data model | No, merged into `main` |
| `feat/initial-scaffold` | First local setup | No, merged; its last startup fix is in `feat/site-visits` |

Continue on another PC, in the project folder:

```bash
git status                    # commit any changes listed here first
git fetch
git switch feat/site-visits
git pull
```

Then follow [docs/HANDOFF.md](docs/HANDOFF.md). Before leaving a PC, commit and `git push`.

When everything in the handoff is tested, open a pull request from `feat/site-visits` to `main` and merge it. Then update this section.

## How the pieces fit

See [docs/architecture.md](docs/architecture.md).

## Run Twenty locally

Prerequisites: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/macOS) or Docker Engine + Compose plugin (Linux), with at least 2 GB of RAM available to Docker.

### Windows (PowerShell)

```powershell
cd infra\local
.\gen-secrets.ps1          # creates .env with generated secrets
docker compose up -d
docker compose ps          # wait until server shows "healthy"
```

If PowerShell blocks the script, run it once with:
`powershell -ExecutionPolicy Bypass -File .\gen-secrets.ps1`

### macOS / Linux / WSL

```bash
cd infra/local
./gen-secrets.sh
docker compose up -d
docker compose ps
```

Then open <http://localhost:3000> and create the first workspace and admin user.

### Try the sales app with test data

Needs only [Node.js](https://nodejs.org) 24.5 or newer, not Docker or Twenty, so it suits a PC short of memory:

```powershell
cd mobile; npm install; cd ..\bff; npm install   # first time, and after updates
npm run demo                                     # from bff
```

Open <http://localhost:4000>. The password for every account is `demo1234`:

| Email | Role |
|---|---|
| `ali@demo.test`, `sara@demo.test` | Sales agent |
| `manager@demo.test` | Sales manager |

There are 3 projects, 39 units, 13 leads with call notes, 7 site visits, holds, bookings and a payment plan with an overdue installment. All of it is invented; don't call the phone numbers. Stop with Ctrl+C. **Changes are not kept:** each start brings the same test data back, with fresh dates. It never touches the real Twenty.

### Run the sales app

See [bff/README.md](bff/README.md#first-run).

### Everyday commands

```bash
docker compose logs -f server worker   # follow logs
docker compose stop                    # stop, keep data
docker compose down                    # remove containers, keep data volumes
docker compose down -v                 # DANGER: also deletes the database volume
```

## Versions and upgrades

- The Twenty version is pinned in `infra/local/.env` as `TAG` (full release tag, for example `v2.75.0`). Do not use `latest`.
- To upgrade: read the release notes, back up the database, bump `TAG`, then `docker compose pull && docker compose up -d`. Always try the upgrade on a throwaway copy first.
- `infra/local/docker-compose.yml` is derived from [Twenty's official compose file](https://github.com/twentyhq/twenty/blob/main/packages/twenty-docker/docker-compose.yml). Re-diff it against upstream when you change `TAG`.

## Secrets

- `infra/local/.env` is git-ignored. Never commit it.
- `ENCRYPTION_KEY` protects secrets stored inside Twenty. If you lose it, those secrets are unrecoverable. Back it up in a password manager as soon as the instance holds real data.

## Licensing note

Twenty's community code is AGPL-3.0, and some features carry separate Enterprise terms. Keeping our work in this repo (apps, BFF, mobile) and running Twenty unmodified avoids most obligations, but confirm the position with the company before launch.

## Roadmap

1. Done: local setup, real estate data model, sales app
2. Next: deploy to the real workspace and test ([docs/HANDOFF.md](docs/HANDOFF.md))
3. Choose a server and go live ([infra/deploy](infra/deploy/README.md))
4. Connect lead sources (Meta ads, website) and WhatsApp in Twenty
5. Move data from the current CRM
