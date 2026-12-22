import {start,pose,V,lerp,ss,heel,toes,post,rushP,rod,bx,steel,link,bandMat,legMix,win,rot,Yx} from './_wK2.js';
import {relaxed,redSide} from './_c_squat_hinge.js';
// band from a low post in front over the top of the left foot, heel stays down
const ZP=9.4,PY=.95,ps=post(-3.7,1.2,14),g=ps.grip(11.8),PF=V(.95,0,1.0);bx(.8,4.6,.8,steel,.95,2.3,ZP);bx(3.4,.4,.8,steel,.95,.2,ZP);bx(.8,.4,3.2,steel,.95,.2,ZP+.6);rod(V(.5,PY,ZP),V(1.4,PY,ZP),.54,bandMat);const bl=[link(.12,bandMat),link(.12,bandMat),link(.13,bandMat)];redSide(1);
start({primary:'tibialis',secondary:[],cam:[29,6,15],cam2:[-27,6,18],setup:{cam:[29,6,15]},fault:{red:['tibialis','ankles'],cam:[33,4,6],phase:rushP},rects:[...ps.rects,[.95,ZP,3.4,.8],[.95,ZP+.6,.8,3.2]],update(r,m){toes(0);const q=1-m.set,a=lerp(-2,28,r),u=win(q,.2,.95),F=heel(V(PF.x,0,PF.z),Math.max(0,a),3);
 const H=V(-.32,8.36,-.35);let foot;pose({pelvis:H,pitch:3-2*q,spine:4+9*q,neck:8+5*q,head:10+3*q,clav:{e:-2},arm:(S,s)=>s<0?g(S,s):relaxed(S,s),leg:(h,s)=>{if(s<0)return {A:V(-1.15,.71,-.75),pole:V(-.1,0,1),foot:rot(Yx,-7)};foot=legMix(u,1,{A:V(1.05,.71,-.5),pole:V(.1,0,1),foot:rot(Yx,4)},{...F,pole:V(.1,.05,1)},.5);return foot}});
 const w=(x,y,z)=>V(x,y,z).applyQuaternion(foot.foot).add(foot.A),A=w(.60,-.12,1.0),B=w(-.60,-.12,1.0);bl[2].set(A,B);bl[0].set(A,V(1.42,PY,ZP-.4));bl[1].set(B,V(.48,PY,ZP-.4))}});
