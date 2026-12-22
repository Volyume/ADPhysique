import {sideWalk,barbell,along,out,V,lerp} from './_wJ.js';
import {fk,dir,keepAmber} from './_wL.js';
keepAmber({12:'1.'});
// loaded carry handles. mistake: the fingers open between the steps and the handles sag into the fingertips
const h=[1,-1].map(()=>barbell({grip:1.35,half:2.75,r:.19,plates:[[1.4,.4],[1.4,.4]]}));
sideWalk({primary:'forearms',secondary:['traps'],cam:[26,6,24],cam2:[-27,7,-22],setup:{cam:[29,6,17]},fault:{red:['wrists','forearms'],cam:[27,5,22],dim:.3},
 arm:(S,s,m,q)=>{const b=m.bad;return fk(S,s,{u:dir(s,-2+4*q,.21),fa:dir(s,7,.17),g:90,curl:lerp(.95,.42,b),gr:lerp(.9,1.32,b),gp:.34})},place:()=>['L','R'].forEach((k,i)=>along(h[i],out[k].G,out[k].k))});
