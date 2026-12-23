// group wK: calves. legPressCalfK is a copy of legPressCalf in _d_leg_machines with free start angle and mistake
import {start,pose,V,D,lerp,ss,clamp,rot,add,box,rod,steel,chrome,dark,plate,vinyl,link,out,THREE,scene,DIM,win,toes,ball,disc,bx,pad,legMix,bounceP,step,LS,LT,X,Yx,rx,ZB,tower,pulley,handles,heel,calfSeat,armMix,onThigh} from './_d_leg_machines.js';
import {group as grp} from './_d_leg_machines.js';
export {start,pose,V,D,lerp,ss,clamp,rot,add,box,rod,steel,chrome,dark,plate,vinyl,link,out,THREE,scene,DIM,win,toes,ball,disc,bx,pad,legMix,bounceP,step,LS,LT,X,Yx,rx,tower,pulley,grp,handles,heel,calfSeat,armMix,onThigh};
// standing on the edge of a step, start with the heels at A0 (minus = below the edge). copy of calfStand with a free start angle
export function calfS(yP,{x=1.1,hz=-.5,lean=2,A0=-22,A1=42}={}){return (r,q=0)=>{if(q>0){const T=s=>({...ball(V(s*x,yP,0),A0,s*4),pole:V(.1*s,0,1)}),L=[1,-1].map(s=>{const u=s>0?win(q,.04,.42):win(q,.52,.9);toes(-A0*1.12*ss(.6,1,u),s>0?0:1);return legMix(u,s,{A:V(s*x,.71,-3.1),pole:V(.1*s,0,1),foot:rot(Yx,s*4)},T(s),yP-.15)}),z=lerp(-3.25,hz,win(q,.18,.82)),dx=x-.99;
  let y=99;L.forEach((l,i)=>{const h=l.A.z-z;const e=i?win(q,.42,.6)-win(q,.8,.95):win(q,0,.12)-win(q,.36,.46);y=Math.min(y,l.A.y+Math.sqrt(7.93**2-dx*dx-h*h)+3*Math.max(0,e))});return {pelvis:V(0,y,z),pitch:lean+7*Math.sin(Math.PI*win(q,.1,.9)),leg:(H,s)=>L[s>0?0:1]}}
 const a=lerp(A0,A1,r);toes(-a*(a<0?1.12:.96));const f=ball(V(x,yP,0),a),dx=x-.99,dz=f.A.z-hz;return {pelvis:V(0,f.A.y+Math.sqrt(7.93**2-dx*dx-dz*dz),hz),pitch:lean,leg:(H,s)=>({...ball(V(s*x,yP,0),a,s*4),pole:V(.1*s,0,1)})}}}
// lowest point of a shoe turned by q about the ankle
const SHOE=[[-.68,-.05],[-.6,-.6],[-.45,-.71],[1.1,-.71],[1.85,-.6]];
export const shoeLow=q=>-Math.min(...SHOE.map(([z,y])=>V(0,y,z).applyQuaternion(q).y));
export function legPressCalfK({b0=-1.0,A0=-14,ex={}}={}){const c=Math.SQRT1_2,d=V(0,c,c),n=V(0,c,-c),Hy=3.35,sled=grp(),at=(x,a,b)=>V(x,0,0).addScaledVector(d,a).addScaledVector(n,b);
 const S=(w,h,t,x,a,b,m,rr)=>{const o=add(box(w,h,t,rr),m,at(x,a,b),sled);o.quaternion.copy(rx(-45));return o};
 S(6.4,4.6,.35,0,.2,.95,steel,.1);for(let i=0;i<6;i++)S(5.8,.12,.42,0,.19,-1.1+i*.72,dark,.04);
 for(const s of [1,-1]){S(.5,1.0,3.4,2.95*s,1.9,-2.6,steel);rod(at(2.4*s,3.1,.4),at(4.7*s,3.1,.4),.2,chrome,sled);S(.45,4.0,.45,2.6*s,3.1,-1.0,steel);S(.45,.45,3.2,2.6*s,1.6,2.2,steel);S(.45,2.2,.4,2.6*s,.4,-2.0,steel);
  for(let i=0;i<2;i++){disc(1.8,.4,plate,sled,at((3.35+i*.46)*s,3.1,.4));disc(1.5,.44,dark,sled,at((3.35+i*.46)*s,3.1,.4))}}
 const rail=a=>V(0,Hy,.2).addScaledVector(d,a).addScaledVector(n,-3.0);
 for(const s of [1,-1]){const a=rail(1.1),b=rail(13.6);a.x=b.x=2.95*s;rod(a,b,.2,chrome);const f=b.clone();f.y=.3;rod(b,f,.28,steel);rod(V(2.95*s,.3,-3.4),V(2.95*s,.3,b.z),.28,steel);const lo=a.clone();lo.y=.3;rod(a,lo,.24,steel)}
 {const b=rail(13.6);rod(V(-2.95,b.y,b.z),V(2.95,b.y,b.z),.24,steel);rod(V(-2.95,.3,b.z),V(2.95,.3,b.z),.28,steel);rod(V(-2.95,.3,-3.4),V(2.95,.3,-3.4),.28,steel)}
 const REC=-52,q=rx(REC),bd=V(0,1,0).applyQuaternion(q),bn=V(0,0,1).applyQuaternion(q),back=pad(3.1,7.6,.6,0,0,0);back.quaternion.copy(q);back.position.copy(V(0,Hy,0)).addScaledVector(bd,3.6).addScaledVector(bn,-1.46);
 const seat=pad(3.1,2.6,.6,0,2.05,.35);seat.quaternion.copy(rx(-72));rod(V(0,.3,-3.4),V(0,Hy,0).addScaledVector(bd,5.2).addScaledVector(bn,-1.8),.28,steel);rod(V(0,.3,.2),V(0,1.75,.3),.35,steel);rod(V(0,.3,-3.4),V(0,.3,2),.3,steel);
 const grips=[1,-1].map(()=>link(.17,dark));[1,-1].map(s=>rod(V(1.2*s,1.95,-.1),V(2.75*s,2.3,-.35),.15,steel));
 const base=rx(-135),x=1.4;
 start({primary:'calves',secondary:[],cam:[33,4,-7],cam2:[30,15,16],setup:{cam:[33,9,6]},fault:{red:['ankles','calves'],phase:bounceP()},rects:[[2.95,3.2,.5,13.5],[-2.95,3.2,.5,13.5],[0,-.8,.6,5.5]],...ex,update(r,mm){const q=1-mm.set,kb=2.6*(1-win(q,.1,.72)),a=q>0?lerp(A0,2,1-win(q,.65,1)):lerp(A0,42,r);toes(-a*(a<0?1.12:.96));
  const off=V(0,.71,-ZB).applyQuaternion(rx(a)).applyQuaternion(base),oa=off.dot(d),on=off.dot(n)+b0,dx=x-.99,t=Math.sqrt(7.86**2-dx*dx-on*on)-oa-kb;
  const P=s=>V(x*s,Hy,0).addScaledVector(d,t).addScaledVector(n,b0);
  pose({pelvis:V(0,Hy,0),pitch:REC+16*q,spine:8*q,neck:16-6*q,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.75*s,2.55,-1.0),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),leg:(H,s)=>({A:P(s).add(off),foot:base.clone().multiply(rx(a)),pole:V(.1*s,1,-.7)})});
  ['L','R'].forEach((k,i)=>{const o=out[k];grips[i].set(o.G.clone().addScaledVector(o.k,-.75),o.G.clone().addScaledVector(o.k,.75))});
  sled.position.copy(V(0,Hy,0).addScaledVector(d,t+.03).addScaledVector(n,.3))}})}

// upright post for one hand
export function post(x,z,h){rod(V(x,.2,z),V(x,h,z),.2,steel);add(new THREE.SphereGeometry(.2,20,14),steel,V(x,h,z));add(new THREE.CylinderGeometry(1.05,1.1,.28,48),dark,V(x,.14,z));return {rects:[[x,z,2,2]],grip:y=>(S,s)=>({G:V(x,y,z),f:V(-.12*s,.05,1),k:V(0,1,0),pole:V(s,-1,-.4)})}}
// sitting on the floor with the legs out in front. a = angle of the foot (0 = toes straight up, + = pointed away), kb = extra knee bend, lift = heel off the floor
export const longSit=(H,s,{x=.95,kn=6,a=0,yaw=2}={})=>{const L=LT+LS-.03,th=kn*D,up=LT*Math.sin(th);let q=rx(-90+a);const y=shoeLow(q);const d=Math.sqrt(Math.max(.1,LT*LT-(H.y+up-H.y)**2)),k=V(x*s,H.y+up,H.z+d),dy=k.y-y,z=k.z+Math.sqrt(Math.max(.1,(LS-.01)**2-dy*dy));return {A:V(x*s,y,z),pole:V(.06*s,1,0),foot:rot(Yx,yaw*s).multiply(q)}};
// flat hands on the floor a little behind the hips
export const propped=(H,x=2.35,z=-1.5)=>(S,s)=>({G:V(x*s,.10,H.z+z),f:V(.45*s,.17,-1),k:V(-s,0,-.45),pole:V(.35*s,.1,-1),curl:0});
export const bandMat=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
// up, down only part of the way, up, part way, then a full slow rep. r 0 = heels at the bottom
export const shortP=u=>{const c=.55,k=(a,b)=>ss(a,b,u);if(u<.12)return [k(0,.12),k(0,.12),1];if(u<.24)return [1-(1-c)*k(.12,.24),1,1];if(u<.35)return [c+(1-c)*k(.24,.35),1,1];if(u<.45)return [1-(1-c)*k(.35,.45),1,1];if(u<.54)return [c,1,1];if(u<.68)return [c*(1-k(.54,.68)),1-k(.54,.66),1];if(u<.74)return [0,0,1];return u<.85?[k(.74,.85),0,1]:[1-k(.86,.985),0,1]};
// trunk bent over with the shoulders at a fixed height SY while the heels go up and down
export const bentPitch=(P,SY)=>Math.acos(clamp((SY-P.pelvis.y)/5.37,-1,1))/D-1;
export const tkv=(y,z,p)=>{p*=D;return V(0,y*Math.cos(p)-z*Math.sin(p),y*Math.sin(p)+z*Math.cos(p))};
// two toe raises that are let go, then a slow one
export const rushP=u=>{const b=ss(.05,.12,u)*(1-ss(.46,.53,u)),R=[[0,.09,0,1],[.09,.12,1,1],[.12,.16,1,0],[.16,.19,0,0],[.19,.27,0,1],[.27,.30,1,1],[.30,.34,1,0],[.34,.37,0,0],[.37,.45,0,1],[.45,.47,1,1],[.47,.51,1,0],[.51,.56,0,0],[.56,.70,0,1],[.70,.74,1,1],[.74,.985,1,0],[.985,1.01,0,0]];for(const [a,c,p,q] of R)if(u<c)return [lerp(p,q,ss(a,c,u)),b,b>0?1:0];return [0,0,0]};
// ---- walking on the spot of a moving floor. f = cycle count, a = half step length, DUTY = share of the cycle a foot is down. returns [z, lift 0..1, planted share]
export const gaitZ=(f,s,a,DUTY=.6)=>{const c=(((f+(s>0?.05:.55))%1)+1)%1;if(c<DUTY)return [lerp(a,-a,c/DUTY),0,c/DUTY];const w=(c-DUTY)/(1-DUTY);return [lerp(-a,a,w*w*(3-2*w)*.6+w*.4),Math.sin(Math.PI*w),0]};
// steady speed with a soft start and stop between t0 and t1, 0..1
export const cruise=(t0=.1,t1=4.6,e=.10)=>t=>{if(t<=t0||t>=t1)return 0;const u=(t-t0)/(t1-t0),v=1/(1-e);return u<e?u*u/(2*e)*v:u>1-e?1-(1-u)*(1-u)/(2*e)*v:(u-e/2)*v};
// rope as a tube through points
export function tube(N,RR,M,K=10){const g=new THREE.BufferGeometry(),n=N*K;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));const ix=[];for(let i=0;i<N-1;i++)for(let k=0;k<K;k++){const a=i*K+k,b=i*K+(k+1)%K;ix.push(a,b,a+K,b,b+K,a+K)}g.setIndex(ix);const o=add(g,M);o.frustumCulled=false;const x=V(1,0,0),y=V(0,1,0);
 o.set=P=>{const p=g.attributes.position;for(let i=0;i<N;i++){const t=P[Math.min(N-1,i+1)].clone().sub(P[Math.max(0,i-1)]).normalize();if(i===0){x.set(0,0,1).cross(t);if(x.length()<.1)x.set(0,1,0).cross(t);x.normalize()}else x.addScaledVector(t,-x.dot(t)).normalize();y.copy(t).cross(x);for(let k=0;k<K;k++){const a=2*Math.PI*k/K,c=Math.cos(a)*RR,s=Math.sin(a)*RR;p.setXYZ(i*K+k,P[i].x+x.x*c+y.x*s,P[i].y+x.y*c+y.y*s,P[i].z+x.z*c+y.z*s)}}p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()};return o}
// loaded sled in a group: runners along z, tow eye at local z -2.75
export function sledRig(n=3,{len=6.4}={}){const g=new THREE.Group();scene.add(g);const B=(w,h,d,m,x,y,z)=>add(box(w,h,d,.08),m,V(x,y,z),g);
 for(const s of [1,-1]){B(.5,.35,len,steel,1.55*s,.2,0);const u=B(.5,.35,1.3,steel,1.55*s,.5,-len/2-.35);u.rotation.x=.6;B(.45,4.6,.45,steel,1.55*s,2.6,1.7)}
 B(3.4,.3,.6,steel,0,.52,-2.3);B(3.4,.3,3.0,steel,0,.52,0);B(3.4,.3,.5,steel,0,.52,2.4);rod(V(-1.75,4.8,1.7),V(1.75,4.8,1.7),.17,steel,g);rod(V(0,.6,0),V(0,3.1,0),.25,chrome,g);
 for(let i=0;i<n;i++)for(const [R,w,m] of [[1.85,.42,plate],[1.55,.45,dark],[.6,.47,plate]])add(new THREE.CylinderGeometry(R,R,w,56),m,V(0,.89+i*.47,0),g);
 add(new THREE.TorusGeometry(.26,.08,12,28),chrome,V(0,.72,-2.75),g);return g}
