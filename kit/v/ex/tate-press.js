import {start,pose,V,D,DIM,lerp,dir,fk,onBench,legsBench,pairDB} from './_g_press.js';
import * as VA from './_va.js';
const b=onBench(0),db=pairDB();
start({primary:'triceps',secondary:[],first:'lower',cam:[16,17,30],cam2:[-20,20,24],setup:{cam:[-24,17,20]},fault:{red:['elbows','shoulders'],cam:[27,12,18]},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:0,up:42});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(3,0,r)},leg:legsBench(),arm:(S,s)=>{
  const c=lerp(9,65,r)*D,z=lerp(.02,.18,r),a=Math.asin((1.42*Math.cos(c)+.62*Math.sin(c)+.07-Math.abs(S.x)+(DIM.LF+DIM.GR)*Math.sin(c))/DIM.LUP),u=V(s*Math.sin(a),Math.cos(a),z).normalize(),f=V(-s*Math.sin(c),Math.cos(c),0),k=V(-s*Math.cos(c),-Math.sin(c),0),pm=V(0,0,1);
  const G=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP);return VA.up(VA.mix({G,f,k,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(f,-DIM.LF)},fk(S,s,{u:dir(s,192,.05),fa:dir(s,298,.0),g:180}),x),S,s,L.sp,j,{x:2.6})}});db()}});
