// A site reads only its own, language-specific index. No remote suggestions or prefetch.
(() => {
  const get = id => document.getElementById(id);
  const zh = document.documentElement.lang.startsWith('zh');
  const form = get('kc-form');
  const input = get('kc-q');
  const status = get('kc-status');
  const hits = get('kc-hits');
  const more = get('kc-more');
  const site = form.closest('[data-site]').dataset.site;
  const choices = Array.from(document.querySelectorAll('[data-site-search]'));
  const lang = document.querySelector('[data-language-switch]');
  const norm = x => x.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const destination = (path, q) => {
    const target = new URL(path, location.href);
    target.search = q ? new URLSearchParams({q}).toString() : '';
    return target.pathname + target.search;
  };
  const links = [...choices, lang].map(a => [a, a.pathname, a.textContent.trim()]);
  function sync() {
    const q = input.value.trim();
    for (const [a, path, name] of links) {
      if(a.dataset.siteSearch==='modeling-class'){
        a.href = q ? destination(zh?'/zh/search/':'/search/',q)+'&site=modeling-class' : path;
      }else a.href = destination(path, q);
      if (a !== lang) {
        const label = zh ? '到 '+name+' 搜尋'+(q ? '「'+q+'」' : '') : (q ? 'Search for “'+q+'” on ' : 'Search ')+name;
        a.setAttribute('aria-label', label);
        a.title = label;
      }
    }
    if (q) get('kc-transfer').textContent = zh ? '以「'+q+'」搜尋，保留目前語言。' : 'Search for “'+q+'” in the current language.';
    else get('kc-transfer').textContent = zh ? '只會帶同關鍵字和目前語言。' : 'Only the keywords and language carry over.';
  }
  let indexPromise, version = 0, matches = [], next = 0;
  function index() {
    if (!indexPromise) indexPromise = fetch(new URL('index.json', form.action), {credentials:'omit',referrerPolicy:'no-referrer'})
      .then(r => {
        if (!r.ok) throw new Error('Search index unavailable');
        return r.json();
      }).then(rows => rows.filter(([path]) => path.startsWith('/'+site+'/')).map(([path,title,description,body,kind]) => {
        return {path,title,description,body,kind,heading:norm(title),text:norm([title,description,body,path].join(' '))};
      })).catch(e => { indexPromise = null; throw e; });
    return indexPromise;
  }
  function excerpt(row, terms) {
    if (row.description && terms.some(term => row.description.toLowerCase().includes(term))) return row.description;
    const text = row.body || row.description;
    const lower = text.toLowerCase();
    const first = Math.min(...terms.map(term => lower.indexOf(term)).filter(i => i >= 0));
    if (!Number.isFinite(first)) return row.description || text.slice(0, 140);
    const start = Math.max(0, first-(zh ? 24 : 56));
    const end = start+(zh ? 90 : 190);
    return (start ? '…' : '')+text.slice(start,end)+(end<text.length?'…':'');
  }
  function highlight(node, text, terms) {
    const lower = text.toLowerCase();
    let pos = 0;
    while (pos < text.length) {
      let found = text.length, length = 0;
      for (const term of terms) {
        const i = lower.indexOf(term, pos);
        if (i >= 0 && i < found) { found = i; length = term.length; }
      }
      node.append(text.slice(pos,found));
      if (!length) break;
      const mark = document.createElement('mark');
      mark.textContent = text.slice(found,found+length);
      node.append(mark);
      pos = found+length;
    }
  }
  function append(focus) {
    const prev = next;
    next = Math.min(next+12, matches.length);
    for (const {row,terms} of matches.slice(prev,next)) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const p = document.createElement('p');
      a.href = row.path;
      a.textContent = row.title;
      highlight(p, excerpt(row, terms), terms);
      li.append(a,p);
      hits.append(li);
    }
    more.hidden = next >= matches.length;
    if (focus && hits.children[prev]) hits.children[prev].firstChild.focus();
  }
  async function search() {
    ++version;
    const marker = version;
    sync();
    if (!site) return;
    const q = norm(input.value);
    hits.replaceChildren();
    more.hidden = true;
    status.textContent = '';
    if (!q) return;
    status.textContent = zh ? '正在搜尋…' : 'Searching…';
    const terms = Array.from(new Set(q.split(' ')));
    try {
      const rows = await index();
      if (version !== marker) return;
      matches = [];
      next = 0;
      for (const row of rows) {
        if (!terms.every(term => row.text.includes(term))) continue;
        let score = row.heading === q ? 100 : row.heading.includes(q) ? 50 : 0;
        for (const term of terms) {
          if (row.heading.includes(term)) score += 10;
          else if (row.description.toLowerCase().includes(term)) score += 2;
        }
        matches.push({row,terms,score});
      }
      matches.sort((a,b) => b.score - a.score);
      const n = matches.length;
      status.textContent = n
        ? (zh ? '找到 '+n+' 個結果' : n+' result'+(n===1?'':'s'))
        : (zh ? '找不到相符內容。請試用較短的關鍵字，或選擇其他分站。' : 'No matches. Try a shorter phrase or choose another site.');
      append(false);
    } catch {
      if (version === marker) status.textContent = zh ? '暫時無法載入索引，請再次按搜尋。' : 'Unable to load this site’s index. Search again to retry.';
    }
  }
  const load = () => {
    input.value = new URL(location.href).searchParams.get('q') || '';
    search();
  };
  input.addEventListener('input', sync);
  input.addEventListener('search', () => {
    if (!input.value) {
      history.replaceState(null,'',form.action);
      search();
    }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const url = destination(form.action,input.value.trim());
    if (url !== location.pathname + location.search) history.pushState(null,'',url);
    search();
    if (!site) choices[0]?.focus();
  });
  more?.addEventListener('click', () => append(true));
  window.addEventListener('popstate',() => {
    if ((new URL(location.href).searchParams.get('q') || '') !== input.value) load();
  });
  window.addEventListener('pageshow', sync);
  if (input.value) search();
  else load();
})();
