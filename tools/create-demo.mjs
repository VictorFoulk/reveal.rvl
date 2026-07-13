import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { writeRvlPackage } from "../src/rvl.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(repoRoot, "examples", "demo-source");
const outputPath = path.join(repoRoot, "examples", "demo.rvl");

const manifest = await readJson("manifest.json");
const config = await readJson(path.join("deck", "config.json"));
const slides = await readJson(path.join("deck", "slides.json"));
const themeCss = await readFile(path.join(sourceRoot, "themes", "theme.css"), "utf8");
const assetPath = path.join("assets", "rvl-package-diagram.svg");
const assetData = await readFile(path.join(sourceRoot, assetPath));

const result = await writeRvlPackage({
  document: {
    manifest,
    config,
    title: slides.title,
    slides: slides.slides
  },
  themeCss,
  assets: [
    {
      path: assetPath,
      data: assetData
    }
  ]
});

if (!result.ok) {
  throw new Error(`${result.error.code}: ${result.error.message}`);
}

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, result.data);
console.log(`Created ${path.relative(repoRoot, outputPath)}`);

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(sourceRoot, relativePath), "utf8"));
}
