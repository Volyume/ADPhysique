import {start,pose,V,lerp,rot,smith,rackArm,barOnBack,at,backBar,D,Y,ss,toe,stepK,startFault,liveFeet} from './_i_legs.js';
const {bar,rects}=smith(0,-1,{plates:[[2.25,.42],[2.25,.42]]}),AZ=2.0;
// hip z that keeps a bar on the upper back on the rails at z 0
const hz=p=>-(backBar.y-.46)*Math.sin(p*D)-(backBar.z-.26)*Math.cos(p*D);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,5,25],cam2:[-27,5,25],setup:{cam:[33,5,14]},fault:{red:['lower_back','knees'],cam:[32,5,14],phase:startFault},rects,update(r,m){const b=m.bad,u=m.set,p=lerp(5,15,r)+19*b*r,un=1-ss(.72,1,u),fz=s=>{const a=stepK(u,s,[[.05,.36],[.36,.68]]),c=stepK(b,s,[[0,.5],[.5,1]]);return {z:AZ*Math.min(a.k,1-c.k),y:a.y+c.y}};
 pose({pelvis:V(0,lerp(8.42,4.6,r)-.45*un-.12*b*(1-r)+.2*b*r,hz(p)),pitch:p,neck:-p*.5,head:-p*.2,clav:{e:4,p:-10},arm:rackArm(3.8),leg:(h,s)=>{const f=fz(s),o=toe(V(1.7*s,.71+f.y,f.z),s,24*b*ss(.45,1,r),14*s);return {...o,pole:V(.3*s,.1,1)}}});barOnBack(bar);liveFeet(rects)}});
