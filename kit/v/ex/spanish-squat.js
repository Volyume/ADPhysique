import {start,V,lerp,sq,link,bandM,bx,steel,dark,add,THREE,scene,out,reach} from './_wI.js';
// band looped round an upright in front, sits in the crease of both knees; shins stay vertical while the hips go back
const ZP=9.2,PY=4.95,S_=[0,1,2,3,4].map(()=>link(.17,bandM)),J=[0,1,2,3].map(()=>add(new THREE.SphereGeometry(.17,16,12),bandM));bx(.9,13,.9,steel,0,6.5,ZP);bx(5.2,.45,1.0,steel,0,.24,ZP);bx(.9,.45,5.5,steel,0,.24,ZP+.8);bx(1.14,.38,1.14,bandM,0,PY,ZP);
start({primary:'quads',secondary:[],first:'lower',cam:[31,6,10],cam2:[-29,6,14],setup:{cam:[31,6,10]},fault:{red:['hips','lower_back'],cam:[34,6,4]},rects:[[0,ZP,5.2,1],[0,ZP+.8,.9,5.5]],update(r,m){const b=m.bad,q=1-m.set;
 sq(r,m,{x:1.45,yaw:8,kp:.16,sh:[4,-3],th:[12,88],p:[-1,3],slo:.7,dp:44*b,spine:12*b,nk:-10*b,clav:{p:6},arm:(S,s)=>reach(S,s,lerp(lerp(30,80,r),6,q)-38*b,{x:.04+.1*q})});
 const L=out.legL.K,R=out.legR.K,e=.10,P=[V(.5,PY,ZP-.3),V(L.x+.62,L.y-e,L.z-.1),V(L.x+.1,L.y-e-.05,L.z-.68),V(R.x-.1,R.y-e-.05,R.z-.68),V(R.x-.62,R.y-e,R.z-.1),V(-.5,PY,ZP-.3)];S_.forEach((l,i)=>l.set(P[i],P[i+1]));J.forEach((o,i)=>o.position.copy(P[i+1]))}});
