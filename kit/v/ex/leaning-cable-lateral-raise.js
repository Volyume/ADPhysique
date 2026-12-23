import {V,lerp,ss,link,dark,out,redSide,pose,rod,add,box,steel,chrome} from './_wM.js';
import {start,startFault,cabArm,sideLow,dhandle,leanBody,LEAN} from './_wMlat.js';
// holds the front post of the cable station and leans away from it, cable crosses in front of the legs
const st=sideLow(-6.55,2.6),h=dhandle(),c=link(.06,dark);rod(V(LEAN.PX,.4,LEAN.Z0),V(LEAN.PX,16.9,LEAN.Z0),.22,chrome);for(const y of [16.9,3.4])add(box(1.7,.4,.5),steel,V(LEAN.PX-.8,y,LEAN.Z0));redSide(1);
start({cam:[9,4,38],cam2:[29,6,24],setup:{cam:[9,4,38]},fault:{red:['shoulders'],phase:startFault,cam:[7,4,38]},rects:st.rects,update(r,m){const up=Math.max(m.bad,1-ss(.05,1,m.set));
 pose(leanBody(up,r,(S,s)=>cabArm(S,s,lerp(-13,89,r)+6*up,lerp(.46,.18,r),lerp(.56,.34,r))));
 const o=out.L,e=h.put(o.G,o.k,st.P.clone().sub(o.G));c.set(e,st.P.clone().add(V(.35,.2,0)));st.tw.set(r)}});
