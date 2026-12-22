import {start,V,lerp,ss,DIM,dumbbell,along,out} from './_wJ.js';
import {plank,toes,pose} from './_a_press.js';
import {trunk,front} from './_b_pull.js';
import {rep} from './_l_kb.js';
import {pose as fist} from './_e_arms.js';
// hands on two dumbbells, feet wide. r > 0 rows the left one, r < 0 the right one
const B=.62,db=[0,1].map(()=>dumbbell({r:.64,w:.72,h:1.3})),SH=B+5.82,toe=V(0,.12,-7.75),X=2.3,FX=2.35;let Z=null;
const body=(l,q,w=0,tw=0)=>{const g0=l-q,o={toe,sh:SH,phi:62,sx:FX,neck:-12,head:-8,clav:{L:{p:lerp(5,-10,l)},R:{p:lerp(5,-10,q)}},arm:(S,s)=>{const u=s>0?l:q,z=Z??S.z,a=56,E=S.clone().addScaledVector(trunk(a),-3.1).addScaledVector(front(a),.72);
  return {G:V(s*lerp(X,2.85,u),lerp(B,E.y,u),lerp(z,E.z,u)),k:V(-.1*s*u,0,1),pole:V(.28*s,lerp(.1,.8,u),-1)}}},g=plank(o),A=o.arm,ro=36*tw*Math.sign(g0||1);
 const pt=lerp(g.pt,40,w),H=g.P.clone().addScaledVector(trunk(g.pt),5.37).addScaledVector(trunk(pt),-5.37),R=ro*Math.PI/180;
 const step=s=>{const e=s>0?ss(.5,1,w):ss(0,.55,w);return toes(V(lerp(FX,1.35,e)*s,toe.y+.7*Math.sin(Math.PI*e),lerp(toe.z,-3.2,e)),62,s)};
 if(w>0||tw>0)for(let i=0;i<4;i++)for(const s of [1,-1]){const h=H.clone().add(V(.99*s*Math.cos(R),.99*s*Math.sin(R),0)),t=step(s).A,mx=DIM.LT+DIM.LS-.04,d2=mx*mx-(h.x-t.x)**2-(h.y-t.y)**2,z=t.z+Math.sqrt(Math.max(0,d2));if(h.z>z)H.z-=h.z-z}
 fist({pelvis:H,pitch:pt,roll:ro,neck:lerp(-12,-4,w),head:-8,clav:o.clav,arm:(S,s)=>{const a=A(S,s);if(tw&&(s>0?l:q)>0)a.G.y+=1.0*tw;return a},leg:(h,s)=>({...step(s),pole:V(.05*s,-1,0)})})};
body(0,0);Z=out.L.S.z;
start({primary:'abs',secondary:['back','biceps'],follow:0,cam:[27,8,17],cam2:[-26,14,-16],setup:{cam:[27,8,17]},fault:{red:['lower_back'],cam:[22,15,-22]},samples:[0,.5,1,-.5,-1],views:[0,1,-1],rects:[[FX,-7.35,.9,1],[-FX,-7.35,.9,1],[X,Z,1.3,2.8],[-X,Z,1.3,2.8]],
 phase:t=>t>=4.7?0:rep(t,.1,.85,.25,1.1)-rep(t,2.4,.85,.25,1.1),update(r,m){body(Math.max(0,r),Math.max(0,-r),1-m.set,m.bad);['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
