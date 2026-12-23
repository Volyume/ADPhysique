// group wI: jumps. Each rep is a list of keyframes over tp seconds; r = share of one rep
import {start,pose,V,D,X,Y,lerp,ss,clamp,rot,out,DIM,THREE,scene,add,box,dark,dumbbell,along,keys,toe,footShadows,liveFeet,groundLines,LEN,seq} from './_wI.js';
import {track,mix} from './_k_ballistic.js';
export {start,V,D,lerp,ss,clamp,out,THREE,scene,add,box,dark,dumbbell,along,seq,LEN};
export const F2=o=>({L:o,R:o}),G0={y:.71,z:0,h:0},AR=(aa,ae=.96,ax=2.7)=>({aa,ae,ax});
const GR=98;
// free flight from t0 to t1: heights of the hips and of the feet on the same curve; ex(u) = extra channels
export const air=(t0,t1,y0,y1,f0=.71,f1=.71,ex=()=>({}))=>[.25,.5,.75].map(u=>{const T=t1-t0,t=u*T,h=GR/2*t*(T-t);return [t0+t,{hy:lerp(y0,y1,u)+h,...ex(u,lerp(f0,f1,u)+h)}]});
// K / KB = keyframes of the clean and the faulty rep, FS = mistake section as [t from,t to,seconds,bad from,bad to], C = distance the camera has travelled
export function jumper({tp=2.35,reps=2,K,KB,FS,x=1.35,yaw=8,knee=.2,set0={},arm=null,after=null,C=null,lines=null,samples,views,su=null,...e}){const k0=track(K),k1=track(KB),fs=seq(FS),per=4.7/reps,sam=(samples||[0,.25,.4,.5,.6,.75,.9].map(u=>u*tp)).map(t=>t/tp);
 start({primary:'quads',secondary:['glutes','calves'],follow:0,...(reps>1?{reps}:{}),phase:t=>t>=4.69||t<=0?0:Math.min(.9999,(t%per)/tp)%.9999,samples:sam,views:views||[0,sam[2],sam[3]],...e,fault:{phase:u=>{if(u>=.985||u<=0)return [0,0,0];const [t,b]=fs(u/.985);return [t>=tp?0:t/tp,b,1]},...e.fault},update(r,m){const t=(r>=1?0:r)*tp,q=1-m.set;let p=k0(t);if(m.bad>0)p=mix(p,k1(t),m.bad);const c=C?C(t):0;if(lines)lines.set(-c);
  const P=su?su(q,p):p,f=(s,k)=>{const w=q>0?(s>0?ss(.1,.5,m.set):ss(.5,.9,m.set)):1;return {...toe(V(x*s*(q>0?lerp(set0.x??.75,1,w):1),P[k+'.y']+(q>0?.35*Math.sin(Math.PI*w):0),P[k+'.z']-c),s,P[k+'.h'],yaw*s),pole:V((knee-(P.cv||0))*s,.1,1)}},L=f(1,'L'),R=f(-1,'R');
  if(q>0){P.hy-=.06*Math.sin(Math.PI*q)}
  pose({pelvis:V(0,P.hy,P.hz-c),pitch:P.pt,twist:P.tw||0,spine:(P.sp||0)+10*q,neck:(P.nk||0)+5*q,head:(P.nk||0)*.6,clav:{e:P.ce??1,p:P.cp||0},arm:arm?arm(P,q):(S,s)=>{const a=(P.aa+s*(P.ad||0))*D,l0=LEN*(P.ae-(s*(P.ed||0))),dx=P.ax-2.17,l=Math.sqrt(l0*l0-dx*dx);return {G:V(P.ax*s,S.y-l*Math.cos(a),S.z+l*Math.sin(a)),k:V(-.25*s,Math.sin(a),Math.cos(a)),pole:V(.4*s,-.35*Math.sin(a),-1),curl:.4}},leg:(H,s)=>s>0?L:R});e.rects?liveFeet(e.rects):footShadows();after?.(P,m)}})}
