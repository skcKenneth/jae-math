/* Local-only backups and one-time migration for a single project on a shared origin. */
window.startRecordManager = function(ctx) {
  'use strict';
  const {site,t,key,P,L,S,learningFields,object,own,assert,parse,mismatch,siteCheck,newReport,record,filtered,classroom,
         splitQuestions,questionDocs,el,summary,activities,practice}=ctx;
  const get=id=>document.getElementById(id), announce=text=>{get('status').textContent=text;};
  const local = id => key+id;
  const marker=local('migrated'), tab=local('g10-inquiry-tab-drafts-v1'), prefix=local('math-learning-sync-v1:');
  const junior='junior-math', senior='senior-math', jae='jae-math';
  const inquiry='math-studio-inquiry-v2', g7='math-studio-inquiry-g7-v1', g8='math-studio-inquiry-g8-v1', exercises='math-studio-practice-v2';
  const labs=['probability','quadratic','regression'].map(x=>'math-inquiry-lab:v1:'+x);
  const all=[P,L,S,inquiry,exercises,g7,g8,...labs];
  const allowed = new Set(site===jae?[P,L,S]:site===senior?[P,L,S,inquiry,exercises,...labs]:[S,inquiry,exercises,g7,g8,...labs]);
  const nativeKey = k=>allowed.has(k.slice(key.length)) || k===marker;
  const isOwn = k=>k.startsWith(key) && (nativeKey(k)||k.startsWith(prefix));
  const statusChanged=t('Records changed in another tab. Preview again.','另一分頁已更改紀錄，請重新預覽。');
  const missing=t('No matching records found.','沒有找到本站紀錄。');
  const duplicate=t('Already imported. No changes.','已匯入過，未有更改。');
  const format='kenneth-site-records';
  const legacyFormat='kenneth-mathematics-backup';
  const current=()=>Object.fromEntries(Object.keys(localStorage).filter(isOwn).sort().map(k=>[k,localStorage.getItem(k)]));
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const portable=data=>({format,version:1,site,createdAt:new Date().toISOString(),localStorage:data});
  const download=(content,label)=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}));
    const a=el('a');a.href=url;a.download=site+'-'+label+'-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  function legacy() {
    const keys=all.filter(k=>localStorage.getItem(k)!==null);
    const recovery=Object.keys(localStorage).filter(k=>k.startsWith('math-learning-sync-v1:recovery:'));
    return {format:legacyFormat,version:1,localStorage:Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),
            nativeRecoveryBytes:Object.fromEntries(recovery.map(k=>[k,localStorage.getItem(k)]))};
  }
  const digest=async k=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(k))).slice(0,8),b=>b.toString(16).padStart(2,'0')).join('');
  async function scopeDocument(id,data,r) {
    assert(object(data));
    if(id===P||id===L) return splitQuestions(data,id,r);
    if(id===S){
      assert(data.version===1 && object(data.activities));
      const byId=x=>own(activities,x)?activities[x]:'';
      const notes=filtered(data.activities,(k,v)=>record(r,k,byId(k))&&object(v)&&v.consent===true);
      return {version:1,activities:notes,classroom:classroom(data.classroom,r,byId,'activity')};
    }
    if(id===exercises) {
      const output={};
      let matches=0, other=0;
      for(const [k,v] of Object.entries(data)) {
        assert(typeof v==='number' && Number.isFinite(v) && v>0);
        const hash=await digest(k);
        const owner=own(practice,hash)?practice[hash]:'';
        if(owner===site){output[k]=v;matches++;}
        else if(owner) other++;
        else r.unknown.add('practice · '+hash);
      }
      if(matches)r.here.add(id+' × '+matches);
      if(other)r.elsewhere.add(id+' × '+other);
      return output;
    }
    if(labs.includes(id)) {
      assert(data.schema===1 && data.lab===id.split(':').pop() && object(data.answers) && Array.isArray(data.records));
      if(data.consent!==true){r.skipped.push(id);return null;}
      // The original three laboratories served both grades. Either site may opt in independently.
      return record(r,id,site===jae?senior:site)?data:null;
    }
    if([inquiry,g7,g8].includes(id)) {
      return filtered(data,(k,v)=>{
        const owner = id===inquiry?activities['school:inquiry:'+k]:id===g7&&activities['school:inquiry:'+k]===junior||id===g8&&k==='bisector-property'?junior:'';
        return object(v)&&record(r,k,owner);
      });
    }
    r.unknown.add(id);return null;
  }
  const hasData=(id,d)=>!!d&&(id===P?Object.keys(d.answers).length||d.last.question
      :id===L?learningFields.some(f=>Object.keys(d[f]).length)||d.classroom.ids.length
      :id===S?Object.keys(d.activities).length||d.classroom.ids.length:Object.keys(d).length);
  function merge(id,a,b,r) {
    if(!a)return b;
    const keep=(left,right)=>{
      const out={...left};
      for(const [k,v] of Object.entries(right||{})){
        if(!own(out,k)) out[k]=v;
        else if(!equal(out[k],v))r.collisions.push(k);
      }
      return out;
    };
    const combine=(prev,next)=>{
      if(!prev?.ids?.length)return next;
      const all=[...new Set([...prev.ids,...next.ids])];
      if(all.length>30)r.skipped.push(...all.slice(30));
      return {title:prev.title,ids:all.slice(0,30)};
    };
    if(id===P) return {...a,answers:keep(a.answers,b.answers),last:a.last?.question?a.last:b.last};
    if(id===L) {
      const out={...a,classroom:combine(a.classroom,b.classroom)};
      for(const f of learningFields)out[f]=keep(a[f],b[f]);
      return out;
    }
    if(id===S)return {...a,activities:keep(a.activities,b.activities),classroom:combine(a.classroom,b.classroom)};
    if(labs.includes(id)) {
      if(!equal(a,b))r.collisions.push(id);
      return a;
    }
    return keep(a,b);
  }
  let pending, revision=0;
  function hide(){
    pending=undefined;revision++;
    get('preview').replaceChildren();get('apply').hidden=true;
    get('approve').checked=false;get('consent').hidden=true;
  }
  const fail=e=>{hide();announce(e instanceof SyntaxError?t('The file contains invalid JSON.','檔案中的 JSON 有誤。'):e.message);};
  function previewReady(before,after,report,mode) {
    summary(report,get('preview'));
    const changed = [...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k]);
    if(!changed.length){announce(report.here.size?duplicate:missing);return;}
    pending={before,after,mode};
    get('apply').textContent=mode==='clear'?t('Clear this site','清除本站'):mode==='restore'?t('Restore this site','還原本站'):t('Import selected site','匯入本站');
    get('apply').hidden=false;get('consent').hidden=false;
    announce(mode==='clear'?t('All records and recovery copies for this site will be removed.','將移除本站全部紀錄及復原副本。'):
      mode==='restore'?t('This site will be replaced by its saved snapshot.','將以備份取代本站紀錄。'):
      t('Only new entries will be added. Existing data wins. Review the lists below.','只加入新項目，重複時保留本站版本。請檢視下列清單。'));
  }
  async function preview(input,fromDevice,rev) {
    assert(object(input));siteCheck(input);
    const report=newReport(), before=current();
    const exact=input.format===format;
    const after=exact?{}:{...before};
    if(fromDevice&&before[marker]) {announce(duplicate);return;}
    let docs;
    if(exact||input.format===legacyFormat) {
      assert(input.version===1&&object(input.localStorage));
      if(exact)assert(input.site===site,mismatch);
      docs=input.localStorage;
      if(!exact) {
        for(const name of ['indexedDB','nativeRecoveryBytes','openActivities','sessionDraft','sessionNotes','workshop','draftVariants']) {
          if(input[name] && Object.keys(input[name]).length)report.skipped.push(name);
        }
      }
    } else {
      docs=questionDocs(input);
      if(input.sync)report.skipped.push('sync');
    }
    for(const [k,raw] of Object.entries(docs)) {
      if(exact){
        assert(isOwn(k)&&typeof raw==='string',mismatch);
        if(k===marker||k.startsWith(prefix)){
          if(k!==marker) {
            const meta=parse(raw);assert(object(meta));
            if(meta.snapshot)assert(Object.keys(meta.snapshot).every(x=>x.startsWith(key)&&nativeKey(x)),mismatch);
          }
          after[k]=raw;continue;
        }
      }
      const id=exact?k.slice(key.length):k;
      if(!all.includes(id)){report.unknown.add(id);continue;}
      if(!exact&&raw===null)continue;
      const value=typeof raw==='string'?parse(raw):raw;
      const scoped=await scopeDocument(id,value,report);
      if(exact) {
        assert(allowed.has(id)&&scoped&&!report.unknown.size&&!report.elsewhere.size,mismatch);
        after[k]=JSON.stringify(scoped);
      } else if(allowed.has(id)&&hasData(id,scoped)){
        const prev=before[local(id)]?parse(before[local(id)]):null;
        if(prev)await scopeDocument(id,prev,newReport());
        after[local(id)]=JSON.stringify(merge(id,prev,scoped,report));
      }
    }
    if(rev!==revision)return;
    if(fromDevice&&!equal(before,after)&&report.here.size)after[marker]=new Date().toISOString();
    previewReady(before,after,report,exact?'restore':'merge');
  }
  async function apply(){
    const job=pending;if(!job||!get('approve').checked){announce(t('Confirm the preview first.','請先確認預覽。'));return;}
    hide();
    const {before,after,mode}=job;
    assert(window.MathStorage?.withWriterLock,t('Storage coordinator unavailable.','未能啟動儲存工具。'));
    const result=await window.MathStorage.withWriterLock(async()=>{
      assert(equal(before,current()),statusChanged);
      const changes=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k]);
      const written=[];
      if(Object.keys(before).length)download(portable(before),'before-'+mode);
      try {
        for(const k of changes) {
          assert(isOwn(k)&&localStorage.getItem(k)===(before[k]??null),statusChanged);
          if(after[k]===undefined)localStorage.removeItem(k);
          else localStorage.setItem(k,after[k]);
          written.push(k);
        }
        if(mode==='clear')sessionStorage.removeItem(tab);
      } catch(e) {
        let rollback=true;
        for(const k of written.reverse()) {
          try {
            if(localStorage.getItem(k)!==(after[k]??null)){rollback=false;continue;}
            if(before[k]===undefined)localStorage.removeItem(k);
            else localStorage.setItem(k,before[k]);
          }catch{rollback=false;}
        }
        assert(rollback,t('Restore incomplete. Use the pre-change backup.','未能完全回復，請使用更改前備份。'));
        throw e;
      }
      return {ok:true};
    });
    assert(result?.ok,t('Storage busy or unavailable. Preview again.','未能寫入，請重新預覽。'));
    announce(t('Done. Refresh other tabs for this site before editing.','已完成。請先重新整理本站其他分頁再編輯。'));
    get('file').value='';
    update();
  }
  function update() {
    const all=current();
    get('size').textContent=t('Saved on this site','本站已儲存')+' · '+Object.keys(all).filter(k=>nativeKey(k)&&k!==marker).length+t(' collections',' 組紀錄');
    get('earlier').disabled=!!all[marker];
    get('migrated').hidden=!all[marker];
  }
  get('backup').onclick=()=>{try{download(portable(current()),'records');announce(t('Backup prepared.','已製作備份。'));}catch(e){fail(e);}};
  get('earlier').onclick=async()=>{try{hide();await preview(legacy(),true,revision);}catch(e){fail(e);}};
  get('file').onchange=async event=>{
    hide();const rev=revision;
    try {
      const file=event.target.files?.[0];if(!file)return;
      assert(file.size<=16*1024*1024,t('File exceeds 16 MiB.','檔案超過 16 MiB。'));
      const body=await file.text();if(rev===revision)await preview(parse(body),false,rev);
    }catch(e){if(rev===revision)fail(e);}
  };
  get('clear').onclick=()=>{
    try{hide();const before=current();previewReady(before,{},newReport(),'clear');}
    catch(e){fail(e);}
  };
  get('apply').onclick=()=>apply().catch(fail);
  window.addEventListener('storage',ev=>{
    if(!ev.key||isOwn(ev.key)) {
      if(pending){hide();announce(statusChanged);}
      update();
    }
  });
  try{update();}catch{announce(t('Browser storage is not available.','瀏覽器儲存空間未能使用。'));}
};
