import {start,pose,V,lerp,box,add,rod,steel,dark,out,bandLink,bandGrip,along,rot} from './_a_press.js';
import * as VA from './_va.js';
const Z=-9,Yb=12.5,Xb=3.1;
add(box(.7,17,.7),steel,V(Xb,8.5,Z-.4));add(box(4.2,.45,2.6),steel,V(Xb,.24,Z-.4));rod(V(Xb-.55,Yb,Z),V(Xb+.55,Yb,Z),.2,dark);for(const s of [1,-1])rod(V(Xb+s*.5,Yb,Z),V(Xb+s*.5,Yb,Z-.5),.14,dark);
const b=bandLink(.5,.09),g=bandGrip();
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[27,5,25],cam2:[-24,8,27],setup:{cam:[-24,8,27]},fault:{red:['abs'],cam:[10,14,33]},follow:0,rects:[[Xb,Z-.4,4.2,2.6]],update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.33-.12*j,.1-.35*j),pitch:4-3*j,spine:9*j,neck:-2+5*j,twist:-40*x,clav:{L:{e:-1,p:lerp(-7,5,r)},R:{e:-1}},
  arm:(S,s)=>s>0?VA.curlUp({G:V(lerp(3.05,1.75,r)-1.3*x*r,lerp(12.75,13.35,r),lerp(1.75,6.45,r)+.9*x*r),k:V(-1,.12,0),pole:V(1,lerp(-.75,-.6,r),-.35)},s,j,V(3.1,10.2,2.2),.5):{G:V(-3.0,8.55,1.0),k:V(.25,0,1),curl:.5,pole:V(-.3,0,-1)},
  leg:(H,s)=>s>0?{A:V(1.35,1.0,-2.3),foot:rot(V(0,1,0),14).multiply(rot(V(1,0,0),11)),pole:V(.2,0,1)}:{A:V(-1.35,.71,2.1),pole:V(-.1,0,1)}});
 const o=out.L;along(g,o.G,o.k);b.set(V(Xb,Yb,Z),o.G,V(1,0,0))}});
