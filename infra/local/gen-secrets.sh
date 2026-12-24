#!/usr/bin/env bash
# Creates infra/local/.env from .env.example with freshly generated secrets.
# Refuses to overwrite an existing .env.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

if [[ -e .env ]]; then
  echo ".env already exists - not overwriting." >&2
  exit 1
fi

pg_password="$(openssl rand -hex 32)"
encryption_key="$(openssl rand -base64 32)"

# base64 can contain '/', so use '|' as the sed delimiter.
sed \
  -e "s|^PG_DATABASE_PASSWORD=__GENERATED__|PG_DATABASE_PASSWORD=${pg_password}|" \
  -e "s|^ENCRYPTION_KEY=__GENERATED__|ENCRYPTION_KEY=${encryption_key}|" \
  .env.example > .env

echo "Created infra/local/.env - back up ENCRYPTION_KEY somewhere safe."
