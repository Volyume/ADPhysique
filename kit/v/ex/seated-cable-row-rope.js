import {start,pose,V,lerp,reach,lap,hold0,rowStation,rope,out,snap} from './_wA.js';
const st=rowStation(),rp=rope(2.5);let O0;
start({primary:'back',secondary:['biceps'],cam:[-31,11,-17],cam2:[32,10,-14],setup:{cam:[-31,10,-12]},fault:{red:['lower_back','upper_back'],phase:hold0},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,4.25,0),pitch:lerp(4,-3,r)+5*b,spine:36*b,neck:lerp(-3,1,r)+8*b,clav:{e:lerp(1,-3,r),p:lerp(11,-11,r)},
  arm:(S,s)=>reach({G:V(lerp(.62,2.05,r**1.3)*s,lerp(7.7,7.15,r)-.35*b,lerp(5.75,1.35,r)+2.4*b),k:V(lerp(.06,.3,r)*s,1,lerp(-.1,.1,r)),pole:V(s*.32,-1,lerp(-.3,-1,r))},q,{...lap(s,4.45,2.2),via:V(1.9*s,8.2,4.6)}),leg:st.leg});
 if(!q&&!b&&r===0)O0=snap(out);rp.set(q>0&&O0?O0:out,st.P);st.tw.set(r)}});
