import {start,pose,V,rot,X,Y,lerp,ss,slouch,add,THREE,scene,bench,DIM,plate,dark,vinyl,out,toe,crossed} from './_wE.js';
const TP=4.35,bn=bench({y:TP,z0:2.3,z1:-3.0,w:3.4}),R=1.25,ball=add(new THREE.SphereGeometry(R,56,40),new THREE.MeshStandardMaterial({color:'#57534b',roughness:.75}));
start({primary:'adductors',secondary:[],cam:[22,18,20],cam2:[-24,16,19],setup:{cam:[22,18,20]},fault:{red:['quads','calves'],cam:[27,11,19]},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set,sl=slouch(q),g=r*(1-b);
 const kx=lerp(1.86,1.52,g)+.02*b,H=V(0,TP+.85+.75*b,.05+.55*b),A=s=>V(1.75*s,.71,3.75);
 pose({pelvis:H,pitch:-1+20*b-7*q,spine:sl.spine,neck:sl.neck-6*b,head:sl.head-6*b,clav:{p:12},arm:crossed,
  leg:(h,s)=>{const c=V(kx*s,5.17,3.55),mid=h.clone().lerp(A(s),.5);return {...toe(A(s),s,26*b,4*s),pole:c.sub(mid)}}});
 const L=out.legL,p=L.H.clone().lerp(L.K,.86),w=Math.max(.5,p.x-.62);ball.position.set(0,p.y+.05,p.z);ball.scale.set(w/R,1+.45*(1-w/R),1+.45*(1-w/R))}});
