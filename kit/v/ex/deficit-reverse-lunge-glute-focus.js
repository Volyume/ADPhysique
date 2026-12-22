import {start,lungePhase,lunge,pair,hang,box,add,steel,dark,V,ss} from './_wE.js';
import {redSide} from './_c_squat_hinge.js';
const db=pair(),h=1.3;redSide(1);
add(box(5.0,h-.2,4.2,.08),steel,V(0,(h-.2)/2,3.15));add(box(5.1,.2,4.3,.06),dark,V(0,h-.1,3.15));for(let i=0;i<5;i++)add(box(4.8,.03,.1,.01),steel,V(0,h+.005,1.6+i*.78));
// two rushed, short steps, then one long controlled one
const R=[[0,3.15,5,4.2]];
const rush=u=>u<.10?[ss(0,.10,u),ss(0,.08,u),1]:u<.12?[1,1,1]:u<.22?[1-ss(.12,.22,u),1,1]:u<.25?[0,1,1]:u<.35?[ss(.25,.35,u),1,1]:u<.37?[1,1,1]:u<.47?[1-ss(.37,.47,u),1-ss(.40,.47,u),1]:u<.76?[ss(.49,.76,u),0,0]:u<.80?[1,0,0]:[1-ss(.80,.985,u),0,0];
start({primary:'glutes',secondary:['quads'],first:'lower',phase:lungePhase,cam:[31,6,-13],cam2:[27,5,20],setup:{cam:[31,6,9]},fault:{red:['hips'],cam:[33,5,5],phase:rush},rects:R,update(r,m){lunge(r,{dh:h,lean:18,arm:()=>hang,m,flt:'rush',rects:R});db()}});
