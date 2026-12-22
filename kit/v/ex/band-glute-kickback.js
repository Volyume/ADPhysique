import {start,V,quad,quadRects,kneel,fk,legMix,win,lerp,link,bandM,out,add,ss,kneeShade,B,bi} from './_wE.js';
// one end round the arch of the working foot, the other end pinned under the resting knee
const ls=[link(.085,bandM),link(.085,bandM)],sole=link(.10,bandM),up=[link(.09,bandM),link(.09,bandM)],top=link(.09,bandM),kn=link(.09,bandM);
const sh=kneeShade();
start({primary:'glutes',secondary:['hamstrings'],cam:[30,9,-14],cam2:[31,8,13],setup:{cam:[31,8,13]},fault:{red:['lower_back'],cam:[33,7,-3]},rects:quadRects,update(r,m){const b=m.bad,q=1-m.set;
 quad({q,b,x:-.12*r,leg:(h,s)=>s<0?kneel(s):legMix(win(q,.6,1),s,kneel(s),fk(h,1,lerp(18,-98,r)-14*b,lerp(111,7,r)+10*Math.sin(Math.PI*r),2,lerp(68,16,ss(0,.6,r))-20*Math.sin(Math.PI*r)),0)});sh();
 const f=B[bi['foot.L']],w=(x,y,z)=>V(x,y,z).applyQuaternion(f.R).add(f.p),a=[w(.56,-.62,.35),w(-.56,-.62,.35)],t=[w(.50,-.02,.42),w(-.50,-.02,.42)],c=[V(-.55,.09,-.35),V(-1.45,.09,-.35)];
 sole.set(w(.56,-.72,.35),w(-.56,-.72,.35));a.forEach((p,i)=>{up[i].set(p,t[i]);ls[i].set(p,c[i])});top.set(t[0],t[1]);kn.set(c[0],c[1])}});
