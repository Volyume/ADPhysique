// group wD: hanging raises, incline board, stability ball, torso machine, sandbag carries
import {start,V,Q,D,lerp,ss,clamp,rot,rod,add,box,link,steel,dark,chrome,plate,vinyl,out,DIM,THREE,scene} from '../kit.js';
import {pose,fk as armFK,dir} from './_e_arms.js';
import {chain,legFK,win,swingP,cyl,tk} from './_wD2.js';
export * from './_wD2.js';
const X=V(1,0,0),Y=V(0,1,0);
// hanging from a fixed bar. a(r,m) -> {th,kn,pf,t (pelvis curl), yaw, tw, back (shoulders behind the bar), sw (body swing), ab}
export const GY=21.6;
export function hang(a,{cam=[25,3,28],...e}={}){const GX=2.35;rod(V(-5.2,GY,0),V(5.2,GY,0),.16,chrome);
 for(const s of [1,-1]){add(box(.6,GY+.5,.6),steel,V(5.4*s,(GY+.5)/2,0));add(box(.8,.45,7),steel,V(5.4*s,.24,0));for(const z of [1,-1])rod(V(5.4*s,.4,2.9*z),V(5.4*s,4.6,.1*z),.2,steel)}
 add(box(11.4,.5,.5),steel,V(0,.27,-3.2));
 start({follow:0,primary:'abs',secondary:[],cam,cam2:[-31,3,16],setup:{cam},...e,fault:{red:['hips','lower_back'],phase:swingP(),cam:[33,3,12],...e.fault},rects:[[5.4,0,.8,7],[-5.4,0,.8,7],[0,-3.2,11,.5]],update(r,m){
  const q=1-m.set,u=1-win(q,.05,.95),o=a(r,m),ph=o.sw||0,L=5.95-1.15*u,bk=o.back||0,p=3-o.t-ph,sp=o.t*.9+(o.sp||0),S=V(0,(o.up||0)+GY-Math.sqrt(Math.max(1,(L*Math.cos(ph*D))**2-bk*bk)),-.12-bk+L*Math.sin(ph*D)-.2*u),c=chain(p,sp)(6.35,.21),H=V(0,S.y-c.y,S.z-c.z);
  const P={pelvis:H,pitch:p,yaw:o.yaw||0,twist:o.tw||0,side:o.side||0,spine:sp,neck:(o.nk??-2)-10*u,head:2-6*u,clav:{e:17},arm:(S0,s)=>({G:V(GX*s,GY,0),k:V(-s,0,0),pole:V(s,0,-.35)}),leg:(h,s)=>legFK(h,s,o.th+34*u,o.kn+72*u,-4,o.pf)};
  if(o.yaw||o.side){const R=rot(Y,o.yaw||0);P.leg=(h,s)=>{const g=legFK(V(0,0,0),s,o.th,o.kn,-4,o.pf);return {A:g.A.applyQuaternion(R).add(h),pole:g.pole.applyQuaternion(R),foot:R.clone().multiply(g.foot)}};for(let i=0;i<4;i++){pose(P);const M=out.L.S.clone().add(out.R.S).multiplyScalar(.5);P.pelvis=P.pelvis.clone().add(V(-M.x,S.y-M.y,S.z-M.z))}}
  pose(P)}})}
// decline / incline board with ankle rollers. returns the board frame
export function board(DEC=22){const O=V(0,3.1+(DEC-16)*.06,0),w=(y,z)=>tk(y,z,-DEC).add(O),q=rot(X,-DEC),pad=add(box(2.8,.55,10.2,.24),vinyl(),w(-.275,-3.5));pad.quaternion.copy(q);const bm=add(box(.7,.5,10.6),steel,w(-.8,-2.9));bm.quaternion.copy(q);
 const K=w(1.95,3.38),A=K.clone().add(V(0,-4.3,.75)),r1=K.clone().add(V(0,-1.0,-.28)),r2=A.clone().add(V(0,.6,.85)),roll=(c,l)=>{cyl(.42,l,vinyl(),scene,c.clone());cyl(.13,l+.5,steel,scene,c.clone())};roll(r1,4.6);roll(r2,4.6);
 rod(w(-.8,2.2),V(0,r1.y-.05,r1.z),.24,steel);rod(V(0,.3,r2.z+.5),V(0,r1.y,r1.z),.28,steel);rod(V(0,r2.y,r2.z),V(0,r2.y,r2.z+.1),.2,steel);const f=V(0,.24,r2.z+.45);add(box(4.4,.45,.8),steel,f);const b=w(-.9,-6.2);add(box(4.0,.45,.8),steel,V(0,.24,b.z));if(b.y>.5)add(box(.6,b.y,.6),steel,V(0,b.y/2+.1,b.z));add(box(.6,.4,f.z-b.z),steel,V(0,.22,(f.z+b.z)/2));
 return {w,K,A,DEC,rects:[[0,f.z,4.4,.8],[0,b.z,4,.8],[0,-1,.8,9]]}}
// walking on the spot with a load held in front. arm(S,s,c,m) gets the chest frame; place(c,m) puts the bag
export function walk({arm,place,bad=()=>({}),cam=[21,5,31],cam2=[-28,6,20],n=6,...e}){const t0=.1,t1=4.55,d=(t1-t0)/n,x=1.05,phase=t=>t<=t0||t>=t1?0:(t-t0)/(t1-t0);
 start({primary:'abs',secondary:[],follow:0,cam,cam2,setup:{cam},samples:[0,.083,.25,.4],views:[0,.083,.25],phase,...e,fault:{red:['upper_back','shoulders'],cam:[34,5,8],phase:u=>u>=.99?[0,0,0]:[u,ss(.06,.28,u)*(1-ss(.52,.70,u)),1],...e.fault},update(r,m){const b=m.bad,q=1-m.set,u=r*n,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=u>0&&u<n?Math.sin(Math.PI*ss(0,1,k)):0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u)),f=bad(b),h=1-win(q,.05,.9);
  const P={pelvis:V(-.16*Math.sin(Math.PI*clamp(u,0,n))*env,8.52-.05*l-(2.0*h),-(1.7*h)+(f.z||0)),pitch:-3+30*h+(f.p||0),spine:2+14*h+(f.sp||0),neck:2-6*h+(f.nk||0),head:0+(f.hd||0),clav:{e:lerp(-3,2,b),p:lerp(6,18,b)},
   leg:(H,s)=>{const a=s===sw?l:0,g=a*(1-k*.75);return {A:V(x*s,.71+1.15*a,.85*a),foot:rot(Y,6*s).multiply(rot(X,20*g)),pole:V(.12*s,0,1)}},arm:(S,s)=>arm(S,s,m)};
  pose(P);place(m)}})}
// soft sandbag along local x, slightly slumped, with side handles
export function sandbag({r=1.2,l=5.2}={}){const g=new THREE.Group();scene.add(g);const pts=[];const N=64;for(let i=0;i<=N;i++){const t=.5+.5*Math.sin((i/N-.5)*Math.PI),x=(t-.5)*l,e=Math.pow(1-Math.pow(Math.abs(2*t-1),5),.42);pts.push(new THREE.Vector2(Math.max(.001,r*e*(1+.035*Math.sin(t*17))),x))}
 const geo=new THREE.LatheGeometry(pts,56),p=geo.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),y=p.getY(i),k=1+.03*Math.sin(3*a+y*1.7)+.02*Math.sin(5*a-y*2.9);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}geo.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({color:'#4a463f',roughness:.95}),b=add(geo,m,null,g);b.rotation.z=Math.PI/2;for(const s of [1,-1]){const c=add(new THREE.TorusGeometry(r*.985,.07,10,60),dark,V(s*l*.3,0,0),g);c.rotation.y=Math.PI/2}return g}
