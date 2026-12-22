import {start,V,lerp,link,out,pose,dir,fk,vWing,OH,splitLeg,box,add,rod,steel,chrome,band,THREE} from './_wL.js';
// low anchor on a post behind the lifter, one end of the band in each hand
const m=band(),Z=-8.6,P=V(0,1.5,Z+.95);add(box(.8,9,.8),steel,V(0,4.5,Z));add(box(4.6,.45,.9),steel,V(0,.23,Z));add(box(.8,.45,3.4),steel,V(0,.23,Z-1));{const o=add(new THREE.TorusGeometry(.3,.09,12,32),chrome,V(0,1.5,Z+.66));o.rotation.y=Math.PI/2;rod(V(0,1.5,Z+.3),V(0,1.5,Z+.5),.16,steel)}
const lp=add(new THREE.SphereGeometry(.2,18,14),m,P),b=[link(.11,m),link(.11,m)],g=[link(.15,m),link(.15,m)],e=[0,1].map(()=>add(new THREE.SphereGeometry(.15,14,10),m));
start({...OH,cam:[29,7,17],cam2:[-25,8,-21],setup:{cam:[29,7,17]},rects:[[0,Z,4.6,.9],[0,Z-1,.8,3.4]],update(r0,M){const x=M.bad,q=1-M.set,r=r0+.96*(1-r0)*q;
 pose({pelvis:V(0,8.3,.1),pitch:10-6*q,neck:6-5*q,head:2,clav:{e:16,p:4},leg:splitLeg,arm:(S,s)=>vWing(fk(S,s,{u:dir(s,163,-.03),fa:dir(s,lerp(290,173,r),lerp(-.26,-.03,r)),g:lerp(90,105,r)}),s,x)});
 ['L','R'].forEach((k,i)=>{const o=out[k],p=o.G.clone().addScaledVector(o.k,.55);g[i].set(o.G.clone().addScaledVector(o.k,-.7),p);e[i].position.copy(p);b[i].set(p,P)})}});
