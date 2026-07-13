import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { readRvlPackage, renderDeckHtml } from "../src/rvl.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packagePath = path.join(repoRoot, "examples", "demo.rvl");
const outputRoot = path.join(repoRoot, "demo");

if (import.meta.url === `file://${process.argv[1]}`) {
  await renderDemo();
}

export async function renderDemo() {
  const result = await readRvlPackage(await readFile(packagePath));
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.message}`);
  }

  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });
  await mkdir(path.join(outputRoot, "vendor", "reveal.js", "dist"), { recursive: true });

  await cp(
    path.join(repoRoot, "node_modules", "reveal.js", "dist", "reveal.css"),
    path.join(outputRoot, "vendor", "reveal.js", "dist", "reveal.css")
  );
  await cp(
    path.join(repoRoot, "node_modules", "reveal.js", "dist", "reveal.js"),
    path.join(outputRoot, "vendor", "reveal.js", "dist", "reveal.js")
  );

  for (const asset of result.data.assets) {
    const targetPath = path.join(outputRoot, asset.path);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, asset.data);
  }

  await writeFile(path.join(outputRoot, "index.html"), renderDeckHtml(result.data), "utf8");
  console.log(`Rendered ${path.relative(repoRoot, path.join(outputRoot, "index.html"))}`);
}
