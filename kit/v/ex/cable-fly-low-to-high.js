import {start,pose,V,lerp,rot,columns,handles,sweep} from './_g_press.js';
import * as VA from './_va.js';
const c=columns({X:8.9,Z:-1.4,py:1.5}),h=handles(c.P),arm=sweep(V(.68,-.72,-.02),V(-.27,.05,.96),5.7);
start({primary:'chest',secondary:[],first:'lift',cam:[11,3,37],cam2:[-26,6,26],setup:{cam:[-26,6,26]},fault:{mode:'redo',red:['knees','quads'],cam:[30,5,23]},follow:0,rects:c.rects,update(r,M){const x=M.bad,j=1-M.set;
 const dp=M.f?Math.sin(Math.PI*Math.min(1,r/.6))**2:0;pose({pelvis:V(0,8.28-1.25*dp+.12*x,-.2-.5*j-.5*dp+.35*x),pitch:lerp(6,5,r)-7*j+15*dp-13*x,spine:5*j-6*x,neck:-2,clav:{e:lerp(-4,6,r),p:lerp(-6,7,r)},arm:(S,s)=>arm(S,s,r,-.25,1-.24*j),
  leg:(q,s)=>s>0?{A:V(1.3,.71,1.7),pole:V(.12,0,1)}:{A:V(-1.35,.98,-2.4),foot:rot(V(0,1,0),-12).multiply(rot(V(1,0,0),10)),pole:V(-.15,0,1)}});
 h();c.set(r)}});
