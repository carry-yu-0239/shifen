'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=(s='')=>String(s).replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
const icon=(n,w=18)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'
const btn=(act,txt,cl='',title='',disabled=false)=>'<button data-act="'+esc(act)+'" class="'+cl+'" '+(title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':'')+(disabled?' disabled':'')+'>'+txt+'</button>'
const types={lesson:['BookOpen','知识讲解'],single:['CircleDot','单选题'],multi:['ListChecks','多选题'],blank:['SquarePen','填空题'],code:['CodeXml','代码实战'],draw:['PenTool','画图题'],short:['FileText','简答题']}
const subjects={algo:'Braces',co:'Cpu',la:'Sigma',ml:'ChartColumn',ai:'Network',web:'Laptop',db:'Database'}
const params=new URLSearchParams(location.search)
const local=location.protocol==='file:'||params.get('offline')==='1', dlg=$('dialog'), pathKey='shifen.1.'+location.pathname
let B,S,D,T,C,A,draft,step=0,busy=false,dirty=false,timer,toastTimer,openKey,failed=false
const getDeck=id=>B.decks.find(d=>d.id===id),subject=id=>B.config.subjects.find(s=>s.id===id)
const card=(d,id)=>d?.cards.find(c=>c.id===id)
const uid=()=>crypto.randomUUID?.()||'e'+Date.now()+'-'+Math.random().toString(36).slice(2)
const score=e=>B.reviews[e.id]?.score??e.score
const key=()=>D.id+'/'+C.id
const progress=()=>Object.keys(T.done).length
const last=(d,c)=>S.log.findLast(e=>e.deck===d.id&&e.card===c.id)
const wrong=e=>e&&score(e)!==null&&(score(e)<1||e.hint)
function due(d,c){
 const e=last(d,c)
 if(!e||c.type==='lesson'||score(e)===null)return false
 if(wrong(e))return true
 let streak=0
 for(const a of S.log.slice().reverse())if(a.deck===d.id&&a.card===c.id){
 if(wrong(a)||score(a)===null)break
 streak++
 }
 return Date.now()-e.time>=[1,3,7,14,30][Math.min(streak-1,4)]*86400000
}
function md(s='',inline=false){
 const math=[]
 const input=String(s).replace(/(```[\s\S]*?```|`[^`\n]+`)|(\$\$[\s\S]+?\$\$|\$[^\n$]+?\$)/g,(m,code)=>{
 if(code)return code
 const block=m.startsWith('$$'),n=block?2:1
 math.push(katex.renderToString(m.slice(n,-n),{displayMode:block,throwOnError:false,trust:false,maxExpand:500,maxSize:15}))
 return 'MATHSLOT'+(math.length-1)+'END'
 })
 const html=DOMPurify.sanitize((inline?marked.parseInline:marked.parse)(input,{breaks:true}),{ALLOWED_TAGS:['p','strong','b','i','em','del','mark','br','h2','h3','h4','ol','ul','li','code','pre','table','thead','tr','th','td','tbody','blockquote','hr','sup','sub','kbd'],ALLOWED_ATTR:[]})
 return html.replace(/MATHSLOT(\d+)END/g,(m,i)=>math[i]||m).replace(/<table>/g,'<div class="table"><table>').replace(/<\/table>/g,'</table></div>')
}
function toast(s){const el=$('#toast');(dlg.open?dlg:document.body).append(el);el.textContent=s;el.classList.add('seen');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('seen'),3200)}
function status(text){
 const el=$('#status')
 if(el)el.innerHTML=icon(failed?'TriangleAlert':local?'HardDrive':'CheckCheck',16)+esc(text||(failed?'保存失败':local?'浏览器保存':'已保存'))
}
function save(delay=0){
 dirty=true;clearTimeout(timer);status('保存中')
 timer=setTimeout(flush,delay)
}
async function flush(){
 if(busy||!dirty)return
 busy=true;dirty=false
 try{
 if(local)localStorage.setItem(pathKey,JSON.stringify(S))
 else{
 const r=await fetch('/api/save',{method:'POST',headers:{'Content-Type':'application/json','X-Session':openKey},body:JSON.stringify(S),keepalive:JSON.stringify(S).length<30000})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'服务已重启，请导出备份后刷新')
 S.rev=result.rev
 }
 failed=false;status()
 }catch(e){failed=true;status();toast('保存失败 · '+e.message)}
 finally{busy=false;if(dirty)flush()}
}
window.addEventListener('beforeunload',e=>{if(dirty)flush();if(busy||failed){e.preventDefault();e.returnValue=true}})
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
function fresh(d,queue=d.cards.map(c=>c.id),mode='learn'){
 return {queue,mode,pos:0,done:{},retry:{},drafts:{}}
}
function load(id,write=true){
 D=getDeck(id)||B.decks[0];S.active=D.id
 T=S.sessions[D.id]??=fresh(D)
 if(T.queue.some(x=>!card(D,x)))T=S.sessions[D.id]=fresh(D)
 if(T.mode==='learn')for(const c of D.cards)if(!T.queue.includes(c.id))T.queue.push(c.id)
 render();if(write)save()
}
function render(){
 step=0
 C=card(D,T.queue[T.pos]);A=S.log.find(e=>e.id===T.done[T.pos])
 draft=T.drafts[T.pos]??={}
 document.body.classList.toggle('dark',!!S.dark)
 document.body.classList.toggle('focus',!!S.focus)
 $('header').innerHTML='<nav><div class="brand"><img src="ass/logo.svg" alt="">拾分</div><i></i>'+
 btn('courses',esc(subject(D.subject).name)+icon('ChevronDown',16),'course','切换课程')+
 '<span class="grow"></span>'+btn('history',icon('ChartNoAxesColumn',19)+'<span>学习记录</span>','quiet','学习记录')+'<i></i>'+
 btn('dark',icon(S.dark?'Sun':'Moon',19),'square','切换明暗主题')+btn('focus',icon(S.focus?'Minimize':'Maximize',18),'square','切换专注模式')+'</nav>'
 $('aside').innerHTML=sidebar()
 $('article').innerHTML='<div class="mobile">'+btn('path',icon('List')+esc(D.title)+' · '+progress()+'/'+T.queue.length+icon('ChevronDown',15))+'</div>'+(C?panel():finish())+'<div class="meta"><span>'+esc(C?.source||D.source)+'</span>'+btn('history','<span id="status"></span>','','查看保存状态')+'</div>'
 status(busy||dirty?'保存中':'')
 if(C){
 if(C.steps)drawStep()
 if($('#board'))mountBoard($('#board'),'drawing')
 if($('#code')&&!A)$('#code').addEventListener('input',updatePreview)
 if($('#preview'))updatePreview()
 }
 window.scrollTo(0,0)
}
function sidebar(){
 const total=T.queue.length,n=progress()
 return '<div class="side"><div class="scene"><small>'+(D.demo?'示例课':T.mode==='learn'?'正式课':'专项复习')+' <b>·</b> '+(D.minutes?'约 '+esc(D.minutes)+' 分钟':'自主练习')+'</small><h2>'+esc(D.title)+'</h2></div>'+
 '<div class="track"><div class="row"><strong>'+(T.mode==='learn'?'本轮进度':'回练进度')+'</strong><span class="grow"></span><b>'+n+' <em>/ '+total+'</em></b></div><div class="bar"><div style="width:'+100*n/total+'%"></div></div></div>'+
 '<div class="path">'+T.queue.map((id,i)=>{
 const c=card(D,id),e=S.log.find(a=>a.id===T.done[i])
 return btn('go:'+i,'<span class="node">'+icon(e?wrong(e)?'RotateCcw':score(e)===null&&c.type!=='lesson'?'Clock3':'Check':types[c.type][0],16)+'</span><span>'+ (T.queue.indexOf(id)!==i?'回练 · ':'')+esc(c.title)+'</span>'+(i===T.pos?icon('ChevronRight',15):''),'stop '+(i===T.pos?'current ':'')+(e?'finished ':'')+(wrong(e)?'missed':''))
 }).join('')+'</div></div><div class="sideActions">'+btn('review',icon('RefreshCcw',17)+'错题回练 <span class="grow"></span><b>'+D.cards.filter(c=>wrong(last(D,c))).length+'</b>')+btn('courses',icon('Layers3',18)+'切换课程<span class="grow"></span>'+icon('ChevronRight',16))+'</div>'
}
function media(){
 return (C.media||[]).map(m=>'<figure>'+(m.kind==='image'?'<img src="'+esc(m.src)+'" alt="'+esc(m.caption)+'">':'<'+m.kind+' controls preload="metadata" src="'+esc(m.src)+'"></'+m.kind+'>')+'<figcaption>'+esc(m.caption)+'</figcaption></figure>').join('')
}
function panel(){
 const lesson=C.type==='lesson', t=types[C.type], star=S.stars.includes(key())
 return '<section><div class="content"><div class="row tools"><span class="tag">'+icon(t[0],16)+t[1]+'</span><span class="num">'+String(T.pos+1).padStart(2,'0')+' / '+String(T.queue.length).padStart(2,'0')+'</span><span class="grow"></span>'+
 btn('star',icon('Bookmark'),star?'square active':'square','收藏')+btn('note',icon('NotebookPen'),S.notes[key()]?'square active':'square','笔记')+'<i></i>'+btn('scratch',icon('PenLine',17)+' 草稿纸','quiet','草稿纸')+'</div>'+
 '<h1>'+esc(C.heading||C.title)+'</h1><div class="rich">'+md(C.body)+'</div>'+media()+
 (C.steps?'<div id="steps"></div>':'')+(C.tip?'<div class="tip">'+icon('Lightbulb',21)+'<div><b>记忆要点</b>'+md(C.tip)+'</div></div>':'')+
 (lesson?'':question())+'</div><footer>'+btn('prev',icon('ChevronLeft')+'上一页','back','',T.pos===0)+'<span class="grow"></span>'+
 (!lesson&&!A&&C.hint?btn('hint',icon('Lightbulb',17)+'提示','quiet','',draft.hint):'')+
 btn('next',(!lesson&&!A?'提交答案':T.pos===T.queue.length-1?'本轮小结':lesson?'继续学习':'下一题')+icon('ArrowRight',19),'primary')+'</footer></section>'
}
function drawStep(){
 const a=C.steps[step],n=C.steps.length
 $('#steps').innerHTML='<div class="stephead"><strong>'+icon('Target',17)+esc(C.label||'分步演示')+'</strong><span class="grow"></span>'+btn('left',icon('ChevronLeft',16),'tiny','上一步',step===0)+'<b>'+(step+1)+' / '+n+'</b>'+btn('right',icon('ChevronRight',16),'tiny','下一步',step===n-1)+'</div>'+
 (a.cells?'<div class="array">'+a.cells.map((v,i)=>'<div class="cell '+(i===a.at?'mid':i<a.lo||i>a.hi?'out':'')+'"><small>'+(i===a.at?'mid':i===a.lo?'L':i===a.hi?'R':'')+'</small><b>'+esc(v)+'</b><em>'+i+'</em></div>').join('')+'</div>':'')+
 '<div class="caption">'+md(a.text)+'</div>'
}
function question(){
 const v=A?.answer??draft.answer
 let h=''
 if(C.options)h='<div class="options">'+C.options.map((o,i)=>{
 const chosen=C.type==='single'?v===i:v?.includes(i)
 const yes=[C.answer].flat().includes(i)
 return btn('opt:'+i,'<b>'+String.fromCharCode(65+i)+'</b><span>'+md(o,true)+'</span><span class="grow"></span>'+(A&&yes?icon('Check'):chosen?icon(A?'X':'CircleCheck'):''),'option '+(A&&yes?'correct':chosen?A?'incorrect':'chosen':''),'',!!A)
 }).join('')+'</div>'
 if(C.type==='blank')h=C.answer.map((_,i)=>'<label>第 '+(i+1)+' 空<input autocomplete="off" data-blank="'+i+'" placeholder="输入答案" value="'+esc(v?.[i])+'" '+(A?'readonly':'')+'></label>').join('')
 if(C.type==='code'||C.type==='short')h='<div class="editor">'+(C.type==='code'?'<small>'+esc(C.language||'代码')+' · '+(C.language==='HTML'?'静态预览，脚本禁用':'代码仅保存，交给代理评阅')+'</small>':'')+'<textarea id="code" spellcheck="false" class="'+C.type+'" rows="'+(C.type==='code'?9:5)+'" placeholder="写下你的答案…" '+(A?'readonly':'')+'>'+esc(v??C.starter)+'</textarea></div>'+(C.language==='HTML'?'<iframe title="HTML 静态预览" sandbox="" id="preview"></iframe>':'')
 if(C.type==='draw')h=A?'<img class="paper" alt="你的作图" src="'+esc(v)+'">':'<div id="board"></div>'
 return h+(draft.hint?'<div class="tip">'+icon('Lightbulb')+'<div>'+md(C.hint)+'</div></div>':'')+(A?feedback():'')
}
function updatePreview(){
 if(!$('#preview'))return
 const html=DOMPurify.sanitize('<div></div>'+$('#code').value,{FORBID_TAGS:['script','iframe','object','embed','link','base','meta','form','svg','math'],ADD_TAGS:['style']})
 $('#preview').srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';img-src data:">'+html
}
function feedback(){
 const r=B.reviews[A.id],s=score(A)
 const ans=C.options?[C.answer].flat().map(x=>String.fromCharCode(65+x)).join('、'):C.type==='blank'?C.answer.map(row=>row.join(' 或 ')).join('；'):C.answer
 return '<div class="feedback '+(s===1?'good':s===null?'':'bad')+'"><h3>'+icon(s===1?'CircleCheck':s===null?'Clock3':'RotateCcw')+(r?'代理评阅 · '+s*100+'%':s===null?'已留给代理批改':s===1?(A.mode==='self'?'自评通过':'回答正确'):'需要再练')+'</h3>'+
 (r?md(r.text):'')+'<b>参考答案</b>'+md(ans)+(C.rubric?'<b>评分点</b><ul>'+C.rubric.map(x=>'<li>'+md(x,true)+'</li>').join('')+'</ul>':'')+md(C.explain)+
 (T.queue.indexOf(C.id,T.pos+1)>=0?'<small>本轮稍后会再练一次。</small>':'')+'</div>'
}
function finish(){
 const rows=Object.values(T.done).map(id=>S.log.find(e=>e.id===id)).filter(e=>e&&card(D,e.card).type!=='lesson')
 const missed=T.queue.findIndex((_,i)=>!T.done[i])
 const dueCards=D.cards.filter(c=>due(D,c))
 const next=B.decks.find(d=>d.subject===D.subject&&d.demo===D.demo&&d.id!==D.id&&!S.sessions[d.id])
 return '<section class="end"><div class="medal">'+icon(missed<0?'Trophy':'ListTodo',36)+'</div><h1>'+(missed<0?'这一轮完成了！':'还有卡片没完成')+'</h1><p>'+esc(D.title)+' · 已完成 '+progress()+' / '+T.queue.length+' 张</p><div class="stats">'+[['独立答对',rows.filter(e=>score(e)===1&&!e.hint).length],['待批改',rows.filter(e=>score(e)===null).length],['需复习',dueCards.length]].map(([t,n])=>'<div><b>'+n+'</b>'+t+'</div>').join('')+'</div><p>'+(local?'双击版进度在浏览器内。请在学习记录中导出，再交给代理。':'让代理读取最新进度，批改主观题，安排下一轮。')+'</p><div class="actions">'+btn('handoff','复制交接语','border')+btn('restart','重学本轮','border')+(missed>=0?btn('go:'+missed,'继续未完成','primary'):dueCards.length?btn('due','复习到期题','primary'):next?btn('deck:'+next.id,'下一课','primary'):btn('courses','选择课程','primary'))+'</div></section>'
}
function modal(title,html,wide=false){
 document.body.append($('#toast'));dlg.className=wide?'wide':''
 dlg.innerHTML='<div class="row"><h2>'+esc(title)+'</h2><span class="grow"></span>'+btn('close',icon('X'),'square','关闭')+'</div>'+html
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function courses(){
 modal('选择课程','<p>把材料放进 materials，在代理中说「开始复习」即可生成正式课。</p>'+B.config.subjects.map(s=>{
 const list=B.decks.filter(d=>d.subject===s.id)
 return '<h4>'+icon(subjects[s.id]||'BookOpen')+esc(s.name)+'</h4>'+list.map(d=>{
 const t=S.sessions[d.id],count=d.cards.filter(c=>due(d,c)).length
 return btn('deck:'+d.id,'<span>'+esc(d.title)+'</span><small>'+(d.demo?'示例':'正式')+(t?' · '+Object.keys(t.done).length+'/'+t.queue.length:'')+(count?' · 待复习 '+count:'')+'</small>'+icon('ChevronRight',16),'listitem '+(d===D?'selected':''))
 }).join('')
 }).join(''))
}
function showHistory(){
 let html='<p>'+(local?'浏览器本地保存。导出 JSON 后让代理导入进度。':failed?'进度未同步，请导出备份。':'本机同步至 PROGRESS.md · 示例单独记录')+'</p><div class="actions">'+btn('export',icon('Download',16)+'导出进度','border')+btn('handoff','复制交接语','border')+'</div>'
 html+='<h4>收藏和笔记</h4>'
 const keys=[...new Set([...S.stars,...Object.keys(S.notes).filter(k=>S.notes[k])])]
 html+=keys.map(k=>{let [d,c]=k.split('/');return btn('jump:'+k,esc(card(getDeck(d),c)?.title||k)+'<small>'+esc(S.notes[k]?.slice(0,40))+'</small>','listitem')}).join('')||'<p>暂无收藏和笔记</p>'
 html+='<h4>到期复习</h4>'
 html+=B.decks.map(d=>{
 const n=d.cards.filter(c=>due(d,c)).length
 return n?btn('deck:'+d.id,esc(d.title)+'<small>'+n+' 题 · 进入后点错题回练</small>','listitem'):''
 }).join('')||'<p>暂无到期题目</p>'
 html+='<h4>最近 50 次练习</h4>'
 html+=S.log.slice().reverse().filter(e=>card(getDeck(e.deck),e.card)?.type!=='lesson').slice(0,50).map(e=>{
 const d=getDeck(e.deck),c=card(d,e.card),r=B.reviews[e.id]
 return btn('detail:'+e.id,'<span>'+(d?.demo?'示例 · ':'')+esc(c?.title||e.card)+'</span><small>'+(e.hint?'有提示 · ':'')+(r?'已批 ':score(e)===null?'待批改':e.mode==='self'?'自评 ':'')+(score(e)===null?'':score(e)*100+'%')+'</small>','listitem')
 }).join('')||'<p>完成第一题后，这里会保留你的答案。</p>'
 modal('学习记录',html)
}
function detail(e){
 const c=card(getDeck(e.deck),e.card),r=B.reviews[e.id]
 const v=c?.options?[e.answer].flat().map(i=>c.options[i]).join('、'):e.answer
 modal(c?.title||e.card,'<small>'+new Date(e.time).toLocaleString()+'</small>'+md(c?.body)+'<h4>我的答案</h4>'+(c?.type==='draw'?'<img class="paper" src="'+esc(v)+'">':'<pre>'+esc(v)+'</pre>')+(r?'<h4>代理批改 · '+r.score*100+'%</h4>'+md(r.text):'')+md(c?.explain)+btn('history','返回记录','border'))
}
let pendingAnswer
function submit(){
 if(A||C.type==='lesson'){if(!A)record(null,1,'read');go(T.pos+1);return}
 const v=draft.answer
 if(C.type==='single'&&v!==undefined)return record(v,Number(v===C.answer),'auto')
 if(C.type==='multi'&&v?.length)return record(v,Number(v.length===C.answer.length&&C.answer.every(i=>v.includes(i))),'auto')
 if(C.type==='blank'&&C.answer.every((_,i)=>v?.[i]?.trim())){
 const norm=t=>t.normalize('NFKC').trim().replace(/\s+/g,' ').replace(/−/g,'-')
 return record(v,Number(C.answer.every((row,i)=>row.some(t=>norm(t)===norm(v[i])))),'auto')
 }
 if(C.rubric&&(C.type==='draw'?draft.drawing?.length:v?.trim()&&v!==C.starter)){
 pendingAnswer=C.type==='draw'?$('#board canvas').toDataURL():v
 modal('对照评分点','<div class="rich">'+md(C.answer)+'<ul>'+C.rubric.map(x=>'<li>'+md(x,true)+'</li>').join('')+'</ul></div><p>可以自评，或保留原答案，稍后让编程代理批改。</p><div class="actions">'+btn('rate:0','不会','border')+btn('rate:0.5','部分会','border')+btn('rate:1','会了','border')+btn('rate:ai','交给代理','primary')+'</div>')
 return
 }
 toast('先完成作答再提交')
}
function record(answer,value,mode){
 const e={id:uid(),time:Date.now(),deck:D.id,card:C.id,answer,score:value,mode,hint:!!draft.hint}
 S.log.push(e);T.done[T.pos]=e.id
 if(wrong(e)&&!T.retry[C.id]){
 T.retry[C.id]=true
 const at=Math.min(T.queue.length,T.pos+3)
 for(const m of [T.done,T.drafts])for(let i=T.queue.length-1;i>=at;i--){if(i in m)m[i+1]=m[i];delete m[i]}
 T.queue.splice(at,0,C.id)
 }
 delete draft.answer;delete draft.drawing
 if(mode!=='read'){render();save();$('.feedback')?.scrollIntoView({block:'nearest',behavior:'smooth'})}
}
function go(i){
 T.pos=Math.max(0,Math.min(i,T.queue.length));dlg.close();render();save()
}
function review(){
 const list=D.cards.filter(c=>due(D,c))
 if(!list.length)return toast('本课暂无错题或到期复习题')
 modal('错题与到期复习','<p>先回忆，再动笔。独立答对后按 1、3、7、14、30 天安排复习。</p>'+list.map(c=>btn('jump:'+D.id+'/'+c.id,esc(c.title)+'<small>'+(wrong(last(D,c))?'再练':'已到期')+'</small>','listitem')).join('')+'<p>开始后会在本轮末尾追加练习，保留现有进度。</p>'+btn('due','开始回练','primary'))
}
function mountBoard(el,prop){
 const strokes=draft[prop]??=[],undone=[]
 let tool='Pencil',color='#193d39',line
 el.innerHTML='<div class="boardTools">'+[['Pencil','画笔'],['Minus','直线'],['MoveUpRight','箭头'],['Square','矩形'],['Circle','椭圆'],['Eraser','橡皮']].map(([i,t])=>btn('tool:'+i,icon(i,17),'tiny '+(i===tool?'active':''),t)).join('')+'<input aria-label="画笔颜色" type="color" value="'+color+'">'+btn('tool:undo',icon('Undo2'),'tiny','撤销')+btn('tool:redo',icon('Redo2'),'tiny','重做')+btn('tool:clear',icon('Trash2'),'tiny','清空')+'</div><canvas width="1200" height="720"></canvas>'
 const canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d')
 function paint(){
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,720)
 ctx.fillStyle='#dce5e2';for(let i=20;i<1200;i+=32)for(let j=20;j<720;j+=32)ctx.fillRect(i,j,2,2)
 for(const s of strokes){
 const [x,y]=s.p[0],[a,b]=s.p.at(-1),u=s.tool
 ctx.lineWidth=u==='Eraser'?32:4;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=u==='Eraser'?'white':s.color
 ctx.beginPath();ctx.moveTo(x,y)
 if(u==='Square')ctx.rect(x,y,a-x,b-y)
 else if(u==='Circle'){ctx.beginPath();ctx.ellipse((x+a)/2,(y+b)/2,Math.abs(a-x)/2,Math.abs(b-y)/2,0,0,Math.PI*2)}
 else if(u==='Minus'||u==='MoveUpRight'){
 ctx.lineTo(a,b)
 if(u==='MoveUpRight')for(const f of [-.5,.5]){const ang=Math.atan2(b-y,a-x)+f;ctx.moveTo(a,b);ctx.lineTo(a-21*Math.cos(ang),b-21*Math.sin(ang))}
 }else for(const v of s.p)ctx.lineTo(...v)
 ctx.stroke()
 }
 }
 function xy(e){const r=canvas.getBoundingClientRect();return [Math.round((e.clientX-r.left)*1200/r.width),Math.round((e.clientY-r.top)*720/r.height)]}
 canvas.onpointerdown=e=>{if(line)return;canvas.setPointerCapture(e.pointerId);line={tool,color,p:[xy(e)]};strokes.push(line);undone.length=0;paint()}
 canvas.onpointermove=e=>{if(line&&canvas.hasPointerCapture(e.pointerId)){line.p.push(xy(e));paint()}}
 canvas.onlostpointercapture=()=>{line=null;save(250)}
 el.querySelector('input').oninput=e=>color=e.target.value
 el.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const u=b.dataset.act.split(':')[1]
 if(u==='undo'){if(strokes.length)undone.push(strokes.pop())}
 else if(u==='redo'){if(undone.length)strokes.push(undone.pop())}
 else if(u==='clear'){while(strokes.length)undone.push(strokes.pop())}
 else{tool=u;el.querySelector('.active')?.classList.remove('active');b.classList.add('active')}
 paint();save(250)
 }
 paint()
}
document.addEventListener('input',e=>{
 const el=e.target
 if(el.matches('[data-blank]')){draft.answer??=[];draft.answer[el.dataset.blank]=el.value}
 else if(el.id==='code')draft.answer=el.value
 else if(el.id==='note')S.notes[key()]=el.value
 else return
 save(360)
})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]');if(!b||b.disabled)return
 const [act,id]=b.dataset.act.split(':')
 if(act==='close'){dlg.close();if(C)$('[data-act="note"]').classList.toggle('active',!!S.notes[key()]);return}
 if(act==='path'){modal('本轮课程',sidebar());return}
 if(act==='history')return showHistory()
 if(act==='detail')return detail(S.log.find(e=>e.id===id))
 if(act==='courses')return courses()
 if(act==='deck'){dlg.close();load(id);return}
 if(act==='jump'){
 const [d,c]=id.split('/')
 if(!card(getDeck(d),c))return toast('原卡片已归档')
 load(d);let i=T.queue.indexOf(c);if(i<0)i=T.queue.push(c)-1;go(i);return
 }
 if(act==='restart'){modal('重新学习本课','<p>保留历史作答和笔记。本轮草稿与断点将重置。</p>'+btn('confirm','确认重学','primary'));return}
 if(act==='confirm'){T=S.sessions[D.id]=fresh(D);go(0);return}
 if(act==='review')return review()
 if(act==='due'){
 const ids=D.cards.filter(c=>due(D,c)).map(c=>c.id)
 if(!ids.length)return toast('暂无到期题')
 const indices=ids.map(id=>{const i=T.queue.findIndex((x,j)=>x===id&&!T.done[j]);return i>=0?i:T.queue.push(id)-1})
 go(Math.min(...indices));return
 }
 if(act==='dark'||act==='focus'){S[act]=!S[act];const i=step;render();step=i;if(C?.steps)drawStep();save();return}
 if(act==='go')return go(+id)
 if(act==='prev')return go(T.pos-1)
 if(act==='star'){
 if(S.stars.includes(key()))S.stars=S.stars.filter(k=>k!==key());else S.stars.push(key())
 b.classList.toggle('active',S.stars.includes(key()));save();toast(S.stars.includes(key())?'已收藏到学习记录':'已取消收藏');return
 }
 if(act==='note'){modal('这张卡的笔记','<p>自动保存，代理可以在学习记录里看到你的疑问。</p><textarea id="note" rows="6" placeholder="哪里没想通？">'+esc(S.notes[key()])+'</textarea>');$('#note').focus();return}
 if(act==='scratch'){modal('草稿纸','<div id="scratch"></div><small>随当前卡片保存，可随时回来继续画。</small>',true);mountBoard($('#scratch'),'scratch');return}
 if(act==='left'||act==='right'){step+=act==='left'?-1:1;drawStep();return}
 if(act==='hint'){draft.hint=true;render();save();$('.tip:last-of-type')?.scrollIntoView({block:'nearest'});return}
 if(act==='opt'&&!A){
 const v=draft.answer||[]
 draft.answer=C.type==='single'?+id:v.includes(+id)?v.filter(x=>x!==+id):v.concat(+id)
 $$('.option').forEach((el,i)=>{const yes=[draft.answer].flat().includes(i);el.classList.toggle('chosen',yes);el.setAttribute('aria-pressed',yes);el.querySelector('svg')?.remove();if(yes)el.insertAdjacentHTML('beforeend',icon('CircleCheck'))})
 save(120);return
 }
 if(act==='next')return submit()
 if(act==='rate'){dlg.close();record(pendingAnswer,id==='ai'?null:+id,'self');return}
 if(act==='export'){
 const a=document.createElement('a');a.download='shifen-'+Date.now()+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return
 }
 if(act==='handoff'){
 const t='请按 AGENTS.md 接着教我「'+subject(D.subject).name+'」。'+(local?'先导入我提供的进度 JSON。':'')+'读取 '+D.id+' 的新作答，批改待评题，解释关键失分，更新 PROGRESS.md 和覆盖表，按考情生成下一轮并校验。'
 try{await navigator.clipboard.writeText(t);dlg.close();toast('已复制，粘贴到编程代理继续')}catch{modal('复制到编程代理','<textarea readonly rows="6">'+esc(t)+'</textarea>')}
 }
})
document.addEventListener('keydown',e=>{
 if(e.isComposing||dlg.open||!C||e.altKey||e.metaKey||e.ctrlKey||e.target.matches('input,textarea,video,audio'))return
 if(e.key==='Enter'&&!e.target.closest('button')){e.preventDefault();submit()}
 if(e.key==='ArrowLeft')go(T.pos-1)
 if(e.key==='ArrowRight'&&A)go(T.pos+1)
 if(/^[1-9]$/.test(e.key))$('.option:nth-child('+e.key+')')?.click()
})
function historyReplace(){window.history.replaceState(null,'',location.pathname)}
async function init(){
 try{
 if(local){B=window.offlineBook;S=JSON.parse(localStorage.getItem(pathKey)||'null')}
 else{const response=await fetch('/api/open');B=await response.json();if(B.error)throw Error(B.error);S=B.state;openKey=B.key}
 S??={v:1,rev:0,log:[],sessions:{},stars:[],notes:{}}
 const first=B.decks.find(d=>!d.demo&&d.subject===B.config.defaultSubject)||B.decks[0]
 const requested=getDeck(params.get('deck'))
 load(requested?.id||(getDeck(S.active)?.demo&&!first.demo?first.id:S.active||first.id),false)
 if(requested&&!local)historyReplace()
 }catch(e){$('article').innerHTML='<h2>暂时无法载入</h2><p>'+esc(e.message)+'</p>请运行 node study.mjs check 检查课包，再用 node study.mjs 启动。'}
}
init()
