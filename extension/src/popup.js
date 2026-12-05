const $ = (id) => document.getElementById(id);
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
    b.innerHTML = `<div class="swatch" style="background:${p.bg};color:${p.text}">Aa 文字<i style="background:${p.text}"></i></div><div class="name">${p.name}</div>`;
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
  if (S.rule === 'system') return status && status.systemDark != null ? `系统现在是${status.systemDark ? '深色' : '浅色'}，切换后网页立刻跟着变` : '跟着系统的深浅色自动切换';
  if (S.rule === 'time') return DUSK.inTimeRange(S.from, S.to, now) ? `现在在深色时段，${S.to} 恢复` : `现在是浅色时段，${S.from} 开始变暗`;
  if (S.rule === 'always') return '所有网页一直保持深色';
  return '暂停，只有设为“始终深色”的网站会变暗';
}

function render() {
  document.body.classList.toggle('disabled-page', !host);
  $('rulePill').textContent = DUSK.RULE_LABEL[S.rule];
  $('host').textContent = host || '这个页面不能变暗';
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
  if (!host) { txt.textContent = '浏览器内置页面不支持'; fix.style.display = 'none'; return; }
  if (!status) { txt.textContent = '页面还没加载完，刷新一下再试'; fix.style.display = 'none'; return; }
  fix.style.display = '';
  if (status.active) {
    st.classList.add('on');
    txt.textContent = status.engine === 'filter' ? '已变暗 · 简单反色' : '已变暗 · 智能配色';
    fix.textContent = status.engine === 'filter' ? '换回智能配色' : '显示不对劲？换成简单反色';
  } else if (status.reason === 'native') {
    st.classList.add('native');
    txt.textContent = '网站自带深色，保持原样';
    fix.textContent = '其实不够暗？强制变暗';
  } else {
    txt.textContent = status.reason === 'site-off' ? '这个网站设为不变暗' : '按规则现在不变暗';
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
