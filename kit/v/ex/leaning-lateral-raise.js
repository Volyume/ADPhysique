import {startFault,redSide,ss,start,pose,V,D,lerp,rot,dumbbell,along,out,side,rod,box,add,steel,chrome} from './_c_squat_hinge.js';
const db=dumbbell(),LEAN=17,PX=-4.75,Z=.35,H=17;
// side frame of a rack: the lifter holds the round front post
rod(V(PX,.3,Z),V(PX,H,Z),.24,chrome);add(box(.6,H,.6),steel,V(PX,H/2,Z-4.6));add(box(.65,.5,5.2),steel,V(PX,H,Z-2.3));add(box(.6,.5,4.6),steel,V(PX,3.2,Z-2.3));
for(const z of [Z,Z-4.6])add(box(4.6,.42,.75),steel,V(PX-2.0,.22,z));add(box(.65,.42,4.6),steel,V(PX,.22,Z-2.3));add(box(.65,.42,4.6),steel,V(PX-4.3,.22,Z-2.3));
redSide(1);start({primary:'side_delts',secondary:[],cam:[9,4,38],cam2:[14,5,-35],setup:{cam:[9,4,38]},fault:{red:['shoulders'],phase:startFault},rects:[[PX-2,Z,4.6,.75],[PX-2,Z-4.6,4.6,.75],[PX,Z-2.3,.65,4.6],[PX-4.3,Z-2.3,.65,4.6]],update(r,m){const up=Math.max(m.bad,1-ss(.05,1,m.set));
 pose({pelvis:V(-1.72*up,7.98+.52*up,0),roll:-LEAN*(1-up),neck:0,clav:{L:{e:lerp(-2,4,r)},R:{e:7}},
  arm:(S,s)=>s>0?side(S,1,lerp(2,89,r)):{G:V(PX,10.3,Z),k:V(0,1,0),pole:V(-.3,-1,-.5-1.0*up)},
  leg:(h,s)=>({A:V(-2.25+1.0*s,.71,0),pole:V(.12*s,0,1),foot:rot(V(0,1,0),8*s)})});
 along(db,out.L.G,out.L.k)}});
