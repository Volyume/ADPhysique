import {start,V,lerp,rot,line,bend,straps,palm,openHands,D} from './_wD2.js';
import {thumbFlat} from './_wD.js';
const ZA=-5.2,st=straps(ZA),LR=9.75,X=V(1,0,0),HX=2.3,ay=z=>12.4-Math.sqrt(LR*LR-(z-ZA)**2),A0=V(0,ay(-8.2),-8.2);let hz=null;
start({primary:'abs',secondary:[],cam:[27,3,20],cam2:[-29,6,14],setup:{cam:[27,3,20]},follow:0,fault:{red:['hips'],cam:[34,4,4]},rects:[...st.rects,[HX,5,1.1,2],[-HX,5,1.1,2],[0,-1,2.6,9]],update(r,m){const b=m.bad,q=1-m.set,z=lerp(A0.z,-2.0-.2*b,r);
 const leg=(H,s)=>{const A=V(.8*s,ay(z),z),foot=rot(X,lerp(118,128,r));st.put(s>0?0:1,A,foot);return {A,foot,pole:V(.05*s,-1,lerp(0,1.2,r))}},base=h=>({neck:-13,head:-7,clav:{p:5},...openHands,leg,arm:(S,s)=>({...palm(HX,h,s,4),pole:V(s,.2,-1)})});
 const z1=z;let B;{const l=leg;const L0=(H,s)=>({A:V(.8*s,A0.y,A0.z),pole:V(0,-1,0)});if(hz==null)hz=line(A0,5.12,{...base(5),leg:L0}).S.z+.12;B=line(A0,5.12,{...base(hz),leg:r>0?L0:l})}
 const P=base(hz);if(q)bend(B,B.P.clone().add(V(0,-1.0*q,-.15*q)),{...P,spine:-20*q,neck:-13+14*q},B.S.clone().add(V(0,-.5*q,-.1*q)));
 else if(r>0)bend(B,B.P.clone().add(V(0,.35*r+2.6*b,.1*r)),{...P,spine:16*r+22*b,neck:-13+5*r+12*b},B.S.clone().add(V(0,0,-.05*r-.2*b)));thumbFlat()}});
