import {start,V,lerp,ss,sq,barbell,DIM} from './_wI.js';
const bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.5}),GX=4.9,L=(DIM.LUP+DIM.LF)*.982;
// bar locked out over the middle of the foot; it is lowered from there only in the setup
start({primary:'quads',secondary:['glutes','front_delts'],first:'lower',cam:[23,5,29],cam2:[-29,6,15],setup:{cam:[23,5,29]},fault:{red:['shoulders','lower_back'],cam:[29,6,13]},update(r,m){const b=m.bad,q=1-m.set,u=ss(.12,.85,m.set);let G=null;
 sq(r,m,{x:2.0,yaw:21,kp:.46,x0:1.3,sh:[1,34],th:[3,96],p:[0,23],dp:15*b,spine:9*b,dz:-.35*b,nk:-4*b+(q>0?-9*Math.sin(Math.PI*u):0),clav:{e:lerp(2,15,u),p:lerp(4,-5,u)},arm:(S,s)=>{const z=S.z+lerp(1.28,0,ss(.35,1,u))+(lerp(-.05,.28,r)-S.z)*u+2.9*b,dz=z-DIM.GP-S.z,top=DIM.GR+Math.sqrt(L*L-(GX-2.17)**2-dz*dz);G??=V(0,S.y+lerp(.25,top,u),z);
  return {G:V(GX*s,G.y,G.z),k:V(-s,0,0),pole:V(s,lerp(-1,-.35,u),lerp(.6,.3,u))}}});bar.position.copy(G)}});
