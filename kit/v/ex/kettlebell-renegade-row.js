import {V,lerp,plank,toes,pose,out,start,ss,DIM} from './_a_press.js';
import {trunk,front} from './_b_pull.js';
import {kbell,hang,rep,bellShadow} from './_l_kb.js';
const kb=[kbell({r:.9}),kbell({r:.9})],B=kb[0].base,SH=B+5.82,toe=V(0,.12,-7.4),X=2.35;let Z=null;
const body=(l,q,w=0,tw=0)=>{const o={toe,sh:SH,phi:62,sx:2.3,neck:-12,head:-8,clav:{L:{p:lerp(5,-10,l)},R:{p:lerp(5,-10,q)}},arm:(S,s)=>{const u=s>0?l:q,z=Z??S.z,a=52;
 const E=S.clone().addScaledVector(trunk(a),-3.3).addScaledVector(front(a),.75);return {G:V(s*lerp(X,2.95,u),lerp(B,E.y,u),lerp(z,E.z,u)),k:V(-.1*s*u,0,1),pole:V(.28*s,lerp(.1,.8,u),-1)}}},g=plank(o);
 // setup: from the knees the feet step back one after the other; mistake: hips open towards the rowing side
 if(w>0||tw>0){const pt=lerp(g.pt,40,w),H=g.P.clone().addScaledVector(trunk(g.pt),5.37).addScaledVector(trunk(pt),-5.37),A=o.arm,ro=34*tw*Math.PI/180;
  const step=s=>{const e=s>0?ss(.5,1,w):ss(0,.55,w);return toes(V(lerp(2.3,1.35,e)*s,toe.y+.7*Math.sin(Math.PI*e),lerp(toe.z,-3.2,e)),62,s)};
  for(let i=0;i<4;i++)for(const s of [1,-1]){const h=H.clone().add(V(.99*s*Math.cos(ro),.99*s*Math.sin(ro),0)),t=step(s).A,mx=DIM.LT+DIM.LS-.04,d2=mx*mx-(h.x-t.x)**2-(h.y-t.y)**2,z=t.z+Math.sqrt(Math.max(0,d2));if(h.z>z)H.z-=h.z-z}
  pose({pelvis:H,pitch:pt,roll:34*tw,neck:lerp(-12,-4,w),head:-8,clav:o.clav,arm:(S,s)=>{const a=A(S,s);if(s>0&&l>0)a.G.y+=1.0*tw;return a},leg:(h,s)=>({...step(s),pole:V(.05*s,-1,.0)})})}};
const sh=kb.map(bellShadow);body(0,0);Z=out.L.S.z;
start({primary:'back',secondary:['abs','front_delts'],cam:[25,13,-17],cam2:[29,11,15],setup:{cam:[30,9,12]},fault:{red:['hips','lower_back'],cam:[20,15,-24]},samples:[0,.5,1,-.5,-1],views:[0,1,-1],rects:[[2.3,-7,.9,1],[-2.3,-7,.9,1]],
 phase:t=>t>=4.7?0:rep(t,.1,.85,.25,1.1)-rep(t,2.4,.85,.25,1.1),update(r,m){body(Math.max(0,r),Math.max(0,-r),1-m.set,m.bad);hang(kb[0],'L');hang(kb[1],'R');sh.forEach(f=>f())}});
