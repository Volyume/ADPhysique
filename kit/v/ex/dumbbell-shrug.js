import {LEN,start,V,dumbbell,along,out,shrug,drop} from './_c_squat_hinge.js';
const db=[dumbbell({r:.72,w:.85}),dumbbell({r:.72,w:.85})];
start({primary:'traps',secondary:[],cam:[19,9,-28],cam2:[-19,9,-28],setup:{cam:[31,6,16]},fault:{red:['elbows','biceps'],cam:[31,7,-16]},update(r,m){shrug(r,(S,s)=>{const x=2.95*s,z=.3;return {G:V(x,drop(S,x,z,LEN-1.0*m.bad),z),k:V(0,0,1),pole:V((.3+.3*m.bad)*s,0,-1)}},{x:1.25,m,flt:''});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
