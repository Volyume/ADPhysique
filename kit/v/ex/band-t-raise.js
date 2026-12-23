import {hinged,SHP} from './_wN7.js';
import {V,box,add,rod,steel,dark,chrome,out,link,THREE,lerp} from './_wN.js';
import {BM} from './_h_pull.js';
// band looped round a post in front, low; an end in each hand. mistake: the back heaves up
const Z=11.6,PY=4.2;add(box(.75,9,.75),steel,V(0,4.7,Z));add(box(5,.5,.9),steel,V(0,.26,Z));add(box(.8,.5,4.4),steel,V(0,.26,Z));const c=s=>V(.36*s,PY,Z-.42);{const l=[link(.13,BM),link(.13,BM),link(.13,BM)],a=V(.5,PY,Z+.5),b=V(-.5,PY,Z+.5);l[0].set(c(1),a);l[1].set(a,b);l[2].set(b,c(-1))}for(const s of [1,-1]){add(new THREE.SphereGeometry(.13,14,10),BM,c(s));add(new THREE.SphereGeometry(.13,14,10),BM,V(.5*s,PY,Z+.5))}
const st=[0,1].map(()=>link(.12,BM)),hd=[0,1].map(()=>link(.15,BM));
hinged({secondary:['traps'],cam:[-21,14,-28],cam2:[27,9,-21],setup:{cam:[33,7,3]},fault:{red:['lower_back'],cam:[30,9,-18]},rects:[[0,Z,5,.9],[0,Z,.8,4.4]],shape:(r,b)=>[SHP.T,r*(1-.12*b)],ex:(r,b)=>({pt:-34*b*r,a:-13*b*r,sp:-12*b*r,nk:6*b*r}),
 rig:()=>['L','R'].forEach((k,i)=>{const o=out[k],e=o.G.clone().addScaledVector(o.k,.58),d=o.G.clone().addScaledVector(o.k,-.58);hd[i].set(d,e);st[i].set(e,c(i?-1:1))})});
