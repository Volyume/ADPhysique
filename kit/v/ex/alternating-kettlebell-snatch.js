import {redArm} from './_vf.js';redArm(1);
import * as F from './_k_ballistic.js';
const {FL,snUp,snDown,sortK,ST,HIKE,FREE,CAMB,kbell,track,go,body,out,turnDir,bellDir,ss,V,clamp,faultSeq,standS,flat,mix,setupMix,waits,twice}=F;
const b=kbell({hw:.86}),n=FL(),f={...n,L:{...n.L,a:17,x:.43,w:[.43,2.71,4.15]},R:FREE(-4)};
const W=k=>(o=>({[k]:o})),c={e:.985,x:.43,k:[-1,0,0],p:[.6,-.1,-1],c:1,phi:0,fl:0,ce:0};
const back=(t,w)=>[[t-.13,{[w]:{a:-13,x:.43}}],[t,{...HIKE,dn:0,[w]:{a:-40,...c}}]];
// the other hand comes in to, or leaves, the handle in front of the legs
const join=(t,w)=>[[t-.42,{[w]:{a:26,e:.88,x:1.7}}],[t-.28,{[w]:{a:19,e:.94,x:.6,c:.8}}],[t-.13,{[w]:{a:-13,x:.43}}],[t,{[w]:{a:-40,...c}}]],leave=(t,w)=>[[t+.15,{[w]:{a:-8,x:.5}}],[t+.28,{[w]:{a:14,e:.9,x:1.0,c:.5}}],[t+.42,{[w]:{a:18,e:.88,x:2.3}}]];
const t1=.65,t2=2.35,t3=4.0;
const muscle=[[t1+.154,{L:{a:-12,x:.48}}],[t1+.3,{sh:10,th:44,pt:52,dn:.4,L:{a:14,e:.78,x:1.0,k:[-1,0,-.05],p:[1,.2,-.6],phi:0}}],[t1+.46,{sh:9,th:38,pt:43,dn:.7,L:{a:58,e:.55,x:1.8,k:[-1,0,-.1],p:[1,.3,-.5],phi:0,ce:6}}],[t1+.6,{sh:8,th:30,pt:32,dn:.8,L:{a:112,e:.5,x:1.95,k:[-.95,.1,-.3],p:[1,-.1,-.3],phi:40,ce:9}}],[t1+.7,{sh:7,th:22,pt:20,dn:1,L:{a:152,e:.8,x:2.15,k:[-.9,0,-.5],p:[1,-.3,.2],phi:100,ce:9}}],[t1+.77,{sh:6,th:16,pt:12,dn:1,L:F.OVER}],[t1+.95,{...ST,L:F.OVER}]];
const mkK=bad=>sortK([[0,f],[.1,f],[.32,{L:{fl:0}}],[.65,{R:FREE(-34,3.0)}]],back(t1,'L'),bad?muscle:snUp(t1,W('L'),.77,.43),[[t1+.5,{R:FREE(6)}],[1.6,{R:FREE(6)}]],snDown(1.61,W('L'),.64),back(t2,'L'),join(t2,'R'),
 snUp(t2,W('R'),.77,.43),leave(t2,'L'),[[t2+.62,{L:FREE(6)}],[3.2,{L:FREE(6)}]],snDown(3.31,W('R'),.6),back(t3,'R'),join(t3,'L'),leave(t3,'R'),[[4.25,{dn:.5,L:{fl:.6}}],[4.5,f],[4.7,f]]),tr=track(mkK(0)),tb=track(mkK(1)),keep=[],fs=flat(standS(.5));
// both hands share the handle between the legs, where the bell changes hands
go({phase:twice,follow:0,cam2:[-29,8,18],setup:{cam:[29,7,17]},fault:{red:['shoulders','biceps'],cam:[31,6,14],phase:faultSeq([[0,.65,.7],[.65,.85,.3,0,1],[.85,1.3,1.6,1,1],[1.3,1.6,.7,1,0],[1.6,4.7,2.7]])},primary:'back',secondary:['glutes','hamstrings'],cam:CAMB,vt:[0,1.45,3.1],update(t,m={set:1,bad:0}){const sq=1-m.set;let p=tr(t);if(m.bad>0)p=mix(p,tb(t),m.bad);if(sq>0)p=setupMix(p,fs,sq);body(p,{x:1.8,yaw:16});
 const w=ss(t2-.08,t2+.08,t)-ss(t3-.08,t3+.08,t),q=.43*(1-ss(t1,t1+.3,t)+ss(t2-.4,t2-.15,t)*(1-ss(t2+.12,t2+.35,t))+ss(t3-.4,t3-.15,t)),d=(o,s,k)=>turnDir(o,s,p[k+'.phi'],p.dn);
 const G=out.L.G.clone().add(V(-q,0,0)).lerp(out.R.G.clone().add(V(q,0,0)),w),h=w<.5?out.L.k:out.R.k,x=w<.5?-1:-1;
 b.place(G,h.clone().lerp(V(-(w<.5?1:-1),0,0),clamp(q/.43)),d(out.L,1,'L').lerp(d(out.R,-1,'R'),w));waits(b,keep,0,1,sq,t)}});
