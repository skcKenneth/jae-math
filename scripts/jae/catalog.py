"""Rebuild the JAE teacher collection from the published lesson records.

Run from the repository root. Supply --papers <folder> to compare the checked
allocations with the original PDFs. No learner records or network calls.
"""
from pathlib import Path
from collections import Counter, defaultdict
import argparse, hashlib, html, json, re, subprocess, xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[2]
pub = root / "public"
asset = pub / "prep"
base = "teaching/senior-math"
ns = pub / "zh" / base
topics = {
    k:dict(zh=z,en=e) for k,z,e in (line.split('|') for line in """S|集合|Sets
I|不等式與界限|Inequalities and bounds
Q|二次方程與函數|Quadratics
A|代數與方程|Algebra and equations
P|多項式|Polynomials
L|指數、根式與對數|Powers, roots and logarithms
F|函數與圖像|Functions and graphs
N|數列與級數|Sequences and series
T|三角函數|Trigonometry
G|平面幾何|Plane geometry
R|直線與圓|Lines and circles
E|圓錐曲線|Conics
V|立體幾何|Solid geometry
M|行列式與方程組|Determinants and systems
X|複數|Complex numbers
D|微分與曲線分析|Differentiation and curve analysis
U|定積分與面積|Integration and area
B|二項式定理|Binomial expansion
O|排列組合|Counting
H|概率|Probability
Y|統計與期望|Statistics and expectation
W|歸納與證明|Induction and proof
Z|實際應用與建模|Applications and modelling
K|向量|Vectors""".splitlines())}
labels = ['foundation', 'standard', 'transfer']
corrections = ['conditions','method','algebra','missing-solutions','diagram','expression']
# Each token encodes the recommended teaching level and the main topic,
# followed by other topics explicitly used in that subproblem. Order follows
# printed subquestions, guarded by the ID manifest. No score goes into grading.
annotations = {
 'jm01-2021': """
  1SIQ 1ZA 0N 2QI 1QP 1G 2LF 0P 1A 1LA 1TF 1R 0Y 0L 1I
  1HO 2OH 1R 2RQ 1Q 2QI 1Q 0N 2NA 1T 2GT""",
 'jm01-2022': """
  1ST 1IA 0P 0L 1QI 1L 2G 0H 1IF 0R 2OZ 1QA 1OH 1L 2TG
  1Q 0FQ 2FQT 1N 2N 1E 2ERQ 1T 1T 2T 2WA""",
 'jm01-2023': """
  1SIQ 0P 0L 1AL 1Q 1B 1QF 2FLI 1VZ 0N 1R 2IE 1T 1TF 1RG
  1H 1H 2HO 0E 1ER 2ERQ 1N 1N 2NQ 1TF 2TG 1IR 2IR 2IR""",
 'jm01-2024': """
  1SI 1FN 0F 1B 1R 0L 1N 1Y 1L 1TG 1Q 1TF 1T 1A 2FL
  1HO 1YH 1T 1T 1N 2NI 1I 2QIF 1E 2ERQ""",
 'jm01-2025': """
  1SIQ 1QL 1VZ 0L 1L 1I 1O 1Y 1B 2RG 1E 2HO 0N 1IR 1F
  1N 2N 1P 1PQ 2TG 1TG 1G 1G 2G 2RE 2ERQ""",
 'jm01-2026': """
  1SIQ 1A 0A 1QI 2NP 1Q 1L 1R 1P 1O 1AL 1T 1N 1QF 2FQ
  1HY 2H 0Q 2RG 1N 2NA 2NI 1E 2ERQ 0N 2WN 2I""",
 'jm02-2021': """
  1V 1V 2V 2V 0D 1D 1D 1DF 2FD 2U
  1ERQ 1ER 2ER 2ERT 1TW 2TW 2WT 2T 1M 1M 2M""",
 'jm02-2022': """
  2VG 0VG 1VT 2VT 1P 0D 1D 1D 1DF 1UQ
  2KE 1ERQ 0ER 1DE 2ERT 1XR 1X 1XR 1XN 1XT 2XT 1M 1M 2M""",
 'jm02-2023': """
  1V 2V 2V 0D 1D 1D 1DF 1DR 2UD
  2ERQ 1EQ 2ER 2ERT 1X 2XT 2TP 1T 2MT 2MT""",
 'jm02-2024': """
  1V 1V 2VT 1VZ 1D 1D 1DF 2DV 2UQ
  1ER 1EQ 2EK 2ER 1X 1X 2XT 2T 1M 1M 1M 2MI""",
 'jm02-2025': """
  1V 1V 2VT 2V 1P 0D 1D 1D 1DF 1UP
  0R 1ER 1E 2ERQ 1X 1X 2XNT 2TX 1M 1MA 1M 2M""",
 'jm02-2026': """
  1VK 2VK 2V 0D 1D 1D 1DF 2FD 2U
  1ER 1ER 2ERT 1ER 1X 1XQ 2XP 2TX 1M 1M 2MA 2MQ""",
}
# Original paper allocations in printed order. MC items have no individual
# allocation in the twelve question-and-answer PDFs archived here.
written = {
 'jm01-2021': '35 44 332 35 44',
 'jm01-2022': '323 35 35 233 8',
 'jm01-2023': '323 233 332 44 233',
 'jm01-2024': '44 44 44 44 35',
 'jm01-2025': '44 35 44 332 44',
 'jm01-2026': '44 35 332 44 242',
 'jm02-2021': '6437 242318 4655 2774 848',
 'jm02-2022': '6257 323237 44246 422426 848',
 'jm02-2023': '875 232346 5366 857 46X',
 'jm02-2024': '668 243218 2468 4484 7544',
 'jm02-2025': '2477 224138 4466 4448 4448',
 'jm02-2026': '55X 242318 5744 5564 7454',
}

def encode(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':'))

def read(f):
    text=f.read_text('utf-8')
    return json.loads(re.search(r'<script[^>]*data-jae-data[^>]*>(.*?)</script>',text,re.S)[1])[0]['questions']

def verify(f, rows, values):
    raw=subprocess.run(['pdftotext','-layout','-l','7',str(f),'-'],capture_output=True,check=True).stdout.decode('utf8')
    pages=raw.split('\f')
    for page in sorted({r['source']['pdfPage'] for r in rows}):
        text=pages[page-1]
        vals=[v for r,v in zip(rows,values) if r['source']['pdfPage']==page]
        extracted=[int(x) for x in re.findall(r'(\d+)\s*分\s*[）)]',text)]
        assert vals == extracted, (f,page,vals,extracted)
    if 'jm02' in f.name:
        assert '任擇三題' in re.sub(r'\s+','',pages[1]) and sum(values)==100
    return hashlib.sha256(f.read_bytes()).hexdigest()

def assign(q,token):
    topic=list(token[1:])
    assert all(x in topics for x in topic) and len(topic)==len(set(topic))
    level=labels[int(token[0])]
    text=q['explanation']['zh']+' '+q['prompt']['zh']
    codes=[]
    if level=='standard' or re.search('方法|代換|選擇|恆等|改寫|選取|替換|判斷|整理|轉化|分解|換元|構造',text):codes.append('method')
    if re.search('範圍|定義|條件|端點|界|不等|等號|正數|負數|區間|限制|允許|非零|嚴格|捨|根號|退化|成立|不取|可行',text) or 'I' in topic: codes.append('conditions')
    if re.search('遺漏|漏|所有|全部|完整|列出|兩種|分類|一般解|通解|分支|漏解|除根|增根|重根|週期|相異|檢驗|排除|兩個',text): codes.append('missing-solutions')
    if set(topic)&set('AQPLMX') or re.search('符號|乘|除|相減|變號|平方|倍',text): codes.append('algebra')
    if set(topic)&set('GREVFK') or re.search('圖|拐點|斜率|交點|區域|坐標|數軸|直線|平面',text):codes.append('diagram')
    if q['kind']=='written' or re.search('單位|表示|說明|證明|精確|代入',text):codes.append('expression')
    if not codes:codes.append('method')
    def reason(lang):
        zh=lang=='zh'; subject=('、' if zh else ' + ').join(topics[x][lang] for x in topic)
        if q['id']=='jm01-2026-i-1-choice-1':
            return ('先由二次式兩根找出閉區間，再把絕對值不等式拆成外側兩段。取交集時要分別檢查兩個端點能否取等號。' if zh else 'Find the closed interval from the two quadratic roots, split the absolute-value condition into two exterior intervals, then check both endpoints in the intersection.')
        pattern=(['直接運用','要選擇方法，再連貫各步','要整合條件或把方法用於新情境'] if zh else ['Direct application','Select and connect steps','Combine conditions or adapt a method'])[int(token[0])]
        pieces=[q['hints'][0][lang], q['hints'][1][lang] if level!='foundation' else q['explanation'][lang]]
        return pattern+' · '+subject+'。'+''.join(pieces) if zh else pattern+' · '+subject+'. '+' '.join(pieces)
    return dict(topics=topic,levelAdvice=level,codes=codes,why={k:reason(k) for k in ('zh','en')})

def extract(papers):
    manifest=json.loads((Path(__file__).with_name('sources.json')).read_text('utf8'))
    source={r['id']:r for r in manifest}
    qs=[]
    records=[]
    for pid,tokens in annotations.items():
        annotations_list=tokens.split()
        rows=read(ns/'papers'/pid/'index.html')
        assert len(rows)==len(annotations_list),(pid,len(rows),len(annotations_list))
        assert [r['id'] for r in rows]==source[pid]['ids'],pid
        values=[10 if v=='X' else int(v) for v in written[pid].replace(' ','')]
        parts=[r for r in rows if r['kind']=='written']
        assert len(values)==len(parts)
        if papers: assert verify(papers/(pid+'.pdf'),parts,values)==source[pid]['sha256']
        totals=Counter()
        for r,v in zip(parts,values):
            assert r.get('marks',v)==v
            r['marks']=v
            totals[r['paperParentId']]+=v
        assert list(totals.values())==([8]*5 if pid.startswith('jm01') else [20]*5),totals
        for q,token in zip(rows,annotations_list):
            q.update(assign(q,token))
            assert q['source']['paperId']==pid
        qs.extend(rows)
        records.append(dict(id=pid,url=source[pid]['url'],sha256=source[pid]['sha256'],written=sum(values),items=len(rows),numberMarked=len(values)))
    for row in json.loads((ns/'bank-index.json').read_text('utf8')):
        if row['source']!='original':continue
        q=read(ns/'questions'/row['id']/'index.html')[0]
        token=str(labels.index(q['level']))+('Q' if q['id'].startswith('quadratics') else 'T')
        q.update(assign(q,token));qs.append(q)
    assert len({q['id'] for q in qs})==len(qs)==313
    for q in qs:
        for k in ('relatedLessons','relatedSkills','lessonTitle','verification','permalink','legacy','primarySkillIds','prerequisiteLessonIds'):q.pop(k,None)
        for part in [q]+q.get('sharedStem',{}).get('segments',[]):
            for key in ('promptSvg','solutionSvg'):
                if part.get(key):
                    svg=part[key].replace('/jae-math/>','/>')
                    assert not re.search(r'<script|<foreignObject| on\w+=|href=',svg,re.I)
                    ET.fromstring(svg)
                    part[key]=svg
    return dict(topics=topics,questions=qs,papers=records)

def integrate(data):
    by_id={r['id']:r for r in data['questions']}
    for locale in ['zh','en']:
        local=pub/'zh' if locale=='zh' else pub
        prefix='/jae-math/'+('zh/' if locale=='zh' else '')
        lang=(lambda z,e:z if locale=='zh' else e)
        bank=local/base/'bank-index.json'
        idx=json.loads(bank.read_text('utf8'))
        for row in idx:
            q=by_id[row['id']]
            row['skills']=list(dict.fromkeys(row['skills']+['jae-'+x for x in q['topics']]))
            row['corrections']=q['codes']
            row['year']=q.get('paperId','')[-4:]
            row['advice']=q['levelAdvice']
            row['reason']=q['why'][locale]
            row['officialMarks']=q.get('marks')
            for x in q['topics']:
                for term in topics[x].values():
                    if term.lower() not in row['search']:row['search']+=' '+term.lower()
        bank.write_text(encode(idx),encoding='utf8')
        # Replace only the JAE menu. Leave the original learning state,
        # bookmarks, ungraded legacy levels and every question URL intact.
        for f in (local/base/'question-bank').rglob('index.html'):
            text=f.read_text('utf8')
            opts='<option value="">'+lang('全部','All')+'</option>'+''.join(f'<option value="jae-{k}">{html.escape(v[locale])}</option>' for k,v in topics.items())
            text=re.sub('<select data-bank-skill>.*?</select>',f'<select data-bank-skill>{opts}</select>',text)
            text=text.replace('技能小課<select data-bank-skill>', '聯考考點<select data-bank-skill>').replace('Targeted skill<select data-bank-skill>', 'Exam topic<select data-bank-skill>')
            if 'data-bank-review' not in text:
                note=lang('難度採用本機設定或教學建議。原資料的覆核狀態另列，並非實測答對率。','Difficulty uses your local choice or a teaching suggestion. Source status is separate. No pass rates are inferred.')
                text=re.sub('(<div[^>]*data-senior-bank[^>]*>)<p>.*?</p>',lambda m:m[1]+'<p>'+note+'</p>',text,count=1)
                year_opt=''.join(f'<option>{y}</option>' for y in range(2026,2020,-1))
                filters='<label>'+lang('年份','Year')+'<select data-bank-year><option value="">'+lang('全部','All')+'</option>'+year_opt+'</select></label>'
                filters+='<label>'+lang('原資料狀態','Source status')+'<select data-bank-review><option value="">'+lang('全部','All')+'</option><option value="ungraded">'+lang('歷屆未分級','Ungraded originals')+'</option><option value="provisional">'+lang('暫定','Provisional')+'</option></select></label>'
                text=text.replace('data-bank-controls hidden>','data-bank-controls hidden>'+filters,1)
            f.write_bytes(text.encode('utf8'))
        home=local/'index.html'
        text=home.read_text('utf8')
        label=lang('聯考備試工作室','JAE exam workshop')
        if 'data-exam-entry' not in text:
            text=text.replace('<ul><li><a class="kc-entry"', '<ul><li><a class="kc-entry" data-exam-entry href="'+prefix+'prep/"><div><strong>'+label+'</strong><span>'+lang('比較考點、編排試卷、限時作答，再按錯因安排重試。','Compare topics, compose papers, sit timed tests and plan a retry.')+'</span></div><span aria-hidden="true">↗</span></a></li><li><a class="kc-entry"',1)
            assert 'data-exam-entry' in text
            home.write_text(text,encoding='utf8')
        for sub in ('question-bank','papers','classroom','studios/jae','paths/exam'):
            for f in (local/base/sub).rglob('index.html'):
                text=f.read_text('utf8')
                if 'data-exam-entry' in text:continue
                path='?paper='+f.parent.name if f.parent.name.startswith('jm0') else ''
                entry=f'<a data-exam-entry href="{prefix}prep/{path}">{label} ↗</a>'
                text,n=re.subn(r'(<nav[^>]+data-teaching-toolbar[^>]*>)',lambda m:m[1]+entry,text,count=1)
                if n:f.write_bytes(text.encode('utf8'))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--papers',type=Path)
    args=parser.parse_args()
    data=extract(args.papers)
    (asset/'catalog.json').write_text(encode(data),encoding='utf8')
    integrate(data)
    print('JAE:',len(data['questions']),Counter(q['levelAdvice'] for q in data['questions']),sum(q.get('marks') is not None for q in data['questions']),'verified written allocations')

