import {start,pose,V,D,lerp,rot,bench,dumbbell,along,out,trunk,front,reach} from './_wA.js';
let zR=0;const X=-1.45,TOP=4.1,bn=bench({y:TOP,z0:-4.4,z1:7.4});bn.position.x=X;const db=dumbbell({r:.66,w:.8,h:1.35});
start({primary:'back',secondary:['biceps'],cam:[27,14,-20],cam2:[32,10,10],setup:{cam:[32,10,8]},fault:{red:['lower_back'],cam:[27,17,-17]},rects:bn.rects.map(q=>[q[0]+X,...q.slice(1)]),update(r,m){const b=m.bad,q=1-m.set;
 const H=V(0,8.0,-1.1),p=80,E=H.clone().addScaledVector(trunk(p),2.05).addScaledVector(front(p),.5);
 pose({pelvis:H,pitch:p-30*q-4*b,twist:44*b,neck:-10+6*q,head:-6,clav:{L:{e:0,p:lerp(6,-12,r)},R:{e:2,p:4}},
  arm:(S,s)=>s<0?(!b&&!q&&(zR=S.z),reach({G:V(-1.95,TOP+.08,zR+1.75),f:V(.05,-.04,1),k:V(1,0,0),curl:.06,pole:V(-.5,.1,-1)},q,{G:V(-1.9,S.y-3.9,S.z+2.4),f:V(.05,-.8,.7),via:V(-2.1,7.6,zR+2.2),curl:.25}))
   :{G:V(lerp(2.35,2.75,r),lerp(S.y-5.95,E.y+1.1*b,r),lerp(S.z+.05,E.z,r)+.5*r*(1-r)),k:V(-.12,0,1),pole:V(.28,lerp(.1,.8,r),-1)},
  leg:(h,s)=>s<0?{A:V(-1.35,TOP+.52,-5.35),pole:V(-.05,-1,.6),foot:rot(V(1,0,0),152)}:{A:V(1.75,.71,-1.35),pole:V(.15,0,1)}});
 along(db,out.L.G,out.L.k)}});
