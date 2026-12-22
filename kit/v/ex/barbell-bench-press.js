import {start,pose,V,D,lerp,rot,barbell,bench,box,add,rod,steel,chrome,dark} from '../kit.js';
const bn=bench({y:4.4,z0:1.0,z1:-7.6}),bar=barbell();
for(const s of [1,-1]){add(box(.55,9.6,.55),steel,V(4.6*s,4.8,-7.2));add(box(.7,.42,4.2),steel,V(4.6*s,.24,-7.2));rod(V(4.6*s,8.9,-6.9),V(4.6*s,8.9,-6.2),.13,chrome);rod(V(4.6*s,8.9,-6.2),V(4.6*s,9.5,-6.1),.13,chrome)}
rod(V(-4.6,.9,-7.9),V(4.6,.9,-7.9),.2,steel);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[21,25,19],cam2:[3,20,30],setup:{cam:[-25,17,22]},fault:{red:['shoulders','neck']},rects:[...bn.rects,[4.6,-7.2,.7,4.2],[-4.6,-7.2,.7,4.2]],update(r,m){const b=m.bad,q=1-m.set;
 const k=Math.min(1,q*2),k2=Math.max(0,q*2-1),G=V(0,lerp(11.15,6.95,r)-.25*b*r-1.35*k2-.0*k,lerp(-5.35,-4.15,r)-1.95*b*r-1.15*k);
 pose({pelvis:V(0,5.62,0),pitch:-90,neck:4,clav:{e:-3,p:-6},arm:(S,s)=>({G:V(3.6*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,-1+.55*b,.55-.75*b)}),leg:(H,s)=>({A:V(2.3*s,.71,2.7),pole:V(.35*s,1,.7)})});
 bar.position.copy(G)}});
