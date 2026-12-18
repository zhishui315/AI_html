// 地方民居、坊市和礼制建筑共用同一套木作比例。局部 +Z 为正面。
const both = [-1, 1]
const ink = 0x332727, wood = 0x60362a, red = 0xa63722, lacquer = 0x792321
const brass = 0xcca153, gold = 0xffcc66, ivory = 0xe1d4b4, stone = 0xa89e88
const tile = 0x344a50, ridge = 0x4e6869, green = 0x28605c
const roofs = [0x34494e, 0x414c51, 0x3a5259, 0x42595a, 0x364346]
const walls = [0xe7d9b9, 0xd8c5a3, 0xeedfc1, 0xc1ac8f, 0xd4b697]
const silk = [0xb54827, 0x3f666c, 0xb48145, 0x873634, 0x757749]
const pick = (arr, n) => arr[n % arr.length]

function offset(b, x, z, side = 0) {
  return (u,y,v,w,h,d,c,g=0,l=0) => side
    ? b(x + side*v,y,z - side*u,d,h,w,c,g,l)
    : b(x + u,y,z + v,w,h,d,c,g,l)
}

// 挂灯顶点为 y，底部流苏长度计入总长。
function lantern(b, x, y, z, h, lod = 1) {
  b(x,y-.49*h,z,.50*h,.57*h,.50*h,0xf04e24,.91,lod)
  b(x,y-.105*h,z,.052*h,.21*h,.052*h,ink,0,lod)
  for (const dy of [.20,.78]) b(x,y-dy*h,z,.39*h,.09*h,.39*h,brass,.16,lod)
  b(x,y-.90*h,z,.075*h,.20*h,.075*h,red,.32,lod)
}

// 叠瓦。根部坡缓，上段陡收。四角的翼角另起小阶，斜脊随每层瓦坡向内退进。
function roof(b, y, w, d, h, span, c, {rich=false, skirt=false, goldEdge=false, small=false, baseLOD=0}={}) {
  const m = Math.min(w,d)
  const steps = rich ? (skirt ? 10 : 17) : (skirt || small ? 4 : 7)
  const edge = goldEdge ? brass : (rich ? ridge : c+0x121411)
  const cap = goldEdge ? gold : edge
  const width = w*.914, depth = d*.902
  const thick = Math.min(.34,m*.027)
  const relief = Math.min(m*.045, rich ? .49 : .28)
  const detail = Math.max(baseLOD, rich ? 0 : 1)
  const trim = Math.max(detail, rich ? 1 : 2)
  const level = t => h*(.33*t + .67*t*t)
  const dx = (width-span)/steps, dz = (depth-(skirt ? d*.53 : m*.04))/steps
  b(0,y-thick*.49,0,width*.946,thick*1.02,depth*.946,goldEdge ? lacquer : ink,0,baseLOD)
  b(0,y+.012,0,width+.04,thick*.42,depth+.04,edge,0,detail)
  for (let i=0; i<steps; ++i) {
    const lo = level(i/steps), hi = level((i+1)/steps)
    const sw = width - dx*i, sd = depth - dz*i
    b(0,y+(lo+hi)*.5,0,sw,hi-lo+.005,sd,i%3===1 ? c+0x030404 : c,0,baseLOD)
    if (!small) for (const a of both) for (const j of both) {
      b(a*(sw-dx)*.5,y+hi+relief*.12,j*(sd-dz)*.5,dx+relief,relief*.43+hi-lo,dz+relief,edge,0,detail)
    }
    // 细瓦垄仅在地标和亭子近处显示。
    if (rich && i%2===0) for (const j of both) {
      const n = Math.floor((sw-dx)*.48)
      for (let k=-n; k<=n; ++k)
        b(k,y+hi,j*(sd-dz)*.5,.083,.058,dz+.027,c+0x131818,0,2)
    }
  }
  if (!small) for (const a of both) for (const j of both) {
    const lift = rich ? Math.min(2.45,m*.122) : m*(skirt ? .074 : .098)
    const count = rich ? 5 : 2
    for (let i=0; i<count; ++i) {
      const t = (i+1)/count, v = i/count
      const f = .146-.121*t
      const low = lift*(v*v*.66-.1), high = lift*(t*t*.66+.27)
      const x = a*w*(.46+.04*t-f), z = j*d*(.46+.04*t-f)
      b(x,y+(low+high)/2,z,2*w*f,high-low,2*d*f,c,0,baseLOD)
      b(x,y+high,z,2*w*f-.005,relief*.39,2*d*f-.005,edge,0,detail)
    }
    b(a*.488*w,y+lift,j*.488*d,.023*w,lift*.34,.023*d,cap,goldEdge?.15:0,detail)
  }
  if (!skirt) {
    if (span >= m*.18) {
      const rw = Math.min(w*.88,span+dx+relief*2)
      b(0,y+h+relief*.34,0,rw,.85*relief,m*.041+dz,edge,0,baseLOD)
      for(const a of both) {
        b(a*(rw*.5-relief*.33),y+h+relief,0,relief*1.28,relief*1.55,relief*1.19,edge,0,baseLOD)
        b(a*(rw*.5-relief*.03),y+h+relief*1.78,0,relief*.74,relief,relief*.87,cap,.08,detail)
      }
      b(0,y+h+.889*relief,0,rw,.23*relief,relief,cap,0,trim)
    } else {
      const r = Math.min(m*.09,1.45)
      b(0,y+h+r*.17,0,r,r*.34,r,green,0,baseLOD)
      b(0,y+h+r*.93,0,.28*r,1.35*r,.28*r,brass,.1,baseLOD)
      b(0,y+h+r*.86,0,.62*r,.49*r,.62*r,gold,.22,baseLOD)
      b(0,y+h+1.7*r,0,.126*r,.53*r,.126*r,gold,.28,detail)
    }
  }
}

// 屋檐下的斗拱，横梁、华拱和挑枋交叉伸出柱头。
function bracket(b,x,y,z,r,lod) {
  b(x,y-r*.57,z,r*.65,r*.86,r*.65,lacquer,0,lod)
  b(x,y-r*.63,z,r*1.68,r*.30,r*.49,brass,.03,lod)
  b(x,y-r*.42,z,r*.56,r*.27,r*1.87,green,0,lod)
  b(x,y-r*.19,z,r*1.22,r*.31,r*1.22,red,0,lod)
}

// 整个窗带和立柱始终保留，近处再补棂、门环和窗楣。
function room(b,y,w,d,h,post,wall,light,door,rich=false) {
  const p = Math.min(.47,Math.max(.15,h*.066))
  const cx=w/2, cz=d/2
  const wy = y+h*.51, wh=h*.46
  b(0,y+h*.5,0,w,h,d,wall)
  b(0,y+h*.929,0,w+.28,h*.145,d+.28,post)
  b(0,y+h*.048,0,w+.18,h*.095,d+.18,rich ? lacquer : wood,0,rich?0:1)
  for(const a of both) for(const j of both)
    b(a*cx,y+h*.49,j*cz,p*1.34,h*.97,p*1.34,post)
  for (const side of [0,1]) {
    const face = side ? offset(b,0,0,1) : b
    const W=side?d:w, D=side?w:d
    const bays = Math.max(3,Math.floor(W/(rich?3.3:2.45)/2)*2+1)
    const bay=W/bays
    face(0,wy,0,W-p,wh+.21,D+.055,ink,0,rich?0:1)
    face(0,wy,0,W-p*1.6,wh,D+.083,rich ? 0xe6a95d : 0xc39259,light)
    face(0,wy+wh*.21,0,W,.069,D+.105,post,0,rich?0:1)
    for (let k=1; k<bays; k++) {
      const x = k*bay-W*.5
      const main = rich || (side===0 && Math.abs(x)<bay)
      face(x,y+h*.457,0,p,h*.903,D+p*.98,post,0,main?0:1)
    }
    for (let k=0; k<bays; k++) {
      const x = (k+.5)*bay-W*.5
      face(x,wy,0,p*.38,wh,D+.119,wood,0,rich?0:1)
      for (const a of both) face(x+a*bay*.24,wy,0,.052,wh,D+.112,wood,0,rich?1:2)
    }
    if (rich) {
      face(0,y+h*.81,0,W+.32,.18,D+.34,green)
      face(0,y+h*.86,0,W+.37,.085,D+.39,brass,.13)
    }
  }
  if (door) {
    const dw=Math.min(w*.31,2.32), dh=h*.74
    b(0,y+dh*.5,cz+.113,dw+.22,dh,.15,ink)
    for(const a of both) {
      b(a*dw*.266,y+dh*.49,cz+.219,dw*.485,dh*.96,.088,post,0,1)
      b(a*dw*.106,y+dh*.45,cz+.294,.108,.108,.093,brass,.1,2)
      for (const dy of [.22,.70]) b(a*dw*.266,y+dh*dy,cz+.272,dw*.484,.084,.06,wood,0,2)
    }
    b(0,y+dh+.06,cz+.176,dw+.62,.144,.26,post,0,1)
  }
}

function stall(b,y,w,d,h,seed) {
  const sail = pick(silk,seed)
  const z=d*.337
  b(0,y+h*.782,z,w*.83,.185,d*.287,sail)
  b(0,y+h*.724,d*.475,w*.835,.28,.097,sail,0,1)
  b(0,y+h*.673,d*.477,w*.837,.052,.116,ivory,0,1)
  for (const a of both) {
    b(a*w*.368,(y+h*.78)*.5,d*.451,.13,y+h*.78,.13,postColor(seed),0,1)
    lantern(b,a*w*.30,y+h*.78,d*.44,.84)
    const t=a*w*.223
    b(t,.53,d*.397,w*.18,1.06,.67,wood,0,1)
    b(t,1.08,d*.397,w*.204,.12,.772,stone,0,1)
    for (let i=-2;i<=2;i++) {
      const height=.155+.05*(i%2)
      b(t+i*w*.035,1.14+height*.5,d*.397,w*.031,height,.46,pick([0x924427,0xc98739,0xa7a450,0xd9bd7d],seed+i+2),0,2)
    }
  }
}

function postColor(seed) { return seed%3===0 ? lacquer : wood }

function yard(b,w,d,floors,seed) {
  const j = w>10 ? .295 : .247
  const z = -.251*d
  const main=offset(b,0,z)
  const rearH=2.79
  b(0,.085,0,w*.969,.17,d*.966,stone)
  for (let i=0;i<Math.min(2,floors);i++)
    room(main,.17+i*rearH,w*.798,d*.334,rearH,wood,ivory,.63,i===0)
  const y=.17+Math.min(2,floors)*rearH
  roof(main,y,w,d*.495,1.88,w*.59,tile)
  for (const a of both) {
    const wing=offset(b,a*(.5-j*.5)*w,d*.199,-a)
    const sideW=.402*d, sideD=j*w
    wing(0,1.351,0,.905*sideW,2.4,.743*sideD,pick(walls,seed))
    wing(0,1.44,sideD*.374,sideW*.83,1.05,.092,0xb98855,.58)
    for (const t of both) wing(t*sideW*.406,1.342,sideD*.412,.159,2.38,.159,wood)
    roof(wing,2.55,sideW,sideD,1.18,sideW*.72,tile,{small:true})
    const opening = Math.min(w*.22,2.32)
    const length = w*.47-opening*.5
    b(a*(opening+length)/2,1.16,d*.428,length,2.03,.323,ivory)
    b(a*(opening+length)/2,2.198,d*.428,length,.184,.54,tile)
    b(a*(opening*.5+.104),1.45,d*.434,.215,2.86,.34,lacquer)
    lantern(b,a*(opening*.5+.48),2.71,d*.466,.74)
    b(a*w*.112,.196,d*.105,.062,.058,d*.693,ivory,0,1)
  }
  b(0,2.704,d*.429,Math.min(w*.51,4.62),.42,.82,lacquer)
  roof(offset(b,0,d*.429),2.91,Math.min(w*.56,4.98),d*.138,.62,Math.min(w*.41,3.58),tile,{small:true})
}

export function house(b,s) {
  const {w,d,kind}=s, seed=s.seed>>>0
  if (kind==='yard') return yard(b,w,d,s.floors,seed)
  const tower=kind==='tower', hall=kind==='hall', shop=kind==='shop'
  const n=tower ? Math.max(3,s.floors) : s.floors
  const h = hall ? 4.23 : tower ? 3.84 : shop ? 3.18 : 2.96
  const start=hall?.79:tower?.57:.335
  const color = tower ? 0x284943 : hall ? (s.district==='east'?0x986539:tile) : s.district==='west'?pick([0x2c383d,0x363a42,0x485258],seed):pick(roofs,seed)
  const post = hall || tower ? red : postColor(seed)
  const wall = tower ? 0xda8f52 : s.district==='west'?0xf3e4c7:hall?0xb55a3b:pick(walls,seed>>>4)
  const light = tower || hall ? .93 : .22+.685*((seed>>>1)%17)/16
  const cx=w*(hall?.69:tower?.60:.747), cz=d*(hall?.58:tower?.58:shop?.62:.711)
  const back = hall||shop ? d*-.041 : 0
  const shell=offset(b,0,back)
  shell(0,start*.5,0,cx+w*.071,start,cz+d*.078,stone)
  shell(0,start*.93,0,cx+w*.107,start*.15,cz+d*.131,ivory,0,1)
  const count = Math.ceil(start/.192), step=(d*.489-cz*.5-back)/count
  for(let i=0;i<count;++i) {
    const ht=start*(count-i)/count
    shell(0,ht*.495,cz*.5+(i+.5)*step,Math.min(4,w*.33),ht*.99,step,i%2?0xada28a:0xbbaf96,0,hall?0:1)
  }
  for(let i=0;i<n;++i) {
    const y=start+i*h, sc=1-i*(tower?.09:hall?.065:.003)
    const top=i===n-1
    room(shell,y,cx*sc,cz*sc,h,post,wall,hall||tower?light:light*(i%2?.82:1),i===0)
    if (!top && (tower || hall || (!shop && i===0 && seed%4===1))) {
      roof(b,y+h-.237,w*sc,d*sc,tower?.94:.733,cx*sc,color,{skirt:true,goldEdge:hall||tower})
    }
    if (top) {
      const m=Math.min(d,w)
      const rise=tower ? m*.382 : hall ? d*.26 : Math.min(3.15,d*(seed%2?.249:.208))
      const span=tower ? m*.047 : w*sc*(hall?.416:seed%3===0?.421:.694)
      roof(b,y+h,w*sc,d*sc,rise,span,color,{goldEdge:hall||tower})
    }
  }
  if (shop) stall(b,start,w,d,h,seed)
  if (!tower && !hall && s.district==='west' && seed%4!==1) {
    // 逐级抬高的白灰封火山墙
    const top=start+n*h
    for(let a of both){
      const x=a*w*.383
      b(x,top*.5,0,.36,top,d*.755,wall)
      for(let k=0;k<3;k++){
        const len=d*(.84-.22*k), ht=.68+d*(.063+.083*k)
        b(x,top+ht*.5,0,.36,ht,len,wall)
        b(x,top+ht,0,.63,.19,len+.34,0x323939)
        for(let side of both)b(x,top+ht+.163,side*len/2,.56,.165,.37,0x323939,0,1)
      }
    }
  }
  if (s.district==='waterfront' && shop && n>=2){
    // 外挑的二楼木廊
    b(0,start+h,d*.398,w*.85,.19,d*.17,wood)
    b(0,start+h+.95,d*.469,w*.84,.135,.112,lacquer)
    for(let i=-4;i<=4;i++)b(w*.102*i,start+h+.46,d*.469,.081,.985,.081,post,0,1)
    for(let a of both)b(a*w*.37,start+h*1.47,d*.451,.14,h,.14,post)
  }
  if(tower){
    let top=start+h*n+Math.min(d,w)*.382
    b(0,top+.97,0,.21,2.15,.21,brass,.6)
    for(let i=0;i<4;i++)b(0,top+.17+i*.35,0,1.1-i*.2,.21,1.1-i*.2,gold,.65)
  }
  if (hall || tower) {
    for(const j of both) b(0,start+h-.306,j*d*.373,w*.798,.167,.495,lacquer,0,1)
    for(const a of both) for(const j of both) {
      b(a*w*.374,(start+h)*.5,j*d*.366,.273,start+h,.273,post)
      bracket(b,a*w*.374,start+h-.119,j*d*.366,.505,1)
      lantern(b,a*w*.264,start+h-.367,j*d*.388,1.25)
    }
    if(hall) for(const a of both) {
      b(a*w*.202,(start+h)*.5,d*.365,.31,start+h,.31,post)
      bracket(b,a*w*.202,start+h-.18,d*.365,.57,1)
    }
  } else if (!shop) {
    shell(0,start+h-.276,cz*.5+.17,cx*.72,.111,.431,wood,0,1)
    for(const a of both) lantern(shell,a*cx*.285,start+h-.31,cz*.5+.296,.82)
    if(n>1 && seed%3!==2) {
      const z=cz*.5+.469
      shell(0,start+h,z,cx+.53,.19,1.066,wood,0,1)
      shell(0,start+h+.863,z+.44,cx+.51,.13,.101,post,0,1)
      for(let x=-cx*.5;x<=cx*.5;x+=.67) shell(x,start+h+.46,z+.44,.085,.9,.087,post,0,1)
    }
  }
}

// 匾额字模，每笔由方木直接镶在面板上，离线运行不需字体图集。
const strokes = {
  听:[[1,3,4],[1,4,1,8],[4,4,1,8],[2,10,2],[11,1,3],[8,2,3],[7,2,1,8],[6,10,1,3],[5,13],[8,6,7],[11,7,1,8]],
  瀑:[[1,2],[2,3],[0,6],[1,7],[2,10,1,2],[1,12,1,2],[5,0,9],[5,1,1,4],[13,1,1,4],[6,2,7],[6,4,7],[4,6,11],[7,5,1,3],[11,5,1,3],[4,8,11],[6,9],[5,10],[4,11],[12,9],[13,10],[14,11],[9,9,1,6],[8,14],[6,11],[7,12],[11,12],[12,11],[5,13,2],[4,14],[12,13,2],[14,14]],
  阁:[[1,0],[2,1],[1,3,1,12],[5,1,9],[13,2,1,13],[11,14,2],[6,3],[5,4,6],[4,5],[5,5],[6,6],[10,5],[9,6],[7,7,2],[5,8,2],[9,8,2],[3,9,2],[11,9,1],[5,10,6],[5,11,1,3],[10,11,1,3],[6,13,4]],
  揽:[[0,4,5],[2,0,1,15],[1,14],[0,10],[1,9],[3,8],[4,7],[5,2,1,4],[7,0,1,6],[10,0,1,2],[9,2],[8,3],[10,2,5],[11,4],[12,5],[5,7,9],[5,8,1,4],[13,8,1,4],[9,9,1,3],[8,12],[7,13],[4,14,3],[10,11,1,4],[11,14,4],[14,12,1,2]],
  云:[[2,2,11],[0,6,15],[6,7],[5,8],[4,9],[3,10],[2,11],[1,12],[1,13,5],[6,12,6],[9,9],[10,10],[11,11],[12,12],[13,13,1,2]],
  山:[[7,1,1,12],[1,5,1,10],[13,5,1,10],[2,13,11]],
  亭:[[7,0,1,2],[0,2,15],[3,4,9],[3,5,1,2],[11,5,1,2],[4,6,7],[1,8,13],[1,9,1,2],[13,9,1,2],[3,10,9],[7,11,1,4],[5,14,2]]
}

function plaque(b,text,y,z,h) {
  const w=h*(text.length*.9+.39), u=h/22
  b(0,y,z,w,h,.249,brass,.14)
  b(0,y,z+.055,w-.116*h,h*.88,.216,0x153535)
  for(let i=0;i<text.length;i++) {
    const cx=h*.891*(i-(text.length-1)*.5)
    for (const [x,v,l=1,t=1] of strokes[text[i]])
      b(cx+(x+l/2-7.5)*u,y-(v+t/2-7.5)*u,z+.18,l*u,t*u,.064,gold,.59,1)
  }
  for(const a of both) for(const j of both)
    b(a*(w/2-h*.11),y+j*h*.375,z+.158,h*.077,h*.077,.083,gold,.26,1)
}

function pillar(b,x,z,base,top,r) {
  b(x,base+r*.37,z,r*1.56,r*.74,r*1.56,stone)
  b(x,base+r*.79,z,r*1.27,r*.26,r*1.27,ivory)
  b(x,(top+base)*.5,z,r,top-base,r,red)
  for (const t of [base+r,top-r*1.74]) {
    b(x,t,z,r*1.05,r*.34,r*1.05,lacquer,0,1)
    b(x,t+r*.15,z,r*1.073,r*.091,r*1.073,gold,.08,1)
  }
  bracket(b,x,top,z,r*1.64,1)
}

function balcony(b,w,d,y,open=false) {
  for(const side of [0,1]) {
    const face=side ? offset(b,0,0,1) : b
    const width=side ? d : w, depth=side ? w : d
    const count = Math.ceil(width/2.25)
    for (const j of both) {
      const z=j*depth*.5
      if(!open) {
        face(0,y+.94,z,width+.12,.16,.19,lacquer)
        face(0,y+.35,z,width+.11,.19,.138,red,0,1)
        face(0,y+.82,z,width,.063,.15,brass,.1,1)
      } else for (const a of both) {
        face(a*.373*width,y+.94,z,width*.267,.16,.19,lacquer)
        face(a*.373*width,y+.35,z,width*.267,.13,.15,red)
      }
      for (let i=-count;i<=count;i++) {
        const x=i*width/(2*count)
        if(open && Math.abs(x)<width*.22 || (side && Math.abs(i)===count)) continue
        const major = i%2===0 || Math.abs(i)===count
        face(x,y+.526,z,major?.211:.09,1.062,major?.211:.09,red,0,major?0:1)
        if(major) face(x,y+1.11,z,.225,.14,.225,brass,.14,1)
      }
    }
  }
}

export function gate(b) {
  for(const a of both) {
    pillar(b,a*3.55,0,0,6.38,.62)
    pillar(b,a*5.424,0,0,4.36,.414)
    b(a*4.5,3.74,0,2.21,.44,.46,lacquer)
    b(a*4.5,4.07,0,2.32,.26,.51,green)
    roof(offset(b,a*4.5,0),4.45,2.98,2.66,.76,1.76,tile,{goldEdge:true})
    lantern(b,a*2.62,5.31,0,1.29,0)
  }
  b(0,5.36,0,8.36,.37,.55,lacquer)
  b(0,5.785,0,7.25,.58,.36,green)
  b(0,6.179,0,8.7,.34,.75,red)
  plaque(b,'云山',5.72,.422,1.35)
  roof(b,6.44,9.46,4.26,1.51,5.4,tile,{goldEdge:true})
}

export function pavilion(b) {
  b(0,.09,0,11.71,.18,11.71,stone)
  b(0,.169,0,10.71,.044,10.71,0xc89862)
  for (let i=-5;i<=5;++i) b(i*.945,.199,0,.029,.022,10.71,wood,0,1)
  balcony(b,10.22,10.22,.18,true)
  for(const a of both) {
    // 靠角美人靠，两侧留出观景空隙。
    for(const j of both) {
      pillar(b,a*4.14,j*4.14,.18,4.24,.51)
      lantern(b,a*5.498,4.457,j*5.498,1.305,0)
      b(a*4.794,.62,j*3.704,.606,.139,2.612,wood,0,1)
      b(a*4.791,.41,j*3.704,.424,.42,2.1,red,0,1)
    }
    for(const side of [0,1]) {
      const face=side?offset(b,0,0,1):b
      face(0,4.033,a*4.14,10.815,.53,.46,lacquer)
      face(0,3.724,a*4.14,9.11,.122,.526,brass,.12)
      face(0,4.275,a*4.14,11.26,.19,.57,green)
      for(let i=-4;i<=4;i++) face(i*.831,4.017,a*4.14,.244,.247,.483,green,0,1)
    }
  }
  b(0,4.393,0,11.27,.228,11.27,wood)
  for(let i=-4;i<=4;i++) b(i,4.31,0,.14,.172,11.12,red,0,1)
  plaque(b,'揽云亭',3.942,4.55,1.116)
  roof(b,4.68,14,14,1.52,6.42,tile,{rich:true,skirt:true,goldEdge:true})
  room(b,5.158,6.12,6.12,2.085,red,green,.73,false,true)
  roof(b,7.25,10.56,10.56,3.81,.42,0x2d5052,{rich:true,goldEdge:true})
}

// 听瀑阁。底层中轴穿廊，上部四面出平座，逐层内收。
export function palace(b) {
  for(const a of both) {
    const wing=offset(b,a*10.99,0)
    wing(0,.625,0,14.262,1.25,21.4,stone)
    wing(0,1.261,0,14.432,.272,21.644,ivory)
    room(wing,1.36,12.384,17.92,7.10,red,0xb84a2d,.835,true,true)
    for(let i=0;i<8;i++) {
      const h=1.36*(1-i/8)
      wing(0,h/2,11.104+i*.593,4.76,h,.594,i%2 ? stone : 0xb6af9f)
    }
    for(const j of both) {
      for(const x of [4.13,8.074,13.885,18.375]) {
        pillar(b,a*x,j*12.34,0,8.991,.812)
        lantern(b,a*x,9.262,j*13.621,2.321,0)
      }
      for(const z of [2.41,7.346]) {
        pillar(b,a*18.375,j*z,0,8.991,.812)
        pillar(b,a*4.13,j*z,1.36,8.046,.694)
        lantern(b,a*3.895,6.85,j*z,1.774,0)
      }
      // 出入口两侧的汉白玉灯座
      const x=a*5.97,z=j*14.446
      b(x,.27,z,1.46,.54,1.46,stone)
      b(x,1.17,z,.583,1.516,.583,ivory)
      b(x,1.91,z,1.15,.263,1.15,stone)
      b(x,2.559,z,.789,1.04,.789,0xffaa53,.96)
      b(x,3.094,z,1.477,.206,1.477,tile)
      b(x,3.302,z,.973,.309,.973,ridge)
      b(x,3.58,z,.325,.426,.325,brass)
    }
    for(const side of [0,1]) {
      const face=side ? offset(b,0,0,1) : b
      const length=side ? 27.44 : 39.8, z=side?18.375:12.34
      face(0,7.96,a*z,length,.94,.86,lacquer)
      face(0,7.434,a*z,length,.193,.911,brass,.16)
      face(0,8.49,a*z,length+1.57,.434,1.322,green)
      for(let i=-5;i<=5;i++) bracket(face,i*length*.083,9.23,a*(z+1.121),1.245,1)
    }
  }
  b(0,8.99,0,39.853,.756,26.52,wood)
  b(0,8.11,0,8.28,1.716,24.65,green)
  for(const z of [-12.34,-7.346,-2.41,2.41,7.346,12.34]) {
    b(0,7.041,z,8.404,.712,.87,lacquer)
    b(0,6.714,z,8.45,.15,.934,brass,.17)
    b(0,7.51,z,8.717,.44,1.284,red)
    for(const a of both) bracket(b,a*3.91,6.81,z,.791,1)
  }
  for(let i=-4;i<=4;i++) b(i*.722,7.208,0,.102,.151,24.68,brass,.155,1)
  plaque(b,'听瀑阁',7.792,13.111,2.372)
  roof(b,9.56,46,34,2.871,23.813,tile,{rich:true,skirt:true,goldEdge:true})
  // 平座宽深、楼面、出檐标高，及檐口外轮廓。
  const levels = [
    [32.18,22.81,12.46,18.16,39.47,29.21],
    [27.29,19.58,20.92,25.94,34.83,25.88],
    [23.34,16.59,28.57,33.08,29.43,22.48],
    [19.84,14.15,35.46,40.88,26.11,19.87]
  ]
  levels.forEach(([w,d,y,top,rw,rd],k)=>{
    b(0,y-1.48,0,w*.82,3.03,d*.82,lacquer)
    b(0,y-.563,0,w*.982,.432,d*.964,green)
    b(0,y-.236,0,w,.378,d,ivory)
    b(0,y-.071,0,w+.186,.162,d+.186,brass,.135)
    balcony(b,w-.18,d-.18,y)
    room(b,y,w*.788,d*.741,top-y,red,k===3 ? ivory : 0xa63e25,.956,false,true)
    for(const a of both) for(const j of both) {
      pillar(b,a*w*.445,j*d*.424,y,top-.334,.563)
      lantern(b,a*rw*.39,top-.13,j*rd*.382,1.747,0)
      for(const t of [.09,.27]) {
        pillar(b,a*t*w,j*d*.424,y,top-.334,.396)
        if(k%2===0) lantern(b,a*t*w,top-.418,j*d*.455,1.324,0)
      }
      pillar(b,a*w*.445,j*d*.144,y,top-.334,.397)
    }
    b(0,top-.548,0,w*.976,.46,d*.939,green)
    b(0,top-.311,0,w*1.01,.17,d*1.021,brass,.174)
    roof(b,top,rw,rd,k===3?7.55:2.642,k===3?10.34:rw*.516,k===3?0x2b5154:tile,
      {rich:true,skirt:k!==3,goldEdge:true})
  })
  b(0,48.963,0,2.175,.437,1.767,green)
  b(0,49.553,0,.428,1.58,.428,brass,.14)
  b(0,49.871,0,1.164,.867,1.164,gold,.38)
  b(0,50.66,0,.185,1.18,.185,gold,.41)
}
