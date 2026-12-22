import {start,pose,V,lerp,rot,dumbbell,along,bench,out,side,toe,ss,Q,upFault,liveFeet,redSide} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()],BY=4.0,bn=bench({y:BY,z0:3.6,z1:-3.6,w:2.7});bn.rotation.y=Math.PI/2;bn.position.set(0,0,-6.65);
redSide(1);const RC=[[2.6,-6.65,.7,3.4],[-2.5,-6.65,.7,3.4]];start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,6,22],cam2:[-16,6,33],setup:{cam:[31,6,14]},fault:{red:['knees'],cam:[8,5,34],phase:upFault(.8)},rects:RC,update(r,m){const b=m.bad,q=1-m.set,k=ss(.12,.9,m.set);
 pose({pelvis:V(.25*Math.sin(Math.PI*k),lerp(8.0,4.2,r)+.45*(1-ss(0,.35,k)),lerp(.9,-.35,r)+1.2*(1-ss(0,.5,k))),pitch:lerp(6,16,r)-4*(1-k),neck:lerp(-2,-7,r),
  arm:(S,s)=>side(S,s,10,{zf:.04,soft:.12}),
  leg:(h,s)=>s>0?{...toe(V(1.15,.71,2.2),1,0,4),pole:V(.08-.55*b,.1,1)}:q>0?(()=>{const z=lerp(1.6,-5.7,k),y=lerp(.71,BY+.64,ss(0,.8,k))+.5*Math.sin(Math.PI*k);return {A:V(-1.1,y,z),pole:V(-.05,-1,.25).lerp(V(0,-.3,1),1-k),foot:Q().slerpQuaternions(rot(V(0,1,0),-4),rot(V(1,0,0),149),ss(0,.95,k))}})():{A:V(-1.1,BY+lerp(.64,.44,r),-5.7),pole:V(-.05,-1,.25),foot:rot(V(1,0,0),lerp(149,159,r))}});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k));liveFeet(RC)}});
