import {start,V,lerp,dumbbell,along,out,bench,DIM} from '../kit.js';
import {pose,dir,fk,freeThigh} from './_e_arms.js';
const b=bench({y:4.47,z0:1.0,z1:-4.2,w:3.0}),db=dumbbell();
start({primary:'biceps',secondary:[],cam:[-4,5,33],rects:b.rects,update(r){
 const E=V(1.42,5.55,3.0);
 const P={pelvis:V(0,5.25,0),pitch:42,spine:28,side:0,twist:16,neck:-24,head:-16,clav:{L:{e:-6,p:10},R:{e:-4,p:4}},leg:(H,s)=>({A:V(2.9*s,.71,3.0),pole:V(.5*s,1,.6)}),
  arm:(S,s)=>{if(s<0)return freeThigh(S,s);const u=E.clone().sub(S);return fk(S,s,{u,fa:dir(s,lerp(-4,109,r),lerp(-.1,.2,r)),g:lerp(12,38,r)})}};for(let i=0;i<9;i++){pose(P);const e=out.L.S.distanceTo(E)-DIM.LUP;P.pitch+=Math.max(-6,Math.min(6,e*9))}pose(P);
 along(db,out.L.G,out.L.k)}});
