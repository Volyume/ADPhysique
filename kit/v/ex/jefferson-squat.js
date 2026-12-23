import {start,pose,V,D,lerp,ss,rot,barbell,toe,keys,LEN,liveFeet,slouch,upFault,redSide} from './_wI.js';
// bar runs diagonally between the feet: right hand holds it in front, left hand behind. n = across the bar (towards the front foot)
const AL=21*D,AF=33*D,d=V(-Math.sin(AL),0,Math.cos(AL)),n=V(Math.cos(AL),0,Math.sin(AL)),PSI=20,HT=2.0,nf=V(Math.cos(AF),0,Math.sin(AF)),bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});bar.quaternion.setFromUnitVectors(V(1,0,0),d.clone().negate());
const F={1:nf.clone().multiplyScalar(2.55),'-1':nf.clone().multiplyScalar(-2.55)},YW={1:38,'-1':-62};
redSide(1);start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[9,7,34],cam2:[33,7,12],setup:{cam:[9,7,34]},fault:{red:['knees'],cam:[32,6,13],phase:upFault(.8)},update(r0,m){const b=m.bad,q=1-m.set,e=q>0?1.34*ss(0,1,q):r0,k=(...a)=>keys(e,a);let gy=0;
 const H=V(0,k([0,8.22],[.5,6.75],[1,4.85],[1.34,3.55]),k([0,-.05],[.5,-.35],[1,-.5],[1.34,-.65])).applyQuaternion(rot(V(0,1,0),PSI));H.addScaledVector(n,1.7*b);
 pose({pelvis:H,yaw:PSI,pitch:k([0,17],[.5,18],[1,18],[1.34,25])+8*b,roll:-6*b,side:3*b,neck:-7,head:-4,clav:{e:lerp(-13,-6,ss(0,.6,e)),p:3},
  arm:(S,s)=>{const G=d.clone().multiplyScalar(-s*HT).addScaledVector(n,1.35*b);if(s>0||!gy)gy=S.y-Math.sqrt(LEN*LEN-(G.x-S.x)**2-(G.z-S.z)**2)+(b>0?0:0);G.y=gy;return {G,k:d.clone(),pole:V(.3*s,0,-1).applyQuaternion(rot(V(0,1,0),PSI+(s>0?25:-10)))}},
  leg:(h,s)=>{const y=YW[s]*D;return {...toe(V(F[s].x,.71,F[s].z),s,s<0?26*b:0,YW[s]),pole:V(Math.sin(y),.1,Math.cos(y))}}});bar.position.set(n.x*1.35*b,gy,n.z*1.35*b);liveFeet()}});
