import {start,V,lerp,out,kp,keepAmber,DIM} from './_wL.js';
import {pullstation,pu} from './_wA.js';
import {holdP} from './_wJ.js';
keepAmber({12:'1.'});
let D0=0;const y=21.6,rects=pullstation();
// lets go into a long relaxed hang, breathes, takes a little tension back. mistake: arms bent, shoulders clenched up by the ears
start({primary:'forearms',secondary:['back'],follow:0,reps:1.4,phase:holdP,cam:[17,3,32],cam2:[-24,3,-26],setup:{cam:[31,2,12]},rects,fault:{red:['shoulders','forearms'],dim:0,cam:[13,3,33],phase:kp([[0,0,0],[.12,0,0],[.30,0,1],[.52,0,1],[.72,1,0],[.82,1,0],[.985,0,0],[1,0,0]])},update(r,m){const x=m.bad,g=1-m.set;let dy=g>0?D0*(1-g):0;
 const go=()=>pu(0,{gx:2.35,m,mod:P=>{P.pelvis.y+=dy;P.pitch=lerp(-5,-1,r);P.neck=lerp(-4,2,r)+5*x;P.clav={e:lerp(3,17,r)+16*x*(1-r),p:9*x}},arm:(S,s)=>({G:V(2.35*s,y-1.9*g-.35*Math.sin(Math.PI*g),.5*g),pole:V(.95*s,-.8,.45),curl:1-.8*Math.min(1,g*4)}),leg:(h,s,o)=>({A:(a=>{a.y=Math.max(a.y,h.y-7.86+Math.abs(a.z-h.z)*.1);return a})(h.clone().add(V(.12*s,-7.75,-.9)).lerp(V(1.15*s,.71,.05),g)),pole:V(.05*s,0,1),foot:o.foot})});go();
 if(g===0){for(let i=0;i<6;i++){const S=out.L.S,L=6.0-.75*x;dy+=y-Math.sqrt(L*L-(S.x-2.35)**2)-S.y;go()}if(r===0&&x===0)D0=dy}}});
