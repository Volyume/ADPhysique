import {oly,sortK,faultSeq,FLOOR,TALL,firstPull,cleanFly,rackDown,toFloor,STD,RACKP,OVERP,t2r} from './_wN4.js';
import {barbell} from './_wN.js';
// one lift per section pair: the clean in the first view, the jerk and the way down in the second. mistake: hurried, tipping dip, bar goes out in front
const bar=barbell({plates:[[2.25,.42],[2.25,.3]],half:10,grip:6.5}),J={sh:19,th:27,pt:1},C={sh:22,th:35,pt:4,sp:-4,heel:0,hy:0};
const jerk=(b)=>[[2.12,{...STD,...RACKP}],[2.38,{...(b?{sh:27,th:15,pt:17,sp:6}:J),...RACKP}],[2.43,{...(b?{sh:27,th:15,pt:19,sp:6}:J),...RACKP}],
 [2.57,{sh:3,th:3,pt:b?11:-1,sp:0,heel:16,hy:.24,rk:1,wr:.6,u:.25,z:b?1.9:1.2,p:[.65,-.9,.9],ce:6,cp:4,nk:-10,hd:-7}],[2.66,{u:.66,z:b?2.5:.8,wr:0,p:[.85,-.7,.5],ce:12,nk:-5,hd:-3}],[2.78,{...OVERP,...C,...(b?{pt:13,z:1.9,u:.95,sp:4}:{}),nk:2}],[2.92,{...C,...OVERP,...(b?{pt:13,z:1.9,u:.95,sp:4}:{})}],[3.18,{...STD,...OVERP,nk:2}],[3.4,{...STD,...OVERP,nk:2}]];
const down=[[3.56,{u:.45,z:1.35,p:[.85,-.8,.5],ce:6,wr:.2,nk:-6,hd:-4}],[3.72,{sh:9,th:14,pt:1,...RACKP,nk:0,hd:0}]];
const all=b=>sortK(firstPull(.08),cleanFly(.78),jerk(b),down,rackDown(3.78),toFloor(4.34),[[4.7,FLOOR]]).filter((k,i,a)=>i===0||k[0]-a[i-1][0]>1e-4);
oly({bar,phase:t2r,secondary:['quads','glutes','front_delts','back'],cam:[25,5,28],cam2:[29,8,-20],setup:{cam:[30,8,15]},vt:[0,1.24,2.85],times:[0,.45,.95,1.24,1.8,2.4,2.8,3.3,3.7,4.2],
 fault:{red:['shoulders','lower_back'],cam:[-25,9,-23],phase:faultSeq([[2.0,2.40,.8,0,1],[2.40,2.44,.5,1,1],[2.44,2.80,.45,1,1],[2.80,2.92,1.2,1,1],[2.92,3.3,.8,1,0],[3.3,4.7,2.0]])},K:all(0),KB:all(1),S:TALL});
