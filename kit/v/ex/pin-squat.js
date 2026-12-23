import {start,V,sq,barbell,rackArm,barOnBack,rack,at,backBar,seq,pausePh} from './_wI.js';
// safety pins set so the bar just touches them at the bottom
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5}),o={x:1.85,yaw:18,sh:[1,33],th:[4,95],dip:.6,barZ:[-.1,.5],clav:{e:4,p:-10},arm:rackArm(3.8)};
sq(1,{set:1,bad:0,f:0},o);const B0=at(V(0,backBar.y,backBar.z)),R=rack({x:5.75,z0:-2.4,z1:2.8,pn:B0.y-.14-.2}).rects;
start({primary:'quads',secondary:['glutes'],first:'lower',phase:pausePh(1.8,1.05,1.05),reps:1.1,cam:[22,6,31],cam2:[-16,8,33],setup:{cam:[22,6,31]},fault:{red:['lower_back','upper_back'],cam:[25,8,-24],phase:seq([[0,1,1.3],[1,1,.5,0,1],[1,1,1.0,1,1],[1,1,.7,1,0],[1,1,.6],[1,0,1.0],[0,0,.15]])},rects:R,update(r,m){const b=m.bad;
 sq(r,m,{...o,dy:-.42*b,dz:.42*b,spine:17*b,nk:9*b,dp:-1*b,arm:b>0?(S,s)=>({G:V(3.8*s,B0.y,B0.z),k:V(-s,0,0),f:V(.10*s,.95-.05*b,.12+.23*b),pole:V(.35*s,-1,-.55)}):o.arm});if(b>0)bar.position.copy(B0);else barOnBack(bar)}});
