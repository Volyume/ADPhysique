import {bb,ST,RK,LO,down,sortK,faultSeq,THREE,scene,add,rod,box,steel,chrome,dark,plate,V} from './_wF2.js';
// strongman log: solid steel cylinder with two windows, a handle front to back in each
const g=new THREE.Group();scene.add(g);const R=1.18,cy=(r,x0,x1,m)=>{const o=add(new THREE.CylinderGeometry(r,r,x1-x0,56),m,V((x0+x1)/2,0,0),g);o.rotation.z=Math.PI/2};
cy(R,-1.12,1.12,steel);for(const s of [1,-1]){const a=s>0?[3.2,6.9]:[-6.9,-3.2];cy(R,...a,steel);for(const z of [.93,-.93])add(box(2.3,1.0,.34,.08),steel,V(2.16*s,0,z),g);rod(V(2.16*s,0,-.95),V(2.16*s,0,.95),.17,chrome,g);
 const b=s>0?[6.9,8.6]:[-8.6,-6.9];cy(.25,...b,chrome);const c=s>0?[7.0,7.45]:[-7.45,-7.0];cy(1.75,...c,plate);cy(1.5,c[0]-.03,c[1]+.03,dark);cy(.38,...(s>0?[7.45,7.75]:[-7.75,-7.45]),steel)}
const R1={...RK,u:0,z:2.32,p:[.5,-1,.75],ka:172,ce:3,cp:8},MD={u:.42,z:2.5,p:[.7,-.8,.8],ka:178,ce:8,cp:4},L1={...LO,z:.1,ka:180},r0={...ST,pt:-4,...R1,heel:0,hy:0,nk:-4,hd:-3,sp:0};
const dn=(a,b)=>[[a,L1],[a+(b-a)*.5,{...MD,u:.5,nk:-14,hd:-9}],[b,R1]];
bb({bar:g,neutral:true,gx:2.16,h0:-.35,x:1.6,secondary:['triceps','abs'],primary:'front_delts',cam:[22,4,31],cam2:[-30,5,18],setup:{cam:[-27,5,23]},fault:{red:['shoulders','triceps'],cam:[33,4,14],phase:faultSeq([[.1,.66,.8,0,1],[.66,.9,.6,1,1],[.9,1.15,1.4,1,1],[1.15,1.75,1.0,1,0],[1.75,3.5,1.5],[.25,1.7,1.7],[1.7,2.4,.3],[2.4,4.0,1.4]])},
 S:{...ST,sh:14,th:34,pt:22,...R1,u:-.86,z:2.5,p:[.9,-.1,-1],ka:35,ce:-2,cp:8,nk:-4,hd:-2,sp:6},
 K:sortK([[0,r0],[.3,r0],[.66,{sh:19,th:27,pt:-4,...R1}],[.74,{sh:19,th:27,pt:-4,...R1}],[.98,{sh:2,th:1,pt:-6,heel:13,hy:.2,...R1,u:.16,z:2.45,nk:-12,hd:-9}],[1.18,{...MD,u:.5,heel:0,hy:0,nk:-14,hd:-9}],[1.4,{...MD,u:.8,z:1.3,ce:13,pt:-2,nk:-4,hd:-2}],[1.65,{...ST,...L1,nk:2,hd:0}],[2.45,{...ST,nk:2,hd:0}],[3.3,{...ST,pt:-4,nk:-6,hd:-4}],[3.5,{sh:9,th:14,pt:-4}],[3.8,{...ST,pt:-4}],[4.7,r0]],dn(2.5,3.4)),
 KB:sortK([[0,r0],[.3,r0],[.66,{sh:19,th:27,pt:-7,...R1,u:.2,z:2.5,nk:-10,hd:-8}],[.9,{sh:17,th:24,pt:-13,sp:-6,...MD,u:.36,z:2.55,nk:-8,hd:-8}],[1.15,{sh:15,th:20,pt:-15,sp:-8,...MD,u:.40,z:2.6,nk:-6,hd:-8}],[1.75,{...ST,...L1,sp:0,nk:2,hd:0}],[2.45,{...ST,nk:2,hd:0}],[4.7,{...r0}]],dn(2.5,3.4))});
