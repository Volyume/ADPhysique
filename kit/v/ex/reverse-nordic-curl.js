import {start,pose,V,D,lerp,ss,rot,X,rod,bx,pad,cyl,steel,vinyl,DIM,scene,reach} from './_wI.js';
const KY=1.2,AZ=-DIM.LS+.02,AY=1.08,ry=AY+.98,rz=AZ+.25;
pad(3.6,.42,5.2,0,.39,-1.35);bx(3.4,.2,5.0,steel,0,.12,-1.35);cyl(.42,4.0,vinyl(),scene,V(0,ry,rz));cyl(.16,5.2,steel,scene,V(0,ry,rz));for(const s of [1,-1]){bx(.45,ry+.35,.5,steel,2.6*s,(ry+.35)/2,rz);bx(.5,.35,7.0,steel,2.6*s,.18,-1.9)}bx(5.6,.35,.5,steel,0,.18,-5.2);bx(5.6,.2,.5,steel,0,.1,1.1);
// knees, hips and shoulders stay in one line while the body leans back
start({primary:'quads',secondary:[],first:'lower',cam:[31,6,15],cam2:[-32,6,8],setup:{cam:[31,6,15]},fault:{red:['hips'],cam:[34,6,4]},rects:[[0,-1.35,3.6,5.2],[2.6,-1.9,.5,7],[-2.6,-1.9,.5,7]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(1,50,r)+14*q,H=V(0,KY+(DIM.LT-.005)*Math.cos(a*D),-(DIM.LT-.005)*Math.sin(a*D));
 pose({pelvis:H,pitch:-a+50*b+18*q,spine:12*q+14*b,neck:a*.32+8*q-12*b,head:a*.15+4*q,clav:{e:-1,p:5},arm:(S,s)=>reach(S,s,lerp(78,64,r)-60*q,{x:-.02+.12*q}),leg:(h,s)=>({A:V(.95*s,AY,AZ),pole:V(0,-1,1),foot:rot(X,152)})})}});
