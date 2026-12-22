import sys,base64,subprocess,os,time
import shoot
from playwright.sync_api import sync_playwright
def page(p):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page();g.on('console',lambda m:print('C',m.text[:900]) if m.type=='error' else None);g.on('pageerror',lambda e:print('E',e))
    g.goto(f'http://127.0.0.1:{shoot.srv.server_port}/index2.html');g.wait_for_function('window.ready',timeout=180000);return g
D=lambda u:base64.b64decode(u.split(',')[1])
def grid(fs,o,cols): 
    n=len(fs);subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',f"{''.join(f'[{i}]scale=640:-1[a{i}];' for i in range(n))}{''.join(f'[a{i}]' for i in range(n))}xstack=inputs={n}:layout="+'|'.join(('+'.join(['w0']*(i%cols)) or '0')+'_'+('+'.join(['h0']*(i//cols)) or '0') for i in range(n)),o],check=True)
if __name__=='__main__':
    with sync_playwright() as p:
        g=page(p)
        if sys.argv[1]=='still':
            fs=[]
            for a in sys.argv[3:]:
                l=a[0]=='L';r=g.evaluate(f'shot({a.strip("L")},{int(l)})')
                for n,u in zip('dl',r): f=f's_{a}{n}.png';open(f,'wb').write(D(u));fs.append(f)
            grid(fs[::2]+fs[1::2],sys.argv[2],len(fs)//2); print(g.evaluate('report()'))
        else:
            _,_,out,a,b,l=sys.argv
            enc=lambda n:subprocess.Popen(f'ffmpeg -y -loglevel error -f image2pipe -c:v png -framerate 30 -i - -vf scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int,format=yuv420p -c:v libx264 -crf 21.5 -preset slow -g 60 -bf 2 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv tmp_{out}_{n}.mp4',shell=True,stdin=subprocess.PIPE)
            E=[enc(n) for n in ('dark','light')]
            for i in range(int(a),int(b)):
                for e,u in zip(E,g.evaluate(f'shot({i/30},{l})')): e.stdin.write(D(u))
            for e,n in zip(E,('dark','light')): e.stdin.close(); assert e.wait()==0; os.rename(f'tmp_{out}_{n}.mp4',f'{out}_{n}.mp4')
            print('done',out)
