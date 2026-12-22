import {lying,ss} from './_wD2.js';
const kick=(t,n,T)=>Math.sin(2*Math.PI*n*t/T)*ss(0,.25,t)*(1-ss(T-.25,T,t));
// mistake: legs sink, the lower back comes up, then the legs go higher until it is down again
lying({samples:[0,1,-1],views:[0,1,-1],phase:t=>t<=.05||t>=4.65?0:kick(t-.05,7,4.6),legs:(r,s,m)=>({th:102+7.5*r*s-9*m.bad,kn:4+3*Math.max(0,-r*s),pf:34}),
 fault:{phase:u=>u>=1?[0,0,0]:[kick(u,8,1.0001),ss(.08,.30,u)*(1-ss(.55,.75,u)),1]}});
