import {start,V,kbell,hang,shrug,drop} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'traps',secondary:[],cam:[19,9,-28],update(r){shrug(r,(S,s)=>{const x=3.2*s,z=.25;return {G:V(x,drop(S,x,z),z),k:V(0,0,1),pole:V(.3*s,0,-1)}},{x:1.2});hang(kb[0],'L');hang(kb[1],'R')}});
