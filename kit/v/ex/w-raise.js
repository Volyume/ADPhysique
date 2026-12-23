import {hinged,SHP,mixS} from './_wN7.js';
import {dumbbell,dbPut,lerp} from './_wN.js';
// bent over, light dumbbells. mistake: too heavy, the elbows stay down and only the shoulders creep to the ears
const db=[0,1].map(()=>dumbbell({r:.42,w:.52,h:1.2})),LOW={u:[.30,-.45,.75],f:[.12,.10,.95],k:[-.2,.8,-.4],e:22,p:6};
hinged({secondary:['back','traps'],cam:[-20,15,-28],cam2:[27,9,-21],setup:{cam:[31,7,13]},fault:{red:['traps','neck'],cam:[-24,12,-25]},shape:(r,b)=>[b?mixS(SHP.W,LOW,b):SHP.W,r],rig:()=>dbPut(db)});
