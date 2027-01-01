import { existsSync } from "node:fs";
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error("Node.js 22.13 or newer is required. Install Node.js 22 LTS and retry.");
  process.exit(1);
}
if (!existsSync(new URL("../package-lock.json", import.meta.url))) {
  console.error("package-lock.json is missing. Download the complete repository.");
  process.exit(1);
}
if (process.argv.includes("--installed")) {
  for (const name of ["typescript", "vite", "vinext", "wrangler", "react"]) {
    if (!existsSync(new URL("../node_modules/" + name + "/package.json", import.meta.url))) {
      console.error("Missing build dependency: " + name + ". Run npm run setup.");
      process.exit(1);
    }
  }
}
console.log("Build requirements OK (Node.js " + process.versions.node + ").");
