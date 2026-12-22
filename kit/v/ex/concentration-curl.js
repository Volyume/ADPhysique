import {start,V,lerp,dumbbell,along,out,bench,DIM} from '../kit.js';
import {pose,dir,fk,freeThigh,redSide} from './_e_arms.js';
const b=bench({y:4.47,z0:1.0,z1:-4.2,w:3.0}),db=dumbbell();redSide(1);
start({primary:'biceps',secondary:[],cam:[-4,5,33],cam2:[20,11,21],setup:{cam:[-4,5,33]},fault:{red:['elbows','shoulders']},rects:b.rects,update(r,m){const e=m.bad,q=1-m.set;
 const E=V(1.42-.1*q-.55*e,5.55+1.9*q+1.7*e,3.0-.2*q+.5*e);
 const P={pelvis:V(0,5.25,0),pitch:42-20*q-12*e,spine:28-8*q,side:0,twist:16-8*q,neck:-24+12*q,head:-16+8*q,clav:{L:{e:-6,p:10},R:{e:-4,p:4}},leg:(H,s)=>({A:V(2.9*s,.71,3.0),pole:V(.5*s,1,.6)}),
  arm:(S,s)=>{if(s<0)return freeThigh(S,s);const u=E.clone().sub(S);return fk(S,s,{u,fa:dir(s,lerp(-4,109,r)+10*e,lerp(-.1,.2,r)),g:lerp(12,38,r)})}};for(let i=0;i<9;i++){pose(P);const e=out.L.S.distanceTo(E)-DIM.LUP;P.pitch+=Math.max(-6,Math.min(6,e*9))}pose(P);
 along(db,out.L.G,out.L.k)}});
