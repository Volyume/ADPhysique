import {start,pose,V,lerp,bench} from './_f_glutes_core_neck.js';
const bn=bench({y:4.4,z0:1.6,z1:-5.95});
start({primary:'neck',secondary:[],cam:[27,11,9],rects:bn.rects,update(r){
 pose({pelvis:V(0,5.53,0),pitch:-90,neck:lerp(-16,24,r),head:lerp(-16,24,r),
  arm:(S,s)=>({G:V(1.42*s,4.02,-1.0),f:V(-s*.1,-.75,.75),k:V(-s*.15,.75,.75),pole:V(s,.05,-.1),curl:.55}),leg:(H,s)=>({A:V(1.9*s,.71,3.2),pole:V(.2*s,1,.6)})})}});
