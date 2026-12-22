import {start,V,barbell,hinge,box,add,rod,steel,chrome,dark} from './_c_squat_hinge.js';
const BZ=1.38,X=5.3,TOP=19.5,bar=barbell({plates:[[2.25,.42]],half:8.6,grip:6.3});
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,3.0));add(box(.8,.5,7.4),steel,V(X*s,.26,.6));add(box(.65,.5,2.6),steel,V(X*s,TOP,2.1));
 for(let i=0;i<7;i++)rod(V(X*s,4+i*1.9,2.65),V(X*s,4+i*1.9,2.2),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,3.0));add(box(2*X,.5,.6),steel,V(0,.26,3.9));
start({primary:'hamstrings',secondary:['glutes','back'],first:'lower',cam:[23,6,-27],cam2:[-23,6,-27],setup:{cam:[-23,6,-27]},fault:{red:['hips','lower_back'],cam:[31,5,-17]},rects:[[X,.6,.8,7.4],[-X,.6,.8,7.4],[0,3.9,10.6,.6]],update(r,m){bar.position.copy(hinge(r,{barZ:BZ,m,flt:'back'}))}});
