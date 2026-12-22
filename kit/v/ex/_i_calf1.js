// single-leg calf raise on the left foot, right hand on a post for balance
import {ss,Q,redSide,start,pose,V,fk,post,along,out,dumbbell,relaxed} from './_i_legs.js';
import {calfStand,ball,toes,step} from './_d_leg_machines.js';
export function calf1({db=null,vid={},yP=1.4,cam=[25,6,-26],arm=relaxed}){const m=calfStand(yP,.99),R=step({y:yP,z0:-.3,d:2.6,w:3.6}),ps=post(-3.0,1.9,13.9),g=ps.grip(12.0),d=db?dumbbell():null;
 redSide(-1);start({...vid,primary:'calves',secondary:[],cam,cam2:[-20,6,-29],setup:{cam:[31,5,-12]},fault:{mode:'redo',red:['calves','knees'],cam:[8,5,-34]},rects:[...R,...ps.rects],update(r0,M){const q=1-M.set,r=q>0?.34*q:r0,P=m(r),h=Math.max(M.f?ss(0,.3,M.bad):0,1-ss(.35,1,M.set)),a=-22+64*r;toes(0,1);if(h>0)toes(-a*(a<0?1.12:.96)*h,1);
  pose({...P,pelvis:P.pelvis.setX(-.62),arm:(S,s)=>s<0?g(S,s):arm(S,s),leg:(H,s)=>s>0?{...ball(V(.34,yP,0),a,3),pole:V(.05,0,1)}:(()=>{const F=fk(H,-1,6,72,2,14);if(!h)return F;const t=ball(V(-1.5,yP,0),a,-5);return {A:F.A.lerp(t.A,h),pole:F.pole.lerp(V(-.05,0,1),h),foot:F.foot.slerp(t.foot,h)}})()});if(d)along(d,out.L.G,out.L.k)}})}
