# RVL File Format Specification

Version: `1.0.0`  
Author: Victor Foulk  
License: MIT

## Purpose

`.rvl` is a portable presentation package for reveal.js decks. It is designed to be easy to inspect, validate, generate, and render without requiring the original editing application.

The file itself is a ZIP archive. The archive contains required JSON files for document metadata, deck configuration, and slide content; a required CSS file for the deck theme; and optional packaged assets.

## Package Layout

Every `.rvl` package for format version `1.0.0` must contain these files:

```text
manifest.json
deck/slides.json
deck/config.json
themes/theme.css
meta/document.json
```

Packages may also contain asset files under:

```text
assets/
```

Consumers must ignore ZIP directory entries. Consumers may ignore unknown non-required files, but writers should avoid adding extension files unless they are namespaced and documented.

## ZIP Container Rules

- The package is a standard ZIP archive with the `.rvl` extension.
- JSON files must be valid UTF-8 JSON.
- `themes/theme.css` must be UTF-8 text.
- Asset paths must be relative POSIX-style paths under `assets/`.
- Asset paths must not be absolute paths.
- Asset paths must not contain `..` traversal segments after POSIX normalization.
- Writers should use stable, pretty-printed JSON ending with a trailing newline.
- Writers should sort asset paths before writing when deterministic output is desired.

The reference writer uses DEFLATE compression and a stable ZIP entry timestamp of `2026-01-01T00:00:00.000Z`; consumers must not depend on those writer details.

## Combined Document Model

The logical deck document combines:

- `manifest.json` as `document.manifest`
- `deck/config.json` as `document.config`
- `deck/slides.json.title` as `document.title`
- `deck/slides.json.slides` as `document.slides`

The combined document is the shape validated by `schema/rvl-document.schema.json`.

## `manifest.json`

Required object:

```json
{
  "format": "rvl",
  "version": "1.0.0",
  "createdAt": "2026-07-03T00:00:00.000Z",
  "updatedAt": "2026-07-03T00:00:00.000Z",
  "title": "RVL Format Demo"
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `format` | string | yes | Must be exactly `rvl`. |
| `version` | string | yes | Must be exactly `1.0.0` for this specification. |
| `createdAt` | string | yes | Must be an ISO 8601 date-time string. |
| `updatedAt` | string | yes | Must be an ISO 8601 date-time string. |
| `title` | string | yes | Must be non-empty. |

## `deck/config.json`

Required object:

```json
{
  "theme": "default",
  "transition": "slide",
  "controls": true,
  "progress": true,
  "center": true,
  "slideNumber": true
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `theme` | string | yes | Must be non-empty. |
| `transition` | string | yes | One of `none`, `fade`, `slide`, `convex`, `concave`, `zoom`. |
| `controls` | boolean | yes | Passed to reveal.js controls configuration. |
| `progress` | boolean | yes | Passed to reveal.js progress configuration. |
| `center` | boolean | yes | Passed to reveal.js center configuration. |
| `slideNumber` | boolean | yes | Passed to reveal.js slide number configuration. |

## `deck/slides.json`

Required object:

```json
{
  "title": "RVL Format Demo",
  "slides": []
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `title` | string | yes | Must be non-empty. |
| `slides` | array | yes | Must contain at least one slide node. |

### Slide Node

```json
{
  "id": "slide_intro",
  "title": "Introduction",
  "blocks": [],
  "notes": "Optional speaker notes."
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `id` | string | yes | Must be non-empty and unique within the deck by convention. |
| `title` | string | yes | Must be non-empty. |
| `blocks` | array | yes | Ordered list of slide blocks. May be empty. |
| `notes` | string | no | Speaker notes for presenter mode or export tools. |

The current validator requires non-empty IDs but does not enforce cross-deck uniqueness. Writers should generate stable unique IDs.

## Slide Blocks

Every block has:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `id` | string | yes | Must be non-empty and unique within the deck by convention. |
| `type` | string | yes | Discriminator for the block shape. |

### Heading Block

```json
{
  "id": "block_title",
  "type": "heading",
  "level": 1,
  "text": "RVL Format Demo"
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `level` | number | yes | One of `1`, `2`, `3`. |
| `text` | string | yes | Heading text. May be empty. |

Reference HTML mapping:

```html
<h1>RVL Format Demo</h1>
```

The tag is `h1`, `h2`, or `h3` based on `level`.

### Paragraph Block

```json
{
  "id": "block_body",
  "type": "paragraph",
  "text": "A portable reveal.js deck package."
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `text` | string | yes | Paragraph text. May be empty. |

Reference HTML mapping:

```html
<p>A portable reveal.js deck package.</p>
```

### Image Block

```json
{
  "id": "block_image",
  "type": "image",
  "assetId": "rvl-package-diagram.svg",
  "alt": "Diagram of an RVL package",
  "caption": "A single ZIP file contains JSON, CSS, and assets."
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `assetId` | string | yes | Must be non-empty. Resolves to `assets/{assetId}` by convention. |
| `alt` | string | yes | Alternative text. May be empty only when the image is decorative. |
| `caption` | string | no | Optional caption text. |

Reference HTML mapping:

```html
<figure>
  <img src="assets/rvl-package-diagram.svg" alt="Diagram of an RVL package">
  <figcaption>A single ZIP file contains JSON, CSS, and assets.</figcaption>
</figure>
```

## `themes/theme.css`

`themes/theme.css` is required and stores the package theme as CSS text. A minimal theme is:

```css
:root {
  --rvl-background: #ffffff;
  --rvl-foreground: #17202a;
}
```

Renderers may inject this CSS into the rendered document or copy it as a separate stylesheet. Theme CSS is package content; applications rendering untrusted packages should treat it as untrusted input and apply their own content security policy.

## `meta/document.json`

Required object:

```json
{
  "packageVersion": "1.0.0",
  "generator": "rvl-studio"
}
```

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `packageVersion` | string | yes | Must be `1.0.0`. |
| `generator` | string | yes | Must be `rvl-studio` for packages generated by the original writer. Other writers should preserve compatibility or clearly document their generator value. |

The original implementation validates the logical deck document and requires this file to exist. It does not use `meta/document.json` fields during deck validation.

## Validation

A valid `.rvl` package must:

1. Be a readable ZIP archive.
2. Include every required package file.
3. Contain valid JSON in required JSON files.
4. Combine into a valid document matching `schema/rvl-document.schema.json`.
5. Use `manifest.version` equal to `1.0.0`.
6. Keep asset files under safe `assets/` relative paths.

Reference error categories:

| Code | Meaning |
| --- | --- |
| `InvalidZip` | The file is not a readable ZIP archive. |
| `MissingRequiredFile` | One or more required package files are absent. |
| `InvalidJson` | A required JSON file cannot be parsed. |
| `InvalidDocument` | The combined document fails schema or version validation. |
| `InvalidAssetPath` | A package writer was asked to write an unsafe asset path. |
| `FileSystemError` | The host system failed while reading or writing a package. |

## Versioning

This specification covers format version `1.0.0`.

Consumers should reject unsupported `manifest.version` values unless they implement a documented migration. Writers should not silently emit new fields that older consumers are expected to understand.

Future versions should keep the top-level package structure stable when possible and add capability metadata before requiring new rendering behavior.

## Security Notes

Consumers should escape block text before rendering HTML. The reference renderer escapes text and attribute values from heading, paragraph, image alt, and caption fields.

Consumers should not extract asset paths directly to disk without normalizing and validating that each path remains under the intended output directory. ZIP entries outside `assets/` are not slide assets.

Theme CSS and SVG assets can have privacy or security implications in browser contexts. Renderers for untrusted packages should use a strict content security policy, avoid privileged browser contexts, and avoid executing package-provided JavaScript.
