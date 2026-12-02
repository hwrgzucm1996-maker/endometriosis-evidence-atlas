/* Each comparison keeps its reported orientation. Panels share a scale only
   when the reported outcome, comparator, follow-up and effect measure agree. */
(() => {
  'use strict';

  function panelComparator(row) {
    if (row.network) return row.b;
    const parts = row.full.split(/\s+versus\s+/i);
    return parts.length === 2 ? parts[1] : row.full;
  }

  function panelKey(row) {
    if (row.network) return JSON.stringify(['network', row.network, row.bc, row.measure]);
    return JSON.stringify(['pair', row.m, row.o, row.outcome, row.time, row.t, row.axis,
      row.measure, row.dir, panelComparator(row)]);
  }

  function validInterval(row) {
    const validNumbers = [row.lo, row.v, row.hi].every(Number.isFinite);
    return validNumbers && row.lo <= row.v && row.v <= row.hi &&
      (!['RR', 'OR'].includes(row.measure) || row.lo > 0);
  }

  function axisFor(rows) {
    const ratio = ['RR', 'OR'].includes(rows[0].measure);
    const transform = ratio ? Math.log : Number;
    const inverse = ratio ? Math.exp : Number;
    const ends = rows.filter(validInterval).flatMap(row => [row.lo, row.hi]);
    const largest = Math.max(0, ...ends.map(v => Math.abs(transform(v))));
    // Keep the null at the centre and include the entire widest interval.
    let limit;
    if (ratio) {
      const upper = Math.max(1.25, inverse(largest * 1.035));
      const power = 10 ** Math.floor(Math.log10(upper));
      const multiple = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * power >= upper);
      limit = Math.log(multiple * power);
    } else {
      const target = largest > 0 ? largest * 1.035 : 1;
      const power = 10 ** Math.floor(Math.log10(target));
      const multiple = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * power >= target);
      limit = multiple * power;
    }
    return {
      ratio, nullValue: ratio ? 1 : 0,
      ticks: [inverse(-limit), inverse(0), inverse(limit)],
      position: value => 50 + 48 * transform(value) / limit
    };
  }

  function tickLabel(value) {
    return String(Number(value.toPrecision(3))).replace('-', '−');
  }

  function direction(row, nullValue) {
    if (!validInterval(row)) return ['missing', T('Interval unavailable', '区间缺失')];
    if (row.lo <= nullValue && row.hi >= nullValue) {
      return ['crosses', T('CI includes the null', '区间包含无效值')];
    }
    const lower = row.hi < nullValue;
    if (!row.network && ['lower', 'higher'].includes(row.dir) &&
        !['biomarker', 'ovarian_surrogate', 'lesion_surrogate', 'ART_process'].includes(row.d)) {
      const favoursIntervention = lower === (row.dir === 'lower');
      return favoursIntervention
        ? ['favours', T('Favours intervention', '倾向干预组')]
        : ['opposes', T('Favours comparator', '倾向对照组')];
    }
    return ['numeric', lower ? T('Lower in first group', '第一组数值较低') : T('Higher in first group', '第一组数值较高')];
  }

  function intervalMark(row, axis, state) {
    if (!validInterval(row)) return '<span class="fp-plot fp-unavailable">—</span>';
    const left = axis.position(row.lo), right = axis.position(row.hi), point = axis.position(row.v);
    return `<span class="fp-plot fp-${state}" aria-hidden="true">
      <span class="fp-whisker" style="left:${left}%;width:${right-left}%"></span>
      <span class="fp-point" style="left:${point}%"></span></span>`;
  }

  function drawPanel(rows) {
    const first = rows[0], network = Boolean(first.network), axis = axisFor(rows);
    const title = network ? first.o : T(first.o, first.oz);
    const time = network ? '' : T(first.t, first.tz);
    const comparator = panelComparator(first);
    const axisUnit = network ? first.measure : first.axis;
    const body = rows.map(row => {
      const [state, status] = direction(row, axis.nullValue);
      const n = network ? row.n : outcomeN(row);
      const sample = n == null ? T('N unavailable', '人数未完整报告') : 'N = ' + Number(n).toLocaleString();
      const evidence = network
        ? `${T('Network', '网络')} ${sample} · ${row.direct} ${T('direct trials', '项直接试验')}`
        : `${row.k} ${T(row.k === 1 ? 'trial' : 'trials', '项试验')} · ${sample}`;
      const label = network ? row.a : T(row.a, row.az);
      return `<button type="button" class="fp-result" data-id="${E(row.id)}">
        <span class="fp-treatment"><strong>${E(label)}</strong><small>${E(evidence)}</small></span>
        ${intervalMark(row, axis, state)}
        <span class="fp-reading"><b>${row.measure} ${fmt(row.v)} <span>[${fmt(row.lo)}, ${fmt(row.hi)}]</span></b>
        <span class="fp-verdict">${badge(row.g)}<small>${E(status)}</small></span></span></button>`;
    }).join('');
    return `<section class="fp-panel"><header class="fp-heading"><h3>${E(title)}</h3>
      ${time ? '<p>'+E(time)+'</p>' : ''}
      <p><b>${T('Comparator', '对照')}</b> · ${E(comparator)}</p></header>
      <div class="fp-colheads" aria-hidden="true"><span>${T('Comparison', '比较')}</span>
      <span>${T('Estimate and 95% CI', '效应值与95%置信区间')}</span><span>${T('Effect and certainty', '效应与确定性')}</span></div>
      ${body}<div class="fp-axisrow"><div class="fp-axis">
        <div class="fp-ticks">${axis.ticks.map(n=>'<span>'+E(tickLabel(n))+'</span>').join('')}</div>
        <small>${E(axisUnit)} · ${axis.ratio ? T('log scale', '对数坐标') : T('linear scale', '线性坐标')}</small>
      </div></div></section>`;
  }

  window.renderForestPanels = function renderForestPanels(rows) {
    const groups = new Map();
    for (const row of rows) {
      const key = panelKey(row);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    if (!groups.size) return '<p class="empty">'+T('No comparisons match your selection.', '所选条件下没有比较。')+'</p>';
    return '<div class="fp-panels">'+Array.from(groups.values(), drawPanel).join('')+'</div>';
  };
})();
