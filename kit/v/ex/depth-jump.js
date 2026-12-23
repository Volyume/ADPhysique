import {jumper,F2,G0,AR,add,box,dark,THREE,V} from './_wIj.js';
// box behind the landing spot; step off, touch down with both feet, straight up again, then back onto the box
const h=3.0,ZB=-4.3,mt=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});add(box(5.2,h-.2,3.8,.08),mt,V(0,(h-.2)/2,ZB));add(box(5.3,.2,3.9,.06),dark,V(0,h-.1,ZB));
const B=h+.71,ZS=ZB-.05,P=(z=ZS,y=B,hh=0)=>({y,z,h:hh}),T=4.7,ta=1.34,tb=1.96,J=t=>9.35-.6*(t-ta)/(tb-ta)+49*(t-ta)*(tb-t),fy=t=>.71+49*(t-ta)*(tb-t);
const TOP={hy:h+8.5,hz:ZS,pt:1,sp:0,nk:0,...F2(P()),...AR(5)},ST={hy:8.45,hz:.05,pt:2,sp:0,nk:0,...F2(G0),...AR(6)};
const A=[[0,TOP],[.2,TOP],[.52,{hy:h+8.35,hz:-3.2,pt:5,nk:5,L:P(-1.2,B+.25,-6),R:P(ZS,B,14),...AR(-12)}],[.74,{hy:h+7.4,hz:-1.5,pt:8,nk:4,L:P(.1,B-.3,6),R:P(ZS+.5,B+.05,42),...AR(-30)}],[.92,{hy:h+6.0,hz:-.45,pt:9,L:P(.1,2.2,16),R:P(-1.3,3.4,34),...AR(-38)}],[1.02,{hy:8.25,hz:-.25,pt:11,nk:-3,L:P(0,.71,16),R:P(0,.95,18),...AR(-42)}]];
const UP=[[1.12,{hy:7.35,hz:-.65,pt:20,nk:-8,...F2(P(0,.71,8)),...AR(-46)}],[1.18,{hy:7.25,hz:-.7,pt:21,nk:-8,...F2(P(0,.71,8)),...AR(-40)}],[ta,{hy:9.35,hz:.05,pt:1,nk:-5,...F2(P(0,.71,45)),...AR(120,.93)}],...[1.5,1.65,1.8].map((t,i)=>[t,{hy:J(t),hz:.05,pt:0,nk:-7+3*i,...F2(P(0,fy(t),[46,42,30][i])),...AR([172,176,140][i],.96)}])];
const E=[[tb,{hy:8.55,hz:0,pt:6,nk:-3,...F2(P(0,.71,24)),...AR(80,.9)}],[2.08,{hy:7.2,hz:-.65,pt:20,nk:-8,...F2(G0),...AR(52,.92)}],[2.26,{hy:6.3,hz:-1.05,pt:30,nk:-10,...F2(G0),...AR(44,.94)}],[2.34,{hy:6.3,hz:-1.05,pt:30,nk:-10,...F2(G0),...AR(44,.94)}],[2.8,ST],[2.95,ST],
 [3.12,{hy:8.42,hz:-.1,pt:7,nk:5,L:G0,R:P(-1.0,2.2,22),...AR(12)}],[3.32,{hy:8.3,hz:-.55,pt:13,nk:6,L:G0,R:P(-3.4,B+.6,10),...AR(20,.92,3.0)}],[3.46,{hy:8.3,hz:-.95,pt:17,nk:6,L:P(0,.71,8),R:P(ZS,B,0),...AR(24,.92,3.0)}],[3.68,{hy:9.0,hz:-2.0,pt:21,nk:4,L:P(0,.71,44),R:P(ZS,B,0)}],[3.86,{hy:10.3,hz:-3.2,pt:14,nk:2,L:P(-.5,2.4,40),R:P(ZS,B,0),...AR(16)}],[4.06,{hy:h+8.3,hz:ZS+.15,pt:4,L:P(-2.3,B+.55,20),R:P(ZS,B,0)}],[4.24,{hy:h+8.45,hz:ZS,pt:2,L:P(ZS,B,0),...AR(6)}],[4.4,TOP],[T,TOP]];
// mistake: sinks in and waits on the floor before the jump. the clean clock is held there while the body stays low
const WAIT={hy:6.0,hz:-1.2,pt:34,sp:8,nk:-8,...F2(G0),...AR(-20)};
jumper({tp:T,reps:1.01,K:[...A,...UP,...E],KB:[...A,[1.12,{...WAIT,hy:6.3}],[1.16,WAIT],[1.24,WAIT],[ta,UP[2][1]],...UP.slice(3),...E],
 FS:[[0,1.0,1.25,0,1],[1.0,1.15,.35,1,1],[1.15,1.24,1.7,1,1],[1.24,ta,.35,1,0],[ta,2.3,1.1],[2.3,2.9,.5],[2.9,T,1.4],[0,1.0,.95],[1.0,2.3,1.35],[2.3,2.9,.45],[2.9,T,1.3]],
 x:1.3,yaw:7,knee:.18,secondary:['calves','glutes'],samples:[0,.52,.8,1.15,1.34,1.65,2.3,3.4],cam:[29,5,16],cam2:[-29,5,12],setup:{cam:[29,5,16]},fault:{red:['ankles','calves'],cam:[32,5,9]},rects:[[0,ZB,5.2,3.8]]});
