import {start,pose,V,lerp,heel,toes,post,rushP} from './_wK2.js';
import {fk} from './_i_legs.js';import {relaxed,redSide} from './_c_squat_hinge.js';
// all the weight on the left heel, one hand on a post
const ps=post(-3.7,1.0,14),g=ps.grip(11.6),X=-.62;redSide(1);
start({primary:'tibialis',secondary:[],cam:[27,6,20],cam2:[33,5,-6],setup:{cam:[27,6,20]},fault:{red:['tibialis','ankles'],cam:[32,4,11],phase:rushP},rects:ps.rects,update(r,m){toes(0);const q=1-m.set,a=lerp(0,27,r),F=heel(V(.32,0,-.55),a,3),hz=lerp(-.05,-.42,r);
 pose({pelvis:V(X,F.A.y+Math.sqrt(7.9**2-(F.A.z-hz)**2)-.02,hz),pitch:lerp(1,6,r)-3*q,spine:10*q,neck:3+6*q,head:5+4*q,clav:{e:-2},arm:(S,s)=>s<0?g(S,s):relaxed(S,s),leg:(H,s)=>{if(s>0)return {...F,pole:V(.06,0,1)};const f=fk(H,-1,16,46,2,6);if(q>0){f.A.lerp(V(-1.55,.71,0),q);f.pole.lerp(V(-.1,0,1),q);f.foot=heel(V(0,0,0),0,-5).foot.slerp(f.foot,1-q)}return f}})}});
