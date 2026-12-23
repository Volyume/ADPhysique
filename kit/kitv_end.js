// ---------- shared equipment ----------
export {V,Q,D,lerp,ss,clamp,THREE,scene,add,box,rod,steel,dark,chrome,plate,vinyl,B,bi};
export const mir=(v,s)=>V(v.x*s,v.y,v.z);
export const mid=(a,b,t=.5)=>a.clone().lerp(b,t);
// moving rod/cable between two points: call .set(a,b) every frame
export function link(r,m,parent=scene){const o=add(new THREE.CylinderGeometry(r,r,1,16),m,null,parent);o.set=(a,b)=>{const d=b.clone().sub(a);o.position.copy(a).addScaledVector(d,.5);o.scale.y=Math.max(.001,d.length());o.quaternion.setFromUnitVectors(Y,d.normalize())};return o}
const disc=(r,w,m,parent,x)=>{const o=add(new THREE.CylinderGeometry(r,r,w,56),m,V(x,0,0),parent);o.rotation.z=Math.PI/2;return o};
// barbell along x. plates: [[radius,width],...] from the inside out
export function barbell({plates=[[2.25,.42],[1.75,.3]],half=11,grip=6.5,r=.14}={}){const g=new THREE.Group();scene.add(g);const c=add(new THREE.CylinderGeometry(r,r,grip*2,24),chrome,null,g);c.rotation.z=Math.PI/2;
 for(const s of [1,-1]){disc(.26,half-grip,chrome,g,s*(grip+half)/2);disc(.36,.16,steel,g,s*grip);let x=grip+.1;for(const [R,w] of plates){disc(R,w,plate,g,s*(x+w/2));disc(R*.86,w+.05,dark,g,s*(x+w/2));disc(R*.34,w+.09,plate,g,s*(x+w/2));x+=w+.05}disc(.34,.3,steel,g,s*(x+.17))}return g}
export function ezbar(o={}){return barbell({plates:[[1.45,.36]],half:6.4,grip:4.2,...o})}
// dumbbell along local x
export function dumbbell({r=.62,w=.75,h=1.35}={}){const g=new THREE.Group();scene.add(g);const c=add(new THREE.CylinderGeometry(.15,.15,h,24),chrome,null,g);c.rotation.z=Math.PI/2;for(const s of [1,-1]){const o=add(new THREE.CylinderGeometry(r,r,w,6),dark,V(s*(h/2+w/2),0,0),g);o.rotation.z=Math.PI/2;disc(r*.8,w+.04,plate,g,s*(h/2+w/2))}return g}
// kettlebell: origin at the middle of the handle, handle along local x, bell hangs along local -y. kb.place(G, handleDir, bellDir) puts it in a hand
export function kettlebell({r=.98}={}){const g=new THREE.Group();scene.add(g);const s=add(new THREE.SphereGeometry(r,48,32),plate,V(0,-r-.78,0),g);s.scale.set(1,.96,1);add(new THREE.CylinderGeometry(r*.62,r*.66,.14,40),dark,V(0,-r-.78-r*.9,0),g);
 rod(V(-.52,0,0),V(.52,0,0),.165,steel,g);for(const q of [1,-1]){add(new THREE.SphereGeometry(.165,16,12),steel,V(.52*q,0,0),g);rod(V(.52*q,0,0),V(.66*q,-.98,0),.165,steel,g)}
 g.place=(G,h,b)=>{const y=b.clone().normalize().negate(),x=h.clone().addScaledVector(y,-h.dot(y)).normalize(),z=x.clone().cross(y);g.position.copy(G);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};return g}
// put an object whose long axis is local x at p, along dir
export const along=(o,p,dir)=>{o.position.copy(p);o.quaternion.setFromUnitVectors(X,dir.clone().normalize())};
// bench: pad from z0 (foot end) to z1 (head end), top at height y, optional back pad hinged at zh with angle deg
export function bench({y=4.5,z0=1.2,z1=-7.4,w=2.7,back=null,zh=-1.0}={}){const g=new THREE.Group();scene.add(g);const L=Math.abs(z1-z0);
 if(back==null)add(box(w,.55,L,.24),vinyl(),V(0,y-.275,(z0+z1)/2),g);
 else{add(box(w,.55,Math.abs(zh-z0),.24),vinyl(),V(0,y-.275,(z0+zh)/2),g);const b=add(box(w,.55,7.2,.24),vinyl(),null,g),a=back*D;b.rotation.x=a;b.position.set(0,y-.275+3.7*Math.sin(a),zh-3.7*Math.cos(a));rod(V(0,y-.9,zh-.4),V(0,y-.6+3.4*Math.sin(a),zh-3.4*Math.cos(a)),.16,steel,g)}
 const zf=z0-1.0,zb=back==null?z1+1.1:zh-2.2;add(box(.7,.5,Math.abs(zb-zf)+.4),steel,V(0,y-.85,(zf+zb)/2),g);for(const z of [zf,zb]){add(box(.6,y-1.1,.6),steel,V(0,(y-1.1)/2+.3,z),g);add(box(3.4,.42,.7),steel,V(0,.24,z),g)}g.rects=[[0,zf,3.4,.7],[0,zb,3.4,.7]];return g}
// weight stack tower standing at (0,0,z) facing the figure; set(lift 0..1)
export function tower({x=0,z=-5,h=16,w=3.9,travel=5,n=14}={}){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);for(const s of [-1,1])add(box(.4,h,.8),steel,V(s*(w/2-.2),h/2,0),g);add(box(w,.5,.9),steel,V(0,h,0),g);add(box(w+1.4,.5,1.2),steel,V(0,.26,0),g);
 for(const s of [-.75,.75])rod(V(s,.5,0),V(s,h-.2,0),.09,chrome,g);const ps=[],ph=.42,sel=6;for(let i=0;i<n;i++)ps.push(add(box(w-1,ph-.05,1.05,.05),plate,V(0,.95+ph*(i+.5),0),g));const cb=add(new THREE.CylinderGeometry(.06,.06,1,10),dark,V(0,1,0),g);
 g.rects=[[x,z,w+1.4,1.2]];g.set=k=>{const l=k*travel;ps.forEach((m,i)=>m.position.y=.95+ph*(i+.5)+(i>=n-sel?l:0));const t=.95+ph*n+l;cb.scale.y=Math.max(.01,h-.2-t);cb.position.y=(h-.2+t)/2};g.set(0);return g}
export function pulley(p,axis=X,r=.42){const g=new THREE.Group();scene.add(g);g.position.copy(p);g.quaternion.setFromUnitVectors(Y,axis);add(new THREE.CylinderGeometry(r,r,.2,40),dark,null,g);add(new THREE.CylinderGeometry(r*.35,r*.35,.34,24),chrome,null,g);return g}
// straight or cambered pulldown bar along x
export function pullbar({half=5.4,bend=1.1,drop=.75}={}){const g=new THREE.Group();scene.add(g);const a=half-bend;rod(V(-a,0,0),V(a,0,0),.14,chrome,g);for(const s of [1,-1]){add(new THREE.SphereGeometry(.14,16,12),chrome,V(s*a,0,0),g);rod(V(s*a,0,0),V(s*half,-drop,0),.14,chrome,g);rod(V(s*(a-2.0),0,0),V(s*(a-.1),0,0),.175,vinyl(),g)}rod(V(0,0,0),V(0,.7,0),.1,steel,g);return g}
// ---------- render loop ----------
const cv=document.getElementById('c');cv.width=W;cv.height=H;const x=cv.getContext('2d');cam.aspect=1;
const MUS=['chest','back','quads','hamstrings','glutes','triceps','biceps','front_delts','side_delts','rear_delts','traps','calves','forearms','abs','adductors','tibialis','neck'];
const hex=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255].map(v=>v/255)};
function theme(n){const T=TH[n];scene.background=new THREE.Color(T.bg);ren.toneMappingExposure=T.exp;scene.environmentIntensity=T.env;rims.forEach(([l,i])=>l.intensity=i*T.rim);floorMat.opacity=T.sh;uni.amb.value.set(...hex(T.amber));uni.red.value.set(...hex(T.red))}
export const TEMPO={UP:1.5,HOLD:.4,DN:2.7,PRE:.1,N:156,REST:141};
const easeDown=t=>{const a=.2;return t<a?t*t/(2*a)/(1-a):t>1-a?1-(1-t)*(1-t)/(2*a)/(1-a):(t-a/2)/(1-a)};
// r: 0 at the start pose, 1 at the turn-round. first:'lift' lifts then lowers; first:'lower' lowers then lifts
export function phase(t,first){const {UP,HOLD,DN,PRE}=TEMPO;t-=PRE;if(t<=0)return 0;if(first==='lower'){if(t<DN)return easeDown(t/DN);if(t<DN+HOLD)return 1;if(t<DN+HOLD+UP)return 1-ss(0,UP,t-DN-HOLD);return 0}
 if(t<UP)return ss(0,UP,t);if(t<UP+HOLD)return 1;if(t<UP+HOLD+DN)return 1-easeDown((t-UP-HOLD)/DN);return 0}
let E,CAM={t:V(0,7,0),d:40},DIR=[14,5,36];
function place(dir=DIR,t=CAM.t,d=CAM.d){cam.position.copy(t).addScaledVector(V(...dir).normalize(),d);cam.up.set(0,1,0);cam.lookAt(t);cam.updateMatrixWorld();cam.updateProjectionMatrix()}
function bounds(){let a=[9,9,-9,-9];const v=V();scene.traverse(o=>{if(!o.isMesh||o===floor||!o.visible||o.userData.nofit)return;const p=o.geometry.attributes.position,st=o===body.m?9:Math.max(1,Math.floor(p.count/160));for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(cam);a[0]=Math.min(a[0],v.x);a[1]=Math.min(a[1],v.y);a[2]=Math.max(a[2],v.x);a[3]=Math.max(a[3],v.y)}});return a}
const PARTS=['lower_back','knees','elbows','wrists','shoulders','neck','upper_back','hips','ankles'];
let MODE={set:1,bad:0};
export function apply(r,pull=true){const w=uni.w.value.fill(0),k=.92+.08*Math.min(1,Math.abs(r));if(!(E.noMuscle)){w[MUS.indexOf(E.primary)]=k;for(const m of E.secondary||[])if(m)w[MUS.indexOf(m)]=.4}
 const m=MODE;uni.bad.value.fill(0);uni.keep.value.fill(0);if(m.bad>0&&E.fault){for(const f of E.fault.red||[]){const j=PARTS.indexOf(f),q=Math.min(1,m.bad*1.15);if(j>=0)uni.bad.value[j]=q;else{const k=MUS.indexOf(f);uni.keep.value[k]=Math.max(0,w[k])*(1-(E.fault.dim??.45)*m.bad);w[k]=-q}}if(E.fault.dim!==0)for(let i=0;i<17;i++)if(w[i]>0)w[i]*=1-(E.fault.dim??.45)*m.bad}
 E.update(r,m);applySkin(body);applySkin(eyes);placeShoes();scene.updateMatrixWorld(true)}
let last=null;
export function start(ex){E=ex;DIR=ex.cam||DIR;apply(0);contact([...(ex.rects||[]),...[1,-1].flatMap(s=>{const b=B[bi[s>0?'foot.L':'foot.R']];return b.p.y<1.2?[[b.p.x,b.p.z+.7,1.05,2.6]]:[]})]);
 const measure=()=>{let a=[9,9,-9,-9];for(const r of E.samples||[0,.33,.66,1]){apply(r);place();const b=bounds();a=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]}return a};
 {MODE={set:1,bad:0};const LL=[];for(const r of E.samples||[0,.33,.66,1]){apply(r);const L=[],v=V();scene.traverse(o=>{if(!o.isMesh||o===floor||!o.visible||o.userData.nofit)return;const p=o.geometry.attributes.position,st=o===body.m?9:Math.max(1,Math.floor(p.count/160));for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);L.push(v.x,v.y,v.z)}});LL.push(L)}window.fastM=()=>{place();const v=V(),a=[9,9,-9,-9];for(const L of LL)for(let i=0;i<L.length;i+=3){v.set(L[i],L[i+1],L[i+2]).project(cam);a[0]=Math.min(a[0],v.x);a[1]=Math.min(a[1],v.y);a[2]=Math.max(a[2],v.x);a[3]=Math.max(a[3],v.y)}return a}}
 for(let i=0;i<7;i++){const a=fastM(),k=Math.tan(13*D)*CAM.d,R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);CAM.t.addScaledVector(R,(a[0]+a[2])/2*k).addScaledVector(U,(a[1]+a[3])/2*k);CAM.d*=lerp(1,Math.max((a[2]-a[0])/2,(a[3]-a[1])/2)/.872,.95)}
 const paint=n=>{theme(n);ren.render(scene,cam);x.drawImage(ren.domElement,0,0)};
 window.report=()=>{const m=[];for(let i=0;i<=20;i++){apply(i/20);m.push(+out.miss.toFixed(3))}last=null;return {fit:measure().map(v=>+v.toFixed(3)),dist:+CAM.d.toFixed(1),reachMiss:Math.max(...m)}};
 window.shot=i=>{const r=i>=TEMPO.REST?0:E.phase?E.phase(i/30):phase(i/30,E.first||'lift');if(r!==last){apply(r);place();last=r}ren.shadowMap.autoUpdate=false;ren.shadowMap.needsUpdate=true;return ['dark','light'].map(n=>{paint(n);return cv.toDataURL('image/png')})};
 window.still=(r,dir,n='dark',zoom=1,tgt)=>{apply(r);place(dir||DIR,tgt?V(...tgt):CAM.t,CAM.d/zoom);paint(n);last=null;return cv.toDataURL('image/jpeg',.92)};
 // ---- video: segments s (setup), a (first rep, second angle), l (second rep, main angle), m (mistake and correction)
 // o = {s,a,l,m,mot} segment lengths in seconds (mot: length of the setup movement)
 window.vinit=(o)=>{const C0={t:CAM.t.clone(),d:CAM.d},N={set:1,bad:0,f:0},cams={};
  // each pose is worked out once; the camera fit then only re-projects its points
  const PT=new Map(),pts=(r,m)=>{const k=JSON.stringify([r,m]);if(PT.has(k))return PT.get(k);MODE=m;apply(r);const L=[],v=V();scene.traverse(o=>{if(!o.isMesh||o===floor||!o.visible||o.userData.nofit)return;const p=o.geometry.attributes.position,st=o===body.m?9:Math.max(1,Math.floor(p.count/160));for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);L.push(v.x,v.y,v.z)}});const f=new Float32Array(L);PT.set(k,f);return f};
  const PM=new THREE.Matrix4(),box1=(states,c)=>{let a=9,b=9,x1=-9,y1=-9;place(c.dir,c.t,c.d);PM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const e=PM.elements;for(const [r,m] of states){const L=pts(r,m);for(let i=0;i<L.length;i+=3){const X=L[i],Y=L[i+1],Z=L[i+2],w=1/(e[3]*X+e[7]*Y+e[11]*Z+e[15]),x=(e[0]*X+e[4]*Y+e[8]*Z+e[12])*w,y=(e[1]*X+e[5]*Y+e[9]*Z+e[13])*w;if(x<a)a=x;if(x>x1)x1=x;if(y<b)b=y;if(y>y1)y1=y}}return [a,b,x1,y1]};
  const fit=(dir,states,from)=>{const c={dir,t:(from||C0).t.clone(),d:(from||C0).d};for(let i=0;i<6;i++){const a=box1(states,c),k=Math.tan(13*D)*c.d,R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);c.t.addScaledVector(R,(a[0]+a[2])/2*k).addScaledVector(U,(a[1]+a[3])/2*k);c.d*=lerp(1,Math.max((a[2]-a[0])/2,(a[3]-a[1])/2)/.86,.95)}return c};
  // shot: fixed camera for the whole movement; where the pose gets much smaller (hinges, squats) the camera follows part of the way
  const shot=(dir,states)=>{const c=fit(dir,states),of=[],ps=states.map(q=>{const a=box1([q],c);of.push(Math.hypot(a[0]+a[2],a[1]+a[3])/2);return Math.max(a[2]-a[0],a[3]-a[1])}),mn=Math.min(...ps),mx=Math.max(...ps);c.follow=E.follow??(mn/mx<.80||Math.max(...of)>.2?.9:0);if(c.follow>=.7)c.follow=.9;
   if(c.follow){const ks=L=>{const o=[];for(const q of L.slice().sort((a,b)=>a[2]-b[2])){if(o.length&&q[2]-o[o.length-1].x<1e-6)continue;const f=fit(dir,[q],c);o.push({x:q[2],t:f.t,d:f.d})}return o};c.keys=ks(states.filter(q=>!q[1].f));c.keysB=ks(states.filter(q=>q[1].f))}return c};
  const S=ex.samples||[0,.25,.5,.75,1],rs=S.map(r=>[r,N,r]),st=[0,.33,.66,1].map(u=>[0,{set:u,bad:0,f:0},u]),bd=[0,.25,.5,.75,1].map(r=>[r,{set:1,bad:ss(.12,.72,r),f:1},r]);
  cams.s=shot(ex.setup.cam||ex.cam2,st);cams.a=shot(ex.cam2,rs);cams.l=shot(ex.cam||DIR,rs);cams.m=shot(ex.fault.cam||ex.cam||DIR,ex.phase?[...rs,...bd.map(q=>[q[0],q[1],q[2]])]:[...bd,...rs.map(q=>[q[0],q[1],q[2]])]);
  // camera that follows: smooth curve through the fitted positions, blended between the clean and the faulty rep
  const cr=(a,b,c_,d,u)=>.5*(2*b+(c_-a)*u+(2*a-5*b+4*c_-d)*u*u+(3*b-a-3*c_+d)*u*u*u);
  const on=(K,x)=>{let i=0;while(i<K.length-2&&x>K[i+1].x)i++;const g=n=>K[Math.max(0,Math.min(K.length-1,n))],a=g(i-1),b=g(i),n=g(i+1),z=g(i+2),u=n.x>b.x?clamp((x-b.x)/(n.x-b.x)):0;return {t:V(cr(a.t.x,b.t.x,n.t.x,z.t.x,u),cr(a.t.y,b.t.y,n.t.y,z.t.y,u),cr(a.t.z,b.t.z,n.t.z,z.t.z,u)),d:cr(a.d,b.d,n.d,z.d,u)}};
  const at=(c,x,m)=>{if(!c.follow)return c;let p;if(!c.keysB.length)p=on(c.keys,x);else if(!c.keys.length)p=on(c.keysB,x);else{const A=on(c.keys,x),B=on(c.keysB,x),w=clamp((m.bad||0)/Math.max(.05,ss(.12,.72,x)));p={t:A.t.lerp(B.t,w),d:lerp(A.d,B.d,w)}}
   return {dir:c.dir,t:c.t.clone().lerp(p.t,c.follow),d:lerp(c.d,p.d,c.follow)}};
  MODE=N;last=null;const per=4.7/(ex.reps||1),k=ex.phase&&(ex.reps||1)>1?Math.max(2,Math.round((o.a+o.l)/per)):0,ka=Math.ceil(k/2);
  window.vstate=(seg,t)=>{
   if(seg==='s')return {r:0,m:{set:ss(0,1,(t-.3)/o.mot),bad:0,f:0},x:ss(0,1,(t-.3)/o.mot)};
   if(seg==='a'||seg==='l'){const L=o[seg];let r;if(!ex.phase)r=t>=L-.034?0:phase(t*4.85/L,ex.first||'lift');
     else if(k){const n=seg==='a'?ka:k-ka;r=t>=L-.034?0:ex.phase(Math.min(4.7,(t/L*n*per)%4.7))}
     else{const T=(seg==='a'?t:o.a+t)/(o.a+o.l);r=T>=.995?0:ex.phase(T*4.72)}return {r,m:N,x:r}}
   const F=ex.fault,L=o.m,u=t/L;if(F.phase){const q=F.phase(u);return {r:q[0],m:{set:1,bad:q[1],f:q[2]??1},x:q[0]}}
   if(F.mode==='redo'){if(u<.52){const r=u<.22?ss(0,.22,u):u<.35?1:1-ss(.35,.51,u);return {r,m:{set:1,bad:ss(.12,.72,r),f:1},x:r}}const r=u<.71?ss(.53,.71,u):u<.75?1:1-ss(.75,.98,u);return {r,m:N,x:r}}
   // default: go into the fault, hold it, correct it in place, finish the rep properly
   if(u<.30){const r=ss(0,.30,u);return {r,m:{set:1,bad:ss(.12,.72,r),f:1},x:r}}if(u<.48)return {r:1,m:{set:1,bad:1,f:1},x:1};if(u<.64)return {r:1,m:{set:1,bad:1-ss(.48,.64,u),f:1},x:1};
   const r=1-ss(.69,.98,u);return {r,m:{set:1,bad:0,f:1},x:r}};
  // guard: walk the real path of every shot and nudge the camera (pan first, pull back only if needed) so nothing leaves the frame between the fitted poses
  const LIM=.875,DT=.1,G={},qz=(v,n)=>Math.round(v*n)/n;
  for(const seg of ['s','a','l','m']){const c=cams[seg],L=o[seg],n=Math.ceil(L/DT)+1,P=[[],[],[],[],[]],seen=new Map();let hit=0;
   if((seg==='a'||seg==='l')&&!c.follow)continue;
   for(let j=0;j<n;j++){const q=vstate(seg,Math.min(L-1/30,j*DT)),m=q.m.set===1&&!q.m.bad&&!q.m.f?N:{set:qz(q.m.set,8),bad:qz(q.m.bad,seg==='m'?50:8),f:q.m.f},r=qz(q.r,seg==='m'?50:8),x=seg==='s'?m.set:r,k=JSON.stringify([r,m]);let v=seen.get(k);
    if(!v){const e=at(c,x,m),a=box1([[r,m]],e),hx=(a[2]-a[0])/2,hy=(a[3]-a[1])/2,z=1,ox=(a[0]+a[2])/2,oy=(a[1]+a[3])/2,w=(o_,h)=>Math.sign(o_)*Math.min(Math.abs(o_),Math.max(0,Math.abs(o_)+h-LIM)),dx=w(ox,hx),dy=w(oy,hy);v=[Math.max(0,dx),Math.max(0,-dx),Math.max(0,dy),Math.max(0,-dy),Math.max(0,Math.max(hx,hy)/LIM-1)];seen.set(k,v)}
    v.forEach((y,i)=>P[i].push(y));if(Math.max(...v)>.004)hit=1}
   if(!hit)continue;
   const g=(A,i)=>A[Math.max(0,Math.min(n-1,i))],soft=(A,w)=>{let B=A.map((_,i)=>{let y=0;for(let k=-w;k<=w;k++)y=Math.max(y,g(A,i+k));return y});for(let e=0;e<2;e++)B=B.map((_,i)=>(g(B,i-2)+2*g(B,i-1)+3*g(B,i)+2*g(B,i+1)+g(B,i+2))/9);return B};
   const Q=P.slice(0,4).map(A=>soft(A,3)),Z=[],memo=new Map();
   // second pass: whatever the pan leaves outside (or pushes out on the other side) is solved by pulling back only
   for(let j=0;j<n;j++){const q=vstate(seg,Math.min(L-1/30,j*DT)),m=q.m.set===1&&!q.m.bad&&!q.m.f?N:{set:qz(q.m.set,seg==='m'?50:8),bad:qz(q.m.bad,seg==='m'?50:8),f:q.m.f},r=qz(q.r,seg==='m'?50:8),x=seg==='s'?m.set:r,dx=Q[0][j]-Q[1][j],dy=Q[2][j]-Q[3][j],k=JSON.stringify([r,m]);let a=memo.get(k);if(!a){a=box1([[r,m]],at(c,x,m));memo.set(k,a)}
    Z.push(Math.max(0,Math.max(a[2]-dx,dx-a[0],a[3]-dy,dy-a[1])/LIM-1))}
   Q.push(soft(Z,4));
   G[seg]=t=>{const x=t/DT,i=Math.floor(x),u=x-i,h=A=>cr(g(A,i-1),g(A,i),g(A,i+1),g(A,i+2),u),v=Q.map(h);return [v[0]-v[1],v[2]-v[3],1+v[4]].map(y=>+y.toFixed(4))}}
  MODE=N;last=null;window.vguard=Object.keys(G);
  const camAt=(seg,i,q)=>{const c=at(cams[seg],q.x,q.m);if(!G[seg])return [c,''];const [dx,dy,z]=G[seg](i/30);if(!dx&&!dy&&z===1)return [c,''];place(c.dir,c.t,c.d);const k=Math.tan(13*D)*c.d,R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);return [{dir:c.dir,t:c.t.clone().addScaledVector(R,dx*k).addScaledVector(U,dy*k),d:c.d*z},'|'+dx+','+dy+','+z]};
  window.vshot=(seg,i,themes=['dark','light'])=>{const q=vstate(seg,i/30),[c,gk]=camAt(seg,i,q),key=seg+JSON.stringify([q.r,q.m])+gk;if(key!==last){MODE=q.m;apply(q.r);place(c.dir,c.t,c.d);last=key}ren.shadowMap.autoUpdate=false;ren.shadowMap.needsUpdate=true;if(themes.length===2&&!window.NOMRT)return mrt()();return themes.map(n=>{paint(n);return cv.toDataURL('image/png')})};
  window.vfr=(seg,i)=>{const q=vstate(seg,i/30),[c]=camAt(seg,i,q);MODE=q.m;apply(q.r);place(c.dir,c.t,c.d);last=null;return bounds()};
  window.vkey=(seg,i)=>{const q=vstate(seg,i/30);return JSON.stringify([q.r,q.m])+camAt(seg,i,q)[1]};
  window.vmiss=()=>{const o2={};for(const [n,L] of [['setup',st],['fault',bd]]){let q=0;for(const [r,m] of L){MODE=m;apply(r);q=Math.max(q,out.miss)}o2[n]=+q.toFixed(3)}MODE=N;last=null;o2.follow=Object.fromEntries(Object.entries(cams).map(([a,c])=>[a,c.follow]));return o2}};
 window.DBG={ren,scene,cam,apply,paint,key};
 window.views=E.views||[0,.5,1];window.ready=1}
