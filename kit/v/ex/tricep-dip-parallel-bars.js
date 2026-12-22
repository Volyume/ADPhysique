import {start,pose,V,D,lerp,box,add,rod,steel,chrome,dark,vinyl,rot} from './_a_press.js';
import * as VA from './_va.js';
const Y=9,X=2.75;
for(const s of [1,-1]){rod(V(X*s,Y,-3.4),V(X*s,Y,3.4),.17,chrome);rod(V(X*s,Y,-1.1),V(X*s,Y,1.5),.2,dark);
 for(const z of [-3.2,3.2]){add(box(.5,Y,.5),steel,V(X*s,Y/2,z))}add(box(.7,.42,8.6),steel,V(X*s,.23,0))}
add(box(5.5,.45,.6),steel,V(0,.24,3.9));add(box(5.5,.45,.5),steel,V(0,1.6,3.2));
start({primary:'triceps',secondary:['chest','front_delts'],first:'lower',cam:[24,8,-25],cam2:[30,7,16],setup:{cam:[30,7,16]},fault:{red:['elbows'],cam:[12,17,-28]},follow:0,rects:[[X,0,.7,8.6],[-X,0,.7,8.6],[0,3.9,5.5,.6]],update(r,M){const x=M.bad,j=1-M.set;
 const w=VA.ss(.45,1,j),fl=VA.ss(0,.6,j);pose({pelvis:V(0,lerp(9.45,6.85,r)-.93*w,lerp(-.35,-.75,r)),pitch:lerp(7,20,r)-5*j,neck:lerp(-3,-8,r),clav:{e:lerp(-4,8,r)},arm:(S,s)=>({G:V(X*s,Y,.2),f:V(s*.72,-.7,.05),k:V(0,.05,1),gr:.62,pole:V(s*(.22+1.5*x),.1+.2*x,-1+.9*x),curl:.95}),
  leg:(H,s)=>{const L=s>0;return VA.unfold(fl,w,s,V(L?-.7:.7,H.y-(L?2.55:3.5),H.z-4.2),L?62:70,H,V(1.1*s,.71,-.25))}})}});
