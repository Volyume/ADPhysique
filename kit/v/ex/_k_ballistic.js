// shared pieces for kettlebell swings, cleans, snatches, jerks, carries, windmills, get-ups
import {start,pose,apply,V,Q,D,lerp,ss,clamp,rot,box,add,rod,steel,dark,plate,out,DIM,THREE,scene,B,bi} from '../kit.js';
import {keys,footShadows,toe} from './_c_squat_hinge.js';
export * from '../kit.js';
export {keys,footShadows,toe};
import {seq,redArm} from './_vf.js';
export {seq,redArm};
export const X=V(1,0,0),Y=V(0,1,0),T=4.7;
// blend channel set q into p by w
export const mix=(p,q,w)=>{if(!(w>0))return p;const o={...p};for(const c in q)o[c]=lerp(p[c]??(c.endsWith('.c')?1:0),q[c],w);return o};
// video timing: the whole loop is played once for each rep section; mistakes are lists of [from t,to t,seconds,bad from,bad to]
export const twice=t=>{const u=t/4.72*2;return u>=2?0:t2r((u%1)*T)};
export const faultSeq=S=>{const f=seq(S);return u=>{const [t,b]=f(u);return [t2r(t),b,b>0?1:0]}};
export const LEN=DIM.LUP+DIM.LF+DIM.GR-.05;
// loop time <-> update value. The value climbs 0..1 over the first half and -1..0 over the second, so its size is 0 at both ends
export const t2r=t=>{const u=t/T;return u<=0||u>=1?0:u<=.5?2*u:2*u-2};
export const r2t=r=>(r>=0?r/2:(r+2)/2)*T;
// keyframed poses: [[t,{a:1,L:{x:2}}],...]; a channel may be left out of a key, it then runs through
export const flat=(o,p='',q={})=>{for(const k in o){if(typeof o[k]==='number')q[p+k]=o[k];else if(Array.isArray(o[k]))o[k].forEach((v,i)=>q[p+k+i]=v);else if(k==='LR'){flat(o[k],'L.',q);flat(o[k],'R.',q)}else flat(o[k],p+k+'.',q)}return q};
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
export const turnDir=(o,s,phi,dn)=>{const w=clamp(phi/PHR),b=w*(1-w)*4;return bellDir(o,s,0,dn).lerp(bellDir(o,s,PHR,0),w).add(V(s*1.05*b,0,.85*b)).normalize()};
export const hold=(b,s,phi,dn=0)=>{const o=out[s>0?'L':'R'];b.place(o.G,o.k,bellDir(o,s,phi,dn))};
// arm from channels: a = angle of the hand round the shoulder (0 down, 90 forward, 180 up), e = reach 0..1, x = hand distance from the midline, k thumb, p elbow, c curl
// fl = weight of a fixed world grip point w
export const armOf=(p,q)=>(S,s)=>{const g=n=>p[q+'.'+n],dx=g('x')*s-S.x,L=LEN*g('e'),rr=Math.sqrt(Math.max(.01,L*L-dx*dx)),a=g('a')*D;
 const G=V(g('x')*s,S.y-rr*Math.cos(a),S.z+rr*Math.sin(a));if(g('fl'))G.lerp(V(g('w0')*s,g('w1'),g('w2')),clamp(g('fl')));if(g('bz'))G.z+=g('bz');{const v=G.clone().sub(S),l=v.length();if(l>LEN)G.copy(S).addScaledVector(v,LEN/l)}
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
  arm:o.arm||((S,s)=>armOf(p,s>0?'L':'R')(S,s)),leg:o.leg||((h,s)=>{const f=toe(V(x*s,.71,o.z||0),s,y0,yaw*s);return {...f,pole:V(Math.sin((yaw+4)*D)*s,0,1)}})});for(const q of ['L','R'])thumbWrap(q,ss(.6,.95,p[q+'.c']??1));return H}
// ---------- named arm poses (left/right mirrored) ----------
export const A={
 free:{a:4,e:.985,x:2.75,k:[-.25,0,1],p:[.3,0,-1],c:.35,fl:0},
 rack:{a:88,e:.41,x:1.5,k:[-.5,.12,-.87],p:[.35,-1,-.05],c:1,fl:0},
 over:{a:179,e:.988,x:2.15,k:[-.8,0,-.6],p:[1,0,.35],c:1,fl:0,ce:9},
};
export const PHR=126; // bell angle in the rack and overhead
export function go(o){const {update,times,phase,...e}=o,ts=times||[0,.45,.9,1.35,1.8,2.35,2.8,3.3,3.8,4.3];
 window.PROBE=(ti)=>probe(ti,update);window.t2r=t2r;window.OUT=out;window.BL=bells;window.probeAt=r=>apply(r);
 start({...e,phase:phase||t2r,samples:o.samples||ts.map(t2r),views:(o.vt||[0,1.2,2.35]).map(t2r),update:(r,m)=>{update(r2t(r),m);bellShadows()}})}
// soft floor shadow under a moving bell
const fM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let sh=null;
export function bellShadows(){if(!sh){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');for(const [bl,a,r] of [[11,.4,24],[4,.55,22]]){g.filter=`blur(${bl}px)`;g.fillStyle=`rgba(0,0,0,${a})`;g.beginPath();g.arc(64,64,r,0,7);g.fill()}const tx=new THREE.CanvasTexture(c);
  sh=bells.map((b,i)=>{const m=new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(b.r*5.2,b.r*5.2),m);o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.position.y=.014+i*.002;o.onBeforeRender=()=>{m.opacity=fM.material.opacity*o.userData.k};scene.add(o);return o})}
 bells.forEach((b,i)=>{const c=b.c();sh[i].position.x=c.x;sh[i].position.z=c.z;sh[i].userData.k=clamp(1.05-(c.y-b.r)/3.2);sh[i].visible=sh[i].userData.k>.01})}
// ---- self test: how deep a bell, or an arm bone, sits in the body
let bm=null;function probe(t,update){bm??=scene.children.find(o=>o.isMesh&&o.geometry.attributes.rest&&o.geometry.attributes.rest.count>3000);const P=bm.geometry.attributes.position.array,R=bm.geometry.attributes.rest.array,res=[],n=P.length/3,v=V(0,0,0);
 const reg=i=>{const x=R[3*i],y=R[3*i+1],s=x>0?'L':'R',q=Math.abs(x);const d=(q-2.17)*.743+(5.83-y)*.669-0,u=d/2.57;return y>6.7?'head':q>1.9&&y>1.2&&u>.35&&(q-2.17)*.669-(5.83-y)*-.743>-9&&q>2.35?(u>2.05?'hand'+s:u>1.02?'fore'+s:'uparm'+s):y<-7.3?'foot'+s:y<-3?'shin'+s:y<-.6?'thigh'+s:'trunk'};
 for(const [j,b] of bells.entries()){if(!b.visible)continue;const c=b.c(),m={};for(let i=0;i<n;i++){v.set(P[3*i],P[3*i+1],P[3*i+2]);const d=b.r-v.distanceTo(c);if(d>.11){const k=reg(i);m[k]=Math.max(m[k]||0,d)}}for(const k in m)res.push('bell'+j+'>'+k+' '+m[k].toFixed(2));{let lo=9;const up=V(0,1,0).applyQuaternion(b.quaternion),q=b.c().addScaledVector(up,-b.r*.9-.07);lo=Math.min(c.y-b.r*.97,q.y-b.r*.64*Math.sqrt(Math.max(0,1-up.y*up.y)));if(lo<-.04)res.push('bell'+j+' FLOOR '+lo.toFixed(2))}
  for(const q of [0,1])if(j===0&&bells[1]&&q===0&&bells[1].visible){const d=2*b.r-bells[1].c().distanceTo(c);if(d>.02)res.push('bells '+d.toFixed(2))}}
 {const m={};for(let i=0;i<n;i++)if(P[3*i+1]<-.08&&R[3*i+1]>-7.4){const k=reg(i);m[k]=Math.min(m[k]||0,P[3*i+1])}for(const k in m)res.push('floor '+k+' '+m[k].toFixed(2))}
 for(const s of ['L','R']){const o=out[s],m={};for(const [n1,p,q,rr] of [['fore',o.E,o.W,.32],['hand',o.W,o.G,.25],['up',o.S.clone().lerp(o.E,.45),o.E,.42]]){const d=q.clone().sub(p),L=d.lengthSq();for(let i=0;i<n;i++){const k=reg(i);if((k.endsWith(s)&&/hand|fore|uparm/.test(k))||(n1==='up'&&k==='trunk'&&0))continue;v.set(P[3*i],P[3*i+1],P[3*i+2]).sub(p);const u=clamp(v.dot(d)/L);v.addScaledVector(d,-u);const e=rr-v.length();if(e>(n1==='up'?.36:.08))m[n1+s+'>'+k]=Math.max(m[n1+s+'>'+k]||0,e)}}for(const k in m)res.push(k+' '+m[k].toFixed(2))}
 return res.join(', ')+(out.miss>.05?' MISS '+out.miss.toFixed(2):'')}

// ---------- hip hinge swings ----------
const BK=[-1,0,0],EB=[.55,-.2,-1];
export const ST={sh:0,th:1,pt:1};
export const HIKE={sh:9,th:50,pt:64},SET={sh:9,th:64,pt:73};

// mode: both | L | alt | double
export const SQAT={sh:27,th:79,pt:24};
// flt: 'squat' the bell is squatted up | 'twist' the trunk turns with the one-sided load | 'early' the hands swap too low
export function swing({mode='both',cam=[31,9,-19],flt='squat',...ex}={}){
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
 const mk=bad=>{const sq=bad&&flt==='squat',HK=sq?SQAT:HIKE,K=[],put=(t,o)=>K.push([t,o]);
 if(dbl){put(0,{sh:2,th:5,pt:6,dn:0,LR:{...wk(15),x:1.6,k:[-.8,0,-.6]}});put(.1,{sh:2,th:5,pt:6,LR:{a:15,x:1.6}})}
 else{put(0,{...floor,...set(who,F,f(-6))});put(.12,{...floor,...set(who,F,f(-6))});put(.42,{dn:0,...set(who,{fl:0},{})})}
 const cyc=[.8,2.2,3.6],tops=[1.5,2.9];let w=who;
 cyc.forEach((t,i)=>{const last=i===2;put(t-.06,{...HK,dn:0});put(t+.06,{...HK});
  put(t,set(w,{...wk(sq?-13:-41),fl:0},f(sq?-10:-38)));
  if(!last){const tt=tops[i];put(tt-.22,{...ST});put(tt+.12,{...ST});
   const lat=two||mode==='alt'?.43:dbl?1.55:1.0;put(tt,set(w,{...wk(top),x:lat,e:.955,k:dbl?[-.9,0,-.4]:[-1,0,0]},mode==='alt'?{...f(top),x:.43,e:.955,k:[-1,0,0],c:.95}:f(38,2.9)));
   if(bad&&flt==='early'&&i===0)put(1.14,{L:{...wk(47),x:.43,e:.86},R:{...f(47),x:.43,e:.86,k:[-1,0,0],c:.95}});
   if(mode==='alt')w=opp(w)}});
 if(dbl){put(4.35,{sh:2,th:5,pt:6,LR:{...wk(15),x:1.6,k:[-.8,0,-.6]}})}
 else{put(4.05,{dn:.5,...set(w,{fl:.6},{})});put(4.3,{...floor,...set(w,F,f(-6))});put(4.7,{...floor,...set(w,F,f(-6))})}
 return K.sort((a,b)=>a[0]-b[0])};
 const tr=track(mk(0)),tb=track(mk(1)),keep=[],up_=FREE(6,2.75),fs=flat(dbl?{sh:9,th:62,pt:74,dn:1,LR:{fl:1,w:[1.25,h,1.55],k:[-1,0,-.1]}}:{...ST,dn:1,LR:{...up_,fl:0}});
 go({phase:twice,follow:0,primary:'hamstrings',secondary:['glutes','back'],cam,vt:[0,.8,1.5],...ex,update(t,m={set:1,bad:0}){const sq_=1-m.set,bd=m.bad;let p=tr(t);if(bd>0){p=mix(p,tb(t),bd);if(flt==='twist'){p.tw=(p.tw||0)+34*bd;p.yaw=(p.yaw||0)+12*bd;p.side=6*bd}}if(sq_>0)p=dbl?mix(p,fs,sq_):setupMix(p,fs,sq_);body(p,{x,yaw});
  if(two){const a=out.L,b=out.R,G=a.G.clone().lerp(b.G,.5);bs[0].place(G,V(1,0,0),bellDir(a,1,0,p.dn).add(bellDir(b,-1,0,p.dn)));waits(bs[0],keep,0,1,sq_,t)}
  else if(dbl)[1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],d=bellDir(o,s,0);d.x*=.25;if(sq_>0)d.lerp(V(0,-1,0),sq_);bs[i].place(o.G,o.k,d.normalize())})
  else if(mode==='alt'){const sf=.36*bd,w=ss(1.42-sf,1.58-sf,t)-ss(2.82,2.98,t),q=.43*(ss(1.2-sf,1.42-sf,t)*(1-ss(1.58-sf*.8,1.8-sf*.8,t))+ss(2.6,2.82,t)*(1-ss(2.98,3.2,t))),a=out.L,b=out.R;
   bs[0].place(a.G.clone().add(V(-q,0,0)).lerp(b.G.clone().add(V(q,0,0)),w),V(1,0,0),bellDir(a,1,0,p.dn).lerp(bellDir(b,-1,0,p.dn),w));waits(bs[0],keep,0,1,sq_,t)}
  else {hold(bs[0],1,0,p.dn);waits(bs[0],keep,0,1,sq_,t)}}});
}

// ---------- cleans, snatches, presses (channels of the working arm) ----------
export const FREE=(a=4,x=2.85)=>({a,e:.965,x,k:[-.3,0,1],p:[.3,0,-1],c:.32,phi:0,fl:0});
export const PULL={a:35,e:.6,x:1.75,k:[-1,0,-.1],p:[.75,.1,-1],phi:0},TURN={a:70,e:.4,x:1.6,k:[-.8,.2,-.6],p:[.5,-.8,-.5],phi:64};
export const RACK={...A.rack,phi:PHR},OVER={...A.over,phi:PHR};
export const HANG={sh:7,th:36,pt:47};
export const DIP={sh:17,th:24,pt:2},CAMB=[30,9,-19];
// builder: sides that work ('L' or 'LR'), stance and bells
// KB = keyframes of the faulty movement, S = channels of the first setup pose, stay = the bell waits on the floor during the setup
export function kb({sides='L',x=1.7,yaw=14,r,hw=.6,K,KB,S,stay=0,after,...e}){const dbl=sides==='LR';r??=dbl?.82:.98;const bs=[kbell({r,hw})];if(dbl)bs.push(kbell({r,hw}));
 const tr=track(K),tb=KB&&track(KB),fs=S&&flat(S),keep=[];go({phase:twice,follow:0,...e,update(t,m={set:1,bad:0}){const sq=1-m.set;let p=tr(t);if(tb&&m.bad>0)p=mix(p,tb(t),m.bad);if(sq>0)p=setupMix(p,fs,sq);body(p,{x,yaw});
  (dbl?[1,-1]:[1]).forEach((s,i)=>{const q=s>0?'L.':'R.',o=out[q[0]],d=turnDir(o,s,p[q+'phi'],p.dn);if(dbl){const w=clamp(1-p[q+'phi']/40);d.x*=1-.8*w}bs[i].place(o.G,o.k,d.normalize());waits(bs[i],keep,i,stay,sq,t)});after?.(t,m,bs,p)}})}
// setup blend: hands open early and pass in front of the legs
export function setupMix(p,fs,q){const o=mix(p,fs,q);for(const k of ['L','R'])if(fs[k+'.c']!=null&&fs[k+'.c']<.9)o[k+'.c']=lerp(p[k+'.c']??1,fs[k+'.c'],clamp(q*5));for(const k of ['L','R'])if(fs[k+'.bz'])o[k+'.bz']=fs[k+'.bz']*Math.sin(Math.PI*q);return o}
export const waits=(b,keep,i,stay,q,t)=>{if(!stay)return;if(q>0&&keep[i]){b.position.copy(keep[i][0]);b.quaternion.copy(keep[i][1])}else if(t===0)keep[i]=[b.position.clone(),b.quaternion.clone()]};
export const FL=(o={})=>{const {dbl,h=2.71,z=1.65}=o;return {...SET,dn:1,...(dbl?{LR:{a:-9,e:.985,x:.9,k:[-1,0,-.15],p:[.6,-.1,-1],c:1,phi:0,fl:1,w:[.9,h,z],ce:0}}:{L:{a:-9,e:.985,x:.28,k:[-1,0,0],p:[.6,-.1,-1],c:1,phi:0,fl:1,w:[.28,h,z],ce:0},R:FREE(-2)})}};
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
// setup(q,p) returns the channels of the setup, bad = channels of the mistake
export function carry({arms,bells:bl,cam,bod={},lean=0,setup:su,setupPose,bad,fault,...e}){const n=6,t0=.12,t1=4.58,d=(t1-t0)/n,x=.98;const q=flat({...ST,pt:1.5,...bod,...arms}),bs=bl.map(o=>kbell(o)),fb=bad&&flat(bad);
 go({phase:twice,...e,setup:su,fault:{phase:u=>[t2r(Math.min(T,u*T*1.0)),ss(.06,.28,u)*(1-ss(.52,.68,u)),1],...fault},cam,vt:[0,.5,1.24],times:[0,.5,1.24,2],update(t,mo={set:1,bad:0}){const sq=1-mo.set;const u=(t-t0)/d,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=Math.sin(Math.PI*ss(0,1,k)),L=u>0&&u<n?l:0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u));
  let p={...q,hx:-.17*Math.sin(Math.PI*clamp(u,0,n))*env,hy:-.05-.04*L};if(fb&&mo.bad>0)p=mix(p,fb,mo.bad);if(sq>0&&setupPose)p=setupPose(sq,p);
  body(p,{leg:(h,s)=>{const a=s===sw?L:0,g=a*(1-k*.75);const f=rot(Y,6*s).multiply(rot(X,20*g));return {A:V(x*s,.71+1.15*a,.85*a),foot:f,pole:V(.05*s,0,1)}}});footShadows();
  bl.forEach((o,i)=>{const s=o.s;if(p[(s>0?'L':'R')+'.phi']!=null&&!o.hang&&(sq>0||mo.bad>0)){const ou=out[s>0?'L':'R'];bs[i].place(ou.G,ou.k,o.up?bellDir(ou,s,p[(s>0?'L':'R')+'.phi'],p.dn||0):turnDir(ou,s,p[(s>0?'L':'R')+'.phi'],p.dn||0))}else if(o.up)hold(bs[i],s,0,0);else if(o.hang)hold(bs[i],s,0,1);else hold(bs[i],s,PHR,0)})}})}
export const SIDE={a:2,e:.985,x:3.2,k:[-.1,0,1],p:[.5,0,-1],c:1,fl:0,phi:0};
export const BUP={a:131,e:.43,x:2.2,k:[-.35,0,-.94],p:[.25,-1,.2],c:1,fl:0,phi:0};
export const preB=t=>[t-.13,{L:{a:-13,x:.36}}];
// plain r = 0..1 exercises (start pose .. end of the range)
export function goR(e){window.PROBE=t=>probe(t);window.t2r=t=>Math.min(1,t);window.OUT=out;window.BL=bells;window.probeAt=r=>apply(r);const u=e.update;start({...e,update:(r,m)=>{u(r,m);bellShadows()}})}
// turn the head left (+) or right after pose()
const kids=n=>{const s=new Set([bi[n]]);B.forEach((b,i)=>{if(s.has(b.parent))s.add(i)});return [...s]},NK=kids('neck01'),HK=kids('head');
export function headTurn(deg,tilt=0){for(const [l,n] of [[NK,'neck01'],[HK,'head']]){const b0=B[bi[n]],pv=b0.p.clone(),ax=Y.clone().applyQuaternion(b0.R),fw=V(0,0,1).applyQuaternion(b0.R),q=rot(ax,deg/2).multiply(rot(fw,tilt/2));for(const i of l){const b=B[i];b.p.sub(pv).applyQuaternion(q).add(pv);b.R.premultiply(q)}}}
// moving soft contact shadows: list of [x,z,w,d,height above the floor]
let bl=null;export function blobs(list){if(!bl){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.filter='blur(10px)';g.fillStyle='rgba(0,0,0,.75)';g.beginPath();g.roundRect(28,28,72,72,24);g.fill();const tx=new THREE.CanvasTexture(c);
  bl=list.map((_,i)=>{const m=new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.position.y=.012+i*.001;o.onBeforeRender=()=>{m.opacity=fM.material.opacity*o.userData.k};scene.add(o);return o})}
 fM.visible=false;list.forEach(([x,z,w,d,h],i)=>{const o=bl[i];o.position.x=x;o.position.z=z;o.scale.set(w*1.75,d*1.75,1);o.userData.k=clamp(1-h/1.6);o.visible=o.userData.k>.01})}
// ---------- windmill: the left arm holds the bell, the right hand reaches down inside the right foot ----------
const REST=B[bi.spine01];
export function windmill(high){const b=kbell({}),x=1.95,fy=-34;
 goR({cam2:[-28,7,20],setup:{cam:[24,6,28]},fault:high?{red:['shoulders','neck']}:{red:['lower_back','hips'],cam:[-9,6,34]},first:'lower',primary:'abs',secondary:['adductors','front_delts'],cam:high?[24,6,28]:[24,6,28],update(r,m={set:1,bad:0}){const e=r,q=1-m.set,bd=m.bad,sb=high?0:bd,pp=q>0&&high?pT(1-q):null;
  const H=V(lerp(0,.95,e),lerp(8.53,8.28,e)-.05*Math.sin(Math.PI*e),lerp(0,-1.5,e)),yaw=lerp(lerp(-10,-42,e),-30,sb);if(sb)H.lerp(V(.45,8.45,-.1),sb);
  const ac=o=>S=>V(o.x,o.y,o.z).applyQuaternion(B[bi.spine01].R);
  pose({pelvis:H,yaw,pitch:lerp(lerp(1,86,e),4,sb),roll:lerp(lerp(0,24,ss(.1,1,e)),14,sb),side:46*sb,twist:lerp(lerp(6,46,ss(.05,1,e)),4,sb),spine:lerp(0,3,e)+(high?0:18*q),neck:lerp(high?-6:0,-6,e)+(high?0:10*q),head:lerp(high?-6:0,-4,e),clav:{L:{e:high?8:0,p:lerp(0,-8,e)},R:{e:0,p:lerp(0,12,e)}},
   arm:(S,s)=>{if(s>0){if(high&&(q>0||bd>0)){const G=V(S.x+.05,S.y+Math.sqrt((LEN*.988)**2-.01),S.z);if(bd>0){const d=V(.10,1,0).lerp(V(-.15,.62,.78),bd).normalize();G.lerp(S.clone().addScaledVector(d,LEN*.985),ss(0,.25,bd));}
       if(pp){const A_=armOf(pp,'L')(S,s);return {G:G.lerp(A_.G,clamp(q*5)),k:V(-.8,0,-.6).lerp(A_.k.clone().normalize(),clamp(q*5)),pole:A_.pole}}return {G,k:V(-.8,0,-.6),pole:V(1,0,.35)}}
      if(high)return {G:V(S.x+.05,S.y+Math.sqrt((LEN*.988)**2-.01),S.z),k:V(-.8,0,-.6),pole:V(1,0,.35)};
      const R=B[bi.spine01].R,a=RACK.a*D,dx=RACK.x-2.17,rr=Math.sqrt((LEN*RACK.e)**2-dx*dx),o=V(dx,-rr*Math.cos(a),rr*Math.sin(a)).applyQuaternion(R),n=(k)=>V(...k).applyQuaternion(R);return {G:S.clone().add(o),k:n(RACK.k),pole:n([RACK.p[0]+.8*q,RACK.p[1],RACK.p[2]])}}
     const G=V(lerp(-2.9,-2.35,e),lerp(8.15,1.12,e),lerp(.75,2.75,ss(0,.8,e)));const v=G.clone().sub(S),l=v.length();if(l>LEN)G.copy(S).addScaledVector(v,LEN/l);
     return {G,k:V(lerp(.2,.35,e),0,1),pole:V(-.6,.1,-.8),curl:lerp(.3,.12,e)}},
   leg:(h,s)=>({A:V(x*s,.71,0),foot:rot(Y,fy+(s>0?6:-4)),pole:V(Math.sin(fy*D),0,Math.cos(fy*D))})});
  for(const q of ['L'])thumbWrap(q);headTurn(lerp(0,high?84:10,ss(.1,.9,e))-(high?96*bd:0));hold(b,1,PHR)}});
}
// ---------- get-up. s = stage: 0 lying, 1 on the elbow, 2 on the hand, 3 hips up, 4 knee under, 5 half kneeling, 6 standing ----------
const HP=V(-5.0,.12,-1.65),HF=V(-.53,0,.85).normalize();
const GU=[
 {H:[0,1.12,0],u:[0,0,-1],l:[1,0,0],sp:0,sd:0,tw:0,nk:0,hd:0,ht:0,ra:[-1.75,.62,7.75],rp:[-.12,1,.1],rf:-84,rt:0,lp:[.18,.5,1],hw:1,ha:[0,0,0],hp:[-.8,-.1,-.6],hy:8},
 {H:[-.12,1.14,0],u:[-.22,.50,-.84],l:[.88,.46,0],sp:10,sd:0,tw:4,nk:-6,hd:-4,ht:12,ra:[-1.75,.62,7.75],rp:[-.12,1,.1],rf:-84,rt:0,lp:[.18,.5,1],hw:1,ha:[0,0,0],hp:[.1,-1,-.35],hy:8},
 {H:[-.1,1.2,-.05],u:[-.28,.85,-.42],l:[.90,.42,0],sp:4,sd:0,tw:4,nk:-20,hd:-18,ht:14,ra:[-1.75,.62,7.7],rp:[-.12,1,.1],rf:-84,rt:0,lp:[.18,.5,1],hw:1,ha:[0,0,0],hp:[-.3,.1,-1],hy:8},
 {H:[-.3,3.2,.1],u:[-.52,.62,-.52],l:[.72,.70,0],sp:0,sd:0,tw:4,nk:-16,hd:-14,ht:40,ra:[-1.6,.75,6.5],rp:[-.2,1,.5],rf:-60,rt:0,lp:[.18,.4,1],hw:1,ha:[0,0,0],hp:[-.3,.1,-1],hy:6},
 {H:[-.45,4.5,-.35],u:[-.60,.71,-.36],l:[.76,.65,0],sp:0,sd:30,tw:3,nk:-6,hd:-6,ht:62,ra:[-1.35,.71,-5.4],rp:[-.05,-1,.5],rf:66,rt:1,lp:[.18,.4,1],hw:1,ha:[0,0,0],hp:[-.3,.1,-1],hy:4},
 {H:[-.1,4.12,-.25],u:[0,1,0],l:[1,0,0],sp:0,sd:0,tw:0,nk:-20,hd:-18,ht:8,ra:[-1.35,.71,-5.4],rp:[-.05,-1,.5],rf:66,rt:1,lp:[.15,.4,1],hw:0,ha:[-3.0,-5.6,.35],hp:[-.4,0,-1],hy:0},
 {H:[0,8.5,3.2],u:[0,1,.02],l:[1,0,0],sp:0,sd:0,tw:0,nk:-20,hd:-18,ht:8,ra:[-1.4,.71,3.2],rp:[-.12,0,1],rf:0,rt:0,lp:[.12,0,1],hw:0,ha:[-2.95,-5.8,.35],hp:[-.4,0,-1],hy:0}];
const MIDS=[[3.35,{ra:[-1.5,1.0,3.6],rp:[-.7,.1,1],rf:-20}],[3.6,{ra:[-1.6,1.0,.6],rp:[-.8,-.35,.95],rf:20}],[3.82,{ra:[-1.5,.9,-2.6],rp:[-.5,-.75,.75],rf:50}],[4.5,{hw:.35}],[5.45,{H:[.05,6.3,1.35],u:[0,.98,.16],ra:[-1.3,.71,-3.4],rp:[-.08,-.2,1],rf:50,rt:.75}],[5.72,{ra:[-1.35,1.75,.6],rp:[-.08,.1,1],rf:18,rt:0}]];
let gt=null;
const trackS=()=>{const ch={};const put=(t,o)=>{const f=flat(o);for(const c in f)(ch[c]??=[]).push([t,f[c]])};[...GU.map((o,i)=>[i,o]),...MIDS].sort((a,b)=>a[0]-b[0]).forEach(([t,o])=>put(t,o));return s=>{const p={};for(const c in ch)p[c]=keys(clamp(s,0,6),ch[c]);return p}};
export function getup(b,s,{q=0,bad:bd=0}={}){gt??=trackS();const p=gt(s),v=n=>V(p[n+0],p[n+1],p[n+2]),u=v('u').normalize(),l=v('l');l.addScaledVector(u,-l.dot(u)).normalize();const f=l.clone().cross(u),E=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(l,u,f),'YZX');
 const LA=V(1.4,.71,3.2),H=v('H');
 pose({pelvis:H,yaw:E.y/D,roll:E.z/D,pitch:E.x/D,spine:p.sp,side:p.sd,twist:p.tw,neck:p.nk+(p.rest||0),head:p.hd,clav:{L:{e:6,p:0},R:{e:p.hy,p:0}},
  arm:(S,sd)=>{if(sd>0){const G=V(S.x+.03,S.y+LEN*.988,S.z);if(bd>0)G.lerp(S.clone().addScaledVector(V(.42,1,.62).normalize(),LEN*.985),bd);if(q>0){const w=1-q;const G0=V(S.x+1.2,3.97,S.z+1.95);G.set(lerp(G0.x,G.x,ss(0,1,w)),lerp(G0.y,G.y,w),lerp(G0.z,G.z,ss(0,1,w)))}return {G,k:V(-.8,0,-.6),pole:V(1,0,.35).lerp(V(1,-1.1,1.1),q)}}
   const P=HP.clone(),fr=S.clone().add(v('ha')),w=clamp(p.hw),G=fr.lerp(P,w),d=G.clone().sub(S),L=d.length(),mx=LEN+.3*w*w*w;if(L>mx)G.copy(S).addScaledVector(d,mx/L);
   const free=V(-.05,-1,.1),f=w>.02?free.lerp(HF,ss(0,.8,w)).normalize():null,pole=v('hp').normalize();
   // the elbow may rest on the floor, never sink into it
   if(f){const W=G.clone().addScaledVector(f,-DIM.GR).setY(G.y+.3*w),n=W.clone().sub(S),dd=Math.min(n.length(),DIM.LUP+DIM.LF-.02);n.normalize();const ca=(DIM.LUP**2+dd*dd-DIM.LF**2)/(2*DIM.LUP*dd),sa=Math.sqrt(Math.max(0,1-ca*ca))*DIM.LUP,by=S.y+n.y*ca*DIM.LUP,up=Y.clone().addScaledVector(n,-n.y).normalize(),h0=.66;
    const pp=pole.clone().addScaledVector(n,-pole.dot(n)).normalize(),y0=by+pp.y*sa;if(y0<h0&&sa>.01){const c=clamp((h0-by)/sa/up.y,-1,1),sd_=pp.clone().addScaledVector(up,-pp.dot(up));if(sd_.length()<.05)sd_.set(-1,0,-1).addScaledVector(n,V(1,0,1).dot(n)).addScaledVector(up,V(1,0,1).dot(up));sd_.normalize();pole.copy(up).multiplyScalar(c).addScaledVector(sd_,Math.sqrt(1-c*c))}}
   return {G,f,k:V(.3,0,1).lerp(V(.85,0,.53),w).normalize(),pole,curl:lerp(.3,-.12,w)}},
  leg:(h,sd)=>{if(sd>0)return q>0?{A:LA.clone().lerp(V(1.5,.62,7.7),q).add(V(0,1.0*Math.sin(Math.PI*q),0)),foot:rot(Y,8).multiply(rot(X,-80*q)),pole:v('lp')}:{A:LA,foot:rot(Y,8),pole:v('lp')};const w=clamp(p.rt),t=toe(V(p.ra0,p.ra1,p.ra2),-1,66*w,-4),A=v('ra').lerp(t.A,w>0?1:0),ff=rot(Y,-6).multiply(rot(X,p.rf));return {A,foot:w>.98?t.foot:ff,pole:v('rp')}}});
 thumbWrap('L');headTurn(p.ht-75*bd);hold(b,1,PHR);
 const sp=B[bi.spine02],kn=out.legR.K,el=out.R.E,bl_=(q,r)=>[q.x,q.z];
 blobs([[H.x,H.z,3.2,2.6,H.y-1.2],[sp.p.x,sp.p.z,3.2,3.4,sp.p.y-1.2],[out.R.G.x,out.R.G.z,1.3,1.3,out.R.G.y+.1],[el.x,el.z,1.3,1.3,el.y-.4],[LA.x+.1,LA.z+.6,1.3,2.6,0],[out.legR.A.x,out.legR.A.z+(p.rf>-40?.7:0),1.2,p.rf>-40?2.2:1.4,out.legR.A.y-.72],[kn.x,kn.z,1.3,1.6,kn.y-.55]])}

// ---- video setups
// loose rack and slouch before bracing
export const looseRack={sp:18,nk:10,hd:6},LR_={x:1.95,p:[1.15,-.85,-.1]};
// one arm from hanging in front to the rack (u 0..1), or bottoms-up
const cT=(()=>{const h={dn:1,...Lw({a:19,e:.985,x:.95,k:[-1,0,-.1],p:[.7,0,-1],c:1,phi:0,fl:0,ce:0})};return track([[0,h],...cleanUp(0,Lw,1).filter(q=>q[0]<=1)])})();
const uT=track([[0,{dn:1,...Lw({a:19,e:.985,x:1.6,k:[-.9,0,-.4],p:[.6,0,-1],c:1,phi:0,ce:0,fl:0})}],[.45,{dn:0,...Lw({a:48,e:.80,x:2.0,k:[-.7,0,-.7],p:[.6,-.6,-.7]})}],[.8,{dn:0,...Lw({a:105,e:.52,x:2.15,k:[-.45,0,-.9],p:[.4,-1,-.1]})}],[1,{dn:0,...Lw(BUP)}]]);
const pT=track([...press(0,1,Lw)]);
const armOnly=(p,o,b=1)=>{const r={...p};for(const c in o)if(c.startsWith('L.')||c==='dn')r[c]=o[c];return r};
export const cleanSet=(q,p)=>{const u=1-q,k=Math.sin(Math.PI*ss(0,.8,u));return {...armOnly(p,cT(u)),sh:p.sh+5*k,th:p.th+16*k,pt:p.pt+15*k}};
export const upSet=(q,p)=>{const u=1-q,k=Math.sin(Math.PI*ss(0,.7,u));return {...armOnly(p,uT(u)),sh:p.sh+4*k,th:p.th+12*k,pt:p.pt+10*k}};
export const pressSet=(q,p)=>({...armOnly(p,pT(1-q)),'L.ce':lerp(p['L.ce']||0,0,q)});

// first setup pose of the family: standing free with the bell on the floor, or loosely racked
export const standS=(bz=1.2,o={})=>({...ST,dn:1,L:{...FREE(6),bz},R:FREE(6),...o});
export const rackS=(dbl=0)=>({...looseRack,...(dbl?{LR:LR_}:{L:LR_})});
// faulty clean: the bell is swung out on a long arm and crashes into the rack
export const cleanWide=(t,W,u=.8,px=1.75,bs=0)=>[...(bs?[[t+u*.24,W({a:-6,x:.35})]]:[]),[t+u*.42,{...ST,sh:3,th:10,pt:14,dn:0,...W({a:44,e:.985,x:px-.3,k:[-1,0,-.1],p:[.7,0,-1],phi:0})}],[t+u*.62,{...ST,pt:-3,dn:0,...W({a:74,e:.975,x:px-.1,k:[-1,0,-.1],p:[.7,-.2,-1],phi:0})}],[t+u*.82,{sh:4,th:7,pt:-5,dn:.1,...W({a:92,e:.72,x:1.75,k:[-.8,.2,-.6],p:[.5,-.8,-.5],phi:45})}],[t+u,{sh:9,th:15,pt:0,dn:1,...W(RACK)}],[t+u+.16,{...ST,...W(RACK)}]];
