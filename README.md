# Sasya Shyamale Foundation Website

Responsive public-relations website and private content administration portal.

## Public pages
Home, About, Initiatives, Gallery, Partners, Blog, Contact and Privacy. The existing foundation's verified public information and activity photos were carried over; illustrative image source information is retained. The sample address was deliberately excluded.

## Stack
Vinext / React / TypeScript, Cloudflare Worker, D1 (content and enquiries), R2 (images and PDFs). CSS grid, accessible navigation and form controls, reduced-motion support, lazy-loaded WebP images and no external font dependencies.

## Development and deployment

See [BUILD.md](BUILD.md) for prerequisites, dependency installation, optional VS Code extensions, local development, validation and public-preview hosting instructions.

Quick start (from the repository root):

```sh
npm run setup
npm run dev:preview
```

Build and verify the storage-free public test site:

```sh
npm run verify
npm run deploy:dry-run
```

The test site requires no D1 or R2 bindings. Visit /admin to try the GitHub CMS (local test edits are in-memory until a GitHub token is connected). The contact form is a demo and does not transmit or store messages. Private documents and enquiries remain disabled. See [CMS.md](CMS.md) for instructions. Full production hosting requires a separately secured configuration.

## Hosting and administration
This version uses ChatGPT Sites identity at the hosting edge. Configure ADMIN_EMAILS as a secret environment value containing the exact approved sign-in email addresses separated by commas. No admin access is granted when this value is absent. The database admin route is /admin/database; every protected API checks authenticated identity against the allowlist. Do not serve this app directly on an unauthenticated origin that trusts arbitrary supplied identity headers; a different host requires a verified identity integration and equivalent server-side authorization.

D1 binding: DB. R2 binding: BUCKET. The R2 bucket must not be publicly accessible. Uploaded official PDFs are stored privately and returned only through the authenticated, authorized download route. Never place documents, private enquiries, credentials or admin email configuration in public assets or source control. Draft media is not accessible to anonymous visitors. Galleries support JPEG, PNG, WebP (8 MB), and the document vault supports PDFs (20 MB). Files are checked for type and signature; review and scan uploaded records according to the organization's security practice before use.

Contact enquiries go to the private admin inbox. The form does not send mail automatically. Administrators can reply via their mail client. For expanded public traffic, add server-side anti-spam rate limiting, backup/restore policies, and accessibility/performance audits before domain cutover.

## Source content
Public source: https://www.sasyashyamale.org/ (reviewed 27 Dec 2026). Website retains original logos provided by the project owner and public gallery/partner materials from the old site.
