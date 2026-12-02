'use strict';
const {pair, net} = window.ATLAS;
const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
let lang = 'en';
try { lang = localStorage.getItem('atlasLang') === 'zh' ? 'zh' : 'en'; } catch {}

const T = (en, zh) => lang === 'zh' ? zh : en;
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = n => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[n] || '') + '</svg>';

const mods = {
  drug: ['Medicines', '药物治疗', 'pill', 'a'],
  surgery: ['Surgery', '手术治疗', 'scissors', 'b'],
  herbal: ['Herbal treatments', '中医药治疗', 'leaf', 'c'],
  nonpharm_art: ['Other care & ART', '非药物与辅助生殖', 'activity', 'd']
};

const doms = {
  pain: ['Pain', '疼痛'],
  adverse_event: ['Adverse events', '不良事件'],
  recurrence: ['Recurrence', '复发'],
  fertility: ['Fertility', '生育'],
  patient_reported: ['Patient-reported outcomes', '患者报告结局'],
  ovarian_surrogate: ['Ovarian reserve', '卵巢储备'],
  biomarker: ['Biomarkers', '生物标志物'],
  rescue_medication: ['Rescue analgesia', '救援镇痛'],
  ART_process: ['Assisted reproduction process', '辅助生殖过程'],
  tolerability: ['Tolerability', '耐受性'],
  surgical_pain_failure: ['Persistent pain after surgery', '术后疼痛持续'],
  surgical_outcome: ['Surgical outcomes', '手术结局'],
  lesion_surrogate: ['Lesion measures', '病灶指标'],
  composite_response: ['Composite response', '综合响应'],
  response: ['Response', '临床响应']
};

const gname = g => lang === 'en' ? g : ({'Moderate':'中等','Low':'低','Very low':'极低','High':'高'}[g] || g);
const badge = g => '<span class="badge ' + g.split(' ').join('-').toLowerCase() + '"><i class="gdot" aria-hidden="true"></i>' + E(gname(g)) + '</span>';
const fmt = x => (x === null || x === undefined || x === '') ? '—' : (x !== 0 && Math.abs(x) < .01 ? Number(x).toPrecision(2) : Number(x).toFixed(2));
const outcomeN = r => r.n ?? (Number.isInteger(r.ni) && Number.isInteger(r.nc) ? r.ni + r.nc : null);
const interval = r => fmt(r.lo) + ' to ' + fmt(r.hi);

const here = () => {
  const [v, search = ''] = location.hash.slice(1).split('?');
  return {
    view: ['overview','explore','regimens','evidence','networks','methods'].includes(v) ? v : 'overview',
    q: new URLSearchParams(search)
  };
};
const url = (view, q) => '#' + view + (q.size ? '?' + q.toString() : '');
function navChange(changes, replace = false) {
  const {view, q} = here();
  for (const [k, v] of Object.entries(changes)) v ? q.set(k, v) : q.delete(k);
  const h = url(view, q);
  if (location.hash !== h) {
    if (replace) history.replaceState(null, '', h);
    else location.hash = h;
  }
}
function link(view, fields = {}) { return url(view, new URLSearchParams(fields)); }

const clinical = Object.entries(mods);
const grades = ['Moderate', 'Low', 'Very low'];

// Live computed summary statistics directly from window.ATLAS (never stale!)
function liveStats() {
  const isSig = (r, loK, hiK) => {
    const ref = ['RR','OR'].includes(r.measure) ? 1 : 0;
    return Number.isFinite(r[loK]) && Number.isFinite(r[hiK]) && (r[loK] > ref || r[hiK] < ref);
  };
  const netSet = new Set(net.map(x => x.network));
  return {
    totalPair: pair.length,
    totalNet: netSet.size,
    totalNetComp: net.length,
    modCount: pair.filter(x => x.g === 'Moderate').length,
    lowCount: pair.filter(x => x.g === 'Low').length,
    vlCount: pair.filter(x => x.g === 'Very low').length,
    k2Count: pair.filter(x => x.k === 2).length,
    waldSig: pair.filter(x => isSig(x, 'lo', 'hi')).length,
    mhkSig: pair.filter(x => isSig(x, 'hl', 'hu')).length,
    netLow: net.filter(x => x.g === 'Low').length,
    netVl: net.filter(x => x.g === 'Very low').length,
  };
}

function art() {
  const st = liveStats();
  const colors = {'Moderate':'#f3c969', 'Low':'#e598aa', 'Very low':'#a98fb0'};
  let dots = '';
  clinical.slice()
    .sort((a, b) => pair.filter(x => x.m === a[0]).length - pair.filter(x => x.m === b[0]).length)
    .forEach(([m, meta], i) => {
      const rr = pair.filter(x => x.m === m).sort((a, b) => grades.indexOf(a.g) - grades.indexOf(b.g));
      const rad = [54, 70, 88, 107][i];
      dots += '<circle cx="150" cy="118" r="' + rad + '" fill="none" stroke="#997793" stroke-dasharray="2 3" opacity=".45"/>';
      rr.forEach((x, k) => {
        const ang = (k / rr.length) * 2 * Math.PI - Math.PI / 2;
        const cx = (150 + Math.cos(ang) * rad).toFixed(1);
        const cy = (118 + Math.sin(ang) * rad).toFixed(1);
        const r = x.g === 'Moderate' ? 4.4 : (i === 3 ? 2.9 : 3.5);
        const stroke = x.g === 'Moderate' ? ' stroke="#fff8ef" stroke-width="1.2"' : '';
        dots += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + colors[x.g] + '"' + stroke + '><title>' + E(T(meta[0], meta[1]) + ' · ' + T(x.o, x.oz) + ' (' + gname(x.g) + ')') + '</title></circle>';
      });
    });

  return '<figure class="dataart">' +
    '<svg viewBox="0 0 300 236" role="img" aria-label="' + E(T(st.totalPair + ' dots grouped by treatment module and coloured by evidence certainty', st.totalPair + '个点按治疗模块分环，颜色代表证据确定性')) + '">' +
      '<circle cx="150" cy="118" r="38" fill="#2c172b" opacity=".55"/>' +
      dots +
      '<text x="150" y="121" text-anchor="middle" fill="#fff4ec" font-family="Georgia,serif" font-size="31" font-weight="600">' + st.totalPair + '</text>' +
      '<text x="150" y="138" text-anchor="middle" fill="#ebd5df" font-size="9.5" letter-spacing="1.2">' + T('SYNTHESES', '项成对分析') + '</text>' +
    '</svg>' +
    '<figcaption class="legend">' +
      grades.map(g => '<a href="' + link('evidence', {grade: g}) + '" title="' + E(T('Browse this certainty level', '查看该确定性等级的结果')) + '"><i style="background:' + colors[g] + '"></i>' + E(gname(g)) + ' · ' + pair.filter(x => x.g === g).length + '</a>').join('') +
    '</figcaption>' +
  '</figure>';
}

function overview() {
  const st = liveStats();
  const fRelug = pair.find(x => x.id === 'DU-RELUG-CT-PBO-DYS-NRS-24W-ADJUSTED-MD-REBUILT-S01');
  const fLng = pair.find(x => x.id === 'DU-LNG-IMMEDIATE-DYSREC-M01');
  const fExc = pair.find(x => x.id === 'SUR-CYST-EXCISION-ABLATION-REC-M12-M01');

  main.innerHTML =
    '<section class="hero">' +
      '<div class="wrap">' +
        '<div class="hero-copy">' +
          '<div class="kicker">' + T('U-REACH Umbrella Review & Shared Decision-Making Platform', 'U-REACH 伞状综述与医患共同决策平台') + '</div>' +
          '<h1>' + T('Endometriosis<br><em>Evidence Atlas</em>', '子宫内膜异位症<br><em>治疗证据图谱</em>') + '</h1>' +
          '<p>' + T('Compare benefits, harms, and certainty of randomised evidence across medicines, surgery, assisted reproduction, and complementary care—by regimen, comparator, and follow-up window.', '统一标尺重算药物、手术、辅助生殖与中医药/非药物的随机对照试验证据，按完整治疗方案、对照组与随访时间直观权衡获益、风险与确定性。') + '</p>' +
          '<a class="btn" href="#explore">' + icon('database') + T('Explore the evidence', '进入证据浏览器') + '</a>' +
        '</div>' +
        art() +
      '</div>' +
    '</section>' +
    '<div class="stats stats-4">' +
      [
        ['52', 'Source reviews', '保留来源综述', '#methods'],
        [String(st.totalPair), 'Pairwise syntheses', '主成对分析', '#evidence'],
        [String(st.totalNet), 'Outcome networks', '结局特异网络', '#networks'],
        [String(st.totalNetComp), 'Network comparisons', '网状比较', '#networks']
      ].map(([n, a, b, href]) => '<a class="metric" href="' + href + '"><b class="num">' + n + '</b><span>' + T(a, b) + '</span></a>').join('') +
    '</div>' +
    '<section class="wrap section">' +
      '<div class="section-title">' +
        '<div><div class="kicker">' + T('By treatment category', '按治疗类别') + '</div><h2>' + T('Browse by treatment', '按治疗类别浏览') + '</h2></div>' +
        '<a class="link" href="#regimens">' + T('Full regimen catalogue', '查看完整方案目录') + ' →</a>' +
      '</div>' +
      '<div class="cards">' +
        clinical.map(([id, [a, b, ic, c]]) =>
          '<a class="card" href="' + link('explore', {module: id}) + '">' +
            '<div class="cardtop"><span class="tile ' + c + '">' + icon(ic) + '</span><span class="jump">' + icon('chevron-right') + '</span></div>' +
            '<h3>' + T(a, b) + '</h3>' +
            '<small class="tiny">' + pair.filter(r => r.m === id).length + ' ' + T('pairwise syntheses', '项成对分析') + '</small>' +
          '</a>'
        ).join('') +
      '</div>' +
      '<div class="takeaways-block">' +
        '<div class="section-title">' +
          '<div><div class="kicker">' + T('Principal clinical takeaways', '核心临床发现速览') + '</div><h2>' + T('What the reanalysed trials show', '试验级重分析的核心结论') + '</h2></div>' +
          '<a class="link" href="#methods">' + T('Read methods & audit log', '查看方法与排雷说明') + ' →</a>' +
        '</div>' +
        '<div class="takeaway-grid">' +
          '<article class="takeaway-card">' +
            '<div class="takeaway-top">' + badge('Moderate') + '<span class="tiny">' + T('24 weeks · vs placebo', '24周 · 对比安慰剂') + '</span></div>' +
            '<h3>' + T('Relugolix add-back reduces menstrual pain', '瑞卢戈利联合治疗显著减轻痛经') + '</h3>' +
            '<p>' + T('Dysmenorrhoea fell by 3.25 points more than placebo on a 0–10 NRS (95% CI −3.61 to −2.89), remaining favourable under modified Hartung–Knapp intervals. Serious adverse events were rare and very uncertain (RR 1.23, 0.34–4.44).', '24周时0–10分痛经评分较安慰剂多降3.25分（95% CI −3.61至−2.89），修正HK区间仍稳健；严重不良事件极少且高度不确定（RR 1.23，0.34–4.44，极低确定性）。') + '</p>' +
            (fRelug ? '<a class="link" href="' + link('evidence', {id: fRelug.id}) + '">' + T('Inspect comparison', '查看详细数据') + ' →</a>' : '') +
          '</article>' +
          '<article class="takeaway-card">' +
            '<div class="takeaway-top">' + badge('Low') + '<span class="tiny">' + T('12 months · postoperative', '术后12个月') + '</span></div>' +
            '<h3>' + T('Excision & postoperative LNG-IUS lower recurrence', '囊肿剥除与术后曼月乐降低复发') + '</h3>' +
            '<p>' + T('Endometrioma excision lowered 12-month imaging recurrence vs ablation (RR 0.33, 0.15–0.74; low certainty), and immediate postoperative LNG-IUS lowered dysmenorrhoea recurrence (RR 0.21, 0.08–0.58; very low certainty).', '卵巢囊肿剥除对比消融降低12月复发（RR 0.33，低确定性）；术后即刻置入LNG-IUS降低12月痛经复发（RR 0.21，0.08–0.58，极低确定性）。') + '</p>' +
            '<div class="takeaway-links">' +
              (fExc ? '<a class="link" href="' + link('evidence', {id: fExc.id}) + '">' + T('Excision', '剥除术') + '</a>' : '') +
              (fLng ? '<a class="link" href="' + link('evidence', {id: fLng.id}) + '">' + T('LNG-IUS', '术后LNG-IUS') + '</a>' : '') +
            '</div>' +
          '</article>' +
          '<article class="takeaway-card">' +
            '<div class="takeaway-top">' + badge('Very low') + '<span class="tiny">' + T('Evidence gap', '核心证据空白') + '</span></div>' +
            '<h3>' + T('Live birth and active rankings remain uncertain', '活产证据空白，活性药排名缺乏依据') + '</h3>' +
            '<p>' + T('No main synthesis assessed live birth (supplementary 2-trial pre-IVF GnRHa RR 0.67, 0.44–1.03). Across 233 network comparisons, 227 had very low certainty; AMH or biomarker gains do not prove live-birth benefit.', '179项主分析均未评估活产（补充合并2项IVF前GnRHa活产RR 0.67）。233项网状比较中227项为极低确定性；AMH或生物指标改善不等于活产获益。') + '</p>' +
            '<a class="link" href="#networks">' + T('Explore 34 networks', '查看34个网络') + ' →</a>' +
          '</article>' +
        '</div>' +
      '</div>' +
    '</section>';
}

function opt(v, t, sel) { return '<option value="' + E(v) + '"' + (sel === v ? ' selected' : '') + '>' + E(t) + '</option>'; }
function combo(param, title, options, all, q) {
  return '<label>' + title + '<select data-param="' + param + '">' + opt('', all, q.get(param)) + options.map(([v, t]) => opt(v, t, q.get(param))).join('') + '</select></label>';
}

const isNet = () => here().view === 'networks';

function explorer(n) {
  const {q} = here();
  const st = liveStats();
  const networks = [...new Map(net.map(r => [r.network, r.o]))];
  main.innerHTML =
    '<div class="page wrap">' +
      '<div class="pagehead">' +
        '<div class="kicker">' + T('Evidence database', '证据数据库') + '</div>' +
        '<h1>' + (n ? T('Network comparisons', '网状比较') : T('Pairwise evidence', '成对证据表')) + '</h1>' +
        '<p>' + (n
          ? T(st.totalNetComp + ' comparisons within ' + st.totalNet + ' outcome-specific networks. Check complete regimens, direct trial support, and CINeMA certainty.', st.totalNet + '个结局特异网络共' + st.totalNetComp + '项比较。可逐项查看完整治疗方案、直接试验支持与确定性。')
          : T('Filter all ' + st.totalPair + ' audited pairwise syntheses, then open any row for full regimen details, primary vs modified Hartung–Knapp intervals, and the original forest plot.', '筛选全部' + st.totalPair + '项排雷核验后的成对分析，点开任意一条可查看完整方案、主区间与修正HK区间对比及原始森林图。')) + '</p>' +
      '</div>' +
      '<div class="filter">' +
        '<label>' + T('Search', '搜索') + '<input id="search" type="search" value="' + E(q.get('s')) + '" placeholder="' + (n ? T('Treatment or network…', '英文治疗名称或网络…') : T('Treatment or outcome…', '中英文治疗或结局…')) + '"></label>' +
        (n ? combo('network', T('Network outcome', '网络结局'), networks, T('All ' + st.totalNet + ' networks', '全部' + st.totalNet + '个网络'), q)
           : combo('module', T('Treatment module', '治疗类别'), clinical.map(([v, x]) => [v, T(x[0], x[1])]), T('All treatments', '全部治疗'), q)) +
        (n ? combo('support', T('Direct evidence', '直接证据'), [['yes', T('Direct trials available', '有直接试验')], ['no', T('Indirect evidence only', '仅间接证据')]], T('All comparisons', '全部比较'), q)
           : combo('domain', T('Outcome domain', '结局领域'), Object.entries(doms).map(([v, a]) => [v, T(...a)]), T('All outcomes', '全部结局'), q)) +
        (!n ? combo('visit', T('Follow-up', '随访时间'), [...new Map(pair.map(r => [r.t, T(r.t, r.tz)]))].sort((a, b) => a[1].localeCompare(b[1])), T('All time windows', '全部时间窗'), q) : '') +
        combo('grade', T('Certainty', '确定性'), (n ? grades.slice(1) : grades).map(g => [g, gname(g)]), T('All levels', '全部等级'), q) +
      '</div>' +
      '<div class="tools"><strong id="count" role="status"></strong><div><button class="ghost" id="reset">' + T('Reset', '重置') + '</button> <button class="ghost" id="export">' + T('Download CSV', '下载 CSV') + '</button></div></div>' +
      '<div id="rows" class="result-list"></div>' +
      '<div id="pager" class="pager"></div>' +
    '</div>';

  document.querySelector('#search').oninput = e => { navChange({s: e.target.value, p: '', id: ''}, true); results(); };
  document.querySelectorAll('[data-param]').forEach(el => el.onchange = () => navChange({[el.dataset.param]: el.value, p: '', id: ''}));
  document.querySelector('#reset').onclick = () => { location.hash = n ? 'networks' : 'evidence'; };
  document.querySelector('#export').onclick = csvDownload;
  if (n) networkTools();
  results();
}

function selection() {
  const {q} = here(), n = isNet();
  const words = (q.get('s') || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (n ? net : pair).filter(r => {
    if (q.get('grade') && r.g !== q.get('grade')) return false;
    if (n) {
      if ((q.get('network') && r.network !== q.get('network')) || (q.get('support') && ((r.direct > 0) !== (q.get('support') === 'yes')))) return false;
    } else if ((q.get('module') && r.m !== q.get('module')) || (q.get('domain') && r.d !== q.get('domain')) || (q.get('visit') && r.t !== q.get('visit'))) {
      return false;
    }
    const text = (n
      ? [r.a, r.b, r.ac, r.bc, r.o, r.network]
      : [r.id, r.a, r.az, r.o, r.oz, r.t, r.tz, r.full, r.outcome, r.time, r.a.includes('Relugolix') ? '瑞卢戈利' : '', r.a.includes('LNG-IUS') ? '曼月乐 宫内节育系统' : '']
    ).join(' ').toLowerCase();
    return words.every(w => text.includes(w));
  });
}

const outcome = r => isNet() ? r.o : T(r.o, r.oz);
const comp = r => isNet() ? r.a + ' vs ' + r.b : T(r.a, r.az);

function results() {
  const n = isNet(), list = selection(), pages = Math.ceil(list.length / 12);
  const p = Math.max(1, Math.min(pages, parseInt(here().q.get('p'), 10) || 1));
  document.querySelector('#count').textContent = list.length + ' ' + (n ? T('network comparisons', '项网络比较') : T('pairwise syntheses', '项成对分析'));
  if (n && here().q.get('display') === 'forest') { networkForestResults(list); return; }

  document.querySelector('#rows').innerHTML = list.length
    ? list.slice((p - 1) * 12, p * 12).map(r =>
        '<button class="rowbutton" data-id="' + E(r.id) + '">' +
          '<span><strong>' + E(outcome(r)) + '</strong><span class="meta">' + E(comp(r)) + '</span><br>' +
          '<span class="tiny">' + (n ? r.direct + ' ' + T('direct trials', '项直接试验') : E(T(r.t, r.tz)) + ' · k=' + r.k) + '</span></span>' +
          '<span class="right">' + badge(r.g) + '<span class="num">' + r.measure + ' ' + fmt(r.v) + ' [' + fmt(r.lo) + ', ' + fmt(r.hi) + ']</span></span>' +
          '<span class="jump">' + icon('chevron-right') + '</span>' +
        '</button>'
      ).join('')
    : '<p class="empty">' + T('No matching results. Change a filter or reset your search.', '没有匹配结果。请调整筛选条件或重置搜索。') + '</p>';

  document.querySelectorAll('[data-id]').forEach(el => el.onclick = () => navChange({id: el.dataset.id}));
  document.querySelector('#pager').innerHTML = pages > 1
    ? '<button class="ghost" id="prev" ' + (p === 1 ? 'disabled' : '') + '>' + T('Previous', '上一页') + '</button><span>' + p + ' / ' + pages + '</span><button class="ghost" id="next" ' + (p === pages ? 'disabled' : '') + '>' + T('Next', '下一页') + '</button>'
    : '';
  for (const [id, d] of [['prev', -1], ['next', 1]]) {
    const el = document.getElementById(id);
    if (el) el.onclick = () => { navChange({p: String(p + d)}); document.querySelector('.tools').scrollIntoView(); };
  }
}

function csvDownload() {
  const n = isNet();
  const keys = n ? ['network','o','a','b','direct','k','n','g','measure','v','lo','hi','id'] : ['id','full','outcome','time','k','outcomeN','ni','nc','g','measure','v','lo','hi','hl','hu'];
  const head = n
    ? ['Network','Outcome','Treatment 1','Treatment 2','Direct trials','Network trials','Network N','Certainty','Measure','Estimate','Lower 95% CI','Upper 95% CI','Comparison ID']
    : ['Synthesis ID','Full comparison','Outcome','Time window','Informative trials','Outcome N if complete','Verified outcome N intervention','Verified outcome N comparator','Certainty','Measure','Estimate','Lower 95% CI','Upper 95% CI','Lower modified HK','Upper modified HK'];
  const enc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = [head, ...selection().map(r => keys.map(k => k === 'outcomeN' ? outcomeN(r) : r[k]))];
  const u = URL.createObjectURL(new Blob(['\uFEFF' + lines.map(row => row.map(enc).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = u;
  a.download = n ? 'network-comparisons.csv' : 'pairwise-syntheses.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

function methods() {
  const st = liveStats();
  const breast = window.ATLAS.supplement[0];
  main.innerHTML =
    '<article class="wrap page">' +
      '<div class="pagehead"><div class="kicker">' + T('About this review', '关于本综述') + '</div><h1>' + T('Methods, audit log & limitations', '研究方法、数据排雷与局限性') + '</h1></div>' +
      '<div class="prose">' +
        '<h2>' + T('What the atlas covers', '收录范围') + '</h2>' +
        '<p>' + T(
          'The umbrella review retained 52 source reports (38 contributing to primary pairwise syntheses; 14 supporting supplementary or network routes). The atlas displays ' + st.totalPair + ' audited main pairwise syntheses and ' + st.totalNetComp + ' comparisons from ' + st.totalNet + ' outcome-specific networks. Trials can contribute to several outcomes or visits; counts describe analyses and must not be summed into a unique patient total.',
          '本伞状综述共保留52篇来源报告（38篇进入主成对分析，14篇支持补充或网络路径）。网站收录排雷核验后的' + st.totalPair + '项主成对分析及' + st.totalNet + '个结局特异网络的' + st.totalNetComp + '项比较。同一试验可贡献多个结局或访视，各行样本量不可直接相加作为独立患者总数。'
        ) + '</p>' +
        '<h2>' + T('Reading an estimate', '如何解读效应值') + '</h2>' +
        '<p>' + T(
          'MD is a mean difference in original clinical units; SMD expresses differences in standard deviation units; RR and OR compare binary event risks or odds. Always read the outcome definition before interpreting direction: lower pain scores and higher pregnancy rates carry opposite signs. Confidence intervals reflect statistical uncertainty around a pooled mean and do not predict an individual patient’s response.',
          'MD为原临床单位的均数差，SMD为标准差单位，RR与OR比较二分类事件风险或比值。解读正负方向前请先核对结局定义：疼痛下降与妊娠增加的方向含义不同。置信区间反映群体合并估计的统计不确定性，不能直接预测个体治疗反应。'
        ) + '</p>' +
        '<h2>' + T('Certainty & small-sample sensitivity', '证据确定性与小样本敏感性') + '</h2>' +
        '<p>' + T(
          'Under the review’s adapted GRADE rules, ' + st.modCount + ' pairwise syntheses had moderate certainty, ' + st.lowCount + ' low, and ' + st.vlCount + ' very low (none high). Of the ' + st.totalPair + ' syntheses, ' + st.k2Count + ' contained only two independent trials. Primary Wald intervals excluded the null in ' + st.waldSig + ' analyses, compared with ' + st.mhkSig + ' using modified Hartung–Knapp sensitivity intervals. Every pairwise record displays both intervals visually.',
          '按本综述适配的GRADE规则，成对分析中' + st.modCount + '项为中等、' + st.lowCount + '项为低、' + st.vlCount + '项为极低确定性（无高确定性）。' + st.totalPair + '项中' + st.k2Count + '项仅含2项独立试验。主Wald区间排除无效值共' + st.waldSig + '项，采用修正Hartung–Knapp敏感性区间后仅余' + st.mhkSig + '项。每条记录弹窗均同轴可视化展示两种区间。'
        ) + '</p>' +
        '<h2>' + T('Pre-submission dispersion & direction audits', '投稿前离散度（SD/SE）与方向审计') + '</h2>' +
        '<p>' + T(
          'A pre-submission audit screened all continuous inputs for unverified extreme-SD anomalies (CV <4% or 0–10 VAS SD <0.25 with |Hedges’ g| >5). Excluding verified outlier trials reduced heterogeneity in letrozole plus dydrogesterone VEGF (I² 99.0% → 24.5%) and IL-6 (I² 99.8% → 0.0%); two herbal pain strata falling to k=1 were moved to descriptive reporting, and immediate postoperative LNG-IUS 12-month dysmenorrhoea recurrence (RR 0.21, 0.08–0.58) was promoted to the main set. Rare-event imprecision was calibrated for relugolix serious adverse events (21 events, RR 1.23 [0.34–4.44] → very low certainty). Cochrane Veth 2023 analysis 4.1.2 mixed symptom-persistence and symptom-relief trials and was not adopted.',
          '投稿前全库离散度审计筛查了所有连续变量中的超窄SD异常（疑似SE当SD，CV<4%或0–10 VAS SD<0.25且|g|>5）：剔除异常试验后来曲唑+地屈孕酮VEGF的I²从99.0%降至24.5%、IL-6从99.8%归零至0.0%；2项退化为单试验的中草药VAS分析转入补充描述；术后即刻LNG-IUS 12月痛经复发（RR 0.21，0.08–0.58）升入主分析；仅21例事件的瑞卢戈利严重不良事件（RR 1.23，0.34–4.44）经罕见事件不精确校准为极低确定性。Cochrane Veth 2023分析4.1.2混杂了“仍有症状”与“症状缓解”两类相反方向试验，故未采用。'
        ) + '</p>' +
        '<h2>' + T('Boundaries of the networks & live birth gap', '网状证据边界与活产空白') + '</h2>' +
        '<p>' + T(
          'Networks apply strictly to the stated regimens, outcomes, and assessment windows. Across ' + st.totalNetComp + ' network comparisons, ' + st.netLow + ' had low certainty and ' + st.netVl + ' very low certainty. No main synthesis assessed live birth; two supplementary trials of prolonged GnRHa pretreatment before IVF yielded RR 0.67 (95% CI 0.44 to 1.03; very low certainty).',
          '各网络仅适用于所列完整方案、结局与时间窗。' + st.totalNetComp + '项网络比较中' + st.netLow + '项为低、' + st.netVl + '项为极低确定性。主分析尚无活产结局；补充分析中2项IVF前长程GnRHa预处理试验的累积活产/分娩RR为0.67（95% CI 0.44～1.03，极低确定性）。'
        ) + '</p>' +
        '<h2>' + T('Sources, audit tables & figures', '资料、审计表与图谱') + '</h2>' +
        '<p>' + T('Database search: 6 October 2026. Website data reflect the audited submission snapshot of 26 November 2026.', '数据库检索截至2026年10月6日。网站数据同步自2026年11月26日排雷核验定稿版。') + '</p>' +
        '<ul class="resource-list">' +
          [
            ['resources/sd-se-audit.csv', T('Table S11.5 · SD/SE dispersion audit, LNG-IUS promotion & GRADE calibration (CSV)', '表 S11.5 · SD/SE 排雷审计、LNG-IUS 增补与 GRADE 校准明细（CSV）')],
            ['resources/methods.pdf', T('Supplementary methods (PDF)', '补充方法细则（PDF）')],
            ['resources/matrix.html', T('Complete interactive evidence matrix (S11.2)', '完整交互证据矩阵（S11.2）')],
            ['resources/pairwise.pdf', T('Pairwise forest atlas (PDF)', '成对森林图谱（PDF）')],
            ['resources/supplementary-breast-tenderness.pdf', T('Supplementary analysis · Kuntai vs tibolone add-back, breast tenderness', '补充分析 · 术后坤泰对比替勃龙反向添加治疗的乳房胀痛') + ' (RR ' + fmt(breast.estimate) + ', 95% CI ' + fmt(breast.ci_lower) + '–' + fmt(breast.ci_upper) + ', ' + gname(breast.GRADE) + ')'],
            ['resources/coverage-extended.csv', T('Table S11.4 · SPIRIT & supplementary Kuntai results (CSV)', '表 S11.4 · SPIRIT 与坤泰补充结果（CSV）')],
            ['resources/networks.pdf', T('Network atlas (PDF)', '网状图谱（PDF）')],
            ['resources/network-certainty.csv', T('Network certainty by comparison (CSV)', '各网络比较确定性（CSV）')],
            ['https://doi.org/10.17605/OSF.IO/7AJYG', T('OSF registration record', 'OSF 注册记录')]
          ].map(([u, t]) => '<li><a target="_blank" rel="noopener" href="' + u + '">' + t + '</a></li>').join('') +
        '</ul>' +
      '</div>' +
    '</article>';
}

// Dual-interval visual mini forest track inside Detail Modal (Primary 95% CI vs Modified Hartung-Knapp CI)
function dualIntervalTrack(r) {
  const ratio = ['RR', 'OR'].includes(r.measure);
  const tr = ratio ? (x => Math.log(Math.max(x, 1e-6))) : (x => Number(x));
  const vals = [r.lo, r.v, r.hi].filter(Number.isFinite);
  if (vals.length < 3 || (ratio && r.lo <= 0)) return '';
  const hasHK = Number.isFinite(r.hl) && Number.isFinite(r.hu) && (!ratio || r.hl > 0);
  // Clamp extreme mHK tails visually while annotating exact bounds so primary CI stays readable!
  const pSpan = Math.max(Math.abs(tr(r.lo)), Math.abs(tr(r.hi)), 0.35);
  const rawMax = hasHK ? Math.max(pSpan, Math.min(Math.max(Math.abs(tr(r.hl)), Math.abs(tr(r.hu))), pSpan * 2.4)) : pSpan;
  const lim = rawMax * 1.15;
  const pos = x => Math.max(2, Math.min(98, 50 + 46 * (tr(x) / lim)));

  const pL = pos(r.lo), pR = pos(r.hi), pM = pos(r.v);
  let hkHtml = '';
  if (hasHK) {
    const hL = pos(r.hl), hR = pos(r.hu);
    const clipL = tr(r.hl) < -lim, clipR = tr(r.hu) > lim;
    hkHtml =
      '<div class="ci-row">' +
        '<span class="ci-tag">' + T('Modified HK CI', '修正 HK 区间') + '</span>' +
        '<div class="ci-track">' +
          '<span class="ci-null"></span>' +
          '<span class="ci-bar hk" style="left:' + hL.toFixed(1) + '%;width:' + Math.max(1.5, hR - hL).toFixed(1) + '%"></span>' +
          (clipL ? '<span class="ci-arrow left" title="' + T('Extends beyond plot range', '超出图示范围') + '">◀</span>' : '') +
          (clipR ? '<span class="ci-arrow right" title="' + T('Extends beyond plot range', '超出图示范围') + '">▶</span>' : '') +
          '<span class="ci-pt hk" style="left:' + pM.toFixed(1) + '%"></span>' +
        '</div>' +
        '<span class="ci-val num">' + fmt(r.hl) + ' – ' + fmt(r.hu) + '</span>' +
      '</div>';
  }

  return '<div class="ci-viz" role="group" aria-label="' + E(T('Primary versus modified Hartung-Knapp interval comparison', '主区间与修正HK区间可视化对比')) + '">' +
    '<div class="ci-row">' +
      '<span class="ci-tag">' + T('Primary 95% CI', '主随机效应 CI') + '</span>' +
      '<div class="ci-track">' +
        '<span class="ci-null"></span>' +
        '<span class="ci-bar primary" style="left:' + pL.toFixed(1) + '%;width:' + Math.max(1.5, pR - pL).toFixed(1) + '%"></span>' +
        '<span class="ci-pt primary" style="left:' + pM.toFixed(1) + '%"></span>' +
      '</div>' +
      '<span class="ci-val num">' + fmt(r.lo) + ' – ' + fmt(r.hi) + '</span>' +
    '</div>' +
    hkHtml +
    '<div class="ci-axis-note">' + T('Vertical dashed line = no difference (' + (ratio ? 'RR/OR = 1' : 'MD/SMD = 0') + ')', '居中虚线 = 无差异线（' + (ratio ? 'RR/OR = 1' : 'MD/SMD = 0') + '）') + '</div>' +
  '</div>';
}

const term = (a, b) => '<dt>' + E(a) + '</dt><dd>' + E(b) + '</dd>';

function showDetail(id) {
  const n = isNet(), r = (n ? net : pair).find(x => x.id === id);
  if (!r) return;
  const desc = n ? T('Network estimate', '网络估计') : T('Pairwise estimate', '成对估计');
  const facts = n
    ? term(T('Treatment 1', '治疗1'), r.a) + term(T('Treatment 2', '治疗2'), r.b) + term(T('Network outcome', '网络结局'), r.o) +
      term(T('Evidence base', '证据来源'), r.direct > 0 ? r.direct + ' ' + T('direct trial(s) for this comparison', '项直接比较试验') : T('Indirect evidence only', '仅间接证据')) +
      term(T('Entire network', '整个网络'), r.k + ' ' + T('trials', '项试验') + ' · N = ' + r.n)
    : term(T('Full comparison', '完整比较'), r.full) + term(T('Outcome definition', '结局定义'), r.outcome) +
      term(T('Follow-up', '随访时间'), r.time) + term(T('Informative trials', '提供效应数据的试验数'), r.k) +
      term(T('Outcome sample size', '结局样本量'), outcomeN(r) ?? T('Complete outcome-specific N unavailable', '缺少完整的结局特异样本量'));

  const orientation = n
    ? (r.measure === 'RR' ? T('Risk in treatment 1 divided by risk in treatment 2.', '治疗1风险除以治疗2风险。') : T('Treatment 1 minus treatment 2.', '治疗1减去治疗2。'))
    : r.axis;

  const gradeinfo = n
    ? '<p>' + E(r.incoherence) + '</p>'
    : '<dl class="dl">' +
        Object.entries(r.domains).map(([k, v]) => term(({
          risk_of_bias: T('Risk of bias', '偏倚风险'),
          inconsistency: T('Inconsistency', '不一致性'),
          indirectness: T('Indirectness', '间接性'),
          imprecision: T('Imprecision', '不精确性'),
          publication_bias: T('Publication bias', '发表偏倚')
        })[k] || k, v)).join('') +
        term(T('Additional small-study-count penalty', '试验数较少的附加降级'), r.penalty) +
      '</dl>';

  document.querySelector('#detailBody').innerHTML =
    '<div class="split"><div class="kicker">' + desc + '</div><button id="close" class="ghost close" aria-label="' + E(T('Close comparison', '关闭详情')) + '">' + icon('x') + '</button></div>' +
    '<h2 id="dialogTitle" class="detailtitle">' + E(outcome(r)) + '</h2>' +
    badge(r.g) +
    '<div class="estimate"><strong>' + E(r.measure) + ' ' + fmt(r.v) + '</strong><span>95% CI ' + interval(r) + '</span></div>' +
    (!n ? dualIntervalTrack(r) : '') +
    '<div class="sub">' + E(orientation) + '</div>' +
    '<dl class="dl">' + facts + '</dl>' +
    '<details><summary>' + (n ? T('Incoherence assessment', '不一致性判断') : T('Certainty downgrades', '确定性降级明细')) + '</summary>' + gradeinfo + '</details>' +
    '<div class="modal-actions">' +
      '<a class="btn primary" href="resources/' + (n ? 'networks' : 'pairwise') + '.pdf#page=' + r.page + '" target="_blank" rel="noopener">' + icon('file-chart-column') + (n ? T('Open network forest plot', '打开网络森林图') : T('Open original forest plot', '打开原始森林图')) + ' · p. ' + r.page + '</a>' +
      (n ? '<a class="btn" href="resources/networks.pdf#page=' + r.graphpage + '" target="_blank" rel="noopener">' + icon('network') + T('Network diagram', '网络结构图') + ' · p. ' + r.graphpage + '</a>' : '') +
    '</div>';

  dialog.setAttribute('aria-labelledby', 'dialogTitle');
  if (!dialog.open) dialog.showModal();
  document.querySelector('#close').onclick = closeModal;
}

function closeModal() {
  const id = here().q.get('id');
  if (dialog.open) dialog.close();
  navChange({id: ''}, true);
  const btn = [...document.querySelectorAll('[data-id]')].find(x => x.dataset.id === id);
  if (btn) btn.focus();
}

dialog.oncancel = e => { e.preventDefault(); closeModal(); };
dialog.onclick = e => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) closeModal();
  }
};

let lastView = '';
function render() {
  const {view, q} = here();
  document.documentElement.lang = T('en', 'zh-CN');
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(...el.dataset.t.split('|')); });
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.querySelector('#lang').textContent = T('中文', 'English');
  if (dialog.open) dialog.close();
  if (view === 'overview') renderHome();
  else if (view === 'explore') renderWorkspace();
  else if (view === 'regimens') renderCatalogue();
  else if (view === 'methods') methods();
  else explorer(view === 'networks');
  if (lastView !== view) window.scrollTo(0, 0);
  lastView = view;
  if (q.get('id') && ['networks','evidence','explore','regimens'].includes(view)) showDetail(q.get('id'));
}

document.querySelector('#lang').onclick = () => {
  lang = T('zh', 'en');
  try { localStorage.setItem('atlasLang', lang); } catch {}
  render();
};
window.addEventListener('hashchange', render);
render();
