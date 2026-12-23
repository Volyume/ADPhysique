import {start,V,X,D,lerp,ss,out,pose,box,add,vinyl,rot} from './_wM.js';
import {ballC,RB} from './_wMbridge.js';
import {toe,footShadows} from './_wF.js';
import {flat} from './_wMneck.js';
const MT=.35;add(box(4.6,MT,4.6,.12),vinyl(),V(0,MT/2,.4));
// forehead on the mat, hands beside the head, hips high, on the toes. w = kneeling first
start({primary:'neck',cam:[33,8,2],cam2:[25,9,19],setup:{cam:[33,8,2]},fault:{red:['neck'],cam:[33,7,6]},rects:[[0,.4,4.6,4.6]],update(r,m){const b=m.bad,q=1-m.set,rr=r+.4*b*r,ps=lerp(112,146,rr),p=lerp(116,121,rr)-lerp(0,9,q)-10*b*r,H=V(0,5.4,-7),N=(ps-p)/2;
 const go=()=>pose({thumb:{L:0,R:0},pelvis:H,pitch:p,spine:6*q,neck:N-4*q,head:N+4*q,clav:{e:4,p:4},arm:(S,s)=>({...flat(V(2.35*s,MT-.10,.9),V(-.25*s,0,1),V(0,-1,0),s,V(1*s,.35,-.6),0,{}),curl:-.12}),
  leg:(h,s)=>{const w=ss(s>0?0:.3,s>0?.65:1,q),A=toe(V(1.35*s,.71,-12.0),s,46,4*s),K=toe(V(1.35*s,.71,-10.9),s,74,4*s);return {A:A.A.clone().lerp(K.A,w).add(V(0,.35*Math.sin(Math.PI*w),0)),foot:A.foot.clone().slerp(K.foot,w),pole:V(.12*s,-.5,1)}}});
 for(let i=0;i<3;i++){go();const c=ballC();H.y+=MT+RB-c.y;H.z+=.35+(ps-112)*D*RB-c.z}go();footShadows()}});
