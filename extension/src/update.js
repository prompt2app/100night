// 新版本提醒：本扩展是下载 zip「加载已解压的扩展程序」装的，浏览器不会自动更新。
// 后台每天从 prompt2app.dev 取一次最新版本信息（纯 GET，不带参数、不带 cookie、不发送任何本机数据），
// 有新版就在图标上点个小圆点、弹窗顶部提示。取不到（断网、404、格式不对）就什么都不做。
// background / popup 都会加载；顶层不访问 chrome.*，node 里可以直接 require 做单元测试。
(function (g) {
  const LATEST_URL = 'https://prompt2app.dev/apps/100night/latest.json';
  const ALARM = 'updateCheck';
  const KEYS = {
    info: 'updateInfo',     // 最近一次取到的最新版本信息（已校验、已清洗）
    skip: 'updateSkip',     // 用户点了「跳过此版本」的版本号
    url: 'updateCheckUrl',  // 调试用：覆盖检查地址，例如 http://127.0.0.1:8000/latest.json
  };
  const BADGE_COLOR = '#e8a33d';

  /** '1.10.0' → [1, 10, 0]；允许前缀 v，最多 4 段纯数字（和 manifest version 规则一致）；不合法返回 null */
  function parseVersion(v) {
    if (typeof v !== 'string') return null;
    const s = v.trim().replace(/^v/i, '');
    if (!/^\d{1,9}(\.\d{1,9}){0,3}$/.test(s)) return null;
    return s.split('.').map(Number);
  }

  /** 按数字逐段比较：a > b 返回 1，相等 0，小于 -1；任一不合法返回 null */
  function compareVersions(a, b) {
    const x = parseVersion(a), y = parseVersion(b);
    if (!x || !y) return null;
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const d = (x[i] || 0) - (y[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }

  function isNewer(remote, local) { return compareVersions(remote, local) === 1; }

  /** 只接受 https 链接（本机 http 仅用于调试），其他一律丢弃 */
  function safeUrl(u) {
    if (typeof u !== 'string') return '';
    try {
      const url = new URL(u.trim());
      if (url.protocol === 'https:') return url.href;
      if (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return url.href;
    } catch (_) { /* 不是合法网址 */ }
    return '';
  }

  const LANG_KEY = /^[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})?$/; // zh / en / ja / zh-TW；顺带挡掉 __proto__ 这类 key
  function langMap(v, pick) {
    const out = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    for (const [k, val] of Object.entries(v)) {
      if (!LANG_KEY.test(k)) continue;
      const p = pick(val);
      if (p) out[k] = p;
    }
    return out;
  }

  /** 校验并清洗 latest.json；版本号不合法就返回 null */
  function parseLatest(j) {
    if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
    if (!parseVersion(j.version)) return null;
    const notes = langMap(j.notes, (arr) => {
      if (!Array.isArray(arr)) return null;
      const a = arr.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim().slice(0, 300)).slice(0, 10);
      return a.length ? a : null;
    });
    const page = typeof j.page === 'string' ? (safeUrl(j.page) ? { en: safeUrl(j.page) } : {}) : langMap(j.page, safeUrl);
    const ext = safeUrl(j.downloads && j.downloads.extension);
    return {
      version: j.version.trim().replace(/^v/i, ''),
      date: typeof j.date === 'string' ? j.date.slice(0, 32) : '',
      notes,
      page,
      downloads: ext ? { extension: ext } : {},
    };
  }

  /** 按语言取值，找不到依次用中文、英文、第一个（界面语言见 _locales） */
  function pickLang(map, lang) {
    if (!map || typeof map !== 'object') return undefined;
    return map[lang] ?? map.zh ?? map.en ?? Object.values(map)[0];
  }

  function notesFor(info, lang, max = 3) {
    const a = pickLang(info && info.notes, lang);
    return Array.isArray(a) ? a.slice(0, max) : [];
  }

  /** 有比当前版本新、且没被跳过的版本就返回它，否则 null */
  function pendingUpdate(info, skipped, current) {
    if (!info || !isNewer(info.version, current)) return null;
    if (skipped && compareVersions(info.version, skipped) !== 1) return null;
    return info;
  }

  /** 下载按钮：优先 zip 直链，没有就用介绍页 */
  function downloadUrl(info, lang) {
    return (info && info.downloads && info.downloads.extension) || pickLang(info && info.page, lang) || '';
  }

  // ---------- 下面用到 chrome.*，只在扩展里调用 ----------

  /** 从 Chrome 应用商店装的（manifest 里有商店加上的 update_url）由商店自动更新，不用提醒 */
  const storeInstall = () => 'update_url' in chrome.runtime.getManifest();

  async function getPending() {
    if (storeInstall()) return null;
    const st = await chrome.storage.local.get([KEYS.info, KEYS.skip]);
    return pendingUpdate(st[KEYS.info], st[KEYS.skip], chrome.runtime.getManifest().version);
  }

  /** 图标小圆点：有待更新的版本就显示，否则清掉（本扩展别处不用徽标） */
  async function refreshBadge() {
    try {
      const u = await getPending();
      await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
      await chrome.action.setBadgeText({ text: u ? ' ' : '' });
    } catch (_) { /* ignore */ }
  }

  /** 取一次最新版本信息并存起来；任何错误都静默返回 null */
  async function check(fetchImpl) {
    try {
      if (storeInstall()) return null;
      const o = await chrome.storage.local.get(KEYS.url);
      const url = (typeof o[KEYS.url] === 'string' && o[KEYS.url].trim()) || LATEST_URL;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      let r;
      try {
        r = await (fetchImpl || fetch)(url, { method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: ctl.signal });
      } finally { clearTimeout(timer); }
      if (!r.ok) return null;
      const info = parseLatest(await r.json());
      if (!info) return null;
      await chrome.storage.local.set({ [KEYS.info]: info });
      return info;
    } catch (_) {
      return null;
    }
  }

  /** 每天一次的定时检查（已存在就不重建，避免一直往后推） */
  async function ensureAlarm() {
    if (storeInstall() || !chrome.alarms) return;
    const a = await chrome.alarms.get(ALARM);
    if (!a) chrome.alarms.create(ALARM, { delayInMinutes: 24 * 60, periodInMinutes: 24 * 60 });
  }

  const api = {
    LATEST_URL, ALARM, KEYS,
    parseVersion, compareVersions, isNewer, safeUrl, parseLatest, pickLang, notesFor, pendingUpdate, downloadUrl,
    getPending, refreshBadge, check, ensureAlarm,
  };
  g.DUSK_UPDATE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
