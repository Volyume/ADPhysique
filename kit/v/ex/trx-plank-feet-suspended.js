import {start,V,rot,line,bend,straps,palm,openHands,breath,wrong2,pose} from './_wD2.js';
import {thumbFlat} from './_wD.js';
const A0=V(0,2.75,-8.2),st=straps(-8.2),X=V(1,0,0),HX=2.3;let hz=null;
start({primary:'abs',secondary:[],cam:[27,2,20],cam2:[-29,6,-14],setup:{cam:[27,2,20]},follow:0,fault:{red:['lower_back','hips'],cam:[34,4,4],phase:wrong2},phase:breath,rects:[...st.rects,[HX,5,1.1,2],[-HX,5,1.1,2],[0,-1,2.6,9]],update(r,m){const b=m.bad,q=1-m.set,s0=m.f<0?-1:1;
 const leg=(H,s)=>{const A=V(.8*s,A0.y,A0.z),foot=rot(X,118);st.put(s>0?0:1,A,foot);return {A,foot,pole:V(.05*s,-1,0)}},base=z=>({neck:-13,head:-7,clav:{p:5},...openHands,leg,arm:(S,s)=>({...palm(HX,z,s,4),pole:V(s,.2,-1)})});
 if(hz==null)hz=line(A0,5.12,base(5)).S.z+.12;const P=base(hz),B=line(A0,5.12+.04*r,P);
 if(q)bend(B,B.P.clone().add(V(0,-1.0*q,-.15*q)),{...P,spine:-20*q,neck:-13+14*q},B.S.clone().add(V(0,-.5*q,-.1*q)));
 else if(b)s0>0?bend(B,B.P.clone().add(V(0,-1.5*b,-.2*b)),{...P,spine:-32*b,neck:-8},B.S.clone().add(V(0,-.05*b,-.15*b))):bend(B,B.P.clone().add(V(0,2.1*b,-.6*b)),{...P,spine:22*b,neck:-6},B.S.clone().add(V(0,0,-.5*b)));thumbFlat()}});
