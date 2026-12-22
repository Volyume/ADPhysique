import {start,poseT,V,lerp,ss,fk,rot,Y,rod,bx,steel,dark,link,tower,pulley,add,box,win,out,liveFeet} from './_wK.js';
import {cuff} from './_f_glutes_core_neck.js';
import {redSide} from './_c_squat_hinge.js';
import {armMix} from './_d_leg_machines.js';
const tw=tower({z:7.6,h:16.5,travel:3.4}),P=V(.95,1.25,6.1),HY=11.0,HZ=4.9,c=cuff(),cb=link(.06,dark);pulley(P,V(1,0,0));bx(.7,.45,1.5,steel,.95,.75,6.9);bx(3.9,.45,2.4,steel,0,.24,6.7);
for(const s of [1,-1])rod(V(1.6*s,HY,7.4),V(1.6*s,HY,HZ),.15,steel);rod(V(-1.9,HY,HZ),V(1.9,HY,HZ),.16,dark);
redSide(1);const R=[...tw.rects,[0,6.7,3.9,2.4]];start({primary:'hamstrings',secondary:[],cam:[29,5,-16],cam2:[34,5,7],setup:{cam:[34,5,7]},fault:{red:['hips','quads'],cam:[33,5,-7]},rects:R,update(r,m){const b=m.bad,q=1-m.set,u=win(q,.05,.6);
 poseT({pelvis:V(-.12,8.52-.05*b,.55*b),pitch:4-9*b-1*q,spine:14*q,neck:3+8*q,head:4*q,clav:{e:-2,p:4},arm:(S,s)=>armMix(u,{G:V(S.x+.5*s,S.y-5.8,S.z+.35),k:V(-.3*s,0,1),pole:V(.4*s,0,-1),curl:.4},{G:V(1.15*s,HY,HZ),k:V(-s,0,0),pole:V(.7*s,-1,-.3)},V(.2*s,0,.8)),
  leg:(h,s)=>s>0?fk(h,1,lerp(3,0,r)+38*b*r,lerp(20,114,r)-12*q,1,lerp(-14,0,r)*(1-q)):{A:V(-1.05,.71,.05),pole:V(-.08,0,1),foot:rot(Y,-6)}});
 const l=out.legL,e=c.set(l.K,l.A,P);cb.set(e,P.clone().add(V(0,.42,0)));tw.set(r*.9);liveFeet(R)}});
