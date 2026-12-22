import {start,pullstation,pu,V,lerp,out} from './_wA.js';
const rects=pullstation();let y0=0;
// elbows stay straight: the trunk rises only as far as the shoulder blades move
start({primary:'back',secondary:[],cam:[-15,3,-33],cam2:[31,4,-12],setup:{cam:[-34,2,8]},follow:0,fault:{red:['elbows','biceps']},rects,update(r,m){const b=m.bad;let dy=0;const go=()=>pu(0,{gx:2.75,m,mod:P=>{P.pelvis.y+=dy+2.3*b;P.pelvis.z+=.22*r-.25*b;P.pitch=-2-8*r-2*b;P.neck=-6+3*r;P.clav={e:lerp(21,-8,r),p:lerp(4,-14,r)}},arm:()=>({})});
 go();if(!m.bad&&m.set===1){if(r===0)y0=out.L.S.y;const t=y0;for(let i=0;i<4;i++){dy+=t-out.L.S.y;go()}}else if(m.set===1){const cb=b;for(let i=0;i<4;i++){dy+=y0+2.3*cb-out.L.S.y;go()}}}});
