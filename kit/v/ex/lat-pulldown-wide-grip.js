import {start,pose,V,D,lerp,rot,pullbar,tower,pulley,link,box,add,rod,steel,chrome,dark,vinyl,mir} from '../kit.js';
const ZT=5.6,TOP=18.6,bar=pullbar({half:5.0,bend:1.3,drop:.55}),tw=tower({z:ZT,h:TOP,travel:5.0});
add(box(.7,.6,ZT-.6),steel,V(0,TOP,(ZT+1.0)/2-.2));const pu=[pulley(V(0,TOP-.55,1.15)),pulley(V(0,TOP-.55,ZT))];
const c1=link(.06,dark);
add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.6,.5,.8),steel,V(0,.3,-1.1));
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.42,-.1));add(box(.8,4.0,.8),steel,V(0,2.2,.1));
add(box(.6,6.6,.6),steel,V(0,3.5,3.95));rod(V(-2.6,7.0,2.35),V(2.6,7.0,2.35),.13,chrome);add(box(.4,.5,1.7),steel,V(0,6.9,3.2));
for(const s of [1,-1])rod(V(.35*s,7.0,2.35),V(2.5*s,7.0,2.35),.46,vinyl());
start({primary:'back',secondary:['biceps'],cam:[-27,8,-24],cam2:[-34,6,14],setup:{cam:[-34,6,14]},fault:{mode:'redo',red:['neck','shoulders'],cam:[-30,6,-16]},rects:[...tw.rects,[0,-1.1,3.6,.8],[0,2.2,.9,7]],update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(16.2,m.f?12.35:10.6,r),m.f?lerp(1.15,-1.75,Math.min(1,r/.24)**1.5):lerp(1.15,.45,r));
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,m.f?4:-14,r)+4*q,neck:lerp(-6,2,r)+(m.f?20*Math.min(1,r/.3):0),head:lerp(-10,0,r)+(m.f?10*Math.min(1,r/.3):0),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(0,-4,r)},
  arm:(S,s)=>({G:q>0?V(s*(lerp(3.55,1.75,q)+1.5*Math.sin(Math.PI*q)),lerp(16.2,6.75,q),lerp(1.15,1.9,q)+2.0*Math.sin(Math.PI*q)):V(3.55*s,G.y,G.z),curl:1-.85*Math.min(1,q*5),k:V(-s,0,0),pole:V(1*s,-.55,lerp(.5,-.45,r))}),leg:(H,s)=>({A:V(1.75*s,.71,2.9),pole:V(.15*s,1,.9)})});
 bar.position.copy(G);c1.set(V(0,G.y+.7,G.z),V(0,TOP-.95,1.15+.0));tw.set(r)}});
