import {start,lunge,side,dumbbell,along,out} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()];
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[28,5,19],update(r){lunge(r,'fwd',{pitch:[1,6],arm:(S,s)=>side(S,s,10,{zf:.03,soft:.12})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
