import {facePull} from './_wN2.js';
import {V,lerp,box,add,steel,dark,out,link,THREE} from './_wN.js';
import {BM} from './_h_pull.js';
// band round a post at head height. mistake: straight arms swing apart, the elbows never bend
const Y=15.4,Z=10.6,c=s=>V(.36*s,Y,Z-.42);add(box(.75,17.4,.75),steel,V(0,8.9,Z));add(box(5,.5,.9),steel,V(0,.26,Z));add(box(.8,.5,4.4),steel,V(0,.26,Z));add(box(.95,.4,.95),dark,V(0,Y-.45,Z));{const l=[link(.13,BM),link(.13,BM),link(.13,BM)],a=V(.5,Y,Z+.5),b=V(-.5,Y,Z+.5);l[0].set(c(1),a);l[1].set(a,b);l[2].set(b,c(-1))}for(const s of [1,-1])for(const p of [c(s),V(.5*s,Y,Z+.5)])add(new THREE.SphereGeometry(.13,14,10),BM,p);
const st=[0,1].map(()=>link(.12,BM)),hd=[0,1].map(()=>link(.15,BM));
facePull({primary:'rear_delts',secondary:['back','traps'],cam:[-25,10,-25],cam2:[23,9,-26],fault:{red:['shoulders','elbows'],cam:[-19,13,-28]},rig:{rects:[[0,Z,5,.9],[0,Z,.8,4.4]],after:()=>['L','R'].forEach((k,i)=>{const o=out[k],e=o.G.clone().addScaledVector(o.k,.58),d=o.G.clone().addScaledVector(o.k,-.58),P=c(i?-1:1),n=e.distanceTo(P)<d.distanceTo(P)?e:d;hd[i].set(d,e);st[i].set(n,P)})},
 bad:(a,r,b,s,S)=>{const w=b*r,t=.98*w,d=V(Math.sin(t)*s,.06,Math.cos(t)).normalize();a.G.lerp(S.clone().addScaledVector(d,5.95),Math.min(1,b*1.6)*Math.min(1,r*2));a.k.lerp(V(-.2*s,1,0),w);a.pole.lerp(V(.5*s,-1,-.3),w)}});
