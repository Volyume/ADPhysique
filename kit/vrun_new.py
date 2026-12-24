"""python3 vrun.py check slug..  -> chk/v_slug.png (setup start/mid/end, first-rep angle start/end, mistake start/mid/peak)
python3 vrun.py make slug..   -> video/slug-dark.mp4, video/slug-light.mp4 (with narration) and video/slug.json"""
import sys,os,json,subprocess,shutil,re,csv,time,tempfile
sys.path.insert(0,'/home/claude/w');mode,slugs=sys.argv[1],sys.argv[2:];sys.argv=['run.py','none']
exec(open('/home/claude/w/run.py').read().split('with sync_playwright')[0])
import soundfile as sf
def dur(s):
    """segment lengths so that no silence is longer than 2 s, including where the video repeats"""
    n=lambda k:sf.info(f'voice/{s}_{k}.wav').duration if os.path.exists(f'voice/{s}_{k}.wav') else 5.0
    S,E_,W=n('s'),n('e'),n('w');g=dict(a0=.4,a1=.6,b0=1.0,b1=1.2,c0=.5,c1=1.55)
    tot=lambda:S+E_+W+sum(g.values())
    def grow(ks,need):
        for k,mx in ks:
            d=min(max(0,need),mx-g[k]);g[k]+=d;need-=d
        return need
    grow([('b1',1.45),('b0',1.35)],6.6-(g['b0']+E_+g['b1']));grow([('c0',.5)],0)
    grow([('a1',.62),('b0',1.36),('b1',1.45)],18.05-tot())
    f=lambda x:round(x*30)/30
    o={'s':f(g['a0']+S+g['a1'])};Le=f(g['b0']+E_+g['b1']);Lw=f(g['c0']+W+g['c1']);o['a']=f(Le/2);o['l']=round(Le-o['a'],6);o['m']=f(Lw-1.0);o['b']=1.0
    o['mot']=round(max(1.6,min(3.2,o['s']*.55)),3);o['at']=[g['a0'],o['s']+g['b0'],o['s']+Le+g['c0']];o['v']=[S,E_,W];return o
def openv(b,slug):
    open(f'v_{slug}.html','w').write('<!doctype html><link rel=icon href="data:,"><canvas id=c></canvas><script type=importmap>{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script>window.EYE='+EYE+f';window.SIDE={SIDES.get(slug,0)}</script><script type=module src="v/ex/{slug}.js"></script>')
    g=b.new_page();g.on('console',lambda m:print(slug,'C',m.text[:500]) if m.type=='error' else None);g.on('pageerror',lambda e:print(slug,'E',str(e)[:700]))
    g.goto(f'http://127.0.0.1:{shoot.srv.server_port}/v_{slug}.html');g.wait_for_function('window.ready',timeout=90000);os.remove(f'v_{slug}.html');return g
def seg_encode(d,n,o,N):
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',f'{d}/{n}_%04d.png','-vf',VF,'-an','-c:v','libx264','-preset','veryfast','-qp','11','-x264-params','keyint=600:min-keyint=1:scenecut=0:ipratio=1.0:pbratio=1.0:aq-mode=0:mbtree=0','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',o],check=True)
S2=720*720*3//2
def rd(f): 
    a=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE).stdout,'u1');return a.reshape(-1,S2)
def close_loop(out):
    """add the video's own first frame (a stand-alone key frame) again as its last frame, without encoding"""
    a,b,l=out+'.a.mp4',out+'.b.mp4',out+'.txt';os.replace(out,a);r=['ffmpeg','-y','-loglevel','error']
    subprocess.run([*r,'-i',a,'-frames:v','1','-c','copy',b],check=True);open(l,'w').write(''.join(f"file '{os.path.abspath(x)}'\n" for x in (a,b)))
    subprocess.run([*r,'-f','concat','-safe','0','-i',l,'-c','copy','-video_track_timescale','15360','-movflags','+faststart',out],check=True)
    for x in (a,b,l): os.remove(x)
def finish(slug,o):
    """assemble v2 files from the segments and check them against the spec"""
    t1=o['s'];t2=t1+o['a']+o['l'];ok=True;info={}
    for n,bg in(('dark',(48,127,128)),('light',(226,128,128))):
        s,a,lp,m=[rd(f'tmpv/{slug}_{q}_{n}.mp4') for q in 'salm']
        def clean(x):
            # nothing is ever drawn in the outer 36 px except the soft end of a floor shadow: fade that to the exact background
            x=x.copy()
            for off,sz,bv,k_ in((0,720,bg[0],1),(518400,360,bg[1],2),(648000,360,bg[2],2)):
                p_=x[:,off:off+sz*sz].reshape(-1,sz,sz);n_=36//k_;r_=np.clip((np.arange(n_)*k_-14)/20,0,1)
                for t_ in range(n_):
                    for sl in ((slice(None),t_),(slice(None),sz-1-t_),(slice(None),slice(None),t_),(slice(None),slice(None),sz-1-t_)):
                        q_=p_[sl]
                        if r_[t_]==0: q_[...]=bv
                        elif (q_!=bv).any(): q_[...]=np.round(bv+(q_.astype('f4')-bv)*r_[t_])
            return x
        s,a,m,lp=clean(s),clean(a),clean(m),clean(lp)
        top=min(len(s)-1,int(round((.3+o['mot'])*30)));ez=lambda u:u*u*(3-2*u);tail=[int(round(top*(1-ez(min(1,k/25))))) for k in range(30)]
        parts=[s,a,lp,m];cuts=[0]
        for x in parts: cuts.append(cuts[-1]+len(x))
        N=cuts[-1]+len(tail);keys=cuts+[N-1];out=f'v2/{slug}-{n}.mp4'
        qp0=20
        heavy=False
        for attempt,(qp0,ps) in enumerate(((20,''),(20,':no-fast-pskip=1:no-dct-decimate=1'),(17,':no-fast-pskip=1:no-dct-decimate=1'),(14,':no-fast-pskip=1:no-dct-decimate=1'),(19,':no-fast-pskip=1:no-dct-decimate=1:no-deblock=1'),(18,':no-fast-pskip=1:no-dct-decimate=1:deadzone-inter=6:deadzone-intra=4'),(16,':no-fast-pskip=1:no-dct-decimate=1:subme=8'),(23,''),(26,''))):
         if heavy and attempt>3: break
         # a lot of moving fine detail (fans, wheels, chains): adaptive quantiser keeps the flat background exact at small sizes. qcomp=1 keeps first and last frame identical
         for qp in ((20+attempt,22,23.5,25,26.5,28,29.5,31,32.5,34,36) if heavy else range(qp0,42)):
             if not heavy and qp>25: heavy=True;break
             q_a=['-crf',str(qp)] if heavy else ['-qp',str(qp)];aq=':aq-mode=1:aq-strength=1.3:qcomp=1.0:no-fast-pskip=1:no-dct-decimate=1' if heavy else ':aq-mode=0'+ps
             p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','yuv420p','-s','720x720','-framerate','30','-color_range','tv','-colorspace','bt709','-i','-','-an','-c:v','libx264','-preset','slow',*q_a,'-x264-params','keyint=900:min-keyint=1:scenecut=0:ipratio=1.0:mbtree=0:chroma-qp-offset=-6:psy=0'+aq,'-force_key_frames','expr:'+'+'.join(f'eq(n,{k})' for k in keys),'-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart',out],stdin=subprocess.PIPE)
             for x in parts: p.stdin.write(x.tobytes())
             for k in (tail[:-1] if heavy else tail): p.stdin.write(s[k].tobytes())
             p.stdin.close();assert p.wait()==0
             if heavy: close_loop(out)
             if os.path.getsize(out)<=1_490_000: break
         if heavy and qp>25 and os.path.getsize(out)>1_490_000 and q_a[0]=='-qp': continue
         edge=0;cnt=0;first=lastf=None;pp=subprocess.Popen(['ffmpeg','-loglevel','error','-i',out,'-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE)
         while len(bb:=pp.stdout.read(S2))==S2:
             fr=np.frombuffer(bb,'u1');Y=fr[:518400].reshape(720,720);U=fr[518400:648000].reshape(360,360);V_=fr[648000:].reshape(360,360)
             for pl,bgv,w in((Y,bg[0],2),(U,bg[1],1),(V_,bg[2],1)):
                 if not((pl[:w]==bgv).all() and (pl[-w:]==bgv).all() and (pl[:,:w]==bgv).all() and (pl[:,-w:]==bgv).all()): edge+=1
             first=bb if first is None else first;lastf=bb;cnt+=1
         pp.wait()
         if edge==0: break
         pass
        st=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type,width,height,r_frame_rate','-of','csv=p=0',out],capture_output=True,text=True).stdout.split()
        dur_=cnt/30;c={'size':os.path.getsize(out)<=1_500_000,'streams':st==['video,720,720,30/1'],'len':17.99<=dur_<=30.001,'loop':(first==lastf and cnt==N),'edge':int(edge)==0};info[n]=(os.path.getsize(out)//1000,qp,round(dur_,2));ok&=all(c.values())
        if not all(c.values()): print(slug,n,'FAIL',{k:x for k,x in c.items() if not x},'edge',int(edge),info[n])
    end=N/30;json.dump({'setup':[0,round(t1,2)],'execution':[round(t1,2),round(t2,2)],'watch':[round(t2,2),round(end,2)]},open(f'v2/{slug}.json','w'))
    au=f'v2/{slug}.m4a'
    if slug not in NOAUDIO:
        ins=[];fl='';ends=[]
        for j_,k in enumerate('sew'):
            at=o['at'][j_];ends.append(at+o['v'][j_]);ins+=['-i',f'voice/{slug}_{k}.wav'];fl+=f'[{j_}]aresample=48000,adelay={int(at*1000)}[a{j_}];'
        gaps=[o['at'][1]-ends[0],o['at'][2]-ends[1],end-ends[2]+o['at'][0]];info['gaps']=[round(x,2) for x in gaps]
        if max(gaps)>2.0 or ends[0]>t1 or ends[1]>t2: print(slug,'FAIL gaps',info['gaps']);ok=False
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
    o=dur(slug);segs={q:round(o[q]*30) for q in 'salm'};todo=[q for q in segs if os.environ.get('REDO') or not all(os.path.exists(f'tmpv/{slug}_{q}_{n}.mp4') for n in ('dark','light'))]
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
  if mode=='check':
    import fcntl;os.environ['LP_NUM_THREADS']='1';_lk=open('/home/claude/w/check.lock','w');fcntl.flock(_lk,fcntl.LOCK_EX)  # one check at a time, rendering needs the rest
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for slug in slugs:
        try:
            if mode=='make': make(b,slug);continue
            g=openv(b,slug);g.evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3});print(slug,'reach miss',g.evaluate('vmiss()'));fs=[]
            for j,(q,t) in enumerate((('s',0),('s',1.8),('s',5.9),('a',1.4),('l',1.4),('m',.9),('m',2.4),('m',4.0))):
                f=f'chk/_v{os.getpid()}{j}.png';open(f,'wb').write(D(g.evaluate(f"vshot('{q}',{int(t*30)},['dark'])")[0]));fs.append(f)
            subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]scale=480:-1[a{i}];' for i in range(8))+'[a0][a1][a2][a3]hstack=4[t];[a4][a5][a6][a7]hstack=4[u];[t][u]vstack',f'chk/v_{slug}.png'],check=True);[os.remove(f) for f in fs];g.close()
        except Exception as e: print(slug,'FAILED',str(e)[:900])
