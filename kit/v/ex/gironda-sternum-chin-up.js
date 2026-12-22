import {start,pullstation,pu,V,lerp,D,ss} from './_wA.js';
const rects=pullstation(),y=21.6;
// leaning back as he rises until the lower chest meets the bar
start({primary:'back',secondary:['chest','biceps'],cam:[-29,3,-20],cam2:[28,5,-20],setup:{cam:[-34,2,8]},fault:{red:['shoulders','neck'],cam:[-33,3,-10]},rects,update(r,m){
 pu(r,{gx:2.05,k:1,m,mod:(P,{b,g})=>{const w=ss(0,1,r)*.5+r*.5,p1=-50,a=p1*D,T=V(0,Math.cos(a),Math.sin(a)),F=V(0,-Math.sin(a),Math.cos(a)),H1=V(0,y,0).addScaledVector(T,-3.95).addScaledVector(F,-1.42);
   const h0=V(0,y-11.65,.35),A={pelvis:h0.clone().lerp(H1,w).add(V(0,0,.55*Math.sin(Math.PI*w))),pitch:lerp(-7,p1,w)};
   P.pelvis.lerpVectors(A.pelvis,P.pelvis.clone().add(V(0,-.55,0)),b);P.pitch=lerp(A.pitch,P.pitch+4,b);if(g){P.pelvis.y=lerp(P.pelvis.y,y-13.05,g);P.pelvis.z=lerp(P.pelvis.z,.05,g);P.pitch=lerp(P.pitch,-2,g)}
   P.neck=lerp(lerp(-6,-20,w),P.neck,b);P.head=lerp(lerp(-8,-14,w),P.head,b);P.clav={e:lerp(17,-5,r),p:lerp(0,-14,r)*(1-.6*b)}},
  arm:(S,s,{b})=>({pole:V(.45*s,-1,lerp(.8,lerp(-.9,.1,b),r))}),
  leg:(h,s,o,{b,g})=>{const t=lerp(1,0,b)*r*(1-g);o.A.add(V(0,-.55*t,1.5*t));return o}})}});
