# twenty-app

Our real estate configuration for Twenty, as code: custom objects, fields on
standard objects, views, sidebar and roles. Built with `twenty-sdk` /
`twenty` CLI **2.75.0** (pinned to the server `TAG`).

This project **is the workspace's Custom application**, not a separately
registered app. Twenty only lets the Custom application ship roles that people
can be assigned to and row-level rules.

## What it defines

| Area | Contents |
|---|---|
| Objects | Project, Tower, Unit, Site Visit, Booking (`src/objects/`) |
| Opportunity fields | pipelineStage, leadSource, campaign, metaLeadId, budget, interestedUnitType, interestedProject, temperature, nextFollowUpAt, lastContactedAt, lostReason, plus siteVisits / bookings lists (`src/fields/`) |
| Person fields | whatsappOptIn, optInSource, plus siteVisits / bookings lists |
| WorkspaceMember | assignedSiteVisits (inverse of Site Visit's assignedAgent) |
| Views | Pipeline board, Follow-ups due, Hot leads, Lost leads, Available units, Inventory board, Upcoming visits, Visit calendar, Active bookings, All projects (`src/views/`) |
| Sidebar | Sales, Inventory, Activity folders (`src/navigation-menu-items/`) |
| Roles | Sales Agent, Sales Manager, Inventory Manager, BFF Service (`src/roles/`) |

Notes:
- The assigned agent on an Opportunity is Twenty's built-in **Owner** field.
- Twenty's built-in Opportunity **Stage** field is untouched and hidden from our
  views. Our pipeline is **Pipeline stage**. Hide Stage in the default "All
  Opportunities" view by hand if it confuses people.
- Amounts are CURRENCY fields that default to PKR (stored as `amountMicros`,
  i.e. rupees × 1,000,000).

## Identifiers

- `src/constants/ids.ts`: every stable universal identifier (UUID v4).
  **Never change or regenerate an ID that has been deployed.** Twenty matches
  metadata by ID, so a new ID creates a new entity and orphans the old one with
  its data. To add an entity, append a new key with a fresh UUID v4.
- `src/constants/workspace.local.json`: **workspace-specific, git-ignored.**
  It holds the Custom application ID and its application-role ID, which differ
  in every workspace. Written by `yarn link-workspace` (a read-only metadata
  query). Template: `workspace.local.example.json`.
- Base fields of our objects (for example `name`) get IDs derived from the
  application ID (`getFieldUniversalIdentifier`), so they too differ per
  workspace. This is expected.

## Requirements

- **Build on Linux or macOS.** The CLI does not build apps on Windows; use WSL 2.
  Builds over `/mnt/d` take minutes. Mirroring the folder into the WSL
  filesystem (for example with `rsync`, excluding `node_modules`) takes seconds.
- Node 24.5+ (`.nvmrc`), Yarn 4 (`corepack enable`), and the CLI:
  `npm install -g twenty@2.75.0`.
- The server needs `LOGIC_FUNCTION_TYPE=LOCAL` (set in
  `infra/local/docker-compose.yml`) for workflow code steps. This app itself
  has no logic functions.

## First deploy to a new workspace (once per workspace)

Do this for every new workspace (local, staging, production) before its first
deploy.

1. **Back up** the database (see Rollback).
2. **Sign in** (browser; the human does this):
   `twenty auth login --url <server-url> --name <remote> --use`
3. **Pull once** into an empty scratch folder outside the repo, and read it.
   This shows what the workspace's Custom application already owns (default
   roles, views, workflows, its `package.json` dependencies):
   `twenty app pull --path ~/scratch/<remote>-custom-app --yes --verbose`
   Do not copy pulled files into this repo; they contain workspace-specific IDs.
4. **Check the dependencies.** Our `package.json` `dependencies` mirror the
   Custom application's standard package set, because applying replaces the
   app's `package.json` and existing workflow code steps `require()` those
   packages (for example `psl`). If the pulled `package.json` lists different
   packages, update ours first.
5. **Link**: `yarn link-workspace --remote <remote>`.
6. **Preview**: `twenty app plan --remote <remote>`. Expect only additions. Stop
   if it shows anything changed or destroyed that you did not intend.
7. **Apply**: `twenty app apply --remote <remote>`.
8. **Assign roles** to people in Settings → Roles (or Settings → Members).
   Roles defined here are never auto-assigned.

### What does NOT carry over to a new workspace

Only what is in `src/` is deployed. These must be recreated or migrated
separately:

- Records (people, opportunities, units, …) and files
- Users / workspace members and their role assignments
- Marketplace apps (for example Meta Lead Sync, WhatsApp, Click to Call), their
  installation, app variables and secrets
- API keys, webhooks, connected accounts / connections (email, calendar)
- Workflows, views, fields, roles or anything else created by hand in Settings
  or in the UI (including personal saved filters)
- Workspace settings: name, logo, domain, default role, sidebar changes made by
  hand

## Everyday commands (inside `twenty-app/`, in WSL)

```bash
yarn install
yarn typecheck && yarn lint && yarn test   # unit tests only; no server needed
twenty app build                           # local build, uploads nothing
twenty app plan                            # read-only preview against the remote
twenty app apply                           # deploy (back up first)
twenty app dev                             # watch and sync on every change
```

`apply` is idempotent: re-running it with unchanged source reports
"No changes".

**Never run `twenty app apply --prune` / `plan --prune` on this app.** The
Custom application also owns entities that are not in this repo (default
Member role, default views, workflows). Pruning would delete them. To remove
one of *our* entities, delete it in the UI or ask first.

**Never run `twenty app uninstall`.** It deletes the app's objects, fields and
all their data.

## Rollback

Backups are plain `pg_dump` files in `infra/local/` (`*.sql`, git-ignored).
Take one before every apply:

```powershell
cd infra\local
docker compose exec -T db pg_dump -U postgres -d default > backup-YYYYMMDD-HHMM-pre-apply.sql
```

Restore. This replaces the whole database, including records created since the
backup:

```powershell
cd infra\local
docker compose stop server worker
docker compose exec -T db psql -U postgres -c 'DROP DATABASE "default" WITH (FORCE);' -c 'CREATE DATABASE "default";'
Get-Content .\backup-YYYYMMDD-HHMM-pre-apply.sql -Raw | docker compose exec -T db psql -U postgres -d default
docker compose start server worker
```

For a code-only mistake (a wrong label or view), fix the source and apply
again instead of restoring.

## Roles and row-level visibility

| Role | Access |
|---|---|
| Sales Agent | Read everything. Create/edit People, Opportunities, Site Visits, Tasks, Notes (+ task/note targets, attachments). Inventory and Bookings read-only. No delete, no settings. |
| Sales Manager | Read everything. Create/edit/soft-delete all sales and inventory objects and Companies, except Bookings (read-only). No permanent delete, no settings. |
| Inventory Manager | Read everything. Create/edit/soft-delete Projects, Towers, Units. No settings. |
| BFF Service | For the sales app's API key, not for people. Read everything. Create/edit Bookings, People and Site Visits, edit Opportunities and Units. No delete, no settings. |

Bookings are read-only for people because they are made, confirmed and cancelled
in the sales app, which guarantees a unit is never booked twice (`bff/`). Admins
can still edit them in Twenty; they should not.

Sales Agent declares row-level rules: Opportunity where Owner = me, and
Site Visit where Assigned agent = me (`RESTRICT_AGENTS_TO_OWN_RECORDS` in
`src/roles/sales-agent.role.ts`).

Tested on the local instance (2.75.0) with two test users:
- **Reads are enforced.** The agent sees only its own opportunities and site visits.
- **Writes are enforced in the normal UI.** The agent cannot edit or delete
  units.
- **Writes were NOT enforced for an agent signed in through the CLI**
  (`twenty auth login`, an app login on the user's behalf). The agent could
  edit other people's opportunities and edit or delete units. Don't rely on
  user-delegated app logins for permissions, for example in the BFF: enforce
  writes there yourself or use an API key with a restricted role.
- Role changes can take a moment to apply.

## Kanban columns

Twenty does not create kanban columns for views synced from code, so each
kanban view declares `groups` (one per select option, IDs in
`VIEW_GROUPS`). When you add a select option that should appear as a column,
add a column ID too.
