import {start,pose,V,D,lerp,bench,box,add,steel,vinyl,dumbbell,along} from './_g_press.js';
import {tk,headRest} from './_f_glutes_core_neck.js';
// lying across the bench: upper back and head on the pad, hips low
const Y=4.4,ZB=-6.05,W=3.7,db=dumbbell({r:.78,w:.8,h:1.45}),PT=-80,P=V(0,Y+1.12,-5.2).sub(tk(5.0,0,PT)),hr=headRest(P,PT,Y);
add(box(10,.6,W,.26),vinyl(),V(0,Y-.3,ZB));add(box(8.6,.5,.7),steel,V(0,Y-.85,ZB));for(const s of [1,-1]){add(box(.6,Y-1.1,.6),steel,V(3.6*s,(Y-1.1)/2+.3,ZB));add(box(.7,.42,3.8),steel,V(3.6*s,.24,ZB))}
start({primary:'chest',secondary:['back'],first:'lower',cam:[31,12,14],rects:[[3.6,ZB,.7,3.8],[-3.6,ZB,.7,3.8]],update(r){
 const p=lerp(88,168,r)*D,a=V(0,Math.sin(p),Math.cos(p)),k=V(0,-Math.cos(p),Math.sin(p));let S0;
 pose({pelvis:P,pitch:PT,neck:hr.neck,head:hr.head,thumb:{L:0,R:0},clav:{e:lerp(2,14,r),p:lerp(9,2,r)},
  arm:(S,s)=>{S0=V(0,S.y,S.z);return {G:S0.clone().addScaledVector(a,5.55).add(V(.44*s,0,0)),f:V(-.82*s,0,0).addScaledVector(a,.57),k,curl:.22,pole:V(s,0,0).addScaledVector(k,.3)}},
  leg:(H,s)=>({A:V(1.75*s,.71,3.6),pole:V(.2*s,1,.7)})});
 along(db,S0.addScaledVector(a,5.55+.02-.725),a)}});
