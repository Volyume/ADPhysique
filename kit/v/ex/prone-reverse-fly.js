import {start,pose,V,D,lerp,out,DIM,highbench,proneLegs} from './_b_pull.js';
const TOP=7.0,b=highbench({top:TOP}),PY=TOP+1.17;
start({primary:'rear_delts',secondary:['back'],cam:[-17,17,-29],rects:b.rects,update(r){
 const th=lerp(3,87,r)*D;
 pose({pelvis:V(0,PY,0),pitch:90,neck:-7,head:-5,clav:{e:0,p:lerp(8,-13,r)},
  arm:(S,s)=>{const u=V(s*Math.sin(th),-Math.cos(th),lerp(0,.06,r)).normalize(),n=V(s*Math.cos(th),Math.sin(th),0),f=u.clone().addScaledVector(n,-.12).normalize(),E=S.clone().addScaledVector(u,DIM.LUP),W=E.clone().addScaledVector(f,DIM.LF),k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k).multiplyScalar(s);
   return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:n,curl:.3}},
  leg:proneLegs(PY-.25)})}});
