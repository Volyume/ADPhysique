import {start,V,lerp,out,bench,DIM,pose,dir,fk,freeThigh,redSide} from './_wM.js';
// seated on a flat bench, elbow braced on the inside of the left thigh (same body as concentration-curl)
export function concentration({cam,cam2,rects=[]},put){const b=bench({y:4.47,z0:1.0,z1:-4.2,w:3.0});redSide(1);
 start({cam,cam2,setup:{cam},fault:{red:['elbows','shoulders'],cam:[12,9,31]},rects:[...b.rects,...rects],update(r,m){const e=m.bad,q=1-m.set,E=V(1.42-.1*q-.55*e,5.55+1.9*q+1.7*e,3.0-.2*q+.5*e);
  const P={pelvis:V(0,5.25,0),pitch:42-20*q-12*e,spine:28-8*q,twist:16-8*q,neck:-24+12*q,head:-16+8*q,clav:{L:{e:-6,p:10},R:{e:-4,p:4}},leg:(H,s)=>({A:V(2.9*s,.71,3.0),pole:V(.5*s,1,.6)}),
   arm:(S,s)=>{if(s<0)return freeThigh(S,s);const u=E.clone().sub(S);return fk(S,s,{u,fa:dir(s,lerp(-4,109,r)+10*e,lerp(-.1,.2,r)),g:lerp(12,38,r)})}};
  for(let i=0;i<9;i++){pose(P);const e=out.L.S.distanceTo(E)-DIM.LUP;P.pitch+=Math.max(-6,Math.min(6,e*9))}pose(P);put(r,m)}})}
