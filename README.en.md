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

<!-- guide:start -->
## How to use

### Dark mode, one click to turn on
**Follow the system, and dim automatically at the set time.** `Follow system` `By time` `Always on` `Close`

![Dark mode, one click to turn on](docs/guide/100night-popup.png)

Click the 100night icon on the toolbar and choose Follow system, By time, Always on or Off. At the set time, or when the system switches between dark and light, pages that are already open follow immediately, with no refresh.

1. In Chrome, open chrome://extensions (in Edge, open edge://extensions) and turn on "Developer mode" at the top right
2. Click "Load unpacked" and select the unzipped 100night folder
3. Click the 100night icon on the toolbar and choose a switching mode

### Four color schemes, your pick
**Charcoal, Soft, Pure black, Warm gray.** `Charcoal` `Soft` `Pure black` `Warm gray`

![Four color schemes, your pick](docs/guide/100night-presets.png)

Four color schemes for the same web page. The site's brand colors, like a blue header or red buttons, are kept in all four.

1. Open the panel and click the color you want under "Color scheme"
2. Use whichever you like, and switch any time

### Sites look good too
**GitHub, Wikipedia, and it looks easy on the eyes.** `Follow rules` `Always dark` `Don't dim`

![Sites look good too](docs/guide/100night-github.png)

![Sites look good too](docs/guide/100night-wikipedia.png)

Small dark gray icons are brightened automatically, while colorful logos and avatars are untouched. If the site is already dark, its own dark theme is used as is, with no extra processing.

1. Open the panel to see the current site
2. To follow the rules, choose "Follow rules"; to stay dark all the time, choose "Always dark"; to not dim, choose "Don't dim"

### By time and fine-tuning
**Set a time range, then tweak the brightness.** `By time` `Fine-tune`

![By time and fine-tuning](docs/guide/100night-settings.png)

After choosing "By time", set the start and end times, and it switches automatically at those times. Expand "Fine-tune" to drag the sliders for brightness, contrast, warmth and grayscale, and you can also check "Only for current site".

1. In the panel, choose "By time" and set the start and end times
2. Expand "Fine-tune" and drag the sliders until it feels comfortable
3. To apply only to this site, check "Only for" the current site

## More handy features

| Feature | How | Shortcut |
|---|---|---|
| Looks off? Switch to simple invert | If a site looks wrong in dark mode, click "Switch to simple invert" in the panel to use a simpler method. | `Switch to simple invert` |
| Slightly dim images | Photos are dimmed slightly rather than fully inverted, so they look more natural. | `Slightly dim images` |
| Restore defaults | If the fine-tuned brightness, contrast and other settings get messy, click "Restore defaults" to go back to the original look. | `Restore defaults` |
| Site already dark, no processing | When checked, if a site has its own dark mode, 100night won't process it again, avoiding messy colors. | `Don't process sites that are already dark` |

<!-- guide:end -->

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
