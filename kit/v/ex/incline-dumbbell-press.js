import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB,bp} from './_a_press.js';
import * as VA from './_va.js';
const b=onBench(32),db=pairDB();
// back pads and their post turn about the seat hinge when the bench is set too steep
const parts=b.g.children.filter(o=>Math.abs(o.rotation.x-32*VA.DD)<1e-6),piv=V(0,4.125,-.9),keep=parts.map(o=>o.position.clone().sub(piv)),post=b.g.children.find(o=>o.geometry.type==='CylinderGeometry');
const tilt=inc=>{const e=inc-32;parts.forEach((o,i)=>{o.rotation.x=inc*VA.DD;o.position.copy(keep[i]).applyQuaternion(VA.rot(V(1,0,0),e)).add(piv)});if(e>0||post.userData.t){post.userData.t=1;const p0=V(0,3.5,-1.3),p1=V(0,3.8+3.4*Math.sin(inc*VA.DD),-.9-3.4*Math.cos(inc*VA.DD)),d=p1.clone().sub(p0);post.position.copy(p0).addScaledVector(d,.5);post.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())}};
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[22,17,24],cam2:[-24,14,22],setup:{cam:[-24,14,22]},fault:{red:['front_delts','shoulders'],phase:VA.pre},follow:0,rects:b.rects,update(q,M){const x=M.bad,j=1-M.set;const r=1-q,inc=32+30*x;const L=VA.lie(j,b.P,b.pt,{inc:32,up:24});const pt=inc-90+(L.pitch-b.pt);tilt(inc);
 pose({pelvis:L.pelvis.clone().add(V(0,-.1*x,.25*x)),pitch:pt,spine:L.spine,neck:-19+L.nk+8*x,head:7,clav:{e:-3,p:-6},arm:(S,s)=>VA.up({G:V(s*(lerp(1.75,4.3,r)+.25*Math.sin(Math.PI*r)),S.y+lerp(reachY(.42,.15),2.0,r),S.z+lerp(.15,1.2,r)),k:V(-s,0,.1),pole:V(s*1,-1,.35)},S,s,L.sp,j,{x:2.6}),leg:legsBench(3.3)});db()}});
