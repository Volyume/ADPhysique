"""python3 run.py check slug [slug..]  -> chk/slug.png (start, middle, end from the loop camera; end from side, front, back)
python3 run.py loop slug [slug..]   -> loops/slug-dark.mp4, loops/slug-light.mp4"""
import sys,os,json,subprocess,base64,shutil,re,tempfile
import shoot
from playwright.sync_api import sync_playwright
import numpy as np
D=lambda u:base64.b64decode(u.split(',')[1])
EYE=re.search(r'window.EYE=(\[.*?\])',open('index2.html').read()).group(1)
SIDES=json.load(open('sides.json')) if os.path.exists('sides.json') else {}
import glob as _g
for _f in _g.glob('/home/claude/w/sides_w*.json'):
    try: SIDES.update(json.load(open(_f)))
    except Exception: pass
def open_ex(b,slug):
    open(f'p_{slug}.html','w').write('<!doctype html><link rel=icon href="data:,"><canvas id=c></canvas><script type=importmap>{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script>window.EYE='+EYE+f';window.SIDE={SIDES.get(slug,0)}</script><script type=module src="ex/{slug}.js"></script>')
    g=b.new_page();g.on('console',lambda m:print(slug,'C',m.text[:500]) if m.type=='error' else None);g.on('pageerror',lambda e:print(slug,'E',str(e)[:700]))
    g.goto(f'http://127.0.0.1:{shoot.srv.server_port}/p_{slug}.html');g.wait_for_function('window.ready',timeout=90000);os.remove(f'p_{slug}.html');return g
VF='scale=720:720:out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p'
def encode(slug,n,d,qp=18):
    o=f'loops/{slug}-{n}.mp4'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',f'{d}/{n}_%04d.png','-vf',VF,'-an','-c:v','libx264','-preset','slow','-qp',str(qp),'-x264-params','keyint=600:min-keyint=1:scenecut=0:ipratio=1.0:pbratio=1.0:aq-mode=0:mbtree=0','-force_key_frames','expr:eq(n,0)+eq(n,141)+eq(n,155)','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart',o],check=True)
    if os.path.getsize(o)>600000 and qp<26: return encode(slug,n,d,qp+2)
    a=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',o,'-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE).stdout,'u1').reshape(-1,720*1080)
    ok=len(a)==156 and (a[0]==a[-1]).all() and a[0,0]==(48 if n=='dark' else 226)
    print(slug,n,os.path.getsize(o)//1000,'KB qp',qp,'OK' if ok else 'FAIL');return ok
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for slug in sys.argv[2:]:
        try:
            g=open_ex(b,slug)
            if sys.argv[1]=='check':
                print(slug,g.evaluate('report()'));a,m,z=g.evaluate('views');v=[[a],[m],[z],[z,[40,3,0]],[z,[0,3,40]],[z,[0,6,-40]]];fs=[]
                for i,a in enumerate(v): f=f'chk/_{slug}{i}.jpg';open(f,'wb').write(D(g.evaluate('a=>still(...a)',a)));fs.append(f)
                subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]scale=560:-1[a{i}];' for i in range(6))+'[a0][a1][a2]hstack=3[t];[a3][a4][a5]hstack=3[u];[t][u]vstack',f'chk/{slug}.png'],check=True);[os.remove(f) for f in fs]
            else:
                with tempfile.TemporaryDirectory(dir='.') as d:
                    for i in range(141):
                        for n,u in zip(('dark','light'),g.evaluate(f'shot({i})')): open(f'{d}/{n}_{i:04d}.png','wb').write(D(u))
                    for i in range(141,156):
                        for n in('dark','light'): shutil.copy(f'{d}/{n}_0000.png',f'{d}/{n}_{i:04d}.png')
                    [encode(slug,n,d) for n in('dark','light')]
            g.close()
        except Exception as e: print(slug,'FAILED',str(e)[:600])
