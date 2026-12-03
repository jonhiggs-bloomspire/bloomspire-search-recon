# Bloomspire Search Recon

React admin view for Siebel Open UI. It reconciles Siebel, the system of record, with the Bloomspire search index. The screen is **Administration - Elasticsearch**. Recon is the first view tab, before Job Runs and Bulk Jobs. It renders inside that tab and does not take over the Siebel screen.

The browser never calls Elasticsearch. It calls the Siebel business service `BSPRE Elasticsearch Recon` over Siebel REST. Local development uses an in-memory mock.

Record types come from setup, one row per business component. The Setup screen lists, adds, and edits those rows. There is no delete: clear Active to leave a component out of new runs. A run keeps a read-only copy of the setup it used. The mock starts from the built-in Individual, Entity, and Opportunity defaults until they are saved. The screen shows each row's record type as stored.

The only new system preference is `BSPRE Elasticsearch Recon URL`. It is the Elasticsearch base URL plus the alias. See [Siebel setup](docs/SIEBEL_SETUP.md#system-preference).

## Quick start

Node.js 22 or newer.

```bash
npm install
npm start
```

Open the dev server (port 3000). It uses the mock client and shows a MOCK DATA tag. It does not call Siebel.

```bash
npm test
BSPRE_SIEBEL_USERNAME=SADMIN BSPRE_SIEBEL_PASSWORD=<sadmin-pwd> npm run build
```

Webpack inlines `BSPRE_SIEBEL_USERNAME` and `BSPRE_SIEBEL_PASSWORD` at build time. `<sadmin-pwd>` is a placeholder. Do not commit the password. The production bundle sends a Basic Authorization header only when a username was set at build time. See [Build with Siebel credentials](docs/FRONTEND_DEPLOY.md#build-with-siebel-credentials).

`npm run build` writes `dist/bspre-recon-bundle.js`. Production defaults to the Siebel client. Dev defaults to the mock.

## Docs

- [Deployment](docs/DEPLOYMENT.md): ordered checklist for a Siebel server
- [Siebel setup](docs/SIEBEL_SETUP.md)
- [Frontend deploy](docs/FRONTEND_DEPLOY.md)
- [Smoke test](docs/SMOKE_TEST.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Business service contract](docs/SIEBEL_SERVICE.md)
- [Development](docs/DEVELOPMENT.md)
- [Testing](docs/TESTING.md)
- [Open questions](docs/OPEN_QUESTIONS.md)
