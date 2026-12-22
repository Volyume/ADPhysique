import {start,wide,V,link,rod,bandM,out,upFault,add,THREE} from './_wE.js';
// loop band under both feet, one end in each hand
const Zb=[.42,.72],ls=[1,-1].map(()=>[link(.075,bandM),link(.075,bandM),link(.13,bandM)]);for(const z of Zb)rod(V(-3.35,.05,z),V(3.35,.05,z),.05,bandM);
const LEN=6.02,arm=(S,s)=>{const x=.72,z=.95;return {G:V(x*s,S.y-Math.sqrt(LEN*LEN-(Math.abs(S.x)-x)**2-(z-S.z)**2),z),k:V(-s,0,0),pole:V(.4*s,0,-1)}};
start({primary:'glutes',secondary:['hamstrings','adductors'],first:'lower',cam:[27,7,-23],cam2:[21,6,28],setup:{cam:[21,6,28]},fault:{red:['knees'],cam:[8,6,34],phase:upFault(.6)},update(r,m){const q=1-m.set;wide(q?.94*q:r,{x:2.9,yaw:36,h0:[8.32,0],h1:[5.85,-2.15],p:[1,47],arm,clav:{e:-3,p:4},m:{...m,set:1},neck:-7});
 [1,-1].forEach((s,i)=>{const g=out[s>0?'L':'R'].G;ls[i].slice(0,2).forEach((l,j)=>l.set(V(2.35*s,.06,Zb[j]),g.clone().add(V(.0,-.02,(j-.5)*.3))));ls[i][2].set(g.clone().add(V(.5*s,0,0)),g.clone().add(V(-.5*s,0,0)))})}});
