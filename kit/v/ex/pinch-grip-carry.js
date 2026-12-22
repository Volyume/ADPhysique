import {sideWalk,V,lerp} from './_wJ.js';
import {fk,dir,platePair,thumbTo,PINCH,keepAmber} from './_wL.js';
keepAmber({12:'1.'});
// a pair of plates in each hand, only fingers and thumb. mistake: plates pulled up and hooked against the palm
const p=[platePair(),platePair()];
sideWalk({primary:'forearms',secondary:['traps'],cam:[24,5,25],cam2:[-25,6,-24],setup:{cam:[28,6,18]},fault:{red:['wrists','forearms'],dim:.3,cam:[27,4,22]},
 arm:(S,s,m,h)=>fk(S,s,{u:dir(s,-2+4*h,.17),fa:dir(s,7,.15),g:90,curl:lerp(.13,.62,m.bad),w:16*m.bad}),place:m=>['L','R'].forEach((k,i)=>{if(m.bad<.5)thumbTo(k,PINCH);p[i].hold(k,{depth:lerp(1.02,.55,m.bad)})})});
