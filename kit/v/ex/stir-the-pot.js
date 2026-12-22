import {start,V,D,X,lerp,ss,rot,line,tip,HB,out,pose} from './_wJ.js';
// forearms on a ball, straight body, small circles. mistake: the circles get big and the hips sway with them
const R=2.75,CZ=5.0,ball=HB(R),A=tip(V(0,.12,-7.4),58,1).A,SH=2*R+2.95,N=3;let P0=null;
start({primary:'abs',secondary:[],follow:0,cam:[27,7,18],cam2:[-22,13,25],setup:{cam:[27,7,18]},phase:t=>t<=0||t>=4.7?0:t/4.7,samples:[0,.12,.25,.4],views:[0,.12,.25],fault:{red:['lower_back','hips'],cam:[31,15,-3],phase:u=>u>=.985?[0,0,0]:[u,ss(.05,.18,u)*(1-ss(.46,.62,u)),1]},rects:[[1.5,-7.1,.9,1],[-1.5,-7.1,.9,1],[0,-1,2.4,7]],update(r,m){const b=m.bad,q=1-m.set,
 env=ss(0,.09,r)*(1-ss(.90,.99,r)),a=2*Math.PI*N*r,rad=(.55+.75*b)*env,ox=rad*Math.sin(a),oz=rad*(1-Math.cos(a))*.8,cz=CZ+oz-.45*rad;ball.put(cz,ox);
 const P={neck:-8,head:-6,clav:{p:8},leg:(H,s)=>tip(V(s*1.45,.12,-7.4),58,s),arm:(S,s)=>({G:V(.38*s+ox*1.25,2*R+.36,cz+1.25+oz*.25),f:V(-.12*s,-.10,1),k:V(-.35*s,1,.1),pole:V(.42*s,-1,-.3),curl:1})};
 const L=line(A,SH+.03*env,P);P0=L;
 if(b||q){P.pelvis=L.P.clone().add(V(-1.25*b*env*Math.sin(a+.5),-.25*b-1.3*q,-.15*q));P.pitch=L.pt;let pt=L.pt;for(let i=0;i<8;i++){pose({...P,pitch:pt,yaw:-9*b*env*Math.sin(a+.5),side:10*b*env*Math.sin(a+.5),spine:-10*b-18*q});const S=out.L.S.clone().add(out.R.S).multiplyScalar(.5);pt+=(S.y-L.S.y)*8;P.pelvis.z+=L.S.z-S.z}}}});
