import {start,dumbbell,along,out,hinge} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()];
start({primary:'hamstrings',secondary:['back','glutes'],first:'lower',cam:[30,5,-19],update(r){hinge(r,{db:true,gx:2.0,clear:.55,th:[1,17],sh:[2,-6],pt:[0,80]});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
