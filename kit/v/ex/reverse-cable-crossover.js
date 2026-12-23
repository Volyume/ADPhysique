import {start,pose,V,D,lerp,ss,tower,pulley,link,box,add,steel,dark,out,rot} from './_wN.js';
import {dhandle,arc,thumbOf,stand} from './_h_pull.js';
// upright between two low pulleys, hands crossed low in front, swept up and out. mistake: the trunk is thrown back
const X=9.7,Z=4.4,P=s=>V(s*(X-1.2),1.3,Z),tw=[1,-1].map(s=>{const t=tower({x:X*s,z:Z,h:14,w:3.4,travel:4.2});t.rotation.y=-s*Math.PI/2;pulley(P(s),V(0,0,1));add(box(.9,.9,.3),steel,V(s*(X-.8),1.3,Z-.3));return t});
const h=[dhandle(),dhandle()],c=[link(.06,dark),link(.06,dark)],L=5.8,A=V(-.40,-.80,.52).normalize(),B=V(.985,.05,.0).normalize();
start({primary:'rear_delts',secondary:['back'],cam:[-13,10,-35],cam2:[-14,7,35],setup:{cam:[12,7,36]},fault:{red:['lower_back'],cam:[-23,9,-30]},rects:[[X,Z,1.2,4.8],[-X,Z,1.2,4.8]],update(r,m){const b=m.bad*ss(0,.6,r),q=1-m.set;
 pose({pelvis:V(0,8.5,.45*b),pitch:lerp(6,2,r)-20*b+3*q,spine:14*q-13*b,neck:6*q+9*b,clav:{e:lerp(-1,2,r),p:lerp(12,-13,r)},leg:stand(1.55),
  arm:(S,s)=>{const d=arc(A,B,r),n=arc(A,B,r+.01).sub(arc(A,B,r-.01)).normalize();d.x*=s;n.x*=s;const G=S.clone().addScaledVector(d,L);G.z+=s*.36*(1-r)*(1-r);return {G,k:thumbOf(d,n.clone().negate(),s),pole:n.clone().negate().add(V(0,-.25,0)).multiplyScalar(-1).add(V(0,-.2,-.6*r)).lerp(V(0,-1,-.5),.25)}}});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],T=P(-s).add(V(s*.25,.35,0));c[i].set(h[i].put(o.G,o.k,T.clone().sub(o.G)),T);tw[1-i].set(r)})}});
