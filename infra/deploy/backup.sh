#!/usr/bin/env bash
# Runs in the backup container: both databases and Twenty's uploaded files,
# every night at 02:00. "backup.sh once" makes one now.
set -uo pipefail
umask 077

backup() {
  local stamp failed=0
  stamp="$(date +%Y%m%d-%H%M%S)"
  # Written under another name first, so a half-finished file is never mistaken
  # for a backup.
  save() { # name, command...
    local file="/backups/$1"
    shift
    if "$@" > "$file.part" && [[ -s "$file.part" ]]; then mv "$file.part" "$file" && echo "saved $file"
    else rm -f "$file.part"; echo "FAILED $file" >&2; failed=1; fi
  }
  save "twenty-$stamp.dump" pg_dump -Fc "$TWENTY_DB"
  # The sales app's database exists only once the app has been started.
  if pg_isready -q -d "$BFF_DB"; then save "bff-$stamp.dump" pg_dump -Fc "$BFF_DB"
  else echo "SKIPPED the sales app's database: not running" >&2; fi
  save "files-$stamp.tar.gz" tar -C /files -czf - .
  # Old backups are removed only after a good new one.
  if [[ $failed == 0 ]]; then
    find /backups -type f \( -name '*.dump' -o -name '*.tar.gz' \) -mtime "+$KEEP_DAYS" -delete
  fi
  return $failed
}

if [[ "${1:-}" == once ]]; then backup; exit; fi
trap 'exit 0' TERM
while true; do
  next="$(date -d '02:00' +%s)"
  (( next > $(date +%s) )) || next="$(date -d 'tomorrow 02:00' +%s)"
  sleep $(( next - $(date +%s) )) &
  wait $!
  backup || true
done
