import {prone,SHP,mixS,seqP} from './_wN7.js';
import {ss,lerp} from './_wN.js';
// Y, T and W, lowered fully between each. r runs 0..1 over the whole sequence. mistake: the shapes collapse, bent sagging arms
const P=seqP([[0,1,.75],[1,1,.15],[1,2,.65],[2,3,.75],[3,3,.15],[3,4,.65],[4,5,.75],[5,5,.15],[5,6,.65]]),S=[SHP.Y,SHP.T,SHP.W];
const at=r=>{const v=Math.min(5.9999,r*6),i=Math.floor(v/2),w=v-2*i;return [S[i],w<1?w:2-w]};
const LOW=[{u:[.80,.42,.55],f:[.62,.40,.72],k:[0,.5,-.8],e:14,p:4},{u:[.85,-.1,.5],f:[.60,.1,.80],k:[0,.75,-.4],e:12,p:4},{u:[.72,-.45,.45],f:[.35,.45,.80],k:[-.3,.4,-.6],e:14,p:4}];
prone({cam:[-19,18,-26],cam2:[24,10,-24],samples:[0,1/6,.5,5/6],views:[1/6,.5,5/6],phase:t=>t<=.05||t>=4.65?0:P((t-.05)/4.6)/6,
 fault:{red:['shoulders','neck'],cam:[-24,15,-23],phase:u=>u<.05?[0,ss(0,.05,u),1]:u<.50?[P(ss(.05,.50,u)*.5+(u-.05)/.45*.5)/6,1-ss(.40,.50,u),1]:u<.53?[0,0,0]:u<.985?[P((u-.53)/.455)/6,0,0]:[0,0,0]},
 shape:(r,b)=>{const [s,w]=at(r),i=S.indexOf(s);return [b?mixS(s,LOW[i],b):s,w]},ex:(r,b)=>({e:8*b*at(r)[1],nk:-6*b})});
