import {start,pose,V,lerp,ss,rot,hip,DIM,Y} from './_i_legs.js';
start({primary:'quads',secondary:[],first:'lower',cam:[26,5,26],update(r){
 const H=hip(lerp(1,33,r),lerp(3,97,r)),p=lerp(1,33,r),a=lerp(9,78,ss(0,1,r)*.55+r*.45)*Math.PI/180;
 pose({pelvis:H,pitch:p,neck:-p*.4,head:-p*.25,clav:{e:-1,p:0},
  arm:(S,s)=>{const u=V(s*lerp(.13,-.1,r),-Math.cos(a),Math.sin(a)).normalize(),f=V(u.x,u.y+.16,u.z+.12).normalize();return {G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR),f,k:V(-s*lerp(.1,.35,r),1,lerp(1,.2,r)),pole:V(.35*s,-.6,-1),curl:.14}},
  leg:(h,s)=>({A:V(1.85*s,.71,0),pole:V(.38*s,.1,1),foot:rot(Y,17*s)})})}});
