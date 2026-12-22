import {start,pose,V,D,lerp,rot,ss,rod,add,box,steel,dark,chrome,vinyl,THREE,scene,tower,pulley,link,B,bi,chestF,win,armMix,handsFwd,cyl,legMix,bx} from './_wD3.js';
const SY=4.7,HY=SY+.85,TY=16.2,Y=V(0,1,0),AZ=-.25;
// fixed frame: seat, knee pads, rear column with an overhead arm that carries the turning yoke
add(box(3.0,.6,3.2,.26),vinyl(),V(0,SY-.3,.35));bx(.9,SY-.6,.9,steel,0,(SY-.6)/2+.2,.1);bx(.8,.42,8.6,steel,0,.24,-.6);bx(5.8,.42,.7,steel,0,.24,1.0);
for(const s of [1,-1]){const p=add(box(.5,1.5,1.7,.2),vinyl(),V(2.45*s,SY+.75,2.6));rod(V(2.75*s,SY+.5,2.6),V(2.75*s,.4,1.0),.19,steel)}
const tw=tower({z:-5.4,h:TY+.6,travel:2.8});bx(.7,.7,5.6,steel,0,TY+.45,-2.7);const hub=add(new THREE.CylinderGeometry(.75,.75,.45,40),dark,V(0,TY,AZ));
const yk=new THREE.Group();yk.position.set(0,0,AZ);scene.add(yk);const ZF=3.55;
add(new THREE.CylinderGeometry(.5,.5,.5,32),steel,V(0,TY-.4,0),yk);add(box(.5,.45,ZF+.5),steel,V(0,TY-.55,ZF/2),yk);add(box(6.2,.42,.42),steel,V(0,TY-.55,ZF),yk);
const PY=HY+4.35;for(const s of [1,-1]){rod(V(2.95*s,TY-.55,ZF),V(2.95*s,PY-1.0,ZF),.2,steel,yk);rod(V(1.85*s,PY-1.0,ZF),V(1.85*s,PY-.7,ZF),.14,steel,yk)}rod(V(-2.95,PY-1.0,ZF),V(2.95,PY-1.0,ZF),.17,steel,yk);
add(box(2.5,2.3,.75,.3),vinyl(),V(0,PY-.35,ZF-1.75),yk);rod(V(0,PY-1.0,ZF),V(0,PY-.7,ZF-1.5),.22,steel,yk);
for(const s of [1,-1]){rod(V(1.85*s,PY+.65,ZF),V(1.85*s,PY-.75,ZF),.25,dark,yk)}
const f=(a,b,t)=>ss(a,b,t);
start({primary:'abs',secondary:[],cam:[20,8,31],cam2:[-29,12,16],setup:{cam:[20,8,31]},follow:0,fault:{red:['biceps','shoulders'],cam:[13,16,30]},samples:[0,.5,1,-.5,-1],views:[0,1,-1],rects:[...tw.rects,[0,-.6,.8,8.6],[0,1.0,5.8,.7]],
 phase:t=>t<=.1||t>=4.65?0:t<1.2?f(.1,1.2,t):t<1.45?1:t<3.2?1-2*f(1.45,3.2,t):t<3.45?-1:-1+f(3.45,4.65,t),update(r,m){const b=m.bad,q=1-m.set,a=r*(44-16*b),t=r*(44-36*b),hu=win(q,.35,1),R=rot(Y,a);yk.quaternion.copy(R);
 const back=-.55*b*Math.abs(r);
 pose({pelvis:V(0,HY,0),pitch:-1*0+(-5*b*Math.abs(r)),twist:t,spine:8*q,neck:2+8*q,head:2+6*q,clav:{e:-1+7*b*Math.abs(r),p:8},arm:(S,s)=>armMix(hu,handsFwd(HY+1.05,2.2)(S,s),{G:V(1.85*s,PY-.05,ZF).applyQuaternion(R).add(V(0,0,AZ)),k:V(0,1,0),pole:V(s*(.75+.6*b),-1+.6*b,-.25).applyQuaternion(R),curl:1},V(.9*s,0,.3)),
  leg:(h,s)=>legMix(s>0?win(q,.05,.4):win(q,.3,.65),s,{A:V(1.5*s,.71,4.2),pole:V(.1*s,1,.8)},{A:V(1.35*s,.71,3.2),pole:V(.05*s,1,.8)},.4)});tw.set(Math.abs(r)*.9)}});
