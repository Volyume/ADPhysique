import {start,V,shr,drop,out,rot} from './_wN.js';
import {landmine,cupArm} from './_wC.js';
// pivot in front, the end of the bar between the hands at hip height. mistake: the elbows bend, a small row
const lm=landmine(15.3,15.6,{over:.55,pl:2,pr:1.6}),ca=cupArm(lm,{dd:[.22,-.22],pole:[.3,.1,-1]}),Y0=[0,0];
start({primary:'traps',cam:[21,11,-27],cam2:[-23,10,-25],setup:{cam:[30,8,16]},fault:{red:['elbows','biceps'],cam:[33,8,-6]},rects:lm.rects,update(r,m){
 shr(r,(S,s)=>{if(s>0){let y=8;for(let i=0;i<5;i++)y=drop(S,.27,lm.z(y));y+=1.7*m.bad+.21;lm.aim(V(0,y,lm.z(y)))}const a=ca(S,s);a.pole=V((.3+1.4*m.bad)*s,.1,-1);return a},m,{x:1.75,yaw:12,pitch:7,e:[-6,17],p:[8,6]})}});
