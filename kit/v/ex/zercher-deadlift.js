import {start,pose,V,D,lerp,ss,keys,rot,Y,barbell,bx,dark,out,DIM,THREE} from './_wK.js';
import {midFault} from './_c_squat_hinge.js';
// bar on low blocks, held in the bend of the elbows
const Y0=5.1,bar=barbell({plates:[[2.0,.42],[2.0,.42]],half:9.8,grip:6.2}),mt=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9}),BH=Y0-2.0,rects=[];
for(const s of [1,-1]){bx(2.4,BH-.2,4.4,mt,7.1*s,(BH-.2)/2,1.25);bx(2.5,.2,4.5,dark,7.1*s,BH-.1,1.25);rects.push([7.1*s,1.25,2.4,4.4])}
const HY=[[0,4.9],[.5,7.35],[1,8.5]],HZ=[[0,-2.75],[.5,-1.75],[1,-.1]],PT=[[0,57],[.5,33],[1,-1]],BZ=[[0,1.3],[.5,1.5],[1,1.75]];let dy=0;
function body(r0,m,lift=0){const st=m.set<1,r=st?1-ss(.05,.95,m.set):r0,w=m.bad,h=st?ss(.55,.98,m.set):1,p=keys(r,PT)+10*w*(1-r);
 // upper arm forward by ua, forearm bent up to fa (deg from straight down)
 const H=V(0,keys(r,HY)+dy*(1-Math.min(1,r/.6))+lift+.35*w,keys(r,HZ)-.1*w);if(w)H.y=Math.min(H.y,.71+Math.sqrt(7.84**2-H.z*H.z-.13));
 pose({pelvis:H,pitch:p,spine:4*(1-r)+34*w,neck:-p*.22+6*w,head:-p*.14,clav:{e:-1,p:5+7*w},arm:(S,s)=>{const ua=lerp(lerp(2,-6,h),lerp(-2,33,r),h),fa=lerp(6,lerp(112,168,r),h),c=Math.cos,n=Math.sin,u=V(.04*s,-c(ua*D),n(ua*D)).normalize(),f=V(-.34*s*h,-c(fa*D),n(fa*D)).normalize(),E=S.clone().addScaledVector(u,DIM.LUP),k=V(-.2*s,n(fa*D),c(fa*D));k.addScaledVector(f,-k.dot(f)).normalize();const pm=f.clone().cross(k).multiplyScalar(s);
   return {G:E.addScaledVector(f,DIM.LF+DIM.GR-.02).addScaledVector(pm,DIM.GP),f,k,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(f,-DIM.LF),curl:lerp(.3,1,h)}},
  leg:(h_,s)=>({A:V(1.35*s,.71,0),pole:V(lerp(.42,.14,r)*s,.05,1),foot:rot(Y,14*s)})});
 const {S,E,W}=out.L,a=S.clone().sub(E).normalize().add(W.clone().sub(E).normalize()).normalize();return V(0,E.y+a.y*.52,E.z+a.z*.52)}
const N={set:1,bad:0,f:0};let z0=0;for(let i=0;i<8;i++){const c=body(0,N);dy+=Y0-c.y;z0=c.z}
start({primary:'hamstrings',secondary:['glutes','back'],cam:[27,8,-23],cam2:[-29,8,18],setup:{cam:[28,8,20]},fault:{red:['lower_back','upper_back'],cam:[34,6,-3],phase:midFault(.3)},rects,update(r,m){let c=body(r,m);if(m.set<1){bar.position.set(0,Y0,z0);return}
 if(m.bad>0){const t=Math.max(Y0+.15,body(r,N).y-.7*m.bad);let l=0;for(let i=0;i<6;i++){c=body(r,m,l);l+=t-c.y}}bar.position.copy(c)}});
