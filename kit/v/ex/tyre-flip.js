import {V,D,lerp,ss,clamp,rot,out,THREE,scene,track,mix,flat,go,twice,faultSeq,ST,FREE,softShadow,keys,thumbOf,LEN} from './_wG3.js';
import {pose,add,box,toe,footShadows,armOf} from './_wG2.js';
import {thumbWrap} from './_k_ballistic.js';
// one flip per loop. Everything is worked out on the ground, then drawn relative to a camera that travels with the lifter; floor lines pass underneath
const R=5.1,W=2.7,ZE=2.0,ZP=ZE+2*R,TR=2*R+W,X=V(1,0,0);
const rub=new THREE.MeshStandardMaterial({color:'#47443d',roughness:.94}),tyre=new THREE.Group();scene.add(tyre);
{const h=W/2,pr=[[3.0,-h+.35],[3.25,-h+.12],[3.9,-h+.0],[4.6,-h+.06],[4.92,-h+.3],[5.0,-h+.7],[5.0,h-.7],[4.92,h-.3],[4.6,h-.06],[3.9,h],[3.25,h-.12],[3.0,h-.35],[3.12,h-.62],[4.2,h-.55],[4.45,0],[4.2,-h+.55],[3.12,-h+.62],[3.0,-h+.35]].map(p=>new THREE.Vector2(...p));add(new THREE.LatheGeometry(pr,96),rub,null,tyre).material.side=THREE.DoubleSide;
 const g=box(.62,.92,.32,.06);for(let i=0;i<30;i++)for(const j of [0,1]){const a=(i+j*.5)/30*2*Math.PI,o=add(g,rub,V(5.0*Math.cos(a),(j?1:-1)*.72,5.0*Math.sin(a)),tyre);o.rotation.y=-a+Math.PI/2;o.rotation.order='YXZ';o.rotation.z=j?.35:-.35}
 for(const y of [h-.02,-h+.02]){const o=add(new THREE.TorusGeometry(3.95,.07,8,90),rub,V(0,y,0),tyre);o.rotation.x=Math.PI/2}}
// a point given on the flat tyre [y,z on the ground], after turning by a degrees over the far edge (and over the next edge past 90)
const turn=(y,z,a)=>{const f=(y,z,pz,a)=>{const c=Math.cos(a*D),s=Math.sin(a*D),dz=z-pz;return [y*c-dz*s,y*s+dz*c+pz]};let q=f(y,z,ZP,Math.min(a,90));if(a>90)q=f(q[0],q[1],ZP+W,a-90);return q};
const FO={hy:3.75,hz:-2.25,pt:56,sp:0,a:0,m:0,g:0,ce:-2,p:[.5,0,-1]};
const K=[[0,FO],[.3,FO],[.72,{hy:4.95,hz:-1.0,pt:46,a:17,g:0}],[1.02,{hy:7.0,hz:1.35,pt:29,a:37,m:0,p:[.7,-.1,-1]}],[1.18,{hy:7.7,hz:2.8,pt:22,a:50,m:0,p:[.9,-.6,-.6]}],[1.34,{hy:7.75,hz:4.3,pt:22,a:64,m:1,p:[.9,-.9,-.3]}],[1.56,{hy:7.6,hz:6.4,pt:24,a:84,m:1}],[1.74,{hy:7.6,hz:7.6,pt:24,a:97,m:1,p:[.8,-.8,-.3]}],[1.95,{hy:7.9,hz:7.9,pt:14,a:116,m:2,p:[.3,0,-1]}],[2.16,{hy:8.25,hz:8.1,pt:5,a:148,m:2,g:6.2}],[2.32,{hy:8.35,hz:8.5,pt:3,a:180}],[2.7,{hy:8.42,hz:10.4}],[3.1,{hy:8.42,hz:12.4,pt:3}],[3.45,{hy:7.8,hz:TR-.55,pt:14,m:2,g:TR-.8}],[3.75,{hy:5.6,hz:TR-1.6,pt:42,m:2.6}],[4.1,{...FO,hz:TR-2.25,a:180,m:3,g:TR}],[4.7,{...FO,hz:TR-2.25,a:180,m:3,g:TR}]];
// mistake: hips shoot up, the back rounds and does the lifting
const KB=[[0,FO],[.25,FO],[.55,{hy:5.9,hz:-2.2,pt:50,sp:44,a:7,ce:-2}],[.72,{hy:6.2,hz:-2.0,pt:47,sp:48,a:13}],[.8,{hy:6.2,hz:-2.0,pt:47,sp:48,a:13}],[4.7,{...FO,sp:0}]];
const STP=[[.74,1.0,1,3.0],[1.04,1.26,-1,5.2],[1.34,1.58,1,7.6],[2.2,2.55,-1,10.4],[2.62,2.98,1,TR],[3.04,3.34,-1,TR]];
const foot=(s,t)=>{let z=0,l=0;for(const [a,b,q,z1] of STP)if(q===s){const k=ss(a,b,t);if(k>0&&k<1)l=.6*Math.sin(Math.PI*k);z=lerp(z,z1,k)}return {z,l}};
const fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),NL=9,PER=TR/3,LN=[...Array(NL)].map(()=>{const m=new THREE.MeshBasicMaterial({color:'#000',transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(9,.16),m);o.rotation.x=-Math.PI/2;o.userData.nofit=1;o.onBeforeRender=()=>{m.opacity=Math.min(.55,fl.material.opacity*1.1)*o.userData.k};scene.add(o);return o});
const sh=softShadow(),tr=track(K),tb=track(KB),fs=flat({...FO,hy:8.5,hz:-1.2,pt:4,LR:FREE(6)});
go({phase:twice,follow:0,primary:'back',secondary:['glutes','quads'],cam:[31,9,-15],cam2:[29,9,17],setup:{cam:[31,9,-12]},vt:[0,1.02,1.56],times:[0,.72,1.02,1.3,1.56,1.9,2.3,3.1],fault:{red:['lower_back','upper_back'],cam:[34,8,-5],phase:faultSeq([[.1,.7,1.3,0,1],[.7,.8,1.5,1,1],[.8,.3,1.1,1,0],[.3,2.35,2.2],[2.35,4.65,1.6]])},update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t);if(m.bad>0)p=mix(p,tb(t),m.bad);const a=p.a,g=p.g;let y=p.hy,z=p.hz,pt=p.pt,sp=p.sp||0;if(q>0){y=lerp(y,fs.hy,q);z=lerp(z,fs.hz,q);pt=lerp(pt,fs.pt,q)}
 const w=V(0,0,-g),mode=p.m,push=clamp(mode)*(1-clamp(mode-1)),free=clamp(mode-1)*(1-clamp(mode-2)),again=clamp(mode-2),fz={};
 pose({pelvis:V(0,y,z).add(w),pitch:pt,spine:sp,neck:-pt*.22-sp*.1,head:-pt*.12,clav:{e:p.ce,p:4+.2*sp},
  arm:(S,s)=>{const el=turn(.34,ZE+.12,a),li={G:V(2.55*s,el[0],el[1]).add(w),k:V(s,0,0),pole:V(p.p0*s,p.p1,p.p2),curl:.85};let o=li;
   if(push>0){const e=turn(-.02,ZP-9.3,a),f=V(-.12*s,Math.cos(Math.max(0,90-a)*D*.6),.25).normalize(),n=V(0,-Math.sin((90-a)*D),Math.cos((90-a)*D));o={G:li.G.clone().lerp(V(2.3*s,e[0],e[1]).add(w).addScaledVector(n,-.02),push),k:li.k.clone().lerp(V(0,0,-1),Math.sin(Math.PI*push)*.7).lerp(thumbOf(f,n,s),push).normalize(),pole:li.pole,curl:lerp(.85,.08,push),f:f.clone().lerp(li.G.clone().sub(S).normalize(),1-push).normalize()}}
   if(mode>1||q>0){const A=armOf({...fs},s>0?'L':'R')(S,s),u=q>0?clamp(q*1.2):free>0||mode<=2?free:1-again;let B=o;if(mode>2){const e2=[.34,ZE+.12+TR];B={...li,G:V(2.55*s,e2[0],e2[1]).add(w)}}else if(mode>1){const e=turn(-.02,ZP-9.3,Math.min(a,99));B={...o,G:V(2.3*s,e[0],Math.min(e[1],S.z+g+5.2)).add(w),k:V(-s,0,0),curl:.1};delete B.f}
    o={G:B.G.clone().lerp(A.G,u).add(V(.3*s*Math.sin(Math.PI*u),0,.6*Math.sin(Math.PI*u))),k:B.k.clone().lerp(V(-.3*s,0,1),Math.min(1,u*1.3)).normalize(),pole:B.pole.clone().lerp(A.pole,u),curl:lerp(B.curl,.3,Math.min(1,u*3))}}
   const v=o.G.clone().sub(S),l=v.length();if(l>LEN)o.G.copy(S).addScaledVector(v,LEN/l);return o},
  leg:(h,s)=>{const f=foot(s,t),dz=h.z+g-f.z,hl=clamp((dz-1.6)*16,0,55)+(f.l>0?16*f.l:0),o=toe(V(1.45*s,.71,f.z-g),s,hl,12*s);o.A.y+=f.l;return {...o,pole:V(.3*s,.15,1)}}});
 for(const k of ['L','R'])thumbWrap(k,push>0?0:q>0?0:1-free);
 const c=turn(W/2,ZE+R,a);tyre.position.set(0,c[0],c[1]-g);tyre.quaternion.copy(rot(X,a));const e0=turn(0,ZE,a),e1=turn(W,ZE,a),e2=turn(0,ZP,a),e3=turn(W,ZP,a),zs=[e0,e1,e2,e3].map(v=>v[1]),z0=Math.min(...zs),z1=Math.max(...zs);sh((0),(z0+z1)/2-g,2*R*.96,(z1-z0)*.97,0,3);
 LN.forEach((o,i)=>{const n=NL*PER,zz=((i*PER-g+.8)%n+n)%n-13;o.position.set(0,.006,zz);o.userData.k=ss(-13,-7,zz)*(1-ss(18,25,zz))});footShadows();fl.visible=false}});
