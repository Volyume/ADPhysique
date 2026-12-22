import {startLive,pose,V,D,lerp,ss,palm,toes,pikeHip,out,box,add,steel,vinyl} from './_wF.js';
const Z=5.9,X=2.6,YB=3.4,TZ=-2.3,ZB=TZ-.2;
add(box(6.6,.6,2.7,.24),vinyl(),V(0,YB-.3,ZB));add(box(5.4,.45,.6),steel,V(0,YB-.82,ZB));for(const s of [1,-1]){add(box(.55,YB-.9,.55),steel,V(2.2*s,(YB-.9)/2+.2,ZB));add(box(.7,.4,3),steel,V(2.2*s,.22,ZB))}
startLive({secondary:['triceps','chest'],first:'lower',cam:[25,6,24],cam2:[-29,8,18],setup:{cam:[-29,8,18]},rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[2.2,ZB,.7,3],[-2.2,ZB,.7,3]],fault:{red:['hips'],cam:[37,5,4]},update(r,M){const x=M.bad,j=1-M.set,phi=lerp(48,58,r)+20*x,T=V(0,YB+.1,TZ),a=toes(T,phi,1).A;
 const S0=V(0,lerp(5.6,3.35,r)-.35*x,lerp(5.15,6.0,r)+2.95*x),q=pikeHip(a,S0),P=q.H.lerp(V(0,6.65,1.2),j).add(V(0,-.3*Math.sin(Math.PI*j),0));
 pose({pelvis:P,pitch:lerp(q.pitch,108,j),neck:lerp(2,-6,r)-8*x,head:lerp(0,-8,r)-6*x,clav:{e:lerp(14,6,r)},arm:(S,s)=>({...palm(X,Z,s,8),pole:V(s*.9,.35,-1)}),
  leg:(H,s)=>{let t=toes(V(1.1*s,T.y,T.z),phi,s);if(s<0&&j>0){const f=toes(V(-1.1,.12,1.4),40,-1);const w=ss(0,1,j);t={A:t.A.lerp(f.A,w).add(V(0,.6*Math.sin(Math.PI*w),1.0*Math.sin(Math.PI*w))),foot:t.foot.slerp(f.foot,w)}}return {...t,pole:V(.05*s,-.2,1)}}});}});
