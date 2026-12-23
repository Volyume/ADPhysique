import {start,pose,V,lerp,rod,add,box,steel,chrome,dark,BM,out,hold0,THREE,link,rot} from './_wG.js';
// one long band looped round a post at chest height, an end in each fist
const Y=12.0,Z=10.6,P=s=>V(.36*s,Y,Z-.2);add(box(.75,17,.75),steel,V(0,8.7,Z));add(box(5,.5,.9),steel,V(0,.26,Z));add(box(.8,.5,4.4),steel,V(0,.26,Z));add(box(.95,.5,.95),dark,V(0,Y-.55,Z));
const lp=[link(.13,BM),link(.13,BM),link(.13,BM)];lp[0].set(P(1),V(.5,Y,Z+.5));lp[1].set(V(.5,Y,Z+.5),V(-.5,Y,Z+.5));lp[2].set(V(-.5,Y,Z+.5),P(-1));for(const s of [1,-1]){add(new THREE.SphereGeometry(.13,14,10),BM,P(s));add(new THREE.SphereGeometry(.13,14,10),BM,V(.5*s,Y,Z+.5))}
const st=[1,-1].map(()=>link(.12,BM)),hd=[1,-1].map(()=>link(.15,BM));
start({primary:'back',secondary:['biceps'],cam:[-27,10,-22],cam2:[31,8,-15],setup:{cam:[33,7,4]},fault:{red:['shoulders','upper_back'],cam:[34,8,-7],phase:hold0},rects:[[0,Z,5,.9],[0,Z,.8,4.4]],update(r,m){const b=m.bad,q=1-m.set,H=V(0,8.3+.12*q,-.45+.55*q),p=lerp(8,3,r)-3*q-3*b;
 pose({pelvis:H,pitch:p,spine:32*b+12*q,neck:-4+6*b+4*q,head:-3+4*b,clav:{e:lerp(1,-3,r)+7*b,p:lerp(9,-14,r)+13*b},
  arm:(S,s)=>{const w=s;let G=V(lerp(1.35,2.45,r)*w,lerp(12.0,11.0,r)-.35*b-1.4*q,lerp(S.z+5.55,.75,r)-.4*b-1.6*q);return {G,k:V(-.1*s,1,lerp(.05,.2,r)),pole:V(lerp(.45,.3,r)*s,-1,lerp(-.3,-1,r))}},
  leg:(h,s)=>({A:V(1.35*s,.71,s>0?1.0:-.9),pole:V(.12*s,0,1),foot:rot(V(0,1,0),6*s)})});
 [1,-1].forEach((s,i)=>{const o=out[i?'R':'L'],e=o.G.clone().addScaledVector(o.k,.58),d=o.G.clone().addScaledVector(o.k,-.58);hd[i].set(d,e);st[i].set(e,P(s))})}});
