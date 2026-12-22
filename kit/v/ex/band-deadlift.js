import {start,hingeK,V,link,rod,dark,bandM,out,lerp} from './_wK.js';
// band under both feet, a handle on each end, hands level with the shins at the bottom
const Z=.85,hd=[1,-1].map(()=>link(.17,dark)),st=[1,-1].map(()=>[link(.05,dark),link(.05,dark),link(.12,bandM)]);rod(V(-1.75,.07,Z),V(1.75,.07,Z),.1,bandM);
start({primary:'hamstrings',secondary:['glutes','back'],first:'lower',cam:[31,5,-17],cam2:[-29,6,16],setup:{cam:[29,6,18]},fault:{red:['lower_back','upper_back'],cam:[33,5,-6]},update(r,m){hingeK(r,{th:[2,44],sh:[1,9],pt:[0,66],x:1.12,yaw:5,gx:2.3,m,round:50,keep:.62,prot:7,zf:()=>lerp(.65,.95,r),kd:s=>V(-.1*s,0,1)});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],p=o.G.clone().addScaledVector(o.k,.62),q=o.G.clone().addScaledVector(o.k,-.62),F=V(1.72*s,.07,Z),e=o.G.clone().addScaledVector(F.clone().sub(o.G).normalize(),1.25);hd[i].set(p,q);st[i][0].set(p,e);st[i][1].set(q,e);st[i][2].set(e,F)})}});
