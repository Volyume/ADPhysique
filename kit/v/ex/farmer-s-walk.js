import {march,V,D,fk,dir,dumbbell,dbPut,lerp} from './_wN.js';
// heavy dumbbells at the sides. mistake: the weights swing back and forth and drag the trunk along
const db=[1,-1].map(()=>dumbbell({r:.95,w:.95,h:1.35})),sw=(r,b)=>b*Math.sin(r*6*Math.PI);
march({secondary:['forearms','abs'],cam:[22,8,-28],cam2:[-25,6,25],setup:{cam:[28,6,18]},samples:[0,.083,.25,.4],fault:{red:['forearms','wrists'],cam:[34,6,-3]},bad:(b,r)=>({p:-7*sw(r,b),tw:7*sw(r,b)}),
 arm:(S,s,{m,h,r})=>{const a=30*sw(r,m.bad)*(s>0?1:-1);return fk(S,s,{u:dir(s,-2+4*h+a,.19),fa:dir(s,7+a*1.15,.15),g:90})},place:()=>dbPut(db)});
