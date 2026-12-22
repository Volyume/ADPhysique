import {reach,lap,start,pose,V,lerp,ss,pullbar,link,dark,station,pdLeg} from './_wG.js';
const st=station(19.2),bar=pullbar({half:5.4,bend:1.0,drop:.45}),c=link(.06,dark);
// trunk tips slightly forward from the hips so that the bar passes behind the head; it stops at the base of the neck
start({primary:'back',secondary:['biceps'],cam:[-25,9,-25],cam2:[-33,6,13],setup:{cam:[-33,6,13]},fault:{red:['neck','shoulders'],cam:[-33,8,-7]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set,w=ss(0,.55,r);
 const G=V(0,lerp(16.2,12.35,r)-1.35*b,lerp(1.05,-1.2,w)+.45*r-.0*b);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-1,9,w)+7*b+3*q,spine:14*b,neck:lerp(-4,6,w)+26*b,head:lerp(-8,2,w)+16*b,clav:{e:lerp(16,-2,r)-14*Math.min(1,q*1.6)+9*b,p:lerp(0,-12,r)},
  arm:(S,s)=>reach({G:V(4.35*s,G.y-.0,G.z),k:V(-s,0,0),pole:V(1*s,-.8,lerp(.3,-.25,r)-.6*b)},q,{...lap(s,5.6,1.15),via:V(4.6*s,12.3,3.4)}),leg:pdLeg});
 bar.position.copy(G);c.set(V(0,G.y+.7,G.z),st.eye);st.tw.set(r)}});
