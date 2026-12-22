import {start,pose,V,lerp,reach,lap,hold0,rowBase,rowLeg,hangLever,PH,box,add,rod,steel} from './_wA.js';
const PV=V(0,15.2,1.5),RR=8.15,rects=rowBase({post:5.4});
// overhead frame: tall column in front, arm over the head, cross shaft
add(box(.8,16,.8),steel,V(0,8.2,6.4));add(box(.8,.7,5.4),steel,V(0,16.2,4.0));add(box(7.4,.6,.7),steel,V(0,16.2,PV.z));for(const s of [1,-1])add(box(.55,1.5,.7),steel,V(3.4*s,15.6,PV.z));
const lev=[1,-1].map(s=>hangLever(s,{PV,RR,X0:3.9,gx:2.45}));
start({primary:'back',secondary:['biceps'],cam:[-24,9,-27],cam2:[27,8,-24],setup:{cam:[-34,6,4]},fault:{red:['lower_back','upper_back'],cam:[-34,7,-9],phase:hold0},rects,update(r,m){const b=m.bad,q=1-m.set,h=lev.map(l=>l.set(lerp(31,-9,r)+2*b));
 pose({pelvis:V(0,PH,-.95*b),pitch:3-13*q-15*b,spine:44*b,neck:-2+4*b,clav:{e:lerp(1,-4,r),p:lerp(10,-11,r)+8*b},arm:(S,s)=>reach({...h[s>0?0:1],pole:V(s*.3,-.9,lerp(-.3,-1,r))},q,{...lap(s,PH,1.9),via:V(3.2*s,7.2,4.4)}),leg:rowLeg})}});
