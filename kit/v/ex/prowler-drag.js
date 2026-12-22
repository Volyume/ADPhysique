import {start,pose,V,lerp,ss,gaitZ,cruise,link,dark,sledRig} from './_wK2.js';
import {groundLines,footShadows,toe,strapM} from './_wC.js';
import {movingShadow} from './_va.js';
import {out} from '../kit.js';
// walks forward with the sled in tow, body leaning into the straps; the floor lines run past underneath
const N=4,a=1.15,DU=.6,CY=2*a/DU,LN=groundLines(CY,{z0:-20,n:10,fade:[-19,-15,9,13]}),run=cruise(.1,4.6,.12),SZ=-13.4,sl=sledRig(3);sl.rotation.y=Math.PI;sl.position.z=SZ;const sh=movingShadow([[1.55,SZ,.5,6.4],[-1.55,SZ,.5,6.4],[0,SZ,3.6,3.6]]);
const st=[1,-1].map(()=>link(.09,strapM)),yk=[1,-1].map(()=>[link(.05,dark),link(.05,dark)]),hd=[1,-1].map(()=>link(.17,dark)),ln=link(.1,strapM),E=V(0,.76,SZ+3.0);
start({primary:'hamstrings',secondary:['glutes','quads'],follow:0,phase:t=>run(t),samples:[0,.06,.12,.18],views:[0,.06,.18],cam:[31,8,-9],cam2:[28,8,18],setup:{cam:[31,8,-9]},fault:{red:['lower_back','hips'],cam:[34,6,-3],phase:u=>[u>=.985?0:u,ss(.08,.22,u)*(1-ss(.5,.64,u)),1]},rects:[],update(r,m){const f=(r%1)*N,b=m.bad,q=1-m.set,up=Math.max(b,.9*q);LN.set(-f*CY);
 const F=s=>{const [z,l,p]=gaitZ(f,s,a,DU);const hl=l>0?lerp(34,4,Math.min(1,Math.max(0,(z+a)/(2*a))))*(.35+.65*l)*1:34*ss(.45,1,p);return toe(V(1.05*s,.71+.55*l,z-.75),s,hl,6*s)};const L=F(1),R=F(-1),H=V(.12*Math.sin(2*Math.PI*(f+.2)),lerp(7.72,8.34,up)+.06*Math.cos(4*Math.PI*(f+.05)),lerp(.15,-.62,up));
 pose({pelvis:H,pitch:lerp(31,2,up),spine:4*(1-up)+7*q,twist:4*Math.sin(2*Math.PI*f),neck:lerp(-10,3,up),head:lerp(-8,2,up),clav:{e:-2,p:lerp(-9,-4,up)},arm:(S,s)=>({G:V(lerp(2.05,2.35,up)*s,S.y-lerp(5.25,5.6,up),S.z-lerp(2.5,1.75,up)),k:V(-.12*s,.35,1),pole:V(.55*s,.1,-1)}),leg:(h,s)=>({...(s>0?L:R),pole:V(.12*s,.1,1)})});footShadows();
 const J=V(0,(out.L.G.y+E.y)/2,(out.L.G.z*.42+E.z*.58));J.y=lerp(out.L.G.y,E.y,.62);if(q>0)J.y=Math.max(.3,J.y-1.6*q);
 ['L','R'].forEach((k,i)=>{const o=out[k],p=o.G.clone().addScaledVector(o.k,.6),n=o.G.clone().addScaledVector(o.k,-.6),e=o.G.clone().addScaledVector(J.clone().sub(o.G).normalize(),1.3);hd[i].set(p,n);yk[i][0].set(p,e);yk[i][1].set(n,e);st[i].set(e,J)});ln.set(J,E)}});
