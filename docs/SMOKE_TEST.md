# Smoke test

Run these checks after [REST access](SIEBEL_SETUP.md#rest-access) and the [manifest](FRONTEND_DEPLOY.md#manifest). The full order is in [Deployment](DEPLOYMENT.md). Request fields are in the [business service contract](SIEBEL_SERVICE.md).

## REST checks

Both calls are `POST` with this body:

```json
{"body":{}}
```

`GetSetup`:

`POST /siebel/v1.0/service/BSPRE%20Elasticsearch%20Recon/GetSetup`

On a fresh install the response Source is `seed`. `CX_ES_RCN_SETUP` is empty, and GetSetup returned the three built-in defaults. See [Setup rows](SIEBEL_SETUP.md#setup-rows).

`ListRuns`:

`POST /siebel/v1.0/service/BSPRE%20Elasticsearch%20Recon/ListRuns`

The response is `Runs: []`.

## 403 on GetSetup

GetSetup returns 403 Forbidden when Siebel REST rejects the call.

Check the GetSetup request. It needs an `Authorization: Basic` header.

When that header is missing, the bundle was built with an empty `BSPRE_SIEBEL_USERNAME`, so the client sends no Authorization header. Rebuild with credentials. See [Build with Siebel credentials](FRONTEND_DEPLOY.md#build-with-siebel-credentials).

When the header is present, check Business Service Access for `BSPRE Elasticsearch Recon`. The responsibility needs methods ListRuns, GetRun, GetSetup, SaveSetup, StartRun, PauseRun, ResumeRun, GetFindings, CompareRuns, and ExportCsv. Then Clear Cache.

## Recon tab

Open the Recon tab. The address bar stays on this Siebel view. Siebel sets `<base href="/siebel/">`, so a link that is only a hash loads `/siebel/#/...` and the browser leaves the view.

Click Run history, open a run, then Findings and Compare. Compare two completed runs so the address hash includes `baseline` and `current`. After each click the path is still the Recon view. It does not become `/siebel/#/history` or any other `/siebel/#/...` URL.

Start a run on one record type. Check checkpoints, findings, and the read-only Run Cfg.

A screen with no rows says so: no setup rows yet, no runs yet, or no findings yet. A Siebel error is shown on that screen. That includes `ERROR` on HTTP 200 and the error body on HTTP 500. An empty error body falls back to `Siebel <Method> failed (<status>)`.

## Before the first real run

Confirm Elasticsearch document field roots are lowercase, for example `individual.last_updated`. If a path is not lowercase, fix it on the setup row.

Elasticsearch 7.12 or newer is required. The service uses point in time paging.
