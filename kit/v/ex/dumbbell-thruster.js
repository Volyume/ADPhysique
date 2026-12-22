import {keepAmber,start,V,lerp,ss,dumbbell,along,out,at,dirOf,thrusterPose,thrustPhase,thrustFault,LEN} from './_wC.js';
keepAmber({7:.4});const db=[dumbbell(),dumbbell()];
start({primary:'quads',secondary:['front_delts','glutes','triceps'],reps:2,phase:thrustPhase,samples:[-1,-.5,0,.5,1],follow:0,cam:[23,5,29],cam2:[-29,6,15],setup:{cam:[23,5,29]},fault:{red:['shoulders','front_delts'],cam:[30,5,17],phase:thrustFault},update(r,m){const q=1-m.set;
 thrusterPose(r,m,(S,s,u,d,b)=>{const R=at(V(2.5*s,6.72-.9*q,1.62+.2*q)),O=V(S.x+.2*s,S.y+LEN*.98,S.z+.05+.9*b*u),G=V(lerp(R.x,O.x,u)+.35*s*Math.sin(Math.PI*u),lerp(R.y,O.y,u),lerp(R.z,O.z,ss(.1,1,u)));return {G,k:dirOf(V(-.12*s,.12,-1)).lerp(V(-.35*s,0,-1),u).normalize(),pole:dirOf(V(.45*s,-1,.35)).lerp(V(.95*s,-.4,.4),ss(0,.7,u))}},{slo:.7});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
