import {start,V,X,D,lerp,ss,out,pose,box,add,vinyl,rot} from './_wM.js';
import {ballC,RB} from './_wMbridge.js';
import {flat} from './_wMneck.js';
const MT=.3;add(box(5.2,MT,9.6,.12),vinyl(),V(0,MT/2,-4.2));
// crown on the mat, feet flat, body lifted into an arch
start({primary:'neck',secondary:['traps'],cam:[33,7,4],cam2:[-29,9,16],setup:{cam:[33,7,4]},fault:{red:['neck'],cam:[33,7,-4]},rects:[[0,-4.2,5.2,9.6]],update(r,m){const b=m.bad,q=1-m.set,e=ss(0,1,r),p=lerp(-91,-111,e)-5*b*r,ps=lerp(-122,-160,e)-24*b*r+22*q,H=V(0,1.6,0),N=(ps-p)/2;
 const go=()=>pose({thumb:{L:0,R:0},pelvis:H,pitch:p,spine:lerp(0,-20,e),neck:N+(10)*e*1,head:N+10*e,clav:{e:2,p:-4},arm:(S,s)=>({...flat(V(2.75*s,MT-.10,-3.2),V(.12*s,0,1),V(0,-1,0),s,V(1*s,.4,-.6),0,{}),curl:-.12}),
  leg:(h,s)=>({A:V(1.35*s,.71,2.9),pole:V(.12*s,1,.4)})});
 for(let i=0;i<3;i++){go();const c=ballC();H.y+=MT+RB-c.y;H.z+=-7.9-(ps+122)*D*RB*-1*1-c.z}go()}});
