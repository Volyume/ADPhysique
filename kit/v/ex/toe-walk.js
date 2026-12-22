import {start,pose,V,lerp,ss,gaitZ,cruise} from './_wK2.js';
import {groundLines,footShadows,toe} from './_wC.js';
const N=4,a=.85,DU=.6,CY=2*a/DU,LN=groundLines(CY,{n:9}),run=cruise();
start({primary:'calves',secondary:['tibialis'],follow:0,phase:t=>run(t),samples:[0,.06,.12,.18],views:[0,.06,.18],cam:[27,5,-22],cam2:[32,5,8],setup:{cam:[31,5,-14]},fault:{red:['calves','ankles'],cam:[33,4,-7],phase:u=>[u>=.985?0:u,ss(.08,.2,u)*(1-ss(.5,.62,u)),1]},rects:[],update(r,m){const f=(r%1)*N,b=m.bad,q=1-m.set,up=44*(1-.86*b)*(1-q);LN.set(-f*CY);const F=s=>{const [z,l]=gaitZ(f,s,a,DU);const o=toe(V(1.0*s,.71+.38*l,z-.4),s,up,6*s);return o};
 const L=F(1),R=F(-1),y=Math.min(L.A.y,R.A.y)+7.80;
 pose({pelvis:V(.16*Math.cos(2*Math.PI*(f-.25)),y,lerp(.35,-.1,Math.max(b,q))),pitch:2-2*q,spine:9*q,twist:4*Math.sin(2*Math.PI*f),neck:1+5*q,head:1+3*q,clav:{e:-1},arm:(S,s)=>{const sw=(1-q)*s*-1*Math.cos(2*Math.PI*(f+.05))*.9;return {G:V(S.x+.65*s,S.y-5.75,S.z+.4+sw),k:V(-.2*s,0,1),pole:V(.4*s,0,-1),curl:.35}},leg:(h,s)=>({...(s>0?L:R),pole:V(.1*s,0,1)})});footShadows()}});
