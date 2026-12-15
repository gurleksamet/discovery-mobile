import hashlib,json,pathlib,re
def check(root):
    root=pathlib.Path(root)
    m=json.loads((root/'manifest.json').read_text())
    if m['schema']!=1 or not m['shards']: raise ValueError('Invalid manifest')
    seen=set()
    for s in m['shards']:
        digest=s['sha256']
        if not re.fullmatch('[a-f0-9]{64}',digest) or s['path']!=f'shards/{digest}.json': raise ValueError('Invalid path')
        b=(root/s['path']).read_bytes()
        if hashlib.sha256(b).hexdigest()!=digest: raise ValueError('Corrupt shard')
        rows=json.loads(b)
        if len(rows)!=s['count'] or not 0<len(rows)<=500: raise ValueError('Invalid count')
        for name,h in rows:
            if not isinstance(name,str) or not name.strip() or not re.fullmatch('[A-Za-z0-9_.]{1,30}',h) or h.lower() in seen: raise ValueError('Invalid record')
            seen.add(h.lower())
    if len(seen)!=m['total']: raise ValueError('Invalid total')
    return len(seen)
if __name__=='__main__':
    import sys
    print('Healthy catalog:',check(sys.argv[1] if len(sys.argv)>1 else 'catalog'))
