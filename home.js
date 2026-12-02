'use strict';
function renderHome() {
  overview();

  // Replace single hero button with crisp integrated search + Explorer CTA
  const primary = main.querySelector('.hero .btn');
  primary.outerHTML =
    '<form class="hero-query">' +
      '<label for="quick-search">' + T('Quick search treatments or outcomes', '快速搜索治疗方案或临床结局') + '</label>' +
      '<div>' +
        '<input id="quick-search" type="search" placeholder="' + E(T('Try relugolix, LNG-IUS, excision, AMH…', '例如：瑞卢戈利、LNG-IUS、剥除术、AMH…')) + '">' +
        '<button class="btn" type="submit">' + T('Explore', '查询') + '</button>' +
      '</div>' +
    '</form>';
  main.querySelector('.hero-query').onsubmit = e => {
    e.preventDefault();
    const s = main.querySelector('#quick-search').value.trim();
    location.hash = link('explore', s ? {s} : {});
  };

  // Guided Clinical Decision Goal Cards (modeled on EBI-ADHD / EBI-ACT!)
  const goalGoals = [
    {
      k: 'pain',
      en: 'Pain relief', zh: '缓解疼痛',
      subEn: 'Dysmenorrhoea, pelvic pain & dyspareunia', subZh: '痛经、非经期盆腔痛与性交痛',
      href: link('explore', {preset: 'pain'}),
      count: pair.filter(r => ['pain','patient_reported','rescue_medication','surgical_pain_failure'].includes(r.d)).length,
      tone: 'g1'
    },
    {
      k: 'rec',
      en: 'Postoperative recurrence', zh: '术后防复发',
      subEn: 'Excision, LNG-IUS, COC & PSN', subZh: '囊肿剥除、术后曼月乐、COC 与 PSN',
      href: link('explore', {preset: 'postop'}),
      count: pair.filter(r => ['recurrence','surgical_outcome'].includes(r.d)).length,
      tone: 'g2'
    },
    {
      k: 'fert',
      en: 'Fertility & IVF', zh: '备孕与辅助生殖',
      subEn: 'Pregnancy, ART process & live birth gap', subZh: '妊娠、促排卵过程与活产证据空白',
      href: link('explore', {preset: 'fertility'}),
      count: pair.filter(r => ['fertility','ART_process'].includes(r.d)).length,
      tone: 'g3'
    },
    {
      k: 'amh',
      en: 'Ovarian reserve', zh: '保护卵巢储备',
      subEn: 'Haemostasis techniques & AMH markers', subZh: '缝合、双极、超声止血与 AMH 变化',
      href: link('explore', {domain: 'ovarian_surrogate'}),
      count: pair.filter(r => r.d === 'ovarian_surrogate').length,
      tone: 'g4'
    },
    {
      k: 'ae',
      en: 'Safety & adverse effects', zh: '安全性与不良反应',
      subEn: 'Hot flushes, headache, bleeding & SAEs', subZh: '潮热、头痛、出血与严重不良事件',
      href: link('explore', {domain: 'adverse_event'}),
      count: pair.filter(r => ['adverse_event','tolerability'].includes(r.d)).length,
      tone: 'g5'
    }
  ];

  const firstTitle = main.querySelector('.section-title');
  firstTitle.insertAdjacentHTML(
    'beforebegin',
    '<div class="goal-guide">' +
      '<div class="goal-head">' +
        '<div><div class="kicker">' + T('Start with your clinical question', '从临床问题出发') + '</div>' +
        '<h2>' + T('Choose a treatment goal', '选择最关心的治疗目标') + '</h2></div>' +
        '<a class="link" href="#explore">' + T('Open interactive matrix', '打开交互矩阵') + ' →</a>' +
      '</div>' +
      '<div class="goal-grid">' +
        goalGoals.map(g =>
          '<a class="goal-card ' + g.tone + '" href="' + g.href + '">' +
            '<div class="goal-top"><strong>' + T(g.en, g.zh) + '</strong><span class="goal-pill">' + g.count + '</span></div>' +
            '<span class="tiny">' + T(g.subEn, g.subZh) + '</span>' +
          '</a>'
        ).join('') +
      '</div>' +
    '</div>'
  );

  main.querySelector('.dataart').insertAdjacentHTML(
    'beforeend',
    '<small class="hero-date">' + T('Search 6 Oct 2026 · Audited 26 Nov 2026', '检索 2026-10-06 · 核验定稿 2026-11-26') + '</small>'
  );
}
