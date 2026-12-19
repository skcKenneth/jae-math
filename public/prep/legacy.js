// Adapter for the pre-existing JAE bank. Preserve the source review flag so
// users can still distinguish teaching advice from official information.
const levels=['foundation','standard','transfer']
export function myLevels(){
 try{return JSON.parse(localStorage.getItem('kenneth:jae-math:exam-workshop:v1')||'{}')?.levels||{}}
 catch{return {}}
}
export function effective(q,mine){return levels.includes(mine[q.id])?mine[q.id]:q.advice||q.level}
export function explain(row,q,zh,mine){
 const a=document.createElement('a')
 a.href='/jae-math/'+(zh?'zh/':'')+'prep/?q='+encodeURIComponent(q.id)
 a.textContent=zh?'難度理由與組卷 ↗':'Level and paper tools ↗'
 a.style.cssText='align-self:center;margin:.25rem;font-size:.85rem;line-height:1.5;color:#096955;'
 row.append(a)
}
export function levelLabel(q,names,zh,mine){
 const local=levels.includes(mine[q.id])
 return names[effective(q,mine)]+' · '+(local?(zh?'本機調整':'my setting'):(zh?'教學建議':'suggested'))
}
const bar=document.querySelector('nav[data-teaching-toolbar]')
if(bar&&!bar.querySelector('[data-exam-entry]')){
 const a=document.createElement('a')
 const zh=bar.dataset.locale==='zh-Hant'
 const id=bar.dataset.questionIds||''
 const direct=/^[a-z0-9-]+$/.test(id)&&location.pathname.includes('/questions/')
 a.href='/jae-math/'+(zh?'zh/':'')+'prep/'+(direct?'?q='+encodeURIComponent(id):'')
 a.textContent=zh?'聯考備試工作室 ↗':'JAE exam workshop ↗'
 a.dataset.examEntry=''
 bar.prepend(a)
}
