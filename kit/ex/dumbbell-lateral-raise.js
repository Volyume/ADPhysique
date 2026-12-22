import {start,pose,V,D,lerp,rot,dumbbell,along,out,DIM} from '../kit.js';
const db=[dumbbell(),dumbbell()];
start({primary:'side_delts',secondary:[],cam:[14,4,37],update(r){const th=lerp(9,87,r)*D;
 pose({pelvis:V(0,8.55,0),clav:{e:lerp(-1,5,r)},
  arm:(S,s)=>{const u=V(s*Math.sin(th),-Math.cos(th),.14),f=V(u.x,u.y,.42).normalize(),E=S.clone().addScaledVector(u.normalize(),DIM.LUP),W=E.clone().addScaledVector(f,DIM.LF);
   const k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k).multiplyScalar(s);return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:V(s*.2,0,-1).addScaledVector(u,0)}},
  leg:(H,s)=>({A:V(1.5*s,.71,0),pole:V(.1*s,0,1)})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
