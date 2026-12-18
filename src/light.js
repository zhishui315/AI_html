import * as T from 'three'
import {smooth,clamp,lerp,rng} from './map.js'
const {sin,cos,PI}=Math
const V=(...a)=>new T.Vector3(...a)
const uniform=v=>({value:v})
const common=`
 uniform float time,day,dusk,night;
 uniform vec3 sun, key, horizon, fog, zenith, light;
 uniform mat4 shadowVP;
 uniform sampler2D shadowTex;
 uniform float invRes;
 float hash(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
 }
 float noise(vec2 p){
   vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),mix(hash(p+vec2(0.,1.)),hash(p+1.),f.x),f.y);
 }
 float fbm(vec2 p){
   return noise(p)*.52+noise(p*2.07+4.1)*.26+noise(p*4.32+13.2)*.15+noise(p*9.7)*.07;
 }
 float shade(vec3 p,vec3 N){
   vec3 s=(shadowVP*vec4(p+N*.18,1.)).xyz*.5+.5;
   float edge=max(abs(s.x-.5),abs(s.y-.5));
   if(edge>.5||s.z>1.||s.z<0.)return 1.;
   vec2 pix=s.xy/invRes-.5,uv=(floor(pix)+.5)*invRes,f=fract(pix);
   vec2 d=vec2(invRes,0);
   float z=s.z-.00013;
   vec4 a=step(vec4(z),vec4(texture2D(shadowTex,uv).r,texture2D(shadowTex,uv+d.xy).r,texture2D(shadowTex,uv+d.yx).r,texture2D(shadowTex,uv+d.xx).r));
   return mix(mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y),1.,smoothstep(.44,.5,edge));
 }
 vec3 air(vec3 col,vec3 pos){
   vec3 v=pos-cameraPosition;
   float d=length(v),height=pos.y;
   float depth=max(0.,d-108.);
   float low=.65*exp(-.000092*(height-49.)*(height-49.));
   float haze=(1.-exp(-depth*.000887*(1.+low)))*.76;
   haze=mix(haze,1.,smoothstep(540.,1710.,d));
   float glow=pow(max(0.,dot(normalize(v),sun)),5.);
   vec3 mist=mix(fog,horizon,.24+glow*.46);
   vec3 c=mix(col,mist,haze);
   return mix(c,horizon,smoothstep(1000.,1670.,d));
 }
`
const instanced=`
 attribute vec3 center,extent;
 attribute float angle;
 attribute vec4 pigment;
 varying vec4 albedo;
 varying vec3 wp,wn;
 void main(){
   float c=cos(angle),s=sin(angle);
   mat3 turn=mat3(c,0,-s,0,1,0,s,0,c);
   #ifdef LAND
    bool top=extent.y<.0001;
    vec3 p=top?vec3(position.x,0,-position.y):position;
    wn=top?vec3(0,1,0):turn*vec3(0,0,1);
    wp=center+turn*(extent*p);
    albedo=pigment;albedo.rgb*=top?1.:.68+.32*(position.y+.5);
   #else
    wn=turn*normal;
    wp=center+turn*(extent*position);
    albedo=pigment;
    albedo.rgb*=.96+.08*position.y;
   #endif
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }
`
const surface=common+`
 uniform sampler2D lanternMap;
 varying vec4 albedo;
 varying vec3 wn,wp;
 void main(){
   float diffuse=max(0.,dot(wn,key));
   float vis=diffuse>.001?shade(wp,wn):.0;
   float top=wn.y;
   float beam=vis*diffuse;
   float dist=distance(wp,cameraPosition);
   vec3 amb=mix(vec3(.24,.339,.51),vec3(.526,.615,.701),day)*(.88+.135*top+.068*wn.z);
   amb+=vec3(.075,.026,.015)*dusk;
   vec3 A=albedo.rgb;
   #ifdef LAND
     if(dist<390.){
       float mottled=noise(floor(wp.xz*2.+wp.y*vec2(1.,1.4)))*.085-.043;
       float st=step(.965,fract(wp.y*.64))*.06;
       A+=mottled-st;
       if(wn.y<.5){
          float moss=noise(floor(wp.xz*.78+wp.y*.075))*noise(floor(wp.xy*.48));
          A=mix(A,A*vec3(.61,.94,.52),smoothstep(.27,.62,moss));
       }
     }
   #endif
   vec3 c=A*(amb+beam*light);
   if(night>.01){
     vec3 lamp=texture2D(lanternMap,wp.xz/768.+.5).rgb;
     float amount=night*lamp.r*exp(-abs(lamp.g*192.-wp.y)*.33);
     c+=(A+.12)*vec3(.994,.461,.087)*amount;
   }
   // 暖色高光渐进压缩，保留墙面、石阶和浅色木作的细节
   c=min(c,.825)+.185*(1.-exp(-max(c-.825,vec3(0.))/.185));
   #ifdef LAND
    c*=mix(.83,1.,smoothstep(0.,3.9,wp.y));
   #endif
   float spec=pow(max(0.,dot(reflect(-key,wn),normalize(cameraPosition-wp))),13.);
   c+=light*.105*spec*vis;
   float lit=albedo.a*night;
   if(albedo.a<.918)lit*=.824;
   c=mix(c,mix(vec3(1.49,.696,.164),vec3(1.25,1.01,.538),.5+.5*sin(albedo.a*73.)),pow(lit,1.42));
   gl_FragColor=vec4(air(c,wp),1.);
 }
`
const skyFragment=common+`
 varying vec3 vdir;
 void main(){
   vec3 dir=normalize(vdir);
   float h=dir.y;
   float facing=dot(dir,sun);
   float toward=max(facing,0.);
   float moon=max(-facing,0.);
   vec3 gradient=mix(horizon,zenith,pow(clamp(h*1.48,0.,1.),.63));
   gradient+=vec3(.37,.30,.21)*pow(toward,10.)*(day+dusk*.4);
   gradient+=vec3(.16,.20,.29)*pow(moon,55.)*night;
   if(h>0.005){
     vec2 uv=dir.xz/(h+.055);
     vec2 xy=dir.xz/(h+1.)*370.;
     float star=hash(floor(xy));
     gradient+=smoothstep(.994,1.,star)*(1.-smoothstep(.025,.32,length(fract(xy)-.5)))*night*smoothstep(.05,.33,h)*(.69+.26*sin(star*974.+time*1.36));
     float g=fbm(uv*vec2(1.3,2.3)+time*vec2(.003,.0016));
     float shape=smoothstep(.34,.69,g)*smoothstep(.01,.15,h);
     vec3 cloud=mix(mix(vec3(.155,.20,.33),vec3(.99,.965,.899),day),vec3(1.,.64,.47),dusk*.59);
     gradient=mix(gradient,cloud+vec3(.13,.145,.16)*(g-.55),shape*.93);
   }
   float disc=smoothstep(.99969,.99977,toward);
   float luna=smoothstep(.99959,.99969,moon);
   gradient+=day*vec3(.7,.55,.34)*pow(toward,400.)+vec3(.13,.15,.21)*pow(moon,500.)*night;
   gradient=mix(gradient,vec3(1.,.988,.84),disc);
   gradient=mix(gradient,vec3(.9,.976,1.),luna);
   gl_FragColor=vec4(gradient,1.);
 }
`
// 动态日照采用正交光源深度图。地形和建筑共用一套光照、雾与阴影。
export function lighting(renderer,scene,world,small){
 const res=small?1536:3072
 const target=new T.WebGLRenderTarget(res,res,{depthTexture:new T.DepthTexture(res,res,T.UnsignedIntType),minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 // 将沿街光源投到水平光照图，存入各盏灯的照度和标高，片元按高度衰减。
 const side=1536,texels=new Uint8Array(side*side*4)
 for(let i=0;i<world.lights.length;i+=4){
   let [x,y,z,gain]=world.lights.slice(i,i+4)
   for(let a=-14;a<=14;a++)for(let b=-14;b<=14;b++){
     let id=4*(Math.floor(x*2)+768+a+side*(Math.floor(z*2)+768+b))
     let light=Math.min(255,Math.round(246*gain*Math.exp(-(a*a+b*b)*.022)))
     if(light>texels[id]){texels[id]=light;texels[id+1]=Math.round(y/192*255);texels[id+3]=255}
   }
 }
 const lampTex=new T.DataTexture(texels,side,side)
 lampTex.magFilter=lampTex.minFilter=T.LinearFilter;lampTex.needsUpdate=true
 const U={lanternMap:uniform(lampTex),time:uniform(0),sun:uniform(V()),key:uniform(V()),light:uniform(V()),day:uniform(0),night:uniform(0),dusk:uniform(0),horizon:uniform(V()),fog:uniform(V()),zenith:uniform(V()),shadowVP:uniform(new T.Matrix4()),shadowTex:uniform(target.depthTexture),invRes:uniform(1/res)}
 const shadow=new T.OrthographicCamera(-394,394,394,-394,5,1580)
 const sky=new T.Mesh(new T.SphereGeometry(2250,32,18),new T.ShaderMaterial({
    uniforms:U,vertexShader:`varying vec3 vdir;void main(){vdir=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.0);}`,
    fragmentShader:skyFragment,side:T.BackSide,depthWrite:false
 }))
 sky.frustumCulled=false;sky.renderOrder=20;scene.add(sky)
 const meshes=[],base=[new T.BoxGeometry(),new T.PlaneGeometry()]
 const mat=base.map((b,i)=>new T.ShaderMaterial({uniforms:U,defines:i?{LAND:1}:{},vertexShader:instanced,fragmentShader:surface}))
 const depth=mat.map(k=>new T.ShaderMaterial({defines:k.defines,vertexShader:instanced,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',colorWrite:false}))
 for(let group of world.cells.values()){
   let {x,z,lo,hi,size,l,q,data}=group,shape=q?1:0
   const geo=new T.InstancedBufferGeometry(),source=base[shape]
   geo.index=source.index;geo.attributes={...source.attributes}
   const buf=new T.InstancedInterleavedBuffer(new Float32Array(data),11)
   ;[['center',3,0],['extent',3,3],['angle',1,6],['pigment',4,7]].forEach(([key,n,start])=>geo.setAttribute(key,new T.InterleavedBufferAttribute(buf,n,start)))
   geo.instanceCount=data.length/11
   let pos=V(x,(lo+hi)*.5,z)
   geo.boundingSphere=new T.Sphere(pos,Math.hypot(size*.71+(q?20:31),(hi-lo)*.5))
   const mesh=new T.Mesh(geo,mat[shape])
   group.data=null
   meshes.push({mesh,pos,l,shape})
   scene.add(mesh)
 }
 world.cells.clear()
 let last=-10
 function update(time,hour,cam){
   const phase=PI*(hour-6)/12
   let sun=U.sun.value.set(-cos(phase)*.89,sin(phase)*.88,.46*cos(phase)+sin(phase)*.47).normalize()
   let h=sun.y,day=smooth(-.17,.23,h),dusk=Math.exp(-h*h*21),night=1-smooth(-.15,.115,h)
   U.time.value=time;U.day.value=day;U.dusk.value=dusk;U.night.value=night
   U.fog.value.set(.145,.24,.386).lerp(V(.566,.761,.838),day).lerp(V(.78,.52,.44),dusk*.44)
   U.horizon.value.set(.155,.27,.434).lerp(V(.908,.945,.914),day).lerp(V(1.,.597,.348),dusk*.86)
   U.zenith.value.set(.011,.032,.105).lerp(V(.145,.474,.766),day).lerp(V(.203,.246,.49),dusk*.65)
   U.light.value.set(.27,.348,.49).lerp(V(1.06,.886,.615),day).lerp(V(1.21,.49,.185),dusk*.82).multiplyScalar(smooth(0,.22,Math.abs(h)))
   U.key.value.copy(sun).multiplyScalar(h>=0?1:-1)
   if(Math.abs(hour-last)>.044){
     last=hour
     shadow.position.copy(U.key.value).multiplyScalar(787).add(V(0,50,-35))
     shadow.lookAt(0,50,-35);shadow.updateMatrixWorld()
     U.shadowVP.value.multiplyMatrices(shadow.projectionMatrix,shadow.matrixWorldInverse)
     scene.children.forEach(m=>m.visible=false)
     for(let {mesh,pos,l,shape} of meshes){
       mesh.visible=(l===0||l===-1)&&Math.abs(pos.x)<550&&Math.abs(pos.z)<550
       mesh.material=depth[shape]
     }
     renderer.setRenderTarget(target);renderer.render(scene,shadow);renderer.setRenderTarget(null)
     scene.children.forEach(m=>m.visible=true)
   }
   for(let {mesh,pos,l,shape} of meshes){
     const dist=pos.distanceTo(cam.position)
     mesh.visible=l===0||l===-1&&dist>=186||l===1&&dist<186||l===2&&dist<78
     mesh.material=mat[shape]
   }
 }
 return {U,update}
}
export {common}

