import {start,V,barbell,shrug,drop} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.4});
start({primary:'traps',secondary:[],cam:[19,9,-28],update(r){let y;shrug(r,(S,s)=>{y=drop(S,2.35*s,1.36);return {G:V(2.35*s,y,1.36),k:V(-s,0,0),pole:V(.3*s,0,-1)}});bar.position.set(0,y,1.36)}});
