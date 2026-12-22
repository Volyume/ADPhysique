import {bb,barbell,ST,DIP,RK,LO,MIDP,down,sortK,faultSeq} from './_wF2.js';
const bar=barbell({plates:[[2.25,.42]],half:9.8,grip:6.4}),r0={...ST,...RK,heel:0,hy:0,nk:0,hd:0};
const press=[[.98,{...MIDP,u:.40,nk:-12,hd:-8}],[1.2,{...MIDP,u:.78,z:.7,ce:12,nk:-4,hd:-2}],[1.4,{...LO,nk:2,hd:0}]];
bb({bar,secondary:['triceps','side_delts'],primary:'front_delts',cam:[19,4,33],cam2:[-29,5,20],setup:{cam:[-25,5,26]},fault:{red:['shoulders','triceps'],cam:[31,4,18],phase:faultSeq([[.1,.45,.5,0,1],[.45,2.2,2.0,1,1],[2.2,2.35,.4,1,0],[2.35,3.5,1.1],[.25,1.4,1.5],[1.4,2.2,.3],[2.2,4.0,1.4]])},
 S:{...ST,...RK,sp:14,nk:10,hd:4,pt:-3,p:[.8,-1,.1]},
 K:sortK([[0,r0],[.3,r0],[.66,{...DIP,sh:19,th:27,pt:1,...RK}],[.72,{sh:19,th:27,pt:1,...RK}],[.93,{sh:3,th:3,pt:-1,heel:15,hy:.22,u:.22}],[1.18,{heel:0,hy:0}],[1.25,ST],...press,[2.3,{nk:2,hd:0}],[3.0,{nk:0,hd:0}],[3.02,ST],[3.2,{sh:9,th:14,pt:1}],[3.55,ST],[4.7,r0]],down(2.3,3.1)),
 KB:sortK([[0,r0],[.45,{...r0,pt:-4}],[1.0,{...MIDP,u:.25,nk:-12,hd:-8,pt:-9,sp:-6}],[1.5,{...MIDP,u:.52,nk:-8,hd:-6,pt:-10,sp:-8}],[2.1,{...LO,u:.97,nk:2,hd:0,pt:-4,sp:-3}],[2.35,{...ST,sp:0,nk:2,hd:0}],[4.7,{...r0,sp:0}]],down(2.4,3.1))});
