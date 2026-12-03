# Frontend deploy

Build the React bundle on the developer Mac and copy it to the Siebel host. Siebel Web Tools and client admin are in [Siebel setup](SIEBEL_SETUP.md). The full order is in [Deployment](DEPLOYMENT.md).

## Build

Node 22 or newer is required by `package.json`. Node 20 still builds, and npm prints an `EBADENGINE` warning.

The clone's remote is `origin`. There is no `upstream` remote.

```bash
cd <path-to-bloomspire-search-recon>
git fetch origin && git checkout dev && git pull origin dev
npm ci && npm test && npm run build
```

Do not set `BSPRE_RECON_API=mock` for a Siebel build. The production build uses the Siebel client.

The build writes `dist/bspre-recon-bundle.js`.

`npm test` can print a jsdom console error, `Not implemented: navigation`. That error is expected and harmless. See [Testing](TESTING.md#known-console-output).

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
