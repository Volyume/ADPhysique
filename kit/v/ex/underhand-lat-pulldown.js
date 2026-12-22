import {start,pose,V,lerp,pullbar,link,dark,station,pdLeg} from './_h_pull.js';
const st=station(19.2),bar=pullbar({half:4.6,bend:1.1,drop:.5}),c=link(.06,dark);
start({primary:'back',secondary:[],cam:[-27,8,-24],rects:st.rects,update(r){
 const G=V(0,lerp(16.8,10.5,r),lerp(1.15,.85,r));
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-12,r),neck:lerp(-6,2,r),head:lerp(-10,0,r),clav:{e:lerp(17,-3,r),p:lerp(2,-5,r)},
  arm:(S,s)=>({G:V(2.15*s,G.y,G.z),k:V(s,0,0),pole:V(.35*s,-.8,lerp(.8,-.45,r))}),leg:pdLeg});
 bar.position.copy(G);c.set(V(0,G.y+.7,G.z),st.eye);st.tw.set(r)}});
