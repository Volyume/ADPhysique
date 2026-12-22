import {start,pose,V,lerp,bench,win,armMix,plant,swingP} from './_f_glutes_core_neck.js';
const bn=bench({y:4.4,z0:1.6,z1:-5.95});
start({primary:'neck',secondary:[],cam:[27,11,9],cam2:[-29,13,-6],setup:{cam:[27,11,9]},fault:{red:['neck'],phase:swingP(3)},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set,u=1-win(q,.05,1);
 pose({pelvis:V(0,5.53,0),pitch:-90+8*u,spine:34*u+9*b*r,neck:lerp(-16,24,r)+30*u+7*b*r-5*b*(1-r),head:lerp(-16,24,r)+26*u+5*b*r-4*b*(1-r),
  arm:(S,s)=>({G:V(1.42*s,4.02,-1.0),f:V(-s*.1,-.75,.75),k:V(-s*.15,.75,.75),pole:V(s,.05,-.1),curl:.55}),leg:(H,s)=>plant(q,s,{A:V(1.9*s,.71,3.2),pole:V(.2*s,1,.6)},1.6,.5)})}});
