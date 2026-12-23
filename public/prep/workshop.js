// JAE exam workshop. Published records are immutable. Library exports never
// include a sitting, its marking, or answers entered during a timed test.
const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const key='kenneth:jae-math:exam-workshop:v1',sessionKey=key+':attempts'
const offline=document.getElementById('offline-data')
const site=offline?'https://skckenneth.github.io':''
const params=new URLSearchParams(location.search||location.hash.slice(1)), uid=()=>`local-${crypto.randomUUID()}`, today=()=>new Date().toISOString()
let memory=false,lang=params.get('lang')==='both'?'both':document.documentElement.lang==='en'?'en':'zh'
function read(k,empty){
  try{return JSON.parse(localStorage.getItem(k)||'null')||empty}
  catch{memory=true;return empty}
}
function save(k,v){
  if(memory)return
  try{localStorage.setItem(k,JSON.stringify(v))}
  catch{memory=true;warn()}
}
function warn(){let b=$('#warning');if(b)b.textContent=T('本機儲存暫時無法使用。作答只留在此分頁，重新載入或離開後無法續考。教材庫備份不包含模考作答。','Storage is unavailable. Answers last only in this tab. Leaving or reloading ends access to the attempt. Library backups exclude exam answers.')}
const blank=()=>({title:'',group:'',topic:'',minutes:20,rows:[],id:uid()})
const db=read(key,{mine:[],papers:[],levels:{},draft:blank(),edit:null})
const log=read(sessionKey,{current:null,past:[]})
let bank,topics,official,byId,assets,editor=null,tab='bank',page=0,trend='all',order='freq',statYear='',sheet=null,focusId=null
const levels=['foundation','standard','transfer'],kindList=['choice','written','number','example']
const mistakes=['conditions','method','algebra','missing-solutions','diagram','expression']
function resetFilter(){return {term:'',exam:'',year:'',topic:'',kind:'',level:'',source:'',cause:'',custom:'',marked:'',pair:''}}
let filter=resetFilter()
const T=(z,e)=>lang==='en'?e:z
const local=()=>site+`/jae-math/${lang==='en'?'':'zh/'}`
const lesson=()=>local()+'teaching/senior-math/'
const href=q=>lesson()+`questions/${q.id}/`
const labels=()=>Object.fromEntries([
  ['choice','選擇','Choice'],['written','筆答','Written'],['number','數值','Numeric'],['example','例題','Example'],
  ['official','歷屆試題','Past paper'],['original','網站原創','Site original'],['mine','教師自編','My question'],['variant','教師改編','My variant'],
  ['foundation','基礎','Foundation'],['standard','鞏固','Consolidation'],['transfer','遷移','Transfer'],
  ['conditions','條件／定義域','Conditions / domain'],['method','方法選擇','Method'],['algebra','代數符號','Algebra / signs'],
  ['missing-solutions','漏解','Missing solutions'],['diagram','圖像','Graphs'],['expression','表達','Explanation'],
  ['both','中英對照','Bilingual'],['bank','選題','Questions'],['insights','考點分析','Topics'],['build','組卷','Compose'],['test','限時練習','Timed practice'],['review','訂正重試','Review'],['library','教材庫','Library']
].map(([k,z,e])=>[k,T(z,e)]))
const label=k=>labels()[k]||topics[k]?.[lang==='en'?'en':'zh']||k
const tr=v=>v?.[lang==='en'?'en':'zh']||v?.zh||v?.en||''
function bi(v){
  if(!v)return ''
  if(typeof v==='string')return esc(v)
  if(lang==='both'&&v.zh&&v.en&&v.zh!==v.en)return `<span lang="zh-Hant">${esc(v.zh)}</span><span class="en" lang="en">${esc(v.en)}</span>`
  return esc(tr(v))
}
function textPair(zh,en){return bi({zh,en})}
const btn=(a,t,data='',style='')=>`<button type="button" data-do="${a}" data-id="${esc(data)}" class="${style}">${esc(t)}</button>`
const opts=(a,v,all='')=>(all?`<option value="">${esc(all)}</option>`:'')+a.map(k=>`<option value="${esc(k)}"${String(k)===String(v)?' selected':''}>${esc(label(k))}</option>`).join('')
const pick=(id,name,a,v,all=T('全部','All'))=>`<label>${name}<select id="${id}">${opts(a,v,all)}</select></label>`
const field=(id,name,v='',attr='')=>`<label>${name}<input id="${id}" value="${esc(v)}" ${attr}></label>`
const number=(id,name,v,min=1,max=360)=>field(id,name,v,`type="number" min="${min}" max="${max}" step="1"`)
const long=(id,name,v='',rows=3)=>`<label>${name}<textarea rows="${rows}" maxlength="10000" id="${id}">${esc(v)}</textarea></label>`
const pill=(s,extra='')=>`<span class="pill ${extra}">${esc(s)}</span>`
const yr=q=>q.paperId?.slice(-4)||''
const exam=q=>q.paperId?.slice(0,4).toUpperCase()||''
const origin=q=>q.mine?(q.base?'variant':'mine'):q.paperId?'official':'original'
const code=q=>q.paperId?`${yr(q)} ${exam(q)} · ${q.source.question}`:label(origin(q))+' · '+(q.mine?q.title:label(q.topics[0]))
const title=p=>p.title||T('未命名試卷','Untitled paper')
const stamp=s=>s?new Date(s).toLocaleString(lang==='en'?'en-GB':'zh-Hant',{dateStyle:'medium',timeStyle:'short'}):''
const examTitle=k=>k.split('-').reverse().join(' ').toUpperCase()
const level=q=>db.levels[q.id]||q.levelAdvice
const officialValue=q=>q.marks!=null?q.marks+T(' 分',' marks'):q.paperId?T('配分待核對','Marks unconfirmed'):''
const score=v=>v==null?'—':Number(v).toLocaleString()
function lookup(id){return byId.get(id)||db.mine.find(x=>x.id===id)}
function all(){return [...db.mine,...bank.slice().sort((a,b)=>yr(b).localeCompare(yr(a))||exam(a).localeCompare(exam(b)))]}
function pdf(q){
  if(!q.paperId)return ''
  return `<a href="${esc(q.officialUrl)}#page=${q.source.pdfPage}" target="_blank" rel="noopener">${T('官方原卷','Original PDF')} · p.${q.source.pdfPage} ↗</a>`
}
function link(q){
  if(q.mine)return q.base&&byId.has(q.base)?`<a href="${href(byId.get(q.base))}" target="_blank" rel="noopener">${T('原題','Source')} · ${esc(code(byId.get(q.base)))} ↗</a>`:''
  return `<a href="${href(q)}" target="_blank" rel="noopener">${T('原有課堂授課','Classroom view')} ↗</a> ${pdf(q)}`
}
let noticeId
function flash(t){clearTimeout(noticeId);$('#notice').textContent=t;noticeId=setTimeout(()=>$('#notice').textContent='',4000)}
const dialog=$('#modal')
function open(title,body){
 dialog.innerHTML=`<header class="split"><h2 id="dt">${esc(title)}</h2>${btn('close',T('關閉 ×','Close ×'))}</header><section class="modal-body">${body}</section>`
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function close(){dialog.close();dialog.replaceChildren();editor=null}
dialog.addEventListener('cancel',()=>{editor=null;dialog.replaceChildren()})
function keep(){db.updated=today();save(key,db)}
function record(){save(sessionKey,log)}
function math(s,block=true){
  if(!s)return ''
  let h
  try{h=window.katex.renderToString(String(s),{displayMode:block,throwOnError:true,strict:'ignore',trust:false,maxExpand:350,maxSize:12})}
  catch{h=`<code>${esc(s)}</code>`}
  return `<span class="${block?'math':'inline'}">${h}</span>`
}
function svg(s){
 // Trusted static drawings only. Imported documents cannot supply SVG markup.
 return s&&assets.has(s)?`<div class="figure">${s}</div>`:''
}
function prompt(q,compact=false){
  const stem=q.sharedStem?.segments||[]
  const body=`<div class="prompt">${bi(q.prompt)}</div>${math(q.expression)}${svg(q.promptSvg)}`
  if(compact)return `<div class="short">${bi(q.prompt)}</div>${math(q.expression)}`
  const sections=stem.map(s=>`<div class="stemrow"><b>${esc(s.label)}</b> ${bi(s.prompt)}${math(s.expression)}${svg(s.promptSvg)}</div>`).join('')
  return (sections?`<section class="stem"><small>${T('前置條件及相關小問（只供參考）','Given information and preceding parts · context only')}</small>${sections}</section>`:'')+body
}
function options(q,interactive=false,value=''){
 if(!q.choices)return ''
 return `<div class="choices">${q.choices.map(c=>`<label>${interactive?`<input type="radio" name="response" value="${esc(c.id)}" ${value===c.id?'checked':''}>`:''}<b>${esc(c.id)}</b> ${c.expression?math(c.expression,false):bi(c.label)}</label>`).join('')}</div>`
}
function solution(q){
 const guidance=(q.rubric||[]).slice(q.paperId?1:0).filter(s=>!q.steps.some(t=>s.zh===t.body.zh&&s.en===t.body.en&&(!s.math||s.math===t.math)))
 return `<div class="explain"><h3>${T('提示','Hints')}</h3><ol>${q.hints.map(h=>`<li>${bi(h)}</li>`).join('')}</ol>
 <h3>${T('解答與得分關鍵','Solution and key steps')}</h3>
 <ol>${q.steps.map(s=>`<li>${bi(s.body)}${math(s.math)}</li>`).join('')}</ol>
 ${svg(q.solutionSvg)}<div class="result">${bi(q.result)}</div>
 <h3>${T('易錯位置','Watch for')}</h3>${bi(q.explanation)}
 <h3>${T('教學評核參考','Teaching rubric')}</h3><small>${T('請按上述解題步驟逐項核對推理。原卷配分與教學建議分開記錄。','Check the reasoning against each step above. Teaching guidance is separate from official allocations.')}</small>
 <ul>${guidance.map(s=>`<li>${bi(s)}${math(s.math)}</li>`).join('')}</ul>
 ${q.sourceDiscrepancy?`<p class="warn">${bi(q.sourceDiscrepancy)}</p>`:''}
 ${q.paperId?`<a href="${esc(q.officialUrl)}#page=${q.source.answerPdfPage}" target="_blank" rel="noopener">${T('原卷參考答案','Published solution')} · p.${q.source.answerPdfPage} ↗</a>`:''}</div>`
}
function top(){
 const live=tab==='test'&&log.current
 $('#head').innerHTML=`<div class="top split"><a class="brand" href="${local()}"><img src="/jae-math/images/kc-fold.svg" width="37" height="37" alt=""><span>Kenneth Cheng <small>JAE Mathematics</small></span></a>
 <div class="row">${live?'':`<a href="${lesson()}papers/">${T('歷屆試卷','Papers')}</a><a href="${lesson()}classroom/">${T('課堂授課','Classroom')}</a>`}
 <select aria-label="Language · 語言" id="lang">${[['zh','繁中'],['en','English'],['both','中英對照']].map(([k,v])=>`<option value="${k}" ${lang===k?'selected':''}>${v}</option>`).join('')}</select></div></div>
 <div id="warning" role="alert"></div>${!live?`<nav>${['bank','insights','build','test','review','library'].map(k=>`<button type="button" data-do="tab" data-id="${k}" ${k===tab?'aria-current="page"':''}>${label(k)}${k==='build'?` <span id="count">${db.draft.rows.length}</span>`:''}</button>`).join('')}</nav>`:''}`
 if(offline){
  const tip=T('離線版 · 外部連結需上網。換機或移動檔案前請匯出教材庫。','Offline · External links need internet. Export your library before moving this file.')
  $('#warning').insertAdjacentHTML('beforebegin','<div class="offline">'+tip+'</div>')
 }
 if(memory)warn()
 $('#foot').innerHTML=live?'':`<span>JAE Mathematics · 2021–2026</span><span>${T('免登入 · 本機保存 · 換機前請匯出','No login · Local storage · Export before switching devices')}</span>`
}
const years=['2026','2025','2024','2023','2022','2021'],exams=['JM01','JM02']
function covers(q,x){return !x||exam(q)===x||!q.paperId&&q.examScopes.includes(x)}
const includes=(v,s)=>v.toLowerCase().normalize('NFKC').includes(s.toLowerCase().normalize('NFKC'))
function matches(q){
 let {term,exam:x,year,topic,kind,level:l,source,cause,custom,marked,pair}=filter
 return covers(q,x)&&(!year||yr(q)===year)&&(!topic||q.topics.includes(topic))&&(!pair||q.topics.includes(pair))&&(!kind||q.kind===kind)&&(!l||l===level(q))&&(!source||source===origin(q))&&(!cause||q.codes.includes(cause))&&(!custom||db.levels[q.id])&&(!marked||q.marks!=null)&&(!term||includes([q.id,q.prompt.zh,q.prompt.en,q.expression,code(q),q.group,...q.topics.flatMap(k=>Object.values(topics[k])),...(q.skills||[])].join(' '),term.trim()))
}
function tagset(q){
 return `<div class="row tags">${q.topics.map(k=>pill(label(k))).join('')}${pill(label(level(q))+(db.levels[q.id]?T(' · 我的',' · mine'):''),'level')}${pill(label(q.kind),'plain')}${q.paperId?pill(officialValue(q),'plain'):''}</div>`
}
function addButton(q){
 const exists=db.draft.rows.some(r=>r.id===q.id)
 return btn('add',exists?T('已選 ✓','Selected ✓'):T('＋ 加入試卷','＋ Add'),q.id,exists?'chosen':'primary')
}
function card(q){
 return `<article class="item"><div class="split"><strong class="ref">${esc(code(q))}</strong><small>${esc(label(origin(q)))}</small></div>
 ${prompt(q,true)}${tagset(q)}<div class="split action"><div class="row">${btn('show',T('題目與解法','Open solution'),q.id)}${btn('variant',q.mine?T('修改副本','Edit copy'):T('另存變式','Make variant'),q.id,'quiet')}</div>${addButton(q)}</div></article>`
}
function detail(q){
 open(code(q),`<div class="split">${tagset(q)}${addButton(q)}</div>${prompt(q)}${options(q)}
 <div class="row">${link(q)}${btn('variant',T('另存變式','Make variant'),q.id)}</div>
 <section class="advice"><h3>${q.mine?T('教師分級','Author’s level'):T('建議難度','Suggested level')} · ${label(q.levelAdvice)}</h3>
 <p>${bi(q.why)}</p><small>${T('按所需知識及推理判斷。此標記不代表官方評級、分值或答對率。','Based on concepts and reasoning. This is separate from official marks and observed success rates.')}</small>
 <div class="row"><label>${T('我的分級 · 只影響本機','My level · this browser')}<select id="override" data-id="${q.id}">${opts(levels,db.levels[q.id],T('沿用建議','Use suggestion'))}</select></label></div></section>
 ${solution(q)}<div class="row">${btn('retry',T('找相關重試題','Find a retry'),q.id,'primary')} ${link(q)}</div>`)
}
function selection(){
 const d=db.draft
 return `<div class="split"><h2>${T('我的試卷','My paper')}</h2>${pill(String(d.rows.length))}</div>
 <p>${esc(title(d))}</p>${d.rows.length?`<ol>${d.rows.slice(-5).map(r=>`<li>${esc(code(lookup(r.id)))}</li>`).join('')}</ol>`:`<p class="muted">${T('選擇小問時會保留相關題幹及附圖。','Selecting a part includes its context and available diagrams.')}</p>`}
 ${btn('tab',T('排列試卷 →','Compose →'),'build','primary wide')}
 ${btn('new',T('＋ 自編題目','＋ Write a question'),'','wide')}`
}
function browse(){
 const f=filter
 return `<div class="intro"><div><small>JM01 &nbsp; / &nbsp; JM02 &nbsp; · &nbsp; 2021–2026</small><h1>${T('聯考備試工作室','JAE exam workshop')}</h1>
 <p>${T('由一個考點開始，選歷屆題、編寫變式，再用另一年試題檢查理解。','Choose a topic, adapt a question and check understanding with another year’s paper.')}</p></div>
 <div class="summary">${btn('tab',T('比較六年考點 ↗','Compare six years ↗'),'insights','gold')}</div></div>
 <section class="filters"><div class="grid filters-top">
 ${field('term',T('搜尋','Search'),f.term,`type="search" placeholder="${T('題號、課題或關鍵字','Number, topic or keyword')}"`)}
 ${pick('exam',T('卷別','Paper'),exams,f.exam)}${pick('year',T('年份','Year'),years,f.year)}
 ${pick('topic',T('考點','Topic'),Object.keys(topics),f.topic)}${pick('level',T('教學難度','Level'),levels,f.level)}</div>
 <details ${f.cause||f.kind||f.source||f.custom||f.marked||f.pair?'open':''}><summary>${T('題型、來源及訂正篩選','Type, source and remediation')}</summary>
 <div class="grid">${pick('kind',T('題型','Type'),kindList,f.kind)}${pick('source',T('來源','Source'),['official','original','mine','variant'],f.source)}${pick('cause',T('訂正重點','Review focus'),mistakes,f.cause)}${pick('pair',T('同時涉及','Also tests'),Object.keys(topics),f.pair)}</div>
 <div class="row">${['custom','marked'].map((k,i)=>`<label class="check"><input type="checkbox" id="${k}" ${f[k]?'checked':''}>${i?T('只看原卷配分已核對','Verified marks only'):T('只看已調整難度','My level overrides')}</label>`).join('')}</div></details></section>
 <div class="columns"><section id="results"></section><aside><div id="selection" class="panel">${selection()}</div><div class="panel"><h3>${T('由舊卷開始','Use a past paper')}</h3>${btn('past','JM01 · 2026','jm01-2026','wide')}${btn('past','JM02 · 2026','jm02-2026','wide')}${btn('tab',T('全部 12 份試卷','All 12 papers'),'test','quiet wide')}</div></aside></div>`
}
function results(){
 const rows=all().filter(matches),count=Math.ceil(rows.length/8)
 page=Math.max(0,Math.min(page,count-1))
 $('#results').innerHTML=`<div class="split"><h2 aria-live="polite">${rows.length} ${T('題目／小問','items')}</h2><div class="row">${btn('clear',T('重設','Reset'),'','quiet')}${rows.length?btn('draw',T('按分值或題數選題','Pick by marks or count')):''}</div></div>
 ${rows.slice(page*8,page*8+8).map(card).join('')||`<p class="panel">${T('沒有符合全部條件的題目。試試移除年份或轉換考點。','No match. Remove a year or change the topic.')}</p>`}
 ${count>1?`<div class="pager">${page?btn('page','← '+T('上一頁','Previous'),page-1):''} ${page+1} / ${count} ${page<count-1?btn('page',T('下一頁','Next')+' →',page+1):''}</div>`:''}`
}

// One item may carry several tags. Each cell counts an item only once.
function series(rows){
 const known=rows.filter(q=>q.marks!=null)
 return {n:rows.length,years:new Set(rows.map(yr)).size,parent:new Set(rows.map(q=>q.paperParentId)).size,
  marks:known.length?known.reduce((a,q)=>a+q.marks,0):null,pending:rows.length-known.length}
}
function metric(s){return `${score(s.marks)}${s.pending?` <small>+ ${s.pending} ${T('待核','pending')}</small>`:''}`}
function insights(){
 const source=bank.filter(q=>q.paperId&&covers(q,trend==='all'?'':trend)&&(!statYear||statYear===yr(q)))
 const keys=Object.keys(topics)
 const stats=keys.map(k=>[k,series(source.filter(q=>q.topics.includes(k)))])
 stats.sort((a,b)=>b[1].years-a[1].years||b[1].n-a[1].n)
 const total=series(source)
 const combos=new Map()
 source.forEach(q=>q.topics.forEach((k,i)=>q.topics.slice(i+1).forEach(j=>{
  const id=[k,j].sort().join('-')
  combos.set(id,(combos.get(id)||0)+1)
 })))
 return `<div class="split title"><div><small>01 / 2021–2026</small><h1>${T('歷屆考點分析','Topic explorer')}</h1></div>
 <div class="row">${pick('trend',T('比較範圍','Paper'),exams,trend,T('兩卷合計','Both papers'))}${pick('statYear',T('年份','Year'),years,statYear)}</div></div>
 <div class="stats">${[[total.years,T('涉及年份','Years')],[total.parent,T('原卷大題','Parent questions')],[total.n,T('題目或小問','Items')],[metric(total),T('已核分值','Confirmed marks')]].map(([v,t])=>`<article><small>${t}</small><strong>${v}</strong></article>`).join('')}</div>
 <p class="muted">${T('只計歷屆試題。按數字查看對應題目。每題可涉及多個考點，各列分值會重疊。JM02 顯示全部可選題，分值不是考生滿分。','Past papers only. Select a number to open the questions. Topics overlap, so rows are not additive. JM02 includes all options, not the attainable score.')}</p>
 <div class="scroll"><table><caption>${T('各年題目或小問數','Items by year')}</caption><thead><tr><th>${T('考點','Topic')}</th>${years.map(y=>`<th>${y}</th>`).join('')}<th>${T('年數','Years')}</th><th>${T('大題','Parents')}</th><th>${T('題數','Items')}</th><th>${T('分值','Marks')}</th></tr></thead>
 <tbody>${stats.filter(([k,s])=>s.n).map(([k,s])=>`<tr><th>${btn('drill',label(k),k,'quiet')}</th>${years.map(y=>{const n=source.filter(q=>q.topics.includes(k)&&yr(q)===y).length;return `<td>${n?`<button type="button" class="heat" aria-label="${label(k)} ${y} · ${n}" style="--intensity:${Math.min(1,n/6)}" data-do="drill" data-id="${k}:${y}">${n}</button>`:'–'}</td>`}).join('')}<td>${s.years}</td><td>${s.parent}</td><td>${s.n}</td><td>${metric(s)}</td></tr>`).join('')}</tbody></table></div>
 <section class="panel"><h2>${T('同一小問涉及的考點','Topic pairs within one item')}</h2><div class="row">${[...combos.entries()].sort((a,b)=>b[1]-a[1]).map(([key,n])=>btn('combo',key.split('-').map(label).join(' × ')+` · ${n}`,key)).join('')}</div></section>
 <details class="panel"><summary>${T('計算口徑及配分依據','Counting rules and evidence')}</summary>
 <p>${T('逐項標記主要及相關考點。年數只計出現過的年份，大題依原卷及大題編號去重。分值合計只加總題面明列的配分，不拆分或推算未註明的小問。90 條選擇題待核對。教學難度不影響統計。','Years and parent questions are deduplicated. Marks include only printed allocations, with no inference for missing values. All 90 choice items await confirmation. Teaching levels do not change the figures.')}</p>
 <div class="row">${official.map(p=>`<a href="${esc(p.url)}" target="_blank" rel="noopener">${examTitle(p.id)} · ${p.numberMarked}/${p.items} ↗</a>`).join('')}</div>
 <small>${T('已核對配分項目／全卷項目。來源為原卷 PDF。','Items with printed marks / all items. Links open the original PDFs.')}</small></details>`
}
function rowFor(q){return {id:q.id,points:q.marks??null,space:q.kind==='choice'?1:5}}
function autoPick(){
 open(T('從篩選結果組卷','Add from filtered results'),`<p>${T('只加入未選過的題目。選擇分值時，只會加入原卷配分已核對的歷屆題。','Adds unused items only. A marks target uses verified past-paper allocations only.')}</p>
 ${pick('autoMode',T('按以下條件加入','Choose by'),[T('題數','Count'),T('原卷分值','Verified marks')],null,'')}
 ${number('target',T('新增數量或分值','Additional count or marks'),5,1,1000)}
 <p role="alert" id="error"></p>${btn('auto',T('加入試卷','Add to paper'),'','primary')}`)
}
function selectBatch(){
 const marked=$('#autoMode').selectedIndex===1,n=Number($('#target').value)
 if(!$('#target').checkValidity()||!n){$('#error').textContent=T('請輸入 1 至 1000 的整數。','Enter an integer from 1 to 1000.');return}
 let pool=all().filter(q=>matches(q)&&!db.draft.rows.some(r=>r.id===q.id)&&(!marked||q.paperId&&q.marks!=null))
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 let chosen
 if(marked){
  const dp=new Map([[0,[]]])
  for(const q of pool){
   for(const [v,ids] of [...dp].reverse())if(v+q.marks<=n&&!dp.has(v+q.marks))dp.set(v+q.marks,[...ids,q])
   if(dp.has(n))break
  }
  chosen=dp.get(n)
 }else if(pool.length>=n)chosen=pool.slice(0,n)
 if(!chosen){$('#error').textContent=T('找不到符合條件的組合，試卷沒有變更。請調整篩選或目標。','No exact combination. Nothing changed. Adjust the target or filters.');return}
 db.draft.rows.push(...chosen.map(rowFor));keep();close();go('build')
}
function draftTotal(rows){
 const graded=rows.filter(r=>r.points!=null)
 return `${graded.length?graded.reduce((s,r)=>s+r.points,0):'—'} ${T('分','marks')}${graded.length<rows.length?` · ${rows.length-graded.length} ${T('未設分','unweighted')}`:''}`
}
function printPart(q,r,n,teacher){
 return `<section class="paper-item"><div class="split"><h3>${n}. ${esc(code(q))}</h3><span>${r.points!=null?`${r.points} ${T('分','marks')}`:'—'}</span></div>
 ${q.base&&byId.has(q.base)?`<small>${T('改編自','Adapted from')} ${esc(code(byId.get(q.base)))}</small>`:''}
 ${prompt(q)}${options(q)}
 ${teacher?solution(q):`<div class="writing" style="--lines:${r.space}"></div>`}</section>`
}
function printPaper(p,teacher){
 const w=window.open('','_blank')
 if(!w){flash(T('請允許此網站開啟列印視窗。','Allow the print window and retry.'));return}
 const ll=T('列印／另存 PDF','Print / save PDF')
 const body=p.rows.map((r,i)=>printPart(lookup(r.id),r,i+1,teacher)).join('')
 const heading=`<small>${teacher?T('教師解答','Teacher key'):T('學生試卷','Student paper')} · ${p.paperId?T('歷屆練習','Past paper practice'):T('自編試卷','Custom paper')}</small>
 <h1>${esc(title(p))}</h1><p>${p.minutes} ${T('分鐘','min')} · ${esc(p.group)} · ${p.choose?T('五選三，每道大題 20 分','Choose three of five, 20 marks each'):draftTotal(p.rows)}</p>`
 w.document.open()
 w.document.write(`<!doctype html><html lang="${lang==='en'?'en':'zh-Hant'}"><head><meta charset="utf-8"><title>${esc(title(p))}</title>${offline?$('#packed-style').outerHTML:'<link rel="stylesheet" href="/jae-math/prep/vendor/katex.min.css"><link rel="stylesheet" href="/jae-math/prep/style.css">'}</head><body class="sheet"><main><button id="print" class="primary">${ll}</button>${heading}${body}</main></body></html>`)
 w.document.close()
 function fitPrint(){
  for(const el of w.document.querySelectorAll('.math .katex, .inline .katex')){
   // Measure at actual printable width in CSS pixels. The margin also
   // accommodates the padding of a stem box and a numbered step.
   const limit=el.closest('.inline')?260:584
   const temp=el.style.cssText
   el.style.cssText='display:inline-block;font-size:11pt;white-space:nowrap;width:max-content'
   const w0=el.getBoundingClientRect().width
   el.style.cssText=temp
   if(w0>limit)el.style.setProperty('--print-math',11*limit/w0+'pt')
  }
 }
 w.document.fonts.ready.then(()=>{if(!w.closed)fitPrint()})
 w.addEventListener('beforeprint',fitPrint)
 w.document.getElementById('print').onclick=()=>w.print()
 w.opener=null
}
function build(){
 const d=db.draft
 return `<div class="title split"><div><small>${T('自編試卷 · 自動保存草稿','Custom paper · Autosaved draft')}</small><h1>${T('安排試卷','Compose a paper')}</h1></div><div class="row">${btn('newDraft',T('另開新卷','New paper'))}${btn('tab',T('＋ 選題','＋ Choose questions'),'bank','primary')}</div></div>
 <section class="panel"><div class="grid">${field('title',T('試卷名稱','Title'),d.title,'maxlength="140"')}${field('group',T('班別','Class'),d.group,'maxlength="60"')}${field('folder',T('課題','Topic'),d.topic,'maxlength="100"')}${number('minutes',T('練習分鐘','Minutes'),d.minutes,1,480)}</div></section>
 <div class="columns"><div>${d.rows.map((r,i)=>{
 const q=lookup(r.id)
 return `<article class="item"><div class="split"><strong class="ref">${i+1} · ${esc(code(q))}</strong><span>${esc(officialValue(q))}</span></div>
 ${prompt(q,true)}
 ${q.sharedStem?.segments.length?`<details><summary>${T('包括前置條件及題幹','Included context')}</summary>${prompt(q)}</details>`:''}
 <div class="row settings">${field(`mark${i}`,T('本卷配分','Assigned marks'),r.points??'',`type="number" min="0" max="1000" data-prop="points" data-index="${i}"`)}
 ${field(`space${i}`,T('作答行數','Lines'),r.space,`type="number" min="0" max="30" data-prop="space" data-index="${i}"`)}
 ${i?btn('up',T('↑ 上移','↑ Up'),i):''}${i<d.rows.length-1?btn('down',T('↓ 下移','↓ Down'),i):''}${btn('show',T('預覽','Preview'),q.id)}${btn('remove',T('移除','Remove'),i,'quiet')}</div></article>`
 }).join('')||`<div class="panel"><p>${T('試卷還未有題目。可由題庫自行挑選，或按篩選結果及分值抽題。','Select items from the bank, or use a marks target on filtered results.')}</p>${btn('tab',T('前往選題','Browse questions'),'bank','primary')}</div>`}</div>
 <aside><div class="panel"><h2 id="paperScore">${draftTotal(d.rows)}</h2><p>${T('配分只用於這份自編試卷，留空即不計入總分。','Assigned marks apply to this paper only. Leave blank to exclude from totals.')}</p>
 ${d.rows.length?`${btn('start',T('開始限時練習','Start timed practice'),'draft','primary wide')}${btn('freeze',T('另存到教材庫','Save a copy'),'','wide')}
 ${btn('student',T('列印學生卷','Student print'),'','wide')}${btn('teacher',T('列印教師解答','Teacher print'),'','wide')}
 ${btn('exportDraft',T('匯出可編輯試卷','Export editable paper'),'','wide')}`:''}
 ${btn('new',T('＋ 教師自編題','＋ Write a question'),'','quiet wide')}</div></aside></div>`
}
function savePaper(){
 if(!db.draft.rows.length)return
 db.papers.unshift({...structuredClone(db.draft),id:uid(),updated:today()})
 keep()
}
function anonymized(q){
 const clone=structuredClone(q)
 // The public source is referenced by ID. A teacher variant cannot retain
 // official marks, provenance labels, or unreviewed worked-solution images.
 clone.id=uid();clone.base=q.mine?q.base:q.id;clone.mine=true;clone.title=T('變式','Variant')+' · '+code(q)
 clone.group=q.group||'';clone.kind=q.kind==='choice'?'choice':'written'
 return clone
}
function editForm(q,variant=false){
 const draft=q?(variant?anonymized(q):structuredClone(q)):{id:uid(),title:'',group:'',mine:true,topics:['S'],levelAdvice:'standard',kind:'written',examScopes:['JM01'],prompt:{},result:{},hints:[],steps:[],rubric:[],why:{},explanation:{},answer:'',choices:[],codes:['method']}
 editor=draft
 const pair=(name,z,e,values,n=2)=>`<div class="pair">${long(name+'ZH',z,values?.zh,n)}${long(name+'EN',e,values?.en,n)}</div>`
 const unpack=(items,fn=i=>i)=>Object.fromEntries(['zh','en'].map(k=>[k,items.map(x=>fn(x)?.[k]||'').join('\n')]))
 const alternatives=[0,1,2,3,4].map((i)=>{const c=draft.choices?.[i]
  return `<div class="optedit"><b>${'ABCDE'[i]}</b>${field('choiceZh'+i,'繁中',c?.label?.zh||'')}${field('choiceEn'+i,'EN',c?.label?.en||'')}${field('formula'+i,'LaTeX',c?.expression||'')}</div>`}).join('')
 const answer=typeof draft.answer==='string'?draft.answer:''
 open(q?T('編輯私人題目','Edit private question'):T('新增私人題目','New private question'),`
 <form id="author"><p>${T('儲存在此瀏覽器。每行一個步驟，未填翻譯會沿用原文。','Saved in this browser. One step per line. Missing translations use the original text.')}</p>
 <div class="grid">${field('qname',T('名稱','Name'),draft.title,'required maxlength="140"')}${field('qgroup',T('班別','Class'),draft.group,'maxlength="60"')}${pick('type',T('題型','Type'),['written','choice'],draft.kind,'')}
 ${pick('qexam',T('卷別','Paper'),[...exams,'JM01 + JM02'],draft.examScopes.join(' + '),'')}${pick('qlevel',T('難度','Level'),levels,draft.levelAdvice,'')}${pick('qcode',T('訂正重點','Review focus'),mistakes,draft.codes?.[0]||'method','')}</div>
 <details open><summary>${T('考點 · 可多選','Topics · select one or more')}</summary><div class="row checks">${Object.keys(topics).map(k=>`<label class="check"><input type="checkbox" name="topics" value="${k}" ${draft.topics.includes(k)?'checked':''}>${label(k)}</label>`).join('')}</div></details>
 ${draft.base&&byId.has(draft.base)?`<p class="warn">${T('改編自','Adapted from')} ${esc(code(byId.get(draft.base)))}. ${T('保留原題共用條件及附圖。改題後請核對圖、兩種語言及答案。','Source context and diagrams are kept. Recheck both languages, drawings and answer.')}</p>`:''}
 ${pair('prompt','題幹','Question',draft.prompt,3)}${long('expr',T('數式 · LaTeX','Expression · LaTeX'),draft.expression,1)}<div id="mathpreview">${math(draft.expression)}</div>
 <div id="alts" ${draft.kind==='choice'?'':'hidden'}>${alternatives}${pick('answer',T('正確選項','Answer key'),[...'ABCDE'],answer,'')}</div>
 ${pair('hint','提示','Hints',unpack(draft.hints))}
 ${pair('steps','詳解','Worked steps',unpack(draft.steps,i=>i.body),4)}
 ${long('workMath',T('各步驟數式 · 每行對應一步，可留空','LaTeX per step · use blank lines to skip steps'),draft.steps.map(s=>s.math||'').join('\n'),2)}
 ${pair('result','答案','Answer',draft.result)}
 ${pair('mistake','易錯位置','Common mistake',draft.explanation)}
 ${pair('rubric','評分參考','Marking guide',unpack((draft.rubric||[]).slice(draft.paperId?1:0)))}
 ${pair('reason','難度理由','Reason for level',draft.why)}
 <p id="error" role="alert"></p><div class="split">${btn('discardEdit',T('放棄草稿','Discard draft'))}<button type="submit" class="primary">${T('儲存到私人題庫','Save question')}</button></div></form>`)
}
function extractForm(){
 const v=id=>$('#'+id).value
 const pair=k=>({zh:v(k+'ZH').trim(),en:v(k+'EN').trim()})
 const lines=k=>{
  const z=v(k+'ZH').split('\n'),e=v(k+'EN').split('\n')
  return Array.from({length:Math.max(z.length,e.length)},(_,i)=>({zh:z[i]?.trim()||'',en:e[i]?.trim()||''}))
 }
 const q={id:editor.id,mine:true,title:v('qname').trim(),group:v('qgroup'),base:editor.base||null,examScopes:v('qexam').split(' + '),topics:[...document.querySelectorAll('#author input[name=topics]:checked')].map(x=>x.value),kind:v('type'),codes:[v('qcode')],levelAdvice:v('qlevel'),prompt:pair('prompt'),expression:v('expr').trim(),why:pair('reason'),explanation:pair('mistake'),result:pair('result'),
 hints:lines('hint').filter(tr),rubric:lines('rubric').filter(tr),updated:today()}
 const maths=v('workMath').split('\n'),bodies=lines('steps')
 q.steps=Array.from({length:Math.max(bodies.length,maths.length)},(_,i)=>({body:bodies[i]||{zh:'',en:''},math:maths[i]||''})).filter(s=>tr(s.body)||s.math)
 if(q.kind==='choice'){
  q.choices=[...'ABCDE'].map((id,i)=>({id,label:{zh:v('choiceZh'+i),en:v('choiceEn'+i)},expression:v('formula'+i)})).filter(c=>tr(c.label)||c.expression)
  q.answer=v('answer')
 }
 return q
}
function bindContext(q){
 const source=q.base&&byId.get(q.base)
 if(source){q.sharedStem=source.sharedStem;q.promptSvg=source.promptSvg}
 return q
}
function validateQ(q){
 if(!q.title||!tr(q.prompt)||!q.topics?.length||!tr(q.result)||!q.steps.length)return T('請填寫名稱、考點、題幹、詳解及答案。','Provide a name, a topic, a question, steps and an answer.')
 if(q.kind==='choice'&&(!q.choices||q.choices.length<2||!q.choices.some(c=>c.id===q.answer)))return T('請填寫至少兩個選項及有效答案。','Enter two or more options and a valid key.')
 for(const s of [q.expression,...q.steps.map(x=>x.math),...(q.choices||[]).map(c=>c.expression)]){
  if(s)try{window.katex.renderToString(s,{trust:false,throwOnError:true,strict:'ignore',maxExpand:350,maxSize:12})}
  catch{return T('請檢查數式','Check LaTeX')+' · '+s}
 }
 return ''
}
function commitQ(){
 const q=extractForm(),err=validateQ(q)
 if(err){$('#error').textContent=err;return}
 if(!tr(q.why))q.why={zh:'教師自行設定',en:'Level set by the author'}
 db.mine.unshift(bindContext(q));db.edit=null
 keep();close();filter={...resetFilter(),source:origin(q)};page=0;go('bank')
}

function officialPractice(id){
 const choose=id.startsWith('jm02')
 return {id,paperId:id,title:examTitle(id),minutes:choose?60:120,rows:bank.filter(q=>q.paperId===id).map(rowFor),choose}
}
function paperHome(){
 return `<div class="title split"><h1>${T('限時練習','Timed practice')}</h1>${btn('tab',T('自編試卷','Compose a paper'),'build')}</div>
 <p>${T('選卷後可以先查看設定，按「開始計時」才作答。續考需要同一瀏覽器及可用的本機儲存。教材庫備份不包含模考作答。','Choose a paper to review settings before starting the timer. Resuming needs the same browser with storage available. Library backups exclude exam answers.')}</p>
 <p>${T('歷屆練習沿用本站雙語教學題面。核對原文和插圖請查看原卷。練習時長可以調整。','Past-paper practice uses the site’s bilingual teaching versions. See the linked PDF for original wording and figures. Practice time is adjustable.')}</p>
 ${db.draft.rows.length?`<section class="panel split"><div><small>${T('自編試卷','Custom paper')}</small><h3>${esc(title(db.draft))}</h3>${db.draft.rows.length} ${T('題','items')} · ${db.draft.minutes} min</div>${btn('start',T('準備作答','Get ready'),'draft','primary')}</section>`:''}
 <div class="pair papers">${exams.map(ex=>`<div><h2>${ex} · ${ex==='JM01'?T('數學正卷','Standard'):T('數學附加卷','Supplementary')}</h2>
 ${official.filter(p=>p.id.startsWith(ex.toLowerCase())).reverse().map(p=>`<div class="panel split"><div><strong class="big">${p.id.slice(-4)}</strong> <small>${p.items} ${T('題／小問','items')}</small><div class="row"><a href="${esc(p.url)}" target="_blank" rel="noopener">${T('原卷','PDF')} ↗</a><a href="${lesson()}papers/${p.id}/">${T('詳解','Solutions')}</a></div></div>
 ${btn('past',ex==='JM01'?T('全卷練習','Full paper'):T('五選三','Choose 3 of 5'),p.id)}</div>`).join('')}</div>`).join('')}</div>`
}
function setup(p){
 if(log.current){go('test');return}
 sheet=p
 const choose=p.choose
 const parents=[...new Set(p.rows.map(r=>lookup(r.id).paperParentId))]
 open(title(p),`<small>${p.paperId?T('歷屆原卷練習','Past-paper practice'):T('自編試卷','Custom paper')}</small>
 <p>${T('計時開始後，提示、詳解和參考答案會收起。交卷或時間到後進入講評。關閉分頁不會暫停倒數。','Hints and solutions are hidden until submission or timeout. Closing the tab does not pause the clock.')}</p>
 ${choose?`<p>${T('五道大題中選三題，每題 20 分。每個選擇包括大題所有小問。','Select three complete questions out of five. Each is worth 20 marks and includes all of its subparts.')}</p>
 <div class="groups">${parents.map(k=>{
  const group=p.rows.map(r=>lookup(r.id)).filter(q=>q.paperParentId===k)
  return `<label class="check"><input type="checkbox" name="part" value="${k}"><strong>${esc(group[0].sharedStem.parentLabel)}</strong> ${[...new Set(group.map(q=>label(q.topics[0])))].join(' · ')} <small>${group.length} ${T('小問','parts')}</small></label>`
 }).join('')}</div>`:p.paperId?`<p>${T('15 題選擇題及 5 道筆答大題。選擇題只統計答對數，逐題原卷配分待核對。','15 multiple-choice questions and 5 written questions. Choice correctness is counted separately, as individual allocations are unconfirmed.')}</p>`:`<p>${p.rows.length} ${T('題','items')} · ${draftTotal(p.rows)}</p>`}
 ${number('duration',T('練習時間（分鐘）','Practice time in minutes'),p.minutes,1,480)}
 <p id="error" role="alert"></p><div class="row">${btn('begin',T('開始計時','Start timer'),'','primary')}${p.paperId?btn('usePaper',T('複製全卷到組卷區','Copy all to composer')):''}</div>`)
}
function startClock(){
 const minutes=Number($('#duration').value),selected=[...document.querySelectorAll('[name=part]:checked')].map(n=>n.value)
 if(!minutes||!$('#duration').checkValidity()){$('#error').textContent=T('請輸入 1 至 480 分鐘。','Enter 1 to 480 minutes.');return}
 if(sheet.choose&&selected.length!==3){$('#error').textContent=T('請選三道大題。','Select exactly three questions.');return}
 const rows=sheet.rows.filter(r=>!sheet.choose||selected.includes(lookup(r.id).paperParentId))
 if(!rows.length)return
 // Attempts use a content snapshot, so editing a later draft cannot change a sitting.
 log.current={id:uid(),source:sheet.paperId||'',title:title(sheet),minutes,start:Date.now(),end:Date.now()+minutes*60000,
   rows:rows.map(r=>({...r,snapshot:lookup(r.id).mine?portableQuestion(lookup(r.id)):null})),index:0,answers:{},checked:{},notes:{},why:{}}
 record();close();go('test')
}
function attemptQuestion(r){return r.snapshot?bindContext(r.snapshot):lookup(r.id)}
function remaining(){
 const secs=Math.max(0,Math.ceil((log.current.end-Date.now())/1000))
 return String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')
}
function examScreen(){
 const a=log.current,i=a.index,r=a.rows[i],q=attemptQuestion(r),answer=a.answers[q.id]||''
 return `<div class="clock split"><div><small>${a.source?T('歷屆練習','Past paper'):T('教師自編','Custom')} · ${i+1}/${a.rows.length}</small><h2>${esc(a.title)}</h2></div><div class="row"><time id="clock">${remaining()}</time>${btn('submit',T('交卷','Finish'),'','primary')}</div></div>
 <div class="numbers">${a.rows.map((item,j)=>btn('jump',j+1,j,j===i?'primary':a.answers[item.id]?.trim()?'chosen':'')).join('')}</div>
 <div class="panel task"><div class="split"><strong>${esc(code(q))}</strong><small>${r.points!=null?r.points+T(' 分',' marks'):T('未設分值','Unweighted')}</small></div>
 ${prompt(q)}${options(q,true,answer)}
 ${q.kind!=='choice'?long('response',q.kind==='number'?T('答案 · 小數或分數','Answer · decimal or fraction'):T('作答及推理，可配合紙筆','Answer and reasoning · paper working is welcome'),answer,q.kind==='number'?1:6):''}
 <div class="split action">${i?btn('jump','← '+T('上一題','Previous'),i-1):'<span></span>'}
 ${i<a.rows.length-1?btn('jump',T('下一題','Next')+' →',i+1,'primary'):btn('submit',T('完成交卷','Finish test'),'','primary')}</div></div>`
}
function submitTest(){
 const a=log.current;if(!a)return
 const missing=a.rows.filter(r=>!a.answers[r.id]?.trim()).length
 open(T('確認交卷','Finish this attempt'),`<p>${missing} ${T('題尚未輸入作答。交卷後不能修改原作答。','items have no response. Answers are locked after submission.')}</p>${btn('finish',T('確認交卷','Submit answers'),'','primary')}`)
}
function finish(timeout=false){
 const a=log.current;if(!a)return
 for(const r of a.rows){
  const q=attemptQuestion(r),v=a.answers[q.id]?.trim()||''
  if(q.kind==='choice')a.checked[q.id]=v===q.answer
  if(q.kind==='number'){
   const frac=v.match(/^([+-]?\d+)\s*\/\s*(\d+)$/),n=frac?Number(frac[1])/Number(frac[2]):Number(v)
   a.checked[q.id]=!!v&&Number.isFinite(n)&&Math.abs(n-q.answer)<1e-6
  }
 }
 a.submitted=today();a.timeout=timeout;a.grades={}
 log.past.unshift(a);focusId=a.id;log.current=null;record();close();go('review')
}
setInterval(()=>{
 if(!log.current)return
 if(Date.now()>=log.current.end)finish(true)
 else if($('#clock'))$('#clock').textContent=remaining()
},500)
function selectedAttempt(){return log.past.find(a=>a.id===focusId)||log.past[0]}
function tally(a){
 let right=0,tested=0,earned=0,total=0,pending=0,graded=0
 for(const r of a.rows){
  let v=a.checked[r.id],n=a.grades[r.id]
  if(v!==undefined){right+=Number(v);tested++;n=v?r.points:0}
  if(r.points==null)continue
  if(n==null)pending++
  else{earned+=n;total+=r.points;graded++}
 }
 return `<span>${T('客觀題','Objective')} <b>${right} / ${tested}</b></span><span>${T('已評配分項目','Marked items')} <b>${graded?`${earned} / ${total}`:'—'}</b></span><span>${T('待評分','Pending')} <b>${pending}</b></span>`
}
function review(){
 const a=selectedAttempt()
 if(!a)return `<section class="panel"><h1>${T('訂正與重試','Review and retry')}</h1><p>${T('交卷後可查看個人作答，按推理步驟評閱筆答題，再選擇相關試題。','After submission, mark written reasoning and choose a related question for another attempt.')}</p>${btn('tab',T('開始練習','Choose a test'),'test','primary')}</section>`
 return `<div class="split title"><h1>${T('訂正與重試','Review and retry')}</h1>
 <label>${T('此裝置的個人紀錄','Individual attempts on this device')}<select id="attempt">${log.past.map(x=>`<option value="${x.id}" ${x===a?'selected':''}>${esc(x.title)} · ${stamp(x.submitted)}</option>`).join('')}</select></label></div>
 <section class="panel"><div class="split"><h2>${esc(a.title)}</h2>${btn('deleteAttempt',T('移除此紀錄','Delete this attempt'),a.id,'quiet')}</div>
 <small>${a.timeout?T('時間到自動交卷','Submitted on timeout'):T('已交卷','Submitted')} · ${stamp(a.submitted)}</small>
 <div id="tally" class="row">${tally(a)}</div><small>${T('只合計已評、已設配分的題目。未設分值的客觀題另計答對數，未評項目不作零分。','Only marked items with assigned marks enter the score. Unweighted objective answers count separately. Pending work is not scored zero.')}</small></section>
 ${a.rows.map((r,i)=>{
 const q=attemptQuestion(r),correct=a.checked[r.id]
 return `<details class="panel review" ${i===0?'open':''}><summary>${i+1} · ${esc(code(q))} ${pill(correct===undefined?T('教師評閱','Teacher review'):correct?T('正確','Correct'):T('待訂正','Revisit'),correct===false?'level':'')}</summary>
 ${prompt(q)}${options(q)}
 <div class="response"><b>${T('原作答','Your answer')}</b> ${esc(a.answers[q.id]||'—')}</div>
 ${solution(q)}
 <div class="row">${link(q)}</div>
 <div class="pair">${correct===undefined&&r.points!=null?field('grade'+i,T(`教師評分（滿分 ${r.points}）`,`Teacher mark out of ${r.points}`),a.grades[q.id]??'',`type="number" step="any" min="0" max="${r.points}"`):''}
 ${pick('why'+i,T('核對推理後選擇錯因','Identify the error after reviewing reasoning'),mistakes,a.why[q.id],T('未指定','Not assigned'))}</div>
 ${long('note'+i,T('訂正與教師評語','Correction and feedback'),a.notes[q.id]||'',2)}
 ${btn('retry',T('配對補練與跨年重試','Find a related retry'),q.id,'primary')}</details>`
 }).join('')}`
}
function retry(q){
 const attempt=tab==='review'?selectedAttempt():null
 const cause=attempt?.why[q.id]||'',match=x=>x.id!==q.id&&x.topics.some(k=>q.topics.includes(k))
 const rank=x=>q.topics.filter(k=>x.topics.includes(k)).length*2+Number(q.topics[0]===x.topics[0])*4+Number(x.codes.includes(cause))*4+Number(exam(q)===exam(x))*2
 const past=bank.filter(x=>match(x)&&x.paperId&&yr(x)!==yr(q)).sort((a,b)=>rank(b)-rank(a))
 // These two published questions both require an explicit open/closed endpoint decision.
 const pair=['jm01-2026-i-1-choice-1','jm01-2023-i-1-choice-1']
 if(pair.includes(q.id))past.sort((a,b)=>Number(pair.includes(b.id))-Number(pair.includes(a.id)))
 const remedial=all().filter(x=>match(x)&&!past.includes(x)).sort((a,b)=>rank(b)-rank(a))
 const renderList=(rows)=>rows.slice(0,5).map(x=>`<div class="retry"><strong>${esc(code(x))}</strong> ${bi(x.prompt)}
 <div class="split">${tagset(x)}<div class="row">${btn('single',T('限時重試','Timed retry'),x.id)}${addButton(x)}</div></div></div>`).join('')||`<p>${T('未找到同考點題目。','No related item found.')}</p>`
 open(T('按錯因重試','Choose a follow-up'),`<p>${esc(code(q))} · ${cause?label(cause):T('先了解解題過程，再判斷錯因。','Check the reasoning before assigning an error.')}</p>
 ${pair.includes(q.id)?`<p class="advice">${T('請解釋為何 2026 年題目保留 0，再比較 2023 年題目為何保留 4、排除 6。','Ask why 0 belongs in 2026, then why 4 is included and 6 excluded in 2023.')}</p>`:''}
 <small>${T('按共同考點及訂正重點排序，請教師確認是否合適。','Ranked by shared topics and review focus. Check suitability before assigning.')}</small>
 <h3>${T('跨年歷屆題','Other years')}</h3>${renderList(past)}
 <h3>${T('其他補練','More practice')}</h3>${renderList(remedial)}`)
}

// A material is a portable set of teacher edits, never a copy of practice history.
// Public questions and their diagrams are resolved by stable ID on import.
function portableQuestion(q){
 const out=structuredClone(q)
 delete out.sharedStem;delete out.promptSvg
 return out
}
function bundle(paper=null,question=null){
 const ids=new Set(paper?.rows.map(r=>r.id)||[])
 if(question)ids.add(question.id)
 const scoped=!!(paper||question)
 return {format:'jae-teacher-materials',version:1,exported:today(),
  mine:db.mine.filter(q=>!scoped||ids.has(q.id)).map(portableQuestion),
  papers:paper?[paper]:question?[]:db.papers,
  levels:Object.fromEntries(Object.entries(db.levels).filter(([id])=>!scoped||ids.has(id))),
  ...(!scoped?{draft:db.draft,edit:db.edit?portableQuestion(db.edit):null}:{})}
}
function download(data,name){
 const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=href;a.download=`jae-${name}-${today().slice(0,10)}.json`;a.click()
 setTimeout(()=>URL.revokeObjectURL(href),2000)
}
function library(){
 return `<div class="split title"><div><small>${T('此瀏覽器 · 教師私人空間','This browser · Private teacher materials')}</small><h1>${T('本機教材庫','Local library')}</h1></div><div class="row">${btn('import',T('匯入','Import'))}${btn('backup',T('匯出完整教材庫','Export library'),'','primary')}</div></div>
 <section class="panel"><div class="split"><h2>${T('目前草稿','Working draft')}</h2>${btn('tab',T('繼續組卷','Resume paper'),'build')}</div><p>${esc(title(db.draft))} · ${db.draft.rows.length} ${T('題','items')}</p>
 ${db.edit?`<p>${esc(db.edit.title)} ${btn('resumeQ',T('繼續編輯題目','Resume question'))}</p>`:''}
 <small>${T('完整備份包括草稿、私題、試卷及難度調整，不包含作答、評語及重試紀錄。備份有教師解答，請勿當作學生卷派發。','Backups include drafts, private questions, papers and level overrides. They exclude responses, feedback and attempts. Teacher files contain answers. Share student prints separately.')}</small></section>
 ${field('libTerm',T('按名稱、課題及班別搜尋','Search by name, topic or class'),'','type="search"')}
 <div id="shelves"></div>`
}
function shelves(){
 const needle=$('#libTerm').value
 const papers=db.papers.filter(p=>includes([title(p),p.group,p.topic].join(' '),needle))
 const mine=db.mine.filter(q=>includes([q.title,q.group,tr(q.prompt),...q.topics.map(label)].join(' '),needle))
 $('#shelves').innerHTML=`<h2>${T('試卷版本','Saved papers')} · ${papers.length}</h2>
 ${papers.map(p=>`<article class="panel split"><div><strong>${esc(title(p))}</strong><p>${esc([p.group,p.topic].filter(Boolean).join(' · '))} · ${p.rows.length} ${T('題','items')}</p><small>${stamp(p.updated)}</small></div>
 <div class="row">${btn('load',T('載入副本','Open copy'),p.id,'primary')}${btn('savedStart',T('練習','Practise'),p.id)}${btn('exportP',T('匯出','Export'),p.id)}${btn('trashP',T('移除','Remove'),p.id,'quiet')}</div></article>`).join('')}
 <div class="split"><h2>${T('私人題庫','Private questions')} · ${mine.length}</h2>${btn('new',T('＋ 新增','＋ New'),'','primary')}</div>
 ${mine.map(q=>`<article class="panel"><strong>${esc(q.title)}</strong> · ${esc(q.group)} ${tagset(q)}${prompt(q,true)}<small>${stamp(q.updated)}</small><div class="row">
 ${btn('show',T('預覽','Preview'),q.id)}${btn('variant',T('編輯新版本','Edit as new version'),q.id)}${btn('exportQ',T('匯出','Export'),q.id)}
 ${btn('trashQ',T('移除','Remove'),q.id,'quiet')}${addButton(q)}</div></article>`).join('')}
 <h2>${T('自訂難度','My level overrides')} · ${Object.keys(db.levels).length}</h2>
 ${Object.entries(db.levels).filter(([id])=>lookup(id)&&includes(code(lookup(id)),needle)).map(([id,v])=>`<div class="panel split">${esc(code(lookup(id)))} · ${label(lookup(id).levelAdvice)} → ${label(v)} ${btn('show',T('核對','Inspect'),id)}</div>`).join('')}`
}
function validBundle(data){
 const assert=v=>{if(!v)throw new Error(T('檔案結構或題號無效，未匯入。','Invalid structure or question ID. No changes made.'))}
 const isS=v=>typeof v==='string'&&v.length<=20000
 const pair=v=>v&&isS(v.zh)&&isS(v.en)
 const safe=id=>typeof id==='string'&&/^local-[0-9a-f-]{36}$/.test(id)
 const allowed=(a,keys)=>Array.isArray(a)&&a.every(k=>keys.includes(k))
 const check=(o,keys)=>assert(o&&typeof o==='object'&&Object.keys(o).every(x=>keys.includes(x)))
 const validTime=t=>isS(t)&&Number.isFinite(Date.parse(t))
 const validIds=new Set(byId.keys())
 assert(data?.format==='jae-teacher-materials'&&data.version===1&&Array.isArray(data.mine)&&Array.isArray(data.papers)&&data.levels&&typeof data.levels==='object')
 for(const q of [...data.mine,...data.edit?[data.edit]:[]]){
  check(q,['id','mine','title','group','base','examScopes','topics','kind','codes','levelAdvice','prompt','expression','why','explanation','result','hints','rubric','updated','steps','choices','answer'])
  assert(q.mine===true&&safe(q.id)&&!validIds.has(q.id)&&isS(q.title)&&isS(q.group)&&isS(q.expression)&&validTime(q.updated)&&(!q.base||byId.has(q.base)))
  assert(allowed(q.topics,Object.keys(topics))&&allowed(q.codes,mistakes)&&allowed(q.examScopes,exams)&&levels.includes(q.levelAdvice)&&['written','choice'].includes(q.kind))
  assert([q.prompt,q.why,q.explanation,q.result].every(pair)&&Array.isArray(q.rubric)&&q.rubric.every(pair)&&Array.isArray(q.hints)&&q.hints.every(pair)&&Array.isArray(q.steps)&&q.steps.every(s=>pair(s.body)&&isS(s.math)))
  if(q.kind==='choice')assert(Array.isArray(q.choices)&&q.choices.length<=5&&q.choices.every(c=>/^[A-E]$/.test(c.id)&&pair(c.label)&&isS(c.expression))&&isS(q.answer))
  if(q!==data.edit){assert(!validateQ(q));validIds.add(q.id)}
 }
 const seen=new Set()
 for(const p of [...data.papers,...data.draft?[data.draft]:[]]){
  check(p,['id','title','minutes','topic','group','rows','updated'])
  assert(safe(p.id)&&!seen.has(p.id)&&isS(p.title)&&isS(p.topic)&&isS(p.group)&&Number.isInteger(p.minutes)&&p.minutes>0&&p.minutes<=480&&Array.isArray(p.rows))
  if(p.updated)assert(validTime(p.updated))
  seen.add(p.id)
  const used=new Set()
  for(const r of p.rows){
   check(r,['id','points','space']);assert(validIds.has(r.id)&&!used.has(r.id)&&Number.isInteger(r.space)&&r.space>=0&&r.space<=30&&(r.points===null||Number.isInteger(r.points)&&r.points>=0&&r.points<=1000));used.add(r.id)
  }
 }
 for(const [id,v] of Object.entries(data.levels))assert(validIds.has(id)&&levels.includes(v))
 return data
}
let importing
async function importFile(file){
 if(!file)return
 try{
  if(file.size>16*1024**2)throw new Error(T('檔案超過 16 MB。','File exceeds 16 MB.'))
  importing=validBundle(JSON.parse((await file.text()).replace(/^\uFEFF/,'')))
  const x=importing
  const diff=(incoming,existing)=>incoming.map(p=>{
   const old=existing.find(i=>i.id===p.id||i.title===p.title&&i.group===p.group)
   if(!old)return `<li>＋ ${esc(p.title)} · ${esc(p.group)}</li>`
   const content=o=>o.rows?[title(o),o.group,o.topic,`${o.minutes} min`,...o.rows.map(r=>`${r.id} · ${r.points??'—'} / ${r.space}`)].join('\n'):JSON.stringify(portableQuestion(o),null,2)
   return `<li><details><summary>${esc(p.title)} · ${T('比較版本','Compare versions')}</summary><div class="pair"><div>${T('本機','Local')}<pre>${esc(content(old))}</pre></div><div>${T('匯入','Incoming')}<pre>${esc(content(p))}</pre></div></div></details></li>`
  }).join('')
  open(T('匯入預覽','Import preview'),`<p>${x.mine.length} ${T('私題','private questions')} · ${x.papers.length} ${T('試卷','papers')} · ${Object.keys(x.levels).length} ${T('難度調整','level changes')}</p>
  <ul>${x.edit?diff([x.edit],db.edit?[db.edit]:[]):''}${diff(x.mine,db.mine)}${diff(x.papers,db.papers)}${x.draft?diff([x.draft],[db.draft]):''}</ul>
  <p>${T('合併會保留本機版本及現有分級，將試卷草稿存成副本。完整還原會取代本機教師教材庫，作答紀錄維持不變。','Merge keeps your versions and existing overrides and saves the incoming draft as a copy. Full restore replaces teacher materials only. Attempts stay separate.')}</p>
  ${x.edit&&db.edit?'<p class="warn">'+T('兩邊均有未完成的題目。請先儲存本機題目，再合併以保留兩份草稿。','Both libraries have a question draft. Save your local question before merging to keep both drafts.')+'</p>':btn('merge',T('合併並保留兩版','Merge as copies'),'','primary')}
  ${x.draft?btn('replace',T('完整還原…','Restore library…')):''}`)
 }catch(e){importing=null;flash(T('無法匯入，原資料保留。','Import rejected. Existing data retained.'))}
}
function install(replace){
 const x=importing
 if(!x||!replace&&x.edit&&db.edit)return
 const imported=structuredClone(x)
 const remap=new Map()
 if(!replace){
  const suffix=T('（匯入）',' (imported)')
  for(const q of imported.mine){
   if(db.mine.some(v=>v.title===q.title&&v.group===q.group))q.title+=suffix
   remap.set(q.id,uid());q.id=remap.get(q.id)
  }
  const copies=[...imported.papers,...imported.draft?.rows.length?[imported.draft]:[]]
  for(const p of copies){
   p.id=uid();p.title=title(p)+suffix
   for(const r of p.rows)r.id=remap.get(r.id)||r.id
  }
  for(const [k,v] of Object.entries(imported.levels))db.levels[remap.get(k)||k]??=v
  db.mine.unshift(...imported.mine.map(bindContext));db.papers.unshift(...copies)
  if(!db.edit&&imported.edit)db.edit={...imported.edit,id:uid()}
 }else{
  if(!imported.draft)return
  db.papers=imported.papers;db.mine=imported.mine.map(bindContext);db.levels=imported.levels
  db.draft=imported.draft;db.edit=imported.edit||null
 }
 keep();importing=null;close();go('library');flash(T('已匯入。','Import complete.'))
}
function refresh(){
 top()
 $('#main').innerHTML=({bank:browse,insights,build,test:log.current?examScreen:paperHome,library,review})[tab]()
 if(tab==='bank')results()
 if(tab==='library')shelves()
}
function go(name){
 if(log.current&&name!=='test')name='test'
 tab=name;refresh()
 window.scrollTo(0,0);$('#main').focus({preventScroll:true})
}
function assemble(p){
 if(db.draft.rows.length)savePaper()
 db.draft={id:uid(),topic:p.topic||'',group:p.group||'',title:title(p)+' · '+T('副本','Copy'),minutes:p.minutes,rows:structuredClone(p.rows)}
 keep();close();go('build')
}
function updateAdd(q,node){
 const rows=db.draft.rows,i=rows.findIndex(r=>r.id===q.id)
 if(i<0)rows.push(rowFor(q));else rows.splice(i,1)
 keep()
 document.querySelectorAll(`[data-do="add"][data-id="${q.id}"]`).forEach(n=>{n.outerHTML=addButton(q)})
 if($('#selection'))$('#selection').innerHTML=selection()
 if($('#count'))$('#count').textContent=String(rows.length)
 if(tab==='build'&&i>=0)refresh()
}
function removeItem(action,id){
 const list=action==='trashP'?db.papers:action==='trashQ'?db.mine:log.past
 if(action==='trashQ'&&[...db.papers,db.draft].some(p=>p.rows.some(r=>r.id===id))){
  flash(T('這題仍在草稿或試卷使用。請先移除引用。','This item is used in a draft or saved paper. Remove it from those first.'));return
 }
 open(T('移除此項目？','Remove this item?'),`<p>${esc(list.find(i=>i.id===id)?.title)}</p>${btn('confirmDelete',T('確認移除','Remove'),action+':'+id)}`)
}
let lastEdit=null
function author(q,variant){
 if(db.edit&&db.edit!==q){lastEdit={q,variant};open(T('已有題目草稿','A question draft is open'),`<p>${esc(db.edit.title)}</p>${btn('resumeQ',T('繼續草稿','Continue draft'))}${btn('discardNew',T('放棄草稿再開始','Discard and start'))}`);return}
 editForm(q,variant)
}
document.addEventListener('click',e=>{
 const node=e.target.closest('button[data-do]')
 if(!node||node.disabled)return
 const {do:a,id=''}=node.dataset,i=Number(id),q=lookup(id),d=db.draft,p=db.papers.find(x=>x.id===id)
 if(a==='tab')go(id)
 if(a==='close')close()
 if(a==='clear'){filter=resetFilter();page=0;refresh()}
 if(a==='page'){page=i;results();$('#results').scrollIntoView()}
 if(a==='show')detail(q)
 if(a==='add')updateAdd(q,node)
 if(a==='new')author(null,false)
 if(a==='variant')author(q,true)
 if(a==='resumeQ')author(db.edit,false)
 if(a==='discardEdit'||a==='discardNew'){
  db.edit=null;keep();close()
  if(a==='discardNew')author(lastEdit.q,lastEdit.variant)
  else if(tab==='library')refresh()
 }
 if(a==='draw')autoPick()
 if(a==='auto')selectBatch()
 if(a==='drill'||a==='combo'){
  const [topic,y]=id.split(a==='drill'?':':'-')
  filter={...resetFilter(),source:'official',exam:trend==='all'?'':trend,topic,pair:a==='combo'?y:'',year:a==='drill'&&y?y:statYear}
  page=0;go('bank')
 }
 if(a==='up'||a==='down'||a==='remove'){
  const [row]=d.rows.splice(i,1)
  if(a!=='remove')d.rows.splice(i+(a==='up'?-1:1),0,row)
  keep();refresh()
 }
 if(a==='newDraft'){if(d.rows.length)savePaper();db.draft=blank();keep();refresh()}
 if(a==='freeze'){savePaper();go('library')}
 if(a==='student'||a==='teacher')printPaper(d,a==='teacher')
 if(a==='load')assemble(p)
 if(a==='past')setup(officialPractice(id))
 if(a==='start')setup(d)
 if(a==='savedStart')setup(p)
 if(a==='begin')startClock()
 if(a==='usePaper')assemble(sheet)
 if(a==='jump'){log.current.index=i;record();go('test')}
 if(a==='submit')submitTest()
 if(a==='finish')finish()
 if(a==='retry')retry(q||attemptQuestion(selectedAttempt().rows.find(r=>r.id===id)))
 if(a==='single')setup({title:code(q),minutes:5,rows:[rowFor(q)]})
 if(a==='backup')download(bundle(),'library')
 if(a==='exportDraft')download(bundle(d),'draft')
 if(a==='exportP')download(bundle(p),'paper')
 if(a==='exportQ')download(bundle(null,q),'question')
 if(a==='import')$('#restore').click()
 if(a==='merge')install(false)
 if(a==='replace')open(T('取代本機教材庫？','Replace this library?'),`<p>${T('建議先下載目前版本。','Download your current library first.')}</p>${btn('backup',T('備份本機版本','Back up local copy'))}${btn('confirmReplace',T('取代教材庫','Replace library'))}`)
 if(a==='confirmReplace')install(true)
 if(['trashP','trashQ','deleteAttempt'].includes(a))removeItem(a,id)
 if(a==='confirmDelete'){
  const [act,key]=id.split(':')
  if(act==='trashP')db.papers=db.papers.filter(v=>v.id!==key)
  if(act==='trashQ'){db.mine=db.mine.filter(v=>v.id!==key);delete db.levels[key]}
  if(act==='deleteAttempt'){log.past=log.past.filter(v=>v.id!==key);record()}else keep()
  close();refresh()
 }
})
document.addEventListener('input',e=>{
 const n=e.target,{id,value:v}=n
 if(n.closest('#author')){
   if(id==='type')$('#alts').hidden=v!=='choice'
   if(id==='expr')$('#mathpreview').innerHTML=math(v)
   db.edit=extractForm();keep();return
 }
 if(id==='term'){filter.term=v;page=0;results()}
 if(id==='libTerm')shelves()
 if(tab==='build'&&n.closest('#main')){
  const d=db.draft
  if(['title','group','folder'].includes(id))d[id==='folder'?'topic':id]=v
  else if(id==='minutes'&&n.validity.valid&&v)d.minutes=Number(v)
  else if(n.dataset.prop&&n.validity.valid){
   d.rows[Number(n.dataset.index)][n.dataset.prop]=v===''&&n.dataset.prop==='points'?null:Number(v)
   $('#paperScore').textContent=draftTotal(d.rows)
  }
  keep()
 }
 if(log.current&&(id==='response'||n.name==='response')){
  const a=log.current
  if(Date.now()>=a.end){finish(true);return}
  a.answers[a.rows[a.index].id]=v;record()
 }
 if(tab==='review'&&/^(grade|why|note)\d+$/.test(id)){
  const a=selectedAttempt(),qid=a.rows[Number(id.match(/\d+$/)[0])].id
  if(id.startsWith('grade')){
   if(v!==''&&n.validity.valid)a.grades[qid]=Number(v)
   else delete a.grades[qid]
   $('#tally').innerHTML=tally(a)
  }else if(id.startsWith('why'))a.why[qid]=v
  else a.notes[qid]=v
  record()
 }
})
document.addEventListener('change',e=>{
 const n=e.target,{id,value:v}=n
 if(id==='lang'){
  lang=v;document.documentElement.lang=v==='en'?'en':'zh-Hant'
  const url=new URL(location.href)
  if(offline){url.hash='lang='+lang}
  else url.searchParams.set('lang',lang)
  history.replaceState(null,'',url);refresh()
 }
 if(id==='restore'){importFile(n.files[0]);n.value=''}
 if(id==='override'){
  if(v)db.levels[n.dataset.id]=v;else delete db.levels[n.dataset.id]
  keep();refresh();detail(lookup(n.dataset.id))
 }
 if(n.closest('.filters')&&id!=='term'){filter[id]=n.type==='checkbox'?n.checked:v;page=0;results()}
 if(id==='trend'||id==='statYear'){if(id==='trend')trend=v;else statYear=v;refresh()}
 if(id==='attempt'){focusId=v;refresh()}
 if(n.closest('.settings')&&(!n.validity.valid||v===''&&n.dataset.prop==='space')||id==='minutes'&&(!n.validity.valid||!v)){n.reportValidity();refresh();flash(T('超出範圍，已恢復原值。','Out of range. Previous value restored.'))}
})
document.addEventListener('submit',e=>{if(e.target.id==='author'){e.preventDefault();commitQ()}})
async function start(){
 let data
 if(offline)data=JSON.parse(offline.textContent)
 else{
  const res=await fetch('/jae-math/prep/catalog.json')
  if(!res.ok)throw new Error('catalog')
  data=await res.json()
 }
 topics=data.topics;bank=data.questions;official=data.papers;byId=new Map(bank.map(q=>[q.id,q]))
 assets=new Set(bank.flatMap(q=>[q.promptSvg,q.solutionSvg,...(q.sharedStem?.segments||[]).map(s=>s.promptSvg)]).filter(Boolean))
 db.mine.forEach(bindContext)
 if(['zh','en','both'].includes(params.get('lang')))lang=params.get('lang')
 document.documentElement.lang=lang==='en'?'en':'zh-Hant'
 if(log.current){if(Date.now()>=log.current.end)finish(true);else go('test');return}
 const paper=params.get('paper'),id=params.get('q')
 if(official.some(p=>p.id===paper)){go('test');setup(officialPractice(paper));return}
 if(['bank','insights','build','library','test','review'].includes(params.get('view')))tab=params.get('view')
 refresh()
 if(byId.has(id))detail(lookup(id))
}
start().catch(e=>{console.error(e);$('#main').innerHTML=`<p>${T('未能載入，請重新整理或使用歷屆試卷。','Could not load. Refresh or use past papers.')}</p><a href="${lesson()}papers/">${T('歷屆試卷','Past papers')}</a>`})

