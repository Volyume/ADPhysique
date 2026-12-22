s=open('scene.js').read()
def r(a,b):
    global s
    assert a in s,a[:80]; s=s.replace(a,b)
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
r("W=1080,H=1350","W=1080,H=1080")
r("import * as THREE","const TH={dark:{bg:'#262623',amber:'#F5A623',red:'#E5484D',exp:.86,rim:1,env:.32,sh:.42},light:{bg:'#F4F5F5',amber:'#B06F00',red:'#E5484D',exp:.80,rim:.25,env:.42,sh:.30}};\nimport * as THREE")
r("const l=new THREE.DirectionalLight(c,i);","const l=new THREE.DirectionalLight(c,i);if(z<0)rims.push([l,i]);")
r("for(const [x,y,z,i,c] of","const rims=[];for(const [x,y,z,i,c] of")
# floor: contact shadow only
cut("// floor:","// ---------- body","""const fc=document.createElement('canvas');fc.width=fc.height=1024;const floorMat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,24),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=.01;scene.add(floor);
function contact(rects){const c=fc.getContext('2d');c.clearRect(0,0,1024,1024);const S=1024/24;for(const [bl,a] of [[26,.35],[9,.6]]){c.filter=`blur(${bl}px)`;c.fillStyle=`rgba(0,0,0,${a})`;for(const [X,Z,w,d] of rects){c.beginPath();c.roundRect((X-w/2+12)*S,(Z-d/2+12)*S,w*S,d*S,10);c.fill()}}floorMat.map=new THREE.CanvasTexture(fc);floorMat.needsUpdate=true}
""")
# materials: exact highlight colours, vest
r("const uni={act:{value:0},trap:{value:0}};","const uni={act:{value:0},trap:{value:0},amb:{value:new THREE.Vector3()},red:{value:new THREE.Vector3()}};")
r("float shoe(vec3 p)","""float vest(vec3 p){float x=abs(p.x),y=p.y;float xm=y<4.75?2.45:mix(1.98,1.46,smoothstep(4.75,5.9,y));float bk=smoothstep(.25,-.05,p.z);float ny=mix(5.35,6.05,bk)+pow(clamp(x/.98,0.,1.4),3.2)*mix(1.25,.75,bk);
 return smoothstep(1.9,1.94,y)*smoothstep(xm+.025,xm-.025,x)*smoothstep(ny+.03,ny-.03,y);}
float shoe(vec3 p)""")
r("uAct:uni.act,uTrap:uni.trap","uAct:uni.act,uTrap:uni.trap,uAmb:uni.amb,uRed:uni.red")
r("uniform float uAct,uTrap;","uniform float uAct,uTrap;uniform vec3 uAmb,uRed;")
cut("diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.90","diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014","float mV=vest(vR)*(1.-mH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.072,.066),mV);\n  ")
r("roughnessFactor=mix(roughnessFactor,.88,max(mH,mF));')","roughnessFactor=mix(roughnessFactor,.88,max(max(mH,mF),mV));')")
cut(" .replace('#include <emissivemap_fragment>'","};\nconst body=",""" .replace('#include <dithering_fragment>',`#include <dithering_fragment>
  {float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);float base=max(dot(diffuseColor.rgb,vec3(.3333)),.004);
   float lit=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3333))/base;float sd=mix(.74,1.,smoothstep(.05,.62,lit))*mix(.86,1.,smoothstep(.1,.6,nv));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,uAmb*sd,mS*uAct);gl_FragColor.rgb=mix(gl_FragColor.rgb,uRed*sd,mT);}`);""")
r("float x=abs(p.x);return smoothstep(-1.52","float x=abs(p.x);return smoothstep(-1.52")
# eyes open
r("new THREE.MeshStandardMaterial({color:'#8f8a80',roughness:.4})","eyeMat")
r("const body=await skin","const eyeMat=new THREE.MeshStandardMaterial({color:'#b9b4aa',roughness:.35});eyeMat.onBeforeCompile=s=>{s.vertexShader='attribute vec3 rest;varying vec3 vR;\\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nvR=rest;');s.fragmentShader='varying vec3 vR;\\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\\nfloat ir=length(vec2(abs(vR.x)-EX,vR.y-EY));diffuseColor.rgb=mix(vec3(.035,.032,.03),diffuseColor.rgb,smoothstep(.052,.062,ir));'.replace('EX',window.EYE[0]).replace('EY',window.EYE[1]))};\nconst body=await skin")
# pose: exact contact by two-bone IK
r("loc.spine05=rot(V(1,0,0),-3);","loc.spine05=rot(V(1,0,0),-3+(p.fwd||0));")
r("loc.head=rot(V(1,0,0),2+","loc.head=rot(V(1,0,0),2-(p.fwd||0)*.55+")
cut(" const piv=V(PIV.x*s"," const Ru=map(",""" const piv=V(PIV.x*s,PIV.y,PIV.z),E=piv.clone().addScaledVector(u,LUP),fn=mir(V(0,0,1)).addScaledVector(u,.06).normalize(),LF=f0.length(),Wt=E.clone().addScaledVector(fn,LF);
 const S=b.p.clone(),hint=E.clone();if(p.tuck)hint.add(V(-s*1.15*p.tuck,-.5*p.tuck,-.9*p.tuck));
 const v=Wt.clone().sub(S),D0=Math.min(v.length(),LUP+LF-.02),vn=v.clone().normalize(),ca=(LUP*LUP+D0*D0-LF*LF)/(2*LUP*D0),pole=hint.sub(S);pole.addScaledVector(vn,-pole.dot(vn)).normalize();
 const El=S.clone().addScaledVector(vn,ca*LUP).addScaledVector(pole,Math.sqrt(Math.max(0,1-ca*ca))*LUP),d=El.clone().sub(S),f=Wt.clone().sub(El).normalize(),h=d.clone().cross(f);window.slip=Math.max(window.slip||0,p.tuck?0:El.distanceTo(E));window.reach=Math.max(window.reach||0,v.length()-D0);
""")
r("k=d.clone().normalize().negate();","k=u.clone().negate();")
r("Rh=map(f0,k0,f,k)","Rh=map(f0,k0,fn,k)")
r("V(1.05,2.4,.2)","V(1.05,2.4,.2)");r("new THREE.MeshStandardMaterial({color:C.amber,roughness:.4})","chrome")
r("[padMat,seatMat,backMat].forEach(m=>{m.emissive=new THREE.Color(C.amber);m.emissiveIntensity=0});","")
r("padMat.emissiveIntensity=(p.glowPads||0)*.55;backMat.emissiveIntensity=(p.glowBack||0)*.4;","")
i=s.index("// ---------- 2D"); s=s[:i]+r'''
contact([[0,-1.3,1.0,9.2],[0,-4.55,6.2,.9],[0,2.7,3.4,.8],[0,TZ,3.9,.8],...[1,-1].map(k=>{const b=B[bi[k>0?'foot.L':'foot.R']];return [b.p.x+.05*k,b.p.z+.75,1.05,2.6]})]);
const cv=document.getElementById('c');cv.width=W;cv.height=H;const x=cv.getContext('2d');
const LO=9,HI=88,UP=1.5,HOLD=.4,DN=2.7;
const easeDown=t=>{const a=.2;return t<a?t*t/(2*a)/(1-a):t>1-a?1-(1-t)*(1-t)/(2*a)/(1-a):(t-a/2)/(1-a)};
const rep=(t,hold=HOLD)=>t<=0?0:t<UP?ss(0,UP,t):t<UP+hold?1:t<UP+hold+DN?1-easeDown((t-UP-hold)/DN):0;
const st=r=>({theta:lerp(LO,HI,r),act:lerp(.82,1,r)});
const S=window.TL;
function state(t){ // full video
 if(t<S.r1){const k=ss(S.lean0,S.lean1,t);return {p:{theta:LO,act:.82,fwd:19*(1-k),tuck:1-ss(S.lean0+.45,S.lean1+.35,t)},c:'side'}}
 if(t<S.r2)return {p:st(rep(t-S.r1-.25)),c:'front',arc:ss(S.r1+.2,S.r1+.5,t)*(1-ss(S.r2-.45,S.r2-.15,t))};
 if(t<S.w)return {p:st(rep(t-S.r2-.25)),c:'left'};
 const r=rep(t-S.w-.3,S.whold),th=lerp(LO,80,r),sh=ss(24,74,th);return {p:{theta:th,act:lerp(.9,.4,sh),shrug:20*sh,trap:ss(.25,.8,sh)},c:'high'}}
const loopState=t=>({p:st(rep(t-.2)),c:'hero'});
const dirs={hero:[14.5,4.3,37.5],front:[0,2.2,39],left:[-19,3.6,34],side:[27,4.2,24],high:[-6,13,31]};
const cams={};
function place(c,dist){const d=V(...dirs[c.n]).normalize();cam.position.copy(c.t).addScaledVector(d,dist);cam.up.set(0,1,0);cam.lookAt(c.t);cam.updateMatrixWorld();cam.updateProjectionMatrix()}
function bounds(){let a=[9,9,-9,-9];const v=V();scene.traverse(o=>{if(!o.isMesh||o===floor)return;const p=o.geometry.attributes.position,st=o===body.m?7:1;for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(cam);a[0]=Math.min(a[0],v.x);a[1]=Math.min(a[1],v.y);a[2]=Math.max(a[2],v.x);a[3]=Math.max(a[3],v.y)}});return a}
const POS={side:[{theta:LO,fwd:19,tuck:1},{theta:LO}],high:[{theta:LO},{theta:80,shrug:20},{theta:55}]};
function measure(c){let a=[9,9,-9,-9];for(const p of POS[c.n]||[{theta:LO},{theta:45},{theta:HI}]){setState({act:1,...p});scene.updateMatrixWorld(true);place(c,c.d);const b=bounds();a=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]}return a}
cam.aspect=1;for(const n in dirs){const c=cams[n]={n,t:V(0,7.2,0),d:38};for(let i=0;i<5;i++){const a=measure(c),hw=(a[2]-a[0])/2,hh=(a[3]-a[1])/2,m=Math.max(hw,hh),k=Math.tan(13*D)*c.d;const R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);c.t.addScaledVector(R,(a[0]+a[2])/2*k).addScaledVector(U,(a[1]+a[3])/2*k);c.d*=lerp(1,m/.865,.95)}}
const DM=Math.max(...Object.values(cams).map(c=>c.d));for(const c of Object.values(cams))c.d=DM; // one distance, so the figure is one size in every shot
window.report=()=>{const o={DM};for(const n in cams)o[n]=measure(cams[n]).map(v=>+v.toFixed(3));o.slip_mm=+(window.slip*100).toFixed(1);o.reach_mm=+(window.reach*100).toFixed(1);return o};
const hex=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255].map(v=>v/255)};
function theme(n){const T=TH[n];scene.background=new THREE.Color(T.bg);ren.toneMappingExposure=T.exp;scene.environmentIntensity=T.env;rims.forEach(([l,i])=>l.intensity=i*T.rim);floorMat.opacity=T.sh;uni.amb.value.set(...hex(T.amber));uni.red.value.set(...hex(T.red))}
const pr=v=>{const q=v.clone().project(cam);return [(q.x+1)/2*W,(1-q.y)/2*H]};
function paint(q,n){theme(n);ren.render(scene,cam);x.globalAlpha=1;x.drawImage(ren.domElement,0,0);
 if(q.arc>0){x.globalAlpha=q.arc;x.strokeStyle=TH[n].amber;x.lineWidth=7;x.lineCap='round';if(q.p.theta>LO+.6)for(const s of [1,-1]){x.beginPath();for(let k=0;k<=48;k++){const th=lerp(LO,q.p.theta,k/48)*D,w=pr(V(s*(PIV.x+3.95*Math.sin(th)),PIV.y-3.95*Math.cos(th),PIV.z));k?x.lineTo(...w):x.moveTo(...w)}x.stroke()}x.globalAlpha=1}}
let last='',res;
window.shot=(t,loop)=>{const q=loop?loopState(t):state(t),key=JSON.stringify(q);if(key===last)return res;last=key;setState(q.p);scene.updateMatrixWorld(true);place(cams[q.c],DM);res=['dark','light'].map(n=>{paint(q,n);return cv.toDataURL('image/png')});return res};
window.dbg=(p,dir,tgt,dist,n)=>{setState({act:1,...p});scene.updateMatrixWorld(true);dirs.x=dir;place({n:'x',t:V(...tgt)},dist);paint({p},n);last='';return cv.toDataURL('image/jpeg',.92)};
window.ready=1;
'''
open('scene2.js','w').write(s)
import json,numpy as np,sys
e=np.fromfile('eyes.pos','f4').reshape(-1,3); e=e[e[:,0]>0]; f=e[e[:,2].argmax()]; print('eye',e.min(0),e.max(0),f)
S=json.load(open('t2.json'))
open('index2.html','w').write('<!doctype html><link rel=icon href="data:,"><canvas id=c></canvas><script type=importmap>{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script>window.TL='+json.dumps(S)+f';window.EYE=["{f[0]:.4f}","{(e[:,1].min()+e[:,1].max())/2:.4f}"]</script><script type=module src=scene2.js></script>')
s=open('scene2.js').read()
r("color:'#4b4a46',roughness:.42,metalness:.55","color:'#454440',roughness:.72,metalness:.25")
r("color:'#3a3935',roughness:.55,metalness:.4","color:'#3a3935',roughness:.8,metalness:.15")
r("color:'#2f2e2b',roughness:.5,metalness:.4","color:'#2f2e2b',roughness:.65,metalness:.25")
r("color:'#b9b4aa',roughness:.35","color:'#8d867b',roughness:.5")
r("vec3(.035,.032,.03),diffuseColor.rgb,smoothstep(.052,.062,ir)","vec3(.06,.056,.05),diffuseColor.rgb,smoothstep(.055,.07,ir)")
r("high:[-6,13,31]","high:[-7,8.5,34]")
r("contact([[0,-1.3","window.slip=window.reach=0;contact([[0,-1.3")
open('scene2.js','w').write(s)
r("lerp(-5,6,clamp(p.theta/90))","lerp(-1.5,3.5,clamp(p.theta/90))")
r("shrug:20*sh","shrug:17*sh")
open('scene2.js','w').write(s)

s=s.replace("dark:{bg:'#262623'","dark:{bg:'#262623'")
s=s.replace("light:{bg:'#F4F5F5'","light:{bg:'#F4F5F5'")
r("roughness:.62,metalness:0","roughness:.95,metalness:0,envMapIntensity:.7")
r("roughness:.72,metalness:.25","roughness:.93,metalness:.1")
r("roughness:.8,metalness:.15","roughness:.95,metalness:.05")
s=s.replace("new THREE.MeshStandardMaterial({color:'#34332f'","new THREE.MeshPhysicalMaterial({specularIntensity:.35,color:'#34332f'").replace("new THREE.MeshStandardMaterial({color:'#454440'","new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#454440'").replace("new THREE.MeshStandardMaterial({color:'#3a3935'","new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#3a3935'")
open('scene2.js','w').write(s)
s=s.replace("'#454440'","'#605d56'").replace("'#3a3935'","'#504d47'").replace("'#34332f'","'#423f3a'").replace("'#2f2e2b'","'#3b3934'")
open('scene2.js','w').write(s)
r("const loopState=t=>({p:st(rep(t-.2)),c:'hero'});","const loopState=t=>{const r=rep(t-.1);return {p:{theta:lerp(LO,HI,r),act:lerp(.94,1,r)},c:'hero'}};")
r("for(const c of Object.values(cams))c.d=DM;","for(const c of Object.values(cams))c.d=c.n==='hero'?c.d*.99:DM;")
r("place(cams[q.c],DM);","place(cams[q.c],cams[q.c].d);")
r("float sd=mix(.74,1.,smoothstep(.05,.62,lit))*mix(.86,1.,","float sd=mix(.84,1.,smoothstep(.05,.5,lit))*mix(.92,1.,")
open('scene2.js','w').write(s)
