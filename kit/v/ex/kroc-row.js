import {reach,start,pose,V,D,lerp,ss,rot,bench,dumbbell,along,out,trunk,front} from './_wG.js';
let zR=0;const X=-1.45,TOP=4.1,bn=bench({y:TOP,z0:-4.4,z1:7.4});bn.position.x=X;const db=dumbbell({r:.86,w:1.15,h:1.35});
// two strong reps with a little body swing, lowered under control
const ph=t=>{for(const t0 of [.1,2.4]){const u=t-t0;if(u>0&&u<2.15)return u<.6?ss(0,.6,u):u<.75?1:1-ss(.75,2.15,u)}return 0};
const fall=u=>u<.52?[u<.14?ss(0,.14,u):u<.20?1:u<.27?1-Math.min(1,(u-.20)/.065)**2:0,ss(.18,.25,u)*(1-ss(.42,.51,u)),1]:[u<.68?ss(.53,.68,u):u<.72?1:1-ss(.72,.985,u),0,0];
start({primary:'back',secondary:['biceps'],cam:[25,17,-19],cam2:[33,9,8],setup:{cam:[33,9,8]},phase:ph,reps:2,samples:[0,.33,.66,1],fault:{red:['shoulders','lower_back'],cam:[29,13,-15],phase:fall},rects:bn.rects.map(q=>[q[0]+X,...q.slice(1)]),update(r,m){const b=m.bad,q=1-m.set;
 const H=V(0,8.0,-1.1),p=80,E=H.clone().addScaledVector(trunk(p),1.55).addScaledVector(front(p),.35),sw=ss(0,.75,r),tw=lerp(-6,13,sw)-17*b,z=p-5*sw-30*q+3*b;
 pose({pelvis:H,pitch:z,twist:tw,neck:-10+6*q,head:-6,clav:{L:{e:0,p:lerp(9,-13,r)+9*b},R:{e:2,p:4}},
  arm:(S,s)=>s<0?(!b&&!q&&!zR&&(zR=S.z),reach({G:V(-1.95,TOP+.08,zR+1.75),f:V(.05,-.04,1),k:V(1,0,0),curl:.06,pole:V(-.5,.1,-1)},q,{G:V(-1.9,S.y-3.9,S.z+2.4),f:V(.05,-.8,.7),via:V(-2.1,7.6,zR+2.2),curl:.25}))
   :{G:V(lerp(2.35,2.75,r),lerp(S.y-5.97,E.y,r),lerp(S.z+.05,E.z,r)+.5*r*(1-r)),k:V(-.12,0,1),pole:V(.28,lerp(.1,.8,r),-1)},
  leg:(h,s)=>s<0?{A:V(-1.35,TOP+.52,-5.35),pole:V(-.05,-1,.6),foot:rot(V(1,0,0),152)}:{A:V(1.75,.71,-1.35),pole:V(.15,0,1)}});
 along(db,out.L.G,out.L.k)}});
