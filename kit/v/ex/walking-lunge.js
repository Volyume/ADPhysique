import {redSide,start,lunge,side,dumbbell,along,out} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()];
redSide(1);start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[28,5,19],cam2:[-14,5,34],setup:{cam:[28,5,19]},fault:{mode:'redo',red:['knees'],cam:[34,4,8]},update(r,m){lunge(r,'fwd',{pitch:[1,6],m,flt:'short',arm:(S,s)=>side(S,s,10,{zf:.03,soft:.12})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
