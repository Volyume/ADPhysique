import {start,pose,V,lerp,rot,dumbbell,along,hip,at,dirOf,stance,slouch,liveFeet} from './_c_squat_hinge.js';
const db=dumbbell({r:.82,w:.85,h:1.35});
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,5,28],cam2:[-26,5,26],setup:{cam:[-20,5,30]},fault:{red:['lower_back','upper_back'],cam:[34,6,-7]},update(r,m){const b=m.bad,q=1-m.set,st=stance(m,1.95,1.15,0),sl=slouch(q),C=V(0,4.45-.35*b,2.14+1.0*b);
 const H=hip(lerp(1,36,r)-4*b,lerp(4,98,r)-16*b);H.x=st.dx;H.y+=st.dy;
 pose({pelvis:H,pitch:lerp(2,17,r)+22*b+sl.pitch,spine:26*b+sl.spine,neck:lerp(0,-8,r)+4*b+sl.neck,head:sl.head,clav:{e:0,p:10+6*b},
  arm:(S,s)=>({G:at(V(.62*s,C.y+.62,C.z+.1)),f:dirOf(V(-.05*s,.55,.83)),k:dirOf(V(.75*s,.5,-.35)),pole:V(.28*s,-1,-.1),curl:.45}),
  leg:(h,s)=>({A:V(st.foot(s).x,st.foot(s).y,0),pole:V(.45*s,.1,1),foot:rot(V(0,1,0),20*s)})});
 along(db,at(C),dirOf(V(0,1,0)));liveFeet()}});
