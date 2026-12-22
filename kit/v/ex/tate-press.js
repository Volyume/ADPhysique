import {start,pose,V,D,DIM,lerp,onBench,legsBench,pairDB} from './_g_press.js';
const b=onBench(0),db=pairDB();
start({primary:'triceps',secondary:[],first:'lower',cam:[16,17,30],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:lerp(3,0,r)},leg:legsBench(),arm:(S,s)=>{
  const c=lerp(9,65,r)*D,z=lerp(.02,.18,r),a=Math.asin((1.42*Math.cos(c)+.62*Math.sin(c)+.07-Math.abs(S.x)+(DIM.LF+DIM.GR)*Math.sin(c))/DIM.LUP),u=V(s*Math.sin(a),Math.cos(a),z).normalize(),f=V(-s*Math.sin(c),Math.cos(c),0),k=V(-s*Math.cos(c),-Math.sin(c),0),pm=V(0,0,1);
  const G=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP);return {G,f,k,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(f,-DIM.LF)}}});db()}});
