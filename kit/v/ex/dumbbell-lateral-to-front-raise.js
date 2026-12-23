import {V,D,lerp,ss,out,pose,stand,vSlouch,vSwing,dumbbell,dbs,fkd} from './_wM.js';
import {start} from './_wMlat.js';
const db=[0,1].map(()=>dumbbell());
// 0..1 out to the sides, 1..2 round to the front at shoulder height, 2..3 down in front
const T=[[.1,0],[1.05,1],[1.2,1],[2.15,2],[2.3,2],[3.45,3]],ph=t=>{if(t<=.1||t>=3.45)return 0;for(let i=1;i<T.length;i++)if(t<T[i][0])return lerp(T[i-1][1],T[i][1],ss(T[i-1][0],T[i][0],t));return 0};
const wrong=u=>{if(u<.50){const v=u/.25%1,b=ss(0,.05,u)*(1-ss(.44,.50,u));return [v<.42?ss(0,.42,v)*.98:v<.5?.98:.98*(1-ss(.5,1,v)),b,1]}const v=ph((u-.51)/.47*3.4+.06);return [v,0,0]};
start({secondary:['front_delts'],cam:[15,7,34],cam2:[-28,9,20],setup:{cam:[15,7,34]},fault:{red:['lower_back','hips'],cam:[31,6,17],phase:wrong},samples:[0,.5,1,1.5,2,2.5],reps:1.3,phase:ph,update(v,m){const b=m.bad,q=1-m.set;
 const el=v<=1?lerp(9,87,v):v<=2?87:lerp(87,9,v-2),az=v<=1?8:v<=2?lerp(8,84,v-1):lerp(84,8,ss(.3,1,v-2)),n=v<=1?v:v<=2?1:3-v,w=b*Math.sin(Math.PI*Math.min(1,v*1.6)),h=b*ss(.35,.95,Math.min(v,1));
 pose({...vSlouch({pelvis:V(0,8.55-.1*w,-.7*w+1.0*h),pitch:14*w-17*h,neck:8*h,clav:{e:lerp(-1,5,n),p:lerp(0,6,ss(1,2,v)*(1-ss(2.4,3,v)))}},q),leg:stand(1.4),arm:(S,s)=>{const f=(e,a)=>V(s*Math.sin(e*D)*Math.cos(a*D),-Math.cos(e*D),Math.sin(e*D)*Math.sin(a*D)),u=f(el,az),fa=f(Math.min(el+3,89),az+lerp(16,6,az/84)),k=V(-s*Math.sin(az*D),0,Math.cos(az*D)).lerp(V(0,0,1),1-n);
  return fkd(S,s,{u:V(u.x,u.y,u.z+.02),fa,k})}});dbs(db)}});
