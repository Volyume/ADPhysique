import {out,hinge,start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,plate,disc,THREE,scene,hipAt,stand} from './_h_pull.js';
// bar pivots on the floor behind the lifter; both hands wrap under the bar just behind the collar
const PV=V(0,.75,-9.1),L=12.8,bar=new THREE.Group();bar.position.copy(PV);scene.add(bar);
add(box(2.8,.3,2.2),steel,V(0,.15,PV.z));for(const s of [1,-1])add(box(.22,1.0,.8),steel,V(.42*s,.7,PV.z));rod(V(-.55,PV.y,PV.z),V(.55,PV.y,PV.z),.17,chrome);add(box(.55,.55,1.1),dark,V(0,0,.35),bar);
rod(V(0,0,.6),V(0,0,L+1.35),.15,chrome,bar);rod(V(0,0,L+1.35),V(0,0,L+1.6),.4,steel,bar);rod(V(0,0,L+1.6),V(0,0,L+3.1),.25,chrome,bar);
for(const [R,w,m] of [[1.15,.42,plate],[.97,.47,dark],[.45,.5,plate]])for(const q of [0,.47]){const o=disc(R,w,m,V(0,0,L+1.85+q),bar);o.rotation.set(Math.PI/2,0,0)}
start({primary:'back',secondary:['biceps'],cam:[-24,15,-25],cam2:[26,9,-24],setup:{cam:[-33,8,-8]},fault:{red:['traps','lower_back']},rects:[[0,PV.z,2.8,2.2]],update(r,m){const b=m.bad,q=1-m.set;
 let a=lerp(20.3,31,r)+4*b+12.7*q,h=hinge(36,9,57,b,q,{t:[18,5,30]}); const go=()=>{bar.quaternion.copy(rot(V(1,0,0),-a));bar.updateMatrixWorld();const k=V(0,0,1).applyQuaternion(bar.quaternion);
 pose({pelvis:h.H,pitch:h.p,neck:-10*(1-.7*q),head:-8*(1-.7*q)*(1-b),clav:{e:lerp(0,-2,r)+16*b,p:lerp(8,-12,r)*(1-.8*b)},
  arm:(S,s)=>({G:V(0,0,L+(s>0?.52:-.52)).applyMatrix4(bar.matrixWorld),k,pole:V(.5*s,lerp(.1,.6,r),-1)}),leg:stand(1.75,8)})};go();if(b||q)for(let i=0;i<8&&out.miss>.125;i++){a+=(out.miss-.121)/(10*D);go()}}});
