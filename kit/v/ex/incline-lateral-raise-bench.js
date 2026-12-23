import {V,D,X,Y,Z,lerp,ss,out,redSide,pose,rot,dumbbell,along,bench,DIM,THREE,scene} from './_wM.js';
import {start} from './_wMlat.js';
import {flat} from './_wMneck.js';
// lying on the right side against a 45 degree back pad (bench turned so that its head end is at -x)
const A=45,b0=bench({y:4.2,z0:1.7,back:A,zh:-1.0,w:3.0}),db=dumbbell();b0.rotation.y=Math.PI/2;redSide(1);
const R=V(Math.cos(A*D),Math.sin(A*D),0),U=V(-Math.sin(A*D),Math.cos(A*D),0),q0=rot(Z,A);   // body left and body up
const H=V(-1.0,4.2,0).addScaledVector(U,1.5).addScaledVector(R,1.72);
start({cam:[4,7,36],cam2:[-20,9,-29],setup:{cam:[4,7,36]},fault:{mode:'redo',red:['shoulders','lower_back']},rects:b0.rects.map(([x,z,w,d])=>[z,x,d,w]),update(r,m){const b=m.f?m.bad:0,q=1-m.set,sw=m.f?Math.sin(Math.PI*Math.min(1,r*1.5)):0;
 const th=(lerp(3,82,r)-0*q+30*b*r)*D;pose({pelvis:H,roll:A-7*b*r,side:6-14*b*r+0*q,twist:-16*sw+4,spine:4+10*q,neck:2,clav:{L:{e:lerp(-2,3,r)+10*b*r,p:2},R:{e:4,p:30}},
  arm:(S,s)=>{if(s<0)return flat(S.clone().addScaledVector(U,1.9).addScaledVector(R,.75).add(V(0,0,2.35)),U.clone().multiplyScalar(.75).addScaledVector(R,.45).add(V(0,0,-.25)),V(0,0,-1).addScaledVector(R,-.2),s,U.clone().multiplyScalar(-1).add(V(.2,-.3,.8)),.2);
   const l=v=>v.applyQuaternion(q0),u=l(V(Math.sin(th),-Math.cos(th),lerp(.10,.14,r)).normalize()),f=l(V(Math.sin(th),-Math.cos(th),lerp(.30,.40,r)).normalize()),k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k);
   return {G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:V(0,.1,-1)}},
  leg:(h,s)=>({A:s>0?V(5.0,.71,-.9):V(4.4,.71,1.5),pole:V(.25,.2,1),foot:rot(Y,20)})});along(db,out.L.G,out.L.k)}});
