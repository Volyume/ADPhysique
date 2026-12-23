import {V,lerp} from './_wJ.js';
import {sideWalkL as sideWalk} from './_wLw.js';
import {fk,dir,platePair,thumbTo,PINCH,keepAmber} from './_wL.js';
keepAmber({12:'1.'});
// a pair of plates in each hand, only fingers and thumb. mistake: plates pulled up and hooked against the palm
const p=[platePair(),platePair()];
sideWalk({low:.72,primary:'forearms',secondary:['traps'],cam:[24,5,25],cam2:[-25,6,-24],setup:{cam:[28,6,18]},fault:{red:['wrists','forearms'],dim:.3,cam:[27,4,22]},
 arm:(S,s,m,h)=>fk(S,s,{u:dir(s,-2+4*h,.21),fa:dir(s,7,.19),g:90,curl:-.06,w:26*m.bad}),place:m=>['L','R'].forEach((k,i)=>{thumbTo(k,PINCH);p[i].hold(k,{depth:lerp(.74,.40,m.bad)})})});
