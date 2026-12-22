import {start,pose,V,lerp,reachY,box,add,steel,vinyl,out,bandLink,bandMat,bandGrip,along,mid} from './_a_press.js';
const Y=4.4,W=4.9;
add(box(W,.55,3.2,.24),vinyl(),V(0,Y-.275,.3));add(box(W-.8,.4,2.4),steel,V(0,Y-.72,.3));
for(const s of [1,-1])for(const z of [-.8,1.4])add(box(.4,Y-.8,.4),steel,V(1.85*s,(Y-.8)/2,z));
const zB=-.15,u=bandLink(.5,.09);u.set(V(-W/2-.05,Y-.98,zB),V(W/2+.05,Y-.98,zB),V(0,1,0));
const b=[bandLink(.5,.09),bandLink(.5,.09)],e=[bandLink(.5,.09),bandLink(.5,.09)],g=[bandGrip(),bandGrip()];
start({primary:'front_delts',secondary:['triceps'],first:'lift',cam:[17,5,33],rects:[[0,.3,W,3.2]],update(r){
 pose({pelvis:V(0,Y+.88,.1),pitch:-1,neck:1,clav:{e:lerp(1,17,r)},arm:(S,s)=>({G:V(s*lerp(3.75,2.75,r),lerp(11.7,S.y+reachY(.58,.05-S.z),r),lerp(.75,.05,r)),k:V(-s,0,.1),pole:V(s*.75,lerp(-1,-.4,r),lerp(.75,.45,r))}),
  leg:(H,s)=>({A:V(2.0*s,.71,3.7),pole:V(.25*s,1,.8)})});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],p=V(s*(W/2+.06),Y-.15,zB);e[i].set(V(s*(W/2+.06),Y-1.0,zB),p,V(1,0,0));b[i].set(p,o.G.clone().addScaledVector(o.k,-.0),V(1,0,.0));along(g[i],o.G,o.k)})}});
