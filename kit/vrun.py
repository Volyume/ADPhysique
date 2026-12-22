"""python3 vrun.py check slug..  -> chk/v_slug.png (setup start/mid/end, first-rep angle start/end, mistake start/mid/peak)
python3 vrun.py make slug..   -> video/slug-dark.mp4, video/slug-light.mp4 (with narration) and video/slug.json"""
import sys,os,json,subprocess,shutil,re,csv,time,tempfile
sys.path.insert(0,'/home/claude/w');mode,slugs=sys.argv[1],sys.argv[2:];sys.argv=['run.py','none']
exec(open('/home/claude/w/run.py').read().split('with sync_playwright')[0])
import soundfile as sf
def dur(s):
    n=lambda k:sf.info(f'voice/{s}_{k}.wav').duration
    o={'setup':max(4.0,.35+n('s')+.55),'watch':n('w'),'exec':n('e')};o['mistake']=max(5.4,.35+o['watch']+.45);o['setup']=round(o['setup']*30)/30;o['mistake']=round(o['mistake']*30)/30;return o
def openv(b,slug):
    open(f'v_{slug}.html','w').write('<!doctype html><link rel=icon href="data:,"><canvas id=c></canvas><script type=importmap>{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script>window.EYE='+EYE+f';window.SIDE={SIDES.get(slug,0)}</script><script type=module src="v/ex/{slug}.js"></script>')
    g=b.new_page();g.on('console',lambda m:print(slug,'C',m.text[:500]) if m.type=='error' else None);g.on('pageerror',lambda e:print(slug,'E',str(e)[:700]))
    g.goto(f'http://127.0.0.1:{shoot.srv.server_port}/v_{slug}.html');g.wait_for_function('window.ready',timeout=90000);os.remove(f'v_{slug}.html');return g
def seg_encode(d,n,o,N):
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',f'{d}/{n}_%04d.png','-vf',VF,'-an','-c:v','libx264','-preset','slow','-qp','13','-x264-params','keyint=600:min-keyint=1:scenecut=0:ipratio=1.0:pbratio=1.0:aq-mode=0:mbtree=0','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',o],check=True)
S2=720*720*3//2
def rd(f): 
    a=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE).stdout,'u1');return a.reshape(-1,S2)
def finish(slug,o):
    """assemble v2 files from the segments and check them against the spec"""
    R=150;t1=o['setup'];t2=t1+R/30+156/30;t3=t2+o['mistake'];ok=True;info={}
    for n,bg in(('dark',(48,127,128)),('light',(226,128,128))):
        s,a,m=[rd(f'tmpv/{slug}_{q}_{n}.mp4') for q in 'sam'];lp=rd(f'loops/{slug}-{n}.mp4' if os.path.exists(f'loops/{slug}-{n}.mp4') else f'tmpv/{slug}_l_{n}.mp4')
        def clean(x):
            x=x.copy()
            for off,sz,bv,w in((0,720,bg[0],16),(518400,360,bg[1],8),(648000,360,bg[2],8)):
                p_=x[:,off:off+sz*sz].reshape(-1,sz,sz)
                for sl in ((slice(None),slice(0,w)),(slice(None),slice(sz-w,sz)),(slice(None),slice(None),slice(0,w)),(slice(None),slice(None),slice(sz-w,sz))):
                    q_=p_[sl];q_[(q_>=bv-4)&(q_<=bv+4)]=bv
            return x
        s,a,m,lp=clean(s),clean(a),clean(m),clean(lp)
        T=33;tail=[int(round((len(s)-1)*(1-(k/(T-1))**1))) for k in range(T)];tail=[x for x in tail]+[0]*4
        parts=[s,a,lp,m,lp[:-8]];cuts=[0]
        for x in parts: cuts.append(cuts[-1]+len(x))
        N=cuts[-1]+len(tail);keys=cuts+[N-1];out=f'v2/{slug}-{n}.mp4'
        qp0=20
        for attempt in range(6):
         for qp in range(qp0,42):
             p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','yuv420p','-s','720x720','-framerate','30','-color_range','tv','-colorspace','bt709','-i','-','-an','-c:v','libx264','-preset','slow','-qp',str(qp),'-x264-params','keyint=900:min-keyint=1:scenecut=0:ipratio=1.0:aq-mode=0:mbtree=0:chroma-qp-offset=-6:psy=0','-force_key_frames','expr:'+'+'.join(f'eq(n,{k})' for k in keys),'-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart',out],stdin=subprocess.PIPE)
             for x in parts: p.stdin.write(x.tobytes())
             for k in tail: p.stdin.write(s[k].tobytes())
             p.stdin.close();assert p.wait()==0
             if os.path.getsize(out)<=1_490_000: break
         edge=0;cnt=0;first=lastf=None;pp=subprocess.Popen(['ffmpeg','-loglevel','error','-i',out,'-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE)
         while len(bb:=pp.stdout.read(S2))==S2:
             fr=np.frombuffer(bb,'u1');Y=fr[:518400].reshape(720,720);U=fr[518400:648000].reshape(360,360);V_=fr[648000:].reshape(360,360)
             for pl,bgv,w in((Y,bg[0],2),(U,bg[1],1),(V_,bg[2],1)):
                 if not((pl[:w]==bgv).all() and (pl[-w:]==bgv).all() and (pl[:,:w]==bgv).all() and (pl[:,-w:]==bgv).all()): edge+=1
             first=bb if first is None else first;lastf=bb;cnt+=1
         pp.wait()
         if edge==0: break
         qp0=qp+1
        st=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type,width,height,r_frame_rate','-of','csv=p=0',out],capture_output=True,text=True).stdout.split()
        dur_=cnt/30;c={'size':os.path.getsize(out)<=1_500_000,'streams':st==['video,720,720,30/1'],'len':20<=dur_<=30.001,'loop':(first==lastf and cnt==N),'edge':int(edge)==0};info[n]=(os.path.getsize(out)//1000,qp,round(dur_,2));ok&=all(c.values())
        if not all(c.values()): print(slug,n,'FAIL',{k:x for k,x in c.items() if not x},'edge',int(edge),info[n])
    end=N/30;json.dump({'setup':[0,round(t1,2)],'execution':[round(t1,2),round(t2,2)],'watch':[round(t2,2),round(end,2)]},open(f'v2/{slug}.json','w'))
    au=f'v2/{slug}.m4a'
    if slug not in NOAUDIO:
        ins=[];fl='';pos=(('s',.35,t1),('e',t1+.3,t2),('w',t2+.35,end))
        for j_,(k,at,lim) in enumerate(pos):
            if at+sf.info(f'voice/{slug}_{k}.wav').duration>lim+.02: print(slug,'FAIL voice longer than section',k);ok=False
            ins+=['-i',f'voice/{slug}_{k}.wav'];fl+=f'[{j_}]aresample=48000,adelay={int(at*1000)}[a{j_}];'
        subprocess.run(['ffmpeg','-y','-loglevel','error',*ins,'-filter_complex',fl+f'[a0][a1][a2]amix=3:normalize=0,apad,atrim=0:{end:.4f}',f'tmpv/{slug}.wav'],check=True)
        m=subprocess.run(['ffmpeg','-hide_banner','-i',f'tmpv/{slug}.wav','-af','loudnorm=I=-16:TP=-2.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True).stderr;m=json.loads(m[m.rindex('{'):m.rindex('}')+1])
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'tmpv/{slug}.wav','-af',f"loudnorm=I=-16:TP=-2.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}",'-ac','1','-ar','48000','-c:a','aac','-b:a','64k','-t',f'{end:.4f}','-movflags','+faststart',au],check=True)
        d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',au],capture_output=True,text=True).stdout);info['audio']=(os.path.getsize(au)//1000,round(d,2))
        if os.path.getsize(au)>250_000 or abs(d-end)>.06: print(slug,'FAIL audio',info['audio'],end);ok=False
    elif os.path.exists(au): os.remove(au)
    print(slug,'OK' if ok else 'FAIL',info);
    if ok: open(f'v2/.{slug}.ok','w').close()
    return ok
def make(b,slug):
    o=dur(slug);segs={'s':round(o['setup']*30),'a':150,'m':round(o['mistake']*30)};segs.update({} if os.path.exists(f'loops/{slug}-light.mp4') and os.path.exists(f'loops/{slug}-dark.mp4') else {'l':156});todo=[q for q in segs if os.environ.get('REDO') or not all(os.path.exists(f'tmpv/{slug}_{q}_{n}.mp4') for n in ('dark','light'))]
    if todo:
        g=openv(b,slug);g.evaluate('o=>vinit(o)',o)
        for q in todo:
            with tempfile.TemporaryDirectory(dir='.') as d:
                seen={}
                for i in range(segs[q]):
                    k=g.evaluate(f"vkey('{q}',{i})")
                    if k in seen:
                        for n in('dark','light'): os.link(f'{d}/{n}_{seen[k]:04d}.png',f'{d}/{n}_{i:04d}.png')
                    else:
                        seen[k]=i
                        for n,u in zip(('dark','light'),g.evaluate(f"vshot('{q}',{i})")): open(f'{d}/{n}_{i:04d}.png','wb').write(D(u))
                for n in('dark','light'): seg_encode(d,n,f'tmpv/{slug}_{q}_{n}.mp4',segs[q])
        g.close()
    return finish(slug,o)
NOAUDIO=set(json.load(open('/home/claude/w/noaudio.json'))) if os.path.exists('/home/claude/w/noaudio.json') else set()
os.makedirs('/home/claude/w/v2',exist_ok=True)
if __name__=='__main__':
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for slug in slugs:
        try:
            if mode=='make': make(b,slug);continue
            g=openv(b,slug);g.evaluate('o=>vinit(o)',{'setup':5,'mistake':6});print(slug,'reach miss',g.evaluate('vmiss()'));fs=[]
            for j,(q,t) in enumerate((('s',0),('s',1.9),('s',3.0),('s',4.9),('a',0),('a',2.0),('m',.75),('m',3.0))):
                f=f'chk/_v{os.getpid()}{j}.png';open(f,'wb').write(D(g.evaluate(f"vshot('{q}',{int(t*30)},['dark'])")[0]));fs.append(f)
            subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]scale=480:-1[a{i}];' for i in range(8))+'[a0][a1][a2][a3]hstack=4[t];[a4][a5][a6][a7]hstack=4[u];[t][u]vstack',f'chk/v_{slug}.png'],check=True);[os.remove(f) for f in fs];g.close()
        except Exception as e: print(slug,'FAILED',str(e)[:900])
