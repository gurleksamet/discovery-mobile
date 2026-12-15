"""Discover additional directory pages, not personal profiles.
Only HTTPS links on the configured institutional host are eligible.
"""
from urllib.parse import urlsplit,urljoin,urlunsplit
import re
DIRECTORY=re.compile(r'(etkinlik|atolye|atölye|kurs|tesis|merkez|kulup|kulüp|kultur|kültür|spor|directory|events|program|sube|şube)',re.I)
def expand(base,links,limit=20):
    origin=urlsplit(base)
    found=set()
    for link in links:
        p=urlsplit(urljoin(base,link))
        if p.scheme!='https' or p.netloc!=origin.netloc or p.query or not DIRECTORY.search(p.path): continue
        if re.search(r'\.(pdf|jpg|png|zip|docx?)$',p.path,re.I):continue
        url=urlunsplit((p.scheme,p.netloc,p.path.rstrip('/') or '/','',''))
        if url!=base.rstrip('/'):found.add(url)
    return sorted(found)[:limit]
