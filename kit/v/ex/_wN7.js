// raises for the rear delts and lower traps. Directions are given in the frame of the trunk: x out to the side, y up the spine, z out of the chest
import {start,pose,V,D,X,Y,lerp,ss,clamp,rot,dumbbell,dbPut,out,DIM,link,add,rod,box,steel,dark,THREE,scene,Q} from './_wN.js';
import {armD,arcD} from './_wN3.js';
import {incline,toes,hipAt} from './_h_pull.js';
export {armD,arcD,incline,toes,hipAt};
// end shapes: u upper arm, f forearm, k thumb, e/p shoulder blades
export const SHP={Y:{u:[.50,.86,-.04],f:[.46,.88,.05],k:[0,0,-1],e:12,p:-7},T:{u:[1,.02,-.06],f:[1,.05,.08],k:[0,.75,-.65],e:1,p:-14},W:{u:[.93,-.22,-.22],f:[.36,.92,.02],k:[-.35,0,-.95],e:0,p:-15}};
const sv=(a,s)=>V(a[0]*s,a[1],a[2]);
// arm between hanging (w 0, world down) and a shape (w 1). R = trunk rotation, bend adds elbow bend 0..1
export function shapeArm(S,s,sh,w,R,{hang=[.05,-1,.05],hk=[0,0,1],hf=null,bend=0,curl=1}={}){const W=q=>sv(q,s).applyQuaternion(R),h=sv(hang,s),hf_=hf?sv(hf,s):h.clone().add(V(0,0,.10)),u=arcD(h,W(sh.u),w),f=arcD(hf_,W(sh.f),w);let k=arcD(sv(hk,s).addScaledVector(hf_.clone().normalize(),-sv(hk,s).dot(hf_.clone().normalize())),W(sh.k),w);
 if(bend){const d=V(0,-1,0);f.lerp(d.clone().add(V(-.15*s,0,.25)),bend*.85*w).normalize();u.lerp(d,bend*.22*w).normalize()}
 return armD(S,s,{u,f,k,curl,el:W([.1,-.4,-1])})}
// blend two shapes
export const mixS=(a,b,t)=>{const g=n=>arcD(V(...a[n]),V(...b[n]),t).toArray();return {u:g('u'),f:g('f'),k:g('k'),e:lerp(a.e,b.e,t),p:lerp(a.p,b.p,t)}};
// face down on an incline bench. shape(r,b)->[shape,w,bend], extra(r,b) -> trunk changes
export function prone({a=34,y=6.4,r:R0=.42,shape,ex=()=>({}),setQ=22,...o}){const I=incline({a,y}),db=[dumbbell({r:R0,w:.52,h:1.2}),dumbbell({r:R0,w:.52,h:1.2})];
 start({primary:'rear_delts',secondary:['back','traps'],setup:{cam:[-33,7,4]},rects:I.rects,...o,update(r,m){const b=m.bad,q=1-m.set,[sh,w,bend=0]=shape(r,b),x=ex(r,b),pt=I.p-setQ*q+(x.pt||0),R=rot(X,pt+(x.sp||0));
  pose({pelvis:I.H,pitch:pt,spine:x.sp||0,neck:-6+4*q+(x.nk||0),head:-4,clav:{e:sh.e*w+(x.e||0),p:lerp(8,sh.p,w)+(x.p||0)},leg:toes(1.4,-5.2),arm:(S,s)=>shapeArm(S,s,sh,w,R,{bend})});dbPut(db)}})}
// standing hinge. hip lean a, shin sh, trunk p; ex(r,b) -> {a,sh,p,sp,e} changes; rig(r,m) places what is in the hands
export function hinged({a=30,sh=9,p=58,x=1.45,shape,ex=()=>({}),rig,arm,...o}){start({primary:'rear_delts',secondary:['back'],...o,update(r,m){const b=m.bad,q=1-m.set,E=ex(r,b),t=(v,i)=>lerp(v,[3,2,4][i],.85*q),pt=t(p,2)+(E.pt||0),H=hipAt(t(a,0)+(E.a||0),t(sh,1)+(E.sh||0)),R=rot(X,pt+(E.sp||0)),[S_,w,bend=0]=shape(r,b);
  pose({pelvis:H,pitch:pt,spine:(E.sp||0)+8*q,neck:-pt*.16+6*q+(E.nk||0),head:-pt*.12,clav:{e:S_.e*w+(E.e||0),p:lerp(9,S_.p,w)},leg:(h,s)=>({A:V(x*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,6*s)}),arm:(S,s)=>arm?arm(S,s,{sh:S_,w,R,bend,r,m}):shapeArm(S,s,S_,w,R,{bend})});rig(r,m)}})}
// Y, T and W one after the other. v 0..4 with straight blends (standing) or 0..6 with full lowering (lying)
export const seqP=S=>u=>{const T=S.reduce((a,q)=>a+q[2],0);let x=clamp(u)*T;for(const [a,b,d] of S){if(x<=d)return lerp(a,b,ss(0,1,x/d));x-=d}return S.at(-1)[1]};
