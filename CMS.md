# GitHub CMS — test deployment

The public test deployment uses the GitHub repository for new gallery photos and blog posts. No D1 database or R2 bucket is required. Existing static photos, branding and public pages remain unchanged.

## Test without connecting anything

Visit /admin on your local or hosted site. Start in Local test mode and add, edit or delete sample gallery photos or blog posts. Edits exist in browser memory only: refreshing or connecting GitHub replaces the local test workspace. Do not use private or personal data.

## Save public content permanently

1. In your GitHub account, open Settings → Developer settings → Personal access tokens → Fine-grained tokens, or use the Create a token link in the dashboard.
2. Choose a short expiry and select **only** this website repository. Give it **Contents: Read and write** permission (Metadata read is automatic). Do not grant unrelated repository or account permissions.
3. Open /admin on the website you control. Paste the token into the password field and click Connect GitHub. Do not share the token in chat, screenshots, code, logs or files.
4. Add a photo (JPEG, PNG or WebP, max 8 MB) or blog post. Save to GitHub and confirm. Delete or edit previously published CMS entries from the same dashboard.
5. A single non-forced commit updates the public content manifest and any new/removed image. If the Cloudflare Worker is connected to main, wait for Workers Builds to finish and check its deployment. The public website reads the snapshot shipped by that build. Reload the CMS or reconnect if another commit changes main.

The token is held in browser memory only and sent directly to api.github.com over HTTPS, not to a website endpoint. Disconnecting or reloading clears it. No token is bundled in the repo or stored in browser storage. A valid GitHub token with appropriate permission is required for actual repository writes. A malicious page or compromised dependency can still steal credentials entered into a browser; only use a short-lived, narrowly scoped token on a site you trust. Revoke the token when testing is complete. This is a temporary testing approach, not the production admin authentication design.

## Storage layout

- content/github-cms.json: public article metadata, plain-text bodies and photo references.
- public/cms/media/: uploaded public photos.
- /admin: GitHub test content manager.
- /admin/database: existing D1/R2 administration route, protected and inactive in storage-free mode.
- /api/admin/*, /api/documents/*: the original protected backend, not used for CMS publishing.

The existing foundation's legacy photographs are not editable through the new-content CMS. All remote CMS content is public immediately in GitHub history, even before the website redeploys. No private draft or PDF storage is provided. Do not upload private documents, real contact enquiries, secrets or confidential content. Removing a file from the current branch does not erase its Git history. The contact form remains a demo.

The deployed ChatGPT Sites sandbox can demonstrate the same editor, but commits target the external GitHub repo; only a linked GitHub/Cloudflare build automatically publishes those edits. The managed Sites copy will not synchronize those commits automatically.

## Later production migration

Keep the existing database schema, R2 routes and authenticated database administration unchanged. Configure verified production identity, storage bindings, migrations and authorized users separately before enabling private data collection. The manifest can be migrated into the database when that backend is ready.
