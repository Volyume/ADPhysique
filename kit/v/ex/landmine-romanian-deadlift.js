import {lerp,start,landmine,hingeK,V} from './_wK.js';
// the bar runs away to a pivot in front; one hand behind the other on the sleeve, the end passes between the knees
const lm=landmine(19.4,18.7,{over:.95,pl:2,back:3.5}),zf=y=>lm.z(y);
start({primary:'hamstrings',secondary:['glutes'],first:'lower',follow:0,cam:[31,6,-13],cam2:[27,7,18],setup:{cam:[27,7,18]},fault:{red:['lower_back','upper_back'],cam:[33,6,-7]},rects:lm.rects,update(r,m){let G;
 for(let i=0;i<3;i++){const d=lm.dir();G=hingeK(r,{th:[2,34],sh:[1,5],pt:[1,66],x:1.75,yaw:14,pole:.25,m,round:36,keep:.84,away:1.9,arm:(S,s)=>{let y=6,z=2;const o=s>0?.45:-.45,L=5.62;for(let j=0;j<40;j++){z=lerp(z,zf(y),.5);y=S.y-Math.sqrt(Math.max(.1,L*L-S.x*S.x-(S.z-z)**2))}if(s>0)lm.aim(V(0,y,z));return {G:lm.at(0,0,o),k:lm.dir().negate(),pole:V(.6*s,0,-1)}}})}}});
