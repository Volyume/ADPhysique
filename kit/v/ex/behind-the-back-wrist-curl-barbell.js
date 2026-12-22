import {start,V,lerp,ss,pose,dir,fk,stand,barbell,holdBar,DIM} from './_wL.js';
const bar=barbell({plates:[[1.35,.4]],half:7.6,grip:5.2});
// arms stay straight behind the hips, only the wrists curl. mistake: shoulders shrug and the elbows bend
start({primary:'forearms',secondary:[],follow:0,cam:[24,6,-25],cam2:[-32,5,-9],setup:{cam:[24,6,-25]},fault:{red:['shoulders','traps'],cam:[22,6,-27]},update(r,m){const x=m.bad,q=1-m.set,o=ss(0,.45,r);
 pose({pelvis:V(0,8.55,.15),pitch:2+5*q,spine:12*q,neck:-1+7*q,head:3*q,clav:{e:-4+19*x,p:-7+5*q},leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,-17-7*x,.10+.12*x),fa:dir(s,-13+20*x,.03),g:180,gx:2.35,w:lerp(-14,58,r),curl:lerp(.55,1,o),gr:lerp(1.22,DIM.GR,o)})});holdBar(bar)}});
