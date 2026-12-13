import { gzipSync } from "node:zlib";
import { readdir, readFile, stat } from "node:fs/promises";

const DIST = new URL("../dist/", import.meta.url);
const MAX_GZIP_BYTES = 320 * 1024;
const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
const FORBIDDEN = ["src", "tests", "docs", "scripts", "node_modules", ".env"];

const errors = [];
const files = [];

async function walk(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      await walk(new URL(`${entry.name}/`, directory), `${relative}/`);
    } else {
      files.push(relative);
    }
  }
}

async function exists(relative) {
  try {
    await stat(new URL(relative, DIST));
    return true;
  } catch {
    return false;
  }
}

if (!(await exists("index.html"))) {
  errors.push("Falta dist/index.html");
}

for (const forbidden of FORBIDDEN) {
  if (await exists(forbidden)) {
    errors.push(`No debe publicarse: dist/${forbidden}`);
  }
}

if (!(await exists("favicon.svg"))) {
  errors.push("Falta dist/favicon.svg");
}

if (!(await exists("build-info.json"))) {
  errors.push("Falta dist/build-info.json");
} else {
  const info = JSON.parse(await readFile(new URL("build-info.json", DIST), "utf8"));
  if (!info.version || !info.commit || !info.builtAt) {
    errors.push("build-info.json incompleto (version/commit/builtAt)");
  }
}

await walk(DIST);

let totalBytes = 0;
let gzipBytes = 0;

for (const file of files) {
  const data = await readFile(new URL(file, DIST));
  totalBytes += data.byteLength;
  if (/\.(js|css|html|json|svg)$/.test(file)) {
    gzipBytes += gzipSync(data).byteLength;
  }
  if (file.endsWith(".map")) {
    errors.push(`Source map público: dist/${file}`);
  }
  if (/\.(js|css|html)$/.test(file)) {
    const text = data.toString("utf8");
    if (text.includes("sourceMappingURL")) {
      errors.push(`sourceMappingURL en dist/${file}`);
    }
    if (/http:\/\/(?!www\.w3\.org\/)/.test(text)) {
      errors.push(`Recurso inseguro http:// en dist/${file}`);
    }
  }
}

if (totalBytes > MAX_TOTAL_BYTES) {
  errors.push(`dist demasiado grande: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
}
if (gzipBytes > MAX_GZIP_BYTES) {
  errors.push(`dist comprimido demasiado grande: ${(gzipBytes / 1024).toFixed(1)} KB gzip`);
}

if (await exists("index.html")) {
  const html = await readFile(new URL("index.html", DIST), "utf8");
  if (html.includes("/src/")) errors.push("index.html referencia /src/");
  if (html.includes("importmap")) errors.push("index.html conserva un importmap");
  if (!html.includes("./assets/")) errors.push("index.html no referencia ./assets/");
}

if (errors.length) {
  console.error("verify-dist: fallo\n");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `verify-dist: OK — ${files.length} archivos, ${(totalBytes / 1024).toFixed(1)} KB ` +
  `(${(gzipBytes / 1024).toFixed(1)} KB gzip)`,
);
