"""Produce one compact, public, locale-specific search feed from the verified tree."""
import json, os, re, html
from pathlib import Path
from urllib.parse import unquote, urlsplit
from collections import Counter

def ensure(ok, detail):
    if not ok:
        raise ValueError(detail)

def portable(value, length):
    text = ' '.join(value.split())
    return text if len(text) <= length else text[:length-1]+'…'

def emit(site, root, lang):
    prefix = 'zh/' if lang == 'zh' else ''
    base = root / prefix
    source = json.loads((base/'search/index.json').read_text('utf8'))
    bank = base/'teaching/senior-math/bank-index.json'
    prompts = {item['url']:item for item in json.loads(bank.read_text('utf8'))} if bank.exists() else {}
    descriptions = Counter(x[2] for x in source)
    seen, rows = set(), []
    for path,title,description,_,kind in source:
        u=urlsplit(path)
        ensure(not u.scheme and not u.netloc and path.startswith('/'+site+'/'),path)
        rel=unquote(u.path[len(site)+2:])
        ensure('..' not in rel.split('/') and '\\' not in rel,rel)
        if re.search(r'/(?:records|my-learning|teacher|reading-list|answers?|solutions?)(?:/|$)',u.path):
            continue
        if re.search(r'/question-bank/(?:page/)?\d+/',u.path):
            continue
        file=root/rel
        if file.is_dir():file=file/'index.html'
        ensure(file.is_file(),file)
        ensure(path not in seen and title.strip(),path)
        seen.add(path)
        if path in prompts:
            task=prompts[path]
            code=task['id']
            label = code.upper().replace('-',' ')
            if site=='senior-math':
                section,kind_id,number=code.rsplit('-',2)
                types={'number':('數值題','Numerical'), 'written':('解答題','Written'),
                       'example':('例題','Example'), 'exercise':('練習','Exercise'), 'practice':('實踐','Practice')}
                if kind_id in types:
                    label=f"{section.upper()} · {types[kind_id][lang!='zh']} {number}"
                else:
                    label=code.upper()
            # Titles may already contain a whole question. Never include answers or a learner's state.
            description = ' · '.join(s for s in (label,task.get('title','') if task.get('title')!=title else '') if s)
        elif descriptions[description] >= 6:
            description=''
        unit=re.search(r'/(chapters|lessons)/([^/]+)/$',u.path)
        if site=='senior-math' and unit and not description:
            caption=('章節','Chapter') if unit[1]=='chapters' else ('課節','Lesson')
            description=caption[lang!='zh']+' '+unit[2].upper()
        rows.append([path,portable(title,200),portable(description,150),kind])
        if site=='math-olympiad' and path.endswith('/macau-school-math-competition/'):
            topics=re.findall(r'<button [^>]*data-topic="([\w-]+)"[^>]*>([^<]*)<span>(\d+)</span>',file.read_text('utf8'))
            ensure(len(topics)==7 and len({k for k,_,_ in topics})==7,'Olympiad topic links')
            for key,topic,total in topics:
                url=path+'?topic='+key+'#mc-topics-title'
                detail=f'澳門學界數學比賽 · {total} 題' if lang=='zh' else f'Macau mathematics competitions · {total} problems'
                rows.append([url,html.unescape(topic).strip(),detail,'topic'])
    ensure(rows,'No public entries for '+site)
    data=dict(schema=1,site=site,lang=lang,revision=os.environ.get('GITHUB_SHA','local'),rows=rows)
    (base/'search/preview.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n','utf8')
    return len(rows)

def public_meta(site,root):
    # The generated release uses stable URLs. Standalone teaching tools have no shared head.
    for file in root.rglob('*.html'):
        rel=file.relative_to(root).as_posix()
        if rel=='404.html':continue
        document=file.read_bytes()
        # Skip links to a non-interactive main need a focus target after Enter.
        if b'href="#main"' in document and b'<main id="main" data-pagefind-body>' in document:
            document=document.replace(b'<main id="main" data-pagefind-body>',b'<main id="main" tabindex="-1" data-pagefind-body>',1)
            file.write_bytes(document)
        head=document[:7500]
        record=bool(re.search(r'(?:^|/)(?:my-learning|records)/index\.html$',rel))
        if b'rel="canonical"' in head and not record:continue
        raw=document.decode('utf8')
        top,end,tail=raw.partition('</head>')
        if not end or 'http-equiv="refresh"' in top.lower():continue
        tags=[]
        if record and 'noindex' not in top:
            tags.append('<meta name="robots" content="noindex,follow">')
        if 'noindex' not in top and not record and not re.search(r'rel=["\']canonical["\']',top):
            address='https://skckenneth.github.io/'+site+'/'+rel.removesuffix('index.html')
            tags.append('<link rel="canonical" href="'+html.escape(address)+'">')
        if tags:
            file.write_text(top.replace('<head>', '<head>'+''.join(tags),1)+end+tail,encoding='utf8',newline='\n')
