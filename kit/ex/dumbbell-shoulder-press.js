import {start,pose,V,D,lerp,reachY,pairDB,box,add,rod,steel,vinyl,rot} from './_a_press.js';
const Y=4.5,db=pairDB();
add(box(2.8,.55,3.3,.24),vinyl(),V(0,Y-.275,.35));const bk=add(box(2.7,6.4,.55,.24),vinyl(),V(0,Y+3.35,-1.42));bk.rotation.x=-6*D;
add(box(.6,Y-.9,.6),steel,V(0,(Y-.9)/2+.3,1.2));add(box(.7,.5,4.4),steel,V(0,Y-.8,-.8));add(box(.6,Y-.9,.6),steel,V(0,(Y-.9)/2+.3,-2.6));rod(V(0,Y-.8,-2.7),V(0,Y+3.6,-1.9),.22,steel);
for(const z of [1.2,-2.6])add(box(3.4,.42,.7),steel,V(0,.24,z));
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[17,5,33],rects:[[0,1.2,3.4,.7],[0,-2.6,3.4,.7]],update(r){
 pose({pelvis:V(0,Y+.9,-.1),pitch:-5,neck:4,clav:{e:lerp(1,17,r)},arm:(S,s)=>({G:V(s*(lerp(3.9,2.3,r)+.3*Math.sin(Math.PI*r)),lerp(12.0,S.y+reachY(.13,-.25-S.z),r),lerp(.35,-.25,r)),k:V(-s,0,.12),pole:V(s*1,lerp(-1,-.4,r),.35)}),
  leg:(H,s)=>({A:V(2.2*s,.71,3.4),pole:V(.35*s,1,.8)})});db()}});
