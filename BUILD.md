# Build, local testing and hosting

This guide builds the repository's **storage-free public test site**. No database, storage bucket, private records, admin account or API key is needed for local development, compilation or a deployment dry run. For the authenticated, persistent KV admin panel, use the separate local and Cloudflare setup in [CMS.md](CMS.md). Real hosting deployment requires authorization to the hosting account; it is never performed by setup, build or verify.

## 1. Requirements

| Tool | Requirement |
| --- | --- |
| Node.js | 22.13.0 or newer; Node.js 22 LTS recommended (see .nvmrc) |
| npm | Bundled with Node.js; use npm and the committed package-lock.json |
| Git | Optional if you download and extract the repository ZIP |
| Internet | Required to download dependencies on a fresh machine |
| Editor | Optional; VS Code works on Windows, Linux and macOS |

The first dependency install includes the local TypeScript, Vinext, Vite and Wrangler tools. Do not install them globally or omit development/optional dependencies during a build.

## 2. Install and develop

Open a terminal in the extracted/cloned repository root (the folder that contains package.json). The same commands work in PowerShell, Command Prompt, macOS and Linux shells:

```sh
node --version
npm --version
npm run setup
npm run dev:preview
```

Open http://localhost:5173/ (or the URL printed by the terminal). Press Ctrl+C to stop. Run setup again after pulling dependency changes. The installer uses the committed lockfile; keep package-lock.json with the project.

### Optional VS Code extensions

VS Code will offer the recommendations from .vscode/extensions.json. You can also install them with the VS Code command-line launcher:

```sh
code --install-extension dbaeumer.vscode-eslint
code --install-extension bradlc.vscode-tailwindcss
```

ESLint and Tailwind CSS IntelliSense improve editing. TypeScript support is built into VS Code. These extensions are **not** required to build or host the website.

## 3. Build and test locally

```sh
npm run check
npm run build:preview
npm run preview
```

The built preview runs locally via Wrangler (normally http://localhost:8787/). To run the type check, build and automated public-route/security smoke tests together:

```sh
npm run verify
```

To validate the deployment bundle without uploading it or signing in:

```sh
npm run deploy:dry-run
```

Generated output:

- dist/client/ contains browser assets.
- dist/server/index.js contains the Worker application.
- dist/server/wrangler.json is the generated Worker deployment configuration.

Keep the generated server and client output together. Do not upload dist/client alone to a static-only host: server-rendered routes require the Worker runtime.

## 4. Cloudflare Workers Git builds

Connect the repository to a Worker in your own authorized hosting account. Use these settings for the public test site:

| Setting | Value |
| --- | --- |
| Production branch | main |
| Root directory | Repository root |
| Node version | 22.x (22.13.0 or newer) |
| Dependency install | npm ci --include=dev --include=optional |
| Build command | npm run build:preview |
| Deploy command | npm run deploy:preview -- --name YOUR_WORKER_NAME |
| Public preview storage bindings | None |

Replace YOUR_WORKER_NAME with the name of the Worker you created. The deployment script uses the generated Wrangler configuration and refuses a build that does not have the public-preview flag or contains unexpected variables or supported private storage bindings. The hosting platform supplies its own deployment authorization.

For a manual deployment, only after verifying the preview and authorizing your hosting account:

```sh
npm run setup
npm run verify
npm run deploy:dry-run
npx wrangler login
npm run deploy:preview -- --name YOUR_WORKER_NAME
```

Other hosting providers must support this Worker runtime or provide a compatible framework adapter. Static-only file hosting is not supported by this build. The local commands can still be used to test the site without any hosting account.

## 5. KV CMS hosting

For direct public-content uploads, follow [CMS.md](CMS.md). The storage-free build intentionally does not enable the admin login. Use npm run verify:kv for the full local KV test and npm run build:kv with CMS_KV_NAMESPACE_ID for the real Worker.

## 6. Troubleshooting

- If npm cannot find package.json, change to the repository root.
- If Node is too old, upgrade it and restart your terminal.
- If dependencies are missing, run npm run setup. Do not delete the lockfile or downgrade packages to bypass an error.
- If the port is occupied, stop the previous local server and restart.
- If the deployment guard rejects a configuration, rebuild with npm run build:preview. Never disable the guard to deploy a managed/private configuration.

## 7. Security boundary

The storage-free preview disables administration, database and document access, and enquiry submission. The KV build enables server-authenticated public-content management only after configuration. Use dummy details for testing. Production identity, storage, admin access and other private deployment settings must be configured separately by an authorized operator. Do not commit credentials, access tokens, private records or local environment files. Generated builds, dependency folders and local environment files are excluded from version control.
