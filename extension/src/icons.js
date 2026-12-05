// 深色单色小图标识别：很多网站用 <img src="xx.svg"> 画深灰图标，变暗后看不见。
// 分析图片像素：透明底 + 深色 + 不怎么有彩色 → 标记 data-dusk-icon，由 CSS 反色成浅色。
(function (g) {
  const MAX = 64;            // 只看显示尺寸 <= 64px 的图
  const cache = new Map();   // src -> 'invert' | 'keep' | Promise
  let fetcher = null;
  let observer = null;
  let running = false;
  let canvas, ctx;

  const CSS = 'img[data-dusk-icon="invert"]{filter:invert(.9) hue-rotate(180deg)!important}';

  function loadImg(url) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('load'));
      im.src = url;
    });
  }

  async function toDrawable(src) {
    // 同源或 data: 直接画；跨域先经后台取回，转成本页 blob: 再画，避免画布被污染
    if (/^data:/.test(src) || src.startsWith(location.origin + '/')) return loadImg(src);
    const blob = await fetcher(src);
    const url = URL.createObjectURL(blob);
    try { return await loadImg(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
  }

  function analyze(im) {
    const S = 32;
    if (!canvas) { canvas = document.createElement('canvas'); canvas.width = canvas.height = S; ctx = canvas.getContext('2d', { willReadFrequently: true }); }
    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(im, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    let transparent = 0, opaque = 0, lumSum = 0, satSum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255;
      if (a < 0.1) { transparent++; continue; }
      opaque++;
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      lumSum += 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      satSum += mx === 0 ? 0 : (mx - mn) / mx;
    }
    const total = S * S;
    if (!opaque || transparent / total < 0.25) return 'keep';   // 不透明的是图片，不是图标
    const lum = lumSum / opaque, sat = satSum / opaque;
    return lum < 0.4 && sat < 0.3 ? 'invert' : 'keep';
  }

  function classify(src) {
    let v = cache.get(src);
    if (!v) {
      v = toDrawable(src).then(analyze).catch(() => 'keep').then((r) => { cache.set(src, r); return r; });
      cache.set(src, v);
    }
    return Promise.resolve(v);
  }

  function check(img) {
    if (!running || img.dataset.duskIcon) return;
    const src = img.currentSrc || img.src;
    if (!src) return;
    const go = () => {
      const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
      if (!w || !h || w > MAX || h > MAX) return;
      classify(src).then((r) => { if (running && (img.currentSrc || img.src) === src) img.dataset.duskIcon = r; });
    };
    if (img.complete) go(); else img.addEventListener('load', go, { once: true });
  }

  function scan(root) {
    if (root.tagName === 'IMG') return check(root);
    if (root.querySelectorAll) root.querySelectorAll('img').forEach(check);
  }

  g.DuskIcons = {
    CSS,
    start(fetchBlob) {
      fetcher = fetchBlob;
      if (running) return;
      running = true;
      const begin = () => {
        scan(document);
        observer = new MutationObserver((ms) => {
          for (const m of ms) {
            if (m.type === 'attributes') { delete m.target.dataset.duskIcon; check(m.target); }
            else m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n));
          }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset'] });
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin, { once: true }); else begin();
    },
    stop() {
      running = false;
      if (observer) { observer.disconnect(); observer = null; }
      document.querySelectorAll('img[data-dusk-icon]').forEach((i) => delete i.dataset.duskIcon);
    },
  };
})(globalThis);
