import path from "node:path";

import JSZip from "jszip";

export const CURRENT_RVL_FORMAT_VERSION = "1.0.0";

export const REQUIRED_PACKAGE_FILES = [
  "manifest.json",
  "deck/slides.json",
  "deck/config.json",
  "themes/theme.css",
  "meta/document.json"
];

export const TRANSITIONS = ["none", "fade", "slide", "convex", "concave", "zoom"];

const ZIP_FILE_DATE = new Date("2026-01-01T00:00:00.000Z");

export async function readRvlPackage(bytes) {
  let zip;

  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    return failure("InvalidZip", "The file is not a readable .rvl ZIP package.");
  }

  const missingFile = REQUIRED_PACKAGE_FILES.find((filePath) => zip.file(filePath) === null);
  if (missingFile) {
    return failure("MissingRequiredFile", `The .rvl package is missing required file: ${missingFile}`);
  }

  const manifestResult = await readJsonFile(zip, "manifest.json");
  if (!manifestResult.ok) return manifestResult;

  const slidesResult = await readJsonFile(zip, "deck/slides.json");
  if (!slidesResult.ok) return slidesResult;

  const configResult = await readJsonFile(zip, "deck/config.json");
  if (!configResult.ok) return configResult;

  const metaResult = await readJsonFile(zip, "meta/document.json");
  if (!metaResult.ok) return metaResult;

  const themeCss = await zip.file("themes/theme.css").async("text");
  const document = combineDocumentParts(manifestResult.data, configResult.data, slidesResult.data);
  const validationReport = validateRvlDocument(document);

  if (!validationReport.valid) {
    return failure("InvalidDocument", "The .rvl package contains invalid deck data.", validationReport);
  }

  return {
    ok: true,
    data: {
      document,
      themeCss,
      meta: metaResult.data,
      assets: await readAssets(zip),
      validationReport
    }
  };
}

export async function writeRvlPackage({ document, themeCss, assets = [], meta }) {
  const validationReport = validateRvlDocument(document);
  if (!validationReport.valid) {
    return failure("InvalidDocument", "Cannot write invalid .rvl deck data.", validationReport);
  }

  const invalidAsset = assets.find((asset) => !isSafeAssetPath(asset.path));
  if (invalidAsset) {
    return failure("InvalidAssetPath", `Asset path is not allowed in .rvl packages: ${invalidAsset.path}`);
  }

  const zip = new JSZip();
  const slidesPayload = {
    title: document.title,
    slides: document.slides
  };
  const documentMeta = meta ?? {
    packageVersion: "1.0.0",
    generator: "rvl-studio"
  };

  addTextFile(zip, "manifest.json", stableJson(document.manifest));
  addTextFile(zip, "deck/slides.json", stableJson(slidesPayload));
  addTextFile(zip, "deck/config.json", stableJson(document.config));
  addTextFile(zip, "themes/theme.css", themeCss ?? defaultThemeCss());
  addTextFile(zip, "meta/document.json", stableJson(documentMeta));

  for (const asset of [...assets].sort((left, right) => left.path.localeCompare(right.path))) {
    zip.file(asset.path, asset.data, { createFolders: false, date: ZIP_FILE_DATE });
  }

  return {
    ok: true,
    data: await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: {
        level: 9
      },
      platform: "UNIX"
    })
  };
}

export function validateRvlDocument(value) {
  const issues = [];

  if (!isRecord(value)) {
    return invalid([{ path: "", message: "Document must be an object." }]);
  }

  validateManifest(value.manifest, "manifest", issues);
  validateConfig(value.config, "config", issues);
  requireNonEmptyString(value.title, "title", issues);

  if (!Array.isArray(value.slides)) {
    issues.push({ path: "slides", message: "Slides must be an array." });
  } else if (value.slides.length === 0) {
    issues.push({ path: "slides", message: "Slides must contain at least one slide." });
  } else {
    value.slides.forEach((slide, index) => validateSlide(slide, `slides.${index}`, issues));
  }

  return issues.length === 0 ? { valid: true, issues: [] } : invalid(issues);
}

export function renderDeckHtml({ document, themeCss }) {
  const slides = document.slides.map(renderSlideHtml).join("\n");
  const config = {
    controls: document.config.controls,
    progress: document.config.progress,
    center: document.config.center,
    slideNumber: document.config.slideNumber,
    transition: document.config.transition
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(document.title)}</title>
  <link rel="stylesheet" href="vendor/reveal.js/dist/reveal.css">
  <style>
${themeCss ?? defaultThemeCss()}
  </style>
</head>
<body>
  <div class="reveal">
    <div class="slides">
${slides}
    </div>
  </div>
  <script src="vendor/reveal.js/dist/reveal.js"></script>
  <script>
    Reveal.initialize(${JSON.stringify(config, null, 6)});
  </script>
</body>
</html>
`;
}

export function defaultThemeCss() {
  return `:root {
  --rvl-background: #ffffff;
  --rvl-foreground: #17202a;
}

body {
  background: var(--rvl-background);
  color: var(--rvl-foreground);
}
`;
}

function validateManifest(value, basePath, issues) {
  if (!isRecord(value)) {
    issues.push({ path: basePath, message: "Manifest must be an object." });
    return;
  }

  requireExact(value.format, "rvl", `${basePath}.format`, issues);
  requireExact(value.version, CURRENT_RVL_FORMAT_VERSION, `${basePath}.version`, issues);
  requireDateTime(value.createdAt, `${basePath}.createdAt`, issues);
  requireDateTime(value.updatedAt, `${basePath}.updatedAt`, issues);
  requireNonEmptyString(value.title, `${basePath}.title`, issues);
}

function validateConfig(value, basePath, issues) {
  if (!isRecord(value)) {
    issues.push({ path: basePath, message: "Config must be an object." });
    return;
  }

  requireNonEmptyString(value.theme, `${basePath}.theme`, issues);
  if (!TRANSITIONS.includes(value.transition)) {
    issues.push({ path: `${basePath}.transition`, message: `Transition must be one of: ${TRANSITIONS.join(", ")}.` });
  }

  for (const key of ["controls", "progress", "center", "slideNumber"]) {
    if (typeof value[key] !== "boolean") {
      issues.push({ path: `${basePath}.${key}`, message: "Value must be a boolean." });
    }
  }
}

function validateSlide(value, basePath, issues) {
  if (!isRecord(value)) {
    issues.push({ path: basePath, message: "Slide must be an object." });
    return;
  }

  requireNonEmptyString(value.id, `${basePath}.id`, issues);
  requireNonEmptyString(value.title, `${basePath}.title`, issues);

  if (!Array.isArray(value.blocks)) {
    issues.push({ path: `${basePath}.blocks`, message: "Blocks must be an array." });
  } else {
    value.blocks.forEach((block, index) => validateBlock(block, `${basePath}.blocks.${index}`, issues));
  }

  if ("notes" in value && typeof value.notes !== "string") {
    issues.push({ path: `${basePath}.notes`, message: "Notes must be a string when present." });
  }
}

function validateBlock(value, basePath, issues) {
  if (!isRecord(value)) {
    issues.push({ path: basePath, message: "Block must be an object." });
    return;
  }

  requireNonEmptyString(value.id, `${basePath}.id`, issues);

  switch (value.type) {
    case "heading":
      if (![1, 2, 3].includes(value.level)) {
        issues.push({ path: `${basePath}.level`, message: "Heading level must be 1, 2, or 3." });
      }
      requireString(value.text, `${basePath}.text`, issues);
      break;
    case "paragraph":
      requireString(value.text, `${basePath}.text`, issues);
      break;
    case "image":
      requireNonEmptyString(value.assetId, `${basePath}.assetId`, issues);
      requireString(value.alt, `${basePath}.alt`, issues);
      if ("caption" in value) {
        requireString(value.caption, `${basePath}.caption`, issues);
      }
      break;
    default:
      issues.push({ path: `${basePath}.type`, message: "Block type must be heading, paragraph, or image." });
  }
}

function renderSlideHtml(slide) {
  const blocks = slide.blocks.map(renderBlockHtml).join("\n");
  const notes = slide.notes ? `\n      <aside class="notes">${escapeHtml(slide.notes)}</aside>` : "";

  return `      <section data-rvl-slide-id="${escapeAttribute(slide.id)}">
${blocks}${notes}
      </section>`;
}

function renderBlockHtml(block) {
  switch (block.type) {
    case "heading":
      return `        <h${block.level}>${escapeHtml(block.text)}</h${block.level}>`;
    case "paragraph":
      return `        <p>${escapeHtml(block.text)}</p>`;
    case "image": {
      const caption = block.caption ? `\n          <figcaption>${escapeHtml(block.caption)}</figcaption>` : "";
      return `        <figure>
          <img src="assets/${encodeURIComponent(block.assetId)}" alt="${escapeAttribute(block.alt)}">${caption}
        </figure>`;
    }
    default:
      throw new Error(`Unsupported block type: ${block.type}`);
  }
}

async function readJsonFile(zip, filePath) {
  try {
    return {
      ok: true,
      data: JSON.parse(await zip.file(filePath).async("text"))
    };
  } catch {
    return failure("InvalidJson", `The .rvl package file is not valid JSON: ${filePath}`);
  }
}

async function readAssets(zip) {
  const assetPaths = Object.keys(zip.files)
    .filter((filePath) => !zip.files[filePath].dir && filePath.startsWith("assets/"))
    .sort((left, right) => left.localeCompare(right));
  const assets = [];

  for (const assetPath of assetPaths) {
    if (!isSafeAssetPath(assetPath)) {
      continue;
    }

    assets.push({
      path: assetPath,
      data: await zip.files[assetPath].async("nodebuffer")
    });
  }

  return assets;
}

function combineDocumentParts(manifest, config, slidesPayload) {
  if (!isRecord(slidesPayload)) {
    return {
      manifest,
      config,
      title: "",
      slides: []
    };
  }

  return {
    manifest,
    config,
    title: slidesPayload.title,
    slides: slidesPayload.slides
  };
}

function addTextFile(zip, filePath, content) {
  zip.file(filePath, content, { createFolders: false, date: ZIP_FILE_DATE });
}

function stableJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function isSafeAssetPath(assetPath) {
  const normalized = path.posix.normalize(assetPath);

  return (
    assetPath === normalized &&
    normalized.startsWith("assets/") &&
    !normalized.includes("../") &&
    !path.posix.isAbsolute(normalized)
  );
}

function requireExact(value, expected, fieldPath, issues) {
  if (value !== expected) {
    issues.push({ path: fieldPath, message: `Value must be ${JSON.stringify(expected)}.` });
  }
}

function requireString(value, fieldPath, issues) {
  if (typeof value !== "string") {
    issues.push({ path: fieldPath, message: "Value must be a string." });
  }
}

function requireNonEmptyString(value, fieldPath, issues) {
  if (typeof value !== "string" || value.length === 0) {
    issues.push({ path: fieldPath, message: "Value must be a non-empty string." });
  }
}

function requireDateTime(value, fieldPath, issues) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    issues.push({ path: fieldPath, message: "Value must be an ISO 8601 date-time string." });
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function invalid(issues) {
  return {
    valid: false,
    issues
  };
}

function failure(code, message, validationReport) {
  return {
    ok: false,
    error: {
      code,
      message,
      validationReport
    }
  };
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
