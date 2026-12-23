import {pose} from './_e_arms.js';
import {start,V,lerp,ss,clamp,rot,Yx,sledRig,tube,THREE,rod,cruise} from './_wK2.js';
import {groundLines,footShadows,hip,keys} from './_wC.js';
import {movingShadow} from './_va.js';
import {out} from '../kit.js';
// r 0..1: feet planted in a half hinge, four hand-over-hand pulls bring the sled in. r 1..2: he walks back while the rope runs out again; the camera goes with him, so floor lines and sled move away
const NP=4,ST=1.75,TT=NP*ST,Z0=16.2,sl=sledRig(3),LN=groundLines(TT/2,{z0:-9,n:10,fade:[-8,-5,18,24]}),sh=movingShadow([[1.55,0,.5,6.4],[-1.55,0,.5,6.4],[0,0,3.6,3.6]]),NR=70,rp=tube(NR,.13,new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.95}));
const tw=(t,a,b)=>clamp((t-a)/(b-a));
// share of the rope pulled in (0..1) and which hand works
const pulls=(r,j)=>{const x=r*NP,i=Math.min(NP-1,Math.floor(x)),u=x-i,e=ss(.0,1,u);return {i,u,e:lerp(u,e,.55+.0*j)}};
// six short steps back, right foot first; p = share of the way each foot has gone
const foot=(v,s)=>{let n=0;for(const i of s<0?[0,2,4]:[1,3,5])n+=ss(i/6,(i+1)/6,v);const B=s<0?[0,2/6,4/6,1]:[0,3/6,5/6,1],k=Math.min(2,Math.floor(n));return {p:lerp(B[k],B[k+1],n-k),y:.42*Math.sin(Math.PI*(n%1))}};
const ph=t=>{t-=.08;const A=2.5,B=4.56;return t<=0||t>=B?0:t<A?t/A:1+.6*tw(t,A,B)+.4*ss(A,B,t)};
start({primary:'hamstrings',secondary:['glutes'],follow:0,phase:ph,samples:[0,.12,.5,1,1.4,1.7],views:[0,.12,1.5],cam:[31,8,-10],cam2:[28,9,18],setup:{cam:[31,8,-10]},fault:{red:['lower_back'],cam:[33,7,-4],phase:u=>{const K=[[0,0],[.05,.02],[.09,.23],[.17,.25],[.21,.27],[.25,.48],[.33,.50],[.37,.52],[.41,.70],[.47,.72],[.62,1],[.985,2],[1,2]];let v=u<.62?0:0;if(u<.47){let i=0;while(u>K[i+1][0])i++;v=lerp(K[i][1],K[i+1][1],tw(u,K[i][0],K[i+1][0]))}else if(u<.62)v=lerp(.72,1,tw(u,.47,.62));else if(u<.985)v=1+tw(u,.62,.985);else v=0;return [v,ss(.02,.09,u)*(1-ss(.42,.52,u)),u<.5?1+u*0:0]}},rects:[],update(r,m){const b=m.bad,q=1-m.set,pull=r<=1,P=pulls(pull?r:0,0),v=pull?0:clamp(r-1),vb=pull?0:v,done=pull?(P.i+P.e)/NP:1-vb,EZ=Z0-3.0-TT*done,g=pull?0:TT*vb;
 sl.position.z=EZ+2.75;sh.position.z=EZ+2.75;LN.set(g);
 const jerk=b*Math.sin(Math.PI*clamp(P.u<.18?0:P.u<.40?(P.u-.18)/.22:1-(P.u-.40)/.6)),wk=pull?0:Math.sin(Math.PI*v),drive=pull?Math.sin(Math.PI*P.u):0;
 const sh_=lerp(lerp(8,5,wk),0,q),th=lerp(lerp(38,30,wk),0,q),pt=lerp(lerp(33,24,wk),1,q)-3*drive*(1-b)-23*jerk+3*b*(1-jerk),H=hip(sh_,th);H.z+=-.25-.3*jerk;H.y-=.06;
 // rope line: from the sled eye to the front of the hip; both hands work along it
 const E=V(0,.74,EZ),NR_=V(.1,0,0);let near,dir;
 const armAt=(S,s)=>{near=V(.05,S.y-3.45,S.z-.1);dir=E.clone().sub(near).normalize();
  // left hand pulls on even strokes, right on odd ones; the free hand reaches forward above the rope
  let w,free=0;if(pull){const mine=(P.i%2===0)===(s>0);if(mine)w=P.e;else{w=1-ss(.05,.85,P.u);free=Math.sin(Math.PI*tw(P.u,.03,.90))}}else{const lead=s>0?0:1;w=lerp(lead,lead,1);const y=clamp(v*1.0);w=lead;}
  const far=.3+ST,G=near.clone().addScaledVector(dir,lerp(far-.4*b,.3,w)).add(V(.16*s+.35*s*free,.55*free,0));if(q>0)G.lerp(near.clone().addScaledVector(dir,s>0?1.6:.4).add(V(.14*s,0,0)),0);
  return {G,k:V(-.12*s,0,0).addScaledVector(dir,1),pole:V(.75*s,-1,-.4),curl:lerp(1,.35,Math.min(1,free*1.6))}};
 pose({pelvis:H,pitch:pt,spine:5+5*q+20*b*(1-jerk),twist:pull?(P.i%2===0?1:-1)*lerp(9,-9,P.e)*(1-q):-9,neck:lerp(-12,4,q),head:lerp(-8,3,q),clav:{e:-2,p:6},arm:armAt,leg:(h,s)=>{const f=foot(v,s);return {A:V(lerp(1.75,1.35,q*0)*s,.71+(v>0&&v<1?f.y:0),(v>0?TT*(v-f.p)*1:0)+(s>0?.25:-.25)*0),pole:V(.22*s,.05,1),foot:rot(Yx,12*s).multiply(rot(V(1,0,0),(v>0&&v<1?f.y:0)*22))}}});footShadows();
 // rope: sled eye - hands - down to a small coil beside the right foot
 const hs=['L','R'].map(k=>out[k]),pts=[],n1=40,N0=near.clone();for(let i=0;i<n1;i++){const t=i/(n1-1),p=E.clone().lerp(N0,t);const sg=(q>0?.7*q:0)+.55*b*(1-jerk);p.y=Math.max(.13,p.y-sg*4*t*(1-t));pts.push(p)}
 const n2=NR-n1,C=V(-.55,.13,.75);for(let i=1;i<=n2;i++){const t=i/n2;if(t<.55){const u=t/.55,p=N0.clone().lerp(C,u);p.z+=-.25*Math.sin(Math.PI*u)+.0;p.y=lerp(N0.y,C.y,u**.92);pts.push(p)}else{const u=(t-.55)/.45,a=u*Math.PI*3.2;pts.push(V(C.x-.55*Math.sin(a)-.0,.13+.09*u,C.z-.55+.55*Math.cos(a)))}}rp.set(pts)}});
