import {start,pose,V,lerp,reach,lap,pdLeg,pdBase,frontLever,box,add,rod,steel} from './_wA.js';
const PY=13.7,PZ=5.7,rects=pdBase(5.4);
// two separate posts, one per lever: each side moves on its own
for(const s of [1,-1]){add(box(.7,PY+.4,.8),steel,V(3.1*s,PY/2+.2,PZ));rod(V(2.9*s,PY,PZ),V(4.3*s,PY,PZ),.28,steel);rod(V(3.1*s,.5,7.4),V(3.1*s,8.5,PZ+.3),.2,steel)}add(box(6.2,.5,.7),steel,V(0,3.0,PZ));add(box(6.9,.5,.7),steel,V(0,.3,PZ));add(box(.55,.55,.9),steel,V(0,3.0,5.55));
const lev=[1,-1].map(s=>frontLever(s,{PV:V(0,PY,PZ),R:4.85,X0:4.1,gx:2.95,ax:V(-s,0,-.55)}));
start({primary:'back',secondary:['biceps'],cam:[-27,9,-23],cam2:[31,9,-18],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips']},rects:[...rects,[0,PZ,6.9,.7]],update(r,m){const b=m.bad,q=1-m.set,h=lev.map(l=>l.set(lerp(31,-38,r)+6*b));
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-7,r)-29*b+4*q,neck:lerp(-6,0,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-5,r)},
  arm:(S,s)=>reach({...h[s>0?0:1],pole:V(.75*s,-.8,lerp(.6,-.4,r)-.4*b)},q,{...lap(s,5.6,1.15),via:V(4.4*s,12.3,3.4)}),leg:pdLeg})}});
