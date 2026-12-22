// kettlebell strength family: rack, press, hang, two-hand grips, lunges, floor work
import {start,pose,V,D,lerp,ss,rot,rod,add,steel,dark,plate,scene,THREE,out,DIM,at,dirOf,toe,side,keys,footShadows,LG,LEN,drop,hip} from './_c_squat_hinge.js';
import {hipIK,layY,headRest,flatHand,tk} from './_f_glutes_core_neck.js';
import {reachY} from './_a_press.js';
export * from './_c_squat_hinge.js';
export {midFault,riseFault,seq,redArm} from './_vf.js';
export {reachY,layY,headRest,flatHand,tk};
const X=V(1,0,0),Y=V(0,1,0);
// kettlebell with a handle of any width. origin = middle of the handle, handle along x, bell along -y
export function kbell({r=.95,hw=.54,t=.165,drop=.78}={}){const g=new THREE.Group();scene.add(g);const s=add(new THREE.SphereGeometry(r,48,32,0,Math.PI*2,0,Math.PI*.785),plate,V(0,-r-drop,0),g);s.scale.set(1,.96,1);
 add(new THREE.CylinderGeometry(r*.66,r*.62,.14,48),plate,V(0,-r-drop-r*.748-.03,0),g);rod(V(-hw,0,0),V(hw,0,0),t,steel,g);
 for(const q of [1,-1]){add(new THREE.SphereGeometry(t,16,12),steel,V(hw*q,0,0),g);rod(V(hw*q,0,0),V(Math.min(hw+.1,r*.74)*q,-drop-.42,0),t,steel,g)}
 g.base=r+drop+r*.748+.1;g.cd=r+drop;g.r=r;
 g.place=(G,h,b)=>{const y=b.clone().normalize().negate(),x=h.clone().addScaledVector(y,-h.dot(y)).normalize(),z=x.clone().cross(y);g.position.copy(G);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};return g}
// bell lying on the back of the forearm of a solved arm ('L' or 'R'); b = degrees between the forearm (towards the elbow) and the bell
export const onArm=(kb,n,b=56)=>{const o=out[n],s=n==='L'?1:-1,pm=o.f.clone().cross(o.k).multiplyScalar(s);kb.place(o.G,o.k,o.f.clone().multiplyScalar(-Math.cos(b*D)).addScaledVector(pm,-Math.sin(b*D)))};
export const hang=(kb,n,tilt=null)=>kb.place(out[n].G,out[n].k,tilt||V(0,-1,0));
export const kDir=(s,a)=>V(-s*Math.sin(a*D),0,-Math.cos(a*D));
// arm from its two bone directions, straight wrist
export function fkArm(S,s,u,f,k0){u.normalize();f.normalize();const k=k0.clone().addScaledVector(f,-k0.dot(f)).normalize(),pm=f.clone().cross(k).multiplyScalar(s);
 return {G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:u.clone()}}
// rack: elbow on the ribs, forearm upright, fist by the collarbone, thumb towards the shoulder
export const RACK={u:[.06,-.94,.30],f:[-.30,.93,.24],a:-25};
export function rack(S,s,o={}){const {u,f,a}={...RACK,...o},w=v=>dirOf(V(v[0]*s,v[1],v[2]));return fkArm(S,s,w(u),w(f),dirOf(kDir(s,a)))}
// one arm pressing from the rack (r 0) to lockout (r 1)
export function press(S,s,r,{x=.12,z=-.2,ext=.978,a1=72,bow=1.0,o={}}={}){const R=rack(S,s,o),a0=o.a??RACK.a,dx=x,G1=V(S.x+dx*s,S.y+reachY(dx,z,ext),S.z+z),q=ss(0,1,r)*.35+r*.65;
 if(r<=0)return R;const G=V(lerp(R.G.x,G1.x,ss(0,.7,r))+s*bow*Math.sin(Math.PI*r),lerp(R.G.y,G1.y,q),lerp(R.G.z,G1.z,ss(.12,1,r)));
 return {G,k:kDir(s,lerp(a0,a1,ss(.12,.85,r))),keep:false,pole:R.pole.clone().lerp(V(s*.95,-.45,.35),ss(0,.75,r))}}
export const relaxedOut=(S,s,th=14)=>({...side(S,s,th,{zf:.06,soft:.22}),curl:.28});
export const legs=(x=1.45,yaw=8,z=0)=>(H,s)=>({A:V(x*s,.71,z),pole:V(.14*s,0,1),foot:rot(Y,yaw*s)});
// both hands side by side on one handle at C
export const twoHand=(C,g=.42,pole=[.35,0,-1])=>(S,s)=>({G:V(C.x+g*s,C.y,C.z),k:V(-s,0,0),pole:V(pole[0]*s,pole[1],pole[2])});

// one rep as a function of time: up from t0, hold, down
export const rep=(t,t0,up,hold,dn)=>ss(t0,t0+up,t)*(1-ss(t0+up+hold,t0+up+hold+dn,t));
// free arm swinging forward for balance, ph deg from hanging
export const reachOut=(S,s,ph)=>{const c=Math.cos(ph*D),n=Math.sin(ph*D),d=V(.16*s,-c,n).normalize();return {G:S.clone().addScaledVector(d,5.85),k:V(0,n,c),pole:V(.4*s,-n*.6,-c),curl:.28}};
// ---- lunges with the left leg in front; mode 'fwd' or 'back'
export function lungeKB(r,mode,{pitch=[1,7],arm,clav,neck=0,head=0,cave=0,add={}}){const {zf,zr,x,bot}=LG,h=ss(0,.52,r),lift=Math.sin(Math.PI*h);let H,L_,R_;
 if(mode==='fwd'){H=V(0,keys(r,[[0,8.52],[.25,8.2],[.52,6.95],[1,bot[0]]]),keys(r,[[0,zr],[.25,zr+2.3],[.52,-1.35],[1,bot[1]]]));
  L_=()=>{const a=lift*22-14*ss(.25,.45,r)*(1-ss(.45,.6,r)),f=toe(V(x,.71,zf),1,0,4);return {A:V(x,.71+lift*.95+(a<0?.14*-a/14:0),lerp(zr,zf,h)),foot:f.foot.multiply(rot(X,a))}};R_=()=>toe(V(-x,.71,zr),-1,keys(r,[[0,0],[.12,2],[.52,42],[1,72]]),-2)}
 else{H=V(0,keys(r,[[0,8.52],[.25,8.05],[.52,6.6],[1,bot[0]]]),keys(r,[[0,zf],[.25,zf-1.1],[.52,-.5],[1,bot[1]]]));
  L_=()=>toe(V(x,.71,zf),1,0,4);R_=()=>{const f=toe(V(-x,.71,lerp(zf,zr,h)),-1,keys(r,[[0,0],[.2,30],[.52,48],[1,72]]),-2);f.A.y+=lift*.8;return f}}
 pose({pelvis:H,pitch:lerp(...pitch,r)+(add.pitch||0),spine:add.spine||0,side:add.side||0,neck:neck+(add.neck||0),head:head+(add.head||0),clav,arm,leg:(h_,s)=>({...(s>0?L_():R_()),pole:V(s>0?.08-cave:-.03,s>0?.15:-.5,1)})});footShadows()}
// ---- two-hand pulls. e 0 standing .. 1 bottom. h0/h1 hip [y,z], x ankle, z of the bell stays clear of the legs
export function pull2(kb,e,{h0,h1,x=1.4,yaw=8,kp=.14,p1,zmin=[1.5,.6],g=.42,q=0,b=0,fwd=0,round=0,cave=0,sq=null,lean=0}){if(q>0)return pull2pick(kb,e,{h0,h1,x,yaw,kp,p1,zmin,g},q);kp=lerp(kp,cave,cave?b:0);if(sq&&b>0){h1=[lerp(h1[0],sq[0],b),lerp(h1[1],sq[1],b)];p1=lerp(p1,sq[2],b)}const H=V(0,lerp(h0[0],h1[0],e),lerp(h0[1],h1[1],e)),p=lerp(0,p1,e),pole=V(kp,.05,1),A=V(x,.71,0),K=hipIK(V(.99,H.y,H.z),A,pole),h=V(.99,H.y,H.z);let gy=0,gz=0;
 zmin=zmin.map(z=>z+fwd*b);const pts=[];for(let i=0;i<=24;i++){const t=i/24;pts.push([h.clone().lerp(K,t),lerp(.88,.62,t)],[K.clone().lerp(A,t),lerp(.6,.42,t)])}
 const clear=cy=>{let z=-9;for(const [q,R] of pts){const d=(kb.r+R)**2-q.x**2-(q.y-cy)**2;if(d>0)z=Math.max(z,q.z+Math.sqrt(d))}return z};
 pose({pelvis:H,pitch:p-round*.55*b,spine:round*b+20*lean,neck:-p*.13+10*(round?b:0)+10*lean,head:-p*.10,clav:{e:-3,p:lerp(2,5,e)},arm:(S,s)=>{gz=lerp(...zmin,e);for(let i=0;i<6;i++){gy=drop(S,g*s,gz,LEN);gz=Math.max(lerp(...zmin,e),clear(gy-kb.cd))}return twoHand(V(0,gy,gz),g)(S,s)},
  leg:(h_,s)=>({A:V(x*s,.71,0),pole:V(kp*s,.05,1),foot:rot(Y,yaw*s)})});kb.place(V(0,gy,gz),X,V(0,-1,0));return gy}
// setup of a pull from the floor: from standing tall the body hinges down (q 1..0) and both hands go to the handle; the bell stays where it is
function pull2pick(kb,e,o,q){const {h0,h1,x,yaw,kp,p1,g}=o;pull2(kb,e,o);const C=kb.position.clone(),Q0=kb.quaternion.clone(),f=e*(1-q),w=ss(0,.75,q);
 pose({pelvis:V(0,lerp(h0[0],h1[0],f),lerp(h0[1],h1[1],f)),pitch:p1*f,neck:-p1*f*.13+8*w*(1-q),head:-p1*f*.10,clav:{e:-3,p:lerp(2,5,f)},
  arm:(S,s)=>{const G=V(C.x+g*s,C.y,C.z).lerp(V(S.x+.62*s,S.y-5.85,S.z+.35),w);G.z+=1.5*Math.sin(Math.PI*w);G.x+=s*.3*Math.sin(Math.PI*w);const d=G.clone().sub(S),l=d.length();if(l>LEN)G.copy(S).addScaledVector(d,LEN/l);
   return {G,k:V(-s,0,0).lerp(V(-.25*s,0,1),w).normalize(),pole:V(.35*s,0,-1),curl:lerp(1,.28,ss(0,.18,q))}},
  leg:(h_,s)=>({A:V(x*s,.71,0),pole:V(kp*s,.05,1),foot:rot(Y,yaw*s)})});kb.position.copy(C);kb.quaternion.copy(Q0);return C.y}
// torso pitch that sets the bell on the floor at the bottom
export const floorPitch=(kb,o)=>{let a=20,b=95;for(let i=0;i<22;i++){const m=(a+b)/2;pull2(kb,1,{...o,p1:m})>kb.base?a=m:b=m}return (a+b)/2};
// ---- floor press: figure on its back. u(s) = 0..1 press of each side, null = arm resting on the floor
export function floorPress(kbs,uL,uR,{q:qs=0,flare=0,hip=0}={}){const p=-90,H=V(0,layY(p),4.2),N=headRest(H,p);
 const arm=(S,s)=>{const u=s>0?uL:uR;if(u==null)return flatHand(S,s);const ab=(42+(s>0?44*flare:0))*D,hy=S.y-.46,l=Math.sqrt(DIM.LUP**2-hy*hy),E=V(S.x+s*l*Math.sin(ab),.46,S.z+l*Math.cos(ab)),k0=kDir(s,45),W=E.clone().add(V((-.12-.62*qs)*s,1,-.03+.35*qs).normalize().multiplyScalar(DIM.LF)),f=W.clone().sub(E).normalize(),R=fkArm(S,s,E.clone().sub(S),f,k0);
  if(u<=0)return R;const G1=V(S.x+.1*s,S.y+reachY(.1,.2),S.z+.2),q=u;return {G:V(lerp(R.G.x,G1.x,ss(0,1,u)*.5+.5*u),lerp(R.G.y,G1.y,q),lerp(R.G.z,G1.z,ss(0,1,u)*.5+.5*u)),k:kDir(s,lerp(45,70,ss(0,1,u))),keep:false,pole:E.clone().sub(S).normalize()}};
 pose({pelvis:H.clone().add(V(0,.5*hip,0)),pitch:p,roll:34*hip,twist:34*hip,neck:N.neck+7*qs,head:N.head+8*qs,clav:{L:{p:lerp(-4,2,uL||0)},R:{p:lerp(-4,2,uR||0)}},arm,leg:(h,s)=>{const e=ss(0,1,qs)*(s<0?1:.0);return {A:V(1.35*s,lerp(.71,.62,e)+1.0*Math.sin(Math.PI*e),H.z+3.35+4.2*e),pole:V(.12*s-.55*hip,1,.25),...(e>0?{foot:rot(Y,-6).multiply(rot(X,-78*e))}:{})}}});if(uL!=null)onArm(kbs[0],'L');if(uR!=null)onArm(kbs[1],'R')}
export const floorRects=[[0,1.6,3.4,6.2],[0,-2.5,1.5,2.2]];
// ---- front rack squat
export function rackSquat(r,arm,{pitch=[1,15],add={}}={}){pose({pelvis:hip(lerp(1,36,r),lerp(4,96,r)).add(V(add.x||0,0,0)),pitch:lerp(...pitch,r)+(add.pitch||0),roll:add.roll||0,side:add.side||0,spine:add.spine||0,head:add.head||0,neck:lerp(0,-7,r)+(add.neck||0),clav:{e:0,p:4},arm,leg:(h,s)=>({A:V(1.95*s,.71,0),pole:V(.55*s,.1,1),foot:rot(Y,20*s)})})}
// soft floor shadow under a bell that fades as it leaves the floor. call the returned function every frame
const floorM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');
export function bellShadow(kb){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(0,0,0,.8)');q.addColorStop(.3,'rgba(0,0,0,.62)');q.addColorStop(.62,'rgba(0,0,0,.18)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128);
 const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(4.2,4.2),m);let k=1;o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.onBeforeRender=()=>{m.opacity=floorM.material.opacity*k};scene.add(o);
 return ()=>{const h=Math.max(0,kb.position.y-kb.base);k=1/(1+1.1*h)**1.3;const w=1+Math.min(h,4)*.1;o.scale.set(w,w,1);o.position.set(kb.position.x,.014,kb.position.z)}}

// ---- video pieces: q = how far from ready (1..0). Loose rack with the elbow away from the ribs and a slouched trunk, then braced tall
export const rackQ=(q,f=1)=>q>0?{u:[.06+.46*q*f,-.94+.14*q*f,.30-.12*q*f]}:{};
export const slouch=q=>({spine:20*q,pitch:0,neck:10*q,head:6*q});
