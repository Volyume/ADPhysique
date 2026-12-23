import {start,V,lerp,ss,win,longSit,toes,link,bandMat,out,rot,Yx} from './_wK2.js';
import {pose} from './_e_arms.js';
import {redSide} from './_c_squat_hinge.js';
redSide(1);const bl=[link(.11,bandMat),link(.11,bandMat),link(.12,bandMat),link(.12,bandMat)],hp=.98;
start({primary:'calves',secondary:[],cam:[29,8,15],cam2:[32,8,-9],setup:{cam:[29,8,15]},fault:{red:['knees','quads'],cam:[32,7,7]},rects:[[0,0,3.4,2.4],[.95,3.6,1.3,6.6],[-.95,3.6,1.3,6.6]],update(r,m){toes(0);const b=m.bad,q=1-m.set,a=lerp(-12,38,r),H=V(0,hp,0),kn=lerp(6,4,r)+(b>0?lerp(8,34,1-r)*b*(1-.35*r):0),kb=6+30*b*(1-.25*r);
 pose({pelvis:H,pitch:-6+4*q,spine:14+14*q,neck:4+6*q,head:4+4*q,clav:{e:-2,p:2},arm:(S,s)=>({G:V((s>0?.62:-.30)*1+0,lerp(3.55,2.9,q),lerp(2.45,3.1,q)),k:V(-s*.35,1,-.25),pole:V(s,-.6,-.7)}),leg:(h,s)=>longSit(h,s,s>0?{kn:kb,a}:{kn:6,a:8})});
 // band under the ball of the left foot, both strands back to the hands
 const f=out.legL,Q_=rot(Yx,2),ft=longSit(H,1,{kn:kb,a});const w=(x,y,z)=>V(x,y,z).applyQuaternion(ft.foot).add(ft.A),A=w(.56,-.70,1.05),B=w(-.56,-.70,1.05);bl[0].set(A.clone().add(V(0,0,.06)),B.clone().add(V(0,0,.06)));
 bl[1].set(A,w(.62,.05,1.0));bl[2].set(w(.62,.05,1.0),out.L.G);bl[3].set(w(-.62,-.65,1.05),out.R.G)}});
