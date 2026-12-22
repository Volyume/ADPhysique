import {reach,lap,start,pose,V,D,lerp,rot,tower,link,box,add,rod,steel,chrome,dark,vinyl,tube,pulley,THREE,scene} from './_b_pull.js';
const ZT=8.6,tw=tower({z:ZT,h:13,travel:3});
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.8,.5,.8),steel,V(0,.3,-1.2));
add(box(2.1,3.7,.6,.26),vinyl(),V(0,8.85,1.72));add(box(1.1,2.4,.2),steel,V(0,8.85,2.1));add(box(.7,8.6,.7),steel,V(0,4.6,4.3));add(box(.5,.5,2.2),steel,V(0,8.6,3.2));
const PV=V(0,2.6,3.45),RR=6.4;add(box(7.4,.6,.6),steel,V(0,2.6,3.45));add(box(.7,2.3,.7),steel,V(0,1.4,3.45));
for(const s of [1,-1])rod(V(2.9*s,2.6,3.45),V(3.75*s,2.6,3.45),.42,dark);
const lev=new THREE.Group();lev.position.copy(PV);scene.add(lev);
for(const s of [1,-1]){tube([V(3.5*s,0,0),V(3.5*s,6.5,0)],.2,steel,lev);rod(V(3.5*s,5.7,0),V(2.55*s,5.7,0),.11,chrome,lev);rod(V(3.5*s,7.1,0),V(2.55*s,7.1,0),.11,chrome,lev);rod(V(3.5*s,6.4,0),V(3.5*s,7.1,0),.2,steel,lev);rod(V(2.55*s,5.6,0),V(2.55*s,7.2,0),.17,dark,lev)}
start({primary:'back',secondary:['biceps'],cam:[-26,9,-25],cam2:[28,8,-23],setup:{cam:[-34,7,4]},fault:{red:['lower_back','hips']},rects:[[0,ZT,5.3,1.2],[0,-1.2,3.8,.8],[0,3.6,.9,10]],update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(17.5,-19,r);lev.quaternion.copy(rot(V(1,0,0),a));
 const G=V(0,RR*Math.cos(a*D),RR*Math.sin(a*D)).add(PV),k=V(0,Math.cos(a*D),Math.sin(a*D));
 pose({pelvis:V(0,5.25,0),pitch:3-25*b-13*q,neck:-2+8*b,clav:{e:lerp(2,-3,r),p:lerp(10,-10,r)},
  arm:(S,s)=>reach({G:V(2.55*s,G.y,G.z),k,pole:V(s*.55,-.8,lerp(-.3,-1,r))},q,{...lap(s,5.25,1.9),via:V(3.3*s,7.6,4.4)}),leg:(H,s)=>({A:V(1.75*s,.71,2.5),pole:V(.15*s,1,.9)})});tw.set(r)}});
