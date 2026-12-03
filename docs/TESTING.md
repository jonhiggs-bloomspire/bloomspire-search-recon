# Testing

```bash
npm test
```

Jest runs every `*.test.js` file in jsdom with Babel and Testing Library. `npm test` is not a watch. CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm test`, and `npm run build` on Node 22.

## What is covered

- Siebel datetime parsing and formatting, including `11/5/2025 11:41:37 AM`, noon, midnight, and invalid calendar dates. ISO strings are rejected.
- Stale tolerance: Siebel newer than the index by more than the tolerance, including a boundary equal to the gap.
- Mock client: list order, filters, paging, CSV export of the full filter, compare keys, partial and identical compare refusals, pause and resume, and isolated client state.
- Compare rule: new, resolved, and still open, keyed by record type, id, and check. A different check on the same id is a different finding.
- CSV builder: commas, quotes, empty cells, and a leading formula character. `record_type` stays `Opportunity`.
- Siebel client: service URL, `{"body": ...}` wrapper, Basic header only when a username is set, method property sets, compare `new` mapping, HTTP errors, and the `ERROR` property. URLs stay on the Siebel REST path.
- Physical renderer: one host inserted after `#s_<GetFullId>_div`, applet hidden, ShowUI and BindData refresh reuse that host, EndLife unmounts and restores the applet display, stale host replacement, script reload when `mount` is missing, window `BloomspireSearchRecon.mount`, and a load that finishes after EndLife.
- Screens with the mock: setup list, seed notice, client validation, save, deactivate, start with the active setup, per-component overrides, history, completed summary with read-only run config, paused summary with progress and resume, findings filters from the run's record types, View detail links, CSV export, and compare.
- In-app links stay on the current Siebel view when `<base href="/siebel/">` is present. Run history, run detail, findings, and compare (including `baseline` and `current`) do not resolve to `/siebel/#/...`.
- Siebel error text from HTTP 500 and from HTTP 200 with `ERROR`, plus empty states for setup, runs, and findings.
- CSS selectors in `src/styles.css` include `.bspre-recon-host`. The production entry does not import the dev frame stylesheet.

## Renderer tests

`src/pr/BloomspireSearchReconPR.test.js` loads the root renderer with stubbed `SiebelAppFacade`, `SiebelJS.Extend`, and `define`. That is the same approach as the Global Search renderer tests: the AMD factory is captured and called with a fake bundle module. The applet node is `#s_<GetFullId>_div`.

## Known console output

jsdom prints `Not implemented: navigation` during `npm test`. That message is expected and harmless.

## Running one file

```bash
npx jest src/dates.test.js --watchAll=false
```
