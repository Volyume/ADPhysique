import {reach,lap,start,pose,V,lerp,pullbar,link,dark,station,pdLeg} from './_h_pull.js';
const st=station(19.2),bar=pullbar({half:4.6,bend:1.1,drop:.5}),c=link(.06,dark);
start({primary:'back',secondary:[],cam:[-27,8,-24],cam2:[-34,6,12],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips']},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(16.8,10.5,r)-1.0*b,lerp(1.15,.85,r)-1.5*b);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-12,r)-27*b+4*q,neck:lerp(-6,2,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-5,r)},
  arm:(S,s)=>reach({G:V(2.15*s,G.y,G.z),k:V(s,0,0),pole:V(.35*s,-.8,lerp(.8,-.45,r))},q,{...lap(s,5.6,1.15),kv:V(.3*s,.2,-1),via:V(4.0*s,12.3,3.4)}),leg:pdLeg});
 bar.position.copy(G);c.set(V(0,G.y+.7,G.z),st.eye);st.tw.set(r)}});
