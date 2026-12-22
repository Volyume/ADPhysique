// shared pieces for group wA: pull-up variants, inverted rows, plate-loaded machines, cable rows, deadlift variants
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,THREE,scene,along,DIM,tube,disc,stackPlates,dhandle,trunk,front,pullstation,reach,lap,thighPads,pdLeg,rowStation,station,rest} from './_h_pull.js';
import {keys,LEN} from './_c_squat_hinge.js';
export * from './_h_pull.js';
export {keys,LEN,clamp};
export const M0={set:1,bad:0,f:0};
const X=V(1,0,0),Y=V(0,1,0);
// mistake timing from key points [u, r, bad, f]; smooth in between
export const kp=K=>u=>{let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const a=K[i],b=K[i+1],w=ss(a[0],b[0],u);return [lerp(a[1],b[1],w),lerp(a[2],b[2],w),lerp(a[3]??1,b[3]??1,w)]};
const CL=[[.55,0,0],[.73,1,0],[.77,1,0],[.985,0,0],[1,0,0]];
// short reps near the top without a full hang, then a full rep
export const topHalf=kp([[0,0,0],[.13,1,0],[.21,.55,1],[.28,1,1],[.36,.55,1],[.40,.55,1],[.52,0,0],...CL]);
export const curlOf=g=>1-.8*Math.min(1,g*4);
// hanging pull with free choice of grip. arm(S,s,{r,q,b,g}) overrides the grip; mod(P,{r,q,b,g}) edits the pose before it is applied
export function pu(r,{y=21.6,gx=3.05,k=-1,m=M0,arm,mod,leg,kick=0,rush=0,bot=0,top=0}={}){const q=ss(0,.6,r),b=m.bad,g=1-m.set,kk=kick*b,ru=rush*b,c={r,q,b,g};
 const P={pelvis:V(0,lerp(y-11.75+bot,y-6.15+top,r)-(1.3+bot)*g,lerp(.05,-.5,q)+1.25*kk+.45*ru),pitch:lerp(-2,-13,q)-15*kk-5*ru,neck:lerp(-6,2,r)+6*kk,head:lerp(-8,-4,r),clav:{e:lerp(17,-3,r)+4*ru,p:lerp(0,-6,r)}};
 if(mod)mod(P,c);const H=P.pelvis;
 pose({...P,arm:(S,s)=>({G:V(gx*s,y-1.5*g,.5*g),k:V(-k*-s,0,0),curl:curlOf(g),pole:k>0?V(.35*s,-1,lerp(.8,.1,r)):V(.95*s,-.8,lerp(.45,-.15,r)),...(arm?arm(S,s,c):{})}),
  leg:(h,s)=>{const A=H.clone().add(V(.12*s,-6.9,-2.3));let a=38;if(kk||ru){A.lerp(H.clone().add(V(.25*s,-5.0,4.0)),kk+.5*ru);a-=30*kk}if(g){A.lerp(V(1.15*s,.71,.05),g);a*=1-g}const o={A,pole:V(.12*s,0,1),foot:rot(X,a)};return leg?leg(h,s,o,c):o}});return {H,pt:P.pitch}}
// weight belt with a plate on a chain
export function dipBelt(){const belt=new THREE.Group();scene.add(belt);const t=add(new THREE.LatheGeometry([[.92,.36],[.97,.38],[1.0,.33],[1.045,-.33],[1.02,-.38],[.95,-.36],[.92,.36]].map(p=>new THREE.Vector2(...p)),72),dark,null,belt);t.scale.set(1.8,1,1.52);
 const ch=[link(.07,chrome),link(.07,chrome),link(.08,chrome)],pl=new THREE.Group();scene.add(pl);for(const [R,w,m] of [[1.45,.36,plate],[1.25,.42,dark],[.45,.46,plate],[.2,.5,chrome]]){const o=add(new THREE.CylinderGeometry(R,R,w,56),m,null,pl);o.rotation.x=Math.PI/2}
 return {set(P,b){const H=P.H,qt=rot(X,P.pt);belt.position.copy(V(0,1.05,-.05).applyQuaternion(qt).add(H));belt.quaternion.copy(qt);belt.updateMatrixWorld();const M=V(0,H.y-3.0+.05*b,H.z+1.35+.6*b),c=V(0,H.y-5.6+.15*b,H.z+1.35+1.2*b);
  ch[0].set(V(1.0,-.1,1.33).applyMatrix4(belt.matrixWorld),M);ch[1].set(V(-1.0,-.1,1.33).applyMatrix4(belt.matrixWorld),M);ch[2].set(M,c);pl.position.copy(c)}}}
// gymnastic ring on a strap. put(G,k,anchor): the bottom of the ring sits in the hand
export function ring(R=1.12){const g=new THREE.Group();scene.add(g);add(new THREE.TorusGeometry(R,.155,18,64),dark,null,g);const st=link(.09,new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85})),bk=add(box(.5,.5,.26,.08),steel);
 g.put=(G,k,A)=>{const x=k.clone().normalize(),y=A.clone().sub(G);y.addScaledVector(x,-y.dot(x)).normalize();const z=x.clone().cross(y);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));g.position.copy(G).addScaledVector(y,R);const t=G.clone().addScaledVector(y,2*R+.1);st.set(t,A);bk.position.copy(t).addScaledVector(y,.35);bk.quaternion.copy(g.quaternion)};return g}
// ---- inverted row. BY bar height, AY ankle height, ft foot angle, dC/nC where the bar meets the chest (along / in front of the body line)
export function invRow({BY=8.3,AY=.74,ft=-76,gx=2.45,under=false,dC=12.75,nC=1.32,UP=13,cam=[25,1.5,-25],cam2=[-28,4,-22],scam=[34,2,-10],fcam,extra,hx=.95,base=[-4,2.5],hand}={}){const L=13.33,rects=[];
 rod(V(-6.6,BY,0),V(6.6,BY,0),.15,chrome);const zc=(base[0]+base[1])/2,zl=base[1]-base[0]+.5;
 for(const s of [1,-1]){add(box(.6,UP,.6),steel,V(5.6*s,UP/2+.1,-.75));add(box(.75,.45,zl),steel,V(5.6*s,.24,zc));add(box(.7,.3,1.0),steel,V(5.6*s,BY-.3,-.05));add(box(.7,.7,.2),steel,V(5.6*s,BY-.1,.4));rects.push([5.6*s,zc,.75,zl])}
 add(box(11,.5,.6),steel,V(0,UP-.2,-.75));add(box(11,.45,.6),steel,V(0,.24,base[0]));rects.push([0,base[0],11,.6]);
 let th1=.5;for(let i=0;i<60;i++)th1=Math.asin((BY-AY-nC*Math.cos(th1))/dC);const AZ=dC*Math.cos(th1)-nC*Math.sin(th1);
 let th0=th1-.05;for(let i=0;i<4000;i++){th0-=.0005;const y=AY+L*Math.sin(th0),z=AZ-L*Math.cos(th0);if(Math.hypot(BY-y,z)>5.93)break}
 if(extra)rects.push(...extra(AZ,th0,th1));
 start({primary:'back',secondary:['biceps'],cam,cam2,setup:{cam:scam},fault:{red:['hips','lower_back'],...(fcam?{cam:fcam}:{})},rects:[...rects,[0,(AZ-9+AZ)/2,3.4,10]],update(r,m){const b=m.bad,q=1-m.set;
  const t=lerp(th0,th1,r),A=V(0,AY,AZ),tl=t-(12*b+5*q)*D,tu=t+(12*b+9*q)*D,H=A.clone().add(V(0,Math.sin(tl),-Math.cos(tl)).multiplyScalar(7.94));
  pose({pelvis:H,pitch:-(90-tu/D),neck:8+8*q,head:3,clav:{e:lerp(2,-2,r),p:lerp(6,-13,r)},
   arm:(S,s)=>reach({G:V(gx*s,BY,0),k:V(under?s:-s,0,0),pole:under?V(.12*s,-1,lerp(.4,.55,r)):V(.5*s,-1,lerp(.4,.55,r))},q,{G:hand?hand(s):V(2.9*s,BY-3.2,1.2),via:V(2.7*s,BY-1.2,.7),pole:V(s,-.6,.2)}),
   leg:(h,s)=>({A:V(hx*s,AY,AZ),pole:V(0,1,0),foot:rot(X,ft==null?-(90-t/D)*.8:ft)})})}})}
// flat bench across the body, top at height y, centred on z
export function footBench(y,z,w=5.4){add(box(w,.55,2.6,.24),vinyl(),V(0,y-.275,z));add(box(w-1,.4,.6),steel,V(0,y-.75,z));for(const s of [1,-1]){add(box(.55,y-1.1,.55),steel,V((w/2-1)*s,(y-1.1)/2+.3,z));add(box(.65,.42,3),steel,V((w/2-1)*s,.24,z))}return [[w/2-1,z,.65,3],[1-w/2,z,.65,3]]}
// ---- seated row machines with a chest pad ----
export const PH=5.25; // hip height on the seat
export function rowBase({post=4.6,padY=8.85,len=9.6,backW=6.4}={}){add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,len),steel,V(0,.3,len/2-1.8));for(const [z,w] of [[-1.3,3.8],[len-2,backW]])add(box(w,.5,.9),steel,V(0,.3,z));
 add(box(2.1,3.7,.6,.26),vinyl(),V(0,padY,1.72));add(box(1.1,2.4,.2),steel,V(0,padY,2.1));add(box(.7,padY-.25,.7),steel,V(0,padY/2+.1,post));add(box(.5,.5,post-2),steel,V(0,padY-.25,(post+2)/2));
 return [[0,len/2-1.8,.9,len],[0,-1.3,3.8,.9],[0,len-2,backW,.9]]}
export const rowLeg=(H,s)=>({A:V(1.75*s,.71,2.4),pole:V(.15*s,1,.9)});
// lever turning about a floor-level pivot, handle at the top. style 'v' vertical grip, 'h' level overhand grip, 'a' vertical grip leaning in. set(a) turns it, G() and k() give the grip
export function lowLever(s,{PV=V(0,2.9,4.6),RR=6.05,X0=3.6,gx=2.55,style='v',R=1.6,n=2,own=false}={}){const g=new THREE.Group();g.position.copy(PV);scene.add(g);rod(V((X0-.35)*s,0,0),V((X0+.35)*s,0,0),.5,dark,g);const T=RR+.92;
 if(own){add(box(.55,PV.y,.9),steel,V((X0-.75)*s,PV.y/2+.1,PV.z));add(box(1.0,.5,4.6),steel,V((X0-.75)*s,.27,PV.z));add(box(2*X0-1.5,.5,.7),steel,V(0,.3,PV.z));rod(V((X0-1.05)*s,PV.y,PV.z),V(X0*s,PV.y,PV.z),.26,steel)}
 const ax=style==='h'?V(-s,0,0):style==='a'?V(-.42*s,1,0).normalize():V(0,1,0);
 if(style==='h'){tube([V(X0*s,0,0),V(X0*s,RR-1.1,0),V((gx+.95)*s,RR,0)],.21,steel,g);rod(V((gx+1.0)*s,RR,0),V((gx-.85)*s,RR,0),.17,dark,g);add(new THREE.SphereGeometry(.17,14,10),dark,V((gx-.85)*s,RR,0),g)}
 else{rod(V(X0*s,0,0),V(X0*s,T,0),.21,steel,g);const c=V(gx*s,RR,0);for(const d of [-.78,.95]){const e=c.clone().addScaledVector(ax,d);rod(V(X0*s,RR+d*.95,0),e,.12,chrome,g)}rod(c.clone().addScaledVector(ax,-.85),c.clone().addScaledVector(ax,1.02),.17,dark,g)}
 rod(V(X0*s,0,0),V(X0*s,.3,4.3),.21,steel,g);rod(V(X0*s,.3,4.1),V((X0+1.7)*s,.3,4.1),.2,chrome,g);stackPlates(X0+.45,s,V(0,.3,4.1),R,n,g);
 return {set(a){g.quaternion.copy(rot(X,a));return {G:V(gx*s,RR,0).applyQuaternion(g.quaternion).add(PV),k:ax.clone().applyQuaternion(g.quaternion)}}}}
// lever hanging from an overhead pivot (low row), weights behind the pivot
export function hangLever(s,{PV,RR,X0=3.9,gx=2.5}){const g=new THREE.Group();g.position.copy(PV);scene.add(g);rod(V((X0-.4)*s,0,0),V((X0+.35)*s,0,0),.48,dark,g);tube([V(X0*s,0,0),V(X0*s,-RR,0)],.21,steel,g);
 for(const d of [-.75,.75])rod(V(X0*s,-RR+d,0),V(gx*s,-RR+d,0),.12,chrome,g);rod(V(gx*s,-RR-.82,0),V(gx*s,-RR+.82,0),.17,dark,g);rod(V(X0*s,-RR,0),V(X0*s,-RR-.8,0),.21,steel,g);
 rod(V(X0*s,0,0),V(X0*s,2.0,-2.0),.21,steel,g);rod(V(X0*s,1.9,-1.9),V((X0+1.6)*s,1.9,-1.9),.2,chrome,g);stackPlates(X0+.45,s,V(0,1.9,-1.9),1.4,2,g);
 return {set(a){g.quaternion.copy(rot(X,-a));return {G:V(gx*s,-RR,0).applyQuaternion(g.quaternion).add(PV),k:V(0,1,0).applyQuaternion(g.quaternion)}}}}
// lever with the handle on the lifter's side of a pivot in front, weights beyond the pivot (pulldowns, high row). ax = grip direction in the lever
export function frontLever(s,{PV,R,X0=4.0,gx=3.0,ax=V(-s,0,0),wl=3.6,pr=1.75,n=2,weights=true}){const g=new THREE.Group();g.position.set(X0*s,PV.y,PV.z);scene.add(g);rod(V(-.35,0,0),V(.35,0,0),.5,dark,g);const a=ax.clone().normalize(),c=V((gx-X0)*s,0,-R),lvl=Math.abs(a.x)>.6;
 if(lvl){const e=c.clone().addScaledVector(a,-.95);tube([V(0,0,weights?wl+.3:0),V(0,0,-R+1.2),e],.21,steel,g);rod(c.clone().addScaledVector(a,-1),c.clone().addScaledVector(a,.85),.165,dark,g);add(new THREE.SphereGeometry(.165,14,10),dark,c.clone().addScaledVector(a,.85),g)}
 else{tube([V(0,0,weights?wl+.3:0),V(0,0,-R-.1)],.21,steel,g);for(const d of [-.8,.8]){const e=c.clone().addScaledVector(a,d);rod(V(0,0,-R+(d*a.z)),e,.12,chrome,g)}rod(c.clone().addScaledVector(a,-.85),c.clone().addScaledVector(a,.85),.165,dark,g)}
 if(weights){rod(V(0,0,wl),V(1.7*s,0,wl),.2,chrome,g);stackPlates(.45,s,V(0,0,wl),pr,n,g)}
 return {set(d){g.quaternion.copy(rot(X,d));return {G:c.clone().applyQuaternion(g.quaternion).add(g.position),k:a.clone().applyQuaternion(g.quaternion)}}}}
// seat, base beam and thigh pads of a pulldown machine
export function pdBase(z=5.4,len=9.4,w=6.4){add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.42,-.1));add(box(.8,4.0,.8),steel,V(0,2.2,.1));add(box(.9,.5,len),steel,V(0,.3,len/2-1.8));for(const [q,v] of [[-1.3,3.8],[len-2,w]])add(box(v,.5,.9),steel,V(0,.3,q));thighPads(z);return [[0,len/2-1.8,.9,len],[0,-1.3,3.8,.9],[0,len-2,w,.9]]}
// rope attachment held in both hands: two tails with a knob, joined at an eye that points at the pulley P. L = tail length above the hand
export function rope(L=2.8,r=.15,sg=1){const p=[0,1].map(()=>[link(r,dark),link(r*.87,dark),add(new THREE.SphereGeometry(.27,18,14),dark)]),eye=add(new THREE.SphereGeometry(.17,16,12),chrome),cab=link(.06,dark);
 return {set(o,P){const a=['L','R'].map(k=>o[k].G.clone().addScaledVector(o[k].k,-.5*sg)),M=a[0].clone().lerp(a[1],.5),h=a[0].distanceTo(a[1])/2,C=M.clone().addScaledVector(P.clone().sub(M).normalize(),Math.sqrt(Math.max(.2,L*L-h*h)));eye.position.copy(C);
  ['L','R'].forEach((k,i)=>{const e=o[k].G.clone().addScaledVector(o[k].k,.62*sg);p[i][0].set(a[i],e);p[i][1].set(a[i],C);p[i][2].position.copy(e)});cab.set(C,P)}}}
export const snap=o=>({L:{G:o.L.G.clone(),k:o.L.k.clone()},R:{G:o.R.G.clone(),k:o.R.k.clone()}});
// ---- deadlifts from the floor, blocks or pins. H [[r,y,z]..], p [[r,deg]..], gz [[r,z]..]; straight arms set the bar height, y0 = height of the resting bar
// flt: body changes at full mistake; slip = the bar runs down into the fingers, low = the changes stay at their full size at the start position
export function pullW(bar,{H,p,gz,gx=2.45,x=1.1,yaw=8,pole=.08,y0=2.25,flt=null,gp,grip=1,arch=0}){let dy=0;const f=(r0,m=M0,lift)=>{const q0=1-m.set,w=m.bad,r=q0>0?1-ss(.05,.95,m.set):r0,F={y:0,z:0,p:0,spine:0,bar:0,slip:0,...((w&&flt)||{})},lw=flt&&flt.low?1-.92*ss(.35,.95,r):1,w1=flt&&flt.low?w*lw:w*(1-ss(.5,1,r));
  if(w&&flt&&lift===undefined){const c=y0+(flt.low?1:.7)*(f(r0)-y0)-F.slip*w*clamp(r/.25);let e=0,y=0;for(let i=0;i<7;i++){y=f(r0,m,e);if(y>=c-.004&&!flt.low)break;e+=c-y}return y}
  let gy=0;const pt=keys(r,p)+F.p*w*lw,z=keys(r,gz)+F.bar*w*lw,sl=F.slip*w*clamp(r/.25),Ln=LEN+sl;
  const pz=keys(r,H.map(a=>[a[0],a[2]]))+F.z*w1;let py=keys(r,H.map(a=>[a[0],a[1]]))+dy*(1-clamp(r/.4))+F.y*w1+(lift||0);if(w)py=Math.min(py,.71+Math.sqrt(7.9**2-pz*pz));
  pose({pelvis:V(0,py,pz),pitch:pt,spine:F.spine*w,neck:-pt*.22+.2*F.spine*w,head:-pt*.12,clav:{e:-4,p:3+.2*F.spine*w},
   arm:(S,s)=>{gy=S.y-Math.sqrt(Ln*Ln-(S.z-z)**2-(gx-Math.abs(S.x))**2);return {G:V(gx*s,gy,z),k:V(-s,0,0),pole:V(.3*s,0,-1),...(gp!=null?{gp}:{}),gr:DIM.GR+sl,curl:q0>0?lerp(grip,.25,ss(0,.12,r)):lerp(grip,.42,F.slip?w:0)}},
   leg:(h,s)=>({A:V(x*s,.71,0),pole:V(pole*s,.05,1),foot:rot(Y,yaw*s)})});if(q0>0)bar.position.set(0,y0,keys(0,gz));else bar.position.set(0,gy,z);return gy};
 for(let i=0;i<8;i++)dy+=y0-f(0);return f}
export const CONV={H:[[0,5.5,-2.4],[.45,7.85,-2.0],[1,8.55,-.05]],p:[[0,58],[.45,53],[1,0]],gz:[[0,1.0],[.45,1.1],[1,1.24]]};
