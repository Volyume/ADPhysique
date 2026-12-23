import {start,pose,V,lerp,box,add,rod,steel,dark,out,bandLink,bandGrip,along,VA,split} from './_wH.js';
const Z=-9,Yb=12.5,Xb=4.75;
// rig behind the lifter with a hook in line with each hand
for(const s of [1,-1]){add(box(.6,14.5,.7),steel,V(6.1*s,7.3,Z-.5));add(box(.8,.45,4),steel,V(6.1*s,.24,Z-.5));rod(V((Xb-.55)*s,Yb,Z),V((Xb+.55)*s,Yb,Z),.2,dark);for(const q of [.5,-.5])rod(V(Xb*s+q,Yb,Z),V(Xb*s+q,Yb,Z-.5),.14,dark)}
add(box(12.2,.7,.6),steel,V(0,Yb,Z-.6));add(box(12.2,.5,.6),steel,V(0,14.3,Z-.5));add(box(12.2,.4,.5),steel,V(0,.7,Z-.5));
const b=[bandLink(.5,.09),bandLink(.5,.09)],g=[bandGrip(),bandGrip()];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[26,6,27],cam2:[-26,8,25],setup:{cam:[-26,8,25]},fault:{red:['shoulders','upper_back'],cam:[34,8,13]},follow:0,rects:[[6.1,Z-.5,.8,4],[-6.1,Z-.5,.8,4]],update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.3-.12*j,.05-.4*j-.35*x),pitch:4-3*j+3*x,spine:9*j+27*x,neck:-2+5*j+9*x,clav:{e:-1+8*x,p:lerp(-7,5,r)+22*x},
  arm:(S,s)=>VA.curlUp({G:V(s*(lerp(3.3,1.6,r)+.25*Math.sin(Math.PI*r)),lerp(12.75,13.2,r)-.9*x,lerp(1.75,6.35,r)+.55*x),k:V(-s,.12,0),pole:V(s*lerp(.45,.7,r),-1+.3*x,-.5)},s,j,V(3.2,10.3,2.1),.45),leg:split()});
 ['L','R'].forEach((k,i)=>{const o=out[k],s=i?-1:1;along(g[i],o.G,o.k);b[i].set(V(Xb*s,Yb,Z),o.G,V(1,0,0))})}});
