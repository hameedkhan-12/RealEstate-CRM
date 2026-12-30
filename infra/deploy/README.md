# Going live on a server

Runs Twenty and the sales app with https and nightly backups. Works on any Linux
server with Docker: at least 2 CPUs, 4 GB of memory and 40 GB of disk.

**Not yet tried on a real server.** The settings and scripts were checked on a PC.

## First time

1. Point two domain names at the server's IP address (DNS "A" records), for example
   `crm.` and `sales.` plus your domain. Open ports 80 and 443, and no others except SSH.
2. On the server: install Docker, clone this repository, then:
   ```bash
   cd infra/deploy
   bash deploy.sh init
   nano .env          # set CRM_DOMAIN and APP_DOMAIN
   bash deploy.sh up  # starts Twenty
   ```
3. Copy `.env` to a password manager. Without its `ENCRYPTION_KEY`, secrets stored
   in Twenty cannot be recovered.
4. **At once**, open the CRM address and create the workspace and admin account.
   Until you do, anyone who finds the address could.
5. Deploy `twenty-app` to it: see "First deploy to a new workspace" in
   [twenty-app/README.md](../../twenty-app/README.md).
6. In Twenty: Settings → API keys, role **BFF Service**. Put the key in `.env` as
   `TWENTY_API_KEY`.
7. `bash deploy.sh up` again. It checks the key and starts the sales app.

Data from your PC's Twenty does not move by itself.

## Afterwards

| To | Run |
|---|---|
| Update after changes in Git | `git pull`, then `bash deploy.sh backup`, then `bash deploy.sh up` |
| Back up now | `bash deploy.sh backup` |
| See what the sales app says | `bash deploy.sh compose logs bff` |
| See why https fails | `bash deploy.sh compose logs caddy` |

## Backups

Every night at 02:00 in `infra/deploy/backups`: both databases and Twenty's files,
kept for 14 days (`BACKUP_KEEP_DAYS`). **They are on the same server**, so also copy
the folder somewhere else regularly.

To put a database back (this replaces its current data; make a backup first).
For the sales app use `bff`, `bff-db`, `bff`, `bff` in place of
`server worker`, `db`, `postgres`, `default`:

```bash
bash deploy.sh compose stop server worker
bash deploy.sh compose cp backups/twenty-<date>.dump db:/tmp/restore.dump
bash deploy.sh compose exec db sh -c 'dropdb -U postgres --force default &&
  createdb -U postgres default &&
  pg_restore -U postgres -d default --exit-on-error /tmp/restore.dump'
bash deploy.sh up
```
