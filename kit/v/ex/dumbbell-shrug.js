import {start,V,dumbbell,along,out,shrug,drop} from './_c_squat_hinge.js';
const db=[dumbbell({r:.72,w:.85}),dumbbell({r:.72,w:.85})];
start({primary:'traps',secondary:[],cam:[19,9,-28],update(r){shrug(r,(S,s)=>{const x=2.95*s,z=.3;return {G:V(x,drop(S,x,z),z),k:V(0,0,1),pole:V(.3*s,0,-1)}},{x:1.25});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
