import {hang,GY} from './_wD3.js';
import {lerp,ss,V,D,chain,DIM} from './_wD2.js';
// solve the top position so that the toes meet the bar
const TOE=1.75,BK=1.15,top=t=>{const p=3-t,sp=t*.9,Sy=GY-Math.sqrt(5.95**2-BK*BK),c=chain(p,sp)(6.35,.21),H=V(0,Sy-c.y,-.12-BK-c.z),d=Math.hypot(GY-.35-H.y,.3-H.z);return {H,d}};
let lo=20,hi=78;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(top(m).d>DIM.LT+DIM.LS+TOE-.05)lo=m;else hi=m}
const T=lo,h=top(T).H,TH=180-Math.atan2(.3-h.z,GY-.35-h.y)/D;window.TT={T,TH,d:top(T).d};
hang((r,m)=>{const b=m.bad;return {th:lerp(2,TH,r)-26*b*(1-r),kn:4+4*Math.sin(Math.PI*r),pf:lerp(32,62,r),t:T*(.25*r+.75*r*r),back:BK*ss(0,1,r),sw:b*(-20+20*r),nk:lerp(-2,14,r),sp:-14*b*(1-r)}},{cam:[31,6,17],cam2:[-32,3,12],fault:{red:['shoulders','lower_back'],cam:[31,4,17]}});
