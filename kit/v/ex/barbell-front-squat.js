import {start,pose,V,lerp,rot,barbell,hip,at,dirOf,Y,stance,liveFeet,ss} from './_i_legs.js';
// cross-arm grip: bar on the front delts, a hand on top of it at the opposite shoulder, elbows high. The left forearm lies over the right
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5}),C=V(0,6.62,1.22);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,6,28],cam2:[-26,6,26],setup:{cam:[-20,5,30]},fault:{red:['elbows','upper_back'],cam:[20,8,29]},update(r,m){const b=m.bad,st=stance(m,1.8,1.2,.45),e=Math.max(.95*b,.55*(1-ss(0,.4,m.set))),dc=V(0,-.35*b,.35*b);
 const H=hip(lerp(1,38,r),lerp(3,97,r)-26*b),p=lerp(0,16,r)+15*b;H.x=st.dx;H.y+=st.dy;H.z-=.5*b;
 pose({pelvis:H,pitch:p,spine:18*b,neck:-p*.5,head:-p*.2,clav:{e:3,p:10},
  arm:(S,s)=>{const f=s>0?V(-.86,-.10,-.5):V(.8,.30,-.52);f.normalize();if(e)f.lerp(V(s>0?-.5:.5,.85,-.1),e*.8).normalize();const pm=s>0?V(-.1,-1,.1):V(0,-.55,-.85);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
   return {G:at(V(-1.35*s,C.y+(s>0?.05:0)+dc.y,C.z+dc.z)),f:dirOf(f),k:dirOf(k),pole:dirOf(s>0?V(.35,-.05-1.3*e,1-.5*e):V(-.35,-.3-1.2*e,1-.5*e)),curl:.75}},
  leg:(h,s)=>({A:V(st.foot(s).x,st.foot(s).y,0),pole:V(.38*s,.1,1),foot:rot(Y,18*s)})});bar.position.copy(at(C.clone().add(dc)));liveFeet()}});
