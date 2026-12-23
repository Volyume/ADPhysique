// dumbbell cleans from the hang (two reps per loop). channels as in _k_ballistic; dumbbells follow the thumbs
import {V,D,lerp,ss,clamp,dumbbell,dbPut} from './_wN.js';
import {body,track,mix,flat,go,twice,faultSeq,sortK,ST,setupMix} from './_k_ballistic.js';
export {faultSeq,sortK,ST};
export const DH={sh:5,th:36,pt:47,LR:{a:0,e:.975,x:2.9,k:[-.12,0,1],p:[.4,0,-1],c:1,ce:-3,cp:3}}; // hinged, weights at the sides
export const DR={LR:{a:78,e:.385,x:2.35,k:[-.12,.30,-.95],p:[.30,-.75,1],c:1,ce:3,cp:6}};         // on the front of the shoulders
export const DQ={sh:20,th:40,pt:8,sp:0};
export const dbRep=(t,H=DH,C=DQ,mid,R=DR)=>[[t,H],[t+.12,H],[t+.44,{...ST,pt:-3,heel:16,LR:{a:3,e:.985,x:2.95,k:[-.1,0,1],p:[.6,0,-1],ce:12}}],...(mid?mid(t):[[t+.58,{sh:2,th:4,pt:-2,heel:12,LR:{a:22,e:.64,x:2.9,k:[-.1,.35,1],p:[.9,.15,-1],ce:11}}],[t+.70,{sh:10,th:20,pt:3,heel:3,LR:{a:55,e:.44,x:2.6,k:[-.1,1,.25],p:[.55,-.6,-.2],ce:6}}]]),[t+.82,{...C,heel:0,...R}],[t+.98,{...C,heel:0,...R}],[t+1.35,{...ST,sp:0,heel:0,...DR}],[t+1.55,{...ST,...DR}],
 [t+1.75,{sh:1,th:2,pt:1,LR:{a:52,e:.52,x:2.65,k:[-.1,1,.3],p:[.45,-.8,-.4],ce:1}}],[t+1.95,{sh:3,th:14,pt:16,LR:{a:18,e:.86,x:2.9,k:[-.12,.3,1],p:[.4,-.2,-1],ce:-1}}],[t+2.3,H]];
export function dbClean({H=DH,C,CB,mid,RB,x=1.35,yaw=10,r=.7,S,...e}){const db=[dumbbell({r,w:.82}),dumbbell({r,w:.82})],tr=track(sortK(dbRep(.02,H,C),dbRep(2.38,H,C),[[4.7,H]])),tb=track(sortK(dbRep(.02,H,CB||C,mid,RB),[[4.7,H]])),fs=flat(S||{...ST,sp:12,LR:{...DH.LR,a:2,x:3.0}});
 go({phase:twice,follow:0,primary:'traps',secondary:['quads','glutes','back'],vt:[0,.55,.9],times:[0,.46,.6,.72,.9,1.5,1.9],...e,update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t);if(m.bad>0)p=mix(p,tb(t),m.bad);if(q>0)p=mix(p,fs,q);body(p,{x,yaw});dbPut(db)}})}
