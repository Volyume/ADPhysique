import {start,pose,V,lerp,rot,barbell,hip,pitchFor,rackArm,barOnBack,stance,upFault,liveFeet} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[27,5,25],cam2:[-27,5,25],setup:{cam:[-20,5,30]},fault:{red:['knees'],cam:[6,5,34],phase:upFault()},update(r,m){const b=m.bad,st=stance(m,1.85,1.2,.6);
 const H=hip(lerp(1,33,r),lerp(4,95,r)),p=pitchFor(H.z,lerp(-.2,.5,r))+st.pitch*.6;H.x=st.dx;H.y+=st.dy;
 pose({pelvis:H,pitch:p,neck:-p*.45,head:-p*.2,clav:{e:4,p:-10},arm:rackArm(3.8),
  leg:(h,s)=>({A:V(st.foot(s).x,st.foot(s).y,0),pole:V((.36-.62*b)*s,.1,1),foot:rot(V(0,1,0),18*s)})});
 barOnBack(bar);liveFeet()}});
