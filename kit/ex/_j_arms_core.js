// shared helpers: arms, core and glutes, round two (group j)
import {V,Q,D,lerp,ss,clamp,rot,out,link,add,steel,dark,chrome,THREE,scene,DIM,box,rod} from '../kit.js';
// rope with the balls on the thumb side and the strands leaving below the little fingers (low pulley work)
export function ropeUp(L=2.6){const st=[0,1].map(()=>[link(.13,dark),link(.13,dark),add(new THREE.SphereGeometry(.27,20,16),dark),add(new THREE.SphereGeometry(.13,14,10),dark)]),j=add(new THREE.SphereGeometry(.2,20,16),steel);
 return {set(P){const T=['L','R'].map(k=>out[k].G.clone().addScaledVector(out[k].k,-.55)),M=T[0].clone().add(T[1]).multiplyScalar(.5),h=Math.sqrt(Math.max(.3,L*L-T[0].distanceToSquared(M))),J=M.clone().addScaledVector(P.clone().sub(M).normalize(),h);
  ['L','R'].forEach((k,i)=>{const o=out[k],e=o.G.clone().addScaledVector(o.k,.72);st[i][0].set(e,T[i]);st[i][1].set(T[i],J);st[i][2].position.copy(e);st[i][3].position.copy(T[i])});j.position.copy(J);return J}}}
export const dbs=(db,ks=['L','R'])=>ks.forEach((k,i)=>{db[i].position.copy(out[k].G);db[i].quaternion.setFromUnitVectors(V(1,0,0),out[k].k)});
// selectorised column at the figure's right side (x = X), pulley at height y. Returns the cable exit point
export function sideStation(tower,pulley,y,z=2.4,travel=3,X0=-6.4,D0=0){const n0=scene.children.length;const tw=tower({z:0,h:18,travel});tw.position.set(X0,0,.3);tw.rotation.y=Math.PI/2;const P=V(X0+1.35,y,z);
 pulley(P,V(0,0,1));add(box(.34,17.2,.34),steel,V(X0+.75,8.9,1.55));add(box(.7,.8,.7),dark,V(X0+.75,y,1.6));add(box(.4,.4,z-1.4),steel,V(X0+1.0,y,(z+1.5)/2-.1));for(const h of [.5,17.4])add(box(1.1,.34,.34),steel,V(X0+.3,h,1.55));
 add(box(3,.5,4.6),steel,V(X0+.7,.26,.4));for(const o of scene.children.slice(n0))o.position.z+=D0;P.z+=D0;return {tw,P,rects:[[X0+.7,.4+D0,3,4.6]],exit:to=>P.clone().add(to.clone().sub(P).cross(V(0,0,1)).normalize().multiplyScalar(-.42))}}
// long single grip for both hands (stacked), straps to a ring. put(centre, axis, towards)
export function grip2(h=.98){const g=link(.17,dark),a=link(.05,dark),b=link(.05,dark),r=add(new THREE.SphereGeometry(.13,14,10),chrome);return (c,k,to)=>{const p=c.clone().addScaledVector(k,h),q=c.clone().addScaledVector(k,-h),d=to.clone().sub(c).normalize(),e=c.clone().addScaledVector(d,1.7);g.set(p,q);a.set(p,e);b.set(q,e);r.position.copy(e);return e}}
export const breath=t=>t<=0||t>=4.7?0:Math.sin(Math.PI*t/2.35)**2;
