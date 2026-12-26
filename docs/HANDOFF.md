# Handoff: sales app, 26 December 2026

Written on the office PC for the Claude Code session on the home PC, where the
real Twenty workspace is. Delete this file, and its mention in `CLAUDE.md`, once
everything below is tested and merged.

## State

Branch `feat/site-visits` holds all the work and is not merged. It includes
`feat/safe-unit-booking`, which needs no pull request of its own.

Built: sign-in with Twenty accounts, unit list, holds and bookings with manager
approval, leads (list, update, add with duplicate check), site visits, and
`infra/local/sales-app.ps1` (backup, start, restore).

## Do next, on the home PC

The user does the sign-ins and creates the API key. **Ask before step 3**: it
changes the real workspace.

1. In `infra\local`, with Twenty running:
   `powershell -ExecutionPolicy Bypass -File .\sales-app.ps1 backup`
2. In WSL, in `twenty-app`: `twenty app plan`. Expected: the new **BFF Service**
   role, and Sales Agent and Sales Manager losing write access to bookings.
   **Stop if anything is deleted** or other things change.
3. `twenty app apply`
4. In Twenty: Settings → API keys → new key with the role **BFF Service**.
5. `powershell -ExecutionPolicy Bypass -File .\sales-app.ps1 start`. It asks for
   the key, so the user runs this in their own terminal.
6. Test at <http://localhost:4000>:
   - Agent: hold a unit and book it. A second agent is refused the same unit.
   - Manager: confirm the booking. Booking and unit status appear in Twenty.
   - Agent: add a lead; adding the same phone number again is refused.
   - Agent: schedule a visit from the lead and record its result. The lead's stage
     moves to "Site visit scheduled", then "Site visit done".
   - Open it on a phone on the same Wi-Fi.
7. When all of it works, open a pull request to `main`. The user merges.

## Not tested yet

- `twenty app plan` / `apply` for this version. The office PC ran out of memory.
- Signing in as a real Sales Agent or Sales Manager. Only an admin was tried.
- The lead's stage moving after a visit, against a real Twenty. The office test
  workspace lacked those stages; the automated tests cover it with a fake Twenty.
- Real phones.

## Tested on the office PC

- Automated tests: 52 in `bff`, 4 in `mobile`, 4 in `twenty-app`.
- Against a real Twenty 2.75.0 whose fields were made by hand: every read and
  write the BFF makes, using a key with the BFF Service permissions.
- The built Docker image: add lead, duplicate refused, hold, book, confirm, copied
  to Twenty.
- `sales-app.ps1` backup, start and restore.

## If something fails

| Symptom | Likely cause |
|---|---|
| `FAIL write ...` during start | Key has the wrong role, or step 3 was skipped |
| "Your Twenty role has no access" | The person needs the Sales Agent, Sales Manager or Admin role |
| "stage was not updated" after a visit | See the warning in the BFF log for the reason |
| "Updating the CRM…" never goes away | Copying to Twenty fails; the BFF log says why |

BFF log: `docker compose --profile app logs bff`

## Open questions for the user

Defaults chosen without confirmation:

- Holds last 24 hours, at most 3 per agent (`.env`). Managers confirm bookings.
- Whoever adds a lead owns it. Reassigning is done in Twenty.
- The duplicate message names the agent who has the buyer.

Also check with them: older `.sql` backups made in Windows PowerShell may have
damaged Urdu text.

## Later

Follow-up reminders, assigning leads in the app, offline use, two-factor sign-in.
HTTPS hosting is required before agents use it for real: passwords are sent
unencrypted until then.
