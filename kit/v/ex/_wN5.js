// snatches on the frame of _wN4
import {oly,sortK,faultSeq,SFLOOR,HANGP,TALL,firstPull,toFloor,OVERP,STD,N0,DEEP} from './_wN4.js';
import {barbell} from './_wN.js';
export {sortK,faultSeq,STD,OVERP,TALL};
export const SOV={...OVERP,z:-.1,p:[1,-.3,.1],ce:18},SQ={sh:20,th:40,pt:11,sp:-3,heel:0,hy:0,nk:-4,hd:-4},FULL={sh:34,th:104,pt:27,sp:-8,heel:0,hy:0,nk:-10,hd:-8};
export const SH={...HANGP,sh:8,th:27,pt:33,bz:1.14,p:[.4,0,-1]};
// flight: t = power position, arrives overhead at t+.5. C catch position, f bar drifting forward 0..1
export const snFly=(t,C=SQ,f=0)=>[[t+.17,{sh:0,th:-1,pt:-6+8*f,heel:20,bz:1.24+1.5*f,by:0,ce:13,p:[1,.2,-.6],nk:2,hd:0,rk:0}],[t+.29,{sh:0,th:0,pt:-4+9*f,heel:18,bz:1.42+2.1*f,by:11.6,ce:13,p:[1,.6,-.3],rk:0,u:-.1,z:1.45+1.6*f}],[t+.38,{sh:6,th:12,pt:-1+9*f,heel:6,rk:1,u:.22,z:1.5+1.7*f,p:[1,-.1,-.1],ce:11,nk:-6,hd:-5}],[t+.45,{u:.62,z:1.0+1.9*f,p:[1,-.55,.2],ce:14}],[t+.53,{...C,...SOV,z:-.1+2.8*f,u:1-.05*f}],[t+.70,{...C,...SOV,z:-.1+2.8*f,u:1-.05*f}],[t+1.12,{...STD,...SOV,nk:0,hd:0,sp:0}]];
export const snBack=t=>[[t,{...STD,...SOV,sp:0}],[t+.2,{u:.45,z:1.45,p:[1,-.55,.1],ce:9,nk:-7,hd:-5}],[t+.34,{u:.12,z:1.55,p:[1,.05,-.2],rk:1,ce:7,bz:1.55,by:11.2,nk:0,hd:0}],[t+.46,{sh:4,th:8,pt:6,rk:0,bz:1.45,by:10.0,p:[.9,.3,-.6],ce:2}],[t+.66,{sh:8,th:18,pt:16,bz:1.26,by:0,p:[.4,0,-1],ce:-3}]];
export const snBar=()=>barbell({plates:[[2.25,.42]],half:10.2,grip:6.7});
export const G={gx:4.7,x:1.5,yaw:13,h0:.35};
export {oly,SFLOOR,firstPull,toFloor};
