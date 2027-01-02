# Handoff: sales app, 2 January 2027

Written on the office PC for the Claude Code session on the home PC, where the
real Twenty workspace is. Delete this file, and its mention in `CLAUDE.md`, once
everything below is tested.

## State

All the work is in `main`, including the parts listed below as not tested yet.

`sales-app.ps1 start` checks the key's permissions and every field the app needs
before starting. Twenty answers empty, not an error, for fields that don't exist, so
trust that check rather than a screen that merely loads.

The sales app is feature complete; the main `README.md` lists what it does. Try it
with test data first: `cd bff`, `npm run demo`.

## Do next, on the home PC

The user does the sign-ins and creates the API key. **Ask before step 3**: it
changes the real workspace.

1. In `infra\local`, with Twenty running:
   `powershell -ExecutionPolicy Bypass -File .\sales-app.ps1 backup`
2. In WSL, in `twenty-app`: `twenty app plan`. Expected: the new **BFF Service**
   role (it may now also write notes), and Sales Agent and Sales Manager losing
   write access to bookings.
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
   - On a PC: drag a lead to another stage in Leads → Pipeline. The stage changes in
     Twenty.
   - Agent: log a call on a lead. The note appears on the opportunity in Twenty, and
     **Last contacted** is set.
   - Manager: give the lead to another agent. **Owner** changes in Twenty.
   - Manager: make a payment plan on the confirmed booking and record a payment.
   - On this PC, turn on notifications from Home as an agent, then assign that agent
     a lead from another browser signed in as manager.
   - Open it on a phone on the same Wi-Fi. Notifications and offline reading don't
     work there without https.
7. When all of it works, delete this file as described at the top.

## Not tested yet

- `twenty app plan` / `apply` for this version. The office PC ran out of memory.
- Signing in as a real Sales Agent or Sales Manager. Only an admin was tried.
- The lead's stage moving after a visit, against a real Twenty. The office test
  workspace lacked those stages; the automated tests cover it with a fake Twenty.
- Real phones, and a notification actually arriving on one. Sending is tested only
  with a stand-in for Google's and Apple's services.
- Two-factor sign-in against a real Twenty. Written from Twenty 2.75.0's own code
  and tested with a fake server.
- `infra/deploy` on a real server. The scripts and settings were checked on a PC.

## Tested on the office PC

- Automated tests: 74 in `bff`, 11 in `mobile`, 4 in `twenty-app`.
- Every screen of the new design in Chrome (phone, tablet and PC sizes, light and
  dark) with the demo data, including reading offline.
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
- Whoever adds a lead owns it. Managers can reassign it in the app.
- Payments are recorded by managers only, and are not copied to Twenty.
- The duplicate message names the agent who has the buyer.

Also check with them: older `.sql` backups made in Windows PowerShell may have
damaged Urdu text.

## Later

- Connect lead sources (Meta ads, website) and WhatsApp messages, in Twenty.
- Show payments in Twenty, if the office wants them there.
- HTTPS hosting (`infra/deploy`) is required before agents use the app for real:
  passwords are sent unencrypted until then.
