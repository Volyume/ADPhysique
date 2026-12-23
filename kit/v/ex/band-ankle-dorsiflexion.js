import {start,pose,V,lerp,longSit,propped,toes,link,bandMat,out,bx,steel,dark,rod,add,THREE} from './_wK2.js';
import {redSide} from './_c_squat_hinge.js';
redSide(1);
// band over the top of the left foot, held by a low post beyond the feet
const ZP=13.4,PY=1.5;bx(.8,4.6,.8,steel,.95,2.3,ZP);bx(3.4,.4,.8,steel,.95,.2,ZP);bx(.8,.4,3.2,steel,.95,.2,ZP+.6);const bl=[link(.11,bandMat),link(.11,bandMat),link(.12,bandMat)];rod(V(.5,PY,ZP),V(1.4,PY,ZP),.55,bandMat);
start({primary:'tibialis',secondary:[],cam:[27,9,14],cam2:[-29,9,9],setup:{cam:[27,9,14]},fault:{red:['quads','knees'],cam:[31,7,9]},rects:[[0,0,3.4,2.4],[.95,3.6,1.3,6.6],[-.95,3.6,1.3,6.6],[.95,ZP,3.4,.8],[.95,ZP+.6,.8,3.2]],update(r,m){toes(0);const b=m.bad,q=1-m.set,a=lerp(34,-16,r)+20*b*r,H=V(0,.98,0),kb=6+36*b*r;
 let P=-35;for(let i=0;i<9;i++){pose({pelvis:H,pitch:P,spine:6+6*q,neck:24+6*q,head:8+4*q,clav:{e:3,p:-5},arm:(S,s)=>({G:V(S.x+.3*s,.10,S.z-1.0),f:V(.45*s,.17,-1),k:V(-s,0,-.45),pole:V(.35*s,.1,-1),curl:0}),leg:(h,s)=>longSit(h,s,s>0?{kn:kb,a}:{kn:6,a:10})});if(out.miss<.03)break;P-=3}
 const ft=longSit(H,1,{kn:kb,a}),w=(x,y,z)=>V(x,y,z).applyQuaternion(ft.foot).add(ft.A),A=w(.60,-.12,1.02),B=w(-.60,-.12,1.02);bl[2].set(A,B);bl[0].set(A,V(1.42,PY,ZP-.4));bl[1].set(B,V(.48,PY,ZP-.4))}});
