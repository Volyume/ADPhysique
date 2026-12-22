import {reach,lap,start,pose,V,lerp,link,dark,chrome,rod,add,steel,THREE,scene,station,pdLeg,kp} from './_wG.js';
// straight bar, underhand grip at shoulder width
const st=station(19.2),bar=new THREE.Group(),c=link(.06,dark);scene.add(bar);rod(V(-3.6,0,0),V(3.6,0,0),.15,chrome,bar);for(const s of [1,-1]){rod(V(1.1*s,0,0),V(2.7*s,0,0),.18,dark,bar);rod(V(3.55*s,0,0),V(3.7*s,0,0),.2,dark,bar)}rod(V(0,0,0),V(0,.7,0),.1,steel,bar);
start({primary:'back',secondary:['biceps'],cam:[26,8,-25],cam2:[34,6,12],setup:{cam:[34,6,12]},fault:{red:['lower_back','hips'],cam:[33,7,-10]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(17.15,10.35,r)-.8*b,lerp(1.15,1.05,r)-1.5*b);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-8,r)-31*b+4*q,neck:lerp(-6,2,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-4,r)-15*Math.min(1,q*1.6),p:lerp(2,-7,r)},
  arm:(S,s)=>reach({G:V(1.9*s,G.y,G.z),k:V(s,0,0),pole:V(.25*s,-.8,lerp(.8,-.5,r))},q,{...lap(s,5.6,1.15),kv:V(.3*s,.2,-1),via:V(4.0*s,12.3,3.4)}),leg:pdLeg});
 bar.position.copy(G);c.set(V(0,G.y+.7,G.z),st.eye);st.tw.set(r)}});
