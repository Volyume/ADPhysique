import {start,pose,V,D,X,Y,lerp,ss,rot,box,add,rod,steel,chrome,dark,plate,THREE,scene,out,Q,DIM} from './_wN.js';
import {seatPad} from './_wN9.js';
import {tube,reach,lap} from './_b_pull.js';
import {armD} from './_wN3.js';
// two plate-loaded levers turn about the shoulders on hubs at the sides. mistake: the shoulders shrug the handles up
const S0=V(2.12,10.72,.35),d0=V(.36,-.86,.42).normalize(),d1=V(.50,.86,.12).normalize(),nx=d0.clone().cross(d1).normalize(),tot=d0.angleTo(d1),n=nx.x>0?nx:nx.clone().negate(),sg=nx.x>0?1:-1,L=5.86,OFF=1.25,HUB=(6.3-S0.x)/n.x;
seatPad(8.4);add(box(.7,8.8,.7),steel,V(0,4.7,3.0));add(box(5.0,.5,.9),steel,V(0,.3,6.2));add(box(14.2,.5,.8),steel,V(0,.3,-1.2));
const mirV=v=>V(-v.x,v.y,v.z),lev=[1,-1].map(s=>{const M=v=>s>0?v:mirV(v),h=M(S0.clone().addScaledVector(n,HUB)),g=new THREE.Group();g.position.copy(M(S0));scene.add(g);const ax=M(n),o1=ax.clone().multiplyScalar(OFF),hb=ax.clone().multiplyScalar(HUB),d=M(d0);
 add(box(.65,h.y+.4,.8),steel,V(6.95*s,(h.y+.4)/2,h.z));add(box(.7,.45,2.5+Math.abs(h.z)),steel,V(6.95*s,.26,(h.z<0?h.z+.5:h.z-.5)/2));const c=add(new THREE.CylinderGeometry(.5,.5,.7,32),dark,hb,g);c.quaternion.setFromUnitVectors(Y,ax);
 rod(hb,o1.clone().addScaledVector(ax,.9),.24,steel,g);const j=o1.clone().addScaledVector(ax,.9),t=j.clone().addScaledVector(d,L);tube([j,t],.2,steel,g);const e=d.clone().multiplyScalar(L);rod(t,e.clone().addScaledVector(ax,.5),.13,chrome,g);rod(e.clone().addScaledVector(ax,.72),e.clone().addScaledVector(ax,-.62),.17,dark,g);
 rod(j.clone().addScaledVector(d,L*.62),j.clone().addScaledVector(d,L*.62).addScaledVector(ax,1.5),.2,chrome,g);for(let i=0;i<2;i++)for(const [R,w,m] of [[1.15,.36,plate],[.98,.41,dark],[.4,.45,plate]]){const q=add(new THREE.CylinderGeometry(R,R,w,56),m,j.clone().addScaledVector(d,L*.62).addScaledVector(ax,.5+i*.42),g);q.quaternion.setFromUnitVectors(Y,ax)}
 return {g,ax:s>0?nx:V(nx.x,-nx.y,-nx.z),d,M}});
start({primary:'rear_delts',secondary:['back'],cam:[-19,11,-31],cam2:[27,9,-24],setup:{cam:[-26,8,25]},fault:{red:['traps','neck'],cam:[-13,10,-33]},rects:[[0,6.2,5,.9],[0,-1.2,14.2,.8],[0,2.6,.9,8.4],[6.95,-1.2,.7,5],[-6.95,-1.2,.7,5]],update(r,m){const b=m.bad,q=1-m.set,t=tot*r;
 lev.forEach(l=>l.g.quaternion.setFromAxisAngle(l.ax,t));
 pose({pelvis:V(0,5.25,0),pitch:6-12*q,neck:-3-6*b*r,clav:{e:lerp(-2,9,r)+17*b,p:lerp(6,-8,r)},leg:(H,s)=>({A:V(1.75*s,.71,2.3),pole:V(.15*s,1,.9)}),
  arm:(S,s)=>{const l=lev[s>0?0:1],e=l.d.clone().multiplyScalar(L).applyQuaternion(l.g.quaternion).add(l.g.position),k=l.M(n).negate();return reach({G:e,k,pole:V(.7*s,lerp(-.2,-.2,r),-1).add(V(.6*b*s,-.3*b,0))},q,{...lap(s,5.25,1.9),via:V(3.6*s,7,3.6)})}})}});
