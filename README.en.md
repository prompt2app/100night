<p align="center"><img src="extension/icons/128.png" width="88"></p>
<h1 align="center">100night</h1>
<p align="center">A good-looking, easy-to-tune dark mode extension for Chrome / Edge</p>
<p align="center"><a href="README.md">简体中文</a> · English</p>
<p align="center"><a href="https://github.com/prompt2app/100night/releases/latest">Download</a> · <a href="https://prompt2app.dev/en/apps/100night/">Website</a></p>

---

100night builds on Dark Reader's proven engine and redesigns the colors, the switching logic and the settings panel. (The UI is currently in Chinese.)

<p align="center">
  <img src="docs/popup.png" width="300">
  <img src="docs/site-github.png" width="520">
</p>

> Generated online with **[Prompt2App](https://prompt2app.dev)** — describe the app you want in one sentence and AI builds it.

## Features

- **Nicer dark colors** — Charcoal / Soft / Pure black / Warm gray presets; brand colors are kept, photos are slightly dimmed, never inverted
- **Dark icons get brightened** — many sites draw toolbar icons as dark-gray SVG images that vanish on a dark background. 100night analyzes the pixels and inverts small "transparent + dark + monochrome" icons, leaving colorful logos and avatars alone
- **Respects native dark themes** — if a site is already dark (or follows the system theme), it is left as is
- **One place for the schedule** — Follow system / By time / Always / Off. Open tabs switch **instantly without reloading**, and re-check after the computer wakes up
- **Current site first** — Follow rule / Always dark / Never dark for the current site, a one-click fallback to simple inversion, and fine-tuning scoped to one site
- **Dynamic styles handled** — an MV3-compliant main-world script watches CSS-in-JS changes
- **Privacy** — No account; settings stay on your computer. Only when you click "Send feedback" at the bottom of the popup and submit does it send what you typed (description, optional contact and screenshot) to prompt2app.cn. The update check only reads a version info file and sends no local data

## Install

Not yet in the stores. Load it in developer mode:

1. Download `100night-x.y.z.zip` from [Releases](https://github.com/prompt2app/100night/releases/latest) and unzip it to a permanent folder
2. Open `chrome://extensions` (or `edge://extensions`) and turn on Developer mode
3. Click "Load unpacked" and choose the unzipped folder

## Development

```bash
npm install
npm test                  # headless Chromium end-to-end tests, screenshots in test/out/
node test/e2e.mjs --timer # also waits for a real scheduled switch (~1 min)
```

## Credits

Dark mode engine by [Dark Reader](https://github.com/darkreader/darkreader) (MIT), see `extension/lib/darkreader.LICENSE`.

## License

MIT © prompt2app
