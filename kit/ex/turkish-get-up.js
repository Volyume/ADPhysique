import {go,getup,kbell,keys} from './_k_ballistic.js';
const b=kbell();
const up=[[0,0],[.08,0],[.44,1],[.74,2],[.96,3],[1.5,4],[1.82,5],[2.28,6],[2.42,6]],K=[...up,...up.map(([t,s])=>[4.7-t,s]).reverse()].filter((k,i,a)=>!i||k[0]>a[i-1][0]);
go({primary:'abs',secondary:['glutes','front_delts'],cam:[-27,10,22],vt:[0,.74,1.82],times:[0,.4,.8,1.1,1.5,1.8,2.1,2.35],update:t=>getup(b,keys(t,K))});
