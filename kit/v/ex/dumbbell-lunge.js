import {start,lunge,hang,dumbbell,along,out} from './_i_legs.js';
const db=[dumbbell(),dumbbell()];
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],update(r){lunge(r,'fwd',{pitch:[1,6],arm:hang});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
