import {reach,lap,start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,vinyl,tube,stackPlates,THREE,scene} from './_h_pull.js';
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,9.6),steel,V(0,.3,3.0));for(const [z,w] of [[-1.3,3.8],[7.6,6.4]])add(box(w,.5,.9),steel,V(0,.3,z));
add(box(2.1,3.7,.6,.26),vinyl(),V(0,8.85,1.72));add(box(1.1,2.4,.2),steel,V(0,8.85,2.1));add(box(.7,8.6,.7),steel,V(0,4.6,4.6));add(box(.5,.5,2.6),steel,V(0,8.6,3.3));
const PV=V(0,2.9,4.6),RR=6.05,X=3.6;rod(V(-X-.3,PV.y,PV.z),V(X+.3,PV.y,PV.z),.28,steel);
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.copy(PV);scene.add(g);rod(V((X-.35)*s,0,0),V((X+.35)*s,0,0),.5,dark,g);
 rod(V(X*s,0,0),V(X*s,RR+.75,0),.21,steel,g);for(const d of [-.75,.75])rod(V(X*s,RR+d,0),V(2.55*s,RR+d,0),.12,chrome,g);rod(V(2.55*s,RR-.8,0),V(2.55*s,RR+.8,0),.17,dark,g);
 rod(V(X*s,0,0),V(X*s,0.3,4.3),.21,steel,g);rod(V(X*s,0.3,4.1),V((X+1.7)*s,0.3,4.1),.2,chrome,g);stackPlates(X+.45,s,V(0,0.3,4.1),1.6,2,g);return g});
start({primary:'back',secondary:[],cam:[-26,10,-24],cam2:[28,9,-23],setup:{cam:[-34,7,4]},fault:{red:['lower_back','hips']},rects:[[0,3,.9,9.6],[0,-1.3,3.8,.9],[0,7.6,6.4,.9]],update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(14,-32.5,r);lev.forEach(g=>g.quaternion.copy(rot(V(1,0,0),a)));const c=Math.cos(a*D),w=Math.sin(a*D),G=V(0,RR*c,RR*w).add(PV);
 pose({pelvis:V(0,5.25,0),pitch:3-25*b-13*q,neck:-2+8*b,clav:{e:lerp(2,-3,r),p:lerp(10,-11,r)},
  arm:(S,s)=>reach({G:V(2.55*s,G.y,G.z),k:V(0,c,w),pole:V(s*.5,-.8,lerp(-.3,-1,r))},q,{...lap(s,5.25,1.9),via:V(3.3*s,7.6,4.4)}),leg:(H,s)=>({A:V(1.75*s,.71,2.4),pole:V(.15*s,1,.9)})})}});
