import {reach,lap,start,pose,V,lerp,link,dark,out,dhandle,station,pdLeg,rest} from './_h_pull.js';
const st=station(19.4),h=dhandle(),c=link(.06,dark);
let O0;
start({primary:'back',secondary:['biceps'],cam:[25,8,-25],cam2:[33,6,12],setup:{cam:[33,6,12]},fault:{red:['lower_back','hips']},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,5.6,0),roll:17*b,side:17*b,pitch:lerp(-2,-7,r)-6*b+4*q,neck:lerp(-3,2,r),head:lerp(-5,0,r),clav:{L:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-6,r)},R:{e:-1,p:0}},
  arm:(S,s)=>s<0?rest(V(-1.55,7.53,2.3),s,V(.12,-.05,1),V(-1,-.2,-.6)):reach({G:V(lerp(1.35,2.75,r)-1.6*b,lerp(17.3,10.7,r)-.3*b,lerp(1.2,.95,r)),k:V(lerp(-.7,-.25,r),0,-1),pole:V(lerp(.7,.35,r),-.8,lerp(.6,-.4,r))},q,{...lap(s,5.6,1.15),via:V(4.0*s,12.3,3.4)}),leg:pdLeg});
 if(!q&&!b&&r===0)O0={G:out.L.G.clone(),k:out.L.k.clone()};const o=q>0?O0:out.L;c.set(h.put(o.G,o.k,st.eye.clone().sub(o.G)),st.eye);st.tw.set(r)}});
