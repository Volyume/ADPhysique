import {start,pose,V,lerp,kbell,press,out,relaxedOut,legs} from './_l_kb.js';
const kb=kbell({r:.85}),o={u:[.16,-.93,.42],f:[-.06,1,.0],a:10};
start({primary:'front_delts',secondary:['forearms','triceps'],first:'lift',cam:[19,4,33],update(r){
 pose({pelvis:V(0,8.55,0),clav:{L:{e:lerp(0,15,r),p:lerp(3,0,r)},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,r,{o,a1:60,bow:.95}):relaxedOut(S,s),leg:legs()});kb.place(out.L.G,out.L.k,V(0,1,0))}});
