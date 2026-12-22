import sys,base64,subprocess,json,time,os
from playwright.sync_api import sync_playwright
import http.server,threading,functools
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Hd);threading.Thread(target=srv.serve_forever,daemon=True).start()
def page(p):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page();g.on('console',lambda m:print('C',m.text[:600]) if m.type=='error' else None);g.on('pageerror',lambda e:print('E',e))
    g.goto(f'http://127.0.0.1:{srv.server_port}/index.html');g.wait_for_function('window.ready',timeout=90000);return g
get=lambda g,t,l=0:base64.b64decode(g.evaluate(f'shot({t},{l})').split(',')[1])
if __name__=='__main__':
    with sync_playwright() as p:
        g=page(p)
        if sys.argv[1]=='still':
            for a in sys.argv[2:]:
                l=a[0]=='L';s=time.time();open(f'f_{a}.jpg','wb').write(get(g,float(a.strip('L')),int(l)));print(a,round(time.time()-s,2))
        else:
            _,_,out,a,b,l=sys.argv;tmp='tmp_'+out
            ff=subprocess.Popen(f'ffmpeg -y -loglevel error -f image2pipe -c:v mjpeg -framerate 30 -i - -vf format=yuv420p -c:v libx264 -crf 18 -preset medium -r 30 -color_range tv {tmp}',shell=True,stdin=subprocess.PIPE)
            for i in range(int(a),int(b)): ff.stdin.write(get(g,i/30,int(l)))
            ff.stdin.close(); assert ff.wait()==0; os.rename(tmp,out); print('done',out)
