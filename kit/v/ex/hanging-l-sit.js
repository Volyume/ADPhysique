import {hang,lerp,HOLD} from './_wJ.js';
// legs straight and level with the hips, held. mistake: knees bend
hang((r,m)=>({th:lerp(2,95,r)-8*m.bad*r,kn:lerp(5,4,r)+78*m.bad*r,pf:32,t:lerp(0,16,r)}),{...HOLD,secondary:['forearms'],fault:{red:['knees'],cam:[33,3,12],phase:undefined}});
