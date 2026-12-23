// shared helpers of group wM: curls, neck work, lateral and Y raises, upright rows
import {start as start0,V,Q,D,lerp,ss,clamp,rot,out,link,box,add,rod,steel,chrome,dark,plate,vinyl,tower,pulley,barbell,dumbbell,along,bench,DIM,THREE,scene,B,bi} from '../kit.js';
import {pose,dir,fk,stand,holdBar,cbar,dhandle,redSide,vWing,vAtStart,hang,palm,vHinge,vSlouch,vSwing,band,preacher,PRE,preLeg,vOff,ez,EZX,EZY,EZA,freeThigh,onThigh} from './_e_arms.js';
import * as VA from './_va.js';
import {dbs,sideStation} from './_j_arms_core.js';
import {kp,topHalf} from './_wA.js';
export * from '../kit.js';
export {pose,dir,fk,stand,holdBar,cbar,dhandle,redSide,vWing,vAtStart,hang,palm,vHinge,vSlouch,vSwing,band,preacher,PRE,preLeg,vOff,ez,EZX,EZY,EZA,freeThigh,onThigh,VA,dbs,sideStation,kp,topHalf};
export const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
export const start=o=>start0({primary:'biceps',secondary:[],follow:0,...o});
// low pulley in front of (z>0) or behind (z<0) the lifter, stack beyond it
export function pulleyAt({x=0,y=1.3,z=5.8,gap=1.8,h=17,travel=3.4,w=3.9}={}){const g=Math.sign(z)*gap,tw=tower({x,z:z+g,h,travel,w}),P=V(x,y,z);pulley(P);if(y<8)add(box(.6,.4,gap+.1),steel,V(x,y-.6,z+g*.6));else add(box(.6,.5,gap+.1),steel,V(x,y+.6,z+g*.5));return {tw,P,rects:tw.rects}}
// arm from a free upper arm and forearm direction and any thumb direction
export function fkd(S,s,{u,fa,k,w=0,curl=1,gr=DIM.GR,gp=DIM.GP}){u=u.clone().normalize();fa=fa.clone().normalize();k=k.clone().addScaledVector(fa,-k.dot(fa)).normalize();const p0=fa.clone().cross(k).multiplyScalar(s),f=fa.clone().multiplyScalar(Math.cos(w*D)).addScaledVector(p0,Math.sin(w*D)).normalize(),pm=f.clone().cross(k).multiplyScalar(s);
 return {G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(fa,DIM.LF).addScaledVector(f,gr).addScaledVector(pm,gp),f,k,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(fa,-DIM.LF),curl,gr,gp}}
export const BODY=V(0,8.55,0);
// ---- standing curl held in both hands or one per hand. put(r,m) places the equipment after the pose
// g: 0 palm up, 90 neutral, 180 palm down. fault: swing | elbow | wrist | none
export function curl({mis='elbow',g=0,g1=null,u0=4,ux=.08,fa=[19,137],fx=[.05,.05],gx=null,st=1.35,hinge=0,q0=0,set='hinge',curl:cu=1,wr=-52,ub=52,thumb,...ex},put){
 start({cam:[17,6,31],cam2:[-26,7,21],setup:{cam:[17,6,31]},...ex,fault:{...(mis==='swing'?{mode:'redo',red:['lower_back','hips']}:mis==='wrist'?{red:['wrists']}:{red:['shoulders','front_delts']}),cam:[31,6,14],...ex.fault},update(r,m){const q=1-m.set,b=mis==='swing'?0:m.bad,e=mis==='elbow'?b:0,w=mis==='wrist'?b:0;
  let P={pelvis:BODY.clone(),clav:{e:-1+4*e}},sw=0;P=set==='hinge'?vHinge(P,q):vSlouch(P,q);if(mis==='swing')[P,sw]=vSwing(P,r,m,1.1);
  pose({...P,thumb,leg:stand(st),arm:(S,s)=>fk(S,s,{u:dir(s,u0+ub*e+17*sw+hinge*q,ux),fa:dir(s,lerp(...fa,r)+.42*ub*e+hinge*q,lerp(...fx,r)),g:(g1==null?g:lerp(g,g1,r))+q0*q,gx,w:wr*w,curl:cu})});put(r,m)}})}
// ---- drag curl: the load slides up the front of the body, elbows go back. z: distance in front of the shoulder line
export function drag({z=1.25,gx=2.2,k=(s)=>V(s,0,0),y0=5.72,y1=2.2,set='hinge',st=1.35,gp=DIM.GP,...ex},put){
 start({cam:[29,6,17],cam2:[-24,7,24],setup:{cam:[24,6,24]},...ex,fault:{red:['elbows','front_delts'],cam:[34,6,8],...ex.fault},update(r,m){const b=m.bad,q=1-m.set;let P={pelvis:BODY.clone(),clav:{e:lerp(-2,1,r),p:lerp(2,-7,r)+9*b}};P=set==='hinge'?vHinge(P,q):vSlouch(P,q);
  pose({...P,leg:stand(st),arm:(S,s)=>{const a=q*(set==='hinge'?0:0),c=fk(S,s,{u:dir(s,4+30*b*r,.08),fa:dir(s,lerp(19,118,r)+10*b,.03),gx}),y=S.y-lerp(y0,y1,r);const G=V(gx*s,y,z+.12*Math.sin(Math.PI*Math.min(1,r*1.4))+(S.z+.35)*.0);G.z+=q*(P.pitch||0)*D*0;if(q)G.z=lerp(z,S.z+.95,Math.min(1,q*1.0));
   const o={G,k:k(s),pole:V(.12*s,lerp(-.6,-.15,r),-1),curl:1,gp};if(b){o.G=G.clone().lerp(c.G,b);o.pole=o.pole.lerp(c.pole.clone().normalize(),b)}return o}});put(r,m)}})}
