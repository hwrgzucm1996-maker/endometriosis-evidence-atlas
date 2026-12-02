'use strict';

const X = {
  comparisons: [...new Map(ATLAS.pair.map(r => [r.a, r.az]))],
  outcomes: [...new Map(ATLAS.pair.map(r => [r.o, r.oz]))],
};

// Curated clinical quick-presets matching our compact BMJ matrices!
const PRESETS = {
  pain: {
    en: 'Core pain & safety', zh: '核心疼痛与安全',
    match: r => (/^(Relugolix |Elagolix |Dienogest 2|Acupuncture|Structured psychological)/.test(r.a)) &&
      ['pain','patient_reported','adverse_event'].includes(r.d)
  },
  postop: {
    en: 'Postop recurrence & AMH', zh: '术后复发与卵巢储备',
    match: r => ['recurrence','ovarian_surrogate','surgical_pain_failure','surgical_outcome'].includes(r.d) ||
      r.id === 'DU-LNG-IMMEDIATE-DYSREC-M01' || r.id === 'DU-LNG-IMMEDIATE-TREATMENT-FAIL-S01'
  },
  fertility: {
    en: 'Fertility & ART', zh: '生育与辅助生殖',
    match: r => ['fertility','ART_process'].includes(r.d)
  },
  herbal: {
    en: 'Herbal & non-drug', zh: '中医药与非药物',
    match: r => ['herbal','nonpharm_art'].includes(r.m) && !['biomarker'].includes(r.d)
  }
};

const defaultComparisons = X.comparisons.filter(([label]) => /^(Elagolix |Relugolix 40|Dienogest 2|Postoperative LNG-IUS)/.test(label)).map(([label]) => label);
const defaultOutcomes = ['Dysmenorrhoea intensity','Non-menstrual pelvic pain','Overall pelvic pain intensity','Dysmenorrhoea recurrence','Hot flushes','Headache'];

const effectNames = {
  favour: ['Favours intervention','倾向干预'],
  harm: ['Favours comparator','倾向对照'],
  cross: ['CI includes no difference','区间包含无效值'],
  numeric: ['Surrogate / biomarker','替代指标/标志物'],
};

function effectCode(r) {
  const ref = ['RR','OR'].includes(r.measure) ? 1 : 0;
  if (r.lo <= ref && r.hi >= ref) return 'cross';
  if (r.dir === 'numeric' || ['biomarker','ovarian_surrogate','lesion_surrogate','ART_process'].includes(r.d)) return 'numeric';
  return (r.v < ref) === (r.dir === 'lower') ? 'favour' : 'harm';
}

function encodeChoice(arr) { return JSON.stringify(arr); }

function baseRows(q) {
  const presetKey = q.get('preset');
  const presetFn = presetKey && PRESETS[presetKey] ? PRESETS[presetKey].match : null;
  return pair.filter(r =>
    (!presetFn || presetFn(r)) &&
    (!q.get('module') || r.m === q.get('module')) &&
    (!q.get('domain') || r.d === q.get('domain')) &&
    (!q.get('visit') || r.t === q.get('visit')) &&
    (!q.get('s') || [r.id, r.full, r.a, r.az, r.o, r.oz, r.t, r.tz, r.a.includes('Relugolix') ? '瑞卢戈利' : '', r.a.includes('LNG-IUS') ? '曼月乐' : ''].join(' ').toLowerCase().includes(q.get('s').toLowerCase().trim()))
  );
}

function chosen(q, key, available) {
  const raw = q.get(key);
  if (raw === 'all') return available;
  if (raw) {
    try { const parsed = JSON.parse(raw); return Array.isArray(parsed) ? parsed.filter(v => available.includes(v)) : []; }
    catch { return []; }
  }
  if (q.has('preset') || q.has('module') || q.has('domain') || q.has('s') || q.has('visit')) return available;
  return (key === 'arms' ? defaultComparisons : defaultOutcomes).filter(v => available.includes(v));
}

function readSelection(q) {
  const base = baseRows(q);
  const arms = [...new Set(base.map(r => r.a))];
  const outs = [...new Set(base.map(r => r.o))];
  const ar = chosen(q, 'arms', arms);
  const oc = chosen(q, 'out', outs);
  return {
    base, arms, outs, ar, oc,
    rows: base.filter(r => ar.includes(r.a) && oc.includes(r.o)).sort((a, b) => oc.indexOf(a.o) - oc.indexOf(b.o) || ar.indexOf(a.a) - ar.indexOf(b.a))
  };
}

function choiceName(key, en) {
  const dict = key === 'arms' ? X.comparisons : X.outcomes;
  return T(en, dict.find(p => p[0] === en)?.[1] || en);
}

function choiceModal(key, state) {
  const all = key === 'arms' ? state.arms : state.outs;
  const draft = new Set(key === 'arms' ? state.ar : state.oc);
  const body = document.getElementById('detailBody');
  const name = T(key === 'arms' ? 'Treatment comparisons' : 'Outcomes', key === 'arms' ? '治疗与对照' : '临床结局');
  body.innerHTML =
    '<div class="split"><h2 id="dialogTitle">' + name + '</h2><button class="ghost close" data-dismiss aria-label="' + E(T('Close', '关闭')) + '">' + icon('x') + '</button></div>' +
    '<input type="search" class="choice-search" aria-label="' + E(T('Search options', '搜索选项')) + '" placeholder="' + E(T('Search names…', '搜索名称…')) + '">' +
    '<div class="choice-tools"><button class="ghost" data-pick>' + T('Select visible', '勾选显示项') + '</button><button class="ghost" data-drop>' + T('Clear visible', '清除显示项') + '</button></div>' +
    '<div class="choice-list"></div>' +
    '<div class="choice-foot"><span class="picked"></span><button class="btn primary" data-apply>' + T('Apply selection', '应用选择') + '</button></div>';

  const query = body.querySelector('input'), list = body.querySelector('.choice-list');
  const visible = () => all.filter(v => [v, choiceName(key, v)].join(' ').toLowerCase().includes(query.value.toLowerCase().trim()));
  const update = () => { body.querySelector('.picked').textContent = draft.size + ' ' + T('selected', '项已选'); };
  function draw() {
    list.replaceChildren();
    for (const v of visible()) {
      const item = document.createElement('label'), cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = draft.has(v);
      cb.onchange = () => { if (cb.checked) draft.add(v); else draft.delete(v); update(); };
      item.append(cb, document.createTextNode(choiceName(key, v)));
      list.append(item);
    }
    if (!list.childElementCount) list.textContent = T('No matching options', '没有匹配选项');
    update();
  }
  query.oninput = draw;
  body.querySelector('[data-pick]').onclick = () => { visible().forEach(v => draft.add(v)); draw(); };
  body.querySelector('[data-drop]').onclick = () => { visible().forEach(v => draft.delete(v)); draw(); };
  body.querySelector('[data-apply]').onclick = () => { dialog.close(); navChange({[key]: encodeChoice([...draft])}); };
  body.querySelector('[data-dismiss]').onclick = () => dialog.close();
  draw();
  dialog.setAttribute('aria-labelledby', 'dialogTitle');
  dialog.showModal();
  query.focus();
}

function legendControl(value, label, type, q) {
  const active = q.get(type) === value;
  return '<button class="legend-option ' + E(value.replace(/\s/g, '-').toLowerCase()) + '" data-legend="' + type + '" data-value="' + E(value) + '" aria-pressed="' + active + '">' + E(label) + '</button>';
}

function highlighted(r, q) {
  return (!q.get('highlight') || q.get('highlight') === r.g) && (!q.get('effect') || q.get('effect') === effectCode(r));
}

function axisHeading(key, value, i, count) {
  const vertical = key === 'arms', name = choiceName(key, value);
  const actions = [
    ['back', vertical ? '↑' : '←', T('Move earlier', '前移'), i === 0],
    ['next', vertical ? '↓' : '→', T('Move later', '后移'), i === count - 1],
    ['remove', '×', T('Remove', '移除'), false]
  ];
  const buttons = actions.map(([action, sign, title, disabled]) =>
    '<button data-axis-action="' + action + '" aria-label="' + E(title + ' · ' + name) + '" title="' + E(title) + '" ' + (disabled ? 'disabled' : '') + '>' + sign + '</button>'
  ).join('');
  return '<th scope="' + (vertical ? 'row' : 'col') + '" draggable="true" data-axis="' + key + '" data-index="' + i + '">' + E(name) + '<span class="axis-actions">' + buttons + '</span></th>';
}

function bindAxes(state) {
  let drag;
  function change(key, from, to) {
    const items = [...(key === 'arms' ? state.ar : state.oc)];
    const [item] = items.splice(from, 1);
    if (to !== null) items.splice(to, 0, item);
    navChange({[key]: encodeChoice(items)});
  }
  main.querySelectorAll('th[data-axis]').forEach(th => {
    const key = th.dataset.axis, i = Number(th.dataset.index);
    th.ondragstart = e => { drag = {key, i}; e.dataTransfer.setData('text/plain', key); e.dataTransfer.effectAllowed = 'move'; };
    th.ondragover = e => { if (drag?.key === key) e.preventDefault(); };
    th.ondrop = e => { if (drag?.key === key) { e.preventDefault(); change(key, drag.i, i); } };
    th.ondragend = () => { drag = null; };
    th.querySelectorAll('button').forEach(b => { b.onclick = () => change(key, i, ({back: i - 1, next: i + 1, remove: null})[b.dataset.axisAction]); });
  });
}

function matrix(state, q) {
  if (!state.rows.length) {
    return '<p class="empty">' + T('No syntheses in this selection. Change the comparisons, outcomes or filters.', '所选组合没有合并结果。可调整治疗、结局或筛选条件。') + '</p>';
  }
  const header = state.oc.map((v, i) => axisHeading('out', v, i, state.oc.length)).join('');
  const body = state.ar.map((a, i) =>
    '<tr>' + axisHeading('arms', a, i, state.ar.length) + state.oc.map(o => {
      const records = state.rows.filter(r => r.a === a && r.o === o);
      return '<td>' + (records.length
        ? records.map(r => {
            const kind = effectCode(r);
            const symbol = {favour: '◆', harm: '▼', cross: '◇', numeric: '●'}[kind];
            return '<button class="result-cell ' + kind + (highlighted(r, q) ? '' : ' subdued') + '" data-id="' + E(r.id) + '" title="' + E(r.measure + ' ' + fmt(r.v) + ' (' + fmt(r.lo) + ' to ' + fmt(r.hi) + ') · k=' + r.k) + '">' +
              '<span class="effect-label">' + symbol + ' ' + E(T(...effectNames[kind])) + '</span>' +
              '<strong class="num">' + r.measure + ' ' + fmt(r.v) + '</strong>' +
              '<span class="cell-ci num">(' + fmt(r.lo) + ', ' + fmt(r.hi) + ') · k=' + r.k + '</span>' +
              badge(r.g) +
              '<small>' + E(T(r.t, r.tz)) + '</small>' +
            '</button>';
          }).join('')
        : '<span class="unreported" aria-label="' + E(T('No retained synthesis', '未收录合并结果')) + '">—</span>') + '</td>';
    }).join('') + '</tr>'
  ).join('');
  return '<div class="matrix-scroll" role="region" tabindex="0" aria-label="' + E(T('Treatment by outcome matrix', '治疗与结局矩阵')) + '"><table class="matrix"><thead><tr><th>' + T('Treatment and comparator', '治疗与对照') + '</th>' + header + '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

function renderWorkspace() {
  const {q} = here(), state = readSelection(q), forest = q.get('display') === 'forest', alt = q.get('palette') === 'alt';
  const activePreset = q.get('preset') || '';
  const views = '<div class="view-tabs"><button data-view="matrix" aria-pressed="' + !forest + '">' + icon('layers') + T('Matrix', '矩阵') + '</button><button data-view="forest" aria-pressed="' + forest + '">' + icon('file-chart-column') + T('Forest plots', '森林图') + '</button></div>';
  const stats = state.rows.length + ' ' + T('syntheses', '项合并分析');
  const filtered = baseRows(new URLSearchParams([...q].filter(([k]) => k !== 'visit')));
  const picks = [['arms', T('Comparisons', '治疗比较'), state.ar.length], ['out', T('Outcomes', '结局'), state.oc.length]];

  const presetBar =
    '<div class="preset-bar" role="group" aria-label="' + E(T('Clinical presets', '临床情景预设')) + '">' +
      '<span class="preset-label">' + T('Clinical presets:', '临床情景：') + '</span>' +
      Object.entries(PRESETS).map(([k, p]) =>
        '<button class="preset-chip" data-preset="' + k + '" aria-pressed="' + (activePreset === k) + '">' + E(T(p.en, p.zh)) + '</button>'
      ).join('') +
      (activePreset ? '<button class="preset-clear" data-preset="">' + T('Show all', '取消预设') + '</button>' : '') +
    '</div>';

  main.innerHTML =
    '<div class="studio ' + (alt ? 'accessible-colours' : '') + '">' +
      '<div class="studio-head">' +
        '<div><div class="kicker">' + T('Interactive pairwise evidence', '交互式成对证据') + '</div><h1>' + T('Treatment explorer', '治疗证据浏览器') + '</h1></div>' +
        '<a class="link" href="#evidence">' + T('Open full data table', '查看完整数据表') + ' →</a>' +
      '</div>' +
      presetBar +
      '<div class="studio-grid">' +
        '<aside class="studio-side">' +
          '<h2>' + T('Refine evidence', '筛选条件') + '</h2>' +
          combo('module', T('Treatment module', '治疗类别'), clinical.map(([k, v]) => [k, T(v[0], v[1])]), T('All modules', '全部类别'), q) +
          combo('domain', T('Outcome domain', '结局领域'), Object.entries(doms).map(([k, v]) => [k, T(...v)]), T('All outcomes', '全部结局'), q) +
          combo('visit', T('Assessment window', '评估时间窗'), [...new Map(filtered.map(r => [r.t, T(r.t, r.tz)]))], T('All visits', '全部时间窗'), q) +
          (q.get('s') ? '<p class="active-search">' + T('Search', '搜索') + ' · <b>' + E(q.get('s')) + '</b> <button class="ghost" data-clear-search>×</button></p>' : '') +
          '<hr><h3>' + T('Highlight cells', '高亮结果') + '</h3>' +
          '<p class="smallnote">' + T('Select a label to focus matching results.', '点选标签，高亮相符的结果。') + '</p>' +
          '<div class="legends">' + Object.entries(effectNames).map(([v, t]) => legendControl(v, T(...t), 'effect', q)).join('') + '</div>' +
          '<div class="legends">' + grades.map(g => legendControl(g, gname(g), 'highlight', q)).join('') + '</div>' +
          '<hr><button class="ghost full-w" data-reset>' + T('Restore starting view', '恢复初始视图') + '</button>' +
        '</aside>' +
        '<section class="studio-results">' +
          '<div class="studio-toolbar">' + views + '<label class="palette"><input type="checkbox" data-palette ' + (alt ? 'checked' : '') + '> ' + T('Colour-blind palette', '色觉友好配色') + '</label></div>' +
          '<div class="choose-bar">' + picks.map(([k, t, n]) => '<button class="ghost" data-choose="' + k + '">＋ ' + t + ' <b>' + n + '</b></button>').join('') + '<span class="match-count">' + stats + '</span></div>' +
          (forest
            ? '<p class="read-key">' + T('Each panel retains its original effect scale. Points and bars show pooled estimates and primary 95% confidence intervals.', '各面板保留原始效应尺度，点与横线表示合并效应值与主95%置信区间。') + '</p>'
            : '<p class="read-key">' + T('Click any cell to inspect primary vs modified Hartung–Knapp intervals, GRADE domains, and the original forest plot.', '点击任意单元格可查看主区间与修正HK区间可视化对比、GRADE降级明细及原始森林图。') + '</p>') +
          (forest && state.rows.length ? window.renderForestPanels(state.rows) : matrix(state, q)) +
        '</section>' +
      '</div>' +
    '</div>';

  bindAxes(state);
  main.querySelectorAll('[data-preset]').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.preset;
      location.hash = k ? link('explore', {preset: k}) : '#explore';
    };
  });
  main.querySelectorAll('[data-param]').forEach(el => { el.onchange = () => navChange({[el.dataset.param]: el.value, preset: '', ...(el.dataset.param === 'visit' ? {} : {visit: ''})}); });
  main.querySelectorAll('[data-view]').forEach(el => { el.onclick = () => navChange({display: el.dataset.view}); });
  main.querySelector('[data-palette]').onchange = e => navChange({palette: e.target.checked ? 'alt' : ''});
  main.querySelector('[data-reset]').onclick = () => { location.hash = 'explore'; };
  main.querySelector('[data-clear-search]')?.addEventListener('click', () => navChange({s: ''}));
  main.querySelectorAll('[data-choose]').forEach(el => { el.onclick = () => choiceModal(el.dataset.choose, state); });
  main.querySelectorAll('[data-legend]').forEach(el => { el.onclick = () => navChange({[el.dataset.legend]: q.get(el.dataset.legend) === el.dataset.value ? '' : el.dataset.value}); });
  main.querySelectorAll('[data-id]').forEach(el => {
    el.onclick = () => navChange({id: el.dataset.id});
    if (forest) {
      const r = state.rows.find(row => row.id === el.dataset.id);
      if (r && !highlighted(r, q)) el.classList.add('subdued');
    }
  });
}

function networkTools() {
  const {q} = here(), forest = q.get('display') === 'forest';
  const tools = main.querySelector('.tools');
  tools.insertAdjacentHTML('beforebegin', '<div class="network-forest"><div class="view-tabs"><button data-net-view="list" aria-pressed="' + !forest + '">' + icon('database') + T('Data table', '数据表') + '</button><button data-net-view="forest" aria-pressed="' + forest + '">' + icon('file-chart-column') + T('Forest plots', '森林图') + '</button></div></div>');
  main.querySelectorAll('[data-net-view]').forEach(b => { b.onclick = () => navChange({display: b.dataset.netView, p: ''}); });
}

function networkForestResults(list) {
  const {q} = here();
  const rows = document.getElementById('rows'), pager = document.getElementById('pager');
  pager.replaceChildren();
  if (!q.get('network')) {
    rows.innerHTML = '<p class="empty">' + T('Choose one network outcome above to plot comparisons from that network.', '请在上方选择一个网络结局，以绘制该网络中的比较。') + '</p>';
    return;
  }
  rows.innerHTML = list.length ? window.renderForestPanels(list) : '<p class="empty">' + T('No matching comparisons.', '没有匹配的比较。') + '</p>';
  rows.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => navChange({id: b.dataset.id}); });
}
