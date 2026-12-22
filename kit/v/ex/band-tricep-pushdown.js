import {start,pose,V,lerp,dir,fk,stand,out,link,box,add,rod,steel,chrome,THREE} from './_g_press.js';
import * as VA from './_va.js';
const m=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85}),AY=18.9,AZ=3.7,PZ=7.0;
// rig: post on a wide base, boom with a crossbar the band hangs over
add(box(.8,AY+.5,.8),steel,V(0,(AY+.5)/2,PZ));add(box(5,.5,.9),steel,V(0,.26,PZ));add(box(.8,.5,4),steel,V(0,.26,PZ+.6));add(box(.6,.6,PZ-AZ+.3),steel,V(0,AY,(PZ+AZ)/2+.1));rod(V(-.75,AY,AZ-.1),V(.75,AY,AZ-.1),.2,chrome);
const loop=add(new THREE.TorusGeometry(.33,.12,14,36),m,V(0,AY-.02,AZ-.1));loop.rotation.y=Math.PI/2;
const b=[link(.12,m),link(.12,m)],g=[link(.15,m),link(.15,m)],e=[0,1].map(()=>add(new THREE.SphereGeometry(.15,16,12),m)),J=V(0,AY-.42,AZ-.1);
start({primary:'triceps',secondary:[],first:'lift',cam:[31,6,-13],cam2:[-31,8,-14],setup:{cam:[33,7,8]},fault:{red:['elbows','shoulders'],cam:[36,5,-3]},follow:0,rects:[[0,PZ,5,.9],[0,PZ+.6,.8,4]],update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.5,-.35),pitch:9-5*j+9*x,spine:7*j,neck:-2,clav:{e:-3},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,1+30*j+42*x,.06),fa:dir(s,lerp(114,9,r)+8*j-14*x,lerp(-.14,.02,r)),g:95})});
 ['L','R'].forEach((k,i)=>{const o=out[k],p=o.G.clone().addScaledVector(o.k,.56);g[i].set(o.G.clone().addScaledVector(o.k,-.72),p);e[i].position.copy(p);b[i].set(p,J)})}});
