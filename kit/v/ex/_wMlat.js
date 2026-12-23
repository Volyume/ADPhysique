// lateral raises, Y raises and upright rows of group wM
import {start as st0,V,Q,D,X,Y,Z,lerp,ss,clamp,rot,out,link,box,add,rod,steel,chrome,dark,plate,tower,pulley,dumbbell,along,DIM,THREE,scene,pose,dir,fk,stand,redSide,vSlouch,vSwing,dbs,kp} from './_wM.js';
import {side,startFault} from './_c_squat_hinge.js';
import {dhandle} from './_b_pull.js';
import {handOnHip} from './_f_glutes_core_neck.js';
export {side,startFault,dhandle,handOnHip};
export const start=o=>st0({primary:'side_delts',...o});
// one straight arm on a cable: th degrees out from hanging, zu/zf how far in front the upper arm and forearm are
export function cabArm(S,s,th,zu,zf){th*=D;const u=V(s*Math.sin(th),-Math.cos(th),zu).normalize(),f=V(u.x,u.y,zf).normalize(),E=S.clone().addScaledVector(u,DIM.LUP),W=E.clone().addScaledVector(f,DIM.LF),k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k).multiplyScalar(s);
 return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:V(.2*s,0,-1)}}
// stack at the figure's right with a low pulley in front of the shins
export function sideLow(XT=-6.4,z=2.4,travel=4.6){const tw=tower({z:0,h:17,travel});tw.position.set(XT,0,.3);tw.rotation.y=Math.PI/2;const P=V(XT+1.15,1.25,z);pulley(P,V(0,0,1));add(box(.9,.9,.5),steel,V(XT+.75,1.25,z-.5));add(box(3,.5,5.4),steel,V(XT+.7,.26,.6));add(box(.5,.5,2.2),steel,V(XT+.35,1.25,z-1));return {tw,P,rects:[[XT+.7,.6,3,5.4]]}}
// leaning away from a post at the figure's right, post held at arm's length. post z = Z0
export const LEAN={PX:-4.75,Z0:.35,deg:17};
export const leanBody=(up,r,arm,o={})=>({pelvis:V(-1.72*up,7.98+.52*up,0),roll:-LEAN.deg*(1-up),clav:{L:{e:lerp(-2,4,r)},R:{e:7}},
  arm:(S,s)=>s>0?arm(S,s):{G:V(LEAN.PX,10.3,LEAN.Z0),k:V(0,1,0),pole:V(-.3,-1,-.5-1.0*up)},leg:(h,s)=>({A:V(-2.25+1.0*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,8*s)}),...o});
// ---- upright row. y1: how far below the shoulder joints the hands stop. mis: shrug | high
export function uprow({gx=2.3,z=1.4,y1=2.35,mis='shrug',high=.75,st=1.3,wide=0,kz=0,set='slouch',barZ=null,...ex},put){
 start({secondary:['traps'],cam:[16,5,33],cam2:[-27,6,21],setup:{cam:[16,5,33]},...ex,fault:{red:mis==='shrug'?['traps']:['shoulders'],cam:[9,5,35],...ex.fault},update(r,m){const b=m.bad,q=1-m.set,h=mis==='high'?b*r:0,sh=mis==='shrug'?b*r:0;
  const P=vSlouch({pelvis:V(0,8.55,0),pitch:lerp(1,-1,r),neck:5*sh+0,clav:{e:lerp(-3,6,r)+22*sh+13*h,p:lerp(4,-3,r)}},q);
  pose({...P,leg:stand(st),arm:(S,s)=>{const L=5.98,y0=S.y-Math.sqrt(L*L-(gx-2.17)**2-(z-S.z)**2)+.06,yy=lerp(y0,S.y-lerp(y1,high,h),r);
   return {G:V(gx*s,yy,z+.18*Math.sin(Math.PI*r)),k:V(-s,0,kz),pole:V(1.0*s,lerp(-.1,lerp(.75,1.6,h),r),lerp(-.75,-.12,r)),curl:1}}});put(r,m)}})}
