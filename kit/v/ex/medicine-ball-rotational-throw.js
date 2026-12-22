import {start,pose,V,D,X,Y,lerp,ss,clamp,rot,medBall,keys,toe,thumb,DIM,add,box,THREE,liveFeet} from './_wJ.js';
import {t2r,r2t,twice} from './_wE.js';
// thrown flat into a wall on the lifter's left from the right hip, comes back and is caught. mistake: hips and feet stay still, only the shoulders turn
const K=1.27,WX=10.6,wall=add(box(.5,18,9,.06),new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.95}),V(WX+.25,9,3.0));wall.castShadow=false;
const ball=medBall(1.1),R=ball.R,TT=[0,.45,.70,.92,1.15,1.45,1.69,2.05,2.9,3.71],P=b=>t=>keys(t/K,TT.map((x,i)=>[x,b[i]]));
const cx=P([-2.7,-3.4,.2,3.6,4.2,3.4,2.6,.9,-2.7,-2.7]),cy=P([9.2,9.0,10.2,12.1,12.2,11.9,11.6,10.8,9.2,9.2]),cz=P([2.3,1.4,5.2,3.7,3.2,3.5,3.9,4.5,2.3,2.3]);
const yw=P([-30,-40,2,42,46,34,24,0,-30,-30]),tw=P([-22,-30,-8,26,30,22,16,0,-22,-22]),sh=P([9,13,8,3,2,5,7,8,9,9]),th=P([20,28,17,6,4,10,14,17,20,20]),pt=P([8,11,8,3,2,4,6,7,8,8]),hl=P([4,0,22,44,46,32,18,8,4,4]),hx=P([-.55,-.75,.1,.85,.9,.6,.4,0,-.55,-.55]);
const T0=.92*K,T1=1.12*K,T2=1.69*K,g=60,Cw=V(WX-R,12.6,3.4),fly=(a,b,d,u)=>{const v=(b.y-a.y+g/2*d*d)/d;return V(lerp(a.x,b.x,u/d),a.y+v*u-g/2*u*u,lerp(a.z,b.z,u/d))},RC=[[WX+.25,3.0,.5,9]];
start({primary:'abs',secondary:['glutes','chest'],follow:0,phase:twice(t2r),samples:[0,.2,.4,.6,.8,1,-.8,-.5],views:[0,.28,.5],cam:[-17,7,31],cam2:[-26,9,-22],setup:{cam:[-17,7,31]},fault:{red:['lower_back'],cam:[-19,9,-28],phase:u=>u<.5?[t2r(u/.5*4.7),ss(0,.05,u)*(1-ss(.40,.49,u)),1]:[t2r((u-.5)/.5*4.7),0,0]},rects:RC,update(r,m){const t=r===0?0:r2t(r),b=m.bad,q=1-m.set,w=ss(0,1,q);
 const hc=t=>V(cx(t)*(1-.16*b),cy(t),cz(t)+.35*b),C=hc(t);if(q)C.lerp(V(0,10.6,2.8),w).add(V(0,0,.8*Math.sin(Math.PI*w)));
 const a=lerp(lerp(sh(t),4,b),2,w),e=lerp(lerp(th(t),8,b),5,w),p=lerp(pt(t),2,w),y=lerp(yw(t)*(1-.96*b),0,w),tu=lerp(tw(t)+yw(t)*.42*b,0,w),h=hl(t)*(1-b)*(1-w),W=1.95,c=.985;
 const H=V(lerp(hx(t)*(1-.9*b),0,w),.71+(DIM.LS*Math.cos(a*D)+DIM.LT*Math.cos(e*D))*c-.02,DIM.LS*Math.sin(a*D)-DIM.LT*Math.sin(e*D)),R0=rot(Y,y+tu),ex=V(1,0,0).applyQuaternion(R0);
 pose({pelvis:H,yaw:y,pitch:p,twist:tu,neck:-p*.3,head:-p*.2,clav:{p:9},arm:(S,s)=>{const f=C.clone().sub(S).normalize(),n=ex.clone().multiplyScalar(s*.9).addScaledVector(f,-.35).normalize();f.addScaledVector(n,-f.dot(n)).normalize();const pm=n.clone().negate();return {G:C.clone().addScaledVector(n,R-.26).addScaledVector(f,.1),f,k:thumb(f,pm,s),pole:V(.7*s,-1,-.4).applyQuaternion(R0),curl:.28}},
  leg:(h_,s)=>{const yy=s>0?12+Math.max(0,.55*y):-12+1.35*Math.max(0,y);return {...toe(V(W*s,.71,s>0?.25:-.25),s,s<0?h:0,yy),pole:V(Math.sin((yy+4*s)*D),.05,Math.cos(yy*D))}}});
 let B=C;if(!q&&t>T0&&t<T2)B=t<T1?fly(hc(T0),Cw,(T1-T0)/K,(t-T0)/K):fly(Cw,hc(T2),(T2-T1)/K,(t-T1)/K);
 ball.position.copy(B);ball.quaternion.copy(rot(V(.3,1,.2),(t>T0&&t<T2?(t-T0)*240:t>=T2?(T2-T0)*240:0)));ball.shade();liveFeet(RC)}});
