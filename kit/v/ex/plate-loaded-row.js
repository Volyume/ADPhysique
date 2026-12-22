import {start,pose,V,lerp,reach,lap,early,rowBase,rowLeg,lowLever,PH,rod,steel} from './_wA.js';
const rects=rowBase(),lev=[1,-1].map(s=>lowLever(s,{style:'h',X0:4.1,gx:3.0,RR:6.5}));rod(V(-4.4,2.9,4.6),V(4.4,2.9,4.6),.28,steel);
start({primary:'back',secondary:['biceps','rear_delts'],cam:[-25,11,-25],cam2:[28,9,-23],setup:{cam:[-34,7,4]},fault:{red:['lower_back','hips'],phase:early},rects,update(r,m){const b=m.bad,q=1-m.set,h=lev.map(l=>l.set(lerp(13.5,-29.5,r)-13*b*(1-r)-5*b*r));
 pose({pelvis:V(0,PH,0),pitch:3-28*b-13*q,neck:-2+8*b,clav:{e:lerp(2,-3,r),p:lerp(10,-12,r)},arm:(S,s)=>reach({...h[s>0?0:1],pole:V(s*lerp(.8,.75,r),lerp(-.7,-.5,r),lerp(-.2,-.8,r))},q,{...lap(s,PH,1.9),via:V(3.6*s,7.6,4.4)}),leg:rowLeg})}});
