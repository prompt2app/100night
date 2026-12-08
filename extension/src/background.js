importScripts('shared.js', 'update.js');
const UPD = DUSK_UPDATE;

chrome.runtime.onInstalled.addListener(async () => {
  const { dusk } = await chrome.storage.local.get('dusk');
  if (!dusk) await chrome.storage.local.set({ dusk: DUSK.withDefaults({}) });
  UPD.check();
});

// 新版本提醒：启动时 + 每天检查一次；有新版就在图标上点个小圆点
chrome.runtime.onStartup.addListener(() => UPD.check());
// 商店版没有 alarms 权限（商店自动更新，不用每天检查），chrome.alarms 不存在
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === UPD.ALARM) UPD.check(); });
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c[UPD.KEYS.info] || c[UPD.KEYS.skip]) UPD.refreshBadge();
  if (c[UPD.KEYS.url]) UPD.check(); // 调试：改了检查地址就立即检查一次
});
UPD.ensureAlarm();
UPD.refreshBadge();

// 跨域样式表/图片代理：内容脚本受页面 CORS 限制，后台有 host 权限可以直接取
function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'dusk-fetch') {
    fetch(msg.url, { credentials: 'omit' })
      .then(async (r) => {
        const type = r.headers.get('content-type') || '';
        if (!r.ok) return sendResponse({ error: 'HTTP ' + r.status });
        if (/text|css|javascript|json|svg|xml/.test(type) || /\.css(\?|$)/.test(msg.url)) {
          sendResponse({ text: await r.text(), type });
        } else {
          sendResponse({ b64: toBase64(await r.arrayBuffer()), type });
        }
      })
      .catch((e) => sendResponse({ error: String(e) }));
    return true;
  }
});
