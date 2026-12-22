import {start,kbell,rackQ,slouch,V,lerp,rack,onArm,rackSquat} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,5,28],cam2:[-31,6,14],setup:{cam:[-31,6,14]},fault:{red:['upper_back','elbows'],cam:[34,6,-3]},update(r,m){const b=m.bad,q=1-m.set;rackSquat(r,(S,s)=>rack(S,s,b>0?{u:[.10,lerp(-.94,-.99,b),lerp(.30,.12,b)],f:[-.30+.1*b,lerp(.93,.62,b),lerp(.24,.78,b)]}:rackQ(q)),{add:{...slouch(q),spine:20*q+26*b,pitch:9*b,neck:10*q-10*b}});onArm(kb[0],'L');onArm(kb[1],'R')}});
