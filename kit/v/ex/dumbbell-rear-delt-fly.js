import {start,pose,V,D,lerp,rot,dumbbell,along,out,DIM,incline,toes} from './_b_pull.js';
const I=incline({a:32,y:6.4}),db=[dumbbell({r:.5,w:.6}),dumbbell({r:.5,w:.6})];
start({primary:'rear_delts',secondary:['back'],cam:[-20,17,-26],cam2:[24,9,-24],setup:{cam:[-33,7,4]},fault:{red:['elbows','biceps']},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;
 const th=(lerp(4,84,r)-12*b)*D;
 pose({pelvis:I.H,pitch:I.p-22*q,neck:-6+4*q,head:-4,clav:{e:0,p:lerp(8,-13,r)},
  arm:(S,s)=>{const u=V(s*Math.sin(th),-Math.cos(th),lerp(0,.08,r)).normalize(),n=V(s*Math.cos(th),Math.sin(th),0),f=u.clone().addScaledVector(n,-.22).normalize().lerp(V(-.18*s,-1,.25),b).normalize(),E=S.clone().addScaledVector(u,DIM.LUP),W=E.clone().addScaledVector(f,DIM.LF),k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k).multiplyScalar(s);
   return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:n}},
  leg:toes(1.4,-5.2)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
