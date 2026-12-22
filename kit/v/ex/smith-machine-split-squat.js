import {redSide,start,pose,V,D,lerp,ss,rot,smith,rackArm,barOnBack,backBar,toe,keys,liveFeet,startFault,stepK} from './_wC.js';
const {bar,rects}=smith(0,-1,{plates:[[2.25,.42]]}),hz=p=>-(backBar.y-.46)*Math.sin(p*D)-(backBar.z-.26)*Math.cos(p*D);
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,5,17],cam2:[-22,5,28],setup:{cam:[32,5,15]},fault:{red:['knees'],cam:[33,5,9],phase:startFault},rects,update(r,m){const b=m.bad,u=m.set,p=lerp(4,7,r),sf=Math.sin(Math.PI*b),k1=ss(.05,.5,u),k2=ss(.48,.95,u),z0=.75;
 const y=lerp(7.42,4.4,r)+.1*b*(1-r)+.15*b*r+.95*(1-ss(.05,.95,u));
 pose({pelvis:V(0,y,hz(p)),pitch:p,neck:-4,head:-1,clav:{e:4,p:-10},arm:rackArm(3.8),leg:(h,s)=>{if(s>0){const o=toe(V(1.1,.71,lerp(lerp(z0,3.35,k1),1.15,b)),1,26*b*ss(.4,1,r),4);o.A.y+=.55*Math.sin(Math.PI*k1)+.45*sf;return {...o,pole:V(.06,.15,1)}}
  const o=toe(V(-1.1,.71,lerp(z0,-5.3,k2)),-1,u<1?keys(k2,[[0,0],[.25,30],[1,44]]):lerp(44,70,r),-2);o.A.y+=.7*Math.sin(Math.PI*k2);return {...o,pole:V(-.03,-.5,1)}}});barOnBack(bar);liveFeet(rects)}});
