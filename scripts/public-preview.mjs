import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [command, ...args] = process.argv.slice(2);
const root = fileURLToPath(new URL("../", import.meta.url));
const configPath = "dist/server/wrangler.json";
const env = { ...process.env, FOUNDATION_HOSTING_MODE: "preview" };

function run(argv) {
  const result = spawnSync(process.execPath, argv, { cwd: root, env, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

function requirePublicBuild() {
  if (!existsSync(new URL("../" + configPath, import.meta.url)) ||
      !existsSync(new URL("../dist/server/index.js", import.meta.url)) ||
      !existsSync(new URL("../dist/client", import.meta.url))) {
    throw new Error("Preview build missing. Run npm run build:preview first.");
  }
  const config = JSON.parse(readFileSync(new URL("../" + configPath, import.meta.url), "utf8"));
  const vars = config.vars ?? {};
  const bindingKeys = ["d1_databases", "r2_buckets", "kv_namespaces", "services",
    "durable_objects", "queues", "hyperdrive", "vectorize", "secrets_store_secrets",
    "analytics_engine_datasets", "workflows", "ai", "ai_search", "ai_search_namespaces",
    "browser", "dispatch_namespaces", "send_email", "mtls_certificates", "pipelines",
    "vpc_services", "vpc_networks", "unsafe", "ratelimits", "worker_loaders"];
  const nonEmpty = value => Array.isArray(value) ? value.length > 0 :
    value && typeof value === "object" ? Object.values(value).some(nonEmpty) : Boolean(value);
  const hasBindings = bindingKeys.some(key => nonEmpty(config[key]));
  if (vars.FOUNDATION_PUBLIC_PREVIEW !== "1" ||
      Object.keys(vars).some(key => key !== "FOUNDATION_PUBLIC_PREVIEW") || hasBindings) {
    throw new Error("Refusing non-public configuration. Rebuild with npm run build:preview.");
  }
}

if (command === "dev" || command === "build") {
  if (args.length) throw new Error("Unexpected preview options.");
  run(["scripts/run-framework.mjs", command, ...(command === "dev" ? ["--host", "127.0.0.1"] : [])]);
} else if (["start", "deploy", "dry-run"].includes(command)) {
  requirePublicBuild();
  const wrangler = ["--import", "./scripts/sites-env.mjs", "./node_modules/wrangler/bin/wrangler.js"];
  if (command === "start") {
    if (args.length) throw new Error("Unexpected preview options.");
    run([...wrangler, "dev", "--config", configPath, "--local", "--persist-to",
      ".wrangler/state", "--ip", "127.0.0.1", "--inspector-port", "0"]);
  }
  if (args.length && !(args.length === 2 && args[0] === "--name" &&
      /^[a-z0-9][a-z0-9-]*$/.test(args[1]))) {
    throw new Error("Only --name <worker-name> is supported.");
  }
  run([...wrangler, "deploy", "--config", configPath,
    ...(command === "dry-run" ? ["--dry-run"] : []), ...args]);
} else {
  throw new Error("Expected dev, build, start, deploy or dry-run.");
}
