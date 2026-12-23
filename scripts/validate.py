"""Offline gates on the exact public tree. No access to neighbouring repositories."""
from pathlib import Path
import sys,os,json,re,hashlib,html,urllib.parse,xml.etree.ElementTree as ET
from collections import Counter
from search_index import index
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'dist'
site=(ROOT/'site.txt').read_text().strip()
base='' if site=='hub' else '/'+site
origin='https://skckenneth.github.io'
known={'junior-math','senior-math','jae-math','research-blog','educational-blog','math-olympiad','research-portfolio','selah','cut-audit-er','gallery','modeling-class'}
def need(ok,why):
 if not ok:raise RuntimeError(why)
def read(p):return (out/p).read_text('utf8')
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def xml(p):return ET.fromstring(read(p))
def address(p):return '/'+(p[:-10] if p.endswith('/index.html') or p=='index.html' else p)
if site!='hub':
 from preview_index import public_meta,emit
 public_meta(site,out)
 print(index(site,out))
 for locale in ('zh','en'): print('Public search previews:',locale,emit(site,out,locale))
files={p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()}
for p in ('index.html','zh/index.html','search/index.html','zh/search/index.html'):need(p in files,p)
links=0; redirects=0;sitemap=[];htmlCount=0
for p in sorted(files):
 need(not (out/p).is_symlink() and not re.search(r'(^|/)(?:\.git|\.env|\.dev\.vars|node_modules|\.aws|_private|\.wrangler|\.ssh)(?:[./]|$)',p),p)
 if p.endswith(('.html','.mjs','.js','.json','.xml','.csv')):
  t=read(p)
  need(not re.search(r'-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY|github_pat_[A-Za-z0-9_]{40}|gh[pousr]_[0-9A-Za-z]{32}|sk-proj-[a-zA-Z0-9_-]{30}|[a-zA-Z]:[\\/]+Users[\\/]+',t),f'Check private field in {p}')
 if not p.endswith('.html'):continue
 htmlCount+=1
 need('<title' in t and len(t)>80,p)
 if 'id="go"' in t:
  redirects+=1
  need(site=='hub' and 'src="/move.js"' in t and '<link rel="canonical"' in t,p)
 elif p!='404.html' and 'noindex' not in t[:1400]:sitemap.append(origin+base+address(p))
 for addr in re.findall(r'''(?:\s(?:href|src|poster|action|data-src|data-href|data-pdf)=["'])([^"']+)["']''',t):
  if addr.startswith(('#','mailto:','tel:','data:','blob:','//')):continue
  links+=1
  u=urllib.parse.urlsplit(urllib.parse.urljoin(origin+base+address(p),html.unescape(addr)))
  if u.netloc!='skckenneth.github.io':continue
  path=urllib.parse.unquote(u.path)
  first=path.split('/')[1]
  if base and not path.startswith(base+'/'):
   need(first in known or first in {'','zh','teaching','search','rss.xml','resources','images','math-shared','_astro'},(p,addr))
   continue
  if not base and first in known: continue
  local=path[len(base)+1:]
  need(local in files or local.rstrip('/')+'/index.html' in files or not local and 'index.html' in files, (p,addr))
need(htmlCount>=6,site)
for f,h in json.loads((ROOT/'checksums.json').read_text()).items():
 need(digest(out/f)==h,'Check edited media and refresh the reviewed checksum: '+f)
if site in {'research-blog','educational-blog','hub'}:
 sets=[]
 for pre in ('','zh/'):
  rows=xml(pre+'rss.xml').findall('channel/item')
  ids=[r.findtext('guid') for r in rows]
  targets=[r.findtext('link') for r in rows]
  need(len(set(ids))==len(rows)>0,'RSS duplicate GUID')
  need(all(url.startswith(origin+'/'+s+'/'+pre+'writing/') for url in targets for s in ([site] if base else [url.split('/')[3]])),'RSS target')
  sets.append({x.rstrip('/').split('/')[-1] for x in targets})
 need(sets[0]==sets[1],'RSS translation pair')
 if site=='hub':
  need(redirects>=5700,'Lost compatibility routes')
  need(not any(p.split('/')[0] in known or p.startswith(('media/','audio/','pagefind/','selah-ocr/','resources/macau-','science/')) or p.endswith(('search/index.json','.mp4','bank-index.json')) for p in files),'Directory includes subsite content')
  for pre in ('','zh/'):
   rows=json.loads(read(pre+'teaching/math/map.json'))
   need(len({r[0] for r in rows})>=442,'Activity map')
 else:
  for p in files:
   if p.startswith('writing/') and p.endswith('index.html'):need('zh/'+p in files,p)
if site in ('senior-math','jae-math'):
 q=json.loads(read('teaching/senior-math/bank-index.json'))
 ids={x['id'] for x in q}
 need(len(ids)==len(q)>=(313 if site=='jae-math' else 1761),'Question partition')
 for pre in ('','zh/'):
  need(all(pre+'teaching/senior-math/questions/'+n+'/index.html' in files for n in ids),'Question language coverage')
if site=='junior-math':
 for pre in ('','zh/'):need(sum(p.startswith(pre+'teaching/classroom-packs/') and p.endswith('/teacher/index.html') for p in files)>=54,'Teacher packs')
if site=='math-olympiad':
 need(sum(p.startswith('media/macau-school') for p in files)>=98,'Competition films')
 need(sum(p.startswith('resources/macau-school') for p in files)>=4,'Companion')
 need(sum('teaching/macau-school-math-competition/' in p and p.endswith('.html') for p in files)>=12,'Film guide')
if site=='selah':
 need(sum(p.startswith('audio/selah/') for p in files)>=32 and sum(p.startswith('selah-ocr/') for p in files)>=14,'Bilingual cues or OCR')
 for pre in ('','zh/'):need('data-api-url="https://' in read(pre+'teaching/selah/index.html'),'Tutor endpoint')
if site=='research-portfolio':
 for pre in ('','zh/'):need(sum(p.startswith(pre+'projects/') and p.endswith('/index.html') for p in files)>=110,'Research catalogue')
(out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+html.escape(a)+'</loc></url>' for a in sitemap)+'</urlset>',encoding='utf8')
if site=='hub':
 (out/'sitemap-index.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<sitemap><loc>'+origin+pre+'/sitemap.xml</loc></sitemap>' for pre in ['']+sorted('/'+s for s in known if s!='cut-audit-er'))+'</sitemapindex>',encoding='utf8')
 (out/'sitemap-0.xml').write_bytes((out/'sitemap.xml').read_bytes())
data={'site':site,'version':os.getenv('GITHUB_SHA','local'),'html':htmlCount,'links':links,'redirects':redirects,'bytesWithoutReleaseFile':sum(p.stat().st_size for p in out.rglob('*') if p.is_file() and p.name!='release.json')}
need(data['bytesWithoutReleaseFile']<1_000_000_000-4096, 'Pages size')
(out/'release.json').write_text(json.dumps(data,sort_keys=True),encoding='utf8')
print(data)
