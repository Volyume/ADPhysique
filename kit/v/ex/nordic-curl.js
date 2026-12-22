import {dropFault,start,pose,V,D,lerp,ss,rot,rod,bx,pad,cyl,steel,vinyl,dark,DIM,scene,X} from './_i_legs.js';
const KY=1.2,K=V(.95,KY,0),AZ=-DIM.LS+.02,AY=1.08,ry=AY+.56+.42,rz=AZ+.25;
pad(3.6,.42,5.2,0,.39,-1.35);bx(3.4,.2,5.0,steel,0,.12,-1.35);cyl(.42,4.0,vinyl(),scene,V(0,ry,rz));cyl(.16,5.2,steel,scene,V(0,ry,rz));for(const s of [1,-1]){bx(.45,ry+.35,.5,steel,2.6*s,(ry+.35)/2,rz);bx(.5,.35,7.0,steel,2.6*s,.18,-1.9)}bx(5.6,.35,.5,steel,0,.18,-5.2);bx(5.6,.2,.5,steel,0,.1,1.1);
start({primary:'hamstrings',secondary:[],first:'lower',cam:[31,7,-14],cam2:[-31,7,-14],setup:{cam:[31,7,10]},fault:{red:['hamstrings','knees'],cam:[33,7,-6],phase:dropFault},rects:[[0,-1.35,3.6,5.2],[2.6,-1.9,.5,7],[-2.6,-1.9,.5,7]],update(r,m){const w=1-ss(0,.95,m.set),a=lerp(2,75,r),q=rot(X,a),H=V(0,KY,0).add(V(0,DIM.LT-.005,0).applyQuaternion(w?rot(X,a-48*w):q)),b=ss(.55,1,r),t=lerp(4,88,Math.min(1,r*1.05));
 pose({pelvis:H,pitch:a+14*w,spine:12*w,neck:-a*.16+8*w,head:-a*.14,clav:{e:-1,p:lerp(2,8,r)},
  arm:(S,s)=>{const o=V(-.25*s,-1.15,2.0).applyQuaternion(q).add(S);return {G:o.lerp(V(S.x+.55*s,.03,S.z+.75),b),f:V(-.05*s,Math.cos(t*D),Math.sin(t*D)),k:V(-s,0,0),pole:V(.75*s,-1,-.7).applyQuaternion(rot(X,a*.75)),curl:.1}},
  leg:(h,s)=>({A:V(.95*s,AY,AZ),pole:V(0,-1,1),foot:rot(X,152)})})}});
