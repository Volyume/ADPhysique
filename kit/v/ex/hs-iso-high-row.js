import {start,pose,V,lerp,reach,lap,kp,rowBase,rowLeg,frontLever,PH,box,add,rod,steel} from './_wG.js';
// two separate levers with high angled grips; chest pad in front
const PV=V(0,10.4,8.0),rects=rowBase({len:11.6,backW:8.8});
for(const s of [1,-1]){add(box(.7,PV.y+.3,.8),steel,V(3.3*s,PV.y/2+.2,PV.z));rod(V(3.1*s,PV.y,PV.z),V(4.4*s,PV.y,PV.z),.28,steel);add(box(.7,.5,4),steel,V(3.3*s,.27,PV.z));rod(V(3.3*s,.5,10.0),V(3.3*s,6.8,PV.z+.3),.2,steel)}add(box(6.6,.5,.7),steel,V(0,6.0,PV.z));add(box(6.6,.5,.7),steel,V(0,.3,PV.z));
const lev=[1,-1].map(s=>frontLever(s,{PV,R:7.3,X0:4.2,gx:2.75,ax:V(-.55*s,0,-1),wl:2.9,pr:1.6}));
start({primary:'back',secondary:[],cam:[26,10,-24],cam2:[-29,8,-20],setup:{cam:[34,6,4]},fault:{red:['lower_back','hips'],cam:[34,8,-6]},rects:[...rects,[3.3,PV.z,.7,4],[-3.3,PV.z,.7,4]],update(r,m){const b=m.bad,q=1-m.set,h=lev.map(l=>l.set(lerp(45,-6.5,r)-5*b));
 pose({pelvis:V(0,PH,0),pitch:3-29*b-13*q,neck:lerp(-8,-2,r)+8*b,clav:{e:lerp(13,-4,r)*(1-q),p:lerp(9,-13,r)},arm:(S,s)=>reach({...h[s>0?0:1],pole:V(s*lerp(.8,.5,r),-.9,lerp(.3,-.9,r))},q,{...lap(s,PH,1.9),via:V(3.9*s,10,5)}),leg:rowLeg})}});
