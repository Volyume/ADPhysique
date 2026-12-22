import {slouch,start,pose,V,lerp,rot,out,side,link,rod,dark,steel,THREE} from './_c_squat_hinge.js';
const m=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.8,metalness:0}),h=[1,-1].map(()=>({g:link(.17,dark),a:link(.06,m),b:link(.06,m),c:link(.1,m)})),FX=1.35,BX=FX+.68,BZ=.75;
rod(V(-BX,.06,BZ),V(BX,.06,BZ),.075,m);
start({primary:'side_delts',secondary:[],cam:[14,4,37],cam2:[-20,4,34],setup:{cam:[-16,4,35]},fault:{red:['shoulders','traps']},update(r,m){const b=m.bad,q=1-m.set,sl=slouch(q);
 pose({pelvis:V(0,8.55,0),pitch:sl.pitch-3*b,spine:sl.spine,neck:sl.neck,head:sl.head+5*b,clav:{e:lerp(-2,3,r)+17*b*r,p:sl.p},arm:(S,s)=>side(S,s,lerp(11,87,r)-6*b*r),leg:(H,s)=>({A:V(FX*s,.71,0),pole:V(.1*s,0,1)})});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],F=V(BX*s,.06,BZ),d=F.clone().sub(o.G).normalize(),k=o.k,e=h[i],p=o.G.clone().addScaledVector(k,.62),q=o.G.clone().addScaledVector(k,-.62),c=o.G.clone().addScaledVector(d,1.15);
  e.g.set(q,p);e.a.set(p,c);e.b.set(q,c);e.c.set(c,F)})}});
