import * as F from './_k_ballistic.js';
const {kbell,go,body,out,V,track,bellDir,keys,flat,setupMix,faultSeq,ST,FREE,lerp}=F;
const b=[kbell({r:.85}),kbell({r:.85})],h=b[0].h,z0=2.75;
const B0={sh:3,th:56,pt:75};
const seat=[1.0,h,z0],top=[1.95,6.35,2.05],W={fl:1,a:0,e:.98,x:1,k:[-.25,0,1],p:[.35,.25,-1],c:1,ce:-2};
const K=[[0,{...B0,tw:0,L:{...W,w:seat},R:{...W,w:seat}}],[.1,{tw:0,L:{w:seat,ce:-2}}],[.85,{tw:9,L:{w:top,ce:4}}],[1.1,{tw:9,L:{w:top,ce:4}}],[2.25,{tw:0,L:{w:seat,ce:-2},R:{w:seat,ce:-2}}],[2.4,{tw:0,R:{w:seat,ce:-2}}],[3.15,{tw:-9,R:{w:top,ce:4}}],[3.4,{tw:-9,R:{w:top,ce:4}}],[4.55,{tw:0,R:{w:seat,ce:-2}}],[4.7,{L:{w:seat},R:{w:seat}}]],tr=track(K);
const fs=flat({...ST,LR:{...FREE(6),bz:1.2}}),SP=b.map(()=>null);
go({cam2:[-30,9,14],setup:{cam:[30,8,14]},fault:{red:['upper_back','lower_back'],cam:[34,7,4],phase:faultSeq([[0,.1,.6,0,1],[.1,.95,1.2,1,1],[.95,1.0,.7,1,1],[1.0,1.1,.8,1,0],[1.1,2.4,1.1],[2.4,4.7,2.0]])},primary:'back',secondary:['biceps','glutes'],cam:[30,17,-6],vt:[0,.95,3.25],update(t,m={set:1,bad:0}){const sq=1-m.set;let p=tr(t);if(m.bad>0){p.sp=52*m.bad;p.pt-=20*m.bad;p.nk=12*m.bad}if(sq>0)p=setupMix(p,fs,sq);body(p,{x:2.5,yaw:22});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'];if(t===0&&sq===0)SP[i]=o.G.clone();b[i].place(sq>0?SP[i]:o.G,V(-.25*s,0,1),V(0,-1,0))})}});
