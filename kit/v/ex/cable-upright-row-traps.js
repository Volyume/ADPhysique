import {start,pose,V,lerp,ss,out,tower,pulley,link,rod,box,add,steel,chrome,dark,vinyl,THREE,scene,slouch,startFault,rot} from './_wN.js';
// low pulley in front, short straight bar, hands close. mistake: hands far apart
const PZ=4.6,PY=1.25,TZ=6.8,tw=tower({z:TZ,h:15,travel:5}),bar=new THREE.Group();scene.add(bar);rod(V(-3.9,0,0),V(3.9,0,0),.14,chrome,bar);for(const s of [1,-1])rod(V(3.9*s,0,0),V(3.98*s,0,0),.2,dark,bar);
const ring=link(.09,steel),cab=link(.06,dark),back=link(.06,dark),P=V(0,PY,PZ-.42);
pulley(V(0,PY,PZ));for(const s of [1,-1]){add(box(.14,1.1,1.0,.05),steel,V(.28*s,PY,PZ+.25));add(box(.4,.5,3.2),steel,V(1.5*s,.26,PZ+.4))}add(box(1.6,.7,.5),steel,V(0,PY,PZ+.95));add(box(.7,.5,1.4),steel,V(0,PY,PZ+1.7));add(box(3.4,.5,.5),steel,V(0,.26,PZ-1.1));let L0=null;
start({primary:'traps',secondary:['side_delts','biceps'],cam:[20,9,-28],cam2:[-29,7,14],setup:{cam:[30,6,15]},fault:{red:['shoulders'],cam:[-18,10,-29],phase:startFault},rects:[...tw.rects,[0,PZ+.4,3.4,3.2]],update(r,m){const b=m.bad,q=1-m.set,sl=slouch(q),gx=lerp(.95,3.1,b);let G;
 pose({pelvis:V(0,8.55,0),pitch:lerp(4,0,r)+sl.pitch,spine:sl.spine,neck:sl.neck,head:sl.head,clav:{e:lerp(-4,17,ss(.25,1,r))-9*b*r,p:lerp(4,-3,r)+sl.p*.5},leg:(h,s)=>({A:V(1.35*s,.71,0),pole:V(.12*s,0,1),foot:rot(V(0,1,0),6*s)}),
  arm:(S,s)=>{const y0=S.y-Math.sqrt(5.98**2-(gx-2.17)**2-1.2),y1=S.y-lerp(1.6,2.1,b);G=V(0,lerp(y0,y1,r),lerp(1.45,1.75,Math.sin(Math.PI*r/2)));return {G:V(gx*s,G.y,G.z),k:V(-s,0,0),pole:V(s,lerp(.1,.55,r),lerp(-.8,-.05,r))}}});
 bar.position.copy(G);const d=P.clone().sub(G),l=d.length(),a=G.clone().addScaledVector(d.normalize(),.9);ring.set(G,a);cab.set(a,P);back.set(V(0,PY-.4,PZ),V(0,PY-.4,TZ));if(r===0&&m.set===1&&!b)L0=l;tw.set(((L0??l)<l?l-L0:0)/5)}});
