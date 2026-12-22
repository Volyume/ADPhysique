import {start,pose,V,D,lerp,rot,bench,trunk,front,out} from './_b_pull.js';
import {kbell,hang} from './_l_kb.js';
const X=-1.45,TOP=4.1,bn=bench({y:TOP,z0:-4.4,z1:7.4});bn.position.x=X;const kb=kbell();
start({primary:'back',secondary:['biceps','rear_delts'],cam:[25,17,-19],cam2:[29,12,17],setup:{cam:[29,12,17]},fault:{red:['lower_back','upper_back'],cam:[14,12,-32]},rects:bn.rects.map(q=>[q[0]+X,...q.slice(1)]),update(r,m){const b=m.bad,q=1-m.set;
 const H=V(0,8.0,-1.1),p=80-34*q,E=H.clone().addScaledVector(trunk(p),1.75).addScaledVector(front(p),.55);
 pose({pelvis:H,pitch:p,twist:34*b,neck:-10,head:-6,clav:{L:{e:0,p:lerp(6,-12,r)},R:{e:2,p:4}},
  arm:(S,s)=>s<0?{G:V(-1.95,TOP+.08,S.z+1.75+(b>0?.0:0)).lerp(V(S.x-.5,S.y-5.2,S.z+2.0),q),f:V(.05,-.04,1).lerp(V(0,-1,.35),q).normalize(),k:V(1,0,0),curl:.06,pole:V(-.5,.1,-1)}
   :{G:V(lerp(2.4,3.05,r),lerp(S.y-5.95,E.y+.8*b,r),lerp(S.z+.05,E.z,r)+.5*r*(1-r)),k:V(-.12,0,1),pole:V(.28,lerp(.1,.8,r),-1)},
  leg:(h,s)=>s<0?{A:V(-1.35,TOP+.52,-5.35),pole:V(-.05,-1,.6),foot:rot(V(1,0,0),152)}:{A:V(1.75,.71,-1.35),pole:V(.15,0,1)}});
 hang(kb,'L')}});
