import subprocess,numpy as np,os,sys
VF='scale=720:720:out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p'
def enc(slug,n,qp):
    o=f'v720/{slug}-{n}.mp4'
    r=subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',f'fr/{n}_%04d.png','-vf',VF,'-an','-c:v','libx264','-preset','slow','-qp',str(qp),'-x264-params','keyint=600:min-keyint=1:scenecut=0:ipratio=1.0:pbratio=1.0:aq-mode=0:mbtree=0','-force_key_frames','expr:eq(n,0)+eq(n,141)+eq(n,155)','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart',o],capture_output=True,text=True)
    if r.stderr: print(r.stderr[:300])
    b=subprocess.run(['ffmpeg','-loglevel','error','-i',o,'-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE).stdout
    S=720*720;a=np.frombuffer(b,'u1').reshape(-1,S*3//2).astype(int)
    d=[abs(a[i+1]-a[i]).mean() for i in range(len(a)-1)]
    Y=a[:,:S].reshape(-1,720,720);bg=Y[0,3,3];m=(abs(Y-bg)>12).any(0);y=np.where(m.any(1))[0];x=np.where(m.any(0))[0]
    print(n,'qp',qp,os.path.getsize(o)//1000,'KB frames',len(a),'| last==first:',bool((a[0]==a[-1]).all()),'| step at frame 141',round(d[140],3),'before',[round(v,3) for v in d[136:140]],'| max step in rest',round(max(d[141:]),4),'| bg',a[0,0],a[0,S],a[0,S+S//4],'| content h% w%',round((y[-1]-y[0])/7.2,1),round((x[-1]-x[0])/7.2,1))
for n in('dark','light'):
    for qp in (map(int,sys.argv[2:]) ): enc(sys.argv[1],n,qp)
