import {start,pose,V,D,DIM,lerp,reachY,barbell,box,add,rod,steel,chrome,VA,pausePh,seq,keepAmber,ss} from './_wB.js';
import {layY,headRest} from './_f_glutes_core_neck.js';
keepAmber({0:'1.',5:'.4'});
const H=V(0,layY(-90),0),h=headRest(H,-90),bar=barbell(),EY=.52,GX=3.55,Z=-7.4,YR=5.6;
// low rack behind the head
for(const s of [1,-1]){add(box(.55,YR+.5,.55),steel,V(4.8*s,YR/2+.25,Z));add(box(.7,.42,3.6),steel,V(4.8*s,.24,Z));rod(V(4.8*s,YR-.1,Z+.2),V(4.8*s,YR-.1,Z+1.0),.13,chrome);rod(V(4.8*s,YR-.1,Z+1.0),V(4.8*s,YR+.45,Z+1.1),.13,chrome)}rod(V(-4.8,.9,Z-.6),V(4.8,.9,Z-.6),.2,steel);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',reps:1.15,phase:pausePh(1.45,.8,1.05),cam:[24,15,21],cam2:[-25,13,20],setup:{cam:[-25,13,20]},fault:{red:['chest','triceps'],dim:0,cam:[17,19,23],phase:seq([[0,1,1.4,0,0],[1,1,.6,0,1],[1,1,1.2,1,1],[1,1,.8,1,0],[1,1,.4,0,0],[1,0,1.2,0,0],[0,0,.15,0,0]])},follow:0,rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2],[4.8,Z,.7,3.6],[-4.8,Z,.7,3.6]],update(r,M){const x=M.bad*r,j=1-M.set;let G;
 pose({pelvis:H,pitch:-90,neck:h.neck,head:h.head,clav:{e:-3+5*x,p:-4+9*x},arm:(S,s)=>{const dx=GX-Math.abs(S.x)-.25,d=Math.sqrt(DIM.LUP**2-(S.y-EY)**2),dz=Math.sqrt(d*d-dx*dx);
   // bottom: upper arm on the floor, forearm upright. mistake: arms go slack, elbows slide out and the bar tips towards the face
   const bot=V(0,EY+DIM.LF+DIM.GR-.04-.62*x,S.z+dz+DIM.GP*.9-1.55*x),top=V(0,S.y+reachY(GX-2.17,.2),S.z+.2);G=VA.rackPos(j,V(0,lerp(top.y,bot.y,r),lerp(top.z,bot.z,r)),YR+.16,-6.6);
   return VA.grab({G:V(GX*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,-.9,lerp(.75,.1,x))},s,j,V(2.7,3.4,-2.6),V(0,-.2,-.3),VA.RK)},
  leg:(q,s)=>({A:V(1.5*s,.71,4.6),pole:V(.15*s,1,.4)})});bar.position.copy(G)}});
