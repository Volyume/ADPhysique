import {start,pose,V,D,lerp,palm,toes,DIM,out} from './_a_press.js';
const Z=5.75,X=2.6,T=-4.4;
start({primary:'front_delts',secondary:['triceps','chest'],first:'lower',cam:[23,6,26],rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[1.1,T-.3,.9,1.2],[-1.1,T-.3,.9,1.2]],update(r){
 const phi=lerp(38,56,r),a=toes(V(0,.1,T),phi,1).A,t=lerp(25,39,r)*D,L=DIM.LT+DIM.LS-.06;
 pose({pelvis:V(0,a.y+L*Math.cos(t),a.z+L*Math.sin(t)),pitch:lerp(134,141,r),neck:lerp(2,-6,r),head:lerp(0,-8,r),clav:{e:lerp(14,6,r)},arm:(S,s)=>({...palm(X,Z,s,8),pole:V(s*.9,.35,-1)}),
  leg:(H,s)=>{const q=toes(V(1.15*s,.1,T),phi,s);return {...q,pole:V(.05*s,-.2,1)}}});}});
