import {start,pose,V,X,rot,lerp,tower,link,box,add,rod,cyl,pulley,steel,dark,chrome,vinyl,headF,thumb,scene,THREE,win,armMix,plant,handsFwd} from './_f_glutes_core_neck.js';
// four-way style neck machine: pad on a lever hinged level with the neck. dir +1 forehead pad (flexion), -1 pad behind the head (extension)
export function neckMachine(dir){const SY=4.7,HY=SY+.85,P=V(0,HY+6.9,.1),W=1.75,ZT=-6.2;
 add(box(3.2,.6,3.4,.26),vinyl(),V(0,SY-.3,.5));add(box(.9,SY-.6,.9),steel,V(0,(SY-.6)/2+.2,.2));add(box(.8,.42,9.5),steel,V(0,.24,-1.8));add(box(4.2,.42,.8),steel,V(0,.24,2.4));
 add(box(2.7,4.0,.6,.24),vinyl(),V(0,HY+2.1,-1.42));add(box(.7,HY+3,.6),steel,V(0,(HY+3)/2+.2,-2.0));
 const tw=tower({z:ZT,h:15.5,travel:1.3});
 add(box(W*2+3.2,.55,.6),steel,V(0,P.y,ZT+.7));for(const s of [1,-1]){add(box(.36,.45,P.z-ZT-.4),steel,V((W+1.35)*s,P.y,(P.z+ZT)/2+.2));rod(V((W+1.35)*s,P.y,P.z),V(W*s,P.y,P.z),.13,chrome);cyl(.32,.3,dark,scene,V((W+.1)*s,P.y,P.z));
  rod(V(1.0*s,SY-.75,1.0),V(2.35*s,SY-.75,1.0),.14,steel);rod(V(2.35*s,SY-.9,1.0),V(2.35*s,SY+1.65,1.15),.17,dark)}
 const wh=cyl(.6,.16,dark,scene,V(-W-.75,P.y,P.z)),cb=link(.05,dark);cb.set(V(-W-.75,P.y+dir*.6*0+.6,P.z),V(-W-.75,P.y+.6,ZT+.6));pulley(V(-W-.75,P.y+.2,ZT+.75),X,.4);
 {const top=V(0,14.9,ZT+.5);pulley(top,X,.4);link(.05,dark).set(V(-W-.75,P.y+.45,ZT+.75),top)}
 const pad=add(box(1.9,1.25,.6,.26),vinyl()),bar=link(.13,steel),arm=[1,-1].map(()=>link(.16,steel));
 start({primary:'neck',secondary:[],cam:dir>0?[29,6,17]:[29,6,14],cam2:dir>0?[-29,7,14]:[31,7,-13],setup:{cam:dir>0?[29,6,17]:[29,6,14]},fault:{red:dir>0?['shoulders','upper_back']:['lower_back','upper_back','shoulders'],...(dir<0?{cam:[33,6,-4]}:{})},rects:[...tw.rects,[0,-1.8,.8,9.5],[0,2.4,4.2,.8]],update(r,m){const b=m.bad,q=1-m.set;let h;const n=(dir>0?lerp(0,21,r):lerp(0,-19,r))*(1-.75*b),nq=(dir>0?-9:16)*(1-win(q,.45,1));
  pose({pelvis:V(0,HY,dir<0?.75*b:0),pitch:-3-(dir<0?9*b:0),spine:dir>0?34*b:-20*b,clav:{p:dir>0?20*b:-6*b,e:dir>0?4*b:0},neck:n+nq,head:n+nq,arm:(S,s)=>armMix(win(q,.1,.7),handsFwd(HY+1.0,2.2)(S,s),{G:V(2.35*s,SY+1.0,1.1),k:V(0,1,.08),f:V(0,-.25,1),pole:V(.45*s,-.3,-1)},V(.8*s,.3,0)),leg:(H,s)=>plant(q,s,{A:V(1.5*s,.71,3.7),pole:V(.12*s,1,.7)},1.3,.4,[0,.35],[.2,.55])});
  h=headF(n,n);const y=dir>0?8.65:8.55,z=dir>0?1.86:-.74;pad.position.copy(h.p(0,y,z));pad.quaternion.setFromUnitVectors(V(0,0,1),h.d(0,dir>0?.18:0,1).normalize());
  const e=dir*.42;bar.set(h.p(-W,y,z+e),h.p(W,y,z+e));[1,-1].forEach((s,i)=>arm[i].set(V(W*s,P.y,P.z),h.p(W*s,y,z+e)));tw.set(r)}})}
