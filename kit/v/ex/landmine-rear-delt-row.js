import {start,pose,V,D,X,lerp,out,rot,link,rod,dark} from './_wN.js';
import {landmine} from './_wB.js';
import {hinge,stand} from './_h_pull.js';
// bar pivots behind the lifter, hands under the sleeve near the collar, elbows driven out wide. mistake: trunk far too upright
const PV=V(0,.75,-9.4),L=17.0,lm=landmine(PV,L,{plates:2,pd:3.7}),HL=12.65;
start({primary:'rear_delts',secondary:['back'],cam:[-23,16,-25],cam2:[26,9,-23],setup:{cam:[-33,8,-6]},fault:{red:['traps','lower_back'],cam:[-33,9,-9]},rects:lm.rects,update(r,m){const b=m.bad,q=1-m.set;let a=lerp(20.5,32,r)+10*b+12.5*q,h=hinge(36,9,58,b*.72,q,{f:[16,6,24],t:[18,5,30]});
 const go=()=>{const d=V(0,Math.sin(a*D),Math.cos(a*D));lm.aim(d);pose({pelvis:h.H,pitch:h.p,neck:-10*(1-.7*q),head:-8*(1-.7*q)*(1-b),clav:{e:lerp(0,1,r)+13*b,p:lerp(8,-14,r)*(1-.6*b)},
  arm:(S,s)=>({G:lm.pt(d,HL+(s>0?.5:-.5)),k:d.clone(),pole:V(s,lerp(-.1,.62,r),lerp(-.6,-.35,r))}),leg:stand(1.75,8)})};go();for(let i=0;i<8&&out.miss>.02;i++){a+=(out.miss-.015)/(10*D);go()}}});
