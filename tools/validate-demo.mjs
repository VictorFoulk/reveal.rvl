import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { REQUIRED_PACKAGE_FILES, readRvlPackage } from "../src/rvl.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packagePath = path.join(repoRoot, "examples", "demo.rvl");
const result = await readRvlPackage(await readFile(packagePath));

if (!result.ok) {
  throw new Error(`${result.error.code}: ${result.error.message}`);
}

const missing = REQUIRED_PACKAGE_FILES.filter((filePath) => filePath.length === 0);
if (missing.length > 0) {
  throw new Error(`Internal required-file list is invalid: ${missing.join(", ")}`);
}

console.log(`Validated examples/demo.rvl with ${result.data.document.slides.length} slides and ${result.data.assets.length} asset(s).`);
