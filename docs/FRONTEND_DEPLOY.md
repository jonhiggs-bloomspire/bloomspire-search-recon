# Frontend deploy

Build the React bundle on the developer Mac and copy it to the Siebel host. Siebel Web Tools and client admin are in [Siebel setup](SIEBEL_SETUP.md). The full order is in [Deployment](DEPLOYMENT.md).

## Build

Node 22 or newer is required by `package.json`. Node 20 still builds, and npm prints an `EBADENGINE` warning.

The clone's remote is `origin`. There is no `upstream` remote.

```bash
cd <path-to-bloomspire-search-recon>
git fetch origin && git checkout dev && git pull origin dev
npm ci && npm test
```

Then build with Siebel credentials. The command is in [Build with Siebel credentials](#build-with-siebel-credentials).

Do not set `BSPRE_RECON_API=mock` for a Siebel build. When `BSPRE_RECON_API` is unset, the production build uses the Siebel client.

The build writes `dist/bspre-recon-bundle.js`.

`npm test` can print a jsdom console error, `Not implemented: navigation`. That error is expected and harmless. See [Testing](TESTING.md#known-console-output).

## Build with Siebel credentials

The production bundle calls the Siebel REST business service `BSPRE Elasticsearch Recon`. Webpack inlines `BSPRE_SIEBEL_USERNAME` and `BSPRE_SIEBEL_PASSWORD` at build time. `src/api/siebelReconApi.js` sends an `Authorization: Basic` header only when a username is set. When the username is empty, no Authorization header is sent, and Siebel REST returns 403 Forbidden on GetSetup.

```bash
BSPRE_SIEBEL_USERNAME=SADMIN BSPRE_SIEBEL_PASSWORD=<sadmin-pwd> npm run build
```

`<sadmin-pwd>` is a placeholder. Do not commit the password. The password is readable in `dist/bspre-recon-bundle.js`, so do not commit `dist` either.

`npm run build` runs webpack in production mode. `webpack.config.js` inlines these variables with `DefinePlugin`. The default applies when the variable is unset or empty.

| Variable | Default |
| --- | --- |
| `BSPRE_RECON_API` | `siebel` for a production build (`npm run build`). `mock` for a development build (`npm start`). |
| `BSPRE_SIEBEL_BASE_URL` | `/siebel/v1.0` |
| `BSPRE_SIEBEL_APP_BASE` | Empty. Detail links stay on `/siebel/app/callcenter/enu`. |
| `BSPRE_SIEBEL_USERNAME` | Empty. The client sends no Authorization header. |
| `BSPRE_SIEBEL_PASSWORD` | Empty. |

Set `BSPRE_SIEBEL_USERNAME` and `BSPRE_SIEBEL_PASSWORD` on every Siebel build. Leave `BSPRE_RECON_API` unset so the production default `siebel` is used.

## Copy the files

The host folder is shared with the container web root. From the repo folder, one `scp` copies both files:

```bash
scp -i <path-to-siebel-ssh-key> BloomspireSearchReconPR.js dist/bspre-recon-bundle.js \
  opc@<siebel-host-ip>:/siebel/persistent/ENT/SFS/webapps/siebel/scripts/siebel/custom
ssh -i <path-to-siebel-ssh-key> opc@<siebel-host-ip> "ls -l /siebel/persistent/ENT/SFS/webapps/siebel/scripts/siebel/custom | grep -i recon"
```

A later deploy is this `scp` and a hard refresh in the browser.

The server folder then holds:

- `BloomspireSearchReconPR.js`
- `bspre-recon-bundle.js`

## Manifest

The renderer define name is `siebel/custom/BloomspireSearchReconPR`. The bundle URL is `/siebel/scripts/siebel/custom/bspre-recon-bundle.js`.

1. Log in as an administrator.
2. Go to Administration - Application, Manifest Files.
3. Add `siebel/custom/BloomspireSearchReconPR.js`.
4. Go to Manifest Administration.
5. Create a UI object:
   - Type: Applet
   - Usage Type: Physical Renderer
   - Name: `BSPRE Elasticsearch Recon Applet`
6. Add an object expression for Desktop.
7. Under Files, add only `siebel/custom/BloomspireSearchReconPR.js`.
8. Clear the browser cache and log in again.

The PR file declares the bundle as an AMD dependency, `siebel/custom/bspre-recon-bundle.js`. If `mount` is not registered, the renderer falls back to injecting a script tag for `/siebel/scripts/siebel/custom/bspre-recon-bundle.js`. The bundle does not need its own manifest entry.

If the Recon tab is blank, or the console shows a 404 for the bundle, add `siebel/custom/bspre-recon-bundle.js` under Manifest Files. Then put it first on the UI object's file list, ahead of the PR file. Clear the cache and log in again.

## Check navigation

After the manifest steps, follow the [Recon tab](SMOKE_TEST.md#recon-tab) checks. In-app links stay on the current Siebel view. They must not send the browser to `/siebel/#/...`. A 404 at that address means a hash-only link was resolved against `<base href="/siebel/">`.
