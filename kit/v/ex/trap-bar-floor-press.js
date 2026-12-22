import {start,pose,V,D,DIM,lerp,reachY,trapBar,VA,pausePh,seq,layY,headRest} from './_wH.js';
const H=V(0,layY(-90),0),h=headRest(H,-90),GX=3.1,bar=trapBar(GX),EY=.52;
// neutral grip inside the hexagonal frame; upper arms come down onto the floor and stop there
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',reps:1.15,phase:pausePh(1.45,.8,1.05),cam:[24,17,21],cam2:[-25,13,22],setup:{cam:[-25,13,22]},fault:{red:['wrists'],cam:[14,24,22],phase:seq([[0,1,1.5,0,0],[1,1,.6,0,1],[1,1,1.3,1,1],[1,1,.8,1,0],[1,1,.4,0,0],[1,0,1.2,0,0],[0,0,.15,0,0]])},follow:0,rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]],update(r0,M){const x=M.bad,r=Math.max(r0,VA.ss(0,1,1-M.set));let G;
 pose({pelvis:H,pitch:-90,neck:h.neck,head:h.head,clav:{e:-3,p:-4},arm:(S,s)=>{const dx=GX-Math.abs(S.x)-.1,d=Math.sqrt(DIM.LUP**2-(S.y-EY)**2),dz=Math.sqrt(Math.max(0,d*d-dx*dx));
   G=V(0,lerp(S.y+reachY(GX-2.17,.2),EY+DIM.LF+DIM.GR-.04,r),lerp(S.z+.35,S.z+dz-.02,r));const o={G:V(GX*s,G.y,G.z),k:V(0,0,-1),pole:V(s*lerp(.8,.6,r),-.9,.8)};if(x)o.f=V(s*Math.sin(44*D*x),Math.cos(44*D*x),0);return o},
  leg:(q,s)=>({A:V(1.5*s,.71,4.6),pole:V(.15*s,1,.4)})});bar.position.copy(G)}});
