import {start,pose,V,lerp,ss,heel,toes,gaitZ,cruise,rot,Yx} from './_wK2.js';
import {groundLines,footShadows} from './_wC.js';
const N=4,a=.85,DU=.6,CY=2*a/DU,LN=groundLines(CY,{n:9});const run=cruise();
start({primary:'tibialis',secondary:[],follow:0,phase:t=>run(t),samples:[0,.06,.12,.18],views:[0,.06,.18],cam:[27,5,21],cam2:[-32,5,8],setup:{cam:[27,5,21]},fault:{red:['tibialis','ankles'],cam:[33,4,7],phase:u=>[u>=.985?0:u,ss(.08,.2,u)*(1-ss(.5,.62,u)),1]},rects:[],update(r,m){toes(0);const f=(r%1)*N,b=m.bad,q=1-m.set,up=24*(1-b)*(1-q);LN.set(-f*CY);const F=s=>{const [z,l]=gaitZ(f,s,a,DU);const o=heel(V(1.0*s,.38*l,z-.55),up+8*l*(1-b)*(1-q),7*s);return o};
 const L=F(1),R=F(-1),e=Math.max(0,1);const y=Math.min(L.A.y,R.A.y)+7.85;
 pose({pelvis:V(.16*Math.cos(2*Math.PI*(f-.25)),y,-.10),pitch:5-2*q,spine:3+8*q,twist:4*Math.sin(2*Math.PI*f),neck:2+4*q,head:2,clav:{e:-1},arm:(S,s)=>{const sw=(1-q)*s*-1*Math.cos(2*Math.PI*(f+.05))*1.0;return {G:V(S.x+.75*s,S.y-5.65,S.z+.5+sw),k:V(-.2*s,0,1),pole:V(.4*s,0,-1),curl:.35}},leg:(h,s)=>({...(s>0?L:R),pole:V(.1*s,0,1)})});footShadows()}});
