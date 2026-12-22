import {start,pose,V,lerp,rot,columns,handles,sweep} from './_g_press.js';
const c=columns({X:8.9,Z:-1.4,py:1.5}),h=handles(c.P),arm=sweep(V(.68,-.72,-.02),V(-.27,.05,.96),5.7);
start({primary:'chest',secondary:[],first:'lift',cam:[11,3,37],rects:c.rects,update(r){
 pose({pelvis:V(0,8.28,-.2),pitch:lerp(6,5,r),neck:-2,clav:{e:lerp(-4,6,r),p:lerp(-6,7,r)},arm:(S,s)=>arm(S,s,r),
  leg:(q,s)=>s>0?{A:V(1.3,.71,1.7),pole:V(.12,0,1)}:{A:V(-1.35,.98,-2.4),foot:rot(V(0,1,0),-12).multiply(rot(V(1,0,0),10)),pole:V(-.15,0,1)}});
 h();c.set(r)}});
