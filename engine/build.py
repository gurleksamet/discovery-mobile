"""Build immutable catalog shards; publish manifest last."""
import hashlib, json, pathlib, re, os
ROOT=pathlib.Path(__file__).resolve().parents[1]
def encode(x): return json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
def atomic(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix(path.suffix+'.tmp')
    tmp.write_bytes(data)
    os.replace(tmp,path)
def build():
    rows=json.loads((ROOT/'profiles.json').read_text(encoding='utf-8'))
    assert isinstance(rows,list) and rows
    unique={}
    for row in rows:
        if not isinstance(row,list) or len(row)!=2 or not all(isinstance(x,str) for x in row) or not row[0].strip() or not re.fullmatch(r'[A-Za-z0-9_.]{1,30}',row[1]):
            raise ValueError('Invalid catalog row')
        unique.setdefault(row[1].lower(),row)
    rows=sorted(unique.values(),key=lambda x:x[1].lower())
    shards=[]
    for i in range(0,len(rows),500):
        part=rows[i:i+500]; data=encode(part); digest=hashlib.sha256(data).hexdigest()
        name=f'shards/{digest}.json'
        atomic(ROOT/'catalog'/name,data)
        shards.append(dict(path=name,sha256=digest,count=len(part)))
    manifest=dict(schema=1,total=len(rows),shards=shards)
    atomic(ROOT/'catalog/manifest.json',encode(manifest))
    print('Catalog:',len(rows),'records;',len(shards),'shards')
if __name__=='__main__': build()
