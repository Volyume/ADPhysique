// ---------- both themes in one drawing pass ----------
// The two themes share all geometry, shadows and light directions; only the rim, environment, exposure and flat colours differ.
// Every material gets a second output: lights are summed in three groups and the end of the shader runs once per theme.
let MRT=null;
function mrt(){if(MRT)return MRT;const A=TH.dark,L=TH.light,u={uAmb1:{value:new THREE.Vector3(...hex(L.amber))},uRed1:{value:new THREE.Vector3(...hex(L.red))}};
 const f1=v=>v.toFixed(6),rf=f1(L.rim/A.rim),ef=f1(L.env/A.env);
 const CH=THREE.ShaderChunk,TMF=CH.tonemapping_pars_fragment;let a=TMF.indexOf('vec3 NeutralToneMapping');let d=0,b=a;for(;b<TMF.length;b++){if(TMF[b]==='{')d++;if(TMF[b]==='}'&&--d===0)break}
 const TM=TMF.slice(a,b+1).replace('NeutralToneMapping( vec3 color )','tmN( vec3 color, float ex )').replace('toneMappingExposure','ex');
 const D=CH.lights_fragment_begin,i0=D.indexOf('( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');if(i0<0)throw new Error('mrt: light loop');
 const call=/RE_Direct\( directLight,([^;]*), reflectedLight \);/,LB=D.slice(0,i0)+D.slice(i0).replace(call,(s,g)=>`
  #if UNROLLED_LOOP_INDEX == 1 || UNROLLED_LOOP_INDEX == 2
   {
   #ifdef USE_SHEEN
    vec3 sh0=sheenSpecularDirect;
   #endif
   RE_Direct( directLight,${g}, rimL );
   #ifdef USE_SHEEN
    rimS+=sheenSpecularDirect-sh0;sheenSpecularDirect=sh0;
   #endif
   }
  #else
   ${s}
  #endif`);
 if(LB===D)throw new Error('mrt: light call');
 const done=new Set(),patch=m=>{if(done.has(m))return;done.add(m);const f=m.onBeforeCompile,own=f!==THREE.Material.prototype.onBeforeCompile,basic=m.isMeshBasicMaterial,sf={value:basic&&m.transparent?L.sh/A.sh:1},kf=m.customProgramCacheKey;
  m.onBeforeCompile=(s,r)=>{f.call(m,s,r);Object.assign(s.uniforms,u,{uShF:sf});let t=s.fragmentShader;const end=t.lastIndexOf('}');
   let head,tail;const mk=basic?'#include <opaque_fragment>':'vec3 totalDiffuse =';const c=t.lastIndexOf(mk);if(c<0)throw new Error('mrt: '+m.type);head=t.slice(0,c);tail=t.slice(c,end);
   const col=n=>tail.replace('#include <tonemapping_fragment>',basic||m.toneMapped===false?'':`gl_FragColor.rgb=tmN(gl_FragColor.rgb,${f1(n?L.exp:A.exp)});`).replace('#include <colorspace_fragment>','gl_FragColor=sRGBTransferOETF(gl_FragColor);').replaceAll('uAmb',n?'uAmb1':'uAmb').replaceAll('uRed',n?'uRed1':'uRed');
   const pre='layout(location = 1) out highp vec4 gLight;\nuniform float uShF;uniform vec3 uAmb1;uniform vec3 uRed1;\n'+TM+'\n';
   if(basic){s.fragmentShader=pre+head+`{
${col(0)}}\nvec4 o0=gl_FragColor;gLight=vec4(o0.rgb,o0.a*uShF);}`;return}
   head=head.replace('#include <lights_fragment_begin>','ReflectedLight rimL=ReflectedLight(vec3(0.),vec3(0.),vec3(0.),vec3(0.));vec3 rimS=vec3(0.);\n'+LB);
   const th=(r1,e1)=>`reflectedLight=ReflectedLight(kL.directDiffuse+rimL.directDiffuse*${r1},kL.directSpecular+rimL.directSpecular*${r1},kL.indirectDiffuse*${e1},kL.indirectSpecular*${e1});
#ifdef USE_SHEEN
sheenSpecularDirect=kD+rimS*${r1};sheenSpecularIndirect=kI*${e1};
#endif
`;
   s.fragmentShader=pre+head+`ReflectedLight kL=reflectedLight;
#ifdef USE_SHEEN
vec3 kD=sheenSpecularDirect,kI=sheenSpecularIndirect;
#endif
{${th('1.','1.')}
${col(0)}}
vec4 o0=gl_FragColor;
{${th(rf,ef)}
${col(1)}}
gLight=gl_FragColor;gl_FragColor=o0;}`};
  m.customProgramCacheKey=()=>own?'mrt'+m.uuid:'mrt'+(basic?'b':'s')+(m.toneMapped===false?0:1);m.needsUpdate=true};
 const rt=new THREE.WebGLRenderTarget(W,H,{count:2,samples:4,type:THREE.UnsignedByteType,format:THREE.RGBAFormat,generateMipmaps:false,minFilter:THREE.LinearFilter});
 const c2=document.createElement('canvas');c2.width=W;c2.height=H;const g2=c2.getContext('2d',{willReadFrequently:true}),im=g2.createImageData(W,H),buf=new Uint8Array(W*H*4),px=new Uint32Array(im.data.buffer),src=new Uint32Array(buf.buffer);
 MRT=()=>{theme('dark');scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))patch(m)});const bg=[A.bg,L.bg].map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)),gl=ren.getContext();scene.background=null;
  const ac=ren.autoClear;ren.autoClear=false;ren.setRenderTarget(rt);ren.clear(true,true,true);bg.forEach((c,i)=>gl.clearBufferfv(gl.COLOR,i,[...c,1]));ren.render(scene,cam);
  const o=[0,1].map(k=>{ren.readRenderTargetPixels(rt,0,0,W,H,buf,undefined,k);for(let y=0;y<H;y++){const s0=(H-1-y)*W,d0=y*W;for(let i=0;i<W;i++)px[d0+i]=src[s0+i]|0xff000000}g2.putImageData(im,0,0);return c2.toDataURL('image/png')});
  ren.setRenderTarget(null);ren.autoClear=ac;return o};return MRT}
