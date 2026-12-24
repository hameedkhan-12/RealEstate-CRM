# RealEstate CRM

An owned CRM for our real estate sales team, built on top of [Twenty](https://github.com/twentyhq/twenty) (self-hosted, unmodified) and extended through its supported interfaces. We never fork or patch Twenty's core.

## Repository layout

```
.
├─ twenty-app/      Twenty SDK app: custom objects, logic functions, front components   (next PR)
├─ bff/             Backend-for-frontend API for the sales app (NestJS)                 (later)
├─ mobile/          Mobile-first sales app (PWA or React Native)                        (later)
├─ domain-service/  Only if Twenty cannot do safe unit holds/bookings (decide in spike)
├─ infra/
│  └─ local/        Docker Compose + env for running Twenty locally
└─ docs/            Architecture notes
```

Hosting is intentionally undecided. Everything in `infra/local` is plain Docker Compose and runs on any VPS or cloud. A `deploy/` folder will be added once a host is chosen.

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

1. Scaffold and local setup (this PR)
2. Real estate data model in `twenty-app/` (Project, Tower, Unit, Site Visit, Booking, ...)
3. Spike: permissions, one lead source, one front component, backup and restore
4. BFF and mobile app MVP
5. Data migration from the current CRM and cutover
