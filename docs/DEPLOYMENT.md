# Deployment

Ordered checklist for the recon feature, as deployed on the demo server on 2026-12-03. Do the steps in this order. The commands for each step live in the linked section.

1. **Workspace, project, and SIF.** In Siebel Web Tools, create the workspace and the project `BSPRE Elasticsearch Recon`. Import `BSPRE-Elasticsearch-Recon.sif` (28 objects). The SIF is not in this repo. [Siebel setup](SIEBEL_SETUP.md#workspace-project-and-sif).

2. **Compile and deliver.** Deliver the tables, business components, links, business objects, the business service, applets, views, and the workflow. Do this before the DDL step. ddldict reads the delivered repository. [Siebel setup](SIEBEL_SETUP.md#compile-and-deliver).

3. **Apply the five tables.** Create `CX_ES_RCN_RUN`, `CX_ES_RCN_CHKPT`, `CX_ES_RCN_FIND`, `CX_ES_RCN_SETUP`, and `CX_ES_RCN_RUN_CFG` with ddldict and ddlimp inside the `ses-ENT` container. Web Tools has no Apply/DDL button. Run `docker exec -it ses-ENT bash` alone, and type the next commands only after the container prompt appears. [Open the container shell first](SIEBEL_SETUP.md#open-the-container-shell-first).

4. **Workflow.** `BSPRE Run Elasticsearch Recon` imports as Completed v0. Revise it, then Publish and Activate. [Siebel setup](SIEBEL_SETUP.md#workflow).

5. **Screen views.** On `BSPRE Elasticsearch Job Admin Screen`, add `BSPRE Elasticsearch Recon View` with viewbar text Recon. The React UI needs that view and the host applet `BSPRE Elasticsearch Recon Applet`. The setup view, the runs view, and the list applets are optional. Suggested sequence: Recon 1, Recon Setup 2, Job Runs 3, Bulk Jobs 4, Runs View 5. [Siebel setup](SIEBEL_SETUP.md#screen-views).

6. **Responsibilities.** In Administration - Application, register the views and add them to the same responsibilities that have Job Runs. [Siebel setup](SIEBEL_SETUP.md#responsibilities).

7. **System preference.** Set `BSPRE Elasticsearch Recon URL` to `https://<es-host>:9200/<alias>`. Auth reuses `BSPRE Elasticsearch User` and `BSPRE Elasticsearch Password`. [Siebel setup](SIEBEL_SETUP.md#system-preference).

8. **Setup rows.** Optional. When `CX_ES_RCN_SETUP` is empty, GetSetup returns three built-in defaults and Source `seed`. Save from the Recon Setup tab to persist them. [Siebel setup](SIEBEL_SETUP.md#setup-rows).

9. **REST access.** Grant REST access to the business service `BSPRE Elasticsearch Recon` and its public methods. Use the same responsibilities as `BSPRE Elasticsearch Query Index`. [Siebel setup](SIEBEL_SETUP.md#rest-access).

10. **Build.** On the developer Mac, with Node 22 or newer, update `dev` from `origin` and run `npm ci` and `npm test`. Then run `BSPRE_SIEBEL_USERNAME=SADMIN BSPRE_SIEBEL_PASSWORD=<sadmin-pwd> npm run build`. Do not set `BSPRE_RECON_API=mock`. Do not commit the password. [Build with Siebel credentials](FRONTEND_DEPLOY.md#build-with-siebel-credentials).

11. **Copy the files.** From the repo folder, copy `BloomspireSearchReconPR.js` and `dist/bspre-recon-bundle.js` to `/siebel/persistent/ENT/SFS/webapps/siebel/scripts/siebel/custom` on the Siebel host. That host folder is shared with the container web root. A later deploy is the same copy and a hard refresh. [Frontend deploy](FRONTEND_DEPLOY.md#copy-the-files).

12. **Manifest.** Register `siebel/custom/BloomspireSearchReconPR.js` as the physical renderer for `BSPRE Elasticsearch Recon Applet`. The bundle does not need its own manifest entry. [Frontend deploy](FRONTEND_DEPLOY.md#manifest).

13. **Smoke test.** On a fresh install, `GetSetup` returns Source `seed` and `ListRuns` returns `Runs: []`. Open the Recon tab, start a run on one record type, and check checkpoints, findings, and the read-only Run Cfg. [Smoke test](SMOKE_TEST.md).

14. **Before the first real run.** Confirm Elasticsearch field roots are lowercase, for example `individual.last_updated`. Fix a path on the setup row if it is not. Elasticsearch 7.12 or newer is required. [Smoke test](SMOKE_TEST.md#before-the-first-real-run).

## Other docs

- [Business service contract](SIEBEL_SERVICE.md)
- [Architecture](ARCHITECTURE.md)
- [Development](DEVELOPMENT.md)
- [Testing](TESTING.md)
- [Open questions](OPEN_QUESTIONS.md)
