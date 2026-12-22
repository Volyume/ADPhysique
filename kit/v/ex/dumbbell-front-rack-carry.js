import {walk,dumbbell,along,V,D,lerp,at,dirOf,out} from './_wJ.js';
const db=[1,-1].map(()=>dumbbell({r:.66,w:.72,h:1.3}));
// one head of each dumbbell rests on the shoulder, elbows forward and down. mistake: elbows drop, the weights slide down the chest
walk({secondary:['front_delts','quads'],cam:[20,5,31],cam2:[-29,6,16],fault:{red:['shoulders','upper_back'],cam:[31,5,18]},bad:b=>({p:11*b,sp:20*b,nk:-8*b,z:-.6*b}),
 arm:(S,s,m)=>{const b=m.bad,d=v=>dirOf(v).normalize(),k=d(V(-.10*s,lerp(-.10,-.45,b),-1)),G=at(V(lerp(1.95,1.55,b)*s,lerp(6.35,4.75,b),lerp(1.80,2.8,b)));return {G,k,pole:d(V(lerp(.18,.5,b)*s,lerp(-1,-1,b),lerp(.35,-.5,b)))}},
 place:()=>['L','R'].forEach((q,i)=>along(db[i],out[q].G,out[q].k))});
