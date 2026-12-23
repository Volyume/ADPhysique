import {V,box,add,rod,steel,dark,barbell} from './_wN.js';
import {floorPull,TALL,sortK,faultSeq} from './_wG2.js';
// bar on the safety arms at knee height, pulled to a tall stand, then a shrug. mistake: the rep stops at lockout, shoulders hanging
const Y0=5.3,X0=5.4,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5});
for(const s of [1,-1]){add(box(.7,17,.8),steel,V(X0*s,8.7,4.4));add(box(.8,.5,8.6),steel,V(X0*s,.26,1.6));add(box(.6,.55,6.2,.06),steel,V(X0*s,Y0-.46,1.6));add(box(.66,.12,5.9,.03),dark,V(X0*s,Y0-.19,1.5));add(box(.6,.9,.3),steel,V(X0*s,Y0,-1.4));for(let i=0;i<6;i++)rod(V((X0-.37)*s,3+i*2.2,4.4),V((X0+.37)*s,3+i*2.2,4.4),.13,dark)}
add(box(2*X0,.6,.7),steel,V(0,16.9,4.4));add(box(2*X0,.5,.6),steel,V(0,.26,5.6));
const F={sh:6,th:44,pt:47,by:0,bz:1.22,fl:1,heel:0,sp:0,p:[.3,0,-1],ce:-4,cp:3},U={sh:0,th:1,pt:0,by:0,bz:1.24,fl:0,ce:-5},rep=(t,e=19,x={})=>[[t,F],[t+.1,F],[t+.45,{sh:3,th:26,pt:30,fl:0,bz:1.26}],[t+.78,{...U}],[t+.86,{...U}],[t+1.12,{...U,ce:e,...x}],[t+1.45,{...U,ce:e,...x}],[t+1.68,U],[t+1.95,{sh:3,th:26,pt:30,fl:0,bz:1.26}],[t+2.28,F]];
floorPull({bar,gx:2.45,y0:Y0,primary:'traps',secondary:['back'],cam:[24,9,-26],cam2:[-27,8,-24],setup:{cam:[31,8,-13]},vt:[0,.8,1.3],times:[0,.4,.8,1.3,2],fault:{red:['shoulders'],cam:[-22,9,-28],phase:faultSeq([[0,.8,1.0,0,.4],[.8,1.25,.6,.4,1],[1.25,1.4,1.6,1,1],[1.4,2.3,1.1,1,0],[2.42,4.7,2.9]])},rects:[[X0,1.6,.8,8.6],[-X0,1.6,.8,8.6],[0,5.6,10.8,.6]],
 K:sortK(rep(.02),rep(2.42),[[4.7,F]].slice(0,rep(2.42).at(-1)[0]>=4.7?0:1)),KB:sortK(rep(.02,-9,{cp:12,sp:9,nk:8}),[[4.7,{...F,nk:0}]]),S:{...TALL}});
