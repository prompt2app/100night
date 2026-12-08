// 新版本提醒的端到端测试：无界面 Chromium 加载扩展，检查地址指向本机假 latest.json，
// 检查图标小圆点、弹窗顶部提示、「跳过此版本」、取不到时静默。截图输出到 test/out/（或第一个参数指定的目录）。
// 用法：npm run test:update [-- 截图目录]
import { chromium } from 'playwright';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXT = path.join(ROOT, 'extension');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'test/out'));
fs.mkdirSync(OUT, { recursive: true });

const LATEST = {
  slug: '100night', name: '百夜 100night', version: '9.10.0', date: '2026-12-07',
  notes: {
    zh: ['新增：按网站记住亮度和对比度', '修复：部分网站切换标签后闪白', '配色预设加了「墨绿」', '第四条不应显示'],
    en: ['New: per-site brightness', 'Fix: white flash', 'New preset', 'hidden'],
  },
  page: { zh: 'https://prompt2app.dev/zh/apps/100night', en: 'https://prompt2app.dev/en/apps/100night' },
  downloads: { extension: 'https://prompt2app.dev/dl/100night-9.10.0.zip' },
};
const reqs = [];
let serve404 = false;
const server = http.createServer((req, res) => {
  reqs.push({ url: req.url, method: req.method, headers: req.headers });
  if (req.url === '/site.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end('<title>site</title><h1>Hello</h1>'); }
  if (serve404 || req.url !== '/latest.json') { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(LATEST));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-upd-')), {
  channel: 'chromium', headless: true, colorScheme: 'dark', viewport: { width: 900, height: 600 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const extId = new URL(sw.url()).host;

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '✓ ' : '✗ ') + msg); if (!cond) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(100); } return false; };
const badge = () => sw.evaluate(() => chrome.action.getBadgeText({}));
const stored = () => sw.evaluate(() => chrome.storage.local.get(['updateInfo', 'updateSkip']));

ok(await sw.evaluate(async () => !!(await chrome.alarms.get('updateCheck'))), '注册了每天一次的检查（alarms）');

// 1. 取不到（404）：什么都不显示
serve404 = true;
await sw.evaluate((u) => chrome.storage.local.set({ updateCheckUrl: u }), BASE + '/latest.json');
await until(() => reqs.length >= 1);
await wait(500);
ok(!(await stored()).updateInfo && (await badge()) === '', '404 时静默：不保存、无小圆点');

// 2. 有新版：小圆点 + 弹窗提示
serve404 = false;
reqs.length = 0;
// 先换成另一个本地地址（返回 404）再换回来，触发重新检查；不能清空——清空会去读线上真实的 latest.json，把测试数据覆盖掉
await sw.evaluate((u) => chrome.storage.local.set({ updateCheckUrl: u }), BASE + '/missing.json');
await sw.evaluate((u) => chrome.storage.local.set({ updateCheckUrl: u }), BASE + '/latest.json');
ok(await until(async () => (await stored()).updateInfo?.version === '9.10.0'), '取到并保存了新版本信息');
ok(await until(async () => (await badge()) === ' '), '图标显示小圆点');
const r = reqs.find((x) => x.url === '/latest.json');
const site = await ctx.newPage();
await site.goto(BASE + '/site.html');
const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: 'http://127.0.0.1/*' }))[0]?.id);
ok(r && r.method === 'GET' && !r.url.includes('?') && !r.headers.cookie, '纯 GET，不带参数、不带 cookie');
console.log('   请求头', JSON.stringify(r && r.headers));

const pop = await ctx.newPage();
await pop.setViewportSize({ width: 340, height: 600 });
await pop.goto(`chrome-extension://${extId}/src/popup.html?tab=${tabId}`); await wait(600);
const box = pop.locator('#updateNotice');
ok(await box.isVisible(), '弹窗顶部显示新版本提示');
ok((await box.locator('.upd-title').textContent()) === '新版本 9.10.0 可用', '标题带版本号');
ok((await box.locator('li').count()) === 3, '最多显示 3 条更新说明');
ok((await box.locator('a.primary').getAttribute('href')) === LATEST.downloads.extension, '「下载新版」指向 zip');
ok((await box.locator('a:not(.primary)').getAttribute('href')) === LATEST.page.zh, '「更新内容」指向介绍页');
await pop.screenshot({ path: path.join(OUT, '100night-popup-update.png'), fullPage: true });

// 浏览器内置页面（新标签页等）上弹窗整体变灰不可点，但更新提示要正常可点
await pop.goto(`chrome-extension://${extId}/src/popup.html`); await wait(600);
ok(await pop.evaluate(() => document.body.classList.contains('disabled-page')), '（内置页面上打开弹窗）');
ok(await pop.evaluate(() => getComputedStyle(document.getElementById('updateNotice')).pointerEvents !== 'none'), '内置页面上提示仍可点击');
await pop.screenshot({ path: path.join(OUT, '100night-popup-update-builtin-page.png'), fullPage: true });

// 3. 跳过此版本：提示和小圆点都消失
await box.locator('.upd-skip').click();
ok(await until(async () => !(await box.isVisible())), '点「跳过此版本」后提示消失');
ok(await until(async () => (await badge()) === ''), '小圆点也消失');
ok((await stored()).updateSkip === '9.10.0', '记住了跳过的版本');

console.log(fails ? `\n${fails} 项失败` : '\n全部通过', '截图：', OUT);
await ctx.close();
server.close();
process.exit(fails ? 1 : 0);
