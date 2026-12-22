import {start,V,lerp,ss,layY,layBent,headRest2,legFK as leg,bodyShadow,pose,dir,armFK as fk,dumbbell,along,out} from './_wJ.js';
import {headRest} from './_f_glutes_core_neck.js';
const db=[dumbbell({r:.55,w:.62,h:1.3}),dumbbell({r:.55,w:.62,h:1.3})];
// mistake: reaches so far that the lower back lifts, then shortens the reach until the back is down again
const wrong=u=>u<.28?[ss(0,.28,u),ss(.1,.28,u)]:u<.44?[1,1]:u<.60?[1-.26*ss(.44,.60,u),1-ss(.44,.60,u)]:u<.70?[.74,0]:[u>.985?0:.74*(1-ss(.70,.97,u)),0];
start({primary:'abs',secondary:[],follow:0,cam:[29,11,15],cam2:[-29,11,15],setup:{cam:[29,11,15]},fault:{red:['lower_back','hips'],cam:[33,3,3],phase:wrong},rects:bodyShadow,samples:[0,.5,1,-.5,-1],views:[0,.99,-.99],
 phase:t=>{t-=.1;const h=2.28,c=t<h?1:-1;if(t<=0||t>=2*h)return 0;if(c<0)t-=h;return c*(t<.95?ss(0,.95,t):t<1.2?1:1-ss(1.2,2.25,t))},
 update(q,m){const b=m.bad,z=1-m.set,H=V(0,layY(-90),0);let p=-90,sp=0,N=headRest(H,-90);if(b){p=-90+17*b;sp=-34*b;H.add(layBent(p,sp).sub(layBent(-90,0)));N=headRest2(H,p,sp)}
 // setup: dumbbells start on the chest with bent elbows and are pressed up
 pose({pelvis:H,pitch:p,spine:sp,...N,arm:(S,s)=>{const r=Math.max(0,q*s),a=lerp(180,256,r)+6*b*(s>0?1:0);return fk(S,s,{u:dir(s,a-4-62*z,.04+.30*z),fa:dir(s,a+5+6*z,-.02),g:90+70*z})},
  leg:(h,s)=>{const r=Math.max(0,-q*s);return leg(h,s,lerp(180,97,r)-28*z-(s<0?7*b:0),lerp(90,5,r)+30*z,1,lerp(4,16,r)+2*z)}});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
