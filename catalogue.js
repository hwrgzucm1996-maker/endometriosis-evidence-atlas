/* Records stay on their frozen comparator, outcome and visit throughout this catalogue. */
(() => {
  const goals = [
    ['pain', 'Pain and rescue analgesia', '疼痛与救援镇痛', ['pain','surgical_pain_failure','rescue_medication']],
    ['recurrence', 'Recurrence', '复发', ['recurrence']],
    ['fertility', 'Fertility and ART', '生育与辅助生殖', ['fertility','ART_process']],
    ['reserve', 'Ovarian reserve', '卵巢储备', ['ovarian_surrogate']],
    ['harms', 'Safety and tolerability', '安全性与耐受性', ['adverse_event','tolerability']],
    ['symptoms', 'Symptoms and response', '症状与治疗响应', ['patient_reported','composite_response','response','surgical_outcome','lesion_surrogate']],
    ['markers', 'Laboratory markers', '实验室指标', ['biomarker']]
  ];
  // Roles come from the complete comparisons in the source records. Only explicitly named components are coded.
  const techniques = [
    ['strip','Cyst stripping','囊肿剥除'],['suture','Suture','缝合'],['bipolar','Bipolar haemostasis','双极止血'],
    ['seal','FloSeal matrix','FloSeal 止血基质'],['ultra','Ultrasonic haemostasis','超声止血'],['ablate','Lesion ablation','病灶消融'],
    ['excise','Superficial lesion excision','表浅病灶切除'],['surgery','Shared lesion surgery','共同病灶手术'],
    ['psn','Presacral neurectomy','骶前神经切除'],['barrier','ORC adhesion barrier','氧化再生纤维素防粘连屏障'],['same','Shared index surgery','共同基础手术']
  ];
  const surgicalComponents = {
    'After endometrioma stripping: suture vs bipolar haemostasis': {strip:'B',suture:'I',bipolar:'C'},
    'After endometrioma stripping: FloSeal vs bipolar haemostasis': {strip:'B',seal:'I',bipolar:'C'},
    'After endometrioma stripping: ultrasonic vs bipolar haemostasis': {strip:'B',ultra:'I',bipolar:'C'},
    'After endometrioma stripping: ultrasonic vs suture haemostasis': {strip:'B',ultra:'I',suture:'C'},
    'Endometrioma excision vs single-session ablation': {strip:'I',ablate:'C'},
    'Excision vs ablation of superficial lesions': {excise:'I',ablate:'C'},
    'Same conservative surgery + PSN vs the same conservative surgery': {surgery:'B',psn:'I'},
    'Same surgery + ORC adhesion barrier vs the same surgery': {same:'B',barrier:'I'}
  };
  const groups = new Map();
  function recordsByRegimen() {
    if (!groups.size) {
      for (const r of pair) {
        const key = r.m+'|'+r.a;
        if (!groups.has(key)) groups.set(key,[]);
        groups.get(key).push(r);
      }
    }
    return [...groups.values()];
  }
  const qnow = () => new URLSearchParams(location.hash.split('?')[1]);
  const title = r => T(r.a,r.az);
  const trMod = m => T(mods[m][0],mods[m][1]);
  const trDom = d => T(...doms[d]);
  const numText = n => T(n===1 ? '1 synthesis' : n+' syntheses',n+' 项合并分析');
  const op = (value,caption,selected) => '<option value="'+E(value)+'"'+(selected===value?' selected':'')+'>'+E(caption)+'</option>';
  const aria = (lab) => ' aria-label="'+E(lab)+'"';
  function dest(change) {
    const q=qnow();
    for(const [k,v] of Object.entries(change)) v ? q.set(k,v) : q.delete(k);
    return link('regimens',Object.fromEntries(q));
  }
  function tabLinks(active) {
    return '<div class="cat-tabs">'+[
      ['coverage',T('Clinical questions','临床问题')],['regimens',T('Full regimens','完整方案')],['techniques',T('Surgical techniques','手术技术')]
    ].map(([id,name])=>'<a href="'+link('regimens',{tab:id})+'"'+(active===id?' aria-current="page"':'')+'>'+E(name)+'</a>').join('')+'</div>';
  }
  function filters(tab,q) {
    const mod=q.get('module')||'',goal=q.get('goal')||'',search=q.get('s')||'';
    const moduleOptions=op('',T('all treatment types','全部治疗类别'),mod)+Object.keys(mods).map(m=>op(m,trMod(m),mod)).join('');
    const goalOptions=op('',T('all outcomes','全部结局'),goal)+goals.map(([id,en,zh])=>op(id,T(en,zh),goal)).join('');
    if(tab==='techniques') {
      return '<div class="cat-controls"><label>'+T('Documented component','方案记载的技术')+'<select data-cat="tech">'+op('',T('All components','全部技术'),q.get('tech')||'')+
        techniques.map(([id,en,zh])=>op(id,T(en,zh),q.get('tech'))).join('')+'</select></label>'+searchBox(search)+'</div>';
    }
    return '<div class="cat-question"><span>'+T('I want to explore','我想了解')+'</span><select data-cat="module"'+aria(T('Treatment type','治疗类别'))+'>'+moduleOptions+
      '</select><span>'+T('for','对')+'</span><select data-cat="goal"'+aria(T('Outcome of interest','关心的结局'))+'>'+goalOptions+'</select>'+T('','<span>的研究。</span>')+'</div>'+
      '<div class="cat-controls">'+searchBox(search)+'</div>';
  }
  function searchBox(s) {
    return '<label>'+T('Find a regimen or outcome','查找方案或结局')+'<input type="search" data-cat-search value="'+E(s)+'" placeholder="'+T('e.g. dienogest, AMH, acupuncture','例如：地诺孕素、AMH、针刺')+'"></label>';
  }
  function matchingGroups(tab,q) {
    const selected=goals.find(g=>g[0]===q.get('goal'));
    const words=(q.get('s')||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
    return recordsByRegimen().map(group=>group.filter(r=>{
      if(tab==='techniques') {
        if(!surgicalComponents[r.a]||q.get('tech')&&!surgicalComponents[r.a][q.get('tech')]) return false;
      } else if(q.get('module')&&r.m!==q.get('module')||selected&&!selected[3].includes(r.d)) return false;
      const text=[r.a,r.az,r.o,r.oz,r.t,r.tz,r.full,r.outcome,r.time].join(' ').toLowerCase();
      return words.every(word=>text.includes(word));
    })).filter(group=>group.length);
  }
  function recordLink(r) {
    return '<a href="'+E(link('evidence',{id:r.id}))+'"><span>'+E(T(r.o,r.oz))+'</span><small>'+E(T(r.t,r.tz))+'</small></a>';
  }
  function makeDialog(group,label) {
    const dialog=document.querySelector('#cat-dialog');
    dialog.innerHTML='<div class="cat-dialog-head"><h2 id="cat-dialog-title">'+E(label)+'</h2><button class="ghost" data-cat-close>'+T('Close','关闭')+'</button></div>'+
      '<p>'+E(title(group[0]))+'</p><div class="cat-dialog-list">'+group.map(recordLink).join('')+'</div>';
    dialog.querySelector('[data-cat-close]').onclick=()=>dialog.close();dialog.showModal();
  }
  function scrollTable(caption,inner) {
    return '<div class="cat-scroll" tabindex="0" role="region"'+aria(caption)+'><table class="cat-table"><caption class="cat-sr">'+E(caption)+'</caption>'+inner+'</table></div>';
  }
  function coverage(filtered,q) {
    const pane=document.querySelector('#cat-content');
    const showing=goals.filter(g=>!q.get('goal')||q.get('goal')===g[0]);
    const cellGroups=[];
    let body='';
    for(const m of Object.keys(mods)) {
      const inModule=filtered.filter(g=>g[0].m===m);
      if(!inModule.length)continue;
      body+='<tr class="cat-module"><th scope="rowgroup" colspan="'+(showing.length+1)+'">'+E(trMod(m))+'</th></tr>';
      for(const group of inModule) {
        body+='<tr><th scope="row">'+E(title(group[0]))+'</th>'+showing.map(g=>{
          const found=group.filter(r=>g[3].includes(r.d));
          if(!found.length)return '<td class="cat-none"><span aria-label="'+T('No mapped synthesis','无映射分析')+'">—</span></td>';
          const index=cellGroups.push([found,T(g[1],g[2])])-1;
          return '<td><button class="cat-bubble" data-cell="'+index+'"'+aria(title(group[0])+' · '+T(g[1],g[2])+' · '+numText(found.length))+
            '><i style="--bubble-size:'+Math.min(28,7+Math.sqrt(found.length)*4)+'px" aria-hidden="true"></i>'+found.length+'</button></td>';
        }).join('')+'</tr>';
      }
    }
    const heads='<thead><tr><th scope="col">'+T('Regimen and comparator','方案与对照')+'</th>'+showing.map(g=>'<th scope="col">'+E(T(g[1],g[2]))+'</th>').join('')+'</tr></thead>';
    const label=T('Coverage by regimen and outcome','方案与结局的证据覆盖');
    pane.innerHTML='<h2>'+label+'</h2><p class="cat-note">'+T('Each circle counts pairwise syntheses for that regimen and outcome group. Size reflects coverage. Select a count to see the outcomes and visits.','各圆点显示该方案比较与结局类别的成对合并分析项数，大小代表证据覆盖。点击数字可查具体结局和时间点。')+'</p>'+scrollTable(label,heads+'<tbody>'+body+'</tbody>');
    pane.querySelectorAll('[data-cell]').forEach(el=>el.onclick=()=>makeDialog(...cellGroups[Number(el.dataset.cell)]));
  }
  function regimenCards(filtered) {
    return filtered.map(group=>{
      const r=group[0],definitions=[...new Set(group.map(x=>x.full))];
      return '<details class="cat-card"><summary><span>'+E(title(r))+'</span><small>'+E(trMod(r.m))+' · '+numText(group.length)+'</small></summary>'+
        '<div class="cat-card-body"><h3>'+T('Regimens as recorded','记录的完整方案')+'</h3><ul>'+definitions.map(v=>'<li lang="en">'+E(v)+'</li>').join('')+
        '</ul><h3>'+T('Outcomes and follow-up','结局与随访')+'</h3><div class="cat-dialog-list">'+group.map(recordLink).join('')+'</div></div></details>';
    }).join('');
  }
  function techniqueTable(filtered,q) {
    const tech=techniques.filter(([id])=>!q.get('tech')||id===q.get('tech'));
    const role={I:T('Intervention arm','干预组'),C:T('Comparator arm','对照组'),B:T('Both arms','两组共同')};
    const caption=T('Components explicitly documented in the comparison','比较中明确记载的方案组成');
    const heads='<thead><tr><th scope="col">'+T('Surgical comparison','手术比较')+'</th>'+tech.map(([,en,zh])=>'<th scope="col">'+E(T(en,zh))+'</th>').join('')+'</tr></thead>';
    const body=filtered.map((group,i)=>'<tr><th scope="row">'+E(title(group[0]))+'</th>'+tech.map(([id,en,zh])=>{
      const r=surgicalComponents[group[0].a][id];
      return r?'<td class="tech-'+r+'"><button data-tech-group="'+i+'"'+aria(title(group[0])+' · '+T(en,zh)+' · '+role[r])+' title="'+E(role[r])+'">'+r+'</button></td>':'<td class="cat-none">—</td>';
    }).join('')+'</tr>').join('');
    return '<h2>'+caption+'</h2><p class="cat-note">'+T('Select a marked cell to inspect the matching records. A dash means the component is unmarked in this catalogue; trial-level variations remain in the original regimen descriptions.','点击有标记的格子可查对应记录。横线表示本目录没有标记该技术，试验间的具体差异见完整方案。')+'</p><div class="cat-key">'+Object.entries(role).map(([k,v])=>'<span><i class="tech-'+k+'">'+k+'</i>'+v+'</span>').join('')+'</div>'+scrollTable(caption,heads+'<tbody>'+body+'</tbody>');
  }
  function body() {
    const q=qnow(),tab=q.get('tab')||'coverage';
    const filtered=matchingGroups(tab,q);
    const n=filtered.reduce((v,x)=>v+x.length,0);
    document.getElementById('cat-status').textContent=T(filtered.length+' regimen comparisons',filtered.length+' 组方案比较')+' · '+numText(n);
    const pane=document.querySelector('#cat-content');
    if(!n) {
      pane.innerHTML='<p class="cat-empty">'+T('No matching records.','没有匹配记录。')+' <a href="'+E(link('regimens',{tab}))+'">'+T('Clear filters','清除筛选')+'</a></p>';return;
    }
    if(tab==='coverage'){coverage(filtered,q);return;}
    if(tab==='techniques') {
      pane.innerHTML=techniqueTable(filtered,q)+'<h2 class="cat-break">'+T('Recorded surgical regimens','手术方案原始记录')+'</h2>'+regimenCards(filtered);
      pane.querySelectorAll('[data-tech-group]').forEach(el=>el.onclick=()=>makeDialog(filtered[Number(el.dataset.techGroup)],T('Evidence for this comparison','此比较的证据')));
    } else {
      pane.innerHTML='<h2>'+T('Regimen descriptions','方案说明')+'</h2><p class="cat-note">'+T('Open a comparison for the full study regimens and outcomes at each visit. Full source descriptions are in English.','展开比较可查看英文完整方案，以及各次随访对应的结局。')+'</p>'+regimenCards(filtered);
    }
  }
  window.renderCatalogue=function renderCatalogue() {
    const q=qnow(),tab=q.get('tab')||'coverage';
    main.innerHTML='<article class="page wrap cat-page"><div class="pagehead"><h1>'+T('Treatment catalogue','治疗方案目录')+'</h1>'+
      '<p>'+T('Find the regimens studied for a clinical question and trace each entry to its trial evidence.','按临床问题查找研究过的治疗方案，并查看每条记录对应的试验证据。')+'</p></div>'+tabLinks(tab)+
      filters(tab,q)+'<div class="cat-status" role="status" id="cat-status"></div><section id="cat-content"></section>'+
      '<dialog id="cat-dialog" aria-labelledby="cat-dialog-title"></dialog></article>';
    main.querySelectorAll('[data-cat]').forEach(el=>el.onchange=()=>{location.hash=dest({[el.dataset.cat]:el.value})});
    main.querySelector('[data-cat-search]').oninput=e=>{history.replaceState(null,'',dest({s:e.target.value}));body()};
    body();
  };
})();
