// group wE: glute bridges, kickbacks, band walks, sumo squats, lunges, side lunges, adductor work
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,bench,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi} from '../kit.js';
import {keys,toe,side,at,dirOf,hip,stance,stepK,slouch,footShadows,liveFeet,upFault,midFault,M0} from './_c_squat_hinge.js';
import {tk,layY,headRest,headRest2,layBent,chain,crease,fk,win,legMix,armMix,hipIK,footAlong,thumb,handOnHip,cuff,bodyShadow,handsFwd,chestF,headF} from './_f_glutes_core_neck.js';
import {seq} from './_vf.js';
export {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,bench,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi};
export {keys,toe,side,at,dirOf,hip,stance,stepK,slouch,footShadows,liveFeet,upFault,midFault,M0,tk,layY,headRest,headRest2,layBent,chain,crease,fk,win,legMix,armMix,hipIK,footAlong,thumb,handOnHip,cuff,bodyShadow,handsFwd,chestF,headF,seq};
export const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
export const bandM=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
export const cyl=(r,l,m,p,parent=scene)=>{const o=add(new THREE.CylinderGeometry(r,r,l,48),m,p,parent);o.rotation.z=Math.PI/2;return o};
export const bx=(w,h,d,m,x,y,z,parent=scene)=>add(box(w,h,d,Math.min(.1,w/3,h/3,d/3)),m,V(x,y,z),parent);
export const pad=(w,h,d,x,y,z,parent=scene)=>add(box(w,h,d,Math.min(w,h,d)*.42),vinyl(),V(x,y,z),parent);
// ---- flat loop band round two limbs. set(c1,axis1,r1,c2,axis2,r2)
export function loopBand(w=.62,t=.07,N=40){const n=2*N,g=new THREE.BufferGeometry(),pos=new Float32Array(n*8*3),ix=[];g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 for(let i=0;i<n;i++){const j=(i+1)%n;for(let f=0;f<4;f++){const a=i*8+f*2,b=j*8+f*2;ix.push(a,b,a+1,b,b+1,a+1)}}g.setIndex(ix);
 const m=new THREE.Mesh(g,bandM.clone());m.material.side=THREE.DoubleSide;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);
 m.set=(c1,a1,r1,c2,a2,r2)=>{a1=a1.clone().normalize();a2=a2.clone().normalize();if(a1.dot(a2)<0)a2.negate();const u=a1.clone().add(a2).normalize(),e1=c2.clone().sub(c1);e1.addScaledVector(u,-e1.dot(u)).normalize();const e2=u.clone().cross(e1);let o=0;
  const put=v=>{pos[o++]=v.x;pos[o++]=v.y;pos[o++]=v.z};
  for(let i=0;i<n;i++){const k=i<N?0:1,a=(-90+180*(i%N)/(N-1)+180*k)*D,c=k?c1:c2,ax=k?a1:a2,r=k?r1:r2,d=e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2,Math.sin(a));d.addScaledVector(ax,-d.dot(ax)).normalize();
   const p=(q,h)=>c.clone().addScaledVector(d,r+q).addScaledVector(ax,h*w/2);const A=p(t,1),B_=p(t,-1),C=p(0,-1),E=p(0,1);put(A);put(B_);put(B_);put(C);put(C);put(E);put(E);put(A)}
  g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()};return m}
// band round both thighs just above the knees, or round both ankles (after pose())
export const thighBand=(b,u=.70,r=.80)=>{const L=out.legL,R=out.legR,c=l=>l.H.clone().lerp(l.K,u),a=l=>l.H.clone().sub(l.K);b.set(c(L),a(L),r,c(R),a(R),r)};
export const ankleBand=(b,h=.85,r=.52,drop=0)=>{const L=out.legL,R=out.legR,a=l=>l.K.clone().sub(l.A).normalize(),c=l=>l.A.clone().addScaledVector(a(l),h);b.set(c(L),a(L),r,c(R),a(R),r)};
// pair of dumbbells in the hands
export const pair=o=>{const d=[dumbbell(o),dumbbell(o)];return ()=>['L','R'].forEach((k,i)=>along(d[i],out[k].G,out[k].k))};
export const hang=(S,s)=>side(S,s,10,{zf:.03,soft:.12});
// ---- phases
export const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
// two half loops: + then - , each one full rep. first 'lower': slow out, quick back
export const leftRight=(t,first='lower')=>{const u=t/4.7*2;if(u<=0||u>=2)return 0;const s=u<1?1:-1,x=u%1;return s*(first==='lower'?(x<.54?ss(.02,.54,x):x<.60?1:1-sm(.60,.985,x)):(x<.38?ss(.02,.38,x):x<.5?1:1-ss(.5,.98,x)))};
export const twice=f=>t=>{const u=t/4.72*2;return u>=2?0:f((u%1)*4.7)};
export const t2r=t=>{const u=t/4.7;return u<=0||u>=1?0:u<=.5?2*u:2*u-2};
export const r2t=r=>(r>=0?r/2:(r+2)/2)*4.7;
// clean lowering, mistake as the lifter comes up, put right at the top, then one more clean rep
export const topFault=u=>u<.15?[ss(0,.15,u),0,1]:u<.19?[1,0,1]:u<.32?[1-ss(.19,.32,u),ss(.23,.32,u),1]:u<.46?[0,1,1]:u<.57?[0,1-ss(.46,.57,u),1]:u<.75?[ss(.58,.75,u),0,1]:u<.79?[1,0,1]:[1-ss(.79,.985,u),0,1];
// ---- all fours. feet towards -z. q = still sitting back on the heels
export const QK=.62,HZ=5.75;
export const quadHip=(q=0,x=0,dy=0)=>V(x,QK+3.5*Math.cos(34*q*D)+dy,-3.5*Math.sin(34*q*D));
export const quadArm=(S,s)=>({G:V(1.95*s,.10,HZ),f:V(.06*s,.17,1),k:V(-s,0,.06),pole:V(.35*s,.1,-1),curl:0});
export const kneel=(s,x=1.0,z=0)=>({A:V(x*s,.62,z-DIM.LS+.03),pole:V(0,-1,.35),foot:rot(X,170)});
export const quadRects=[[-1,-2.3,1.3,5.6],[1.95,5.3,1.1,1.6],[-1.95,5.3,1.1,1.6]];
// b = lower back sagging, open = pelvis turned open (deg), shoulders stay square
export function quad({q=0,b=0,open=0,x=0,leg,dy=0}){const H=quadHip(q,x,dy-.25*b);H.z+=.3*b;
 pose({pelvis:H,pitch:75+21*b,roll:open,twist:-open*.85,spine:-32*b+10*q,neck:-10-8*b+6*q,head:-12-4*b+6*q,clav:{p:4},arm:quadArm,leg})}
// ---- on the back, knees bent, hips lifted by top deg. sag = lower back arched at the top (0..1)
export function lift(r,{top=25,arch=0,sh0=0}={}){let p=-90-lerp(0,top,r),sp=0;const H=V(0,layY(p),0);H.z=sh0-tk(5.4,-1,p).z+tk(5.4,-1,-90).z;
 if(arch){const zu=H.z+chain(p,0)(5.46,-.8).z;p+=17*arch;sp=-32*arch;H.copy(layBent(p,sp,0,zu))}return {p,sp,H,N:arch?headRest2(H,p,sp):headRest(H,p)}}
// lunge rhythm: controlled down, short pause, unhurried way back so the stepping foot does not whip
export const lungePhase=twice(t=>t<.08||t>=4.7?0:t<2.35?sm(.08,2.35,t):t<2.6?1:1-sm(2.6,4.6,t));
// ---- lunge with the left leg in front and the right foot stepping back (mode 'back') or the left foot stepping out (mode 'fwd')
// dh platform under the front foot, cross: right foot goes behind and across; flt: toes | upright | cave | rush
export function lunge(r,{mode='back',dh=0,cross=0,zf=cross?1.6:2.65,zr=cross?-4.0:-6.63,xr=cross?2.5:-1.1,x=1.1,bot,lean=20,p0=2,arm,m=M0,flt='toes',rects=null}={}){
 const b=m.bad,u=m.set,q=1-u,f=m.f||0,rush=flt==='rush'?f:0,up=flt==='upright'?b:0,tp=flt==='toes'?b:0,cv=flt==='cave'?b:0,sl=slouch(q),T=.71+dh;
 bot=bot||(cross?[4.55,-1.15]:[4.5+dh*.15,-.62]);if(rush){zr+=2.3*rush;bot=[bot[0]+1.35*rush,bot[1]+1.0*rush]}
 const h=sm(0,.54,r),lift=Math.sin(Math.PI*h);let H,L,R;
 const hy=8.52+dh;
 if(mode==='back'){H=V(0,keys(r,[[0,hy],[.25,7.92+dh*.85],[.52,6.5+dh*.5],[1,bot[0]]]),keys(r,[[0,zf],[.25,zf-1.2],[.52,(zf+bot[1])/2-1.0],[1,bot[1]]]));
  L=()=>toe(V(x,T,zf),1,30*tp,4);
  R=()=>{const a=toe(V(lerp(-x,xr,cross?ss(.25,1,h):h),lerp(T,.71,ss(.35,1,h)),lerp(zf,zr,cross?ss(0,.8,h)*.6+h*.4:h)),-1,keys(r,[[0,0],[.2,30],[.52,46],[1,cross?62:70]])+14*tp,cross?-2+10*h:-2);a.A.y+=lift*(.8+.25*dh);return a}}
 else{H=V(0,keys(r,[[0,hy],[.25,8.2],[.52,6.95],[1,bot[0]]]),keys(r,[[0,zr],[.25,zr+2.3],[.52,-1.5],[1,bot[1]]]));
  L=()=>{if(tp)return toe(V(x,.71,zf),1,26*tp,4);const a=lift*22-14*ss(.25,.45,r)*(1-ss(.45,.6,r));toe(V(0,0,0),1,0);return {A:V(x,.71+lift*.95+(a<0?.14*-a/14:0),lerp(zr,zf,h)),foot:rot(Y,4).multiply(rot(X,a))}};R=()=>toe(V(-x,.71,zr),-1,keys(r,[[0,0],[.12,2],[.52,42],[1,72]]),-2)}
 H.z+=1.0*up+.5*tp;H.y+=.12*tp;if(cross)H.x=.25*h;
 let wrap=o=>o;
 if(q){const z0=mode==='back'?zf:zr,st=s=>{const k=stepK(u,s,[[.12,.5],[.5,.88]],.4),a=1-k.k;return {dz:-(dh?2.7:1.6)*a,dy:-dh*(1-ss(0,.6,k.k))+(dh?1.35:.9)*k.y}};const a=st(1),c=st(-1);H.z+=(a.dz+c.dz)/2;H.y-=dh*(1-ss(.45,.85,u))+.08*Math.sin(Math.PI*q);H.x+=.3*(Math.sin(Math.PI*ss(.5,.88,u))-Math.sin(Math.PI*ss(.12,.5,u)));
  wrap=(o,s)=>{const d=s>0?a:c;o.A.z+=d.dz;o.A.y+=d.dy;return o}}
 pose({pelvis:H,pitch:lerp(p0,lean,ss(0,.9,r))+sl.pitch-(lean+4)*up-6*tp-10*rush,spine:sl.spine,neck:-lean*.35*r+sl.neck,head:sl.head-4*r,clav:{p:sl.p},arm:arm(H),leg:(h_,s)=>({...wrap(s>0?L():R(),s),pole:s>0?V(.06-.62*cv,.15,1):V(cross?.16*h:-.03,cross?-.2*h:-.5*r,1)})});rects?liveFeet(rects):footShadows()}
// hands on the hips
export const onHips=p=>H=>(S,s)=>handOnHip(H,s,p);
// ---- wide stance squats and pulls
export function wide(r,{x=3.0,yaw=36,h0=[8.3,-.05],h1=[4.95,-1.2],p=[2,20],arm,m=M0,flt='cave',heel=0,neck=-6,clav={p:10},st:own=true}={}){const b=m.bad,q=1-m.set,st=stance(m,x,1.15,0),sl=slouch(own?q:0),cv=flt==='cave'?b:0,tp=flt==='toes'?b:0,yv=(yaw+2)*D,w=q?Math.abs(st.foot(1).x):x;
 const H=V(st.dx,lerp(h0[0],h1[0],r)+st.dy+.28*q+.72*tp,lerp(h0[1],h1[1],r)+.25*tp);
 pose({pelvis:H,pitch:lerp(...p,r)+sl.pitch,spine:sl.spine,neck:lerp(0,neck,r)+sl.neck,head:sl.head+lerp(0,neck*.6,r),clav,arm:typeof arm==='function'?arm:undefined,
  leg:(h,s)=>{const f=q?st.foot(s):{x:x*s,y:.71,k:1},a=toe(V(f.x,f.y,0),s,30*tp+heel,lerp(8,yaw,f.k)*s);return {...a,pole:V(lerp(Math.sin(yv),-.12,cv)*s,.1,Math.cos(yv)+.3*cv)}}});liveFeet();return H}
// one dumbbell held upright at the chest by its top head
export function chestDb(){const db=dumbbell({r:.82,w:.85,h:1.35}),C=V(0,4.45,2.14);return {arm:(S,s)=>({G:at(V(.62*s,C.y+.62,C.z+.1)),f:dirOf(V(-.05*s,.55,.83)),k:dirOf(V(.75*s,.5,-.35)),pole:V(.28*s,-1,-.1),curl:.45}),set:()=>along(db,at(C),dirOf(V(0,1,0)))}}
// ---- walks: steps = [[t0,t1,'L'|'R',x,z],...] from the first pose f0 {L:[x,z],R:[x,z]}
export function walk(t,{f0,steps,ox=0,sh=17,th=31,p=14,m=M0,arm,out_=.32,cave=0,tall=0,lift=.55}){const F={L:{x:f0.L[0],z:f0.L[1],y:0},R:{x:f0.R[0],z:f0.R[1],y:0}};let sw=0;
 for(const [a,b,k,x,z] of steps){const f=F[k],e=ss(a,b,t);if(e<=0)continue;const u=clamp((t-a)/(b-a)),l=Math.sin(Math.PI*u)**1.2;f.x=lerp(f.x,x,e);f.z=lerp(f.z,z,e);f.y+=u<1?lift*l:0;if(u<1)sw+=(k==='L'?-1:1)*Math.sin(Math.PI*u)}
 F.L.x-=ox;F.R.x-=ox;const q=1-m.set,up=Math.max(tall,ss(0,1,q));const S=lerp(sh,2,up),T=lerp(th,5,up),w=Math.abs(F.L.x-F.R.x)/2-.99,c=Math.sqrt(1-Math.min(.3,(w/7.95)**2));
 const H=V((F.L.x+F.R.x)/2+.28*sw,.71+(DIM.LS*Math.cos(S*D)+DIM.LT*Math.cos(T*D))*c*.998,(F.L.z+F.R.z)/2+DIM.LS*Math.sin(S*D)-DIM.LT*Math.sin(T*D));
 pose({pelvis:H,pitch:lerp(p,2,up)+(q?slouch(q).pitch:0),spine:12*q,neck:-4,head:-4,clav:{p:4},arm:arm(H,lerp(p,2,up)),leg:(h,s)=>{const f=F[s>0?'L':'R'];return {A:V(f.x,.71+f.y,f.z),pole:V((lerp(out_,out_*.4,q)-(out_+.55)*cave)*s,.05,1),foot:rot(Y,8*s).multiply(rot(X,10*Math.min(1,f.y)))}}});footShadows();return {H,F}}
// hands clasped in front of the chest
export const clasp=(H,p)=>(S,s)=>({G:at(V(.30*s,4.15,2.55)),f:dirOf(V(-.62*s,.35,.7)),k:dirOf(V(-.1*s,.9,-.35)),pole:V(.75*s,-1,-.1),curl:.55});
// soft floor shadow like the kit's that can move and fade: .k = strength 0..1, .position.x/.z = offset
export function shade(rects){const fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),cv=document.createElement('canvas');cv.width=cv.height=1024;const c=cv.getContext('2d'),S=1024/24;
 for(const [bl,a] of [[26,.35],[9,.6]]){c.filter=`blur(${bl}px)`;c.fillStyle=`rgba(0,0,0,${a})`;for(const [x,z,w,d] of rects){c.beginPath();c.roundRect((x-w/2+12)*S,(z-d/2+12)*S,w*S,d*S,10);c.fill()}}
 const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,map:new THREE.CanvasTexture(cv)}),o=new THREE.Mesh(new THREE.PlaneGeometry(24,24),m);o.rotation.x=-Math.PI/2;o.position.y=.013;o.userData.nofit=true;o.k=1;o.onBeforeRender=()=>{m.opacity=fl.material.opacity*o.k};scene.add(o);return o}
export const kneeShade=()=>{const o=shade([[1,-2.3,1.3,5.6]]);return ()=>{const l=out.legL;o.k=clamp(1-((l.K.y+l.A.y)/2-.62)/1.6)}};
export {redSide} from './_c_squat_hinge.js';
// hands clasped higher and further out, clear of a deeply bent knee
export const claspHigh=()=>(S,s)=>{const c=at(V(0,5.83,.2));return {G:V(c.x+.30*s,c.y-1.35,c.z+4.3),f:V(-.36*s,.12,.93),k:V(-.1*s,.97,-.12),pole:V(.6*s,-1,-.1),curl:.55}};
// forearms crossed over the chest
export const crossed=(S,s)=>{const f=V(-.72*s,.62,-.12).normalize(),pm=V(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);return {G:at(V(-1.15*s,5.45,s>0?1.72:1.22)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(.55*s,-1,.45)),curl:.2}};
// palm and fingers flat on the floor beside the hips
export const flatHand=(S,s,dx=1.35,dz=5.3)=>({G:V(S.x+dx*s,.10,S.z+dz),f:V(.12*s,.17,1),k:V(-s,0,.12),pole:V(s,.25,-.1),curl:0});
