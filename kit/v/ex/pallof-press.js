import {start,V,D,lerp,rot,tower,pulley,link,dark,out,DIM} from '../kit.js';
import {pose,stand} from './_e_arms.js';
import {sideStation,grip2} from './_j_arms_core.js';
const Y=12.6,st=sideStation(tower,pulley,Y,2.4,1.6),gp=grip2(),c=link(.06,dark);
start({primary:'abs',secondary:[],cam:[15,5,34],cam2:[31,9,17],setup:{cam:[15,5,34]},fault:{red:['hips','shoulders'],cam:[10,14,32]},rects:st.rects,reps:1.4,phase:t=>{t=t*1.4-.1;const s=(a,b)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)};return t<=0||t>=4.5?0:t<1.3?s(0,1.3):t<3.0?1:1-s(3.0,4.5)},update(r,m){const b=m.bad,q=1-m.set;
 const yw=-20*b-12*q,tw=-17*b-22*q,R=rot(V(0,1,0),yw+tw),w=v=>b||q?v.applyQuaternion(R):v;
 const G=w(V(0,Y,lerp(2.05,5.75,r)+1.4*q)),k=V(0,1,0);
 pose({pelvis:V(0,8.4,0),yaw:yw,twist:tw,pitch:3,neck:-1,clav:{e:-2,p:lerp(2,8,r)},leg:stand(1.75),arm:(S,s)=>({G:G.clone().addScaledVector(k,.47*s),k,f:w(V(-s*lerp(.8,.38,r),0,lerp(.75,1,r))),pole:w(V(s*lerp(1,.5,r),-1,-.3))})});
 const e=gp(G,k,st.P);c.set(e,st.exit(e));st.tw.set(r)}});
