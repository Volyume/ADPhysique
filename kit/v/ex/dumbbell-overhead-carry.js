import {carryDB,flat,mix,dumbbell,along,out,A,lerp,ss} from './_wF3.js';
const d=[dumbbell(),dumbbell()],UP={...A.over,x:2.45,k:[-1,0,-.15],ce:14},RK=flat({LR:{a:152,e:.33,x:3.5,k:[-1,0,.1],p:[1,-1,.3],c:1,fl:0,ce:1}}),MD=flat({LR:{a:166,e:.62,x:3.2,k:[-1,0,0],p:[1,-.7,.3],c:1,fl:0,ce:7}});
carryDB({primary:'front_delts',secondary:['abs','traps'],cam:[-17,5,33],cam2:[29,6,18],setup:{cam:[-17,5,33]},fault:{red:['lower_back','shoulders'],cam:[35,4,6]},base:{LR:UP},bad:{sp:-13,pt:5,nk:6,LR:{a:141,p:[1,-.6,.3]}},
 setupPose:(q,p)=>q>.5?mix({...p,...MD},RK,(q-.5)*2):mix(p,MD,q*2),after(){['L','R'].forEach((k,i)=>along(d[i],out[k].G,out[k].k))}});
