import {start,pose,V,D,lerp,ss,clamp,rot,X,toe,footShadows,groundLines,rod,steel,dark,DIM} from './_wI.js';
import {gaitZ,cruise,sledRig} from './_wK2.js';
import {movingShadow} from './_va.js';
// body in one long lean behind the sled, arms straight on the uprights, long steps off the balls of the feet; floor lines run past
const N=4,a=2.35,DU=.56,CY=2*a/DU,LN=groundLines(CY/2,{z0:-20,n:12,fade:[-19,-12,14,19]}),run=cruise(.1,4.6,.14),GZ=4.75,GX=1.55,sl=sledRig(3);sl.position.z=GZ+2.6;const sh=movingShadow([[1.55,GZ+2.6,.5,6.4],[-1.55,GZ+2.6,.5,6.4],[0,GZ+2.6,3.6,3.6]]);
for(const s of [1,-1]){rod(V(GX*s,.4,GZ),V(GX*s,10.2,GZ),.17,steel);rod(V(GX*s,7.6,GZ),V(GX*s,10.25,GZ),.2,dark);rod(V(GX*s,4.6,GZ),V(GX*s,4.6,GZ+4.3),.13,steel);rod(V(GX*s,.4,GZ),V(GX*s,.4,GZ+1),.17,steel)}
rod(V(-GX,4.6,GZ),V(GX,4.6,GZ),.14,steel);
start({primary:'quads',secondary:['glutes','calves'],follow:0,phase:t=>run(t),samples:[0,.06,.12,.18],views:[0,.06,.18],cam:[31,6,-6],cam2:[-29,7,13],setup:{cam:[31,6,-6]},fault:{red:['hips','lower_back'],cam:[34,6,2],phase:u=>[u>=.985?0:u,ss(.08,.22,u)*(1-ss(.5,.64,u)),1]},rects:[],update(r,m){const f=(r%1)*N,b=m.bad,q=1-m.set,up=Math.max(b,q);LN.set(-f*CY);const mv=ss(0,.4,f)*(1-ss(N-.4,N,f));
 const hy=lerp(7.15,8.15,up)+.08*Math.cos(4*Math.PI*(f+.05)),pt=lerp(50,14,up),sy=hy+5.37*Math.cos(pt*D),gy=lerp(8.75,8.6,up),reach=lerp(5.65,5.35,up),dz=Math.sqrt(reach*reach-(sy-gy)**2),hz=GZ-dz-5.37*Math.sin(pt*D)-.15;
 const F=s=>{const [z,l,p]=gaitZ(f,s,lerp(a,a*.72,up),DU),cz=lerp(-3.0,-.7,up),hl=l>0?lerp(50,14,clamp((z+a)/(2*a)))+10*l:lerp(14,50,ss(.15,1,p));return toe(V(1.1*s,.71+1.25*l,hz+cz+z),s,hl*lerp(1,.65,up),5*s)};const L=F(1),R=F(-1);
 pose({pelvis:V(.08*Math.sin(2*Math.PI*(f+.2)),hy,hz),pitch:pt,spine:2+6*q,twist:3*Math.sin(2*Math.PI*f),neck:lerp(-15,-1,up),head:lerp(-10,0,up),clav:{e:2,p:7},arm:(S,s)=>({G:V(GX*s,gy,GZ),k:V(0,1,0),pole:V(.7*s,-1,-.1)}),leg:(h,s)=>({...(s>0?L:R),pole:V(.10*s,.1,1)})});footShadows()}});
