import {start,pose,V,lerp,tower,pulley,link,box,add,steel,dark,out,dhandle,incline,toes,arc,rot} from './_h_pull.js';
const I=incline({a:35,y:6.4,base:[-2.4,5.2]}),Z=13.2,tw=tower({z:Z,h:13,travel:4.4});
add(box(4.6,.7,.5),steel,V(0,1.3,Z-.75));const P=s=>V(1.75*s,1.3,Z-1.4),h=[dhandle(),dhandle()],c=[link(.06,dark),link(.06,dark)];for(const s of [1,-1])pulley(P(s));
const B0=I.T.clone().multiplyScalar(.86).addScaledVector(I.F,-.08).add(V(.5,0,0)).normalize(),A0=V(.03,-1,.1).normalize();
start({primary:'rear_delts',secondary:['back'],cam:[-24,14,-25],cam2:[25,8,-24],setup:{cam:[-33,7,3]},fault:{red:['elbows','biceps']},rects:[...I.rects,[0,Z,5.3,1.2]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:I.H,pitch:I.p-22*q,neck:-6+4*q,head:-4,clav:{e:lerp(0,8,r),p:lerp(8,-8,r)},
  arm:(S,s)=>{const d=arc(A0,B0,r),m=arc(A0,B0,r+.01).sub(arc(A0,B0,r-.01)).normalize();d.x*=s;m.x*=s;return {G:S.clone().addScaledVector(d,5.9-2.1*b),k:m,pole:m.clone().negate().add(V(.4*s+.9*s*b,0,0))}},leg:toes(1.4,-5.2)});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],T=P(s).add(V(0,.35,-.2));c[i].set(h[i].put(o.G,o.k,T.clone().sub(o.G)),T)});tw.set(r)}});
