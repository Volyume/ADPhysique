import {start,pose,V,lerp,reach,lap,link,dark,out,dhandle,rowStationAt,rest,snap} from './_wG.js';
const PX=.6,st=rowStationAt({PY:16.4,PX,h:19.5}),h=dhandle(),c=link(.06,dark);let O0;
// arm reaches up along the cable, then the elbow comes down and back to the hip
start({primary:'back',secondary:['biceps'],cam:[31,8,-19],cam2:[-19,12,-31],setup:{cam:[32,7,-10]},fault:{red:['lower_back']},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,4.25,0),pitch:lerp(5,-4,r)-5*b,twist:46*b,neck:lerp(-8,-1,r),head:-3,clav:{L:{e:lerp(15,-4,r)*(1-q),p:lerp(9,-11,r)},R:{e:-1,p:2}},
  arm:(S,s)=>s<0?rest(V(-1.35,6.02,2.5),s,V(.1,.25,1),V(-1,-.1,-.7)):reach({G:S.clone().add(V(-1.0,3.05,4.75)).lerp(V(2.4,6.75,.75),r).add(V(.2*Math.sin(Math.PI*r),0,-1.2*b)),k:V(-.35*(1-r),lerp(.7,1,r),lerp(-.75,.25,r)),pole:V(lerp(.7,.2,r),-1,lerp(.1,-1,r))},q,{...lap(s,4.45,2.2),via:V(2.3,8.8,5.4)}),leg:st.leg});
 if(!q&&!b&&r===0)O0=snap(out);const o=q>0&&O0?O0.L:out.L;c.set(h.put(o.G,o.k,st.P.clone().sub(o.G)),st.P);st.tw.set(r)}});
