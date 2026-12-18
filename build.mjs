import {build} from 'esbuild'
import fs from 'node:fs'
const load=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
const fontDir='node_modules/@fontsource/ma-shan-zheng/'
let fonts=''
const names='云山巨城水河全景飞瀑凌空长桥望阙西岭千檐东烟树听阁前顶回九霄俯瞰锦溪市虹临街栖霞寺松风道揽亭自由行游览指南'
for (const m of load(fontDir+'400.css').matchAll(/url\(\.\/(files\/.*?\.woff2)\).*?unicode-range: (.*?);/gs)){
  const covers=m[2].split(',').some(span=>{
    let [a,b]=span.slice(2).split('-').map(c=>parseInt(c,16))
    return [...names].some(s=>s.charCodeAt(0)>=a&&s.charCodeAt(0)<=(b||a))
  })
  if(covers)fonts+='@font-face{font-family:"Ma Shan Zheng";src:url(data:font/woff2;base64,'+fs.readFileSync(fontDir+m[1]).toString('base64')+') format("woff2");unicode-range:'+m[2]+'}\n'
}
const result=await build({entryPoints:['src/main.js'],write:false,bundle:true,format:'iife',minify:true,target:'es2022',legalComments:'none'})
const script=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
const license='<!--\n'+load('node_modules/three/LICENSE')+'\n'+load(fontDir+'LICENSE')+'\n-->'
const html=load('page.html').replace('/*STYLE*/',()=>fonts+load('style.css')).replace('/*APP*/',()=>script).replace('</html>',license+'\n</html>')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/云山巨城.html',html)
console.log('已构建 dist/云山巨城.html '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MB')
