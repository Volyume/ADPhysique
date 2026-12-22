import * as F from './_k_ballistic.js';
const {FREE,kbell,go,body,ST,out,hold}=F;const b=kbell();window.RK={...F.RACK};
const f=(o,p,q)=>{for(const k in o)Array.isArray(o[k])?o[k].forEach((v,i)=>q[p+k+i]=v):q[p+k]=o[k];return q};
go({primary:'abs',cam:[30,5,-10],times:[0],update(t){const p={...ST};f(window.RK,'L.',p);f(FREE(),'R.',p);body(p,{x:1.2});F.placeRack?F.placeRack(b,window.RK):hold(b,1,window.RK.phi)}});
