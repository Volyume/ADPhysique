import {start,V,D,lerp,ss,pose,dir,fk,vWing,vAtStart,VA,seatLegs,link,out,box,add,rod,steel,chrome,dark,plate,THREE,scene} from './_wL.js';
import {seatPad} from './_wB.js';
// lever turns in line with the elbows, plates ride on it outside the arms
const pad=seatPad({rec:8,backH:5.4}),PX=3.9,EY=13.25,EZ=.75,TZ=-5.4,L=new THREE.Group();L.position.set(0,EY,EZ);scene.add(L);
add(box(3.8,.5,.8),steel,V(0,.3,1.9));add(box(.9,.5,8.2),steel,V(0,.3,-1.9));add(box(9.4,.5,.8),steel,V(0,.3,TZ));add(box(9.5,.5,.7),steel,V(0,9.0,TZ));
for(const s of [1,-1]){add(box(.6,EY,.8),steel,V(4.5*s,EY/2+.3,TZ));add(box(.7,.45,3.4),steel,V(4.5*s,.26,TZ+.2));add(box(.45,.6,EZ-TZ+.8),steel,V(4.5*s,EY,(EZ+TZ)/2));rod(V(4.75*s,EY,EZ),V((PX-.25)*s,EY,EZ),.24,chrome);const h=add(new THREE.CylinderGeometry(.48,.48,.45,36),dark,V(PX*s,0,0),L);h.rotation.z=Math.PI/2}
// lever along local -y (the way the forearms point)
const R=3.55;for(const s of [1,-1]){rod(V(PX*s,0,0),V(PX*s,-R,0),.22,steel,L);add(new THREE.SphereGeometry(.22,18,12),steel,V(PX*s,-R,0),L);rod(V(1.15*s,-R,0),V(2.85*s,-R,0),.19,dark,L);rod(V(PX*s,-2.7,0),V((PX+2.0)*s,-2.7,0),.18,chrome,L);
 for(let i=0;i<2;i++)for(const [r,w,m] of [[1.3,.38,plate],[1.12,.43,dark],[.45,.46,plate]]){const o=add(new THREE.CylinderGeometry(r,r,w,48),m,V((PX+.9+.46*i)*s,-2.7,0),L);o.rotation.z=Math.PI/2}}rod(V(-PX,-R,0),V(PX,-R,0),.13,chrome,L);
start({primary:'triceps',secondary:[],follow:0,cam:[25,6,24],cam2:[-24,10,21],setup:{cam:[25,6,24]},fault:{phase:vAtStart(.7),red:['elbows','shoulders'],cam:[7,6,33]},rects:[[0,1.9,3.8,.8],[0,-1.9,.9,8.2],[0,TZ,8.2,.8],[4.5,TZ+.2,.7,3.4],[-4.5,TZ+.2,.7,3.4]],update(r0,M){const x=M.bad,j=1-M.set,r=r0+.93*(1-r0)*ss(0,.8,j),a=lerp(284,186,r),d=dir(1,a),G=V(0,EY,EZ).addScaledVector(d,R);L.rotation.x=-a*D;
 const b=VA.sit(j,V(0,5.38,.2),-6,2,.5);pose({pelvis:b.pelvis,pitch:b.pitch,spine:b.spine,neck:b.neck,clav:{e:16,p:4},leg:seatLegs(3.5,2.0),arm:(S,s)=>{const E=V(2.05*s,EY,EZ),u=E.sub(S).normalize();return vWing({G:V(1.95*s,G.y,G.z),k:V(-s,0,0),pole:u.clone().multiplyScalar(2.57).addScaledVector(d,-2.63)},s,x,2.6)}})}});
