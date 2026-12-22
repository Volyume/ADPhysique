import {start,pu,V,lerp,ss,rod,add,box,steel,chrome,rot} from './_wA.js';
// bar runs front to back; r > 0 head passes on the figure's left of the bar, r < 0 on the right
const y=21.6;rod(V(0,y,-5.6),V(0,y,5.6),.155,chrome);for(const s of [1,-1]){rod(V(0,.4,5.6*s),V(0,y+.3,5.6*s),.3,steel);add(box(7,.45,.75),steel,V(0,.24,5.6*s));for(const x of [1,-1])rod(V(3.0*x,.45,5.6*s),V(0,5,5.6*s),.17,steel)}add(box(.6,.4,11.2),steel,V(0,.22,0));
const one=(t,a,b)=>t<a?0:t<a+.95?ss(a,a+.95,t):t<a+1.1?1:t<b?1-ss(a+1.1,b,t):0;
const ph=t=>one(t,.05,2.3)-one(t,2.4,4.66);
const fph=u=>u<.52?[u<.17?ss(0,.17,u):u<.30?1:1-ss(.30,.48,u),ss(.02,.15,u)*(1-ss(.34,.48,u)),1]:[u<.71?ss(.53,.71,u):u<.76?1:1-ss(.76,.985,u),0,0];
start({primary:'back',secondary:['biceps'],cam:[-24,4,-27],cam2:[26,4,-26],setup:{cam:[31,3,14]},samples:[-1,-.5,0,.5,1],views:[-1,0,1],phase:ph,follow:0,fault:{red:['hips','lower_back'],cam:[22,5,-29],phase:fph},rects:[[0,5.6,7,.75],[0,-5.6,7,.75],[0,0,.6,11.2]],update(r0,m){const r=Math.abs(r0),d=Math.sign(r0);
 pu(r,{y,bot:.28,m,mod:(P,{b,g})=>{const w=ss(.35,.95,r);P.pelvis.x=d*(1.25*w+.25*r);P.pelvis.y-=.55*r;P.roll=-d*4*w;P.pelvis.z+=.30*r;P.pitch*=.55;P.twist=d*34*b;P.yaw=d*22*b;P.side=0;P.clav={e:lerp(17,-1,r),p:lerp(6,0,r)}},
  arm:(S,s,{g})=>({G:V(.35*g*s,y-1.5*g,.68*s+.3+.3*g),k:V(0,0,-1),pole:V(lerp(.9,.8,r)*s,-1,lerp(.6,.35*s+.1,r))}),
  leg:(h,s,o,{b})=>{if(b){o.A.add(V(d*2.2*b,.6*b,1.6*b))}return o}})}});
