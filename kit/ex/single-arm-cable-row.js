import {start,pose,V,lerp,link,dark,out,dhandle,rowStation,rest} from './_h_pull.js';
const st=rowStation(),h=dhandle(),c=link(.06,dark);
start({primary:'back',secondary:['biceps'],cam:[31,10,-19],rects:st.rects,update(r){
 pose({pelvis:V(0,4.25,0),pitch:lerp(4,-2,r),neck:lerp(-3,1,r),clav:{L:{e:lerp(1,-3,r),p:lerp(11,-10,r)},R:{e:-1,p:2}},
  arm:(S,s)=>s<0?rest(V(-1.35,6.02,2.5),s,V(.1,.25,1),V(-1,-.1,-.7)):{G:V(lerp(1.35,2.45,r),lerp(8.0,7.3,r),lerp(6.45,1.25,r)),k:V(0,1,lerp(0,.2,r)),pole:V(lerp(.35,.22,r),-1,lerp(-.3,-1,r))},leg:st.leg});
 const o=out.L;c.set(h.put(o.G,o.k,st.P.clone().sub(o.G)),st.P);st.tw.set(r)}});
