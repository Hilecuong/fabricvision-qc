# Factory Operations v2

Open **Bundle tracking → Factory Operations** over HTTPS. **Try a sample shift** runs entirely in this tab with eight fictional bundles. It never sends decisions to the server. Only B001 is interactive. Reset or reload to discard changes. Staff records require sign-in. The page reuses the existing public staff configuration and Supabase email/password login. It keeps the access token in memory. Reload or expiry requires sign-in. Sign out clears local state and requests local-session logout. Do not put service credentials in the browser.

## Database boundary

Review [operations.sql](operations.sql) on a disposable project with [shifts.sql](shifts.sql) already present. Run once as a trusted migration owner. Keep both private schemas out of the Data API. Only public.fv_operations and a read-only change signal are needed. Never publish the private tables. If supabase_realtime exists as an explicit publication the migration adds public.fv2_signal. Check publication membership and Realtime permissions in staging. Without a subscription, visible clients still poll every five seconds. Changes in assignments and administrative imports are picked up on reads. Refresh re-lists shifts. Sign in again if necessary.

The [rollback](operations.rollback.sql) drops only the new RPC, signal, helper and private v2 tables and schema. Dropping the signal also removes its publication membership. Archive v2 first. Rollback permanently removes v2 records. It does not alter fv, fv_shift or auth.users.

- Legacy open still creates 40 simulated cards. Its numeric shifts, RPC and WebRTC/local demos are separate from v2 UUIDs. No backfill or default v2 membership exists.
- Private tables deny direct client access through revoked grants and RLS without permissive policies. Security-definer functions use an empty search path. Authenticated signal reads use assignment RLS. Signals contain a shift UUID and counter only.
- Each request checks the current staff identity and a matching per-shift role assignment. Even admins need an assignment. A disabled or mismatched role loses access on the next request. Delete the assignment for permanent revocation. Restoring the matching staff role can reactivate an existing assignment.
- Station −1 is a read-only shift observer. Stations 0 Fabric QC and 4 Final QC require qc. Stations 1 Cutting, 2 Printing, 3 Sewing and 5 Packing require operator. An admin can be assigned any single station. Workers see only bundles currently at their station and the complete trail of those bundles, including prior badges. One assignment per person per shift. No lot-level ACL or multi-tenant separation within a shift.
- A move locks staff, assignment and shift for shared reads and locks the matching card for update. It checks shift, current station, role, version, state, action and reason. Card, event and signal commit together. Reload history before retrying a failed or ambiguous write. No offline queue.
- Pass or release advances a QC card. Hold requires a reason. Recheck records that QC is reassessing a held card. It does not establish that repair work was performed. A repeat hold is allowed. Finish advances other stages and closes the bundle at packing. There is no separate send/receive handshake.

## Provisioning

Shift creation, assignment, lot intake and closure are trusted database operations outside the browser. Use a transaction and bound parameters in a trusted provisioning client. The following statements illustrate the inputs, with parameter numbering local to each statement.

```sql
insert into fv2.shifts(name,source) values ($1,$2) returning id;
insert into fv2.assignments(shift,person,station,assigned_role)
 select $1,id,$3,role from fv.staff where id=$2 and role <> 'disabled';
insert into fv2.cards(shift,lot,code) values ($1,$2,$3) returning id;
update fv2.shifts set closed=clock_timestamp() where id=$1 and closed is null;
```

Check affected counts. Use uppercase letters, digits, underscore or hyphen for names, lot and bundle codes (1–40 characters). Load only new work at Fabric QC. Do not edit state, history or provenance during a shift. Use a separate shift per origin. The default is **unknown**. Use **demo** for exercises and **operator-entered** for manually entered records. No label certifies production provenance. Nothing is generated when a v2 shift opens.

## Reading the dashboard

Choose a shift and optionally a lot. The scope line identifies origin, scope and snapshot time. A worker's dashboard is a snapshot of cards currently at that station, including their earlier decisions. Use an observer assignment for whole-shift reporting. Worker mode defaults on for station assignments. Select a bundle and use the large action buttons. Selecting an Andon alert opens its QR and chronological history. A phone camera can open the QR URL. It contains shift and card IDs only and still requires authorization. Use the selector if a camera is unavailable.

- **WIP** counts unfinished bundles, including holds and rechecks. There are no piece quantities.
- **FPY** is the percentage of first QC decisions that passed, one opportunity per bundle per QC gate. A bundle can contribute twice. Release after a hold does not erase the failure. A dash means no first decisions.
- **NG** counts hold events, including repeat failures. Pareto groups these by reason, descending by count. Bars show the share of NG and Σ is cumulative percentage.
- **Idle** counts unfinished bundles strictly over 30 minutes since creation or last move, measured at server time or shift closure. Breaks are included. Andon lists held or idle bundles once each. Alerts are derived, with no separate acknowledgment workflow.
- Empty scopes show no records. Failed reads clear the dashboard until recovery. Reports use the selected snapshot. Excel uses the existing XLSX writer and includes summary, inventory, events and Pareto. Print / PDF uses the browser print dialog and includes a printable ledger. Exports include badges. Protect downloaded files.

Realtime uses a native WebSocket for Postgres Changes and fetches an authorized snapshot on invalidation. Polling also advances idle thresholds. The snapshot includes full matching history, without pagination. Benchmark payload size and policy performance before scaling. Test hosted Auth, RLS, publication delivery, reconnects, concurrent devices and backup recovery on staging before operational use.

## Local checks

Use Node 22+, existing Playwright with CHROME_PATH set to Chrome and PGlite as described in [staff verification](README.md). Set NODE_PATH if dependencies are external. Run from repository root.

```sh
node --test tests/operations.test.cjs
node tests/operations-db.cjs
node tests/operations-ui.cjs
node tests/shift-db.cjs
```

The new database tests use disposable PGlite, synthetic users and a local publication. The UI suite intercepts configuration, Auth, RPC transport and WebSockets, and executes SQL locally. It tests browser PDF rendering and XLSX contents. It does not use hosted credentials or exercise a physical QR camera. For hosted checks only, tests/operations-live.cjs expects FV_TEST_FILE pointing outside the repository to a JSON fixture with shift (TEST- prefix), sid (shift UUID) and accounts (qc, operator and viewer, each with email and password). Use a fresh demo shift with B001 at Fabric QC, operator at Cutting and a read-only observer. The test writes four transitions. Close the shift, disable the test users and discard the fixture afterwards.
