import {muscleUp,MU,muKeys,muStall,muFault,leanRing,V,D,lerp,ss,clamp,out,steel,add,box,rod} from './_wG2.js';
const y=19.6,YB=30.2,AX=3.5,R=[leanRing(),leanRing()],rects=[];
// tall frame: two posts and a beam for the straps
for(const s of [1,-1]){add(box(.7,YB+.8,.7),steel,V(8.2*s,(YB+.8)/2,0));add(box(.8,.45,7.6),steel,V(8.2*s,.24,0));for(const d of [1,-1])rod(V(8.2*s,.4,3.2*d),V(8.2*s,6,.1*d),.2,steel);rects.push([8.2*s,0,.8,7.6])}add(box(17,.7,.7),steel,V(0,YB+.45,0));
const T={hang:[-58,2.3,0],hollow:[-55,2.3,0],pull:[-45,2.2,0],chest:[-25,2.15,.15],over:[5,2.3,.6],dip:[20,2.4,1],press:[45,2.4,1],top:[70,2.35,1]},M={};for(const k in MU)M[k]={...MU[k],u:MU[k].u-(k==='hang'?.25:k==='hollow'?.2:0),tn:T[k][0],x:T[k][1],ln:T[k][2],...(k==='hang'||k==='hollow'||k==='pull'?{kn:62,th:MU[k].th+22}:{kn:MU[k].kn+(k==='chest'?34:14)})};
muscleUp({y,K:muKeys(M),KB:muStall(M,{u:7.0,f:.75,pt:0,th:26,kn:50,p:[.8,-1,-.1]}),S:{...M.hang,th:60,kn:96,nk:-14,hd:-12},primary:'back',secondary:['chest','triceps','biceps'],cam:[28,3,-22],cam2:[28,4,21],setup:{cam:[33,3,8]},vt:[0,.9,2.1],times:[0,.4,.86,1.24,2.1,2.7],rects,fault:{red:['elbows','shoulders'],cam:[28,3,-20],phase:muFault},
 hands:(s,p)=>({k:V(-Math.cos(p.tn*D)*s,0,Math.sin(p.tn*D)),gr:.55,gp:.26}),after:(p,q)=>{['L','R'].forEach((k,i)=>{const s=i?-1:1,o=out[k];R[i](o.G,o.k,V(AX*s,YB,0),s,p.ln)})}});
