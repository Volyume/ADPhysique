// shared pieces for squats, lunges, hinges, shrugs, raises
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,bench,box,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,mid} from '../kit.js';
export * from '../kit.js';
const X=V(1,0,0),Y=V(0,1,0);
// rest-space point carried by a bone (torso attachments); valid inside arm() and after pose()
export const at=(p,n='spine01')=>{const b=B[bi[n]];return p.clone().sub(b.h).applyQuaternion(b.R).add(b.p)};
export const dirOf=(d,n='spine01')=>d.clone().applyQuaternion(B[bi[n]].R);
// smooth keyframes [[r,v],...] (monotone cubic)
export function keys(r,k){const n=k.length,m=[],d=[];for(let i=0;i<n-1;i++)d.push((k[i+1][1]-k[i][1])/(k[i+1][0]-k[i][0]));for(let i=0;i<n;i++)m.push(i===0||i===n-1?0:d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]));
 let i=0;while(i<n-2&&r>k[i+1][0])i++;const h=k[i+1][0]-k[i][0],t=clamp((r-k[i][0])/h),t2=t*t,t3=t2*t;return k[i][1]*(2*t3-3*t2+1)+h*m[i]*(t3-2*t2+t)+k[i+1][1]*(3*t2-2*t3)+h*m[i+1]*(t3-t2)}
// shoes that bend at the ball of the foot, so a raised heel keeps the toes flat on the floor
const shoes=scene.children.filter(o=>o.isMesh&&o.material.vertexColors&&o.geometry.attributes.color),base=shoes.map(m=>m.geometry.attributes.position.array.slice()),lastA=[0,0];
const Z0=.85,L=.75,SO=-.71;
function bendShoe(k,a){if(Math.abs(lastA[k]-a)<1e-6)return;lastA[k]=a;const g=shoes[k].geometry,p=g.attributes.position.array,b=base[k];
 for(let i=0;i<p.length;i+=3){const s=b[i+2]-Z0,h=b[i+1]-SO;if(s<=0||a<1e-4){p[i+1]=b[i+1];p[i+2]=b[i+2];continue}
  const R=L/a,f=Math.min(s,L)/L*a,e=Math.max(0,s-L);const y=R*(1-Math.cos(f))+e*Math.sin(f),z=R*Math.sin(f)+e*Math.cos(f);p[i+1]=SO+y+h*Math.cos(f);p[i+2]=Z0+z-h*Math.sin(f)}
 g.attributes.position.needsUpdate=true;g.computeVertexNormals()}
// foot whose flat ankle position is A0, heel raised by deg, toes stay planted. yaw in degrees (+ = towards +x)
export function toe(A0,s,deg=0,yaw=6*s){const a=Math.max(0,deg)*D;bendShoe(s>0?0:1,a);const qy=rot(Y,yaw),q=qy.clone().multiply(rot(X,deg));if(deg<=.01)return {A:A0.clone(),foot:q};
 const R=L/a,e=V(0,SO+R*(1-Math.cos(a)),Z0+R*Math.sin(a)).applyQuaternion(q),anchor=V(0,SO,Z0+L).applyQuaternion(qy);return {A:V(A0.x+anchor.x-e.x,A0.y+anchor.y-e.y,A0.z+anchor.z-e.z),foot:q}}
// arm hanging / raised to the side: th deg from vertical in the frontal plane, zf forward drift, soft = extra elbow bend forward
export function side(S,s,th,{zf=.14,soft=.28}={}){const t=th*D,u=V(s*Math.sin(t),-Math.cos(t),zf).normalize(),f=V(u.x,u.y,zf+soft).normalize(),W=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF);
 const k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k).multiplyScalar(s);return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:V(s*.2,0,-1)}}
export const relaxed=(S,s,th=9)=>({...side(S,s,th,{zf:.04,soft:.22}),curl:.28});
export const backBar={y:6.25,z:-.80};
// arms holding a bar across the upper back
export const rackArm=(gx=3.7)=>(S,s)=>{const c=at(V(0,backBar.y,backBar.z));return {G:V(gx*s,c.y,c.z),k:V(-s,0,0),f:V(.10*s,.95,.12),pole:V(.35*s,-1,-.55)}};
export const barOnBack=bar=>{const c=at(V(0,backBar.y,backBar.z));bar.position.copy(c)};
// torso pitch that keeps the bar on the back at world z
export const pitchFor=(Hz,z)=>{const R=Math.hypot(backBar.y-.46,backBar.z-.26);return Math.asin(clamp((z-Hz)/R,-1,1))/D+Math.atan2(.26-backBar.z,backBar.y-.46)/D};
// hip position from shin lean and thigh lean (deg), ankle at z 0
export const hip=(sh,th)=>V(0,.71+DIM.LS*Math.cos(sh*D)+DIM.LT*Math.cos(th*D),DIM.LS*Math.sin(sh*D)-DIM.LT*Math.sin(th*D));
// contact shadows that travel with stepping feet (the kit's floor shadow is baked at the start pose)
const floorM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let fs=null;
export function footShadows(){if(!fs){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),S=256/6;for(const [bl,a] of [[.6,.35],[.21,.6]]){g.filter=`blur(${bl*S}px)`;g.fillStyle=`rgba(0,0,0,${a})`;g.beginPath();g.roundRect(128-.525*S,128-1.3*S,1.05*S,2.6*S,8);g.fill()}
  fs=[1,-1].map(()=>{const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(6,6),m);o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.userData.k=1;o.onBeforeRender=()=>{m.opacity=floorM.material.opacity*o.userData.k};scene.add(o);return o})}
 floorM.visible=false;fs.forEach((o,i)=>{const b=B[bi[i?'foot.R':'foot.L']],p=V(0,SO,1.3).applyQuaternion(b.R).add(b.p),heel=clamp((b.p.y+.25-p.y)/1.6-.6,0,1),gap=clamp(p.y);
  const len=lerp(1,.55,heel);o.scale.set(1,len,1);o.position.set(b.p.x,.012+i*.001,p.z+.35-1.0*len);o.userData.k=1-clamp(gap*.95)})}
// ---------- video helpers (setup, faults) ----------
export const M0={set:1,bad:0,f:0};
// floor shadow that follows the feet while equipment keeps its own (rects as given to start)
let live=0;export function liveFeet(rects=[]){footShadows();floorM.visible=true;const mp=floorM.material.map;if(live||!mp)return;live=1;const g=mp.image.getContext('2d'),S=1024/24;g.clearRect(0,0,1024,1024);
 for(const [bl,a] of [[26,.35],[9,.6]]){g.filter=`blur(${bl}px)`;g.fillStyle=`rgba(0,0,0,${a})`;for(const [X_,Z_,w,d] of rects){g.beginPath();g.roundRect((X_-w/2+12)*S,(Z_-d/2+12)*S,w*S,d*S,10);g.fill()}}mp.needsUpdate=true}
// one foot after the other: k 0..1 along the way, y lift. order: left then right
export const stepK=(u,s,t=[[.3,.62],[.62,.94]],lift=.45)=>{const [a,b]=t[s>0?0:1],k=ss(a,b,u);return {k,y:lift*Math.sin(Math.PI*k)}};
export const sway=(u,t,w=.4)=>w*(Math.sin(Math.PI*stepK(u,-1,t).k)-Math.sin(Math.PI*stepK(u,1,t).k));
// squat stance: feet step out from x0 to x; dip = still bent under the bar at the start
export function stance(m,x,x0=1.15,dip=.55){const u=m.set,q=1-u;return {dx:sway(u),dy:-dip*(1-ss(0,.32,u))-.10*Math.abs(sway(u,undefined,1)),pitch:9*(1-ss(0,.32,u))*(dip>0?1:0),q,foot:s=>{const k=stepK(u,s);return {x:s*lerp(x0,x,k.k),y:.71+k.y,k:k.k}}}}
// lower cleanly, let it go wrong at rm on the way up, put it right there, finish
export const upFault=(rm=.72)=>u=>u<.22?[ss(0,.22,u),0,1]:u<.25?[1,0,1]:u<.38?[lerp(1,rm,ss(.25,.38,u)),ss(.25,.36,u),1]:u<.53?[rm,1,1]:u<.67?[rm,1-ss(.53,.67,u),1]:[rm*(1-ss(.70,.97,u)),0,1];
// lift goes wrong at rm, is put right there, then the rep is finished
export const midFault=(rm=.35)=>u=>u<.26?[rm*ss(0,.26,u),ss(.03,.22,u),1]:u<.44?[rm,1,1]:u<.60?[rm,1-ss(.44,.60,u),1]:u<.75?[lerp(rm,1,ss(.61,.75,u)),0,1]:u<.79?[1,0,1]:[1-ss(.79,.985,u),0,1];
// change the start position (bad 0..1 at r=0), a rep that way, change back, a clean rep
export const startFault=u=>u<.12?[0,ss(.01,.12,u),1]:u<.27?[ss(.13,.27,u),1,1]:u<.36?[1,1,1]:u<.48?[1-ss(.36,.48,u),1,1]:u<.60?[0,1-ss(.48,.60,u),1]:u<.77?[ss(.60,.77,u),0,1]:u<.80?[1,0,1]:[1-ss(.80,.985,u),0,1];
// two shoulder circles (f = forward/back), then a straight rep
export const rollFault=u=>{if(u<.54){const a=2*Math.PI*2*u/.54;return [(1-Math.cos(a))/2,ss(0,.07,u)*(1-ss(.47,.54,u)),Math.sin(a)]}return u<.71?[ss(.55,.71,u),0,0]:u<.76?[1,0,0]:[1-ss(.76,.98,u),0,0]};
// colour the mistake on one side only (s=1 the figure's left); call before start()
export function redSide(s=1){scene.traverse(o=>{const m=o.material;if(!o.isMesh||o.frustumCulled||!m.isMeshPhysicalMaterial||m.userData.rs)return;m.userData.rs=1;const f=m.onBeforeCompile,g=`step(0.,${s>0?'':'-'}vR.x)*`;
 m.onBeforeCompile=(h,r)=>{f(h,r);h.fragmentShader=h.fragmentShader.replace('uBad[i]*mB',g+'uBad[i]*mB').replace('uRed*sd,-uW[i]*mM','uRed*sd,-uW[i]*'+g+'mM')}})}
// calf work: two fast drops that bounce out of the bottom, then one controlled rep
export const bounceFault=u=>u<.12?[ss(0,.12,u),0,1]:u<.18?[1-ss(.12,.18,u),ss(.12,.16,u),1]:u<.25?[.55*ss(.18,.25,u),1,1]:u<.31?[.55*(1-ss(.25,.31,u)),1,1]:u<.38?[.55*ss(.31,.38,u),1,1]:u<.44?[.55*(1-ss(.38,.44,u)),1,1]:u<.52?[0,1-ss(.45,.52,u),1]:u<.67?[ss(.53,.67,u),0,1]:u<.72?[1,0,1]:[1-ss(.72,.985,u),0,1];
// two fast snaps into the end position, then one squeezed rep
export const snapFault=u=>u<.10?[ss(.04,.10,u),ss(.05,.10,u),1]:u<.19?[1,1,1]:u<.27?[1-ss(.19,.27,u),1,1]:u<.33?[ss(.27,.33,u),1,1]:u<.44?[1,1,1]:u<.54?[1-ss(.44,.54,u),1-ss(.45,.54,u),1]:u<.74?[ss(.55,.74,u),0,1]:u<.79?[1,0,1]:[1-ss(.79,.985,u),0,1];
// lower halfway, drop the rest, hold; then a slow controlled rep
export const dropFault=u=>u<.20?[.5*ss(0,.20,u),0,1]:u<.26?[lerp(.5,1,((u-.20)/.06)**2),ss(.19,.25,u),1]:u<.36?[1,1,1]:u<.50?[1-ss(.37,.50,u),1-ss(.38,.46,u),1]:u<.80?[ss(.50,.80,u),0,1]:u<.83?[1,0,1]:[1-ss(.83,.985,u),0,1];
// relaxed to braced
export const slouch=q=>({pitch:-4*q,spine:22*q,neck:12*q,head:6*q,p:8*q});
// ---------- lunges: left leg in front ----------
export const LG={zf:2.65,zr:-6.63,x:1.1,bot:[4.42,-.14]};
// mode 'split' feet stay; 'fwd' steps the left foot out; 'back' steps the right foot back
export function lunge(r,mode,{pitch=[3,8],arm,neck=0,rearX=LG.x,top,m=null,flt='',bar=false}={}){let {zf,zr,x,bot}=LG;const M=m||M0,B_=M.bad,u=M.set,q=1-u,sh=flt==='short'?2.6*(M.f||0):0,cv=flt==='cave'?B_:0,hl=flt==='heel'?B_:0,sl=slouch(bar?0:q),fh=sh?16*ss(.6,1,r):0;if(sh){if(mode==='back'){zr+=sh;bot=[bot[0],bot[1]+sh]}else zf-=sh}
 let H,L_,R_;const h=mode==='split'?1:ss(0,.52,r),lift=Math.sin(Math.PI*h);
 if(mode==='split'){H=V(0,lerp(7.5,bot[0],r),lerp(-1.1,bot[1],r));L_=()=>toe(V(x,.71,zf),1,28*hl,4);R_=()=>{if(!q)return toe(V(-rearX,.71,zr),-1,lerp(44,72,r),-2);const k=ss(.12,.92,u),f=toe(V(-rearX,.71,lerp(zf,zr,k)),-1,keys(k,[[0,0],[.25,30],[1,44]]),-2);f.A.y+=.8*Math.sin(Math.PI*k);return f};
  if(hl){H.z+=1.0*hl;H.y+=.12*hl}if(q){const k=ss(.05,1,u);H=V(-.0,keys(k,[[0,8.52],[.3,8.35],[1,7.5]]),lerp(zf-.05,-1.1,k))}}
 else if(mode==='fwd'){H=V(0,keys(r,[[0,8.52],[.25,8.2],[.52,6.95],[1,bot[0]]]),keys(r,[[0,zr],[.25,zr+2.3],[.52,-1.35],[1,bot[1]]]));
  L_=()=>{const a=lift*22-14*ss(.25,.45,r)*(1-ss(.45,.6,r));bendShoe(0,0);if(fh)return toe(V(x,.71,zf),1,fh,4);return {A:V(x,.71+lift*.95+(a<0?.14*-a/14:0),lerp(zr,zf,h)),foot:rot(Y,4).multiply(rot(X,a))}};R_=()=>toe(V(-x,.71,zr),-1,keys(r,[[0,0],[.12,2],[.52,42],[1,72]]),-2)}
 else{H=V(0,keys(r,[[0,8.52],[.25,8.05],[.52,6.6],[1,bot[0]]]),keys(r,[[0,zf],[.25,zf-1.1],[.52,-.5+.6*sh],[1,bot[1]]]));
  L_=()=>toe(V(x,.71,zf),1,fh,4);R_=()=>{const f=toe(V(-x,.71,lerp(zf,zr,h)),-1,keys(r,[[0,0],[.2,30],[.52,48],[1,72]]),-2);f.A.y+=lift*.8;return f}}
 // setup when standing: left foot steps in beside the right one, standing up tall
 let st=null;if(q&&mode!=='split'){const k=ss(.25,.8,u),w=Math.sin(Math.PI*k),z0=mode==='fwd'?zr:zf;H.y-=(bar?.5:.12)*(1-ss(0,.4,u))+.08*w;H.x=-.35*w;H.z-=.45*(1-k);st=f=>({...toe(V(x,.71,z0-1.5*(1-k)),1,20*w,4)});const L0=st;st=()=>{const g=L0();g.A.y+=.35*w;return g}}
 pose({pelvis:H,pitch:lerp(pitch[0],pitch[1],r)+sl.pitch+4*(sh?ss(.3,1,r):0)+5*hl+(bar?6*(1-ss(0,.4,u)):0),spine:sl.spine,neck:neck+sl.neck,head:sl.head,clav:{p:sl.p},arm,leg:(h_,s)=>({...(s>0?(st?st():L_()):R_()),pole:V((s>0?.06-.52*cv:-.03),s>0?.15:-.5,1)})});if(mode!=='split')footShadows();else if(m)liveFeet()}
// ---------- hinge ----------
// th thigh lean, sh shin lean, pt torso pitch, all [start,end]; barZ optional fixed bar line; returns bar centre
export function hinge(r,{th=[2,33],sh=[1,4],pt=[0,68],gx=2.35,x=1.35,db=false,barZ=null,clear=0,yaw=6,m=M0,flt='round',round=52,keep=.64}={}){const B_=m.bad,q=1-m.set,rd=flt==='round'?B_:0,bk=flt==='back'?B_*r:0;
 const a=(lerp(...th,r)+7*bk)*D,b=(lerp(...sh,r)-19*bk)*D,K=V(0,.71+DIM.LS*Math.cos(b)+.12*bk,DIM.LS*Math.sin(b)-.28*bk),H=V(0,K.y+DIM.LT*Math.cos(a)-.03,K.z-DIM.LT*Math.sin(a)),p=lerp(...pt,r);let gz=0,gy=0;
 pose({pelvis:H,pitch:p*(1-(1-keep)*rd)-4*q,spine:round*rd+24*q,neck:-p*.12+10*rd+12*q,head:-p*.10+6*rd+6*q,clav:{e:-3,p:8*rd+8*q+10*bk},
  arm:(S,s)=>{const Ln=DIM.LUP+DIM.LF+DIM.GR-.06,dx=gx-2.17;gz=barZ??1.2;for(let i=0;i<4;i++){gy=S.y-Math.sqrt(Ln*Ln-(S.z-gz)**2-dx*dx);if(barZ!=null)break;const t=clamp((gy-K.y)/(H.y-K.y));gz=(gy>K.y?lerp(K.z+.98,H.z+1.28,t):lerp(.72,K.z+.94,clamp((gy-.71)/(K.y-.71))))+clear}
   return db?{G:V(gx*s,gy,gz),k:V(-s*.94,0,.34),pole:V(.3*s,0,-1)}:{G:V(gx*s,gy,gz),k:V(-s,0,0),pole:V(.3*s,0,-1)}},
  leg:(h,s)=>({A:V(x*s,.71+.12*bk,-.28*bk),pole:V(.12*s,0,1),foot:bk?rot(Y,yaw*s).multiply(rot(X,-15*bk)):rot(Y,yaw*s)})});
 return V(0,gy,gz)}
// ---------- shrug ----------
// straight arms hang from the shoulders; hold(S,s,Ln) gives the grip
export const LEN=DIM.LUP+DIM.LF+DIM.GR-.05;
export const drop=(S,x,z,L_=LEN)=>S.y-Math.sqrt(L_*L_-(S.x-x)**2-(S.z-z)**2);
export function shrug(r,arm,{x=1.35,pitch=2,yaw=8,e=[-6,19],m=M0,flt='roll'}={}){const q=1-m.set,sl=slouch(q),ro=flt==='roll'?m.bad*(m.f||0):0;pose({pelvis:V(0,8.55,0),pitch:pitch+sl.pitch,spine:sl.spine+7*Math.max(0,ro),neck:sl.neck+4*ro,head:-1+sl.head,clav:{e:lerp(...e,r)-3*q+5*r*m.bad,p:26*ro+sl.p},arm,leg:(h,s)=>({A:V(x*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,yaw*s)})})}
