import {start,pose,V,D,lerp,link,dark,add,chrome,THREE,out,frontTower,kneel,handOnHip,reach} from './_wG.js';
import {redArm} from './_vf.js';redArm(1);
const PX=1.7,F=frontTower({PY:17.2,PX,ZT:10.6,h:19.5,travel:5}),t=[link(.15,dark),link(.13,dark)],kn=add(new THREE.SphereGeometry(.27,18,14),dark),eye=add(new THREE.SphereGeometry(.17,16,12),chrome),c=link(.06,dark);let O0;
start({primary:'back',secondary:[],cam:[26,8,-22],cam2:[33,7,8],setup:{cam:[33,7,8]},fault:{red:['elbows','triceps'],cam:[34,7,-3]},rects:[...F.rects,[0,-2.3,3.4,4.6]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(47,-78,r)*D;const H=V(0,4.1,.1-.25*r),pt=lerp(12,9,r)-8*q;
 pose({pelvis:H,pitch:pt,neck:-6,head:-4,clav:{L:{e:lerp(13,-4,r)*(1-q),p:lerp(6,-5,r)},R:{e:0,p:2}},
  arm:(S,s)=>{if(s<0)return handOnHip(H,s,pt);const R=5.76,G=V(lerp(1.9,2.3,r),S.y+R*Math.sin(a),S.z+R*Math.cos(a));if(b)G.lerp(V(2.2,S.y-3.1,S.z+3.2),b);const d=V(PX,17.2,9.2).sub(G).normalize();
   return reach({G,k:V(-.15,lerp(.65,1,r),lerp(-.75,.45,r)).lerp(V(0,1,0),.3*b),pole:V(.8,-.5*Math.cos(a)-.2,-.7+.3*Math.sin(a))},q,{G:V(2.2,S.y-3.6,S.z+3.6),k:V(0,1,.2),curl:1})},leg:kneel(1.15)});
 // the rope folded double in one fist: a knob under the hand, the eye above it
 const o=out.L,C=o.G.clone().addScaledVector(F.P.clone().sub(o.G).normalize(),2.0),e=o.G.clone().addScaledVector(o.k,-.62),u=o.G.clone().addScaledVector(o.k,.5);t[0].set(e,u);t[1].set(u,C);kn.position.copy(e);eye.position.copy(C);c.set(C,F.P);F.tw.set(Math.max(0,r-.0))}});
