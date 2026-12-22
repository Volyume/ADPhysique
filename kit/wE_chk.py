"""python3 wE_chk.py id '[["l",1.4],["m",2.4,[dx,dy,dz],zoom,[tx,ty,tz]],...]' [out]  extra views (worker wE). seg, seconds, camera direction, zoom, target. Prints floor depth"""
import sys,json;A=sys.argv[:];sys.argv=['vrun.py','none']
exec(open('/home/claude/w/vrun.py').read().split("if __name__=='__main__'")[0]);os.nice(8)
JS="""([seg,t,dir,zoom,tgt])=>{vshot(seg,Math.round(t*30),['dark']);const D=window.DBG;if(dir){const c=D.cam,T=c.position.clone(),f=c.position.clone().set(0,0,-1).applyQuaternion(c.quaternion);let d=window._d||30;const t0=T.clone().addScaledVector(f,d);if(tgt)t0.set(...tgt);const v=T.clone().set(...dir).normalize();c.position.copy(t0).addScaledVector(v,d/(zoom||1)*(tgt?1.0:1));c.lookAt(t0);c.updateMatrixWorld();c.updateProjectionMatrix();D.paint('dark')}return document.getElementById('c').toDataURL('image/png')}"""
FL="""()=>{const D=window.DBG,r={};for(const [s,ts] of [['s',[0,1,1.5,2,2.6]],['a',[.6,1.2,1.7,2.4,3]],['l',[.6,1.2,1.7,2.4,3]],['m',[.6,1.2,1.8,2.4,3,3.6,4.6]]])for(const t of ts){const q=vstate(s,t);vshot(s,Math.round(t*30),['dark']);D.scene.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes;const sh=o.material.vertexColors&&a.color,bd=a.rest&&a.rest.count>3000;if(!sh&&!bd)return;const P=a.position.array;let m=9,at=null;const v=o.position.clone();for(let i=0;i<P.length;i+=3){if(bd&&a.rest.array[i+1]<-7.4)continue;v.set(P[i],P[i+1],P[i+2]);if(sh)v.applyMatrix4(o.matrixWorld);if(v.y<m){m=v.y;at=[v.x,v.y,v.z].map(z=>+z.toFixed(1))}}if(m<-.06)r[s+t+(sh?' shoe':' body')]=at})}return r}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    slug=A[1];g=openv(b,slug);g.evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3});print(slug,g.evaluate('vmiss()'));V_=json.loads(A[2]);fs=[]
    if os.environ.get('FLOOR'): print('below floor',g.evaluate(FL))
    for j,v in enumerate(V_):
        f=f'/tmp/_wE{os.getpid()}{j}.png';open(f,'wb').write(D(g.evaluate(JS,(v+[None]*5)[:5])));fs.append(f)
    n=len(fs);o=A[3] if len(A)>3 else f'chk/wE_{slug}.png'
    if n: subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]scale=640:-1[a{i}];' for i in range(n))+''.join(f'[a{i}]' for i in range(n))+(f'xstack=inputs={n}:fill=black:layout='+'|'.join(f'{(i%3)*640}_{(i//3)*640}' for i in range(n)) if n>1 else 'null'),o],check=True)
