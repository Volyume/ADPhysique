import {redArm} from './_vf.js';redArm(-1);
import {start,seq,rackQ,pose,V,lerp,ss,kbell,press,onArm,legs} from './_l_kb.js';
const kb=[kbell(),kbell()];
// r (0 .. .01) is the loop position; u runs 0..1 through: left up, swap, swap back, right down
const L=u=>ss(0,.22,u)*(1-ss(.27,.52,u)),R=u=>ss(.27,.52,u)*(1-ss(.70,1,u));
start({primary:'front_delts',secondary:['triceps','abs'],cam:[17,4,34],cam2:[-24,5,27],setup:{cam:[-24,5,27]},fault:{red:['elbows','shoulders'],cam:[-12,4,34],phase:(f=>u=>{const [t,b]=f(u);return [t>=.01?0:t,b,1]})(seq([[0,.0024,1.3,0,1],[.0024,.0024,1.1,1,1],[.0024,.0024,.9,1,0],[.0024,.01,3]]))},samples:[0,.0015,.0025,.004,.006,.008],views:[0,.0025,.006],phase:t=>t<.1||t>=4.7?0:(t-.1)/4.6*.01,update(r,m){const b=m.bad,q0=1-m.set;
 const u=r<=.0101?r*100:r,l=L(u),q=R(u);pose({pelvis:V(-.3*b,8.55-.02*b,0),side:10*b,spine:18*q0,neck:10*q0,clav:{L:{e:lerp(0,15,l),p:lerp(3,0,l)},R:{e:lerp(0,15,q)-12*b,p:lerp(3,0,q)}},arm:(S,s)=>press(S,s,s>0?l:q,{o:s<0&&b>0?{u:[.06+.78*b,-.94+.22*b,.30-.32*b],f:[-.30+.12*b,.93,.24+.25*b]}:rackQ(q0)}),leg:legs()});onArm(kb[0],'L');onArm(kb[1],'R')}});
