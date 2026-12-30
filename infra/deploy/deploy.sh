#!/usr/bin/env bash
# Runs Twenty and the sales app on a server. See README.md in this folder.
#   ./deploy.sh init       create .env with new passwords
#   ./deploy.sh up         start, or update after "git pull"
#   ./deploy.sh backup     save a backup now
#   ./deploy.sh compose …  any docker compose command, e.g. compose logs -f bff
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

dc() { docker compose --env-file .env -f ../local/docker-compose.yml -f docker-compose.yml --profile app "$@"; }
setting() { sed -n "s|^$1=||p" .env | tail -n 1 | tr -d '\r'; }

case "${1:-}" in
  init)
    [[ ! -e .env ]] || { echo ".env already exists - not overwriting." >&2; exit 1; }
    umask 077
    sed -e "s|^PG_DATABASE_PASSWORD=.*|PG_DATABASE_PASSWORD=$(openssl rand -hex 32)|" \
        -e "s|^BFF_DB_PASSWORD=.*|BFF_DB_PASSWORD=$(openssl rand -hex 32)|" \
        -e "s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=$(openssl rand -base64 32)|" .env.example > .env
    echo "Created infra/deploy/.env. Now set CRM_DOMAIN and APP_DOMAIN in it."
    ;;
  up)
    [[ -e .env ]] || { echo "Run ./deploy.sh init first." >&2; exit 1; }
    for name in CRM_DOMAIN APP_DOMAIN; do
      case "$(setting $name)" in ''|*example.com) echo "Set $name in infra/deploy/.env first." >&2; exit 1;; esac
    done
    mkdir -p backups && chmod 700 backups
    if [[ -z "$(setting TWENTY_API_KEY)" ]]; then
      dc up -d caddy server worker backup
      echo "Twenty is starting at $(setting SERVER_URL | sed "s|\${CRM_DOMAIN}|$(setting CRM_DOMAIN)|")"
      echo "Next: steps 4 to 6 in README.md, then run ./deploy.sh up again."
      exit
    fi
    dc build bff
    if [[ -z "$(setting VAPID_PUBLIC_KEY)" ]]; then
      keys="$(dc run --rm --no-deps -T bff node dist/vapid.js | grep '^VAPID_')"
      sed -i -e '/^VAPID_PUBLIC_KEY=/d' -e '/^VAPID_PRIVATE_KEY=/d' .env
      printf '%s\n' "$keys" >> .env
    fi
    dc up -d --wait server
    dc run --rm --no-deps -T bff node dist/check.js
    dc up -d --wait
    echo "The sales app is running at https://$(setting APP_DOMAIN)"
    ;;
  backup) dc exec -T backup bash /backup.sh once ;;
  compose) shift; dc "$@" ;;
  *) sed -n '2,7p' "$0"; exit 1 ;;
esac
