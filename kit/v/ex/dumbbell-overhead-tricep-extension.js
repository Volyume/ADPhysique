import {start,V,D,lerp,dumbbell,along,out,DIM} from '../kit.js';
import {pose,dir,stand,vWing,vAtStart} from './_e_arms.js';
const H=1.5,db=dumbbell({r:.98,w:.8,h:H});
start({primary:'triceps',secondary:[],cam:[27,6,21],cam2:[-20,6,28],setup:{cam:[27,6,21]},fault:{phase:vAtStart(.75),red:['elbows','shoulders'],cam:[6,6,34]},update(r0,m){const b=m.bad,q=1-m.set,r=r0+q*.96,t=lerp(4,20,r)*D,pm=V(0,Math.cos(t),Math.sin(t)),bk=V(0,Math.sin(t),-Math.cos(t));
 pose({pelvis:V(0,8.55,0),pitch:lerp(0,1,r),neck:4,clav:{e:17,p:6},leg:stand(1.45),
  arm:(S,s)=>{const u=dir(s,167,-.1),fa=dir(s,lerp(291,184,r),lerp(-.31,-.27,r)),f=bk.clone().multiplyScalar(.85).add(V(-s*.52,0,0)).normalize(),k=pm.clone().cross(f).multiplyScalar(s);
   const G=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(fa,DIM.LF).addScaledVector(f,.8).addScaledVector(pm,.3);G.x=.5*s;
   return vWing({G,f,k,gr:.8,gp:.3,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(fa,-DIM.LF),curl:0},s,b)},thumb:{L:0,R:0}});
 const c=out.L.G.clone().add(out.R.G).multiplyScalar(.5).addScaledVector(pm,-H/2+.02);c.x=0;along(db,c,pm)}});
