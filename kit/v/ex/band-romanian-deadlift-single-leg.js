import {start,oneLeg,reachTo,V,lerp,rod,link,bandM,out} from './_wK.js';
// band under the left foot only, one end in each hand
const Z=[.72,1.02],F=.27,ls=[1,-1].map(()=>[link(.075,bandM),link(.075,bandM),link(.12,bandM)]);for(const z of Z)rod(V(F-.62,.05,z),V(F+.62,.05,z),.05,bandM);
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,6,-19],cam2:[-27,7,18],setup:{cam:[-24,5,27]},fault:{red:['lower_back','hips'],cam:[-14,20,24]},update(r,m){
 oneLeg(r,m,{flt:'open',thumb:{L:1,R:1},arm:(S,s)=>{const z=lerp(1.25,1.95,r),x=s>0?lerp(1.6,1.45,r):lerp(-2.6,-1.6,r);return {G:V(x,reachTo(S,x,z),z),k:V(-s,0,.25),pole:V(.4*s,0,-1)}}});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],g=o.G;ls[i].slice(0,2).forEach((l,j)=>l.set(V(F+.60*s,.05,Z[j]),g.clone().add(V(0,-.05,(j-.5)*.12))));ls[i][2].set(g.clone().addScaledVector(o.k,.46),g.clone().addScaledVector(o.k,-.46))})}});
