import {start,walk,clasp,t2r,r2t,ss,lerp,clamp,V,X,rot,D,add,box,rod,link,steel,dark,chrome,plate,vinyl,THREE,scene,shade,tk,out,rod as rd} from './_wE.js';
// filmed alongside: the lifter stays in the picture and the track with its lines passes underneath
const W=1.5,DX=1.5,N=4,dt=.545,t0=.1,GAP=1.5,X0=-10.6,X1=4.6;
const lane=new THREE.Mesh(new THREE.PlaneGeometry(X1-X0,6.4),new THREE.MeshStandardMaterial({color:'#4a473f',roughness:.95}));lane.rotation.x=-Math.PI/2;lane.position.set((X0+X1)/2,.005,0);lane.receiveShadow=true;scene.add(lane);
const lm=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.95}),lines=Array.from({length:Math.ceil((X1-X0)/GAP)+1},()=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(1,6.4),lm);o.rotation.x=-Math.PI/2;o.position.y=.009;o.receiveShadow=true;scene.add(o);return o});
const sled=new THREE.Group();scene.add(sled);sled.position.x=-7.8;for(const s of [1,-1]){add(box(4.6,.32,.5),steel,V(0,.2,1.35*s),sled);rod(V(2.2,.25,1.35*s),V(2.75,.75,1.35*s),.17,steel,sled)}rod(V(2.7,.72,-1.35),V(2.7,.72,1.35),.13,steel,sled);add(box(2.6,.25,3.0),steel,V(-.3,.45,0),sled);rod(V(-.3,.4,0),V(-.3,3.0,0),.17,chrome,sled);
for(let i=0;i<4;i++){for(const [r,h,m] of [[1.75,.36,plate],[1.5,.41,dark],[.6,.42,plate]])add(new THREE.CylinderGeometry(r,r,h,56),m,V(-.3,.80+i*.42,0),sled)}
const belt=new THREE.Mesh(new THREE.CylinderGeometry(1,1.03,.62,56,1,true),vinyl());belt.material=belt.material.clone();belt.material.side=THREE.DoubleSide;belt.castShadow=true;scene.add(belt);const st=[link(.07,dark),link(.07,dark)],ring=add(new THREE.TorusGeometry(.17,.045,12,28),chrome);
shade([[-7.8,0,4.6,3.2]]);
const S=[];{let t=t0,x=0;for(let i=0;i<N;i++){x+=DX;S.push([t,t+dt*.86,'L',x+W,0]);t+=dt;S.push([t,t+dt*.86,'R',x-W,0]);t+=dt}}
const T1=t0+2*N*dt,run=t=>{const a=.5,u=clamp(t-t0,0,T1-t0),L=T1-t0,v=1/(L-a);return N*DX*v*(u<a?u*u/(2*a):u>L-a?L-a-(L-u)**2/(2*a):u-a/2)};
start({primary:'adductors',secondary:['glutes','quads'],follow:0,phase:t2r,samples:[-.75,-.5,-.25,0,.25,.5,.75],cam:[13,7,33],cam2:[-12,8,-32],setup:{cam:[13,7,33]},fault:{red:['lower_back'],cam:[17,8,-29],phase:u=>[t2r(Math.min(4.7,u*4.7)),ss(.05,.2,u)*(1-ss(.52,.64,u)),1]},update(r,m){const t=r===0?0:r2t(r),b=m.bad,x=r===0?0:run(t);
 const {H}=walk(t,{f0:{L:[W,0],R:[-W,0]},steps:S,ox:x,m,arm:clasp,sh:24,th:46,p:22,out_:.35,tall:b,lift:.4});
 const p=lerp(22,2,Math.max(b,ss(0,1,1-m.set)));H.x+=0;const c=H.clone().add(tk(1.15,-.06,p));belt.position.copy(c);belt.quaternion.copy(rot(X,p));belt.scale.set(1.76,1,1.40);
 const h=c.clone().add(V(-1.94,0,0));ring.position.copy(h);[1,-1].forEach((s,i)=>st[i].set(h,V(sled.position.x+2.7,.74,.9*s)));
 const o=((x%GAP)+GAP)%GAP;lines.forEach((l,i)=>{const a=X0+i*GAP-o,p0=Math.max(X0,a),p1=Math.min(X1,a+.16);l.visible=p1-p0>.01;l.scale.x=Math.max(.01,p1-p0);l.position.x=(p0+p1)/2})}});
