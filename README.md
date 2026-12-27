# Sasya Shyamale Foundation Website

Responsive public-relations website and private content administration portal.

## Public pages
Home, About, Initiatives, Gallery, Partners, Blog, Contact and Privacy. The existing foundation's verified public information and activity photos were carried over; illustrative pictures are labelled. The sample address was deliberately excluded.

## Stack
Vinext / React / TypeScript, Cloudflare Worker, D1 (content and enquiries), R2 (images and PDFs). CSS grid, accessible navigation and form controls, reduced-motion support, lazy-loaded WebP images and no external font dependencies.

## Development
Node 22.13+ is required. Install the lockfile dependencies with npm ci, generate schema migrations only after schema changes with npm run db:generate, and start with npm run dev. Apply versioned SQL migrations to the local D1 binding before testing database-backed routes. Build with npm run build (Sites environment helpers handle deployment binding metadata).

## Cloudflare Workers public test deployment (default for clean GitHub clones)
Connect this repository in Workers Builds using branch `main`, root directory `/`, build command `npm run build` and deploy command `npx wrangler deploy`. Use Node 22.13+ and the generated Wrangler configuration in `dist/server/wrangler.json` (the Cloudflare Vite plugin creates its deployment redirect).

The default portable build is a **read-only public preview**. It has no D1 or R2 bindings and needs no database, bucket, or credentials. All public pages, supplied gallery images, navigation and favicon are retained. The journal shows its existing empty state; the contact form is a local demo and does not transmit or store messages. Admin, document access and content writes are disabled, including when identity headers are supplied. Do not connect it to real private records.

The original backend is preserved. The managed Sites checkout retains its existing mode; for a trusted Sites-hosted development/build workflow one may explicitly select `FOUNDATION_HOSTING_MODE=sites`. That mode requires D1, R2 and verified edge authentication, and is not safe to deploy independently as-is. `FOUNDATION_HOSTING_MODE=preview` selects the storage-free preview explicitly.

## Hosting and administration
This version uses ChatGPT Sites identity at the hosting edge. Configure ADMIN_EMAILS as a secret environment value containing the exact approved sign-in email addresses separated by commas. No admin access is granted when this value is absent. The admin route is /admin; every protected API checks authenticated identity against the allowlist. Do not serve this app directly on an unauthenticated origin that trusts arbitrary supplied identity headers; a different host requires a verified identity integration and equivalent server-side authorization.

D1 binding: DB. R2 binding: BUCKET. The R2 bucket must not be publicly accessible. Uploaded official PDFs are stored privately and returned only through the authenticated, authorized download route. Never place documents, private enquiries, credentials or admin email configuration in public assets or source control. Draft media is not accessible to anonymous visitors. Galleries support JPEG, PNG, WebP (8 MB), and the document vault supports PDFs (20 MB). Files are checked for type and signature; review and scan uploaded records according to the organization's security practice before use.

Contact enquiries go to the private admin inbox. The form does not send mail automatically. Administrators can reply via their mail client. For expanded public traffic, add server-side anti-spam rate limiting, backup/restore policies, and accessibility/performance audits before domain cutover.

## Source content
Public source: https://www.sasyashyamale.org/ (reviewed 27 Dec 2026). Website retains original logos provided by the project owner and public gallery/partner materials from the old site.
