// group wG, second file: explosive pulls, muscle-ups, sandbags. Built on the keyframe tools of _k_ballistic
import {pose,start,V,D,lerp,ss,clamp,rot,barbell,dumbbell,along,out,DIM,THREE,scene,add,rod,box,link,steel,chrome,dark,plate,vinyl} from '../kit.js';
import {body,track,mix,flat,go,twice,faultSeq,sortK,ST,FREE,OVER,HIKE,t2r,T,LEN,redArm,armOf} from './_k_ballistic.js';
import {keys,toe,footShadows} from './_c_squat_hinge.js';
export {pose,start,V,D,lerp,ss,clamp,rot,barbell,dumbbell,along,out,DIM,THREE,scene,add,rod,box,link,steel,chrome,dark,plate,vinyl,body,track,mix,flat,go,twice,faultSeq,sortK,ST,FREE,OVER,HIKE,t2r,T,LEN,redArm,armOf,keys,toe,footShadows};
const X=V(1,0,0),Y=V(0,1,0);
// barbell pulled from the floor. channels: legs and trunk as in body(); by, bz = bar height and world z (the arms never get longer than they are, so by 0 = hanging on straight arms), p elbow, ce/cp shoulders, fl 1 = bar rests on the floor
export function floorPull({bar,gx=2.5,x=1.1,yaw=8,y0=2.25,K,KB,S,...e}){const tr=track(K),tb=KB&&track(KB),fs=flat(S);let dh=0,B0=null;
 const run=(p,q)=>{const c={...p,hy:(p.hy||0)+dh*clamp(p.fl||0)};for(const s of 'LR'){c[s+'.ce']=p.ce||0;c[s+'.cp']=p.cp||0;c[s+'.c']=q>0?lerp(1,.25,clamp(q*8)):1}let G=null;
  body(c,{x,yaw,arm:(S_,s)=>{const dx=gx-Math.abs(S_.x),dz=p.bz-S_.z,hang=S_.y-Math.sqrt(Math.max(.05,(LEN-.015)**2-dx*dx-dz*dz));G??=V(0,Math.max(p.by||0,hang),p.bz);return {G:V(gx*s,G.y,G.z),k:V(-s,0,0),pole:V(p.p0*s,p.p1,p.p2),curl:c.c}}});return G};
 const p0=tr(0);for(let i=0;i<10;i++)dh+=y0-run(p0,0).y;
 go({phase:twice,follow:0,...e,update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t);if(tb&&m.bad>0)p=mix(p,tb(t),m.bad);if(q>0)p=mix(p,fs,q);const G=run(p,q);if(q>0)G.set(0,y0,p0.bz);bar.position.copy(G)}})}
export const TALL={sh:0,th:1,pt:1,heel:0,hy:0,fl:0,by:0,bz:1.25,p:[.3,0,-1],ce:-3,cp:3};
// muscle-up over a bar or rings at height y. Channels: u = height of the hands above the hip along the trunk, f = in front of it, pt trunk pitch, th/kn legs, p elbow, ce, tn turn of the hands (rings), fg false grip
export const legsHang=(p,ab=-3)=>(h,s)=>{const a=(p.th-0)*D,b=(p.th-p.kn)*D,K=h.clone().add(V(s*.02,-Math.cos(a)*DIM.LT,Math.sin(a)*DIM.LT)),A=K.clone().add(V(s*(p.lx||0),-Math.cos(b)*(DIM.LS-.01),Math.sin(b)*(DIM.LS-.01)));return {A,pole:V(0,Math.sin(a),Math.cos(a)),foot:rot(X,-(p.th-p.kn)+(p.pf??30))}};
export function muscleUp({y,gx=2.6,hands,after,K,KB,S,...e}){const tr=track(K),tb=KB&&track(KB),fs=flat(S);go({phase:twice,follow:0,...e,update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t);if(tb&&m.bad>0)p=mix(p,tb(t),m.bad);if(q>0)p=mix(p,fs,q);
  const a=p.pt*D,U=V(0,Math.cos(a),Math.sin(a)),F=V(0,-Math.sin(a),Math.cos(a)),g=p.g||0,H=V(0,y,0).addScaledVector(U,-p.u).addScaledVector(F,-p.f);const w=p.x??gx;
  pose({pelvis:H,pitch:p.pt,spine:p.sp||0,neck:p.nk||0,head:p.hd||0,clav:{e:p.ce||0,p:p.cp||0},arm:(S_,s)=>({G:V(w*s,y,0),k:V(-s,0,0),pole:V(p.p0*s,p.p1,p.p2),curl:1,...(hands?hands(s,p,S_):{})}),leg:legsHang(p)});after?.(p,q,H,w)}})}
// ---------- sandbag, long axis local x, end handles at x = +-2.75
export const cloth=new THREE.MeshStandardMaterial({color:'#575349',roughness:.96});
export function bag({R=1.22,half=2.45}={}){const g=new THREE.Group();scene.add(g);const P=[[0,-half-.1],[R*.37,-half-.07],[R*.7,-half+.13],[R*.92,-half+.55],[R,-half+1.3],[R*.985,0],[R,half-1.3],[R*.92,half-.55],[R*.7,half-.13],[R*.37,half+.07],[0,half+.1]].map(p=>new THREE.Vector2(...p)),c=new THREE.SplineCurve(P).getPoints(60).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),o=add(new THREE.LatheGeometry(c,64),cloth,null,g);o.rotation.z=Math.PI/2;o.scale.set(.86,1,1);
 for(const x of [-1.2,0,1.2]){const t=add(new THREE.TorusGeometry(R*.995,.05,8,72),dark,V(x,0,0),g);t.rotation.y=Math.PI/2;t.scale.set(1,.87,1)}return g}
// moving soft shadow under a loose object
const fM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');
export function softShadow(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.filter='blur(10px)';g.fillStyle='rgba(0,0,0,.75)';g.beginPath();g.roundRect(28,28,72,72,20);g.fill();const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);let k=1;o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.position.y=.014;o.onBeforeRender=()=>{m.opacity=fM.material.opacity*k};scene.add(o);
 return (x,z,w,d,h,fade=2.6)=>{o.position.x=x;o.position.z=z;o.scale.set(w*1.78,d*1.78,1);k=clamp(1-h/fade);o.visible=k>.01}}
// body from hip position and trunk pitch directly. channels hyp,hzp hip, pt, sp, heel; feet at x, yaw. arms(S,s,p)
export function lifter(p,{x=1.7,yaw=14,arm}){pose({pelvis:V(p.hx||0,p.hy,p.hz),pitch:p.pt,yaw:p.yw||0,roll:p.ro||0,twist:p.tw||0,side:p.sd||0,spine:p.sp||0,neck:p.nk??-p.pt*.2,head:p.hd??-p.pt*.12,clav:{L:{e:p.ce||0,p:p.cp||0},R:{e:p.ceR??p.ce??0,p:p.cp||0}},arm,leg:(h,s)=>({...toe(V(x*s,.71,0),s,p.heel||0,yaw*s),pole:V(Math.sin((yaw+6)*D)*s,.05,1)})})}
// gymnastic ring whose hoop may lean away from the forearm: put(G hand, k thumb, A anchor, side, lean 0..1)
const strapMat=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
export function leanRing(R=1.12){const g=new THREE.Group();scene.add(g);add(new THREE.TorusGeometry(R,.155,18,64),dark,null,g);const st=link(.09,strapMat),bk=add(box(.5,.5,.26,.08),steel);
 return (G,k,A,s,w=0)=>{const x=k.clone().normalize(),y=A.clone().sub(G).normalize().addScaledVector(V(s,0,0),.55*w);y.addScaledVector(x,-y.dot(x)).normalize();const z=x.clone().cross(y);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));g.position.copy(G).addScaledVector(y,R);const t=G.clone().addScaledVector(y,2*R+.1),d=A.clone().sub(t).normalize();st.set(t,A);bk.position.copy(t).addScaledVector(d,.3);bk.quaternion.setFromUnitVectors(Y,d)}}
// key poses of the muscle-up (u,f = hands in the frame of the trunk)
export const MU={hang:{u:11.78,f:.05,pt:-2,sp:0,th:2,kn:6,p:[.95,-.8,.45],ce:15,cp:0,nk:-6,hd:-8},hollow:{u:11.45,f:.5,pt:-10,sp:6,th:22,kn:8,p:[.9,-.9,.4],ce:8},pull:{u:8.2,f:2.1,pt:-25,sp:4,th:34,kn:14,p:[.85,-1,-.1],ce:0,nk:-2,hd:-4},chest:{u:5.7,f:1.85,pt:-13,sp:4,th:26,kn:16,p:[.75,-1,-.75],ce:-3,cp:-5,nk:2,hd:0},over:{u:4.55,f:1.62,pt:20,sp:8,th:16,kn:12,p:[.65,.25,-1],ce:7,cp:-3,nk:-10,hd:-6},dip:{u:3.75,f:1.55,pt:38,sp:5,th:20,kn:8,p:[.5,.5,-1],ce:6,cp:-4,nk:-16,hd:-6},press:{u:1.8,f:1.52,pt:27,sp:2,th:16,kn:5,p:[.5,.2,-1],ce:0,cp:2,nk:-12,hd:-5},top:{u:.02,f:1.42,pt:14,sp:0,th:10,kn:3,p:[.5,-.1,-1],ce:-5,cp:4,nk:-8,hd:-5}};
export const muKeys=(M=MU,o={})=>[[0,M.hang],[.12,M.hang],[.38,M.hollow],[.66,M.pull],[.76,{u:7.0,f:2.35,nk:2}],[.86,M.chest],[1.06,M.over],[1.24,M.dip],[1.36,M.dip],[1.68,M.press],[2.0,M.top],[2.35,M.top],[2.72,M.press],[3.02,M.dip],[3.24,M.over],[3.5,M.chest],[3.68,{u:7.0,f:2.35,nk:2}],[3.84,M.pull],[4.45,M.hang],[4.7,M.hang]];
// stuck halfway: pulls to chin height, stalls, sinks back
export const muStall=(M=MU,S={})=>{const st={...M.pull,u:7.6,f:1.0,pt:-8,th:14,kn:20,p:[.95,-1,.0],ce:3,nk:-14,hd:-10,...S};return [[0,M.hang],[.12,M.hang],[.4,{...M.hollow}],[.95,{...st,u:8.2}],[1.3,st],[1.5,{...st,u:7.75}],[1.7,{...st,u:7.55}],[1.9,{...st,u:7.8}],[2.6,M.hang],[4.7,M.hang]]};
export const muFault=faultSeq([[.1,1.3,1.5,0,1],[1.3,1.9,1.3,1,1],[1.9,2.55,.8,1,0],[.1,2.2,2.2],[2.2,4.6,2.0]]);
// hop up to the bar: start standing below it
export const muSetup=(y,M=MU)=>({...M.hang,u:y-8.5,th:1,kn:2,ce:19,pf:0});
// ribbed floor strip in the picture's own frame; ribs move past underneath. Returns set(ground shift)
export function ribs(z0,z1,gap,w=6.4){const lane=new THREE.Mesh(new THREE.PlaneGeometry(w,z1-z0),new THREE.MeshStandardMaterial({color:'#4a473f',roughness:.95}));lane.rotation.x=-Math.PI/2;lane.position.set(0,.005,(z0+z1)/2);lane.receiveShadow=true;scene.add(lane);
 const m=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.95}),L=Array.from({length:Math.ceil((z1-z0)/gap)+1},()=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,1),m);o.rotation.x=-Math.PI/2;o.position.y=.009;o.receiveShadow=true;scene.add(o);return o});
 return g=>{const o=((g%gap)+gap)%gap;L.forEach((l,i)=>{const a=z0+(i-1)*gap+o,p0=Math.max(z0,a),p1=Math.min(z1,a+.16);l.visible=p1-p0>.01;l.scale.y=Math.max(.01,p1-p0);l.position.z=(p0+p1)/2})}}
