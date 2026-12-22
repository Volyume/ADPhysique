import {start,rackQ,pose,V,D,lerp,box,add,rod,steel,vinyl,kbell,press,onArm} from './_l_kb.js';
const Y=4.5,kb=kbell();
add(box(2.8,.55,3.3,.24),vinyl(),V(0,Y-.275,.35));const bk=add(box(2.7,6.4,.55,.24),vinyl(),V(0,Y+3.35,-1.42));bk.rotation.x=-6*D;
add(box(.6,Y-.9,.6),steel,V(0,(Y-.9)/2+.3,1.2));add(box(.7,.5,4.4),steel,V(0,Y-.8,-.8));add(box(.6,Y-.9,.6),steel,V(0,(Y-.9)/2+.3,-2.6));rod(V(0,Y-.8,-2.7),V(0,Y+3.6,-1.9),.22,steel);
for(const z of [1.2,-2.6])add(box(3.4,.42,.7),steel,V(0,.24,z));
start({primary:'front_delts',secondary:['triceps'],first:'lift',cam:[19,5,32],cam2:[-25,6,26],setup:{cam:[31,5,14]},fault:{red:['lower_back'],cam:[35,5,-2]},rects:[[0,1.2,3.4,.7],[0,-2.6,3.4,.7]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,Y+.9,-.1+.75*b),pitch:-5+20*q+13*b,spine:-34*b+10*q,neck:4+6*q-6*b,clav:{L:{e:lerp(0,16,r),p:lerp(3,0,r)},R:{}},
  arm:(S,s)=>s>0?press(S,s,r,{z:0,o:rackQ(q)}):{G:V(-1.75,6.12,2.25),f:V(.12,-.12,1),k:V(1,0,.1),pole:V(-.8,-.3,-1),curl:.2},leg:(H,s)=>({A:V(2.2*s,.71,3.4),pole:V(.35*s,1,.8)})});onArm(kb,'L')}});
