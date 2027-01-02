import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";
// Clean GitHub/Cloudflare builds default to a storage-free, public preview.
// The existing Sites workflow retains its bindings on its managed checkout.
const hostingMode = process.env.FOUNDATION_HOSTING_MODE;
if (hostingMode && !["preview", "sites", "kv"].includes(hostingMode)) {
  throw new Error("FOUNDATION_HOSTING_MODE must be preview, kv or sites.");
}
const kvMode = hostingMode === "kv";
const kvId = process.env.CMS_KV_NAMESPACE_ID;
if (kvMode && !/^[a-f0-9]{32}$/.test(kvId || "")) throw new Error("Set CMS_KV_NAMESPACE_ID to a valid KV namespace ID.");
const publicPreview = kvMode || hostingMode === "preview" || (!managedLinux && hostingMode !== "sites");

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  ...(publicPreview ? { vars: { FOUNDATION_PUBLIC_PREVIEW: "1", ...(kvMode ? { FOUNDATION_KV_CMS: "1" } : {}) } } : {}),
  ...(kvMode ? { kv_namespaces: [{ binding: "CMS_KV", id: kvId! }], ratelimits: [{ name: "CMS_LOGIN_LIMITER", namespace_id: "54823719", simple: { limit: 5, period: 60 as const } }] } : {}),
  d1_databases: !publicPreview && d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: !publicPreview && r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async ({ command }) => {
  configureToolEnvironment(process.cwd());

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      sites({ mockAuth: !publicPreview && !managedLinux }),
      connectorPreview(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: {
          ...localBindingConfig,
          ...(command === "serve"
            ? {
                services: [
                  {
                    binding: "CONNECTORS",
                    service: "sites-connector-preview",
                    entrypoint: "ConnectorPreview",
                  },
                ],
              }
            : {}),
        },
        ...(command === "serve"
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    main: "./scripts/connector-preview/worker.mjs",
                    compatibility_date: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
