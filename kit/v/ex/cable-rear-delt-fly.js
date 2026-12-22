import {start,pose,V,D,lerp,rot,tower,pulley,link,box,add,steel,dark,out,dhandle,hipAt,stand,arc,thumbOf} from './_h_pull.js';
const X=9.7,Z=1.9,P=s=>V(s*(X-1.2),1.3,Z);
const tw=[1,-1].map(s=>{const t=tower({x:X*s,z:Z,h:14,w:3.4,travel:4.2});t.rotation.y=-s*Math.PI/2;pulley(P(s),V(0,0,1));add(box(.9,.9,.3),steel,V(s*(X-.8),1.3,Z-.3));return t});
const h=[dhandle(),dhandle()],c=[link(.06,dark),link(.06,dark)],L=5.8;
const A=V(-.3,-.86,.42).normalize(),B=V(.985,-.03,.13).normalize();
start({primary:'rear_delts',secondary:['back'],cam:[-12,13,-34],cam2:[18,27,-26],setup:{cam:[-8,8,36]},fault:{red:['elbows','biceps']},rects:[[X,Z,1.2,4.8],[-X,Z,1.2,4.8]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:hipAt(20-14*q,8-5*q),pitch:34-28*q,neck:-8+6*q,head:-8+6*q,clav:{e:0,p:lerp(9,-12,r)},
  arm:(S,s)=>{const d=arc(A,B,r),m=arc(A,B,r+.01).sub(arc(A,B,r-.01)).normalize();d.x*=s;m.x*=s;const G=S.clone().addScaledVector(d,L);G.z+=s*.32*(1-r)*(1-r);if(b)G.lerp(S.clone().add(V(.9*s,-2.7,.1)),b);return {G,k:thumbOf(d,m.clone().negate(),s),pole:m.clone().add(V(0,-.1,0)).lerp(V(.45*s,.2,-1),b)}},
  leg:stand(1.5)});
 // left hand takes the right pulley and the other way round
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],T=P(-s).add(V(s*.25,.35,0));c[i].set(h[i].put(o.G,o.k,T.clone().sub(o.G)),T);tw[1-i].set(r)})}});
