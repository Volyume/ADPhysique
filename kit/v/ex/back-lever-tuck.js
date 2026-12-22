import {start,pullstation,lever,keys,holdPhase,kp} from './_wG.js';
const rects=pullstation({x:7.6});
// [r, arm angle, pitch, spine, thigh, knee]: roll back under the bar, hips pass between the arms, chest ends facing the floor
export const K=[[0,0,-4,14,122,140],[.22,26,-88,48,138,152],[.42,28,-160,82,144,154],[.58,22,-212,80,142,152],[.78,4,-240,42,130,142],[1,-21,-266,12,118,138]],at=(r,i)=>keys(r,K.map(k=>[k[0],k[i]]));
start({primary:'back',secondary:['biceps','chest'],cam:[25,6,24],cam2:[-26,9,-22],setup:{cam:[27,5,21]},samples:[0,.22,.42,.58,.78,1],views:[0,.5,1],phase:holdPhase(1.8,3.0),follow:0,fault:{red:['hips','lower_back'],cam:[27,6,21],phase:kp([[0,0,0],[.25,1,0],[.34,1,1],[.52,1,1],[.66,1,0],[.74,1,0],[.985,0,0],[1,0,0]])},rects,update(r,m){const b=m.bad,q=1-m.set;
 lever({a:at(r,1)-7*b,pt:at(r,2)-26*b,sp:at(r,3)-6*b+0*q,th:at(r,4)*(1-.97*q)-62*b,kn:at(r,5)*(1-.9*q)-62*b,pf:keys(r,[[0,30],[.25,0],[.6,0],[1,30]]),neck:keys(r,[[0,-4],[.45,22],[1,-14]]),head:keys(r,[[0,-4],[.45,12],[1,-10]]),ce:keys(r,[[0,14],[.3,3],[.6,2],[1,4]]),cp:keys(r,[[0,4],[1,-10]])})}});
