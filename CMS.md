# Cloudflare KV content administration

Use the website's /admin route to manage **new** gallery photos and blog posts directly in Cloudflare Workers KV. The current static gallery, logo, slideshow and public pages stay intact. The administrator does not need GitHub or Cloudflare account access. Saving, publishing, editing and deleting content do not create commits or trigger deployments.

The owner must configure one KV namespace, a generated login verifier, and a server-side login rate limiter before the admin can sign in. D1/R2 are not needed. Private PDFs and enquiry submission remain disabled in this test deployment.

## 1. Local testing (no Cloudflare account needed)

Install dependencies from the repository root and generate a **separate website password**:

```sh
npm run setup
npm run kv:credentials
npm run verify:kv
npm run preview:kv
```

Enter only the approved administrator email when prompted. The script securely generates a random ten-digit numeric password (including possible leading zeros). Save the password in your password manager; it is displayed only once. The script writes the email, a random authentication key and the password verifier (not the password) to an ignored local .dev.vars.kv file. Never share or commit it. On Windows, protect the file with your account's file permissions.

Open the local URL printed by Wrangler (normally http://127.0.0.1:8787/admin). Sign in, add a test photo or article, publish, and check /gallery or /blog. Local KV data persists under .wrangler/kv-state and is independent of live data. The verification command runs automated tests in an isolated emulator using a synthetic account. Local mode never deploys to Cloudflare.

## 2. One-time Cloudflare owner setup

1. In the Cloudflare dashboard, open Storage & databases → KV. Create a namespace (for example, sasyashyamale-cms). Copy its 32-character namespace ID. Use the existing website Worker, not a second production Worker.
2. Open the existing Worker → Settings → Builds (Git integration). Set the build environment variable **CMS_KV_NAMESPACE_ID** to the namespace ID. This is a build variable, not a runtime password or secret. The namespace will be bound to the Worker as CMS_KV by the generated deployment config; the rate limiter binding is generated too.
3. Update the build configuration:

| Setting | Value |
| --- | --- |
| Production branch | main |
| Root directory | Repository root |
| Node version | 22.13.0+ |
| Install | npm ci --include=dev --include=optional |
| Build command | npm run build:kv |
| Deploy command | npm run deploy:kv -- --name YOUR_EXISTING_WORKER_NAME |

Replace YOUR_EXISTING_WORKER_NAME with the existing Worker name. Run a build/deploy once. The app will refuse sign-ins until the necessary runtime secrets are configured.

4. On your own computer, clone/pull this repository, run npm run setup, and run npm run kv:credentials if you have not already generated the live website credentials. Enter the agreed admin email, record the newly generated website password privately, and keep .dev.vars.kv secure. Upload its three entries as **Secret** variables in the existing Worker's Settings → Variables and Secrets: CMS_ADMIN_EMAIL, CMS_AUTH_KEY, CMS_PASSWORD_VERIFIER. The runtime secret values must be the values from the same generated file. Never put them in ordinary build variables, source or client-side JavaScript. Do not enter your Gmail password.
5. Alternatively, upload those three secrets from your own authorized terminal via Wrangler (one time). Set CMS_KV_NAMESPACE_ID to your actual namespace ID in your terminal environment, run the following, replacing the Worker name:

```sh
npm run build:kv
npx wrangler login
npm run kv:secrets -- --name YOUR_EXISTING_WORKER_NAME
```

If deploying manually rather than through Cloudflare Builds, run npm run deploy:kv -- --name YOUR_EXISTING_WORKER_NAME first. Only an authorized owner should deploy or set secrets. A local test namespace ID is specifically blocked from deployment.

Verify in the deployed Worker's Bindings that CMS_KV points to your namespace and CMS_LOGIN_LIMITER is present. After deployment of the secrets, visit the actual hosted /admin page and sign in. Check that an unauthorized visitor sees only a login screen and cannot call the protected endpoints. Upload a harmless test image and article, publish, verify from another browser, then delete them. Your site domain and existing static assets do not need to change.

## 3. Daily administration

- Sign in using the approved email and the generated website password.
- Choose Gallery or Blog posts, add content from your device, add a title, category and description, and choose Draft or Published.
- The server validates image signatures and accepts JPEG, PNG and WebP up to 8 MB. Use compressed WebP/JPEG where possible.
- Edit, remove or change visibility directly from the dashboard; no GitHub access, token, commit or rebuild is required. Existing bundled photos are not editable as new KV records.
- Sign out when finished. Sessions last four hours. Rate limiting restricts attempts to roughly five per minute per Cloudflare location; it is not a globally strict account lockout.

## 4. Limits, privacy and migration

KV is eventually consistent. Changes, including unpublishing/deleting or revoking sessions, may take about a minute or longer to propagate between Cloudflare locations. One key may be written once per second, so wait briefly before editing the same record repeatedly. A stale edit is checked on the server, but KV is not transactional; avoid simultaneous edits. Do not use KV drafts for confidential data. Drafts are protected from normal anonymous access while they remain drafts; previously published material cannot be made secret retroactively.

KV's free plan has usage/storage limits (including 1 GB storage, 100,000 reads/day, 1,000 writes/day and 1,000 list operations/day at the time of this implementation). Monitor usage before inviting traffic. The dashboard and public lists display up to 500 and 100 recent records respectively. This is intended for a small testing site, not a large CMS. Review current limits at https://developers.cloudflare.com/kv/platform/limits/.

Records and image bytes are stored separately in the namespace, keyed by unique IDs with a status and timestamps. The app does not store plaintext passwords or GitHub tokens, and no sensitive credentials are in the repository. Use HTTPS and rotate the website password and authentication key if exposed. A ten-digit numeric password is a temporary testing choice; switch to a longer password or a managed identity provider with MFA before production. Changing the authentication key invalidates old sessions; delete/rotate old credentials securely. Keep a copy of the generated secret file in a secure owner-controlled location or regenerate credentials to reset the password.

For later production: export/migrate KV content to D1 and R2, implement verified production identity and server-side authorization, backups, stronger upload controls and anti-spam. The original D1/R2 implementation remains in source but database administration is explicitly disabled unless the separate production flag and proper verified identity are configured. Never enable the original identity-header backend on an untrusted public origin. The ChatGPT Sites preview does not have the user's Cloudflare KV namespace; use local testing or the actual Cloudflare Worker.
