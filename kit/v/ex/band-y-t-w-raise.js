import {bandUp} from './_wN8.js';
import {mixS,seqP} from './_wN7.js';
import {ss,lerp} from './_wN.js';
// Y, then T, then W without letting the arms down. mistake: the trunk rocks to throw the hands from shape to shape
const Y={u:[.46,.88,.06],f:[.42,.90,.10],k:[-.3,.1,-.95],e:15,p:-3},T={u:[1,.02,-.02],f:[1,.06,.08],k:[0,.95,-.2],e:2,p:-13},W={u:[.96,-.10,-.20],f:[.38,.90,.12],k:[-.75,0,-.65],e:2,p:-14};
const P=seqP([[0,1,1.05],[1,1,.35],[1,2,.65],[2,2,.35],[2,3,.6],[3,3,.35],[3,4,1.1]]),Q=seqP([[0,1,.6],[1,1,.12],[1,2,.35],[2,2,.12],[2,3,.35],[3,3,.12],[3,4,.6]]);
const at=r=>{const v=r*4;return v<=1?[Y,v]:v<=2?[mixS(Y,T,v-1),1]:v<=3?[mixS(T,W,v-2),1]:[W,4-v]};
bandUp({secondary:['traps','back'],cam:[-19,9,-30],cam2:[22,6,29],setup:{cam:[27,6,24]},samples:[0,.25,.5,.75],views:[.25,.5,.75],phase:t=>t<=.05||t>=4.65?0:Math.min(.9999,P((t-.05)/4.6)/4),
 fault:{red:['lower_back'],cam:[-33,8,-8],phase:u=>u<.42?[Math.min(.9999,Q(u/.42)/4),ss(0,.05,u)*(1-ss(.34,.42,u)),1]:u<.46?[0,0,0]:u<.985?[Math.min(.9999,P((u-.46)/.525)/4),0,0]:[0,0,0]},
 shape:r=>at(r),ex:(r,b)=>{const w=b*Math.cos(r*4*2*Math.PI);return {pt:-13*b*Math.min(1,r*8)*(.55+.45*w),z:.9*b*Math.min(1,r*8)*(.55+.45*w),sp:-8*b*Math.min(1,r*8)*(.5+.5*w)}}});
