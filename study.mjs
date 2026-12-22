import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import {fileURLToPath} from 'node:url'
import {createHash, randomUUID} from 'node:crypto'
import {validate, summary, validState, coverage} from './tools/core.mjs'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const json=p=>JSON.parse(read(p))
function write(p,data){
 const temp=p+'.'+randomUUID()+'.tmp'
 fs.writeFileSync(temp,typeof data==='string'||Buffer.isBuffer(data)?data:JSON.stringify(data,null,2)+'\n')
 fs.renameSync(temp,p)
}
function walk(dir){
 if(!fs.existsSync(dir))return []
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(f=>{
 const p=dir+'/'+f.name
 return f.isSymbolicLink()||f.name.startsWith('.')||f.name.startsWith('~$')?[]:f.isDirectory()?walk(p):f.isFile()?[p]:[]
 }).sort()
}
async function scan(){
 const dest='study/inventory.json', old=fs.existsSync(dest)?json(dest):{}
 const files={}, changes=[]
 for(const p of [...walk('materials'),...walk('material')]){
 const h=createHash('sha256')
 for await(const chunk of fs.createReadStream(p))h.update(chunk)
 files[p]={bytes:fs.statSync(p).size,sha256:h.digest('hex')}
 if(files[p].sha256!==old[p]?.sha256) changes.push((old[p]?'修改 ':'新增 ')+p)
 }
 for(const p of Object.keys(old))if(!files[p])changes.push('已移出 '+p)
 write(dest,files)
 console.log('材料共 '+Object.keys(files).length+' 份。清单见 '+dest,changes.join('\n')||'无变动')
}
function book(){
 const config=json('config.json'), reviews=json('study/reviews.json'), decks=[]
 for(const dir of ['src/output','src/demo'])for(const p of walk(dir).filter(x=>x.endsWith('.json'))){
 try{
 const d=json(p)
 d.demo=dir==='src/demo'
 decks.push(d)
 }catch(e){throw Error(p+' · '+e.message)}
 }
 validate(config,decks,reviews)
 decks.sort((a,b)=>Number(a.demo)-Number(b.demo)||(a.order||0)-(b.order||0)||a.id.localeCompare(b.id))
 return {config,decks,reviews}
}
const file='study/state.json'
const getState=()=>fs.existsSync(file)?json(file):null
function sync(s,b){
 write('study/coverage.md',coverage(s,b))
 const p='PROGRESS.md', a='<!-- AUTO:BEGIN -->', z='<!-- AUTO:END -->', t=read(p)
 if(t.split(a).length!==2||t.split(z).length!==2||t.indexOf(a)>t.indexOf(z))throw Error('请修复 PROGRESS.md 自动区标记')
 write(p,t.slice(0,t.indexOf(a)+a.length)+'\n'+summary(s,b)+'\n'+t.slice(t.indexOf(z)))
}
function persist(s,b){
 const old=getState()
 if(s.rev!==(old?.rev||0))throw Error('另一个页面已更新进度。请先导出备份再刷新')
 validState(s,old)
 for(const e of s.log.slice(old?.log.length||0)){
 if(typeof e.answer==='string'&&e.answer.startsWith('data:image/png;base64,')&&/^[a-zA-Z0-9_-]+$/.test(e.id)){
 fs.mkdirSync('study/papers',{recursive:true})
 write('study/papers/'+e.id+'.png',Buffer.from(e.answer.slice(22),'base64')) // PNG
 }
 }
 s.rev++
 if(old)write('study/previous.json',old)
 sync(s,b)
 write(file,s)
 return s.rev
}
const mime={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',m4a:'audio/mp4',vtt:'text/vtt'}
function serve(port){
 const host='127.0.0.1:'+port, base='http://'+host, key=randomUUID()
 const server=http.createServer(async(req,res)=>{
 const send=(obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
 try{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','SAMEORIGIN')
 if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!==base))return send('来源错误',403)
 const p=decodeURIComponent(new URL(req.url,base).pathname).slice(1)||'index.html'
 if(req.method==='POST'&&p==='api/save'&&req.headers['x-session']===key){
 let body=[],n=0
 for await(const x of req){n+=x.length;if(n>50000000)throw Error('进度超过 50 MB，请先导出归档');body.push(x)}
 return send({rev:persist(JSON.parse(Buffer.concat(body).toString()),book())})
 }
 if(req.method!=='GET')return send('非法方法',405)
 if(p==='api/open')return send({...book(),state:getState(),key})
 const ext=p.split('.').pop().toLowerCase()
 if(p.includes('..')||p.includes('\\')||!Object.hasOwn(mime,ext)||
 !(p==='index.html'||/^src\/[\w.-]+\.(js|css)$/.test(p)||p.startsWith('src/vendor/')||p.startsWith('ass/')&&!['js','html','css'].includes(ext))
 ||!fs.existsSync(p)||!fs.realpathSync(p).startsWith(process.cwd()+path.sep)||!fs.statSync(p).isFile())return send('找不到资源',404)
 const size=fs.statSync(p).size, range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
 let start=0,end=size-1
 if(range){start=+range[1];end=Math.min(end,range[2]?+range[2]:end);if(start>end)return send('范围错误',416);res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
 res.setHeader('Content-Type',mime[ext]);res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',end-start+1)
 if(ext==='svg')res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; sandbox")
 res.writeHead(range?206:200)
 if(!size)return res.end()
 fs.createReadStream(p,{start,end}).on('error',()=>res.destroy()).pipe(res)
 }catch(e){send({error:e.message},400)}
 })
 server.on('error',e=>{console.error(e.message+' · 可用 node study.mjs serve 4199 指定其他端口');process.exitCode=1})
 server.listen(port,'127.0.0.1',()=>console.log('拾分已启动 '+base+'   Ctrl+C 结束'))
}
try{
 const [cmd='serve',arg]=process.argv.slice(2)
 if(cmd==='scan')await scan()
 else{
 const b=book()
 const msg='校验通过 · 正式课 '+b.decks.filter(d=>!d.demo).length+' · 示例 '+b.decks.filter(d=>d.demo).length
 if(cmd==='check'||cmd==='build'){
 console.log(msg)
 if(cmd==='build'){write('src/offline.js','window.offlineBook='+JSON.stringify(b)+';\n');console.log('已更新双击版')}
 if(getState())sync(getState(),b);else write('study/coverage.md',coverage(null,b))
 }else if(cmd==='sync')sync(getState(),b)
 else if(cmd==='import'){
 const f=json(arg), old=getState()
 if(old?.log.length && !old.log.every((e,i)=>e.id===f.log?.[i]?.id))throw Error('记录有分叉，已保留原进度。请让代理先合并两份记录')
 f.rev=old?.rev||0;persist(f,b);console.log('已导入，请刷新页面')
 }else if(cmd==='serve')serve(Number(arg||4173))
 else throw Error('用法 node study.mjs [serve|scan|check|build|sync|import 文件]')
 }
}catch(e){console.error(e.message);process.exitCode=1}
