import {V,lerp,ss,out,redSide,pose,rod,add,box,steel,chrome,dark,dumbbell,along,THREE} from './_wM.js';
import {start,startFault,side,leanBody,LEAN} from './_wMlat.js';
// free-standing post on a base, held at arm's length; the lean brings the arm further below horizontal at the start
const db=dumbbell();redSide(1);const {PX,Z0}=LEAN;rod(V(PX,.3,Z0),V(PX,15.2,Z0),.24,chrome);add(box(4.4,.42,1),steel,V(PX-1.0,.22,Z0));add(box(1,.42,5.2),steel,V(PX-.6,.22,Z0));add(new THREE.SphereGeometry(.3,20,14),dark,V(PX,15.3,Z0));rod(V(PX-2.6,.4,Z0),V(PX,7.2,Z0),.18,steel);
start({cam:[-6,5,38],cam2:[20,6,-32],setup:{cam:[-6,5,38]},fault:{red:['shoulders'],phase:startFault,cam:[6,4,38]},rects:[[PX-1,Z0,4.4,1],[PX-.6,Z0,1,5.2]],update(r,m){const up=Math.max(m.bad,1-ss(.05,1,m.set));
 pose(leanBody(up,r,(S,s)=>side(S,1,lerp(2,96,r)-7*up*r,{soft:.2})));along(db,out.L.G,out.L.k)}});
