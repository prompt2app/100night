// 用无界面 Chromium 加载扩展做端到端测试；截图输出到 test/out/
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXT = path.join(ROOT, 'extension');
const OUT = path.join(ROOT, 'test/out');
const WITH_TIMER = process.argv.includes('--timer');
fs.mkdirSync(OUT, { recursive: true });

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-')), {
  channel: 'chromium', headless: true, colorScheme: 'light', viewport: { width: 900, height: 600 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const extId = new URL(sw.url()).host;

// 每个测试页用不同的假域名，模拟真实的不同网站
const PAGES = path.join(ROOT, 'test/pages');
const URLS = { light: 'http://news.test/light.html', native: 'http://darksite.test/native-dark.html', auto: 'http://autoscheme.test/auto-scheme.html' };
await ctx.route(/^http:\/\/[a-z]+\.test\//, (route) => {
  const f = path.join(PAGES, new URL(route.request().url()).pathname);
  if (fs.existsSync(f)) route.fulfill({ path: f, contentType: f.endsWith('.svg') ? 'image/svg+xml' : 'text/html; charset=utf-8' });
  else route.fulfill({ status: 404, body: '' });
});

const errors = [];
ctx.on('weberror', (e) => errors.push(e.page()?.url() + ' ' + String(e.error())));

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '✓ ' : '✗ ') + msg); if (!cond) fails++; };
const setS = (patch) => sw.evaluate(async (p) => {
  const { dusk } = await chrome.storage.local.get('dusk');
  await chrome.storage.local.set({ dusk: { ...DUSK.withDefaults(dusk), ...p } });
}, patch);
const bodyLum = (page) => page.evaluate(() => {
  const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number);
  return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
});
const hasDR = (page) => page.evaluate(() => !!document.querySelector('style.darkreader'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. 一直开：浅色页变暗，品牌色保留
await setS({ rule: 'always', sites: {} });
const p = await ctx.newPage();
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', (e) => errors.push('pageerror ' + e.message));
await p.goto(URLS.light); await wait(800);
ok((await bodyLum(p)) < 0.2, '一直开：浅色页变暗');
const headerColor = await p.evaluate(() => getComputedStyle(document.querySelector('header')).backgroundColor);
console.log('   顶栏颜色', headerColor);
await p.screenshot({ path: path.join(OUT, 'light-charcoal.png') });

// 1a. 深灰单色小图标反色，彩色图标保持
await wait(800);
const icons = await p.evaluate(() => [document.getElementById('ic-gray').dataset.duskIcon, document.getElementById('ic-color').dataset.duskIcon]);
ok(icons[0] === 'invert' && icons[1] === 'keep', '跨域深灰图标反色、彩色图标保持（' + icons.join(',') + '）');

// 1b. 网页用 JS 动态插入的样式（CSS-in-JS）也要变暗
await p.evaluate(() => { const st = document.createElement('style'); document.head.appendChild(st); st.sheet.insertRule('.dyn{background:#ffffff;color:#000;padding:10px}'); const d = document.createElement('div'); d.className = 'dyn'; d.id = 'dyn'; d.textContent = '动态样式'; document.body.appendChild(d); });
await wait(800);
const dynBg = await p.evaluate(() => getComputedStyle(document.getElementById('dyn')).backgroundColor);
ok(!/255, 255, 255/.test(dynBg), 'JS 动态插入的样式也变暗（' + dynBg + '）');

// B 站：拦截请求，只加载本地复现页。
const bili = await ctx.newPage();
await bili.route('https://*.bilibili.com/**', route => route.fulfill({ path: path.join(PAGES, 'bilibili.html') }));
await bili.goto('https://www.bilibili.com/video/test');
await wait(800);
const colors = () => bili.locator('button').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).color));
const overlays = await bili.locator('button').evaluateAll(nodes => nodes.map(n => getComputedStyle(n, '::before').backgroundColor));
ok(overlays.length === 3 && overlays.every(c => c === 'rgba(0, 0, 0, 0)'), 'B站按钮没有不透明遮罩：' + overlays);
const hot = await colors();
await bili.locator('button').nth(1).click();
await bili.mouse.move(0, 0);
const latest = await colors();
ok([...hot, ...latest].every(c => +c.match(/\d+/g)[1] >= 150) && hot[0] !== hot[1] && hot[0] === latest[1], 'B站评论排序和展开文字可读，选中色随切换变化：' + latest);
await bili.screenshot({ path: path.join(OUT, 'bili-comments.png') });
await bili.goto('https://member.bilibili.com/platform/upload-manager/opus');
await wait(800);
const bars = await bili.locator('.cc-header,.cc-nav-wrp').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).background));
ok(bars.length === 2 && bars.every(bg => !bg.includes('gradient') && /^rgb\([0-9]{1,2},/.test(bg)), 'B站创作中心顶栏和侧栏使用深色实底：' + bars);
await bili.screenshot({ path: path.join(OUT, 'bili-member.png') });
await bili.close();

// 2. 换配色，不刷新立即生效
for (const k of ['soft', 'black', 'warm']) {
  await setS({ preset: k }); await wait(500);
  await p.screenshot({ path: path.join(OUT, `light-${k}.png`) });
}
await setS({ preset: 'black' }); await wait(400);
ok((await bodyLum(p)) < 0.01, '切到纯黑，不刷新立即生效');
await setS({ preset: 'charcoal' });

// 3. 自带深色的网站不处理
const p2 = await ctx.newPage();
await p2.goto(URLS.native); await wait(800);
console.log('   状态', JSON.stringify(await sw.evaluate(async () => { const [t] = await chrome.tabs.query({ url: 'http://darksite.test/*' }); return chrome.tabs.sendMessage(t.id, { type: 'dusk-status' }); })), await p2.evaluate(() => getComputedStyle(document.body).backgroundColor));
ok(!(await hasDR(p2)), '自带深色网站：没有二次处理');
const st = await p2.evaluate(() => 0); // keep page
// 第二次打开走缓存
await p2.reload(); await wait(500);
ok(!(await hasDR(p2)), '自带深色网站：第二次打开直接用缓存');

// 4. 关闭规则 → 已打开页面立即恢复
await setS({ rule: 'off' }); await wait(400);
ok((await bodyLum(p)) > 0.9, '规则改成关闭：已打开页面立即恢复原样');

// 5. 跟随系统：系统切换深浅色，不刷新
await setS({ rule: 'system' }); await wait(300);
ok((await bodyLum(p)) > 0.9, '跟随系统 + 系统浅色：不变暗');
await p.emulateMedia({ colorScheme: 'dark' }); await wait(600);
ok((await bodyLum(p)) < 0.2, '系统切到深色：页面立即变暗');
await p.emulateMedia({ colorScheme: 'light' }); await wait(600);
ok((await bodyLum(p)) > 0.9, '系统切回浅色：页面立即恢复');

// 6. 跟随系统的网站：系统深色时网站自己变深，不应重复处理
const p3 = await ctx.newPage();
await p3.emulateMedia({ colorScheme: 'dark' });
await p3.goto(URLS.auto); await wait(800);
ok(!(await hasDR(p3)), '支持系统深色的网站：用网站自己的深色');

// 6b. 网站用整页反色滤镜做深色（Gitee）：不能再变暗一次；旧版本误存的「浅色」缓存也不能影响
await sw.evaluate(() => chrome.storage.local.set({ duskNative: { 'invertsite.test|d': { v: 'light', t: Date.now() } } }));
const p4 = await ctx.newPage();
await p4.emulateMedia({ colorScheme: 'dark' });
await p4.goto('http://invertsite.test/invert-dark.html'); await wait(800);
ok(!(await hasDR(p4)), '整页反色的网站：跟随规则时不重复变暗');
await setS({ sites: { 'invertsite.test': { mode: 'on' } } }); await wait(400);
ok(!(await hasDR(p4)), '整页反色的网站：始终深色时不会反回白色');
await p4.evaluate(() => { document.documentElement.className = 'override'; }); await wait(600);
ok((await hasDR(p4)) && (await bodyLum(p4)) < 0.2, '网站自己切到浅色：立即接手变暗');
await p4.evaluate(() => { document.documentElement.className = 'override dark'; }); await wait(600);
ok(!(await hasDR(p4)), '网站自己切回深色：立即停手');
await setS({ sites: { 'invertsite.test': { mode: 'on', engine: 'filter' } } });
await p4.evaluate(() => { document.documentElement.className = 'override'; }); await wait(600);
ok(await p4.evaluate(() => !!document.getElementById('dusk-filter')), '简单反色：不会把自己的滤镜当成网站的');
await p4.close();

// 7. 单站设置：这个网站不变暗
await setS({ rule: 'always', sites: { 'news.test': { mode: 'off' } } }); await wait(400);
ok((await bodyLum(p)) > 0.9, '单站设为不变暗：生效');
await setS({ sites: { 'news.test': { mode: 'auto', engine: 'filter' } } }); await wait(400);
ok(await p.evaluate(() => !!document.getElementById('dusk-filter')), '换成简单反色：生效');
await p.screenshot({ path: path.join(OUT, 'light-filter.png') });
await setS({ sites: {} }); await wait(400);

// 8. 按时间：当前在时段内变暗，时段外恢复
const hm = (d) => d.toTimeString().slice(0, 5);
const now = new Date();
await setS({ rule: 'time', from: hm(new Date(now - 3600e3)), to: hm(new Date(+now + 3600e3)) }); await wait(400);
ok((await bodyLum(p)) < 0.2, '按时间：时段内变暗');
await setS({ from: hm(new Date(+now + 3600e3)), to: hm(new Date(+now + 7200e3)) }); await wait(400);
ok((await bodyLum(p)) > 0.9, '按时间：时段外恢复');

if (WITH_TIMER) {
  // 真实等到下一分钟切换点，不碰设置，看页面自己变
  const next = new Date(Math.ceil((Date.now() + 1000) / 60000) * 60000);
  await setS({ from: hm(next), to: hm(new Date(+next + 3600e3)) }); await wait(400);
  ok((await bodyLum(p)) > 0.9, `按时间：${hm(next)} 之前保持浅色`);
  await wait(next - Date.now() + 2500);
  ok((await bodyLum(p)) < 0.2, `按时间：到 ${hm(next)} 自动变暗（没刷新、没改设置）`);
}

// 9. 面板截图
await setS({ rule: 'system', preset: 'charcoal', sites: {} });
await p.emulateMedia({ colorScheme: 'dark' }); await wait(500);
const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: 'http://news.test/light.html' }))[0].id);
const pop = await ctx.newPage();
await pop.setViewportSize({ width: 340, height: 600 });
await pop.goto(`chrome-extension://${extId}/src/popup.html?tab=${tabId}`); await wait(600);
await pop.screenshot({ path: path.join(OUT, 'popup.png'), fullPage: true });
await pop.click('#adv summary'); await pop.click('#rule button[data-v=time]'); await wait(400);
await pop.screenshot({ path: path.join(OUT, 'popup-advanced.png'), fullPage: true });
const tabId2 = await sw.evaluate(async () => (await chrome.tabs.query({ url: 'http://darksite.test/native-dark.html' }))[0].id);
await pop.goto(`chrome-extension://${extId}/src/popup.html?tab=${tabId2}`); await wait(600);
await pop.screenshot({ path: path.join(OUT, 'popup-native.png'), fullPage: true });

// 10. 真实网站
await setS({ rule: 'always' });
for (const [name, url] of [['wikipedia', 'https://zh.wikipedia.org/wiki/深色模式'], ['github', 'https://github.com/darkreader/darkreader']]) {
  try {
    const rp = await ctx.newPage();
    await rp.emulateMedia({ colorScheme: 'light' });
    await rp.goto(url, { waitUntil: 'load', timeout: 30000 }); await wait(2000);
    await rp.screenshot({ path: path.join(OUT, `site-${name}.png`) });
    console.log(`   截图 ${name}`);
  } catch (e) { console.log(`   ${name} 打不开：${e.message.split('\n')[0]}`); }
}

const own = errors.filter((e) => /dusk|DarkReader|chrome-extension|darkreader/i.test(e) && !/Unable to load image/.test(e)); // 后者是网站自己的坏图片，Dark Reader 只是提示
ok(own.length === 0, '控制台没有扩展报错' + (own.length ? '：' + own.join(' | ') : ''));
await ctx.close();
console.log(fails ? `\n${fails} 项失败` : '\n全部通过');
process.exit(fails ? 1 : 0);
