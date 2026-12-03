# Siebel setup

Recon is the first view on **BSPRE Elasticsearch Job Admin Screen**, before the existing Job Runs and Bulk Jobs views. It is content under that view tab. The physical renderer hides the applet placeholder and shows the React host in its place.

Copy these files to `scripts/siebel/custom/` on the Siebel server before the manifest steps:

- `BloomspireSearchReconPR.js`
- `bspre-recon-bundle.js` (the file written to `dist/` by `npm run build`)

The renderer define name is `siebel/custom/BloomspireSearchReconPR`. The bundle URL it requests is `/siebel/scripts/siebel/custom/bspre-recon-bundle.js`.

## Applet

The SIF already provides the host applet `BSPRE Elasticsearch Recon Applet` (`CSSFrame` on `BSPRE Elasticsearch User`, search spec `Id = LoginId()`). No placeholder business component is needed. The renderer replaces the applet contents.

The applet div id Siebel generates is `#s_<GetFullId>_div`. The renderer inserts the host after that div.

## View

- Name: `BSPRE Elasticsearch Recon View`
- Title / viewbar text: `Recon`
- Business object: the same one used by the other views on BSPRE Elasticsearch Job Admin Screen
- Web template: a standard view template with one applet
- Applet: `BSPRE Elasticsearch Recon Applet`

## Screen

On the screen `BSPRE Elasticsearch Job Admin Screen`, add a screen view:

- View: `BSPRE Elasticsearch Recon View`
- Menu text and viewbar text: `Recon`
- Sequence: lower than the Job Runs and Bulk Jobs screen views, so the tab is first
- Display in page: checked, same as the other views on that screen
- Display in site map: checked if those views are in the site map

Type, parent category, and sequence should otherwise match the existing views on that screen. Confirm the sequence numbers already used by Job Runs and Bulk Jobs before saving. See [open questions](OPEN_QUESTIONS.md).

## Manifest Administration

1. Log in as an administrator.
2. Go to Administration - Application, Manifest Files.
3. Add `siebel/custom/bspre-recon-bundle.js`.
4. Add `siebel/custom/BloomspireSearchReconPR.js`.
5. Go to Manifest Administration.
6. Create a UI object:
   - Type: Applet
   - Usage type: Physical Renderer
   - Name: `BSPRE Elasticsearch Recon Applet`
7. Add an object expression for Desktop.
8. Under Files, add `siebel/custom/bspre-recon-bundle.js` first, then `siebel/custom/BloomspireSearchReconPR.js`. The renderer also requests the bundle if `mount` is not registered yet. Loading the bundle first lets the UMD factory register `BloomspireSearchRecon.mount`.
9. Clear the browser cache and log in again.

## Responsibilities

Add `BSPRE Elasticsearch Recon View` to every responsibility that already shows Job Runs and Bulk Jobs on BSPRE Elasticsearch Job Admin Screen. Siebel Administrator is the usual starting point. Users without the view do not see the Recon tab.

## System preference

`BSPRE Elasticsearch Recon URL` is the only new system preference. Set it to the Elasticsearch base URL plus the alias, for example `https://<es-host>:9200/bloomspire`. Trailing slashes are trimmed. Index calls append `/_count`, `/_search`, or `/_pit?keep_alive=...` to that URL.

Recon reuses the existing Elasticsearch user and password preferences. Chunk size, PIT keep-alive, and search spec are not system preferences, and they are not columns on the run header. They live on the setup row and on the run's config snapshot.

## Setup and run config tables

`CX_ES_RCN_SETUP` is the standalone setup table, one row per business component. Admins edit it from the React Setup screen (`GetSetup`, `SaveSetup`) or from the setup list. The table is not deleted from; set Active to false to keep a business component out of new runs. When the table is empty, `GetSetup` returns the built-in defaults and `Source` `seed` without writing them. Saving persists the rows and later calls return `Source` `table`.

`CX_ES_RCN_RUN_CFG` is the read-only snapshot of the setup a run used, one row per business component, with the run id. `GetRun` returns it as `runConfig`. The React run summary shows that snapshot and does not treat it as editable. Changing setup after a run starts does not change that run.

Both tables use the same business columns: active flag, business component, business object, integration object, record type, type order, search spec (blank means every record of that business component), chunk size (default 500, valid 1 through 5000), PIT keep-alive (default `10m`, a whole number plus `s`, `m`, `h`, or `d`), ES type path and value, ES id path (default `_id`), ES updated path, Siebel name fields, and ES name paths.

The built-in defaults, used only when no setup rows are saved or none are active, are Individual / Contact, Entity / Account, and Opportunity / Opportunity. Other record types are additional setup rows. The React app does not keep its own list of record types.

## Apply the recon tables to the database (Linux, Web Tools only)

Web Tools has no Apply/DDL button, so tables are created with ddldict and ddlimp inside the Siebel server container. Run this after the SIF is imported and the workspace is compiled and delivered, because ddldict reads the delivered repository.

SSH to the Siebel host:

```bash
ssh -i <path-to-siebel-ssh-key> opc@<siebel-host-ip>
```

Open a shell in the server container (run alone; the next lines must be typed after the container prompt appears, or they run on the host):

```bash
docker exec -it ses-ENT bash
```

Load the Siebel environment (prompt should end in `/siebel/mde/siebsrvr]#`):

```bash
cd /siebel/mde/siebsrvr
source ./cfgenv.sh
```

Export the repository schema:

```bash
bin/ddldict /u SADMIN /p <sadmin-password> /c "ENT_DSN" /d SIEBEL /n "Siebel Repository" /f /tmp/schema.ctl /e y /a y /l /tmp/ddldict.log
tail -5 /tmp/ddldict.log
```

Apply it (creates only missing tables, columns, and indexes):

```bash
bin/ddlimp /u SIEBEL /p <tableowner-password> /c "ENT_DSN" /f /tmp/schema.ctl /G SSE_ROLE /e N /B SIEBEL /X SIEBEL /l /tmp/ddlimp.log
```

Check the log. Expect `Creating table` lines for CX_ES_RCN_RUN, CX_ES_RCN_CHKPT, CX_ES_RCN_FIND, CX_ES_RCN_SETUP, CX_ES_RCN_RUN_CFG and `TOTAL ERRORS : 0`:

```bash
grep -iE "creating|altering|TOTAL ERRORS" /tmp/ddlimp.log
```

Verify in SQL (SQL Developer or sqlplus):

```sql
select table_name from all_tables where owner='SIEBEL' and table_name like 'CX_ES_RCN%';
```

Exit the container:

```bash
exit
```

On the host, run `docker restart ses-ENT`:

```bash
docker restart ses-ENT
```

## After deployment

Open BSPRE Elasticsearch Job Admin Screen. The first tab is Recon. Job Runs and Bulk Jobs stay on the screen. Starting a run calls `BSPRE Elasticsearch Recon`. Until that service is deployed, build the bundle with `BSPRE_RECON_API=mock` only for a local demo. A production bundle should use the default Siebel client.
