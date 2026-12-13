import { execSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

const packageJson = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);

let commit = "unknown";
try {
  commit = execSync("git rev-parse --short HEAD", {
    stdio: ["ignore", "pipe", "ignore"],
  }).toString().trim();
} catch {
  // El build también debe funcionar fuera de un repositorio Git.
}

const info = {
  version: packageJson.version,
  commit,
  builtAt: new Date().toISOString(),
};

await writeFile(
  new URL("../dist/build-info.json", import.meta.url),
  `${JSON.stringify(info, null, 2)}\n`,
);

console.log(`build-info.json: v${info.version} (${info.commit})`);
