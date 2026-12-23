import {start,V,lerp,ss,out,dumbbell,pose,dir,fk,preacher,PRE,preLeg,vOff,dbs} from './_wM.js';
const pb=preacher({w:6.4}),db=[dumbbell(),dumbbell()];
// q 0..1 up palms up, 1..2 turn at the top, 2..3 down palms down, 3..4 turn back at the bottom (as in zottman-curl)
const wrong=u=>u<.15?[ss(0,.15,u),0]:u<.24?[1,ss(.15,.22,u)]:u<.46?[2+ss(.24,.46,u),1]:u<.52?[3,1-ss(.47,.52,u)]:u<.66?[ss(.52,.66,u),0]:u<.74?[1+ss(.66,.74,u),0]:u<.93?[2+ss(.74,.93,u),0]:[u>.995?0:3+ss(.93,.99,u),0];
start({secondary:['forearms'],cam:[21,14,23],cam2:[-17,15,26],setup:{cam:[21,14,23]},fault:{red:['wrists','forearms'],cam:[12,14,30],phase:wrong},samples:[0,.5,1,1.5,2,2.5,3,3.5],rects:pb.rects,
 reps:1.4,phase:t=>{t=t*1.4-.1;if(t<=0||t>=4.5)return 0;if(t<1.2)return ss(0,1.2,t);if(t<1.75)return 1+ss(1.25,1.75,t);if(t<3.95)return 2+ss(1.8,3.95,t);return t<4.45?3+ss(3.95,4.45,t):0},
 update(v,m){const b=m.bad,q=1-m.set,r=v<=1?v:v<2?1:v<3?3-v:0,p=(v<=1?0:v<2?v-1:v<3?1:4-v)*(1-b),
 go=q=>pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,...vOff(q),leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A+30*q,.05),fa:dir(s,PRE.A+lerp(12,lerp(118,112,p),r)+30*q,.14),g:lerp(6,lerp(150,166,r),p)})});
 go(0);pb.fit(out.L);if(q)go(q);dbs(db)}});
