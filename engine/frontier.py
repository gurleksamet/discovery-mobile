"""Expand a cautious public-source frontier for Istanbul discovery.
Only HTTPS public institutional/community domains are followed; Instagram profiles
are collected separately as candidates and never crawled as source websites.
"""
from urllib.parse import urlsplit,urljoin,urlunsplit
import re

DIRECTORY=re.compile(r'(etkinlik|atolye|atölye|kurs|tesis|merkez|kulup|kulüp|kultur|kültür|spor|directory|events|program|sube|şube|takvim|faaliyet|hizmet|genclik|gençlik|sanat|muzik|müzik|dans|yoga|pilates|fitness|kahve|coffee|kafe|guzellik|güzellik|moda|fashion)',re.I)
ASSET=re.compile(r'\.(pdf|jpg|jpeg|png|gif|zip|docx?|xlsx?)$',re.I)
# Trusted public-interest domains. .com.tr is admitted only when the linked path
# clearly identifies a relevant directory/program, limiting unrelated link spread.
TRUSTED_SUFFIXES=('.bel.tr','.edu.tr','.gov.tr','.org.tr','.k12.tr','.istanbul')
SOCIAL_HOSTS={'instagram.com','www.instagram.com','facebook.com','www.facebook.com','youtube.com','www.youtube.com','linkedin.com','www.linkedin.com','x.com','www.x.com','twitter.com','www.twitter.com'}

def _clean(url):
    p=urlsplit(url)
    return urlunsplit(('https',p.netloc.lower(),p.path.rstrip('/') or '/','',''))

def expand(base,links,limit=30):
    origin=urlsplit(base)
    found=set()
    for link in links:
        p=urlsplit(urljoin(base,link))
        if p.scheme!='https' or p.netloc.lower()!=origin.netloc.lower() or p.query or p.username or p.password: continue
        if not DIRECTORY.search(p.path) or ASSET.search(p.path): continue
        url=_clean(p.geturl())
        if url!=_clean(base): found.add(url)
    return sorted(found)[:limit]

def expand_institutions(base,links,limit=20):
    """Follow relevant official/community domains, never arbitrary social links."""
    origin=urlsplit(base)
    found=set()
    for link in links:
        p=urlsplit(urljoin(base,link))
        host=(p.hostname or '').lower()
        if p.scheme!='https' or p.username or p.password or p.port not in (None,443): continue
        if host== (origin.hostname or '').lower() or host in SOCIAL_HOSTS: continue
        if ASSET.search(p.path): continue
        trusted=any(host==suffix.lstrip('.') or host.endswith(suffix) for suffix in TRUSTED_SUFFIXES)
        relevant_comtr=host.endswith('.com.tr') and bool(DIRECTORY.search(p.path))
        if not (trusted or relevant_comtr): continue
        found.add(urlunsplit(('https',host,'/','','')))
    return sorted(found)[:limit]
