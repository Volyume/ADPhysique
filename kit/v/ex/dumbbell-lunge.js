import {redSide,start,lunge,hang,dumbbell,along,out} from './_i_legs.js';
const db=[dumbbell(),dumbbell()];
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],cam2:[-14,5,34],setup:{cam:[28,5,19]},fault:{mode:'redo',red:['knees'],cam:[34,4,8]},update(r,m){lunge(r,'fwd',{pitch:[1,6],m,flt:'short',arm:hang});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
