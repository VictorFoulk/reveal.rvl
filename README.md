# reveal.rvl

`reveal.rvl` is the public home for the `.rvl` file format: a portable ZIP package for reveal.js slide decks. The format stores presentation structure as JSON, theme CSS as a first-class package file, and optional media assets in a predictable `assets/` directory.

Author: Victor Foulk  
License: MIT

## What is in this repository

- `docs/SPEC.md` documents the `.rvl` package format in full.
- `schema/` contains JSON Schema files for the package JSON payloads.
- `src/rvl.mjs` is a small reference implementation for reading, validating, writing, and rendering `.rvl` packages.
- `examples/demo-source/` contains the readable source files used to build the demo package.
- `examples/demo.rvl` is generated from `examples/demo-source/` and exercises headings, paragraphs, speaker notes, theme CSS, and packaged image assets.
- `tools/` contains the minimum Node scripts needed to create, validate, render, and serve the demo.

## Quick start

```sh
npm install
npm run demo
```

`npm run demo` renders `examples/demo.rvl` into `demo/index.html`, copies the reveal.js runtime assets needed by that HTML file, and serves the result locally.

Useful scripts:

```sh
npm run demo:create  # rebuild examples/demo.rvl from examples/demo-source/
npm run demo:render  # render examples/demo.rvl into demo/
npm run check        # rebuild, render, and validate the demo package
```

## Format at a glance

An `.rvl` file is a ZIP archive with this required layout:

```text
manifest.json
deck/slides.json
deck/config.json
themes/theme.css
meta/document.json
assets/...
```

Only the `assets/` directory is optional. All other files are required in format version `1.0.0`.

The package identifies itself with:

```json
{
  "format": "rvl",
  "version": "1.0.0"
}
```

See [docs/SPEC.md](docs/SPEC.md) for the complete contract.

## Compatibility

This repository documents `.rvl` format version `1.0.0`. Consumers should reject packages with an unsupported `manifest.version` unless they explicitly implement a migration path.
