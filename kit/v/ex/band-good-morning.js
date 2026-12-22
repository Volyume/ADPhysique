import {start,hingeK,shoulderBand,at,dirOf,V,rod,link,bandM} from './_wK.js';
const lp=shoulderBand(),st=[1,-1].map(()=>link(.13,bandM));rod(V(-1.82,.07,.8),V(1.82,.07,.8),.11,bandM);
start({primary:'hamstrings',secondary:['glutes','back'],first:'lower',cam:[31,6,-17],cam2:[-28,7,18],setup:{cam:[28,7,18]},fault:{red:['quads','knees'],cam:[34,6,4]},update(r,m){
 hingeK(r,{th:[3,40],sh:[2,0],pt:[2,72],x:1.2,yaw:6,m,sq:44,pole:.03,clav:{e:2,p:2},arm:(S,s)=>({G:at(V(1.55*s,5.0,1.62)),f:dirOf(V(-.25*s,.75,.35)),k:dirOf(V(-.85*s,-.35,-.1)),pole:dirOf(V(.45*s,-1,-.15))})});lp.follow();
 [1,-1].forEach((s,i)=>st[i].set(at(V(1.55*s,5.0,1.62)),V(1.84*s,.07,.8)))}});
