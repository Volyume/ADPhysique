import {start,V,D,X,lerp,ss,rot,line,bend,palm,openHands,thumbFlat,add,THREE,DIM,HB} from './_wJ.js';
// shins on the ball, hands on the floor. c = distance from the knee to the point that rests on the ball, tau = shin slope (ankle higher +), psi = thigh angle from straight down
const R=2.6,O=.42,HX=2.3,ball=HB(R);let hz=null;
start({primary:'abs',secondary:['quads'],cam:[27,3,20],cam2:[-29,6,14],setup:{cam:[27,3,20]},follow:0,fault:{red:['hips'],cam:[34,4,4]},rects:[[HX,5,1.1,2],[-HX,5,1.1,2],[0,2,2.6,4]],update(r,m){const b=m.bad,q=1-m.set;
 const c=lerp(lerp(1.7,3.75,r),3.7,b),tau=lerp(lerp(2,34,r),-4,b),psi=lerp(lerp(-92,14,r),-42,b),h=R+O,Ky=R+h*Math.cos(tau*D)-c*Math.sin(tau*D),Hy=Ky+DIM.LT*Math.cos(psi*D);let cz=0;
 const leg=(H,s)=>{const kz=H.z+DIM.LT*Math.sin(psi*D),t=tau*D,A=V(.8*s,Ky+DIM.LS*Math.sin(t),kz-DIM.LS*Math.cos(t));cz=kz-c*Math.cos(t)-h*Math.sin(t);return {A,pole:V(.05*s,-1,lerp(0,1.5,r)*(1-b)-.2*b),foot:rot(X,90+lerp(52,30,r)+tau)}};
 const base=z=>({neck:-13,head:-7,clav:{p:5},...openHands,leg,arm:(S,s)=>({...palm(HX,z,s,4),pole:V(s,.2,-1)})});
 const A1=V(0,Ky+DIM.LS*.05,0),L0=V(0,0,0);if(hz==null)hz=5;const P=base(hz),B0={P:V(0,Hy,hz-5.5),S:V(0,5.12,hz-.12),pt:88};
 bend(B0,B0.P.clone().add(V(0,-.9*q,0)),{...P,pitch:88,spine:-20*q+24*r*(1-.5*b),neck:-13+14*q+6*r},B0.S.clone().add(V(0,-.45*q,0)),22);thumbFlat();ball.put(cz)}});
