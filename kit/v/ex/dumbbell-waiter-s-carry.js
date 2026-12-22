import {carryDB,V,D,lerp,ss,rot,dumbbell,out,FREE,THREE,armOf} from './_wF3.js';
import {redArm} from './_vf.js';
redArm(1);
const d=dumbbell(),X=V(1,0,0);let tilt=0;
carryDB({primary:'front_delts',secondary:['forearms','abs'],cam:[21,5,31],cam2:[-27,7,22],setup:{cam:[21,5,31]},fault:{red:['wrists','shoulders'],cam:[35,4,6]},base:{R:FREE(3,3.0),h:1,fw:0,L:{ce:13,cp:0,c:.04}},bad:{sp:-5,fw:1},setupPose:(q,p)=>({...p,h:1-q,'L.ce':lerp(13,2,q)}),
 arm:p=>(S,s)=>{if(s<0)return armOf(p,'R')(S,s);const h=p.h,w=p.fw,f=V(lerp(.75,.30,h),.0,-1).normalize(),b=Math.sin(Math.PI*h);
  // wrist first: from beside the shoulder to straight overhead
  const W=V(S.x+lerp(1.15,.10,h)+.35*b,S.y+lerp(.75,5.10,h)-1.05*w,S.z+lerp(.75,.98,h)+1.6*w);tilt=24*w;f.applyQuaternion(rot(X,tilt));const k=V(-1,0,0).addScaledVector(f,f.x).normalize(),pm=f.clone().cross(k);return {G:W.addScaledVector(f,.9).addScaledVector(pm,.3),f,k,pole:V(1,lerp(-1,-.3,h),.3),curl:.04}},
 after(){const o=out.L,pm=o.f.clone().cross(o.k);d.position.copy(o.G).addScaledVector(o.f,.30).addScaledVector(pm,1.36);d.quaternion.setFromUnitVectors(X,pm)}});
