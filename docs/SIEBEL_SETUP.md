# Siebel setup

Siebel Web Tools and client admin for the recon feature. Follow [Deployment](DEPLOYMENT.md) for the full order. The React build, file copy, and manifest are in [Frontend deploy](FRONTEND_DEPLOY.md). REST checks are in [Smoke test](SMOKE_TEST.md).

## Workspace, project, and SIF

In Siebel Web Tools, create the workspace and the project `BSPRE Elasticsearch Recon`. Import `BSPRE-Elasticsearch-Recon.sif` (28 objects). The SIF is not in this repo.

## Compile and deliver

Compile and deliver every repository object before the DDL step. ddldict reads the delivered repository.

Deliver all of these:

- tables
- business components
- links
- business objects
- the business service
- applets
- views
- the workflow

## Open the container shell first

Run `docker exec -it ses-ENT bash` alone. Wait until the container prompt appears, then type the next commands. If you paste them together, `cd` and `source` run on the host, and `bin/ddldict` fails with `No such file or directory`.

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

## Workflow

The workflow `BSPRE Run Elasticsearch Recon` imports as Completed v0. Revise it, then Publish and Activate.

## Screen views

On the screen `BSPRE Elasticsearch Job Admin Screen`, add the Recon screen view. Suggested sequence: Recon 1, Recon Setup 2, Job Runs 3, Bulk Jobs 4, Runs View 5.

Required screen view:

- View: `BSPRE Elasticsearch Recon View`
- Menu text and viewbar text: `Recon`
- Sequence: 1
- Business object: the same one used by the other views on this screen
- Web template: a standard view template with one applet
- Applet: `BSPRE Elasticsearch Recon Applet`
- Display in page: checked, same as the other views on the screen
- Display in site map: checked if those views are in the site map
- Type and parent category: match the other views on the screen

The React UI needs only this view and the host applet `BSPRE Elasticsearch Recon Applet`. The applet is a CSSFrame on `BSPRE Elasticsearch User`, with search spec `Id = LoginId()`. The SIF provides the applet. No placeholder business component is needed. The physical renderer hides the applet placeholder and shows the React host in its place. The applet div id Siebel generates is `#s_<GetFullId>_div`. The renderer inserts the host after that div.

Optional screen views:

- `BSPRE Elasticsearch Recon Setup View`, viewbar text `Recon Setup`, sequence 2
- `BSPRE Elasticsearch Recon Runs View`, sequence 5

The Run, Checkpoint, Finding, Run Cfg, and Setup list applets are optional classic Siebel admin and support views. The React app already edits setup and shows the read-only run config.

Job Runs stays at sequence 3. Bulk Jobs stays at sequence 4. Both stay on the screen.

## Responsibilities

In Administration - Application, register the views you added to the screen. Add them to the same responsibilities that have Job Runs. Users without `BSPRE Elasticsearch Recon View` do not see the Recon tab.

## System preference

`BSPRE Elasticsearch Recon URL` is the only new system preference. Set it to the Elasticsearch base URL plus the alias:

`https://<es-host>:9200/<alias>`

Trailing slashes are trimmed. Index calls append `/_count`, `/_search`, or `/_pit?keep_alive=...` to that URL.

Auth reuses the existing system preferences `BSPRE Elasticsearch User` and `BSPRE Elasticsearch Password`. Chunk size, PIT keep-alive, and search spec are not system preferences.

## Setup rows

Setup rows are optional. When `CX_ES_RCN_SETUP` is empty, `GetSetup` returns the three built-in defaults and Source `seed`. It does not write them. Save from the Recon Setup tab to persist the rows. Later calls return Source `table`.

`CX_ES_RCN_SETUP` is one row per business component. Admins edit it from the React Setup screen (`GetSetup`, `SaveSetup`) or from the setup list. There is no delete. Set Active to false to keep a business component out of new runs.

`CX_ES_RCN_RUN_CFG` is the read-only snapshot of the setup a run used, one row per business component, with the run id. `GetRun` returns it as `runConfig`. The React run summary shows that snapshot and does not treat it as editable. Changing setup after a run starts does not change that run.

Both tables use the same business columns: active flag, business component, business object, integration object, record type, type order, search spec (blank means every record of that business component), chunk size (default 500, valid 1 through 5000), PIT keep-alive (default `10m`, a whole number plus `s`, `m`, `h`, or `d`), ES type path and value, ES id path (default `_id`), ES updated path, Siebel name fields, and ES name paths.

The built-in defaults, used only when no setup rows are saved or none are active, are Individual / Contact, Entity / Account, and Opportunity / Opportunity. Other record types are additional setup rows. The React app does not keep its own list of record types.

## REST access

Grant REST access to the business service `BSPRE Elasticsearch Recon` and its public methods. Use the same responsibilities as `BSPRE Elasticsearch Query Index`. The methods are listed in the [business service contract](SIEBEL_SERVICE.md#methods).
