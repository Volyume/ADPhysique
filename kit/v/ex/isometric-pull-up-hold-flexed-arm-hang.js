import {start,pullstation,pu,ss,kp,lerp} from './_wA.js';
const rects=pullstation();
// up, hold with small breaths, back down; the mistake sinks in small steps while the shoulders creep up
const ph=t=>t<.05||t>=4.68?0:t<1.05?ss(.05,1.05,t):t<3.45?1-.012*(1-Math.cos((t-1.05)/2.4*4*Math.PI)):1-ss(3.45,4.68,t);
start({primary:'back',secondary:['biceps'],cam:[-20,3,-31],cam2:[31,4,-12],setup:{cam:[-34,2,8]},phase:ph,fault:{red:['shoulders','elbows'],phase:kp([[0,0,0],[.13,1,0],[.19,1,0],[.23,.86,.4],[.28,.85,.4],[.32,.71,.75],[.37,.70,.75],[.41,.55,1],[.52,.54,1],[.66,1,0],[.74,.985,0],[.82,1,0],[.985,0,0],[1,0,0]])},rects,update(r,m){
 pu(r,{gx:2.85,m,mod:(P,{b})=>{P.clav.e+=20*b;P.clav.p+=6*b;P.pelvis.y-=.35*b;P.neck+=-6*b}})}});
