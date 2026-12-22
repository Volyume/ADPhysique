import {redArm} from './_vf.js';redArm(1);
import {go,faultSeq,getup,kbell,keys} from './_k_ballistic.js';
const b=kbell();
const up=[[0,0],[.08,0],[.44,1],[.74,2],[.96,3],[1.5,4],[1.82,5],[2.28,6],[2.42,6]],K=[...up,...up.map(([t,s])=>[4.7-t,s]).reverse()].filter((k,i,a)=>!i||k[0]>a[i-1][0]);
go({primary:'abs',secondary:['glutes','front_delts'],cam:[-27,10,22],vt:[0,.74,1.82],times:[0,.25,.5,.75,.95,1.2,1.5,1.65,1.82,2.05,2.28,2.35,2.36,2.42,2.65,2.88,3.05,3.2,3.5,3.75,3.95,4.2,4.45,4.65],cam2:[25,10,24],setup:{cam:[-27,12,22]},fault:{red:['neck','shoulders'],cam:[-20,10,28],phase:faultSeq([[0,.70,1.5,0,1],[.70,.74,1.0,1,1],[.74,.74,.8,1,0],[.74,1.82,1.8],[3.96,4.7,1.2]].slice(0,3).concat([[3.96,4.7,1.8]]))},update:(t,m={set:1,bad:0})=>getup(b,keys(t,K),{q:1-m.set,bad:m.bad})});
