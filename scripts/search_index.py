"""Build one public Pages site's two independent search files. Python stdlib only."""
from html import unescape
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote

SKIP = re.compile(r'''<meta\b[^>]*(?:http-equiv=["']?refresh|name=["']?robots["']?[^>]*\bnoindex\b)''', re.I)
TITLE = re.compile(r'<title\b[^>]*>(.*?)</title>', re.I | re.S)
DESC = re.compile(r'''<meta\s+name=["']description["']\s+content="([^"]*)"''', re.I)
TYPE = re.compile(r'''data-pagefind-filter="search-kind\[content\]"\s+content="([^"]+)"''')
MAIN = re.compile(r'<main\b[^>]*>(.*)</main>', re.S | re.I)
NO_TEXT = re.compile(r'<!--.*?-->|<(script|style|nav|svg|template|noscript|footer|button|select|math)\b[^>]*>.*?</\1\s*>', re.S | re.I)
TAG = re.compile(r'<[^>]+>')
# Suppress generic page controls repeated on several thousand practice problems.
CHROME = re.compile(r'Read the idea, work independently, then explain what changed\.|Return to the lesson / paper ↗')
HUB = ('', 'hub', 'skckenneth.github.io', 'main')


def parse(raw, path):
    head = raw.partition('</head>')[0]
    if SKIP.search(head):
        return
    local = TITLE.search(head)
    if not local:
        return
    title = unescape(local[1]).split(' — Kenneth Cheng')[0].strip()
    if not title:
        return
    desc = DESC.search(head)
    desc = unescape(desc[1]).strip() if desc else ''
    kind = TYPE.search(head)
    kind = kind[1] if kind else 'other'
    body = MAIN.search(raw)
    words = CHROME.sub(' ', unescape(TAG.sub(' ', NO_TEXT.sub(' ', body[1])))) if body else ''
    if not desc and not words.strip():
        return
    # Search all the rendered prose. A question ID also remains searchable via its URL.
    return [path, title, desc, ' '.join(words.split()), kind]


def index(site, out):
    site = site.strip('/')
    if site.lower() in HUB:
        return {}
    if not re.fullmatch('[A-Za-z0-9-]+', site):
        raise ValueError('Expected the project site name')
    root = Path(out)
    if not (root / 'index.html').is_file():
        raise ValueError(f'{root} must point to the built site')
    records = {'en': [], 'zh': []}
    for path in sorted(root.rglob('*.html')):
        key = path.relative_to(root).as_posix()
        if any(s.startswith(('.', '_')) for s in path.relative_to(root).parts):
            continue
        lang = 'zh' if key.startswith(('zh/', 'math-labs/inquiry/')) else 'en'
        if key.removeprefix('zh/') in ('404.html', 'index.html', 'search/index.html'):
            continue
        url = f'/{site}/' + quote(key.removesuffix('/index.html')+'/' if key.endswith('/index.html') else key, safe="/-_.~")
        if key == 'math-studio/index.html' and site in {'junior-math', 'senior-math'}:
            years = [('g10', 'Year 10', '高一')] if site == 'senior-math' else [('g7','Year 7','初一'), ('g8','Year 8','初二')]
            for grade, en, zh in years:
                records['en'].append([url+'?grade='+grade+'&lang=en', en+' · Maths studio', 'Worked examples, interactive investigations and practice.', '', 'lesson'])
                records['zh'].append([url+'?grade='+grade, zh+' · 數學研習室', '章節重點、逐步例題、互動探索及即時練習。', '', 'lesson'])
            continue
        item = parse(path.read_text('utf-8-sig'), url)
        if item:
            records[lang].append(item)
    summary = {}
    for lang, rows in records.items():
        if not rows:
            raise ValueError(f'No indexable pages in {site} {lang}')
        data = json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode('utf8')
        target = root / ('zh' if lang == 'zh' else '') / 'search/index.json'
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_bytes(data)
        summary[lang] = dict(pages=len(rows), bytes=len(data))
    return summary


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('usage: python search_index.py <site> <built-site-root>')
    print(json.dumps(index(sys.argv[1], sys.argv[2]), ensure_ascii=False))
