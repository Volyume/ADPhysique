import {start,barbell,pullW,V,box,add,rod,steel,dark,chrome} from './_wA.js';
import {startFault} from './_c_squat_hinge.js';
// half rack: uprights in front, long safety arms at knee height carry the bar
const Y0=5.3,X0=5.4,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5});
for(const s of [1,-1]){add(box(.7,17,.8),steel,V(X0*s,8.7,4.4));add(box(.8,.5,8.6),steel,V(X0*s,.26,1.6));add(box(.6,.55,6.2,.06),steel,V(X0*s,Y0-.14-.32,1.6));add(box(.66,.12,5.9,.03),dark,V(X0*s,Y0-.14-.05,1.5));add(box(.6,.9,.3),steel,V(X0*s,Y0+.0,-1.4));rod(V(X0*s,.5,-.2),V(X0*s,.51,-.2),.1,steel);for(let i=0;i<6;i++)rod(V((X0-.37)*s,3+i*2.2,4.4),V((X0+.37)*s,3+i*2.2,4.4),.13,dark)}
add(box(2*X0,.6,.7),steel,V(0,16.9,4.4));add(box(2*X0,.5,.6),steel,V(0,.26,5.6));
const f=pullW(bar,{H:[[0,7.55,-2.1],[.4,8.2,-1.55],[1,8.55,-.05]],p:[[0,47],[.4,36],[1,0]],gz:[[0,1.22],[.4,1.26],[1,1.24]],y0:Y0,flt:{y:-1.0,z:.0,p:-19,bar:.62,low:1}});
start({primary:'back',secondary:['glutes'],cam:[27,8,-24],cam2:[-27,8,-24],setup:{cam:[30,8,-15]},fault:{red:['hips','knees'],cam:[33,6,-7],phase:startFault},rects:[[X0,1.6,.8,8.6],[-X0,1.6,.8,8.6],[0,5.6,10.8,.6]],update(r,m){f(r,m)}});
