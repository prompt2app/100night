const $ = (id) => document.getElementById(id);
// 界面文字取自 _locales（中文 / 英文 / 日文，其他语言用英文）
const msg = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || key;
const LANG = msg('lang'); // zh | en | ja，和当前界面语言一致，用于更新说明
function applyI18n() {
  document.documentElement.lang = { zh: 'zh-CN', ja: 'ja' }[LANG] || 'en';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = msg(el.dataset.i18n); });
  // 「只用于 <网站>」：网站名在句中的位置因语言而异
  const [before, after = ''] = msg('scopeOnly', '%HOST%').split('%HOST%');
  $('scopeText').replaceChildren(before, $('scopeHost'), after);
  sizeSliderLabels();
  $('adv').addEventListener('toggle', sizeSliderLabels);
}
// 滑块标签列按最长的那个对齐（各语言长度不同）；细调收起时量不到就先不设
function sizeSliderLabels() {
  const w = Math.max(...[...document.querySelectorAll('.slider > span')].map((e) => e.getBoundingClientRect().width));
  if (w > 0) document.body.style.setProperty('--slider-label', Math.ceil(w) + 'px');
}
applyI18n();
const cap = (k) => k[0].toUpperCase() + k.slice(1);
const RULE_LABEL = (r) => msg('rule' + cap(r));
let S = DUSK.withDefaults({});
let host = null;
let tabId = null;
let status = null;

async function save() {
  await chrome.storage.local.set({ dusk: S });
  render();
  setTimeout(refreshStatus, 250);
}

function site() { return DUSK.siteOf(S, host); }
function setSite(patch) {
  const cur = { ...(S.sites[host] || {}), ...patch };
  // 全是默认值就删掉，保持存储干净
  if ((cur.mode || 'auto') === 'auto' && (cur.engine || 'dynamic') === 'dynamic' && !cur.preset && !cur.tune) delete S.sites[host];
  else S.sites[host] = cur;
}

function segBind(el, get, set) {
  el.querySelectorAll('button').forEach((b) => b.onclick = () => { set(b.dataset.v); save(); });
  return () => el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === get()));
}

let renderSiteMode, renderRule;

function buildPresets() {
  const box = $('presets');
  for (const [k, p] of Object.entries(DUSK.PRESETS)) {
    const b = document.createElement('button');
    b.className = 'preset'; b.dataset.k = k;
    b.innerHTML = `<div class="swatch" style="background:${p.bg};color:${p.text}">${msg('swatchText')}<i style="background:${p.text}"></i></div><div class="name">${msg('preset' + cap(k))}</div>`;
    b.onclick = () => {
      if ($('scopeSite').checked && host) setSite({ preset: k }); else { S.preset = k; if (host && S.sites[host]) { delete S.sites[host].preset; setSite({}); } }
      save();
    };
    box.appendChild(b);
  }
}

const TUNE = ['brightness', 'contrast', 'sepia', 'grayscale'];
function currentTune() {
  return $('scopeSite').checked && host ? { ...S.tune, ...(site().tune || {}) } : S.tune;
}
function bindSliders() {
  for (const k of TUNE) {
    const inp = $(k), out = inp.nextElementSibling;
    inp.oninput = () => { out.textContent = fmt(k, +inp.value); };
    inp.onchange = () => {
      if ($('scopeSite').checked && host) setSite({ tune: { ...(site().tune || {}), [k]: +inp.value } });
      else S.tune = { ...S.tune, [k]: +inp.value };
      save();
    };
  }
  $('scopeSite').onchange = () => {
    if (!$('scopeSite').checked && host && S.sites[host]) {
      const c = { ...S.sites[host] }; delete c.tune; delete c.preset; S.sites[host] = c; setSite({}); save();
    } else render();
  };
  $('dimImages').onchange = (e) => { S.dimImages = e.target.checked; save(); };
  $('respectNative').onchange = (e) => { S.respectNative = e.target.checked; save(); };
  $('resetTune').onclick = () => {
    S.tune = { ...DUSK.DEFAULTS.tune };
    if (host && S.sites[host]) { delete S.sites[host].tune; setSite({}); }
    save();
  };
  $('from').onchange = (e) => { S.from = e.target.value || '19:00'; save(); };
  $('to').onchange = (e) => { S.to = e.target.value || '07:00'; save(); };
}
function fmt(k, v) { return (k === 'brightness' || k === 'contrast') && v > 0 ? '+' + v : String(v); }

function ruleHint() {
  const now = new Date();
  if (S.rule === 'system') return status && status.systemDark != null ? msg(status.systemDark ? 'hintSystemDark' : 'hintSystemLight') : msg('hintSystem');
  if (S.rule === 'time') return DUSK.inTimeRange(S.from, S.to, now) ? msg('hintTimeIn', S.to) : msg('hintTimeOut', S.from);
  if (S.rule === 'always') return msg('hintAlways');
  return msg('hintOff');
}

function render() {
  document.body.classList.toggle('disabled-page', !host);
  $('rulePill').textContent = RULE_LABEL(S.rule);
  $('host').textContent = host || msg('hostNone');
  $('scopeHost').textContent = host || '';
  renderSiteMode(); renderRule();
  document.querySelectorAll('#siteMode button').forEach((b) => b.classList.toggle('accent', b.classList.contains('on') && b.dataset.v !== 'auto'));

  const activePreset = site().preset || S.preset;
  document.querySelectorAll('.preset').forEach((b) => b.classList.toggle('on', b.dataset.k === activePreset));

  const siteScoped = !!(host && S.sites[host] && (S.sites[host].tune || S.sites[host].preset));
  if (document.activeElement !== $('scopeSite')) $('scopeSite').checked = siteScoped || $('scopeSite').checked;
  const t = currentTune();
  for (const k of TUNE) { $(k).value = t[k]; $(k).nextElementSibling.textContent = fmt(k, t[k]); }
  $('dimImages').checked = S.dimImages;
  $('respectNative').checked = S.respectNative;

  $('timeRow').classList.toggle('show', S.rule === 'time');
  $('from').value = S.from; $('to').value = S.to;
  $('ruleHint').textContent = ruleHint();

  // 当前网站状态
  const st = $('state'), txt = $('stateText');
  st.className = 'state';
  const fix = $('fixBtn');
  if (!host) { txt.textContent = msg('stateBuiltin'); fix.style.display = 'none'; return; }
  if (!status) { txt.textContent = msg('stateNotLoaded'); fix.style.display = 'none'; return; }
  fix.style.display = '';
  if (status.active) {
    st.classList.add('on');
    txt.textContent = msg(status.engine === 'filter' ? 'stateOnFilter' : 'stateOnDynamic');
    fix.textContent = msg(status.engine === 'filter' ? 'fixToDynamic' : 'fixToFilter');
  } else if (status.reason === 'native') {
    st.classList.add('native');
    txt.textContent = msg('stateNative');
    fix.textContent = msg('fixForce');
    if (status.inverted) fix.style.display = 'none'; // 网站整页反色，强制变暗会反回白色
  } else {
    txt.textContent = msg(status.reason === 'site-off' ? 'stateSiteOff' : 'stateRuleOff');
    fix.style.display = 'none';
  }
}

$('fixBtn').onclick = () => {
  if (status && status.reason === 'native') setSite({ mode: 'on' });
  else setSite({ engine: site().engine === 'filter' ? 'dynamic' : 'filter' });
  save();
};

async function refreshStatus() {
  if (tabId == null || !host) return render();
  try { status = await chrome.tabs.sendMessage(tabId, { type: 'dusk-status' }); }
  catch (_) { status = null; }
  render();
}

// 新版本提醒（更新说明按界面语言取）
const EXT_PAGE = /\bEdg\//.test(navigator.userAgent) ? 'edge://extensions' : 'chrome://extensions';
async function renderUpdate() {
  const U = DUSK_UPDATE, box = $('updateNotice');
  const u = await U.getPending().catch(() => null);
  box.hidden = !u;
  box.replaceChildren();
  if (!u) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  box.append(el('div', 'upd-title', msg('updTitle', u.version)));
  const notes = U.notesFor(u, LANG);
  if (notes.length) { const ul = el('ul'); notes.forEach((n) => ul.append(el('li', '', n))); box.append(ul); }
  box.append(el('div', 'upd-how', msg('updHow', EXT_PAGE)));
  const acts = el('div', 'upd-acts');
  const link = (href, cls, text) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; acts.append(a); };
  const dl = U.downloadUrl(u, LANG), page = U.pickLang(u.page, LANG);
  if (dl) link(dl, 'upd-btn primary', msg('updDownload'));
  if (page) link(page, 'upd-btn', msg('updNotes'));
  const skip = el('button', 'link upd-skip', msg('updSkip'));
  skip.type = 'button';
  skip.onclick = () => chrome.storage.local.set({ [U.KEYS.skip]: u.version });
  acts.append(skip);
  box.append(acts);
}
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && (c[DUSK_UPDATE.KEYS.info] || c[DUSK_UPDATE.KEYS.skip])) renderUpdate();
});
renderUpdate();

(async () => {
  const r = await chrome.storage.local.get('dusk');
  S = DUSK.withDefaults(r.dusk);
  // ?tab=ID 仅用于自动化测试截图
  const qTab = new URLSearchParams(location.search).get('tab');
  const [tab] = qTab ? [await chrome.tabs.get(+qTab)] : await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && /^https?:|^file:/.test(tab.url || '')) { host = new URL(tab.url).hostname || 'local-file'; tabId = tab.id; }
  renderSiteMode = segBind($('siteMode'), () => site().mode, (v) => setSite({ mode: v }));
  renderRule = segBind($('rule'), () => S.rule, (v) => { S.rule = v; });
  buildPresets();
  bindSliders();
  render();
  refreshStatus();
})();
