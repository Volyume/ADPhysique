import {start,pose,V,lerp,rot,kbell,hip,at,dirOf} from './_l_kb.js';
const kb=kbell({r:1.0,hw:.66}),C=V(0,6.05,2.25);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,5,28],cam2:[-31,6,14],setup:{cam:[24,5,28]},fault:{red:['upper_back','lower_back'],cam:[33,6,-6]},update(r,m){const b=m.bad,q=1-m.set;C.set(0,6.05-1.5*q+.25*b,2.25+.45*b-.1*q);
 const H=hip(lerp(1,36,r),lerp(4,98,r));
 pose({pelvis:H,pitch:lerp(2,17,r)+9*b,spine:24*b+14*q,neck:lerp(0,-8,r)+8*b+8*q,clav:{e:0,p:10},
  arm:(S,s)=>({G:at(V(.72*s,C.y-.48,C.z)),f:dirOf(V(-.2*s,.72,.62)),k:dirOf(V(.1*s,.62,-.72)),pole:V(-.5*s,-1,.1),curl:.8}),
  leg:(h,s)=>({A:V(1.95*s,.71,0),pole:V(.7*s,.1,1),foot:rot(V(0,1,0),26*s)})});
 kb.place(at(C),dirOf(V(1,0,0)),dirOf(V(0,-1,0)))}});
