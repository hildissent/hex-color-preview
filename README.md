# Hex Color Preview

An Obsidian plugin that renders a small rounded color swatch next to hex color values in your notes.

> **Warning:** This plugin was created for personal use and is not actively maintained or supported. The bulk of the code was written by AI (Claude by Anthropic). Use at your own risk.

## Supported formats

- Inline code `` `#rrggbb` ``: the preferred convention, since it keeps Obsidian from treating a bare hex value as a tag
- Bare `#rrggbb` in source mode
- Escaped `\#rrggbb`
- 6- and 8-digit hex only (`#rrggbb`, `#rrggbbaa`). 3- and 4-digit shorthand is not supported, so tags like `#cc0` and numbers like `#2001` don't get swatches.

## Matching rules

- A code must stand alone. There is no swatch when it is preceded by a letter, digit, `_`, `&` or `/` (mid-word text, `&#123456;` entities, URL fragments), or followed by a letter, digit, `_`, `-` or `/` (longer tags such as `#cafe00-project`).
- In reading view, a tag gets a swatch only when the entire tag is a hex code.
- The **Ignored codes** setting lists hex codes that never get a swatch (for example `facade` for a `#facade` tag), one per line. Matching is whole-code and case-insensitive. The editor updates immediately; reading view updates on its next render.

## Install

There is no release build or community-plugin listing. Build it yourself:

```bash
mise install        # Node and pnpm versions are pinned in mise.toml
pnpm install
pnpm build
```

Then copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/hex-color-preview/` and enable the plugin.

`pnpm build:deploy` builds and copies the files into the author's own vault, using a hard-coded path in `package.json`. Edit that path before using it.

## License

[MIT](LICENSE)
