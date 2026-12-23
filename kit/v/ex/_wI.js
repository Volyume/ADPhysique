// group wI: squat variants, one-leg squats, step-ups, jumps, bikes, sled push, stairs
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,keys,toe,at,dirOf,LEN,footShadows,backBar,stepK,liveFeet,stance,slouch,hip,group,bx,pad,cyl,fk,bandM,X,Y,barPitch,LL} from './_wC.js';
export * from './_wC.js';
// ---------- squat (copy of sq in _wC) with free legs: leg(h,s,st) -> {A,pole,foot}; yf = height of the feet above the floor
export function sqL(r,m,o){const {sh=[1,34],th=[4,96],p=[2,18],x=1.85,x0=1.15,yaw=17,kp=.38,z=0,yf=0,dsh=0,dth=0,dp=0,cave=0,heel=0,spine=0,dip=0,neck=null,head=null,clav={},arm,barZ=null,backB=backBar,dy=0,dz=0,dx=0,nk=0,slo=0,leg=null}=o;
 const st=stance(m,x,x0,dip),q=1-m.set,sl=slo?slouch(q*slo):{pitch:0,spine:0,neck:0,head:0,p:0},H=hip(lerp(...sh,r)+dsh,lerp(...th,r)+dth);
 H.x=st.dx+dx;H.y+=st.dy+dy+yf;H.z+=z+dz;const pt=(barZ?barPitch(H.z,lerp(...barZ,r),backB):lerp(...p,r))+dp+st.pitch*(barZ?.6:1)+sl.pitch;
 pose({pelvis:H,pitch:pt,spine:spine+sl.spine,neck:(neck??-pt*.42)+nk+sl.neck,head:(head??-pt*.2)+sl.head,clav:clav.L?clav:{e:0,...clav,p:(clav.p||0)+sl.p},arm,
  leg:(h,s)=>{if(leg)return leg(h,s,st);const f=st.foot(s),F=toe(V(f.x,f.y,0),s,heel,yaw*s);F.A.z+=z;F.A.y+=yf;return {...F,pole:V((kp-cave)*s,.1,1)}}});return {H,p:pt}}
// lower, stay at the bottom, stand up. one rep in 4.7/1.1 s
export const pausePh=(dn=1.8,hold=1.0,up=1.1)=>t=>{t-=.08;if(t<=0)return 0;if(t<dn)return .5*ss(0,dn,t)+.5*t/dn*(2-t/dn)*1;if(t<dn+hold)return 1;if(t<dn+hold+up)return 1-ss(0,up,t-dn-hold);return 0};
// foot on a wedge of angle W (deg) with the ankle over z 0; e = heel lifted off the wedge by this many degrees
export function wedgeFoot(W,x,s,e=0,yaw=0){const R=rot(X,W),c=Math.cos(W*D),n=Math.sin(W*D),F=toe(V(x*s,.71,0),s,e,yaw*s),T=V(x*s,0,1.85*c-.71*n);const A=F.A.clone().sub(V(x*s,0,1.85)).applyQuaternion(R).add(T);return {A,foot:R.multiply(F.foot)}}
export const wedgeH=W=>.71*Math.cos(W*D)+1.85*Math.sin(W*D)-.71;
// wedge block under both feet, high at the heels
export function wedgeBlock(W,w=5.4,z0=-.95){const t=Math.tan(W*D),e=1.85*Math.cos(W*D)-.02,sh=new THREE.Shape();sh.moveTo(z0,0);sh.lineTo(e,0);sh.lineTo(e,.03);sh.lineTo(z0,Math.max(.02,(e-z0)*t));sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:false});g.translate(0,0,-w/2);g.rotateY(-Math.PI/2);return add(g,dark)}
// arms reaching forward for balance, ph from hanging (deg)
export const reach=(S,s,ph,{x=.02,e=5.85,curl=.2}={})=>{const c=Math.cos(ph*D),n=Math.sin(ph*D),d=V(x*s,-c,n).normalize();return {G:S.clone().addScaledVector(d,e),k:V(-.35*s*n,.9*n,c).normalize(),pole:V(.5*s,-n*.8,-c),curl}};
// bar in the bend of both elbows, forearms up in front of the chest; w 0..1 = bar has rolled towards the wrists
export const zerArm=(w=0)=>(S,s)=>{const d=v=>dirOf(v).normalize(),u=d(V(.05*s,-.88+.10*w,.48+.12*w)),f=d(V(-.34*s,.92-.80*w,.16+.72*w)),E=S.clone().addScaledVector(u,DIM.LUP),k=d(V(-s*.85,0,-.5));k.addScaledVector(f,-k.dot(f)).normalize();const pm=f.clone().cross(k).multiplyScalar(s);return {G:E.addScaledVector(f,DIM.LF+DIM.GR-.02).addScaledVector(pm,DIM.GP),f,k,pole:u}};
export const zerBar=(bar,w=0)=>{const {S,E,W}=out.L,a=S.clone().sub(E).normalize(),b=W.clone().sub(E).normalize(),n=a.clone().add(b).normalize(),p=E.clone().addScaledVector(n,.52).lerp(E.clone().addScaledVector(b,DIM.LF*.62).add(V(0,.46,0)),w);bar.position.set(0,p.y,p.z)};
// ---------- step-up of _i_legs with free shoulder position and without the slouch when a bar is carried
import {BOX} from './_i_legs.js';
const flo=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let first=1;
export function stepUpB(r,arm,m,{slo=1,clav={},lean=0,dip=0}={}){const w=m.bad,Qs=1-m.set,sl=slouch(Qs*slo);if(first){first=0;r=1} // first call is only for the baked shadow: feet off the floor, their shadows move with them below
 const T=BOX.h+.71,zf=BOX.zf,x=1.05;
 const H=V(keys(r,[[0,0],[.3,-.25],[.5,.25],[.8,.3],[1,0]]),keys(r,[[0,8.52],[.15,8.48],[.36,8.42],[.5,9.1],[.8,12.3],[1,12.52]]),keys(r,[[0,-.05],[.15,-.1],[.36,.75],[.5,1.35],[.8,3.45],[1,3.7]])),p=keys(r,[[0,1],[.2,4],[.42,24],[.62,18],[.85,4],[1,1]])+9*w+sl.pitch+lean*Math.sin(Math.PI*r);H.y-=dip*(1-ss(0,.35,m.set));if(w){H.y-=.95*w;H.z-=.75*w}const ap=s=>{const k=stepK(m.set,s,[[.1,.5],[.5,.9]],.35);return {z:-1.7*(1-k.k),y:k.y}};if(Qs){H.z+=(ap(1).z+ap(-1).z)/2;H.y-=.08*Math.sin(Math.PI*Qs)}
 const L=()=>({A:V(x,keys(r,[[0,.71],[.13,3.6],[.24,5.65],[.36,T]]),keys(r,[[0,0],[.13,-.5],[.24,1.9],[.36,zf]])),foot:rot(Y,5).multiply(rot(X,keys(Math.min(r,.36),[[0,0],[.07,13],[.15,-7],[.28,-7],[.36,0]]))),pole:V(.08,.2,1)});
 const R=()=>{const lift=.5;if(r<=lift)return {...toe(V(-x,.71,0),-1,keys(r,[[0,0],[.28,2],[lift,48]])+12*w,-5),pole:V(-.06,.1,1)};const f=toe(V(-x,.71,0),-1,48,-5),u=(r-lift)/(1-lift),q=lerp(48,0,ss(.55,1,u));toe(V(0,0,0),-1,48*(1-ss(0,.3,u)));
  return {A:V(-x,keys(u,[[0,f.A.y],[.35,4.1],[.62,6.3],[.8,6.25],[1,T]]),keys(u,[[0,f.A.z],[.35,-.15],[.62,1.35],[.8,2.8],[1,zf]])),foot:rot(Y,-5).multiply(rot(X,q)),pole:V(-.06,.2,1)}};
 pose({pelvis:H,pitch:p,spine:sl.spine,neck:-p*.35+sl.neck,head:-p*.2+sl.head,clav:{e:0,...clav,p:(clav.p||0)+sl.p},arm,leg:(h,s)=>{const o=s>0?L():R();if(Qs){const a=ap(s);o.A.z+=a.z;o.A.y+=a.y}return o}});footShadows();flo.visible=true}
// ---------- squat on the left leg, the right knee drops behind towards the floor. tr/kn = rear thigh angle and knee bend [top,bottom], pf = pointed rear foot
export function rearSquat(r,m,{sh=[1,38],th=[3,97],p=[3,28],tr=[-4,-28],kn=[80,78],pf=[20,25],ab=2,arm,cave=0,dp=0,spine=0,nk=0,clav={},twist=0,dz=0,dkn=0,x=.42}={}){const u=m.set,q=1-u,k=ss(.35,1,u),sl=slouch(q),H=hip(lerp(...sh,r),lerp(...th,r));H.x=-.38*k;H.y-=.02;H.z+=dz;const P=lerp(...p,r)+dp;
 pose({pelvis:H,pitch:P+sl.pitch,spine:spine+sl.spine,twist:twist*k,neck:-P*.42+nk+sl.neck,head:-P*.2+sl.head,clav:clav.L?clav:{e:0,...clav,p:(clav.p||0)+sl.p},arm,leg:(h,s)=>{if(s>0)return {...toe(V(x,.71,0),1,0,5),pole:V(.1-.5*cave,.1,1)};
  const F=fk(h,-1,lerp(...tr,r),lerp(...kn,r)+dkn,ab,lerp(...pf,r));F.pole=F.K.clone().sub(h).normalize();out.rear=F;if(k<1){const A0=V(-1.15,.71,0),A=A0.lerp(F.A,k);A.y+=.25*Math.sin(Math.PI*k);return {A,pole:V(-.05,0,1).lerp(F.pole,k),foot:rot(Y,-6).slerp(F.foot,k)}}return F}});liveFeet();return H}
// front-rack arms with crossed forearms (barbell-front-squat), C = bar in the chest frame, e = elbows dropped
export const crossArm=(C,e=0)=>(S,s)=>{const f=s>0?V(-.86,-.10,-.5):V(.8,.30,-.52);f.normalize();if(e)f.lerp(V(s>0?-.5:.5,.85,-.1),e*.8).normalize();const pm=s>0?V(-.1,-1,.1):V(0,-.55,-.85);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
 return {G:at(V(-1.35*s,C.y+(s>0?.05:0),C.z)),f:dirOf(f),k:dirOf(k),pole:dirOf(s>0?V(.35,-.05-1.3*e,1-.5*e):V(-.35,-.3-1.2*e,1-.5*e)),curl:.75}};
