import {start,V,lerp,ss,sq,barbell,rackArm,barOnBack,rack,at,backBar} from './_wC.js';
// starts at the bottom: the bar lies on the safety pins of the rack
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});let B0=null,R=[];
const o={x:1.85,yaw:18,sh:[1,33],th:[4,95],barZ:[-.1,.5],clav:{e:4,p:-10},arm:rackArm(3.8)};
sq(1,{set:1,bad:0,f:0},o);B0=at(V(0,backBar.y,backBar.z));R=rack({x:5.75,z0:-2.6,z1:2.6,pn:B0.y-.14-.2}).rects;
start({primary:'quads',secondary:['glutes'],first:'lift',cam:[22,6,31],cam2:[-29,7,18],setup:{cam:[22,6,31]},fault:{red:['lower_back','upper_back'],cam:[25,8,-24],phase:u=>u<.10?[0,ss(0,.10,u),1]:u<.40?[0,1,1]:u<.52?[0,1-ss(.40,.52,u),1]:u<.70?[ss(.52,.70,u),0,1]:u<.74?[1,0,1]:[1-ss(.74,.985,u),0,1]},rects:R,update(r,m){const b=m.bad,q=1-m.set,w=Math.max(b,.75*q);
 sq(1-r,{...m,set:1},{...o,dy:-.42*w,dz:.42*w,spine:17*w,nk:9*w,dp:-1*w,arm:w>0?(S,s)=>({G:V(3.8*s,B0.y,B0.z),k:V(-s,0,0),f:V(.10*s,.9,.35),pole:V(.35*s,-1,-.55)}):rackArm(3.8)});if(w>0)bar.position.copy(B0);else barOnBack(bar)}});
