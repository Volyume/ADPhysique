import {start,pullstation,pu,V,lerp,ss,clamp,kp} from './_wA.js';
import {redArm} from './_vf.js';
const rects=pullstation();redArm(-1);
// turn w of a hand on the bar: 0 = its usual grip, 1 = the other way round. f 2: hands start swapped, f 1: usual (left palm faces him, right palm away)
start({primary:'back',secondary:['biceps'],cam:[-16,3,-33],cam2:[31,4,-12],setup:{cam:[-33,2,10]},fault:{red:['biceps','shoulders'],phase:kp([[0,0,0,2],[.03,0,.2,2],[.17,1,1,2],[.26,1,1,2],[.42,0,.1,2],[.44,0,0,2],[.58,0,0,1],[.76,1,0,1],[.80,1,0,1],[.985,0,0,1],[1,0,0,1]])},rects,update(r,m){const F=m.f?clamp(m.f-1):0;
 pu(r,{m,mod:(P,{b})=>{P.roll=7*b*r;P.twist=-13*b*r;P.pelvis.x=.30*b*r;P.pelvis.y-=.15*b*r},arm:(S,s,{g})=>{const w=s>0?ss(.5,1,F):ss(0,.5,F),up=s>0?1-w:w,ov=Math.sin(Math.PI*w),a=(1-up)*Math.PI,gx=2.55;
   return {G:V(gx*s,21.6-1.5*g-.42*ov,.5*g+.35*ov),k:V(s*Math.cos(a),0,-Math.sin(a)),curl:lerp(1-.8*Math.min(1,g*4),.25,Math.min(1,ov*2.2)),pole:V(lerp(.9,.35,up)*s,lerp(-.8,-1,up),lerp(lerp(.45,-.1,r),lerp(.8,.1,r),up))}}})}});
