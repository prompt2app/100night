// 每个标签页自己判断该不该变暗：设置变了、系统深浅色变了、到了切换时间，都立刻生效，不用刷新。
(function () {
  if (window.__duskLoaded) return;
  window.__duskLoaded = true;

  const isTop = window === window.top;
  const host = topHost();
  const media = matchMedia('(prefers-color-scheme: dark)');
  const NATIVE_TTL = 7 * 86400e3;

  let settings = DUSK.withDefaults({});
  let nativeMap = {};
  let ready = false;
  let appliedKey = null;
  let status = { active: false, reason: 'init', engine: null };
  let detecting = false;
  let detectedThisPage = null; // 'dark' | 'light'
  let timer = null;
  let filterStyle = null;
  let flashStyle = null;
  let lastSamples = null;
  let inverted = false; // 网站自己给整页加了反色滤镜

  function topHost() {
    try { return window.top.location.hostname || location.hostname || 'local-file'; } catch (_) {}
    const anc = location.ancestorOrigins;
    if (anc && anc.length) { try { return new URL(anc[anc.length - 1]).hostname; } catch (_) {} }
    return location.hostname || 'local-file';
  }

  // Dark Reader 会往页面插内联 <script> 装代理，MV3 下会被 CSP 拦截并报错；
  // 代理已由 lib/darkreader-proxy.js 在页面主环境装好，这里直接跳过它的插入。
  const origInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function (node, ref) {
    if (node && node.tagName === 'SCRIPT' && node.classList.contains('darkreader--proxy')) return node;
    return origInsertBefore.call(this, node, ref);
  };

  // ---- Dark Reader 跨域抓取走后台 ----
  const bgFetch = (url) => /^(data|blob):/.test(url) || url.startsWith(location.origin + '/') ? fetch(url) : new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'dusk-fetch', url }, (r) => {
      if (chrome.runtime.lastError || !r || r.error) return reject(new Error((r && r.error) || 'fetch failed'));
      if (r.text != null) return resolve(new Response(r.text, { headers: { 'content-type': r.type } }));
      const bin = atob(r.b64), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      resolve(new Response(new Blob([arr], { type: r.type }), { headers: { 'content-type': r.type } }));
    });
  });
  DarkReader.setFetchMethod(bgFetch);

  // ---- 样式注入工具 ----
  function addStyle(css, id) {
    const el = document.createElement('style');
    el.id = id;
    el.textContent = css;
    (document.head || document.documentElement).appendChild(el);
    return el;
  }

  function showAntiFlash() {
    if (flashStyle) return;
    const p = DUSK.themeFor(settings, host);
    flashStyle = addStyle(`html,body{background-color:${p.darkSchemeBackgroundColor}!important}`, 'dusk-antiflash');
  }
  function hideAntiFlash() { if (flashStyle) { flashStyle.remove(); flashStyle = null; } }

  // ---- 网站自带深色检测：只在没处理过的原始页面上量 ----
  function lum(rgb) {
    const m = rgb && rgb.match(/[\d.]+/g);
    if (!m) return null;
    const [r, g, b, a = 1] = m.map(Number);
    if (a < 0.5) return null;
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function bgLumAt(el) {
    for (; el && el.nodeType === 1; el = el.parentElement) {
      const l = lum(getComputedStyle(el).backgroundColor);
      if (l != null) return l;
    }
    return null;
  }
  function measureNative() {
    // 全透明 = 浏览器默认白底
    const bodyL = bgLumAt(document.body) ?? bgLumAt(document.documentElement) ?? 1;
    const samples = [bodyL];
    const w = innerWidth, h = innerHeight;
    if (w > 0 && h > 0) {
      for (const [x, y] of [[0.5, 0.5], [0.5, 0.2], [0.25, 0.6], [0.75, 0.6], [0.5, 0.85]]) {
        const el = document.elementFromPoint(w * x, h * y);
        const l = el && el !== document.documentElement ? bgLumAt(el) : null;
        samples.push(l == null ? bodyL : l);
      }
    }
    lastSamples = samples.map((v) => +v.toFixed(3));
    const darkCount = samples.filter((l) => l < 0.12).length;
    return darkCount >= Math.ceil(samples.length / 2) ? 'dark' : 'light';
  }

  // 有的网站（如 Gitee）自带深色是给 html/body 整页加 filter:invert()，背景色读出来仍是白的。
  // 这种页面再变暗一次会被反回白色，所以实时读滤镜判断，不进缓存（网站自己能随时切换深浅）。
  function invertOf(el) {
    const m = el && getComputedStyle(el).filter.match(/invert\(([\d.]+)(%?)\)/);
    return !!m && (m[2] ? m[1] / 100 : +m[1]) > 0.5;
  }
  function siteInverted() {
    if (filterStyle) filterStyle.disabled = true; // 排除我们自己的简单反色
    const v = invertOf(document.documentElement) !== invertOf(document.body);
    if (filterStyle) filterStyle.disabled = false;
    return v;
  }
  function checkInverted() { if (ready && siteInverted() !== inverted) evaluate(); }
  function watchInverted() {
    const mo = new MutationObserver(checkInverted);
    const opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode', 'theme'] };
    mo.observe(document.documentElement, opts);
    const onBody = () => { if (document.body) mo.observe(document.body, opts); checkInverted(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onBody, { once: true });
    else onBody();
    window.addEventListener('load', checkInverted, { once: true });
    // 加载期间每帧看一次：样式表一生效就能在绘制前撤掉，不会闪白
    const tick = () => { checkInverted(); if (document.readyState !== 'complete') requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  function nativeKey() { return host + '|' + (media.matches ? 'd' : 'l'); }

  function knownNative() {
    if (detectedThisPage) return detectedThisPage;
    const n = nativeMap[nativeKey()];
    if (n && Date.now() - n.t < NATIVE_TTL) return n.v;
    return null;
  }

  function startDetect() {
    if (detecting) return;
    detecting = true;
    showAntiFlash();
    const run = () => {
      hideAntiFlash(); // 同步移除后立即测量，中间不会重绘
      if (siteInverted()) { detecting = false; evaluate(); return; }
      detectedThisPage = measureNative();
      detecting = false;
      if (isTop) {
        nativeMap[nativeKey()] = { v: detectedThisPage, t: Date.now() };
        chrome.storage.local.set({ duskNative: nativeMap });
      }
      evaluate();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(run), { once: true });
    else requestAnimationFrame(run);
  }

  // ---- 两种变暗方式 ----
  function enableFilter() {
    DarkReader.disable();
    DuskIcons.stop();
    if (filterStyle) return;
    filterStyle = addStyle(
      'html{filter:invert(.92) hue-rotate(180deg)!important;background:#fff!important}' +
      'img,video,picture,canvas,iframe,embed,object,svg image,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}',
      'dusk-filter');
  }
  function disableAll() {
    DarkReader.disable();
    DuskIcons.stop();
    if (filterStyle) { filterStyle.remove(); filterStyle = null; }
  }
  // 个别网站的单独修正：只对这个网站生效，不影响别的网站
  const SITE_FIXES = {
    // 创作中心新版导航的渐变带滚动偏移变量，引擎会保留原来的浅色。
    'member.bilibili.com': '#app.app_wrap--v2 .cc-header,#app.app_wrap--v2 .cc-nav-wrp{background:var(--darkreader-neutral-background)!important}\n',
    // 评论按钮的 ::before 覆盖文字，未定义的 --_container-color 被引擎补成了不透明底色。
    'www.bilibili.com': ':host(bili-text-button) .button::before{background-color:transparent!important}\n',
    // 首页卡片标签用 color-mix(var(--b)) 写的浅色底，引擎认不出，会留下白底；账号页深色卡片里的兑换码输入框会和底色融在一起
    'prompt2app.dev': '.k-tags span{background:color-mix(in srgb,var(--b) 22%,transparent)!important;color:color-mix(in srgb,var(--b) 60%,#fff)!important}\n' +
      '.acct-wallet .acct-redeem .text-in{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.22)!important;color:#fff!important}\n',
  };
  function siteFix() {
    for (const [h, css] of Object.entries(SITE_FIXES)) if (host === h || host.endsWith('.' + h)) return css;
    return '';
  }

  function enableDynamic() {
    if (filterStyle) { filterStyle.remove(); filterStyle = null; }
    const fixes = {
      invert: [], ignoreInlineStyle: [], ignoreImageAnalysis: [],
      css: (settings.dimImages
        ? 'img:not([src$=".svg"]):not([data-dusk-icon]),video,picture img{filter:brightness(.82) contrast(1.04)}\n'
        : '') + DuskIcons.CSS + siteFix(),
    };
    DarkReader.enable(DUSK.themeFor(settings, host), fixes);
    DuskIcons.start((url) => bgFetch(url).then((r) => r.blob()));
  }

  function apply(engine, reason) {
    const key = engine ? engine + JSON.stringify(DUSK.themeFor(settings, host)) + settings.dimImages : 'off';
    status = { active: !!engine, reason, engine };
    if (key === appliedKey) return;
    appliedKey = key;
    if (!engine) disableAll();
    else if (engine === 'filter') enableFilter();
    else enableDynamic();
  }

  function evaluate() {
    if (!ready) return;
    inverted = siteInverted();
    const site = DUSK.siteOf(settings, host);
    const want = site.mode === 'on' || (site.mode === 'auto' && DUSK.ruleActive(settings, media.matches));
    if (!want) { hideAntiFlash(); apply(null, site.mode === 'off' ? 'site-off' : 'rule'); scheduleTimer(); return; }

    // 网站已经整页反色成深色：「始终深色」也不能再处理，否则会反回白色
    if (inverted) { hideAntiFlash(); apply(null, 'native'); scheduleTimer(); return; }

    if (site.mode !== 'on' && settings.respectNative) {
      const n = knownNative();
      if (n === 'dark') { hideAntiFlash(); apply(null, 'native'); scheduleTimer(); return; }
      if (n == null && appliedKey == null) {
        if (isTop) { startDetect(); return; }
      }
    }
    apply(site.engine === 'filter' ? 'filter' : 'dynamic', site.mode === 'on' ? 'site-on' : 'rule');
    scheduleTimer();
  }

  // 按时间规则：精确定时 + 每分钟兜底（电脑睡眠唤醒后定时器可能失准）
  function scheduleTimer() {
    clearTimeout(timer);
    if (settings.rule !== 'time') return;
    const ms = Math.min(DUSK.msToNextBoundary(settings.from, settings.to, new Date()) + 500, 60e3);
    timer = setTimeout(evaluate, ms);
  }

  // ---- 事件 ----
  media.addEventListener('change', evaluate);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) evaluate(); });
  window.addEventListener('focus', evaluate);
  window.addEventListener('pageshow', evaluate);

  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    if (ch.dusk) settings = DUSK.withDefaults(ch.dusk.newValue);
    if (ch.duskNative) nativeMap = ch.duskNative.newValue || {};
    if (ch.dusk) evaluate();
  });

  chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
    if (!isTop || !msg) return;
    if (msg.type === 'dusk-status') {
      sendResponse({ host, ...status, native: inverted ? 'dark' : knownNative(), inverted, systemDark: media.matches, samples: lastSamples });
    } else if (msg.type === 'dusk-redetect') {
      // 先关掉效果再重新量一次
      appliedKey = null; disableAll(); detectedThisPage = null;
      delete nativeMap[nativeKey()];
      chrome.storage.local.set({ duskNative: nativeMap });
      requestAnimationFrame(() => { if (siteInverted()) { evaluate(); sendResponse({ native: 'dark' }); return; } detectedThisPage = measureNative(); nativeMap[nativeKey()] = { v: detectedThisPage, t: Date.now() }; chrome.storage.local.set({ duskNative: nativeMap }); evaluate(); sendResponse({ native: detectedThisPage }); });
      return true;
    }
  });

  // ---- 启动：先用缓存的上次设置立刻判断，避免白闪 ----
  chrome.storage.local.get(['dusk', 'duskNative'], (r) => {
    settings = DUSK.withDefaults(r.dusk);
    nativeMap = r.duskNative || {};
    ready = true;
    evaluate();
    watchInverted();
  });
})();
