import {start,pose,V,D,lerp,ss,plank,box,add,steel,dark,rod,out,handles,toes,DIM} from './_wB.js';
// straps hang from an overhead beam on a single column in front of the lifter; the hands stay almost still while the straight body lowers between them
const AY=19.2,AZ=4.0,TZ=-7.6,T=V(0,AY-.75,AZ);
const PZ=11;add(box(.9,AY+.6,.9),steel,V(0,(AY+.6)/2,PZ));add(box(6.4,.45,.9),steel,V(0,.23,PZ));add(box(.9,.45,5),steel,V(0,.23,PZ+1.6));
add(box(.7,.6,PZ-AZ+.6),steel,V(0,AY,(PZ+AZ)/2));rod(V(0,AY-3.2,PZ-.3),V(0,AY-.3,PZ-3.4),.22,steel);add(box(6,.6,.6),steel,V(0,AY,AZ));for(const s of [1,-1])rod(V(2.6*s,AY-.2,AZ),V(2.6*s,AY-.8,AZ),.22,dark);
const h=handles(s=>V(2.6*s,T.y,T.z));
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[24,4,29],cam2:[-30,7,18],setup:{cam:[-30,7,18]},fault:{red:['hips','lower_back'],cam:[37,5,9]},follow:0,rects:[[0,PZ,6.4,.9],[0,PZ+1.6,.9,5],[.95,TZ+.3,.9,1.2],[-.95,TZ+.3,.9,1.2]],update(r,M){const x=M.bad,j=1-M.set,phi=lerp(52,66,r);
 const sh=lerp(9.75,5.45,r)+1.1*x,arm=(S,s)=>{const G=V(s*lerp(2.45,3.5,r),4.1+.05*r,3.15);return {G,k:V(-s,0,0),pole:V(s*lerp(.8,.9,r),.25,-1)}},cl={p:lerp(4,-6,r)};
 const sag=x,o={kneel:.55*j,toe:V(0,.12,TZ),sh,phi,neck:-12,head:-6,clav:cl,arm},g=plank(o);let P=g.P,pt=g.pt,sp=0;const leg=(H,s)=>{const t=toes(V(s*.95,.12,TZ),phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}};
 if(sag>0){const a=toes(V(0,.12,TZ),phi,1).A,L=DIM.LT+DIM.LS-.05,an=Math.atan2(P.y-a.y,P.z-a.z)-13*D*sag;P=V(0,a.y+Math.sin(an)*L,a.z+Math.cos(an)*L);sp=-34*sag}
 const S0=sh;for(let i=0;i<(sag>0?9:1);i++){pose({pelvis:P,pitch:pt,spine:sp,neck:-12-6*sag+8*j,head:-6,clav:cl,arm,leg});if(sag>0)pt-=(S0-out.L.S.y)/5.4/D*.8}
 h()}});
