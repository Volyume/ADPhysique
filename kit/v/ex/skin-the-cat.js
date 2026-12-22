import {start,pullstation,lever,ring,keys,kp,ss,out,V} from './_wG.js';
const y=21.0,YB=26.4,rects=pullstation({y:YB,x:7.8}),R=[ring(),ring()];
// [r, arm angle, pitch, spine, thigh, knee]: tuck, hips up and over between the straps, legs out behind towards the floor
const K=[[0,0,-4,4,2,5],[.17,8,-20,20,82,112],[.34,27,-84,46,134,146],[.50,27,-152,66,140,146],[.64,14,-212,56,126,112],[.80,-9,-262,24,74,48],[1,-31,-302,4,34,10]],at=(r,i)=>keys(r,K.map(k=>[k[0],k[i]]));
start({primary:'back',secondary:['chest','abs'],cam:[25,5,24],cam2:[-26,8,-22],setup:{cam:[27,4,21]},samples:[0,.17,.34,.5,.64,.8,1],views:[.34,.6,1],phase:t=>t<.05||t>=4.66?0:t<2.2?.6*ss(.05,2.2,t)+.4*(t-.05)/2.15:t<2.5?1:1-(.6*ss(2.5,4.66,t)+.4*(t-2.5)/2.16),follow:0,fault:{red:['shoulders'],cam:[27,5,21],phase:kp([[0,0,0],[.13,.98,.6],[.17,1,1],[.34,1,1],[.52,0,0],[.55,0,0],[.76,1,0],[.79,1,0],[.985,0,0],[1,0,0]])},rects,update(r,m){const b=m.bad*ss(.6,1,r),q=1-m.set;
 lever({y,gx:2.25,a:at(r,1)-9*b,pt:at(r,2)-20*b,sp:at(r,3)+16*b,th:at(r,4)-16*b,kn:at(r,5)+26*b,pf:keys(r,[[0,30],[.3,6],[.7,10],[1,34]]),neck:keys(r,[[0,-6],[.45,22],[1,-6]])+24*b,head:keys(r,[[0,-6],[.45,12],[1,-4]])+12*b,ce:keys(r,[[0,15],[.3,3],[.6,2],[1,6]])+4*q,cp:keys(r,[[0,4],[1,-12]]),k:s=>V(-.35*s,0,-.94)});
 ['L','R'].forEach((k,i)=>R[i].put(out[k].G,V(i?.35:-.35,0,-.94),V(i?-2.35:2.35,YB,0)))}});
