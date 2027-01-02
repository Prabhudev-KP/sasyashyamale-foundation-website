# Sasya Shyamale Foundation Website

Responsive public-relations website and private content administration portal.

## Public pages
Home, About, Initiatives, Gallery, Partners, Blog, Contact and Privacy. The existing foundation's verified public information and activity photos were carried over; illustrative image source information is retained. The sample address was deliberately excluded.

## Stack
Vinext / React / TypeScript, Cloudflare Worker, KV (test CMS), with D1 and R2 retained for later production. CSS grid, accessible navigation and form controls, reduced-motion support, lazy-loaded WebP images and no external font dependencies.

## Development and deployment

See [BUILD.md](BUILD.md) for prerequisites, dependency installation, optional VS Code extensions, local development, validation and public-preview hosting instructions.

Quick start (from the repository root):



```sh
cd sasyashyamale-foundation-website
npm ci
npm run dev

npm run build
npm run start


npm run setup
npm run dev:preview
```

Build and verify the storage-free public test site:

```sh
npm run verify
npm run deploy:dry-run
```

The storage-free test site requires no bindings. For the login-protected CMS, follow [CMS.md](CMS.md) to run the local KV emulator or configure one Cloudflare namespace. The administrator uploads new gallery photos and blog posts directly without GitHub commits. The contact form is a demo and does not transmit or store messages. Private documents and enquiries remain disabled.

## KV administration

```sh
npm run kv:credentials
npm run verify:kv
npm run preview:kv
```

The owner must configure the KV namespace build variable and three runtime secrets once before the hosted admin login works. Never commit secrets or generated local credential files. See [CMS.md](CMS.md) for exact setup steps, storage limitations and production migration details.

## Source content
Public source: https://www.sasyashyamale.org/ (reviewed 27 Dec 2026). Website retains original logos provided by the project owner and public gallery/partner materials from the old site.
