import {start,V,D,lerp,rot,tower,pulley,link,dark,out} from '../kit.js';
import {pose,stand} from './_e_arms.js';
import {sideStation,grip2} from './_j_arms_core.js';
const st=sideStation(tower,pulley,16.6,2.4,4.6,-8.3,1.6),gp=grip2(),c=link(.06,dark),Y=V(0,1,0);
start({primary:'abs',secondary:[],cam:[15,5,34],cam2:[33,8,14],setup:{cam:[15,5,34]},fault:{red:['shoulders','elbows']},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const yaw=lerp(-14,18,r)-22*b,tw=lerp(-26,32,r)-38*b-6*q,az=(lerp(-46,58,r)-32*b)*D,el=(lerp(24,-46,r)+12*b+4*q)*D,len=5.25-.95*b-1.2*q,d=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),k=Y.clone().addScaledVector(d,-d.y).normalize();let G=V();
 const P={pelvis:V(lerp(-.25,.25,r)-.25*b,lerp(8.4,8.2,r)+.1*b,0),yaw,twist:tw,spine:12*q,pitch:lerp(0,9,r)-5*b,neck:-2,clav:{e:lerp(4,-3,r)+5*b,p:8},
  leg:(H,s)=>({A:V(1.9*s,.71,0),pole:V(.16*s+lerp(-.1,.2,r),0,1),foot:rot(Y,s*10+lerp(-6,10,r))}),
  arm:(S,s)=>({G:G.clone().addScaledVector(k,.47*s),k,f:d.clone().add(V(-s*.38*Math.cos(az),0,s*.38*Math.sin(az))),pole:V(s*(.6+.5*b)*Math.cos(az),-1,-.2)})};
 for(let i=0;i<3;i++){pose(P);const m=out.L.S.clone().add(out.R.S).multiplyScalar(.5);G=m.addScaledVector(d,len)}pose(P);
 const e=gp(G,k,st.P);c.set(e,st.exit(e));st.tw.set(r)}});
