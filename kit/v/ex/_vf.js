// kettlebell video helpers: timing of the mistake section
import {ss,lerp,clamp,scene} from '../kit.js';
// mistake shows part of the way through a lift (r = rm), is held, corrected there, then the rep is finished
export const midFault=(rm=.4)=>u=>u<.26?[rm*ss(0,.26,u),ss(.05,.25,u),1]:u<.46?[rm,1,1]:u<.60?[rm,1-ss(.46,.60,u),1]:u<.78?[lerp(rm,1,ss(.60,.76,u)),0,0]:[1-ss(.78,.98,u),0,0];
// goes to the end of the range cleanly, the mistake shows on the way back
export const riseFault=(rm=.6)=>u=>u<.22?[ss(0,.22,u),0,0]:u<.36?[lerp(1,rm,ss(.22,.36,u)),ss(.22,.35,u),1]:u<.50?[rm,1,1]:u<.64?[rm,1-ss(.50,.64,u),1]:[rm*(1-ss(.64,.95,u)),0,0];
// list of [from,to,seconds,bad from,bad to]
export const seq=S=>{const T=S.reduce((a,s)=>a+s[2],0);return u=>{let x=clamp(u)*T;for(let i=0;i<S.length;i++){const [a,b,d,p=0,q=0]=S[i];if(x<=d||i===S.length-1){const k=clamp(x/d);return [lerp(a,b,k),lerp(p,q,ss(0,1,k))]}x-=d}}};
// one-sided work: red knees, elbows, wrists, shoulders and arm muscles only on the side that makes the mistake (s=1 the figure's left). Trunk and hips stay whole. Call before start()
export function redArm(s=1){scene.traverse(o=>{const m=o.material;if(!o.isMesh||o.frustumCulled||!m.isMeshPhysicalMaterial||m.userData.rs)return;m.userData.rs=1;const f=m.onBeforeCompile,g=`step(0.,${s>0?'':'-'}vR.x)`;
 m.onBeforeCompile=(h,r)=>{f(h,r);h.fragmentShader=h.fragmentShader.replace('uBad[i]*mB',`((i>=1&&i<=4)?${g}:1.)*uBad[i]*mB`).replace('uRed*sd,-uW[i]*mM',`uRed*sd,-uW[i]*(((i>=5&&i<=9)||i==12)?${g}:1.)*mM`)}})}
// a working muscle that is also the mistake fades from amber to red and back instead of blinking off. a = {muscle index: amber weight}, s = side or 0 for both
export function keepAmber(a,s=0){scene.traverse(o=>{const m=o.material;if(!o.isMesh||o.frustumCulled||!m.isMeshPhysicalMaterial||m.userData.ka)return;m.userData.ka=1;const f=m.onBeforeCompile,e=Object.entries(a).map(([i,w])=>`(i==${i}?${w}:0.)`).join('+'),g=s?`step(0.,${s>0?'':'-'}vR.x)*`:'';
 m.onBeforeCompile=(h,r)=>{f(h,r);h.fragmentShader=h.fragmentShader.replace('if(uW[i]<-.001)',`if(uW[i]<0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,uAmb*sd,${g}(${e})*mM(i,vR));if(uW[i]<0.)`)}})}
