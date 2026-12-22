import {start,pose,V,D,X,Y,rot,lerp,ss,clamp,keys,toe,t2r,r2t,twice,add,box,THREE,DIM,thumb,out,shade,footShadows,liveFeet,dark} from './_wE.js';
// thrown against a wall on the lifter's left, comes back off it and is caught
const K=1.27,R=1.08,WX=10.4,mat=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.95}),wall=add(box(.5,19,9,.06),mat,V(WX+.25,9.5,3.2));wall.castShadow=false;
const ball=add(new THREE.SphereGeometry(R,56,40),new THREE.MeshStandardMaterial({color:'#4a463f',roughness:.8}));for(const a of [0,1]){const s=new THREE.Mesh(new THREE.TorusGeometry(R*.995,.035,10,72),dark);if(a)s.rotation.y=Math.PI/2;ball.add(s)}
const P=(a,b)=>t=>keys(t/K,a.map((x,i)=>[x,b[i]])),TT=[0,.45,.72,.95,1.18,1.45,1.69,2.05,2.9,3.71];
const cx=P(TT,[-1.9,-2.3,.1,2.6,3.0,1.9,1.4,.4,-1.9,-1.9]),cy=P(TT,[7.7,7.0,9.8,14.0,14.9,12.2,11.6,9.9,7.7,7.7]),cz=P(TT,[2.7,2.3,4.9,4.1,3.5,3.8,3.9,3.7,2.7,2.7]);
const yw=P(TT,[-26,-34,-4,26,30,20,14,-4,-26,-26]),sh=P(TT,[16,22,12,1,0,4,7,13,16,16]),th=P(TT,[44,58,26,2,1,10,17,36,44,44]),pt=P(TT,[24,33,18,1,-1,5,8,18,24,24]),hl=P(TT,[0,0,10,30,32,18,6,0,0,0]),hx=P(TT,[-.45,-.6,.1,.75,.8,.5,.35,.0,-.45,-.45]);
const T0=.95*K,T1=1.27*K,T2=1.69*K,g=98,Cw=V(WX-R,17.0,5.0),fly=(a,b,d,u)=>{const v=(b.y-a.y+g/2*d*d)/d;return V(lerp(a.x,b.x,u/d),a.y+v*u-g/2*u*u,lerp(a.z,b.z,u/d))};
const sd=shade([[0,0,1.7,1.7]]),RC=[[WX+.25,3.2,.5,9]];
start({primary:'glutes',secondary:['abs','quads'],follow:0,phase:twice(t2r),samples:[0,.2,.4,.6,.8,1,-.8,-.5],views:[0,.28,.5],cam:[-20,6,30],cam2:[-25,8,-23],setup:{cam:[-20,6,30]},fault:{red:['shoulders','lower_back'],phase:u=>u<.5?[t2r(u/.5*4.7),ss(0,.05,u)*(1-ss(.40,.49,u)),1]:[t2r((u-.5)/.5*4.7),0,0]},rects:RC,update(r,m){const t=r===0?0:r2t(r),b=m.bad,q=1-m.set,w=ss(0,1,q);
 const hc=t=>V(cx(t),cy(t)+.85*b*(1-ss(.6*K,.9*K,t)+ss(2.0*K,2.9*K,t)),cz(t));let C=hc(t);if(q)C.lerp(V(0,10.7,2.75),w);
 const a=lerp(lerp(sh(t),3,b),2,w),e=lerp(lerp(th(t),6,b),5,w),p=lerp(lerp(pt(t),pt(t)*.75+3,b),2,w),y=lerp(yw(t)*(1-.35*b),0,w),h=hl(t)*(1-b),W=1.95,c=.985;
 const H=V(lerp(hx(t)*(1-.6*b),0,w),.71+(DIM.LS*Math.cos(a*D)+DIM.LT*Math.cos(e*D))*c-.02,DIM.LS*Math.sin(a*D)-DIM.LT*Math.sin(e*D)),ey=(y*1.65)*D,ex=V(Math.cos(ey),0,-Math.sin(ey));
 pose({pelvis:H,yaw:y,pitch:p,twist:y*.65,neck:-p*.3,head:-p*.2,clav:{p:9},arm:(S,s)=>{const f=C.clone().sub(S).normalize(),pm=ex.clone().multiplyScalar(-s).add(V(0,.35,0));pm.addScaledVector(f,-pm.dot(f)).normalize();const n=pm.clone().negate();return {G:C.clone().addScaledVector(n,R-.28).addScaledVector(f,.12),f,k:thumb(f,pm,s),pole:V(.5*s,-1,-.35).applyQuaternion(rot(Y,y*1.4)),curl:.28}},
  leg:(h_,s)=>({...toe(V(W*s,.71,s>0?.25:-.25),s,s<0?h:0,(s>0?14:-14)+(s<0?1.0*h:0)),pole:V((.24+(s<0?-.006*h:0))*s+.25*Math.sin(y*D),.05,1)})});
 let B=C;if(!q){const A=hc(T0),E=hc(T2);if(t>T0&&t<T1)B=fly(A,Cw,(T1-T0)/K,(t-T0)/K);else if(t>=T1&&t<T2)B=fly(Cw,E,(T2-T1)/K,(t-T1)/K)}
 ball.position.copy(B);ball.quaternion.copy(rot(V(.3,.2,1),-(t>T0&&t<T2?(t-T0)*260:t>=T2?(T2-T0)*260:0)));sd.position.x=B.x;sd.position.z=B.z;sd.k=clamp(1-(B.y-R)/9)*.5;liveFeet(RC)}});
