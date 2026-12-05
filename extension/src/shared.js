// 共享：默认设置、配色预设、"现在该不该变暗"的判断。content / popup / background 都会加载。
(function (g) {
  const PRESETS = {
    charcoal: { name: '炭灰', bg: '#1e1f22', text: '#e4e4e4', brightness: 100, contrast: 100, sepia: 0 },
    soft:     { name: '柔和', bg: '#2a2c30', text: '#d9d9d9', brightness: 100, contrast: 92,  sepia: 0 },
    black:    { name: '纯黑', bg: '#000000', text: '#e8e8e8', brightness: 100, contrast: 105, sepia: 0 },
    warm:     { name: '暖灰', bg: '#24221f', text: '#e6dfd3', brightness: 100, contrast: 96,  sepia: 8 },
  };

  const DEFAULTS = {
    rule: 'system',          // system | time | always | off
    from: '19:00',
    to: '07:00',
    preset: 'charcoal',
    tune: { brightness: 0, contrast: 0, sepia: 0, grayscale: 0 }, // 在预设基础上的偏移
    dimImages: true,
    respectNative: true,     // 网站自带深色时不处理
    sites: {},               // host -> { mode: 'auto'|'on'|'off', engine: 'dynamic'|'filter', preset?, tune? }
  };

  function withDefaults(s) {
    s = s || {};
    return {
      ...DEFAULTS, ...s,
      tune: { ...DEFAULTS.tune, ...(s.tune || {}) },
      sites: s.sites || {},
    };
  }

  function toMin(hhmm) {
    const [h, m] = String(hhmm || '0:0').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  // 按时间规则：from..to 之间为深色，支持跨午夜
  function inTimeRange(from, to, date) {
    const now = date.getHours() * 60 + date.getMinutes();
    const a = toMin(from), b = toMin(to);
    if (a === b) return true;
    return a < b ? now >= a && now < b : now >= a || now < b;
  }

  // 距离下一个切换点的毫秒数
  function msToNextBoundary(from, to, date) {
    const nowS = date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
    let best = Infinity;
    for (const t of [toMin(from), toMin(to)]) {
      let d = t * 60 - nowS;
      if (d <= 0) d += 86400;
      best = Math.min(best, d);
    }
    return best * 1000 - date.getMilliseconds();
  }

  function ruleActive(s, systemDark, date) {
    switch (s.rule) {
      case 'always': return true;
      case 'off': return false;
      case 'time': return inTimeRange(s.from, s.to, date || new Date());
      default: return !!systemDark;
    }
  }

  function siteOf(s, host) {
    return { mode: 'auto', engine: 'dynamic', ...(s.sites[host] || {}) };
  }

  // 最终给 Dark Reader 的主题参数
  function themeFor(s, host) {
    const site = siteOf(s, host);
    const p = PRESETS[site.preset || s.preset] || PRESETS.charcoal;
    const t = { ...s.tune, ...(site.tune || {}) };
    return {
      mode: 1,
      brightness: p.brightness + t.brightness,
      contrast: p.contrast + t.contrast,
      sepia: Math.max(0, p.sepia + t.sepia),
      grayscale: Math.max(0, t.grayscale),
      darkSchemeBackgroundColor: p.bg,
      darkSchemeTextColor: p.text,
      selectionColor: 'auto',
      scrollbarColor: 'auto',
    };
  }

  const RULE_LABEL = { system: '跟随系统', time: '按时间', always: '一直开', off: '关闭' };

  g.DUSK = { PRESETS, DEFAULTS, RULE_LABEL, withDefaults, inTimeRange, msToNextBoundary, ruleActive, siteOf, themeFor };
})(globalThis);
