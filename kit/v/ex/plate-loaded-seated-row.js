import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,vinyl,tube,stackPlates,THREE,scene} from './_h_pull.js';
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,9.6),steel,V(0,.3,3.0));for(const [z,w] of [[-1.3,3.8],[7.6,6.4]])add(box(w,.5,.9),steel,V(0,.3,z));
add(box(2.1,3.7,.6,.26),vinyl(),V(0,8.85,1.72));add(box(1.1,2.4,.2),steel,V(0,8.85,2.1));add(box(.7,8.6,.7),steel,V(0,4.6,4.6));add(box(.5,.5,2.6),steel,V(0,8.6,3.3));
const PV=V(0,2.9,4.6),RR=6.05,X=3.6;rod(V(-X-.3,PV.y,PV.z),V(X+.3,PV.y,PV.z),.28,steel);
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.copy(PV);scene.add(g);rod(V((X-.35)*s,0,0),V((X+.35)*s,0,0),.5,dark,g);
 rod(V(X*s,0,0),V(X*s,RR+.75,0),.21,steel,g);for(const d of [-.75,.75])rod(V(X*s,RR+d,0),V(2.55*s,RR+d,0),.12,chrome,g);rod(V(2.55*s,RR-.8,0),V(2.55*s,RR+.8,0),.17,dark,g);
 rod(V(X*s,0,0),V(X*s,0.3,4.3),.21,steel,g);rod(V(X*s,0.3,4.1),V((X+1.7)*s,0.3,4.1),.2,chrome,g);stackPlates(X+.45,s,V(0,0.3,4.1),1.6,2,g);return g});
start({primary:'back',secondary:[],cam:[-26,10,-24],rects:[[0,3,.9,9.6],[0,-1.3,3.8,.9],[0,7.6,6.4,.9]],update(r){
 const a=lerp(14,-32.5,r);lev.forEach(g=>g.quaternion.copy(rot(V(1,0,0),a)));const c=Math.cos(a*D),q=Math.sin(a*D),G=V(0,RR*c,RR*q).add(PV);
 pose({pelvis:V(0,5.25,0),pitch:3,neck:-2,clav:{e:lerp(2,-3,r),p:lerp(10,-11,r)},
  arm:(S,s)=>({G:V(2.55*s,G.y,G.z),k:V(0,c,q),pole:V(s*.5,-.8,lerp(-.3,-1,r))}),leg:(H,s)=>({A:V(1.75*s,.71,2.4),pole:V(.15*s,1,.9)})})}});
