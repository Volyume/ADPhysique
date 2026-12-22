
import sys,base64,json
from shoot import *
V=json.loads(sys.argv[1]);o=sys.argv[2]
with sync_playwright() as p:
    g=page(p)
    for i,v in enumerate(V):
        d=g.evaluate("v=>typeof v==='number'?shot(v,0):dbg(...v)",v);open(f'd{i}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
n=len(V)
subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f'd{i}.jpg'] for i in range(n)],[])+['-filter_complex',f'hstack={n}' if n>1 else 'null',o])
