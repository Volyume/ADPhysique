import {V,D,X,Y,Z,lerp,ss,out,redSide,pose,stand,vSlouch,rod,box,add,steel,chrome,dark,plate,THREE,scene} from './_wM.js';
import {start,side,handOnHip} from './_wMlat.js';
// pivot out to the working side and a little in front, so the bar's own arc carries the hand up and out
const PV=V(12.6,.75,11.5),bar=new THREE.Group(),yaw=Math.atan2(PV.x-3.2,PV.z-.8);bar.position.copy(PV);scene.add(bar);
{const g=new THREE.Group();g.position.set(PV.x,0,PV.z);g.rotation.y=yaw;scene.add(g);add(box(2.8,.3,2.2),steel,V(0,.15,0),g);for(const s of [1,-1])add(box(.22,1.0,.8),steel,V(.42*s,.7,0),g);rod(V(-.55,.75,0),V(.55,.75,0),.17,chrome,g)}
// arm with the hand placed on the sphere round the pivot
let R=0;const arm=(r,x)=>(S,s)=>{const o=side(S,s,lerp(9,82,r)+x,{zf:lerp(.12,.22,r),soft:lerp(.22,.25,r)});if(!R)R=o.G.distanceTo(PV);const d=o.G.clone().sub(PV).normalize(),G=PV.clone().addScaledVector(d,R);for(let i=0;i<8;i++){const e=G.clone().sub(S),n=e.length();if(n<5.86)break;G.copy(S).addScaledVector(e,5.84/n);G.sub(PV).normalize().multiplyScalar(R).add(PV)}return {G,k:d.clone().multiplyScalar(-1),pole:V(.35,lerp(.1,.1,r),-1),curl:.85,gp:.40}};
const body=(r,m)=>{const b=m.bad,q=1-m.set,H=V(-.0,8.55,0);pose({...vSlouch({pelvis:H.add(V(1.35*b*r,0,0)),side:15*b*r,roll:5*b*r,clav:{L:{e:lerp(-1,4,r)},R:{e:0}}},q),thumb:{R:.3},leg:stand(1.5),arm:(S,s)=>s<0?handOnHip(H,s):arm(r,0)(S,s)})};
body(0,{bad:0,set:1});const L=R;redSide(1);
rod(V(0,0,0),V(0,0,L-3.9),.15,chrome,bar);rod(V(0,0,L-3.95),V(0,0,L-3.7),.4,steel,bar);rod(V(0,0,L-3.7),V(0,0,L+.45),.25,chrome,bar);add(box(.55,.55,1.1),dark,V(0,0,.3),bar);{const c=(r,z,w,m)=>rod(V(0,0,z-w/2),V(0,0,z+w/2),r,m,bar);c(1.1,L-3.4,.36,plate);c(.92,L-3.4,.41,dark);c(.45,L-3.4,.45,plate)}
start({cam:[-15,6,34],cam2:[-26,7,-25],setup:{cam:[-15,6,34]},fault:{red:['lower_back'],cam:[-17,8,-30]},rects:[[PV.x,PV.z,2.6,2.6]],update(r,m){body(r,m);bar.quaternion.setFromUnitVectors(Z,out.L.G.clone().sub(PV).normalize())}});
