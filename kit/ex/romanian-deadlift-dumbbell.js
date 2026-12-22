import {start,dumbbell,along,out,hinge} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()];
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,5,-19],update(r){hinge(r,{db:true,gx:2.0,clear:.55});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
