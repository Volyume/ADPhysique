import {start,pose,V,D,lerp,rot,barbell,rackArm,barOnBack,DIM,Y,ss} from './_i_legs.js';
const bar=barbell({plates:[[2.0,.42]],half:9.2,grip:6.5});
start({primary:'hamstrings',secondary:['back','glutes'],first:'lower',cam:[30,6,-19],cam2:[-30,6,-19],setup:{cam:[31,6,16]},fault:{red:['lower_back','upper_back'],cam:[25,9,-25]},update(r,m){const w=m.bad,un=1-ss(.05,.8,m.set);const a=(lerp(4,42,r)-14*w+18*un)*D,b=(lerp(2,-6,r)+5*w+15*un)*D,p=lerp(4,70,r)*(1-.40*w)+8*un,pb=p+44*w,K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b));
 pose({pelvis:V(0,K.y+DIM.LT*Math.cos(a)-.03,K.z-DIM.LT*Math.sin(a)),pitch:p,spine:55*w,neck:-p*.14,head:-p*.10,clav:{e:4,p:-10},arm:(S,s)=>{const g=rackArm(3.8)(S,s),q=rot(V(1,0,0),pb);return {...g,f:g.f.applyQuaternion(q),pole:g.pole.applyQuaternion(q)}},
  leg:(h,s)=>({A:V(1.45*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,8*s)})});barOnBack(bar)}});
