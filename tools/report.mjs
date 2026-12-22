import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const r=read('study/reviews.json'), arg=process.argv[2]
const log=fs.existsSync('study/state.json')?read('study/state.json').log:[]
for(const e of log.filter(e=>arg==='pending'?e.score===null&&!r[e.id]:!arg||arg===e.id||arg===e.deck).slice(arg?0:-15)){
 console.log(JSON.stringify({...e,answer:typeof e.answer==='string'&&e.answer.startsWith('data:image/png;base64,')?'study/papers/'+e.id+'.png':e.answer,review:r[e.id]}))
}
