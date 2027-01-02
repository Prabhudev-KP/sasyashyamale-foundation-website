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

## 4. Separate administrator accounts and password management

The owner email and original bootstrap password (configured in Cloudflare) remain valid after installing this update. Existing sessions must sign in again. The owner has the Super Admin role. New accounts have the Content Administrator role only; they can manage gallery and blog content but cannot create, reset or disable other accounts.

1. Sign in as the owner and open **Account & security**.
2. Under Content administrators, choose Create account, enter the staff member's own email and confirm your current owner password.
3. Share the generated temporary password privately with that person. It is shown once, expires after 24 hours, and requires a new personal password before any content access.
4. Each account can change its own password and sign out all sessions from Account & security. New passwords must be 16–128 characters and cannot be numbers alone. Use a password manager to generate a strong password.
5. To remove staff access, select Disable and confirm your owner password. To restore access or reset a staff member's password, choose Reset, which creates a fresh temporary password and requires a password change.

The original Cloudflare secrets are a bootstrap/recovery mechanism for the owner only. An in-dashboard owner password change supersedes the old bootstrap password without changing those secrets. If the owner is locked out and email recovery is unavailable, regenerate **all three** bootstrap credentials locally using the existing script and upload them together. This rotation invalidates old sessions and changes the credential key, so content administrators should use email recovery or the owner's reset action to re-establish passwords. Do not regenerate bootstrap secrets just to change a staff password.

## 5. Optional email-based recovery (Resend)

The administrator can use their registered Gmail or other email inbox to recover a password. No Gmail account password or Gmail API access is required. The sending service must be set up by the website owner:

1. Create an authorized account at https://resend.com/. Verify a sending domain or a dedicated subdomain you control following Resend's DNS instructions (for example, mail.example.org). Do not change existing inbound email MX records for the root domain.
2. Create a restricted **Sending access** API key for the verified sending domain.
3. In the existing Cloudflare Worker, under **Runtime variables and secrets → Production**, add these entries. They are not build variables.

| Name | Type | Value |
| --- | --- | --- |
| CMS_EMAIL_API_KEY | Secret | The actual restricted Resend API key from your dashboard |
| CMS_EMAIL_FROM | Secret | A sender address on your verified domain (e.g. Foundation <admin@mail.example.org>) |

4. Deploy the runtime changes. The Forgot password option will appear on the website admin login; it remains unavailable when either setting is missing.
5. Enter the registered account email, request the recovery code, copy the long code received in email, and choose a new password. Codes expire after 15 minutes. The API responds generically to avoid exposing which email addresses have accounts. If the message is not delivered, check the provider dashboard and spam folder; the owner can still issue a temporary password.

The app calls the Resend API only for enabled accounts, rate-limits requests and verification, stores only a keyed verifier, and ties recovery to the account's current revision. Staff account activation, resets and password changes require no GitHub commits or Cloudflare access by the staff member. The email provider is required only for forgotten-password delivery, not routine sign-in or content edits. The site cannot send recovery email until its provider credentials and sender DNS are successfully configured. Test with a disposable account before using the feature in production.

## 6. Limits, privacy and migration

KV is eventually consistent. Changes, including unpublishing/deleting or revoking sessions, may take about a minute or longer to propagate between Cloudflare locations. One key may be written once per second, so wait briefly before editing the same record repeatedly. A stale edit is checked on the server, but KV is not transactional; avoid simultaneous edits. Do not use KV drafts for confidential data. Drafts are protected from normal anonymous access while they remain drafts; previously published material cannot be made secret retroactively.

KV's free plan has usage/storage limits (including 1 GB storage, 100,000 reads/day, 1,000 writes/day and 1,000 list operations/day at the time of this implementation). Monitor usage before inviting traffic. The dashboard and public lists display up to 500 and 100 recent records respectively. This is intended for a small testing site, not a large CMS. Review current limits at https://developers.cloudflare.com/kv/platform/limits/.

Records and image bytes are stored separately in the namespace, keyed by unique IDs with a status and timestamps. The app does not store plaintext passwords or GitHub tokens, and no sensitive credentials are in the repository. Use HTTPS and rotate the website password and authentication key if exposed. A ten-digit numeric password is a temporary testing choice; switch to a longer password or a managed identity provider with MFA before production. Changing the authentication key invalidates old sessions and requires staff password recovery or owner resets. KV-backed credential changes, session revocation, blocked accounts and recovery-code consumption are eventually consistent, not globally atomic. A prior credential or recovery code can remain usable at a stale location temporarily; avoid concurrent password resets, and migrate authentication to transactional storage or a managed identity provider before production. Delete/rotate old credentials securely. Keep a copy of the generated secret file in a secure owner-controlled location or regenerate credentials to reset the password.

For later production: export/migrate KV content to D1 and R2, implement verified production identity and server-side authorization, backups, stronger upload controls and anti-spam. The original D1/R2 implementation remains in source but database administration is explicitly disabled unless the separate production flag and proper verified identity are configured. Never enable the original identity-header backend on an untrusted public origin. The ChatGPT Sites preview does not have the user's Cloudflare KV namespace; use local testing or the actual Cloudflare Worker.


## Troubleshooting an active Worker showing "owner must finish the one-time setup"

The wording means the protected login has failed its runtime readiness checks; missing email-recovery settings do not block login. On the existing Worker, open Logs / Live logs and refresh /admin, or run the following from the project root after a successful KV build:

```sh
npx wrangler tail --name YOUR_EXISTING_WORKER_NAME --config dist/server/wrangler.json
```

Look for the `[cms-config]` warning (emitted at most once per 30 seconds per Worker isolate). It names missing/invalid required bindings or secret formats only; it does not log credential values, namespace IDs, passwords or emails. Keep the actual user password and existing credential file; if required secrets were lost during a deployment, re-upload the same matching file using npm run kv:secrets. Do not regenerate or delete accounts or recreate KV just to diagnose the issue.
