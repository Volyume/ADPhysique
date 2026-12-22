// ---------- helpers ----------
export const frame=(d,h)=>{const x=d.clone().normalize(),y=h.clone().addScaledVector(x,-h.dot(x)).normalize(),z=x.clone().cross(y);return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const map=(d0,h0,d,h)=>frame(d,h).multiply(frame(d0,h0).invert());
export const rot=(ax,a)=>Q().setFromAxisAngle(ax.clone().normalize(),a*D);
const X=V(1,0,0),Y=V(0,1,0),Zv=V(0,0,1);
const joint=n=>B[bi[n]].h;
export const DIM={LUP:joint('upperarm01.L').distanceTo(joint('lowerarm01.L')),LF:joint('lowerarm01.L').distanceTo(joint('wrist.L')),LT:joint('upperleg02.L').distanceTo(joint('lowerleg01.L')),LS:joint('lowerleg01.L').distanceTo(joint('foot.L')),ANK:.71,GR:.90,GP:.30};
export const out={}; // solved joints of the last pose: out.L / out.R = {S,E,W,G,H,K,A}
const HIPC=V(0,.46,.26);
function ik(S,T,a,b,pole){const v=T.clone().sub(S),D0=Math.max(Math.abs(a-b)+.02,Math.min(v.length(),a+b-.015)),n=v.clone().normalize(),ca=(a*a+D0*D0-b*b)/(2*a*D0);const p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();
 return {J:S.clone().addScaledVector(n,ca*a).addScaledVector(p,Math.sqrt(Math.max(0,1-ca*ca))*a),end:S.clone().addScaledVector(n,D0),miss:v.length()-D0}}
// P: pelvis V, pitch deg (+ leans forward, -90 lies on the back), yaw, roll, spine deg, neck, head, clav {e,p}
// arm(S,s) -> {G grip point, f 'auto'|V finger direction, k V thumb direction, pole V elbow direction, curl 0..1.2, gp, gr}  (all for the given side; s=+1 is x>0, the figure's left)
// leg(H,s) -> {A ankle V, pole V knee direction, foot Quaternion}
export function pose(P){const loc={},abs={},off=rot(Y,P.yaw||0).multiply(rot(Zv,P.roll||0)).multiply(rot(X,P.pitch||0));
 const sp=(P.spine||0)/5,tw=(P.twist||0)/5,sd=(P.side||0)/5;for(const n of ['spine05','spine04','spine03','spine02','spine01'])loc[n]=rot(Y,tw).multiply(rot(Zv,sd)).multiply(rot(X,sp));
 loc.neck01=rot(X,P.neck||0);loc.head=rot(X,P.head||0);
 const cl=(e,p,s)=>rot(Zv,s*e).multiply(rot(Y,-s*p));for(const s of [1,-1]){const c=(P.clav&&P.clav[s>0?'L':'R'])||P.clav||{};loc[s>0?'clavicle.L':'clavicle.R']=cl(c.e||0,c.p||0,s)}
 out.miss=0;
 B.forEach(b=>{const Pn=b.parent<0?null:B[b.parent];
  if(Pn){b.p.copy(b.h).sub(Pn.h).applyQuaternion(Pn.R).add(Pn.p);b.R.copy(Pn.R)}else{b.R.copy(off);b.p.copy(b.h).sub(HIPC).applyQuaternion(off).add(P.pelvis)}
  if(loc[b.name])b.R.multiply(loc[b.name]);
  const sid=/\.[LR]$/.test(b.name)?b.name.slice(-2):'',s=sid==='.R'?-1:1,nm=sid?b.name.slice(0,-2):b.name;
  if(nm==='upperarm01')arm(b,s,sid,P,abs);else if(abs[b.name])b.R.copy(abs[b.name]);else if(nm==='upperleg02')leg(b,s,sid,P,abs);
  else if(/^finger[2-5]-/.test(nm))b.R.multiply(rot(abs['k'+s],-s*[0,62,78,50][nm.slice(-1)]*abs['c'+s]));
  else if(/^finger1-/.test(nm))b.R.multiply(rot(abs['k'+s],-s*[0,26,34,40][nm.slice(-1)]*abs['c'+s]));
 });}
function arm(b,s,sid,P,abs){const g=n=>B[bi[n+sid]],S0=g('upperarm01').h,E0=g('lowerarm01').h,W0=g('wrist').h,u0=E0.clone().sub(S0),f0=W0.clone().sub(E0),h0=u0.clone().cross(f0);
 const S=b.p.clone(),a=P.arm(S,s),k=a.k.clone().normalize();let f=a.f&&a.f!=='auto'?a.f.clone().normalize():null,W,r;
 const wr=ff=>{const kk=k.clone().addScaledVector(ff,-k.dot(ff)).normalize(),pm=ff.clone().cross(kk).multiplyScalar(s);return a.G.clone().addScaledVector(ff,-(a.gr??DIM.GR)).addScaledVector(pm,-(a.gp??DIM.GP))};
 if(!f){f=a.G.clone().sub(S).normalize();for(let i=0;i<8;i++){W=wr(f);r=ik(S,W,DIM.LUP,DIM.LF,a.pole);let nf=W.clone().sub(r.J).normalize();if(a.keep!==false)nf.addScaledVector(k,-nf.dot(k)).normalize();f.lerp(nf,.7).normalize()}}
 W=wr(f);r=ik(S,W,DIM.LUP,DIM.LF,a.pole);const El=r.J;W=r.end;out.miss=Math.max(out.miss,r.miss);
 const kk=k.clone().addScaledVector(f,-k.dot(f)).normalize(),d=El.clone().sub(S),fa=W.clone().sub(El).normalize();
 // hinge: elbow flexion axis; for a nearly straight arm use the pole
 let h=d.clone().cross(fa);const bend=h.length()/d.length();const hp=a.pole.clone().negate().cross(d).multiplyScalar(-1);let h2=d.clone().normalize().cross(a.pole).multiplyScalar(-1);
 h=h.normalize();if(bend<.12)h.lerp(h2.normalize(),1-bend/.12).normalize();
 const Ru=map(u0,h0,d,h),Rl=map(f0,h0,fa,h),base=b.R.clone(),u1=u0.clone().applyQuaternion(base).normalize(),sw=Q().setFromUnitVectors(u1,d.clone().normalize()).multiply(base);
 b.R.copy(sw).slerp(Ru,.5);abs['upperarm02'+sid]=Ru;
 const k0=g('metacarpal1').t.clone().sub(g('metacarpal4').t),Rh=map(f0,k0,f,kk);abs['lowerarm01'+sid]=Rl.clone().slerp(Rh,.3);abs['lowerarm02'+sid]=map(f0,k0,fa,kk).slerp(Rl,.25);abs['wrist'+sid]=Rh;
 const fn=f0.clone().normalize();abs['k'+s]=k0.clone().addScaledVector(fn,-k0.dot(fn)).normalize();abs['c'+s]=a.curl??1;
 out[s>0?'L':'R']={S,E:El,W,G:a.G.clone(),f:f.clone(),k:kk};}
function leg(b,s,sid,P,abs){const g=n=>B[bi[n+sid]],K0=g('lowerleg01').h,A0=g('foot').h,H0=b.h,t0=K0.clone().sub(H0),s0=A0.clone().sub(K0),H=b.p.clone(),l=P.leg(H,s);
 const r=ik(H,l.A,DIM.LT,DIM.LS,l.pole),td=r.J.clone().sub(H),sv=r.end.clone().sub(r.J);out.miss=Math.max(out.miss,r.miss);
 let hx=td.clone().cross(sv),bend=hx.length()/(DIM.LT*DIM.LS);const hp=td.clone().normalize().cross(l.pole).multiplyScalar(-1);hx.normalize();if(bend<.12)hx.lerp(hp.normalize(),1-bend/.12).normalize();
 b.R.copy(map(t0,X,td,hx));abs['lowerleg01'+sid]=abs['lowerleg02'+sid]=map(s0,X,sv,hx);abs['foot'+sid]=l.foot||rot(Y,s*6);
 Object.assign(out['leg'+(s>0?'L':'R')]={},{H,K:r.J,A:r.end});}
