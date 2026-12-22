import {start,barbell,pullW,CONV,kp,V,link,BM,box,add,rod,steel,dark,chrome} from './_wA.js';
// a band over each end of the bar, held down by a heavy floor peg
const X0=8.5,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5}),bands=[];
for(const s of [1,-1]){add(box(1.5,.3,4.6),steel,V(X0*s,.16,1.1));for(const z of [-.4,2.6]){rod(V((X0-.5)*s,.5,z),V((X0+.5)*s,.5,z),.13,chrome);for(const d of [-.5,.5])add(box(.14,.5,.4),steel,V((X0+d)*s,.45,z));bands.push([s,z,link(.12,BM)])}bands.push([s,null,link(.13,BM)])}
const f=pullW(bar,{...CONV,flt:{y:.45,z:-.1,p:4,spine:26,bar:1.7}});
start({primary:'back',secondary:['hamstrings','glutes'],cam:[28,8,-22],cam2:[-28,8,-22],setup:{cam:[31,8,14]},fault:{red:['lower_back','shoulders'],cam:[33,6,-9],phase:kp([[0,0,0],[.03,0,0],[.11,.36,1],[.30,.36,1],[.46,.36,0],[.66,1,0],[.72,1,0],[.985,0,0],[1,0,0]])},rects:[[X0,1.1,1.5,4.6],[-X0,1.1,1.5,4.6]],update(r,m){f(r,m);const p=bar.position;
 for(const [s,z,l] of bands)z==null?l.set(V(X0*s,p.y+.30,p.z-.17),V(X0*s,p.y+.30,p.z+.17)):l.set(V(X0*s,.5,z),V(X0*s,p.y+.28,p.z+(z<1?-.2:.2)))}});
