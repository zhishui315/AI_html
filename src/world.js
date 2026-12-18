import {shore,terrain,roads,walk,stops,noise,hash,lerp,smooth,clamp,rng} from './map.js'
import {palace,pavilion,gate,house} from './architecture.js'
import {tree} from './trees.js'
const {sin,cos,atan2,hypot,abs,floor,ceil,min,max,round}=Math
const pi=Math.PI
const both=[-1,1]
function tint(c,t){return (min(255,(c>>16)*t)<<16)+(min(255,(c>>8&255)*t)<<8)+floor(min(255,(c&255)*t))}
export function createWorld(){
 const r=rng(694),pick=a=>a[floor(r()*a.length)]
 const cells=new Map(),lamps=[],lights=[],paths=[],plots=[],stats={houses:0,trees:0,boxes:0,terrain:0}
 // 批次的实例属性依次是中心点、长宽高、转角、sRGB 颜色、发光系数
 function add(x,y,z,w,h,d,c,g=0,l=0,a=0,q=false){
   let size=q?160:68, i=floor(x/size),j=floor(z/size),id=i*1e5+j*10+l+(q?5:0)
   let group=cells.get(id)
   if(!group){group={x:(i+.5)*size,z:(j+.5)*size,l,q,size,data:[],lo:1e4,hi:-1e4};cells.set(id,group)}
   group.lo=min(group.lo,y-h*.5);group.hi=max(group.hi,y+h*.5)
   group.data.push(x,y,z,w,h,d,a,(c>>16)/255,(c>>8&255)/255,(c&255)/255,g)
   if(!q && g>.71 && l>=0 && w>=.19 && h>=.25 && (l===0||r()<.35))lamps.push(x,y,z,min(4,max(.6,w*.62,h*.74)),g)
   if(q)stats.terrain++;else stats.boxes++
 }
 function local(x,y,z,a=0){
   const u=cos(a),v=sin(a)
   return (dx,dy,dz,w,h,d,c,g=0,l=0,t=0)=>add(x+dx*u+dz*v,y+dy,z+dz*u-dx*v,w,h,d,c,g,l,a+t)
 }
 const axis=[0]
 for(let i=0;i<1820;){i+=i<314?2:i<440?4:i<810?10:i<1250?18:28;axis.push(i)}
 axis.unshift(...axis.slice(1).reverse().map(n=>-n))
 const n=axis.length-1,mid=axis.indexOf(0),elevation=new Float32Array(n*n),avoid=new Uint8Array(n*n)
 let at=(i,j)=>i+j*n, ix=x=>floor(x/2)+mid
 function visit(x,z,radius,func){
   for(let j=ix(z-radius);j<=ix(z+radius);j++)for(let i=ix(x-radius);i<=ix(x+radius);i++){
      func(i*2+1-mid*2,j*2+1-mid*2,at(i,j))
   }
 }
 // 细网格在核心区使用两米格，外围沿真实坐标查找非等距网格。
 function index(x){
   if(abs(x)<314)return ix(x)
   let i=0,j=n
   while(i+1<j){let k=(i+j)>>1;if(axis[k]<=x)i=k;else j=k}return i
 }
 const ground=(x,z)=>elevation[at(index(x),index(z))]
 function region(x,z,radius,fn){
   for(let j=index(z-radius);j<=index(z+radius);j++)for(let i=index(x-radius);i<=index(x+radius);i++){
      fn((axis[i]+axis[i+1])*.5,(axis[j]+axis[j+1])*.5,at(i,j))
   }
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   let x=(axis[i]+axis[i+1])*.5,z=(axis[j]+axis[j+1])*.5
   elevation[at(i,j)]=terrain(x,z)
 }
 let routeLength=0
 for(const road of roads){
   road.segs=[]
   for(let i=1;i<road.points.length;i++){
     let [x,z,y]=road.points[i-1],[X,Z,Y]=road.points[i]
     let L=hypot(X-x,Z-z),u=(X-x)/L,v=(Z-z)/L,a=atan2(u,v)
     let seg={x,z,y,X,Z,Y,L,u,v,a,road,i,bridge:road.kind==='main'&&i>=4&&i<=6||road.points[0][1]===212&&road.points[1][1]===215||road.kind==='ridge'&&i>=3&&i<=4}
     if(road.kind==='main'){seg.dist=routeLength;routeLength+=hypot(L,Y-y);seg.end=routeLength}
     paths.push(seg);road.segs.push(seg)
   }
 }
 const trail=roads[0].segs
 const level=(s,t)=>{
   const head=s.road.width*.52/s.L,tail=(s.road===roads[0]&&s.i===23?9.46:s.road.width*.52)/s.L
   return lerp(s.y,s.Y,clamp((t-head)/max(.08,1-head-tail)))
 }
 function route(dist){
   let s=trail.find(t=>t.end>=dist)||trail[trail.length-1],t=clamp((dist-s.dist)/(s.end-s.dist))
   return [lerp(s.x,s.X,t),level(s,t),lerp(s.z,s.Z,t)]
 }
 const nodes=stops.map(([name,i])=>({name,d:i?trail[i-1].end:0}))
 const stone=0x878178,cap=0xc5b9a4, red=0x943528,tile=0x37484a
 // 由等高线街道切坡，尽量保留街道之间的原生山体。
 for(const s of paths){
   const {x,z,y,X,Z,Y,L,u,v,road}=s
   region((x+X)/2,(z+Z)/2,L/2+24,(px,pz,k)=>{
     let t=clamp(((px-x)*u+(pz-z)*v)/L),d=hypot(px-lerp(x,X,t),pz-lerp(z,Z,t)),h=level(s,t)
     if(d<road.width*.5+3)avoid[k]=1
     if(s.bridge)return
     if(d<22&&shore(px,pz)>-1){
       let H=elevation[k],limit=(max(0,d-3)*.65+2),q=h-.7
       elevation[k]=lerp(H,clamp(H,q-limit,q+limit),smooth(22,8,d))
     }
   })
 }
 function blocked(x,z,radius){
   for(let s of paths){
     let d=clamp((x-s.x)*s.u+(z-s.z)*s.v,0,s.L)
     if((s.x+s.u*d-x)**2+(s.z+s.v*d-z)**2<(radius+s.road.width*.5)**2)return true
   }return false
 }
 function plot(x,y,z,w,d,a,pad=true){
   let u=cos(a),v=sin(a)
   region(x,z,hypot(w,d)*.5+5,(px,pz,k)=>{
     let X=(px-x)*u-(pz-z)*v,Z=(px-x)*v+(pz-z)*u
     let dist=max(abs(X)-w/2,abs(Z)-d/2)
     if(dist<3.2)avoid[k]=1
     if(dist<1.3)elevation[k]=min(y-.53,max(elevation[k],y-(pad?2.7:9)))
     else if(dist<5&&shore(px,pz)>2)elevation[k]=lerp(elevation[k],y-1,smooth(5,1.3,dist)*.65)
   })
   let b=local(x,y,z,a)
   b(0,-(y+4)/2,0,w,y+3.6,d,pad?stone:0x706e62)
   b(0,-.25,0,w+.22,.45,d+.22,cap)
   b(0,-.65,0,w+.12,.2,d+.12,0x756f63,0,1)
   return b
 }
 let palaceBox=plot(28,33,-68,52,49,0,false)
 palace(palaceBox)
 let summit=plot(110,155,-229,18,18,0,false)
 pavilion(summit)
 // 逐块砌起临水的城台、垛口和望柱
 function balustrade(b,x,z,len,a,rich=false){
   const ex=cos(a),ez=-sin(a),n=ceil(len/2.6)
   for(let i=0;i<=n;i++){
     let t=i*len/n-len/2
     b(x+t*ex,.62,z+t*ez,.38,1.24,.38,cap,0,0,a)
     b(x+t*ex,1.28,z+t*ez,.5,.12,.5,0xe4d5b8,0,1,a)
     if(rich)b(x+t*ex,1.4,z+t*ez,.25,.16,.25,0xbfa46f,.37,1,a)
   }
   for(let y of [.31,.93])b(x,y,z,len,.18,.21,cap,0,0,a)
 }
 for(let side of both){
   balustrade(palaceBox,side*25.4,0,48,pi/2,true)
   balustrade(palaceBox,side*15,24,20,0,true)
   balustrade(palaceBox,side*15,-24,20,0,true)
   balustrade(summit,side*8.4,0,16,pi/2)
   balustrade(summit,side*6,8,4,0)
   for(let j=0;j<9;j++){
     palaceBox(side*26,-17,(j-4)*5.6,1,33,1.5,0x85806e)
     palaceBox(side*(4.5+j*2.5),-17,24.5,1,33,1,stone)
   }
 }
 balustrade(summit,0,-8,16,0)
 for(let i=0;i<5;i++){
   palaceBox(0,-3-i*6,0,52.7,.57,49.6,0x938975)
 }
 // 沿街地块为有向矩形，用分离轴测试防止转角处楼房穿插。
 function overlap(P,Q){
   let x=Q.x-P.x,z=Q.z-P.z
   if(abs(x)>35||abs(z)>35)return false
   for(let axis of [P.U,P.V,Q.U,Q.V]){
     let radius=M=>abs(M.U[0]*axis[0]+M.U[1]*axis[1])*M.w/2+abs(M.V[0]*axis[0]+M.V[1]*axis[1])*M.d/2
     if(abs(x*axis[0]+z*axis[1])>radius(P)+radius(Q)+.6)return false
   }
   return true
 }
 for(const s of paths){
   const {road,L,u,v}=s
   if(s.bridge||road.kind==='ridge'||(road.kind==='main'&&(s.i>=11&&s.i<15||s.i>17)))continue
   let sacred=road.kind==='temple',shop=road.kind==='market'||road.kind==='main',elite=road.kind==='noble'
   for(let side of both){
     for(let t=1.4+r()*4;t<L-4;){
       let w=shop?7+r()*4:8+r()*5+(sacred||elite?3:0),d=min(w+1,7+r()*4+(sacred||elite?2:0))
       let along=t+w*.5;t+=w+1+r()*(sacred?6:2.5)
       if(along>L-1 || r()<(shop?.06:sacred?.2:.13))continue
       let sep=road.width*.5+1.3+r()*1.7+d/2
       let x=s.x+u*along+side*v*sep,z=s.z+v*along-side*u*sep
       let a=atan2(-side*v,side*u), y=level(s,along/L)
       if(shore(x,z)<(shop?-1:3)||blocked(x,z,min(d*.5,w*.53)+.3)||abs(x-28)<34&&abs(z+68)<33||hypot(x-110,z+229)<23||z< -72&&z> -139&&x>-53&&x<40)continue
       const P={x,z,w:w+.7,d:d+.7,U:[cos(a),-sin(a)],V:[sin(a),cos(a)]}
       if(plots.some(Q=>overlap(P,Q)))continue
       plots.push(P)
       let k=r(), kind=sacred?(k<.23?'tower':'hall'):shop?(k<.77?'shop':'home'):elite?(k<.42?'yard':k<.8?'hall':'home'):(k<.12?'yard':'home')
       let floors=kind==='tower'?(r()<.45?4:3):kind==='hall'?(r()<.42?2:1):shop?(r()<.62?2:1):r()<.25?2:1
       let b=plot(x,y+.12,z,w+.45,d+.55,a)
       // 西市多粉墙马头墙，沿溪是挑廊客栈，东岭寺院沿坡设藏经塔。
       const seed=floor(r()*65535)
       let district=z<-175?'upland':x<-86?'west':x>92?'east':'waterfront'
       if(kind==='tower'&&d>9.3&&w>12)floors=5
       if(kind==='hall'&&district==='east'&&seed%3===0)floors=2
       house(b,{w,d,kind,floors,seed,district})
       if(kind==='shop' || kind==='hall'||kind==='tower')lights.push(x+sin(a)*d*.45,y+1,z+cos(a)*d*.45,kind==='shop'?.39:.67)
       stats.houses++
       let span=sep-d*.5-road.width/2+.65
       b(0,-.31,d*.5+span*.5,2.3,.52,span+.25,0xaaa18e)
       for(let k of both)b(k*.86,-(y+2)/2-.3,d*.5+span*.46,.24,y+2,.3,0x786957,0,1)
       for(let j of both)b(j*1.15,-.19,d*.5+span*.5,.17,.37,span,0x928878,0,1)
     }
   }
 }
 function lantern(b,x,z,lit=true){
   b(x,1.48,z,.17,3,.17,0x543327)
   b(x,.37,z,.4,.74,.4,stone,0,1)
   b(x,2.89,z,.68,.2,.68,0x463b33)
   b(x,3.05,z,.38,.17,.38,tile,0,1)
   b(x,2.39,z,.48,.78,.48,lit?0xff933a:0xffc973,.99)
   b(x,1.95,z,.56,.15,.56,0x582924)
   for(let i of both)b(x+.23*i,2.39,z,.035,.8,.5,red,0,2)
 }
 // 街面、阶石、拱桥和山道直接使用相同行进参数。
 for(let s of [...paths].reverse()){
   let {x,y,z,X,Y,Z,a,u,v,L,road,bridge}=s,width=road.width,isMain=road.kind==='main',rise=Y-y
   let stairs=abs(rise)>.42,steps=ceil(max(abs(rise)/(s.i===23?.045:.17),L/(stairs?1.55:4.6))),ds=L/steps
   for(let j=0;j<steps;j++){
     let t=(j+.5)/steps,h=level(s,t),xx=lerp(x,X,t),zz=lerp(z,Z,t),b=local(xx,h,zz,a)
     let surface=pick([0xada495,0xb3a997,0xaea394,0xa69f94])
     let thick=bridge?1.03:h+3
     b(0,-thick/2-.07,0,width,thick-.14,ds+.01,bridge?red:stone)
     b(0,-.132,0,width+.14,.262,ds+.022,surface)
     if(isMain||bridge){
       for(let side of both)b(side*(width/2-.19),-.078,0,.39,.18,ds+.01,0x978e7d,0,1)
       if(stairs)b(0,-.04,-ds*.5,width-.43,.09,.052,cap,0,1)
       for(let k=-1;k<=1;k++)b(k*1.32+(j%2?.38:-.38),-.01,0,.023,.026,ds,0x8f897f,0,2)
       if(!stairs)for(let k=1;k<=3;k++)b(0,-.01,ds*(k*.25-.5),width-.55,.026,.024,stone,0,2)
     }
     region(xx,zz,ds/2+width/2+1,(px,pz,k)=>{
       let dx=px-xx,dz=pz-zz
       if(abs(dx*v-dz*u)<width*.5+1.34&&abs(dx*u+dz*v)<ds*.5+1.43)elevation[k]=min(elevation[k],h-.35)
     })
   }
   let b0=local(x,y,z,a)
   if(!bridge)b0(0,-(y+3)/2,0,width+.05,y+2.96,width+.05,0xb0a794)
   if(bridge||isMain&&s.i>=17&&s.i<23){
     let count=ceil(L/2.6)
     for(let j=0;j<count;j++){
       let t=j/count,b=local(lerp(x,X,t),level(s,t),lerp(z,Z,t),a)
       if(bridge){
         let base=z< -100?97:-2
         let arch=1-Math.sin(pi*((j%count)/count))
         let depth=1.1+arch**2*max(0,level(s,t)-base-1)
         b(0,-depth/2-.6,L/count*.5,width-.4,depth,L/count+.04,0x908570)
         for(let k of both)b(k*(width/2-.2),-depth-.49,L/count*.5,.32,.52,L/count,cap)
       }
       for(let side of both){
         if(!bridge&&(j<2||j>=count-2))continue
         let off=side*(width/2-.2)
         b(off,.6,0,.26,1.4,.26,bridge?red:cap)
         b(off,1.33,0,.34,.18,.34,bridge?0xd1a352:stone,.18)
         let n=ceil(abs(rise)/count/.21)+1
         for(let l=0;l<n;l++)for(let h of [.37,1.02])b(off,h+rise/count*(l+.5)/n,L/count*(l+.5)/n,.17,.16,L/count/n+.02,bridge?0x9b3c29:cap)
       }
     }
   }
   if((isMain||bridge||road.kind==='market'||road.kind==='temple')&&!(isMain&&(s.i>=12&&s.i<=13||s.i===23))){
     let m=ceil(L/(isMain?12:21))
     for(let k=0;k<m;k++){
       let t=(k+.5)/m,b=local(lerp(x,X,t),level(s,t),lerp(z,Z,t),a)
       for(let side of both)if(isMain||bridge||r()<.5){
         let off=side*(width/2-.27)
         lantern(b,off,0,k%2===0)
         lights.push(lerp(x,X,t)+off*v,level(s,t)+1,lerp(z,Z,t)-off*u,bridge?1.4:1.)
       }
     }
   }
 }
 for(const i of [0,9,16]){
   let s=trail[i],t=i===0?.48:.78,b=local(lerp(s.x,s.X,t),level(s,t),lerp(s.z,s.Z,t),s.a+pi)
   gate(b)
 }

 // 岸边小舟、木埠和帆。与锦溪市相接。
 function boat(x,z,a,scale,sail){
   const put=local(x,.12,z,a)
   const b=(x,y,z,w,h,d,c,g=0)=>put(x*scale,y*scale,z*scale,w*scale,h*scale,d*scale,c,g)
   b(0,.04,0,2,.45,8,0x54382a)
   b(0,.27,0,1.76,.15,7.4,0xc29055)
   for(let i of both){
     b(i,.4,0,.17,.47,8,0x703722)
     for(let j=0;j<3;j++)b(0,.21+.14*j,(4+j*.56)*i,2-.45*j,.51,.64,0x603020)
   }
   b(0,.84,-1.7,2,1.15,3.1,0x784321)
   b(0,1,-1.7,2.02,.59,2.7,0xffab56,.83)
   for(let j=0;j<3;j++)b(0,1.5+.19*j,-1.7,2.6-.59*j,.24,3.45,0x394549)
   if(sail){
     b(0,4.5,1,.14,9,.15,0x5a3824)
     for(let j=0;j<8;j++){
       let w=3.85-max(j-4,0)*.52
       b(.4,j*.83+2.38,1+.26*sin(j*.42),w,.83,.1,0xf5d69b)
       b(.4,j*.83+2,1+.26*sin(j*.42),w+.2,.066,.14,0x884e2a)
     }
   }
 }
 boat(-12,12,.44,1.02,true);boat(-26,40,.75,.75,false);boat(-33,93,-.5,.88,false)
 boat(4,121,-.85,1.14,true);boat(8,187,.4,.89,false);boat(-33,-38,-1,.8,false)
 for(let [x,z,y,side,span] of [[-73,45,7,1,32],[-51,-19,6,1,33],[21,55,7,-1,32],[48,149,6,-1,24]]){
   for(let j=0;j<span;j++){
     let Y=max(1.6,y-j*.3)
     add(x+side*j,Y-.23,z,1,.44,3.8,0x895535)
     if(j%4===0)for(let k of both)add(x+side*j,(Y-.8)*.5,z+1.8*k,.28,Y+2,.28,0x573726)
     region(x+side*j,z,3,(xx,zz,k)=>{if(abs(xx-x)>3)elevation[k]=min(Y-.65,elevation[k]);avoid[k]=1})
   }
 }
 // 在亭前留出扇形观景面，逐级退坡。
 region(110,-229,50,(x,z,k)=>{
   let R=hypot(x-110,z+229)
   if(R<30)avoid[k]=1
   if(R>9&&z>-222)elevation[k]=min(elevation[k],153-(R-9)*.95)
 })
 // 近水一侧的堆叠岩石、苔色与树丛，瀑布在石缝间分流。
 const ripples=rng(456)
 for(let side of both)for(let i=0;i<42;i++){
   let H=3+ripples()*22, y=ripples()**1.3*(98-H)
   let dz=ripples()*5+1.3, width=1.5+ripples()*3.8
   let x=-22+side*(14+ripples()*8+sin(y*.125)*1.8),z=-98+dz*.5
   add(x,y+H*.5,z,width,H,dz+.6,tint(0x5b655d,.87+ripples()*.38))
   if(i%3!==1)add(x,y+H,z,width*1.03,.69,dz+.6,tint(0x647e4b,.85+ripples()*.43))
   if(i%7===3)tree(add,x,y+H,z,min(7,width*1.8),'pine',ripples)
 }
 // 水坝上缘与峡口的断面
 region(-22,-98,32,(x,z,k)=>{
   if(z< -98&&z> -106&&abs(x+22)<16)elevation[k]=96.5
   if(z>=-98&&z< -80&&abs(x+22)<17)elevation[k]=-2
   if(z>=-98&&z< -76&&abs(x+22)<19)avoid[k]=1
 })
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let k=at(i,j),H=elevation[k]
    let unit=max(1,(axis[i+1]-axis[i]+axis[j+1]-axis[j])*.21)
    elevation[k]=floor(H/unit)*unit
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=at(i,j),x=(axis[i]+axis[i+1])*.5,z=(axis[j]+axis[j+1])*.5,w=axis[i+1]-axis[i],d=axis[j+1]-axis[j]
   let y=elevation[k],m=hash(i,j),far=max(abs(x),abs(z)), high=z< -98&&abs(x+22)<44&&z> -410
   let face=0,ao=0
   const emit=(x,y,z,w,h,d,a,c)=>add(x,y,z,w,h,d,c,0,0,a,true)
   for(let dir of both){
     for(let dim=0;dim<2;dim++){
       let lower=elevation[k+dir*(dim?1:n)]??y
       if(lower>y){ao+=min(1,(lower-y)/3);continue}
       let height=y-lower
       if(height<.03)continue
       face=max(face,height)
       let col=tint(height>3?(m>.5?0x747773:0x686e69):0x656846,.86+.2*m)
       // 侧壁使用单位面片。第三维为零，转角给出外法线。
       emit(x+(dim?dir*w*.5:0),(y+lower)/2,z+(!dim?dir*d*.5:0),dim?d:w,height,0,dim?dir*pi/2:dir<0?pi:0,col)
     }
   }
   let f=noise(x,z,28),g=noise(x,z,9)
   let color=face>=6?0x828169:face>2.8?0x63764b:f>.58?0x698646:0x567642
   if(far>380)color=face>8?0x697873:0x3f5948
   if(y<2||high&&y<100)color=0x9a8e6c
   if(y>=0)emit(x,y,z,w,0,d,0,tint(color,(.8+.18*m+g*.25)*(1-ao*.097)))
   if(avoid[k]||y<1.2||far>680||high&&y<101)continue
   let near=far<325
   if(m<(near?.011+.122*smooth(.32,.82,g):.037)*smooth(.06,.54,f)){
     let H=(near?4.5:8)+r()*(near?8:11)
     if(near&&blocked(x,z,H*.35+1))continue
     let t=noise(x+877,z-33,19)+r()*.23
     tree(add,x,y,z,H,near?(t>.92?(r()>.23?'maple':'gold'):t<.55?'pine':r()<.55?'broad':'pine'):'pine',r)
     stats.trees++
   }else if(near&&m>.866){
     let size=.4+r()*1.7
     add(x,y+size*.24,z,size,size*.67,size*.92,pick([0x587335,0x849041,0x335a39,0x6d7442,0x827c65]),0,1)
     if(m>.976)add(x+.34,y+size*.52,z+.29,size*.67,size*.46,size*.65,0x8f9e52,0,1)
   }
 }
 for(let j of both)for(let i of both)lights.push(28+j*19,35,-68+i*15,1.5)
 return {cells,lamps,lights,ground,stats,route,routeLength,nodes}
}

