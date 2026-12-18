import {createWorld} from './src/world.js'
import {roads,smooth} from './src/map.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const w=createWorld()
console.log('沿街建筑',w.stats.houses,'林木',w.stats.trees,'路线长度',w.routeLength.toFixed(1),'米')
// 共享的三维节点必须标高一致。检查所有支路能否接回主线。
const connected=new Set([roads[0]]),junctions=new Set()
for(let i=0;i<roads.length;i++){
 for(const road of connected)for(const p of road.points)junctions.add(p.join(','))
 for(const road of roads)if(road.points.some(p=>junctions.has(p.join(','))))connected.add(road)
}
assert.equal(connected.size,roads.length)
console.log('已连通的路段组',connected.size,'节点',junctions.size)
const boxes=[...w.cells.values()].filter(c=>!c.q&&c.l!==-1)
for(const cell of w.cells.values()){
 assert.ok(cell.data.every(Number.isFinite))
 assert.equal(cell.data.length%11,0)
}
// 将路线中心点投到旋转后的每一块石阶，对比最高地面与镜头脚底，并检查头部净空。
let frames=0,errors=0
for(let sample=0;sample<=Math.ceil(w.routeLength*5);sample++){
 let t=Math.min(sample/5,w.routeLength)
 let [x,y,z]=w.route(t)
 let arrive=smooth(w.routeLength-3.5,w.routeLength,t)
 z+=4.89*arrive;x-=.5*arrive
 frames++
 let floor=w.ground(x,z)
 for(const cell of boxes){
  if(Math.abs(x-cell.x)>72||Math.abs(z-cell.z)>72)continue
  const a=cell.data
  for(let j=0;j<a.length;j+=11){
   let dx=x-a[j],dz=z-a[j+2]
   if(Math.abs(dx)>34||Math.abs(dz)>34)continue
   let top=a[j+1]+a[j+4]/2,bot=a[j+1]-a[j+4]/2
   if(bot>=y+2.1||top<=floor)continue
   let cs=Math.cos(a[j+6]),sn=Math.sin(a[j+6])
   if(Math.abs(dx*cs-dz*sn)>a[j+3]/2||Math.abs(dx*sn+dz*cs)>a[j+5]/2)continue
   floor=top
  }
 }
 if(floor-y>.4||floor-y<-.42){
   if(errors<10)console.log('路面异常',t,x,y,z,floor)
   errors++
 }
}
console.log('主线采样',frames,'异常点',errors)
assert.equal(errors,0)
const html=fs.readFileSync('dist/云山巨城.html','utf8')
assert.ok(!/<(?:script|link|img|iframe|video|audio)\b[^>]*\s(?:src|href)=/i.test(html))
assert.ok(!/url\(\s*["']?https?:/i.test(html))
assert.equal((html.match(/<script>/gi)||[]).length,1)
assert.ok(html.includes('data:font/woff2;base64,'))
assert.ok(!html.includes('/*APP*/'))
console.log('单 HTML 静态依赖检查通过')
