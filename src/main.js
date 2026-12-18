import * as T from 'three'
import {clamp,smooth,lerp} from './map.js'
import {createWorld} from './world.js'
import {lighting} from './light.js'
import {waters} from './water.js'
import {createSound} from './sound.js'
const $=id=>document.getElementById(id)
const icons={
 prev:'<path d="m15 4-8 8 8 8"/>',next:'<path d="m9 4 8 8-8 8"/>',
 pause:'<path stroke-width="4" d="M7 4v16M17 4v16"/>',
 play:'<path d="M5 3v18l15-9z" fill="currentColor"/>',
 day:'<circle cx="12" cy="12" r="4.6"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 moon:'<path d="M21 14A9.6 9.6 0 0 1 10 3a9.4 9.4 0 1 0 11 11Z"/>',
 help:'<circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 5 2.3c-1 .88-2 1.13-2 2.7m0 3h.01"/>',
 full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 small:'<path d="M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3"/>',
 sound:'<path d="M11 4 6 9H2v6h4l5 5zM15 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14"/>',
 mute:'<path d="M11 4 6 9H2v6h4l5 5zM16 9l6 6m0-6-6 6"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',leave:'<path d="M9 5 2 12l7 7M2 12h13M14 4h7v16h-7"/>',
 feet:'<path d="M5.8 2c-2 0-3.1 2.7-2.5 5L5 12l4.1-.7c.6-4.4.1-9.1-3.3-9.3Zm-.4 12c.4 3.7 4.6 3.2 4.1-.7zM18 7c2.5 0 3.7 2.6 3 5l-1.7 5-4.3-.6C14.5 12 15 7 18 7Zm.9 12c-.1 3.5-4.7 3.3-4.2-.5z"/>'
}
function icon(el,name,label){
 if(el.dataset.icon!==name){
   el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>'
   el.dataset.icon=name
 }
 if(label){el.setAttribute('aria-label',label);el.title=label}
}
document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i))
const canvas=$('landscape')
const sound=createSound()
const small=matchMedia('(max-width:720px)').matches
const vec=(...a)=>new T.Vector3(...a)
const {PI,atan2,sin,cos,min,max}=Math
const views=[
 ['山河全景',[59,134,231],[-8,73,-46],52],
 ['飞瀑凌空',[-41,43,29],[3,48,-81],58],
 ['长桥望阙',[-19,16,104],[-12,31,-48],61],
 ['西岭千檐',[-213,105,140],[-58,42,-38],58],
 ['东城烟树',[185,135,126],[23,50,-31],54],
 ['听瀑阁前',[12,37,-24],[25,52,-68],69],
 ['云顶回望',[101,163,-211],[12,56,5],64],
 ['九霄俯瞰',[-220,363,391],[7,22,-36],56]
]
const camera=new T.PerspectiveCamera(55,1,.13,3000)
camera.rotation.order='YXZ'
let world,renderer,light,reflect,scale=1,mode='orbit',view=0,time=0,hour=8+20/60,clockRuns=true
let axis=vec(),yaw=0,pitch=0,range=300,walkDist=0,speed=1,marching=false,pan=0,tilt=0
const keys=new Set(),pointers=new Map(),offset=vec()
function resize(){
 let w=innerWidth,h=innerHeight
 camera.aspect=w/h
 const fov=mode==='walk'?73:mode==='free'?64:views[view][3]
 camera.fov=fov+clamp(1.4-camera.aspect)*22
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(min(devicePixelRatio,1.55,Math.sqrt(2550000/(w*h)))*scale)
 renderer.setSize(w,h,false)
}
function hideMenu(){ $('menu').hidden=$('when').hidden=true }
function clockPlay(run){
 clockRuns=run
 icon($('toggle'),run?'pause':'play',run?'暂停时间':'时间流转')
}
function clockTick(){
 const val=Math.floor(hour*60)%1440
 const display=[Math.floor(val/60),val%60].map(x=>('0'+x).slice(-2)).join(':')
 if($('hour').textContent!==display)$('hour').textContent=display
 const el=$('cycle')
 el.value=val;el.style.setProperty('--p',val/1439*100+'%')
 el.setAttribute('aria-valuetext',display)
 icon($('dayIcon'),hour>5.97&&hour<18.13?'day':'moon')
}
function move(run){
 marching=run
 icon($('march'),run?'pause':'play',run?'暂停脚步':'继续前进')
}
function station(){
 return world.nodes.findLastIndex(node=>walkDist>=node.d-.1)
}
function aim(){
 camera.rotation.set(pitch,yaw,0,'YXZ')
}
function fly(i){
 hideMenu();keys.clear()
 mode='orbit';view=(i+views.length)%views.length;move(false)
 let [name,p,t]=views[view]
 $('point').textContent=name;$('sights').hidden=false;$('travel').hidden=true
 axis.set(...t);offset.set(...p).sub(axis)
 range=offset.length();yaw=atan2(offset.x,offset.z);pitch=-Math.asin(offset.y/range)
 resize()
}
function startWalk(i=0,play=true){
 hideMenu();keys.clear()
 mode='walk';pan=tilt=0;walkDist=world.nodes[i].d;move(play)
 $('sights').hidden=true;$('travel').hidden=false
 resize()
}
function goFree(){
 if(mode==='free')return
 mode='free';$('point').textContent='自由飞行';resize()
}
function enforce(){
 const p=camera.position
 p.x=clamp(p.x,-590,590);p.z=clamp(p.z,-585,590)
 p.y=clamp(p.y,max(1.85,world.ground(p.x,p.z)+1.85,p.z< -98&&p.z> -420&&Math.abs(p.x+22)<27?101:0),710)
}
function drive(dt){
 let f=Number(keys.has('w'))-Number(keys.has('s')),k=Number(keys.has('d'))-Number(keys.has('a'))
 let dy=Number(keys.has('e'))-Number(keys.has('q')),run=keys.has('shift')
 if(mode==='walk'){
   if(f)move(false)
   const len=world.routeLength
   walkDist=clamp(walkDist+dt*(f?(run?14:4.6)*f:marching?speed*4.6:0),0,len)
   if(walkDist>=len)move(false)
   const s=station(),idx=max(0,s)
   $('place').textContent=world.nodes[idx].name
   let el=$('road');el.value=1000*walkDist/len
   el.style.setProperty('--p',el.value/10+'%')
   el.setAttribute('aria-valuetext',Math.round(walkDist)+' 米')
   const at=t=>vec(...world.route(t)),P=at(walkDist)
   const dir=at(walkDist+8).sub(at(walkDist-3))
   let dx=atan2(-dir.x,-dir.z),dy=atan2(dir.y,Math.hypot(dir.x,dir.z))*.74
   const look=(from,to,a,b)=>{
     let f=smooth(from,to,walkDist)
     dx+=atan2(sin(a-dx),cos(a-dx))*f;dy=lerp(dy,b,f)
   }
   // 临桥向北看水帘，登楼时抬眼，抵亭后转身回望。
   let q=smooth(59,78,walkDist)*smooth(126,91,walkDist)
   dx+=atan2(sin(-dx),cos(-dx))*q*.83;dy+=q*.18
   dy+=smooth(181,228,walkDist)*smooth(264,238,walkDist)*.29
   look(len-9,len-1.5,PI-.38,-.225)
   let arrive=smooth(len-3.5,len,walkDist);P.z+=4.89*arrive;P.x-=.5*arrive;P.y+=.47*arrive
   if(marching&&!pointers.size){pan*=Math.exp(-dt*.8);tilt*=Math.exp(-dt*.8)}
   yaw=dx+pan;pitch=clamp(dy+tilt,-1.47,1.46);aim()
   camera.position.copy(P);camera.position.y+=1.84+.036*sin(walkDist*3.6)
   return
 }
 if(f||k||dy)goFree()
 if(mode==='orbit'){
   camera.position.set(range*cos(pitch)*sin(yaw),-range*sin(pitch),range*cos(pitch)*cos(yaw)).add(axis)
   enforce()
   let d=camera.position.clone().sub(axis)
   camera.rotation.set(-Math.asin(clamp(d.y/d.length(),-1,1)),yaw,0,'YXZ')
 }else{
   aim()
   let dist=dt*(run?69:19)
   camera.translateZ(-f*dist);camera.translateX(k*dist)
   camera.position.y+=dy*dist;enforce()
 }
}
function menu(){
 let el=$('menu'),walking=mode==='walk'
 const opts=walking?world.nodes.map(p=>p.name):views.map(q=>q[0])
 $('when').hidden=true
 el.hidden=!el.hidden;el.replaceChildren()
 opts.forEach((label,i)=>{
   const btn=document.createElement('button')
   btn.textContent=label
   if(i===(walking?station():view))btn.className='on'
   btn.onclick=()=>walking?startWalk(i,false):fly(i)
   el.appendChild(btn)
 })
}
function controls(){
 $('prev').onclick=()=>fly(view-1);$('next').onclick=()=>fly(view+1)
 $('point').onclick=$('place').onclick=menu
 $('enter').onclick=()=>startWalk()
 $('exit').onclick=()=>fly(view)
 $('march').onclick=()=>{if(walkDist>=world.routeLength)walkDist=0;move(!marching)}
 $('road').oninput=e=>{move(false);pan=tilt=0;walkDist=world.routeLength*e.target.value/1000}
 $('speed').onclick=()=>{speed=speed===4?.5:speed*2;$('speed').textContent=speed+'×'}
 $('help').onclick=()=>{keys.clear();hideMenu();$('guide').showModal()}
 $('close').onclick=()=>$('guide').close()
 $('guide').onclick=e=>{if(e.target===$('guide')&&(e.offsetX<0||e.offsetX>$('guide').clientWidth||e.offsetY<0||e.offsetY>$('guide').clientHeight))$('guide').close()}
 $('toggle').onclick=()=>clockPlay(!clockRuns)
 $('cycle').oninput=e=>{clockPlay(false);hour=Number(e.target.value)/60;clockTick()}
 $('sun').onclick=()=>{$('menu').hidden=true;$('when').hidden=!$('when').hidden}
 document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{clockPlay(false);hour=Number(b.dataset.t);clockTick();hideMenu()})
 $('sound').onclick=async()=>{
   let playing=await sound.toggle()
   icon($('sound'),playing?'sound':'mute',playing?'关闭环境音':'开启环境音')
 }
 if(!document.fullscreenEnabled)$('full').hidden=true
 $('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{$('full').hidden=true}}
 document.onfullscreenchange=()=>icon($('full'),document.fullscreenElement?'small':'full',document.fullscreenElement?'退出全屏':'全屏')
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('nav,#place,#point,#sun'))hideMenu()})
 window.addEventListener('resize',resize)
 window.addEventListener('blur',()=>{keys.clear();pointers.clear()})
 window.addEventListener('keydown',e=>{
   if($('guide').open||e.altKey||e.metaKey||e.ctrlKey)return
   const key=e.key.toLowerCase()
   if(key==='escape'){hideMenu();document.body.classList.remove('clean');if(mode==='walk')fly(view)}
   if(key==='h'&&!e.repeat)document.body.classList.toggle('clean')
   if(key==='r')fly(0)
   if(key===' '&&e.target===document.body){e.preventDefault();mode==='walk'?$('march').click():clockPlay(!clockRuns)}
   if(mode==='orbit'&&['w','a','s','d','e','q'].includes(key))goFree()
   keys.add(key)
 })
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
 canvas.oncontextmenu=e=>e.preventDefault()
 const pinch=()=>{let [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 function zoom(s){
   if(mode==='orbit')range=clamp(range*s,12,780)
   else if(mode==='free'){camera.translateZ((s-1)*55);enforce()}
   else{move(false);walkDist=clamp(walkDist+(1-s)*30,0,world.routeLength)}
 }
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0014,-.6,.6)))}
 canvas.ondblclick=()=>{if(document.body.classList.contains('clean'))document.body.classList.remove('clean')
   else if(mode==='walk')pan=tilt=0
   else if(mode==='free')fly(view)
   else goFree()
 }
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
 canvas.onpointermove=e=>{
   let p=pointers.get(e.pointerId);if(!p)return
   let dx=e.clientX-p.x,dy=e.clientY-p.y
   let two=pointers.size===2,old=two?pinch():0
   p.x=e.clientX;p.y=e.clientY
   if(two){zoom(clamp(old/max(2,pinch()),.6,1.6));return}
   let scale=max(innerHeight,490)
   if(mode==='walk'){pan-=dx*2/scale;tilt=clamp(tilt-dy*2/scale,-1.55,1.55);return}
   if((e.buttons&2)&&mode==='orbit'){
      const d=range/scale
      axis.x+=(-dx*cos(yaw)-dy*sin(yaw))*d
      axis.z+=(dx*sin(yaw)-dy*cos(yaw))*d
      axis.x=clamp(axis.x,-380,380);axis.z=clamp(axis.z,-380,380)
      axis.y=lerp(axis.y,max(7,world.ground(axis.x,axis.z)+10),.12)
   }else{
     yaw-=dx*(mode==='orbit'?2.7:2)/scale
     pitch=clamp(pitch-dy*2/scale,-1.48,mode==='orbit'?.08:1.49)
   }
 }
}
let prev=0,count=0,elapsed=0
function render(ms){
 const actual=(ms-prev)*.001
 const dt=prev&&!document.hidden?clamp(actual,0,.105):0
 prev=ms
 time+=dt
 if(clockRuns)hour=(hour+dt/24)%24
 drive(dt);clockTick();sound.update(dt,camera.position,hour)
 camera.updateMatrixWorld()
 light.update(time,hour,camera)
 reflect(camera,time,hour)
 renderer.render(scene,camera)
 if(actual>0&&actual<.45){elapsed+=actual;count++}
 if(elapsed>3.5){
   let fps=count/elapsed
   const next=fps<27?max(.67,scale-.13):fps>53?min(1,scale+.06):scale
   if(next!==scale){scale=next;resize()}count=elapsed=0
 }
 $('load').hidden=true
 requestAnimationFrame(render)
}
const scene=new T.Scene()
function init(){
 try{
   renderer=new T.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance',alpha:false})
   world=createWorld()
   light=lighting(renderer,scene,world,small)
   reflect=waters(renderer,scene,world,light.U,small)
   controls();fly(0);render(0)
 }catch(error){
   $('load').textContent=renderer?'场景未能载入，请刷新重试':'请使用支持 WebGL 2 的浏览器，并开启硬件加速。'
   console.error(error)
 }
}
requestAnimationFrame(init)
