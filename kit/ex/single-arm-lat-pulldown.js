import {start,pose,V,lerp,link,dark,out,dhandle,station,pdLeg,rest} from './_h_pull.js';
const st=station(19.4),h=dhandle(),c=link(.06,dark);
start({primary:'back',secondary:['biceps'],cam:[25,8,-25],rects:st.rects,update(r){
 pose({pelvis:V(0,5.6,0),pitch:lerp(-2,-7,r),neck:lerp(-3,2,r),head:lerp(-5,0,r),clav:{L:{e:lerp(17,-3,r),p:lerp(2,-6,r)},R:{e:-1,p:0}},
  arm:(S,s)=>s<0?rest(V(-1.55,7.53,2.3),s,V(.12,-.05,1),V(-1,-.2,-.6)):{G:V(lerp(1.35,2.75,r),lerp(17.3,10.7,r),lerp(1.2,.95,r)),k:V(lerp(-.7,-.25,r),0,-1),pole:V(lerp(.7,.35,r),-.8,lerp(.6,-.4,r))},leg:pdLeg});
 const o=out.L;c.set(h.put(o.G,o.k,st.eye.clone().sub(o.G)),st.eye);st.tw.set(r)}});
