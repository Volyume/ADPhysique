import {start,pose,V,D,lerp,box,add,rod,steel,dark,vinyl,tower,THREE,scene,DIM} from './_a_press.js';
import * as VA from './_va.js';
const Y=4.5,TOP=16.6,TZ=-4.6,PX=2.17,PZc=-.45,EY=-.35,tw=tower({z:TZ-.9,h:13.6,w:3.4,travel:4});
add(box(3,.6,3.1,.26),vinyl(),V(0,Y-.3,.35));const bk=add(box(2.9,7.2,.6,.26),vinyl(),V(0,Y+3.75,-1.32));bk.rotation.x=-4*D;
add(box(.8,Y-.9,.8),steel,V(0,(Y-.9)/2+.3,.25));add(box(.9,.5,7.4),steel,V(0,.3,-1.7));add(box(3.8,.5,.8),steel,V(0,.3,1.9));add(box(.6,.6,1.6),steel,V(0,Y+4.4,-2.6));
for(const s of [1,-1]){add(box(.55,TOP,.8),steel,V(2.35*s,TOP/2,-3.6));add(box(.7,.42,3),steel,V(2.35*s,.24,-3.6));add(box(.55,.6,4.4),steel,V(2.35*s,TOP+.1,-1.7));add(new THREE.CylinderGeometry(.42,.42,1.1,32),dark,V(PX*s,TOP+.05,PZc))}
add(box(5.2,.6,.6),steel,V(0,TOP+.1,-3.6));add(box(4.7,.45,.5),steel,V(0,Y+4.4,-3.6));add(box(4.7,.45,.6),steel,V(0,.8,-3.6));
const arms=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(PX*s,0,PZc);scene.add(g);g.userData.build=ey=>{const u=DIM.LUP*s;
  add(box(1.35,3.7,.42,.18),vinyl(),V(u,ey+1.95,.72),g);add(box(.4,2.6,.25),steel,V(u,ey+2.1,1.02),g);
  rod(V(u,ey+2.6,1.05),V(u,TOP-.95,1.05),.2,steel,g);add(new THREE.SphereGeometry(.21,18,12),steel,V(u,TOP-.95,1.05),g);rod(V(u,TOP-.95,1.05),V(0,TOP-.95,0),.22,steel,g);rod(V(0,TOP-1.15,0),V(0,TOP-.4,0),.3,steel,g)};return g});
let built=0;
start({primary:'chest',secondary:[],first:'lift',cam:[15,2,34],cam2:[-26,8,24],setup:{cam:[-26,8,24]},fault:{red:['chest','shoulders'],phase:VA.slam,dim:0},follow:0,rects:[...tw.rects,[2.35,-3.6,.7,3],[-2.35,-3.6,.7,3],[0,-1.7,.9,7.4],[0,1.9,3.8,.8]],update(r,M){const x=M.bad,j=1-M.set;
 const az=(lerp(4,110,r)-15*x*(1-r))*D,L=VA.sit(j,V(0,5.38,.2),-4,3);let sy=0;
 pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck,clav:{e:-1+3*x,p:-14*x},arm:(S,s)=>{sy=S.y;const u=V(s*Math.cos(az),0,Math.sin(az)),m=V(-s*Math.sin(az),0,Math.cos(az)),f=V(0,1,0),E=V(PX*s,S.y+EY,PZc).addScaledVector(u,DIM.LUP);
   if(j>0)return VA.raise(j,S,s,V(PX*s,S.y+EY,PZc),u,f,m.clone().cross(f).multiplyScalar(s));return {G:E.clone().addScaledVector(f,DIM.LF+DIM.GR-.03).addScaledVector(m,DIM.GP),f,k:m.clone().cross(f).multiplyScalar(s),pole:V(u.x,-1.2,u.z),curl:.12}},leg:(H,s)=>({A:V(2.0*s,.71,3.5),pole:V(.3*s,1,.8)})});
 if(!built){built=1;arms.forEach(g=>g.userData.build(sy+EY))}
 arms.forEach((g,i)=>g.rotation.y=(i?1:-1)*az);tw.set(r)}});
