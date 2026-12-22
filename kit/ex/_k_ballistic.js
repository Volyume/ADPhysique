// shared pieces for kettlebell swings, cleans, snatches, jerks, carries, windmills, get-ups
import {start,pose,apply,V,Q,D,lerp,ss,clamp,rot,box,add,rod,steel,dark,plate,out,DIM,THREE,scene,B,bi} from '../kit.js';
import {keys,footShadows,toe} from './_c_squat_hinge.js';
export * from '../kit.js';
export {keys,footShadows,toe};
export const X=V(1,0,0),Y=V(0,1,0),T=4.7;
export const LEN=DIM.LUP+DIM.LF+DIM.GR-.05;
// loop time <-> update value. The value climbs 0..1 over the first half and -1..0 over the second, so its size is 0 at both ends
export const t2r=t=>{const u=t/T;return u<=0||u>=1?0:u<=.5?2*u:2*u-2};
export const r2t=r=>(r>=0?r/2:(r+2)/2)*T;
// keyframed poses: [[t,{a:1,L:{x:2}}],...]; a channel may be left out of a key, it then runs through
const flat=(o,p='',q={})=>{for(const k in o){if(typeof o[k]==='number')q[p+k]=o[k];else if(Array.isArray(o[k]))o[k].forEach((v,i)=>q[p+k+i]=v);else if(k==='LR'){flat(o[k],'L.',q);flat(o[k],'R.',q)}else flat(o[k],p+k+'.',q)}return q};
export function track(K){const ch={};for(const [t,o] of K){const f=flat(o);for(const c in f)(ch[c]??=[]).push([t,f[c]])}
 for(const c in ch){const a=ch[c];if(a[0][0]>0)a.unshift([0,a[0][1]]);if(a[a.length-1][0]<T)a.push([T,a[a.length-1][1]])}
 return t=>{const p={};for(const c in ch)p[c]=keys(t,ch[c]);return p}}
// kettlebell with a real handle window. origin = middle of the handle, handle on local x, bell on local -y
export function kbell({r=.98,hw=.6}={}){const g=new THREE.Group();scene.add(g);const s=add(new THREE.SphereGeometry(r,48,32),plate,V(0,-r-.78,0),g);s.scale.set(1,.96,1);add(new THREE.CylinderGeometry(r*.62,r*.66,.14,40),dark,V(0,-r*1.9-.78,0),g);
 rod(V(-hw,0,0),V(hw,0,0),.165,steel,g);const hx=Math.min(hw*1.12,r*.76);for(const q of [1,-1]){add(new THREE.SphereGeometry(.165,16,12),steel,V(hw*q,0,0),g);rod(V(hw*q,0,0),V(hx*q,-(.9+r-.96*Math.sqrt(r*r-hx*hx)),0),.165,steel,g)}
 g.r=r;g.h=r*1.9+.85;g.c=()=>V(0,-r-.78,0).applyQuaternion(g.quaternion).add(g.position);
 g.place=(G,h,b)=>{const y=b.clone().normalize().negate(),x=h.clone().addScaledVector(y,-h.dot(y)).normalize(),z=x.clone().cross(y);g.position.copy(G);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};bells.push(g);return g}
export const bells=[];
// bell direction in the hand: phi 0 = beyond the knuckles (hanging, or bottoms-up), 128 = on the back of the forearm; dn blends to straight down
export const bellDir=(o,s,phi,dn=0)=>{const bk=o.f.clone().cross(o.k).multiplyScalar(-s),a=phi*D,d=o.f.clone().multiplyScalar(Math.cos(a)).addScaledVector(bk,Math.sin(a));return d.lerp(V(0,-1,0),clamp(dn)).normalize()};
// clean/snatch: the bell stays under the hand while the hand turns round it. w 0 = hanging, 1 = on the back of the forearm
export const turnDir=(o,s,phi,dn)=>{const w=clamp(phi/PHR),b=w*(1-w)*4;return bellDir(o,s,0,dn).lerp(bellDir(o,s,PHR,0),w).add(V(s*1.05*b,0,.55*b)).normalize()};
export const hold=(b,s,phi,dn=0)=>{const o=out[s>0?'L':'R'];b.place(o.G,o.k,bellDir(o,s,phi,dn))};
// arm from channels: a = angle of the hand round the shoulder (0 down, 90 forward, 180 up), e = reach 0..1, x = hand distance from the midline, k thumb, p elbow, c curl
// fl = weight of a fixed world grip point w
export const armOf=(p,q)=>(S,s)=>{const g=n=>p[q+'.'+n],dx=g('x')*s-S.x,L=LEN*g('e'),rr=Math.sqrt(Math.max(.01,L*L-dx*dx)),a=g('a')*D;
 const G=V(g('x')*s,S.y-rr*Math.cos(a),S.z+rr*Math.sin(a));if(g('fl'))G.lerp(V(g('w0')*s,g('w1'),g('w2')),clamp(g('fl')));{const v=G.clone().sub(S),l=v.length();if(l>LEN)G.copy(S).addScaledVector(v,LEN/l)}
 return {G,k:V(g('k0')*s,g('k1'),g('k2')),pole:V(g('p0')*s,g('p1'),g('p2')),curl:g('c')??1}};
// the kit leaves the thumb straight out along the handle; fold it over the handle and the fingers
const TW=[[.38,.40,-.10],[.12,.52,.10],[-.30,.50,.16]]; // aim points of the three thumb bones from the grip point: k, palm, f
export function thumbWrap(side,w=1){const s=side==='L'?1:-1,o=out[side],f=o.f,pm=f.clone().cross(o.k).multiplyScalar(s);if(w<=0)return;
 for(let j=1;j<=3;j++){const b0=B[bi[`finger1-${j}.${side}`]],pv=b0.p.clone(),[a,b_,c]=TW[j-1],to=o.G.clone().addScaledVector(o.k,a).addScaledVector(pm,b_).addScaledVector(f,c).sub(pv).normalize(),cur=b0.t.clone().sub(b0.h).applyQuaternion(b0.R).normalize(),q=Q().slerp(Q().setFromUnitVectors(cur,to),w);
  for(let i=j;i<=3;i++){const b=B[bi[`finger1-${i}.${side}`]];b.p.sub(pv).applyQuaternion(q).add(pv);b.R.premultiply(q)}}}
// legs and trunk from channels: sh shin lean, th thigh lean, pt trunk pitch; o = stance {x, yaw, z}
export function body(p,o={}){const x=o.x??1.55,yaw=o.yaw??14,dx=x-.99,c=Math.sqrt(1-(dx/7.95)**2)*.994,y0=p.heel||0;
 const H=V(p.hx||0,(p.hy||0)+.71+(DIM.LS*Math.cos(p.sh*D)+DIM.LT*Math.cos(p.th*D))*c,DIM.LS*Math.sin(p.sh*D)-DIM.LT*Math.sin(p.th*D));
 pose({pelvis:H,pitch:p.pt,yaw:p.yaw||0,roll:p.roll||0,side:p.side||0,twist:p.tw||0,spine:p.sp||0,neck:p.nk??-p.pt*.14,head:p.hd??-p.pt*.12,clav:{L:{e:p['L.ce']||0,p:p['L.cp']||0},R:{e:p['R.ce']||0,p:p['R.cp']||0}},
  arm:(S,s)=>armOf(p,s>0?'L':'R')(S,s),leg:o.leg||((h,s)=>{const f=toe(V(x*s,.71,o.z||0),s,y0,yaw*s);return {...f,pole:V(Math.sin((yaw+4)*D)*s,0,1)}})});for(const q of ['L','R'])thumbWrap(q,ss(.6,.95,p[q+'.c']??1));return H}
// ---------- named arm poses (left/right mirrored) ----------
export const A={
 free:{a:4,e:.985,x:2.75,k:[-.25,0,1],p:[.3,0,-1],c:.35,fl:0},
 rack:{a:88,e:.41,x:1.5,k:[-.5,.12,-.87],p:[.35,-1,-.05],c:1,fl:0},
 over:{a:179,e:.988,x:2.15,k:[-.8,0,-.6],p:[1,0,.35],c:1,fl:0,ce:9},
};
export const PHR=126; // bell angle in the rack and overhead
export function go(o){const {update,times,...e}=o,ts=times||[0,.45,.9,1.35,1.8,2.35,2.8,3.3,3.8,4.3];
 window.PROBE=(ti)=>probe(ti,update);window.t2r=t2r;window.probeAt=r=>apply(r);
 start({...e,phase:t2r,samples:o.samples||ts.map(t2r),views:(o.vt||[0,1.2,2.35]).map(t2r),update:r=>{update(r2t(r));bellShadows()}})}
// soft floor shadow under a moving bell
const fM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let sh=null;
export function bellShadows(){if(!sh){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');for(const [bl,a,r] of [[11,.4,24],[4,.55,22]]){g.filter=`blur(${bl}px)`;g.fillStyle=`rgba(0,0,0,${a})`;g.beginPath();g.arc(64,64,r,0,7);g.fill()}const tx=new THREE.CanvasTexture(c);
  sh=bells.map((b,i)=>{const m=new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(b.r*5.2,b.r*5.2),m);o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.position.y=.014+i*.002;o.onBeforeRender=()=>{m.opacity=fM.material.opacity*o.userData.k};scene.add(o);return o})}
 bells.forEach((b,i)=>{const c=b.c();sh[i].position.x=c.x;sh[i].position.z=c.z;sh[i].userData.k=clamp(1.05-(c.y-b.r)/3.2);sh[i].visible=sh[i].userData.k>.01})}
// ---- self test: how deep a bell, or an arm bone, sits in the body
let bm=null;function probe(t,update){bm??=scene.children.find(o=>o.isMesh&&o.geometry.attributes.rest&&o.geometry.attributes.rest.count>3000);const P=bm.geometry.attributes.position.array,R=bm.geometry.attributes.rest.array,res=[],n=P.length/3,v=V(0,0,0);
 const reg=i=>{const x=R[3*i],y=R[3*i+1],s=x>0?'L':'R',q=Math.abs(x);const d=(q-2.17)*.743+(5.83-y)*.669-0,u=d/2.57;return y>6.7?'head':q>1.9&&y>1.2&&u>.35&&(q-2.17)*.669-(5.83-y)*-.743>-9&&q>2.35?(u>2.05?'hand'+s:u>1.02?'fore'+s:'uparm'+s):y<-7.3?'foot'+s:y<-3?'shin'+s:y<-.6?'thigh'+s:'trunk'};
 for(const [j,b] of bells.entries()){if(!b.visible)continue;const c=b.c(),m={};for(let i=0;i<n;i++){v.set(P[3*i],P[3*i+1],P[3*i+2]);const d=b.r-v.distanceTo(c);if(d>.03){const k=reg(i);m[k]=Math.max(m[k]||0,d)}}for(const k in m)res.push('bell'+j+'>'+k+' '+m[k].toFixed(2));{let lo=9;const up=V(0,1,0).applyQuaternion(b.quaternion),q=b.c().addScaledVector(up,-b.r*.9-.07);lo=Math.min(c.y-b.r*.97,q.y-b.r*.64*Math.sqrt(Math.max(0,1-up.y*up.y)));if(lo<-.04)res.push('bell'+j+' FLOOR '+lo.toFixed(2))}
  for(const q of [0,1])if(j===0&&bells[1]&&q===0&&bells[1].visible){const d=2*b.r-bells[1].c().distanceTo(c);if(d>.02)res.push('bells '+d.toFixed(2))}}
 for(const s of ['L','R']){const o=out[s],m={};for(const [n1,p,q,rr] of [['fore',o.E,o.W,.32],['hand',o.W,o.G,.25],['up',o.S.clone().lerp(o.E,.45),o.E,.42]]){const d=q.clone().sub(p),L=d.lengthSq();for(let i=0;i<n;i++){const k=reg(i);if((k.endsWith(s)&&/hand|fore|uparm/.test(k))||(n1==='up'&&k==='trunk'&&0))continue;v.set(P[3*i],P[3*i+1],P[3*i+2]).sub(p);const u=clamp(v.dot(d)/L);v.addScaledVector(d,-u);const e=rr-v.length();if(e>(n1==='up'?.33:.05))m[n1+s+'>'+k]=Math.max(m[n1+s+'>'+k]||0,e)}}for(const k in m)res.push(k+' '+m[k].toFixed(2))}
 return res.join(', ')+(out.miss>.05?' MISS '+out.miss.toFixed(2):'')}

// ---------- hip hinge swings ----------
const BK=[-1,0,0],EB=[.55,-.2,-1];
export const ST={sh:0,th:1,pt:1};
export const HIKE={sh:9,th:50,pt:64},SET={sh:9,th:64,pt:73};

// mode: both | L | alt | double
export function swing({mode='both',cam=[31,9,-19]}={}){
 const dbl=mode==='double',two=mode==='both',x=dbl?2.75:1.85,r=dbl?.78:.98,yaw=dbl?22:18,bs=dbl?[kbell({r}),kbell({r})]:[kbell({r,hw:two||mode==='alt'?.86:.6})],h=bs[0].h;
 const gx=two?.43:dbl?.9:.28,k=dbl?[-.9,0,-.4]:[-1,0,0],zf=4.15,top=two?84:82;
 const hang={k,p:[.6,-.1,-1],c:1,phi:0};
 const W={x:gx,...hang},wk=a=>({...W,a,e:.985});
 const free=(a,x=3.1)=>({a,e:.95,x,k:[-.35,0,1],p:[.3,0,-1],c:.3,phi:0,fl:0});
 // the working hand(s) through the rep
 const S0={...ST},floor={...SET,dn:1},up={...ST,dn:0},bk={...HIKE,dn:0};
 const set=(who,a,f)=>who==='LR'?{LR:a}:who==='L'?{L:a,R:f}:{R:a,L:f};
 const who=two||dbl?'LR':'L',opp=w=>w==='L'?'R':'L';
 const F={...W,a:17,e:.985,fl:1,w:[gx,h,zf]},f=free;
 const K=[],put=(t,o)=>K.push([t,o]);
 if(dbl){put(0,{sh:2,th:5,pt:6,dn:0,LR:{...wk(15),x:1.6,k:[-.8,0,-.6]}});put(.1,{sh:2,th:5,pt:6,LR:{a:15,x:1.6}})}
 else{put(0,{...floor,...set(who,F,f(-6))});put(.12,{...floor,...set(who,F,f(-6))});put(.42,{dn:0,...set(who,{fl:0},{})})}
 const cyc=[.8,2.2,3.6],tops=[1.5,2.9];let w=who;
 cyc.forEach((t,i)=>{const last=i===2;put(t-.06,{...HIKE,dn:0});put(t+.06,{...HIKE});
  put(t,set(w,{...wk(-41),fl:0},f(-38)));
  if(!last){const tt=tops[i];put(tt-.22,{...ST});put(tt+.12,{...ST});
   const lat=two||mode==='alt'?.43:dbl?1.55:1.0;put(tt,set(w,{...wk(top),x:lat,e:.955,k:dbl?[-.9,0,-.4]:[-1,0,0]},mode==='alt'?{...f(top),x:.43,e:.955,k:[-1,0,0],c:.95}:f(38,2.9)));
   if(mode==='alt')w=opp(w)}});
 if(dbl){put(4.35,{sh:2,th:5,pt:6,LR:{...wk(15),x:1.6,k:[-.8,0,-.6]}})}
 else{put(4.05,{dn:.5,...set(w,{fl:.6},{})});put(4.3,{...floor,...set(w,F,f(-6))});put(4.7,{...floor,...set(w,F,f(-6))})}
 const tr=track(K);
 go({primary:'hamstrings',secondary:['glutes','back'],cam,vt:[0,.8,1.5],update(t){const p=tr(t);body(p,{x,yaw});
  if(two){const a=out.L,b=out.R,G=a.G.clone().lerp(b.G,.5);bs[0].place(G,V(1,0,0),bellDir(a,1,0,p.dn).add(bellDir(b,-1,0,p.dn)))}
  else if(dbl)[1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],d=bellDir(o,s,0);d.x*=.25;bs[i].place(o.G,o.k,d.normalize())})
  else if(mode==='alt'){const w=ss(1.42,1.58,t)-ss(2.82,2.98,t),q=.43*(ss(1.2,1.42,t)*(1-ss(1.58,1.8,t))+ss(2.6,2.82,t)*(1-ss(2.98,3.2,t))),a=out.L,b=out.R;
   bs[0].place(a.G.clone().add(V(-q,0,0)).lerp(b.G.clone().add(V(q,0,0)),w),V(1,0,0),bellDir(a,1,0,p.dn).lerp(bellDir(b,-1,0,p.dn),w))}
  else hold(bs[0],1,0,p.dn)}});
}

// ---------- cleans, snatches, presses (channels of the working arm) ----------
export const FREE=(a=4,x=2.85)=>({a,e:.965,x,k:[-.3,0,1],p:[.3,0,-1],c:.32,phi:0,fl:0});
export const PULL={a:35,e:.6,x:1.75,k:[-1,0,-.1],p:[.75,.1,-1],phi:0},TURN={a:70,e:.4,x:1.6,k:[-.8,.2,-.6],p:[.5,-.8,-.5],phi:64};
export const RACK={...A.rack,phi:PHR},OVER={...A.over,phi:PHR};
export const HANG={sh:7,th:36,pt:47};
export const DIP={sh:17,th:24,pt:2},CAMB=[30,9,-19];
// builder: sides that work ('L' or 'LR'), stance and bells
export function kb({sides='L',x=1.7,yaw=14,r,hw=.6,K,...e}){const dbl=sides==='LR';r??=dbl?.82:.98;const bs=[kbell({r,hw})];if(dbl)bs.push(kbell({r,hw}));
 const tr=track(K);go({...e,update(t){const p=tr(t);body(p,{x,yaw});
  (dbl?[1,-1]:[1]).forEach((s,i)=>{const q=s>0?'L.':'R.',o=out[q[0]],d=turnDir(o,s,p[q+'phi'],p.dn);if(dbl){const w=clamp(1-p[q+'phi']/40);d.x*=1-.8*w}bs[i].place(o.G,o.k,d.normalize())})}})}
export const FL=(o={})=>{const {dbl,h=2.71,z=.9}=o;return {...SET,dn:1,...(dbl?{LR:{a:-16,e:.985,x:.9,k:[-1,0,-.15],p:[.6,-.1,-1],c:1,phi:0,fl:1,w:[.9,h,z],ce:0}}:{L:{a:-16,e:.985,x:.28,k:[-1,0,0],p:[.6,-.1,-1],c:1,phi:0,fl:1,w:[.28,h,z],ce:0},R:FREE(-2)})}};
// one clean starting at t (bottom) that arrives in the rack at t+u; W wraps the working arm
export const cleanUp=(t,W,u=.8,px=1.75,bs=0)=>[...(bs?[[t+u*.24,W({a:-14,x:.35})]]:[]),[t+u*.42,{...ST,sh:3,th:14,pt:20,dn:.15,...W({a:8,e:.95,x:px-(bs?.95:.6),k:[-1,0,-.1],p:[.7,0,-1],phi:0})}],[t+u*.62,{...ST,dn:.75,...W({...PULL,x:px})}],[t+u*.82,{sh:4,th:7,pt:1,dn:.9,...W({...TURN})}],[t+u,{sh:5,th:9,pt:0,dn:1,...W(RACK)}],[t+u+.16,{...ST,...W(RACK)}]];
export const cleanDown=(t,W,u=.75,px=1.75)=>[[t,{...ST,dn:1,...W(RACK)}],[t+u*.27,{sh:2,th:5,pt:2,dn:.9,...W({...TURN})}],[t+u*.48,{sh:4,th:16,pt:18,dn:.75,...W({...PULL,a:30,e:.7,x:px})}],[t+u*.66,{sh:6,th:34,pt:42,dn:.15,...W({a:6,e:.96,x:px-.7,k:[-1,0,-.1],p:[.7,0,-1],phi:0})}]];
export const Lw=a=>({L:a}),Bw=a=>({LR:a});
export const sortK=(...a)=>a.flat(1).sort((p,q)=>p[0]-q[0]);
export const backL=(t,x=.28)=>[t,{...HIKE,dn:0,L:{a:-40,e:.985,x,k:[-1,0,0],p:[.6,-.1,-1],c:1,phi:0,fl:0,ce:0},R:FREE(-34,3.0)}];

export const snUp=(t,W,u=.95,x0=.28)=>[[t+u*.2,W({a:-12,x:x0+.05})],[t+u*.38,{sh:3,th:12,pt:17,dn:.1,...W({a:10,e:.965,x:.95,k:[-1,0,-.05],p:[.7,0,-1],phi:0})}],[t+u*.55,{...ST,dn:.5,...W({a:52,e:.66,x:1.75,k:[-1,0,-.1],p:[.8,.2,-.9],phi:0,ce:2})}],[t+u*.72,{...ST,dn:.8,...W({a:108,e:.47,x:1.95,k:[-.95,.1,-.3],p:[1,-.1,-.3],phi:40,ce:5})}],[t+u*.88,{sh:4,th:7,pt:1,dn:1,...W({a:155,e:.82,x:2.15,k:[-.9,0,-.5],p:[1,-.3,.2],phi:100,ce:8})}],[t+u,{sh:4,th:7,pt:1,dn:1,...W(OVER)}],[t+u+.18,{...ST,...W(OVER)}]];
export const snDown=(t,W,u=.95)=>[[t,{...ST,dn:1,...W(OVER)}],[t+u*.22,{...ST,dn:1,...W({a:150,e:.78,x:2.15,k:[-.9,0,-.5],p:[1,-.3,.1],phi:95,ce:7})}],[t+u*.42,{...ST,dn:.8,...W({a:100,e:.54,x:1.9,k:[-.95,.1,-.3],p:[1,-.1,-.3],phi:35,ce:3})}],[t+u*.6,{sh:2,th:5,pt:4,dn:.4,...W({a:52,e:.82,x:1.6,k:[-1,0,-.1],p:[.8,.1,-.9],phi:0,ce:0})}],[t+u*.78,{sh:4,th:20,pt:24,dn:.05,...W({a:12,e:.965,x:.95,k:[-1,0,-.05],p:[.7,0,-1]})}]];
export const frontF=(o={})=>{const f=FL(o);for(const k in f)if(f[k].fl){f[k].a=17;f[k].w=[f[k].x,f[k].w[1],4.15]}return f};
// press from the rack to lockout between t0 and t1, and back
export const press=(t0,t1,W)=>[[t0,W(RACK)],[lerp(t0,t1,.42),W({a:128,e:.5,x:1.85,k:[-.6,.08,-.8],p:[.8,-1,0],phi:PHR,ce:3})],[lerp(t0,t1,.72),W({a:160,e:.79,x:2.1,k:[-.72,0,-.7],p:[1,-.4,.2],phi:PHR,ce:7})],[t1,W(OVER)]];
export const lower=(t0,t1,W)=>press(0,1,W).map(([t,o])=>[lerp(t1,t0,t),o]);
// ---------- carries: small steps on the spot. arms(p) = channels for both arms
export function carry({arms,bells:bl,cam,bod={},lean=0,...e}){const n=6,t0=.12,t1=4.58,d=(t1-t0)/n,x=.98;const q=flat({...ST,pt:1.5,...bod,...arms}),bs=bl.map(o=>kbell(o));
 go({...e,cam,vt:[0,.5,1.24],times:[0,.5,1.24,2],update(t){const u=(t-t0)/d,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=Math.sin(Math.PI*ss(0,1,k)),L=u>0&&u<n?l:0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u));
  const p={...q,hx:-.17*Math.sin(Math.PI*clamp(u,0,n))*env,hy:-.05-.04*L};
  body(p,{leg:(h,s)=>{const a=s===sw?L:0,g=a*(1-k*.75);const f=rot(Y,6*s).multiply(rot(X,20*g));return {A:V(x*s,.71+1.15*a,.85*a),foot:f,pole:V(.05*s,0,1)}}});footShadows();
  bl.forEach((o,i)=>{const s=o.s;if(o.up)hold(bs[i],s,0,0);else if(o.hang)hold(bs[i],s,0,1);else hold(bs[i],s,PHR,0)})}})}
export const SIDE={a:2,e:.985,x:3.2,k:[-.1,0,1],p:[.5,0,-1],c:1,fl:0,phi:0};
export const BUP={a:131,e:.43,x:2.2,k:[-.35,0,-.94],p:[.25,-1,.2],c:1,fl:0,phi:0};
export const preB=t=>[t-.13,{L:{a:-13,x:.36}}];
