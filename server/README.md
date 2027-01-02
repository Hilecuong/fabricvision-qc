# Persistent staff shifts

This optional mode is separate from the public WebRTC demo. A staff shift starts with 40 sample bundles at fabric QC. It uses server timestamps, stores the badge and role for every action, and reads the selected shift every 2.5 seconds while the page is visible. View older shifts with the shift selector. Closing a shift locks its cards and keeps the journal.

## Enable on a dedicated Supabase project

1. Run [shifts.sql](shifts.sql) once in the SQL editor. Keep the private schema `fv` out of the API's exposed schemas. Run [camera.sql](camera.sql) afterwards to add camera evidence. On existing deployments run **only camera.sql**. It adds a nullable JSON column and an authenticated RPC that calls the existing shift function inside the same transaction. Check for `FabricVision AI ready`. A scan reads the shift ID and bundle from the label after staff authentication. The server records the decision time. Camera time is client supplied. Prior local-only records are not uploaded.
2. Create verified accounts in Supabase Auth. Use personal credentials and disable open sign-ups for a staff deployment. Assign the first verified supervisor by replacing the placeholder UUID below with their Auth user ID. Verify exactly one row is returned.

```sql
insert into fv.staff(id,badge,role)
select id,'ADMIN01','admin' from auth.users
where id='00000000-0000-0000-0000-000000000000' and email_confirmed_at is not null
returning badge,role;
```

3. Set `window.FV_STAFF = {url:"https://PROJECT_REF.supabase.co",key:"PUBLISHABLE_KEY"};` in `modules/bundles/staff-config.js`. Use only the public publishable key. GitHub Pages loads this tracked file directly. For a separate deployment, use the adjacent staff-config.example.js as a template. Keep administrator keys, passwords, employee email addresses and database credentials out of the repository.
4. Open Bundle tracking → Staff sign in. Sign in as supervisor. Open a shift, then assign roles using the verified email and a unique badge. Reuse the same badge to change or disable access. Only a database administrator can promote another supervisor.
5. On other devices sign in to the same project and select the same shift. Use the scanner inside the staff page or enter B003. Close the first device, record OK on the QC device, then send and receive from the operator device. Check the viewer's history. Test with demo accounts before real use.

| Role | Access |
|---|---|
| admin | Open/close shifts, manage non-admin roles, all actions |
| qc | Pass, hold, release and reject rechecks |
| operator | Send, receive, finish and record rework |
| viewer | Read shifts and history |
| disabled | Denied at the next server request |

Accounts share one site's shifts. There is no station-specific restriction. The browser keeps the sign-in token in memory and requests a fresh login after expiry or reload. Configure backups and retention in the hosting project before using real data. The public demo and its past events are never imported automatically.

## Local verification

Install `@electric-sql/pglite@0.6.4` and `playwright` in a development directory, set NODE_PATH to its node_modules directory and CHROME_PATH to Chrome. Run `node tests/shift-db.cjs` and `node tests/staff-ui.cjs` from the repo. The tests execute the migration locally and substitute the identity provider. They do not verify the hosted Auth service.
