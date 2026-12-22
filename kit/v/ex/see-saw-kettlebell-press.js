import {start,pose,V,lerp,ss,kbell,press,onArm,legs} from './_l_kb.js';
const kb=[kbell(),kbell()];
// r (0 .. .01) is the loop position; u runs 0..1 through: left up, swap, swap back, right down
const L=u=>ss(0,.22,u)*(1-ss(.27,.52,u)),R=u=>ss(.27,.52,u)*(1-ss(.70,1,u));
start({primary:'front_delts',secondary:['triceps','abs'],cam:[17,4,34],samples:[0,.0015,.0025,.004,.006,.008],views:[0,.0025,.006],phase:t=>t<.1||t>=4.7?0:(t-.1)/4.6*.01,update(r){
 const u=r<=.0101?r*100:r,l=L(u),q=R(u);pose({pelvis:V(0,8.55,0),clav:{L:{e:lerp(0,15,l),p:lerp(3,0,l)},R:{e:lerp(0,15,q),p:lerp(3,0,q)}},arm:(S,s)=>press(S,s,s>0?l:q),leg:legs()});onArm(kb[0],'L');onArm(kb[1],'R')}});
