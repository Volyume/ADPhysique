import {start,V,lerp,pose,dir,fk,redSide,handles,OH,lowTower,handOnHip,vAtStart} from './_wL.js';
redSide(1);
const t=lowTower({x:1.7}),h=handles(()=>t.P.clone().add(V(0,.35,.2)),['L']),H=V(0,8.45,0);
start({...OH,cam:[31,6,14],cam2:[-16,8,30],setup:{cam:[31,6,14]},fault:{phase:vAtStart(.75),red:['elbows','shoulders'],cam:[7,6,33]},rects:t.rects,update(r0,M){const x=M.bad,j=1-M.set,r=r0+.95*(1-r0)*j;
 pose({pelvis:H,pitch:6-3*j,spine:0,neck:2,thumb:{R:0},clav:{L:{e:17,p:4},R:{e:-1}},leg:(q,s)=>({A:V(1.2*s,.71,s<0?.9:-.7),pole:V(.1*s,0,1)}),
  arm:(S,s)=>s>0?fk(S,s,{u:dir(s,170,-.05+.62*x),fa:dir(s,lerp(296,178,r),lerp(-.24,-.02,r)-.18*x),g:100}):handOnHip(H,s,5)});h();t.tw.set(r)}});
