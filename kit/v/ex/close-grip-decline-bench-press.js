import {closePress,decline,barbell,reachY,V,rot} from './_wL.js';
import {bp} from './_a_press.js';
const b=decline(16),c=bp(b.P,b.pt,0,3.55,1.45);
closePress({b,bar:barbell({plates:[[1.6,.45]],half:9}),gx:2.05,rk:[7.4,-7.6],G0:[2.5,6.8,-2.6],cam:[27,14,19],cam2:[-26,14,19],setup:{cam:[-26,14,19]},fault:{red:['elbows','shoulders'],cam:[14,24,22]},top:S=>[S.y+reachY(.12,.35),S.z+.35],bot:()=>[c.y,c.z],pole:[.35,-.8,1]});
