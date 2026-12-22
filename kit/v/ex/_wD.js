// group wD: rollouts, woodchops, anti-rotation presses, planks, floor core work, carries
import {start,V,Q,D,lerp,ss,clamp,rot,rod,add,box,link,along,tower,pulley,barbell,dumbbell,steel,dark,chrome,plate,vinyl,out,DIM,THREE,scene,B,bi} from '../kit.js';
import {pose,fk as armFK,dir,dhandle} from './_e_arms.js';
import {sideStation,grip2} from './_j_arms_core.js';
import {bandLink} from './_a_press.js';
import {toe} from './_l_kb.js';
export * from '../kit.js';
export {pose,armFK,dir,bandLink,toe};
// thumbs of flat hands lie beside the fingers instead of dropping through the surface. call after pose()
export function thumbFlat(up=0){for(const k of ['L','R']){const o=out[k],s=k==='L'?1:-1,pm=o.f.clone().cross(o.k).multiplyScalar(s);[[.80,.55,-.06],[.55,.85,-.02],[.35,.95,.02]].forEach((t,j)=>{const b=B[bi['finger1-'+(j+1)+'.'+k]],q=B[b.parent],d=b.t.clone().sub(b.h).applyQuaternion(b.R).normalize(),g=o.k.clone().multiplyScalar(t[0]).addScaledVector(o.f,t[1]).addScaledVector(pm,t[2]-up).normalize();b.p.copy(b.h).sub(q.h).applyQuaternion(q.R).add(q.p);b.R.premultiply(Q().setFromUnitVectors(d,g))})}}
export const X=V(1,0,0),Y=V(0,1,0),BAND=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
const LA=DIM.LUP+DIM.LF+DIM.GR-.1;
// ---------------------------------------------------------------- rollouts
export function abWheel(R=1){const w=new THREE.Group();scene.add(w);const disc=(r,l,m)=>{const o=add(new THREE.CylinderGeometry(r,r,l,48),m,V(0,0,0),w);o.rotation.z=Math.PI/2};
 disc(R,.5,dark);disc(R*.72,.56,plate);disc(.24,.72,steel);for(let i=0;i<5;i++){const a=i*72*D;for(const x of [.29,-.29])add(new THREE.SphereGeometry(.1,12,10),dark,V(x,.48*Math.cos(a),.48*Math.sin(a)),w)}
 rod(V(-1.85,0,0),V(1.85,0,0),.1,chrome,w);for(const s of [1,-1])rod(V(.6*s,0,0),V(1.85*s,0,0),.18,vinyl(),w);
 return z=>{w.position.set(0,R,z);w.quaternion.copy(rot(X,z/R/D))}}
// a = thigh angle from upright, p = trunk pitch, sp = rounding. bad(b,r) = changes for the mistake. flat: palms on sliders
export function rollout({R=1,hx=1.2,a:[a0,a1]=[-4,60],p:[p0,p1]=[44,79],sp:[s0,s1]=[34,6],nk:[n0,n1]=[-14,-8],cl=[10,4],back=36,sq=4,ssp=0,bad=b=>({a:5*b,p:13*b,sp:-36*b,nk:4*b}),place,flat=0,rects=[],...e}){
 const K=V(0,.62,-2.2),L=flat?DIM.LUP+DIM.LF-.06:LA,gy=flat?.30:R;
 start({primary:'abs',secondary:[],first:'lower',cam:[26,.4,21],cam2:[-29,6,14],setup:{cam:[26,.4,21]},...e,fault:{red:['lower_back','hips'],cam:[34,4,3],...e.fault},rects:[[0,-2.8,3.2,4.4],...rects],update(r,m){const b=m.bad,q=1-m.set,f=bad(b,r),a=(lerp(a0,a1,r)-back*q+(f.a||0))*D,H=V(0,K.y+DIM.LT*Math.cos(a),K.z+DIM.LT*Math.sin(a));let gz=0;
  pose({pelvis:H,pitch:lerp(p0,p1,r)+(f.p||0)+sq*q,spine:lerp(s0,s1,r)+(f.sp||0)+ssp*q,neck:lerp(n0,n1,r)+(f.nk||0),head:-6,clav:{e:lerp(0,12,r),p:lerp(cl[0],cl[1],r)},
   thumb:flat?{L:0,R:0}:undefined,arm:(S,s)=>{gz=S.z+Math.sqrt(Math.max(.02,L*L-(S.y-gy)**2-(S.x*s-hx)**2));const pole=V(.6*s,lerp(-.1,-.6,r),lerp(-1,-.3,r));return flat?{G:V(hx*s,R-.14,gz+.9),f:V(0,0,1),k:V(-s,0,0),curl:-.17,pole}:{G:V(hx*s,R,gz),k:V(-s,0,0),pole}},
   leg:(h,s)=>({A:V(1.05*s,.66,K.z-DIM.LS+.02),pole:V(0,-1,.35),foot:rot(X,163)})});
  if(flat)thumbFlat();place(flat?gz+.9:gz)}})}
// ---------------------------------------------------------------- stances for side-on work
export const LEGS={
 stand:{H:[0,8.4,0],yaw:1,legs:(w=1.9)=>(H,s,t=0)=>({A:V(w*s,.71,0),pole:V(.16*s+lerp(-.1,.2,t),0,1),foot:rot(Y,s*10+lerp(-6,10,t))})},
 tall:{H:[0,4.13,0],yaw:.35,legs:()=>(H,s)=>({A:V(1.15*s,.66,-DIM.LS+.03),pole:V(0,-1,.35),foot:rot(X,163)})},
 half:{H:[0,3.9,0],yaw:.35,legs:(dn=1)=>{const q=toe(V(1.05,.71,0),1,74,2),zr=-4.3-q.A.z;return (H,s)=>s===dn?{...toe(V(1.05*s,.71,zr),s,74,2),pole:V(0,-.4,1)}:{A:V(1.35*s,.71,3.55),pole:V(.1*s,1,.6),foot:rot(Y,4*s)}}}};
export const shadowOf={stand:[],tall:[[0,-2.3,3.4,4.6]],half:[]};
// post with a band hook on the figure's right. returns the hook point
export function bandPost(y,x=-8.3,z=4.0){add(box(.75,17.4,.75),steel,V(x,8.8,z));add(box(3.2,.45,4.6),steel,V(x,.24,z));const g=add(new THREE.TorusGeometry(.28,.07,12,32),chrome,V(x+.62,y,z));g.rotation.x=Math.PI/2;add(box(.95,.6,.95),dark,V(x,y,z));return {P:V(x+.86,y,z),rects:[[x,z,3.2,4.6]]}}
// band doubled round both fists, running to the hook
export function bandHands(P){const c=link(.19,BAND),a=link(.085,BAND),b=link(.085,BAND);return (G,k)=>{const p=G.clone().addScaledVector(k,.98),q=G.clone().addScaledVector(k,-.98),w=tiltOf(G,P),A=G.clone().addScaledVector(k,lerp(.98,-.80,clamp(-w))),Z=G.clone().addScaledVector(k,lerp(-.98,.80,clamp(w)));c.set(p,q);a.set(A,P.clone().add(V(0,.1,0)));b.set(Z,P.clone().add(V(0,-.1,0)))}}
// how far the load pulls up (+1) or down (-1): the strap then leaves from that end of the grip and stays clear of the forearms
const tiltOf=(G,P)=>clamp(P.clone().sub(G).normalize().y*3,-1,1);
// long grip for both hands whose straps meet at a ring
export function longGrip(h=.98){const g=link(.17,dark),a=link(.05,dark),b=link(.05,dark),r=add(new THREE.SphereGeometry(.13,14,10),chrome);return (c,k,to)=>{const p=c.clone().addScaledVector(k,h),q=c.clone().addScaledVector(k,-h),w=tiltOf(c,to),s=c.clone().addScaledVector(k,1.15*w),e=s.clone().addScaledVector(to.clone().sub(s).normalize(),lerp(1.7,1.0,Math.abs(w)));g.set(p,q);a.set(p,e);b.set(q,e);r.position.copy(e);return e}}
// load: cable | band; returns {rects,set(G,k,r)}
export function sideLoad(kind,y,travel=4.6,x0=-8.3){if(kind==='band'){const p=bandPost(y,x0),h=bandHands(p.P);return {rects:p.rects,set:(G,k)=>h(G,k),P:p.P}}
 const st=sideStation(tower,pulley,y,2.4,travel,x0,1.6),gp=longGrip(),c=link(.06,dark);return {rects:st.rects,P:st.P,set(G,k,r){const e=gp(G,k,st.P);c.set(e,st.exit(e));st.tw.set(r)}}}
// ---------------------------------------------------------------- woodchops, station on the figure's right
// az: side angle of the arms (- = towards the station), el: height angle. kneeUp: the mistake is the back knee lifting
export function chop({load='cable',y=16.6,st='stand',dn=1,w=1.9,az=[-46,58],el=[24,-46],pit=[0,9],yaw=[-14,18],tw=[-26,32],sink=[0,-.2],ln=5.25,kneeUp=0,travel=4.6,db=null,badEl=12,...e}){
 const S0=LEGS[st],leg=S0.legs(st==='half'?dn:w),ld=load==='none'?null:sideLoad(load,y,travel),ky=S0.yaw;
 start({primary:'abs',secondary:[],cam:[15,5,34],cam2:[33,8,14],setup:{cam:[15,5,34]},...e,fault:{red:['shoulders','elbows'],...e.fault},rects:[...(ld?ld.rects:[]),...shadowOf[st]],update(r,m){const b=m.bad,q=1-m.set,c=kneeUp?0:b,kn=kneeUp?b:0;
  const yw=lerp(yaw[0],yaw[1],r)*ky-22*c*ky+10*kn,t=lerp(tw[0],tw[1],r)*(st==='stand'?1:1.2)-38*c*(st==='stand'?1:1.15)-6*q,A=(lerp(az[0],az[1],r)-32*c)*D,E=(lerp(el[0],el[1],r)+badEl*c+4*q)*D,len=ln-.95*c-1.2*q,d=V(Math.sin(A)*Math.cos(E),Math.sin(E),Math.cos(A)*Math.cos(E)),k=Y.clone().addScaledVector(d,-d.y).normalize();let G=V();
  const h=S0.H,P={pelvis:V((lerp(-.25,.25,r)-.25*c)*(st==='stand'?1:.4),h[1]+lerp(sink[0],sink[1],r)*(st==='stand'?1:0)+.1*c+2.1*kn,h[2]+.7*kn),yaw:yw,twist:t,spine:12*q,pitch:lerp(pit[0],pit[1],r)-5*c+8*kn,neck:-2,clav:{e:lerp(4,-3,E<0?1:0)*0+lerp(el[0]>0?4:-3,el[1]>0?4:-3,r)+5*c,p:8},
   leg:(H,s)=>leg(H,s,r),arm:(S,s)=>({G:G.clone().addScaledVector(k,.47*s),k,f:d.clone().add(V(-s*.38*Math.cos(A),0,s*.38*Math.sin(A))),pole:V(s*(.6+.5*c)*Math.cos(A),-1,-.2)})};
  for(let i=0;i<3;i++){pose(P);const M=out.L.S.clone().add(out.R.S).multiplyScalar(.5);G=M.addScaledVector(d,len)}pose(P);
  if(ld)ld.set(G,k,r);if(db)along(db,G,k)}})}
// ---------------------------------------------------------------- anti-rotation press-outs
export const outHold=t=>t<=0||t>=4.6?0:t<1.3?ss(0,1.3,t):t<3.2?1-.025*Math.sin(Math.PI*(t-1.3)/.95)**2:1-ss(3.2,4.6,t);
const P14=t=>{t=t*1.4-.1;return t<=0||t>=4.5?0:t<1.3?ss(0,1.3,t):t<3.0?1:1-ss(3.0,4.5,t)};
export function pressOut({load='cable',st='stand',dn=1,w=1.75,z=[2.05,5.75],hold=0,rock=0,...e}){const S0=LEGS[st],leg=S0.legs(st==='half'?dn:w),yy=S0.H[1]+4.2,ld=sideLoad(load,yy,1.6,load==='band'?-7.6:-6.9);
 start({primary:'abs',secondary:[],cam:[15,5,34],cam2:[31,9,17],setup:{cam:[15,5,34]},...e,fault:{red:['hips','shoulders'],cam:[10,14,32],...e.fault},rects:[...ld.rects,...shadowOf[st]],...(hold?{phase:outHold}:{reps:1.4,phase:P14}),update(r,m){const b=m.bad,q=1-m.set,bt=rock?b*.45:b,
  yw=-20*bt-12*q*(st==='stand'?1:.5),tw=-17*bt-22*q,R=rot(Y,yw+tw),x=rock?-1.25*b:0,v=u=>b||q?u.applyQuaternion(R):u,G=v(V(0,yy-.1*b*(rock?1:0),lerp(z[0],z[1],r)+1.4*q*(z[0]<3?1:0))).add(V(x*1.15,0,0)),k=Y.clone();
  pose({pelvis:V(x,S0.H[1]-(rock?.18*b:0),S0.H[2]),yaw:yw,twist:tw,side:rock?-9*b:0,pitch:3,neck:-1,clav:{e:-2,p:lerp(2,8,r)},leg:(H,s)=>leg(H,s,.35),arm:(S,s)=>({G:G.clone().addScaledVector(k,.47*s),k,f:v(V(-s*lerp(.8,.38,r),0,lerp(.75,1,r))),pole:v(V(s*lerp(1,.5,r),-1,-.3))})});
  ld.set(G,k,r)}})}
