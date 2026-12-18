import * as T from 'three'
import {rng} from './map.js'
import {common} from './light.js'
const vert=`
 varying vec3 wp;
 void main(){
   wp=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }
`
const water=common+`
 varying vec3 wp;
 uniform sampler2D reflection;
 uniform mat4 mirror;
 void main(){
   vec3 v=normalize(cameraPosition-wp);
   vec2 coords=floor(wp.xz*vec2(1.9,3.5));
   float wave=noise(coords*vec2(.121,.38)-vec2(.076,.79)*time)+.45*noise(coords*vec2(.18,.37)+vec2(.19,1.1)*time);
   float rip=wave-.735;
   vec4 proj=mirror*vec4(wp,1.);
   vec2 uv=.5+.5*proj.xy/proj.w;
   vec3 refl=texture2D(reflection,clamp(uv+vec2(rip*.012,rip*.042),.004,.996)).rgb;
   float bank=clamp(.53+.45*noise(wp.xz*.07)+.27*rip,.0,1.);
   float sunlit=shade(wp,vec3(0,1,0));
   vec3 col=mix(vec3(.035,.22,.23),vec3(.18,.635,.568),bank);
   col*=mix(vec3(.235,.37,.56),vec3(.68,.78,.85),day)+light*.49*sunlit;
   float fresnel=.235+.21*night+.55*pow(1.-abs(v.y),2.5);
   if(wp.y>2.)refl=col*1.4;
   col=mix(col,refl,min(.95,fresnel))+rip*.067;
   vec3 N=normalize(vec3(.056*(noise(coords*.42+time)-.5),1.,rip*.29));
   float sparkle=pow(max(0.,dot(reflect(-key,N),v)),142.);
   col+=light*sunlit*(sparkle+.31*smoothstep(1.06,1.25,wave));
   float dist=length(vec2((wp.x+22.)*.53,wp.z+86.));
   if(wp.y<1.){
     float foam=1.-smoothstep(2.,12.,dist+rip*5.);
     float ring=step(.835,fract(dist*.29-time*.56+rip*.51))*(1.-smoothstep(7.,24.,dist))*.49;
     col=mix(col,vec3(.85,1.,.994)*(.46+.48*day),max(foam,ring));
   }
   gl_FragColor=vec4(air(col,wp),1.);
 }
`
const fall=common+`
 varying vec3 wp;
 void main(){
   float layer=floor((wp.x+48.)*1.84);
   float speed=7.+4.*noise(vec2(layer*.193,5.));
   float row=floor(sqrt(max(0.,100.-wp.y))*6.5-time*speed);
   float wake=sin(wp.y*.22+time*3.)*.37+sin(wp.y*.53+time*6.)*.17;
   float flow=noise(vec2(layer*.48+wake,row*.13));
   float wide=noise(vec2(layer*.182,row*.037));
   float streak=hash(vec2(layer,1.1));
   float v=.18*streak+.54*flow+.38*wide+.14*smoothstep(72.,99.,wp.y);
   vec3 c=mix(vec3(.196,.53,.616),vec3(.905,.968,.973),smoothstep(.15,.92,v));
   c=mix(c,vec3(.83,.99,1.),1.-smoothstep(0.,18.,wp.y));
   c*=mix(vec3(.32,.46,.68),vec3(.99,1.,1.02),day);
   c+=vec3(.23,.095,.01)*dusk;
   gl_FragColor=vec4(air(c,wp),1.);
 }
`
// 远处云带、瀑下水汽、灯火柔光各用一批面向相机的平面。
const spriteV=`
 attribute vec4 pt;
 attribute vec2 extra;
 varying vec2 coord;
 varying float strength;
 varying float seed;
 uniform float time;
 void main(){
   vec3 p=pt.xyz;
   float scale=pt.w;
   seed=extra.x;
   strength=extra.y;
   vec2 dim=vec2(1.);
   #ifdef MIST
     dim=vec2(1.,.132);
     p.x+=sin(time*.019+seed*111.)*51.;
     p.y+=sin(time*.057+seed*200.)*3.8;
     strength*=smoothstep(48.,145.,distance(cameraPosition,p));
   #endif
   #ifdef SPRAY
     float f=fract(time*.33+seed);
     p.y+=f*13.;p.x+=sin(seed*100.)*f*8.;p.z+=f*10.;
     scale*=.64+f;
     strength*=sin(f*3.14159);
   #endif
   vec4 mv=viewMatrix*vec4(p,1.);
   #ifdef GLOW
     mv.xyz*=max(.88,1.-.76/max(.01,-mv.z));
     strength*=smoothstep(1.,7.,-mv.z);
     scale=max(scale*5.5,.01*abs(mv.z));
   #endif
   mv.xy+=position.xy*scale*dim;
   coord=position.xy*2.;
   gl_Position=projectionMatrix*mv;
 }
`
const spriteF=common+`
 varying vec2 coord;
 varying float strength;
 varying float seed;
 void main(){
   float d=dot(coord,coord);
   if(d>=1.) discard;
   #ifdef GLOW
     gl_FragColor=vec4(1.,.445,.087,night*strength*(exp(-d*6.)*.30+exp(-d*46.)*.46));
   #else
     float soft=pow(1.-d,2.);
     float density=noise(coord*vec2(6.,1.84)+vec2(seed*286.-time*.061,seed*63.));
     vec3 c=mix(fog,horizon,.78);
     #ifdef SPRAY
       c=mix(vec3(.33,.54,.72),vec3(.93,.998,1.),day);
     #endif
     gl_FragColor=vec4(c,soft*strength*(.4+density));
   #endif
 }
`
export function waters(renderer,scene,world,U,small){
 const rng1=rng(1230),r=rng1
 const target=new T.WebGLRenderTarget(small?384:640,small?224:360)
 const virtual=new T.PerspectiveCamera()
 const mirror=new T.Matrix4()
 const waterMat=new T.ShaderMaterial({uniforms:{...U,reflection:{value:target.texture},mirror:{value:mirror}},vertexShader:vert,fragmentShader:water})
 const pool=(x,y,z,w,d)=>{
   let mesh=new T.Mesh(new T.PlaneGeometry(w,d),waterMat)
   mesh.rotation.x=-Math.PI/2
   mesh.position.set(x,y,z)
   scene.add(mesh);return mesh
 }
 const river=pool(0,0,0,2900,2900)
 const high=pool(-22,99,-259,53,322)
 // 流线抛物面，主水帘与两侧离散水束
 const geo=new T.BufferGeometry(),xyz=[],idx=[]
 for(let j=0;j<98;j++){
   let x=-38+(j<58?j*.54:r()*32),width=j<58?.63+r()*.4:.24+r()*.82
   let speed=(j<58?7.1:9.3)+2.6*Math.sin(x*.65)+r()*2.3
   let crest=99+(r()-.5)*.18
   let start=xyz.length/3
   for(let k=0;k<=18;k++){
     let f=k/18,y=crest-100*f*f,z=-98.21+speed*f
     let spread=f*f*(x+22)*.16+Math.sin(x*.49)*f;xyz.push(x+spread,y,z,x+spread+width*(1+f*.16),y,z)
     if(k>0){let i=start+k*2;idx.push(i-2,i,i-1,i-1,i,i+1)}
   }
 }
 geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 const veil=new T.Mesh(geo,new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:fall,side:T.DoubleSide}))
 scene.add(veil)
 function sprites(kind,pts){
   const base=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry()
   g.index=base.index;g.attributes={...base.attributes}
   let b=new T.InstancedInterleavedBuffer(new Float32Array(pts),6)
   g.setAttribute('pt',new T.InterleavedBufferAttribute(b,4,0))
   g.setAttribute('extra',new T.InterleavedBufferAttribute(b,2,4))
   g.instanceCount=pts.length/6
   const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:U,vertexShader:spriteV,fragmentShader:spriteF,defines:{[kind]:1},transparent:true,depthWrite:false,blending:kind==='GLOW'?T.AdditiveBlending:T.NormalBlending}))
   mesh.frustumCulled=false;scene.add(mesh)
   return mesh
 }
 let lamps=[],mists=[],spray=[]
 for(let i=0;i<world.lamps.length;i+=5)lamps.push(...world.lamps.slice(i,i+4),r(),world.lamps[i+4])
 for(let i=0;i<65;i++)spray.push(-40+r()*36,r()*3,-92+r()*7,5+r()*13,r(),.51)
 for(let i=0;i<181;i++){
    const a=r()*6.283,len=i<38?130+170*r():285+r()*700
    let x=Math.cos(a)*len,z=Math.sin(a)*len
    if(i<38&&Math.abs(x)<105&&z> -165)continue
    mists.push(x,20+len*.145+r()*56,z,96+r()*(len*.52),r(),i<38?.305:.57)
 }
 let glow=sprites('GLOW',lamps),mist=sprites('MIST',mists),foam=sprites('SPRAY',spray)
 // 落水处的白浪小方块沿抛物线往复，喷溅强度随水帘宽度变化
 const bits=new T.InstancedBufferGeometry(),box=new T.BoxGeometry()
 bits.attributes={...box.attributes};bits.index=box.index
 const seeds=[]
 for(let j=0;j<550;j++)seeds.push(r(),r(),r(),r())
 bits.setAttribute('rand4',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
 bits.instanceCount=550
 const drops=new T.Mesh(bits,new T.ShaderMaterial({uniforms:U,vertexShader:`
   uniform float time;
   attribute vec4 rand4;
   varying vec3 wp;
   void main(){
    float t=fract(time*(.66+rand4.w)+rand4.x);
    vec3 p=vec3(-40.+rand4.y*36.+t*(rand4.w-.5)*5.,.33+(1.+rand4.z*8.)*4.*t*(1.-t),-91.+t*(3.+rand4.w*12.));
    wp=p+position*(.08+.37*rand4.y*rand4.z);
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,fragmentShader:common+`
   varying vec3 wp;
   void main(){gl_FragColor=vec4(air(mix(vec3(.58,.75,1.),vec3(.98,1.,1.),day),wp),1.);}`}))
 drops.frustumCulled=false;scene.add(drops)
 let tick=-100,lastHour=-5,lastPosition=new T.Vector3(),lastRot=new T.Quaternion()
 return function reflect(camera,time,hour){
    glow.visible=U.night.value>.005
    let moving=lastPosition.distanceTo(camera.position)>.05||lastRot.angleTo(camera.quaternion)>.001
    if(time-tick<(moving?.063:.42)&&Math.abs(lastHour-hour)<.12)return
    tick=time;lastHour=hour;lastPosition.copy(camera.position);lastRot.copy(camera.quaternion)
    virtual.copy(camera)
    virtual.position.y=-camera.position.y
    virtual.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ')
    virtual.updateMatrixWorld()
    mirror.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse)
    river.visible=high.visible=mist.visible=false
    renderer.setRenderTarget(target);renderer.render(scene,virtual);renderer.setRenderTarget(null)
    river.visible=high.visible=mist.visible=true
 }
}

