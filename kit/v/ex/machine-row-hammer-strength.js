import {start,pose,V,lerp,reach,lap,jerk,rowBase,rowLeg,lowLever,PH} from './_wA.js';
const rects=rowBase(),lev=[1,-1].map(s=>lowLever(s,{style:'a',own:true,X0:3.8,gx:2.6}));
start({primary:'back',secondary:['biceps'],cam:[-26,10,-24],cam2:[28,9,-23],setup:{cam:[-34,7,4]},fault:{red:['elbows'],cam:[-33,8,-13],phase:jerk(.45)},rects:[...rects,[3.05,4.6,1,4.6],[-3.05,4.6,1,4.6]],update(r,m){const b=m.bad,q=1-m.set,h=lev.map(l=>l.set(lerp(14,-32.5,r)));
 pose({pelvis:V(0,PH,0),pitch:3-13*q,neck:-2,clav:{e:lerp(2,-3,r),p:lerp(10,-11,r)},arm:(S,s)=>reach({...h[s>0?0:1],pole:V(s*.5,-.8,lerp(-.3,-1,r))},q,{...lap(s,PH,1.9),via:V(3.3*s,7.6,4.4)}),leg:rowLeg})}});
