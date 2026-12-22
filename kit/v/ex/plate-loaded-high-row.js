import {start,pose,V,lerp,reach,lap,early,rowBase,rowLeg,frontLever,PH,box,add,rod,steel} from './_wA.js';
const PV=V(0,8.5,8.26),rects=rowBase({len:11.6,backW:8.4});
for(const s of [1,-1]){add(box(.7,PV.y+.3,.8),steel,V(3.0*s,PV.y/2+.2,PV.z));rod(V(2.8*s,PV.y,PV.z),V(4.2*s,PV.y,PV.z),.28,steel);add(box(.7,.5,4),steel,V(3.0*s,.27,PV.z))}add(box(6.0,.5,.7),steel,V(0,6.0,PV.z));add(box(6.0,.5,.7),steel,V(0,.3,PV.z));
const lev=[1,-1].map(s=>frontLever(s,{PV,R:7.46,X0:4.0,gx:2.95,ax:V(-s,0,0),wl:2.9,pr:1.6}));
start({primary:'back',secondary:['biceps','rear_delts'],cam:[-25,10,-25],cam2:[28,8,-22],setup:{cam:[-34,6,4]},fault:{red:['lower_back','hips'],phase:early},rects:[...rects,[3,PV.z,.7,4],[-3,PV.z,.7,4]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(60,14.5,r)-13*b*(1-r)-4*b*r,h=lev.map(l=>l.set(a));
 pose({pelvis:V(0,PH,0),pitch:3-29*b-13*q,neck:lerp(-8,-2,r)+8*b,clav:{e:lerp(13,-3,r)*(1-q),p:lerp(9,-11,r)},arm:(S,s)=>reach({...h[s>0?0:1],pole:V(s*.8,-.9,lerp(.3,-.75,r))},q,{...lap(s,PH,1.9),via:V(3.9*s,10,5)}),leg:rowLeg})}});
