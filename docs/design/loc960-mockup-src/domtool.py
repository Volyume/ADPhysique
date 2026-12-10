import re
from html.parser import HTMLParser
VOID={'img','br','input','meta','link','hr'}
class N:
    def __init__(s,tag,attrs,start): s.tag=tag; s.attrs=dict(attrs); s.start=start; s.end=None; s.kids=[]; s.parent=None; s.text=''
class P(HTMLParser):
    def __init__(s,src): super().__init__(convert_charrefs=True); s.src=src; s.root=N('root',[],0); s.cur=s.root; s.lines=None
    def handle_starttag(s,tag,attrs):
        pos=s.getpos(); off=s._off(pos)
        n=N(tag,attrs,off); n.parent=s.cur; s.cur.kids.append(n)
        if tag not in VOID: s.cur=n
        else: n.end=off+len(s.get_starttag_text())
    def handle_endtag(s,tag):
        pos=s._off(s.getpos()); 
        c=s.cur
        while c is not s.root and c.tag!=tag: c=c.parent
        if c is not s.root:
            c.end=pos+len('</%s>'%tag); s.cur=c.parent
    def handle_data(s,d):
        s.cur.text+=d
    def _off(s,pos):
        if s.lines is None:
            s.lines=[0]
            for m in re.finditer('\n',s.src): s.lines.append(m.end())
        return s.lines[pos[0]-1]+pos[1]
def parse(src):
    p=P(src); p.feed(src); return p.root
def alltext(n): return n.text+''.join(alltext(k) for k in n.kids)
def show(n,depth=0,maxd=4):
    t=alltext(n).strip().replace('\n',' ')[:60]
    print('  '*depth+n.tag, n.attrs.get('data-pr-scroll') and 'SCROLL' or '', n.attrs.get('data-pr-scroll-content') and 'SCROLLC' or '', repr(t), (n.end or 0)-n.start)
    if depth<maxd:
        for k in n.kids: show(k,depth+1,maxd)
if __name__=='__main__':
    import sys
    src=open(sys.argv[1]).read(); r=parse(src)
    body=[k for k in r.kids if k.tag=='html'][0]
    b=[k for k in body.kids if k.tag=='body'][0]
    page=[k for k in b.kids if k.attrs.get('id')=='pr-page'][0]
    show(page,0,int(sys.argv[2]))
