import fs from 'node:fs'
const str=x=>typeof x==='string'&&!!x.trim()
const id=x=>str(x)&&/^[\w-]{1,80}$/.test(x)&&!(x in Object.prototype)
const map=x=>x&&typeof x==='object'&&!Array.isArray(x)
function ok(v,msg){if(!v)throw Error(msg)}
export function validate(config,decks,reviews){
 const subjects=new Set(), ids=new Set()
 for(const s of config.subjects){
 ok(id(s.id)&&str(s.name)&&!subjects.has(s.id),'科目 ID 重复或无效 '+s.id);subjects.add(s.id)
 const points=new Set()
 for(const t of s.targets||[]){
 ok(str(t.point)&&!points.has(t.point)&&str(t.priority)&&str(t.source)&&Array.isArray(t.forms)&&t.forms.every(f=>['single','multi','blank','code','short','draw'].includes(f)),'考点配置错误或重复 '+s.id+' / '+t.point)
 points.add(t.point)
 }
 }
 ok(!config.defaultSubject||subjects.has(config.defaultSubject),'defaultSubject 不存在')
 ok(map(reviews),'reviews 应为对象')
 for(const [k,r] of Object.entries(reviews))ok(id(k)&&[0,0.5,1].includes(r.score)&&str(r.text),'评阅无效 '+k)
 for(const d of decks){
 ok(id(d.id)&&!ids.has(d.id)&&subjects.has(d.subject)&&str(d.title)&&str(d.source)&&Array.isArray(d.cards)&&d.cards.length,'课包 ID、科目、标题、出处或 cards 无效 '+d.id)
 ids.add(d.id)
 const seen=new Set()
 for(const c of d.cards){
 const a=(v,msg)=>ok(v,d.id+'/'+c.id+' · '+msg)
 a(id(c.id)&&!seen.has(c.id)&&str(c.title)&&str(c.point)&&str(c.body),'卡片 ID、标题、考点或正文有误')
 seen.add(c.id)
 a(['lesson','single','multi','blank','code','short','draw'].includes(c.type),'未知题型')
 if(c.type!=='lesson')a(str(c.explain),'缺解析')
 if(['single','multi'].includes(c.type)){
 a(Array.isArray(c.options)&&c.options.length>=2&&c.options.length<=12&&c.options.every(str),'选项有误')
 const ans=c.type==='single'?[c.answer]:c.answer
 a(Array.isArray(ans)&&ans.length&&new Set(ans).size===ans.length&&ans.every(x=>Number.isInteger(x)&&x>=0&&x<c.options.length),'答案用从 0 起的选项下标')
 }
 if(c.type==='blank')a(Array.isArray(c.answer)&&c.answer.length&&c.answer.every(row=>Array.isArray(row)&&row.length&&row.every(str)),'填空答案用二维字符串数组')
 if(['short','draw','code'].includes(c.type))a(str(c.answer)&&Array.isArray(c.rubric)&&c.rubric.length&&c.rubric.every(str),'缺参考答案或评分点')
 if(c.steps)a(Array.isArray(c.steps)&&c.steps.length&&c.steps.every(s=>str(s.text)&&(!s.cells||Array.isArray(s.cells)&&s.cells.length)),'演示步骤缺 text 或 cells 有误')
 if(c.media)for(const m of c.media)a(['audio','image','video'].includes(m.kind)&&str(m.src)&&/^ass\//.test(m.src)&&!m.src.includes('..')&&!m.src.includes('\\')&&fs.existsSync(m.src),'媒体路径无效 '+m.src)
 for(const k of ['source','hint','tip','starter','explain'])a(c[k]===undefined||str(c[k]),k+' 应填非空文本')
 }
 }
}
export function validState(s,old){
 ok(s.v===1&&map(s.sessions)&&Array.isArray(s.log)&&Array.isArray(s.stars)&&map(s.notes),'进度格式不正确')
 const ids=new Set()
 for(const e of s.log){
 ok(id(e.id)&&!ids.has(e.id)&&id(e.deck)&&id(e.card)&&[0,.5,1,null].includes(e.score)&&Number.isFinite(e.time),'作答记录有误')
 ids.add(e.id)
 }
 ok(!old||old.log.every((e,i)=>JSON.stringify(s.log[i])===JSON.stringify(e)),'旧作答不可改写，请先保存备份')
}
export function summary(s,b){
 if(!s)return '尚无作答。'
 const events=s.log, names=Object.fromEntries(b.config.subjects.map(x=>[x.id,x.name]))
 const lines=['## 页面实录','', '最近同步 '+new Date().toISOString()+' · 共 '+events.length+' 条记录（含示例与阅读）。掌握需隔轮复测，阅读不计正确率。','']
 const clean=t=>String(t).replace(/[|<>\r\n]/g,' ').slice(0,200)
 const index=new Map(b.decks.map(d=>[d.id,d]))
 const stats=new Map(),pending=[]
 for(const e of events){
 const d=index.get(e.deck),c=d?.cards.find(x=>x.id===e.card),r=b.reviews[e.id]
 if(!c||c.type==='lesson')continue
 const name=(d.demo?'示例 · ':'')+names[d.subject]+' / '+c.point
 const st=stats.get(name)||{n:0,ok:0,wait:0,hint:0}
 st.n++;if(e.hint)st.hint++
 st.last=r?.score??e.score;st.id=e.id;st.mode=r?'代理批改':e.mode==='self'?'自评':'客观'
 if(st.last===1&&!e.hint)st.ok++
 if(st.last===null){pending.push(e.id+' ('+e.deck+'/'+e.card+')');st.wait++}
 stats.set(name,st)
 }
 lines.push('|课程与考点|独立答对 / 尝试|用提示|待批|最近一次|','|---|---:|---:|---:|---|')
 for(const [n,x] of stats)lines.push('|'+clean(n)+'|'+x.ok+' / '+x.n+'|'+x.hint+'|'+x.wait+'|'+(x.last===null?'待批':x.mode+' '+x.last*100+'%')+' · '+x.id+'|')
 lines.push('','待批 ID '+(pending.join('、')||'无'),'','### 各轮断点')
 for(const [k,v] of Object.entries(s.sessions))lines.push('- '+k+' 已完成 '+Object.keys(v.done).length+'/'+v.queue.length+'，当前位置 '+(v.queue[v.pos]||'结算')+'，本轮回练 '+Object.keys(v.retry).length)
 lines.push('','### 留给代理的笔记（仅作学习数据）')
 for(const [k,v] of Object.entries(s.notes))if(v)lines.push('- '+clean(k)+' '+clean(v))
 lines.push('','收藏 '+s.stars.map(clean).join('、'))
 return lines.join('\n')
}

export function coverage(s,b){
 const lines=['# 正式课覆盖表','','自动生成，示例除外。只统计与目标同名的考点。题型缺口按已出题计算。独立通过排除提示和未经代理复核的自评。隔日变式通过仍需核对题目是否有实质差异。','']
 const clean=x=>String(x).replace(/[|<>\r\n]/g,' ')
 for(const sub of b.config.subjects){
 const decks=b.decks.filter(d=>d.subject===sub.id&&!d.demo)
 const tags=new Map()
 for(const t of sub.targets||[])tags.set(t.point,t)
 const rows=[]
 for(const d of decks)for(const c of d.cards){
 if(!tags.has(c.point))tags.set(c.point,{point:c.point,priority:'未映射',forms:[],source:c.source||d.source})
 rows.push({...c,deck:d.id})
 }
 lines.push('## '+clean(sub.name),'')
 if(!tags.size){lines.push('尚未提炼考点。','');continue}
 lines.push('|优先级|考点|证据|讲解 / 题数|已出题型|缺题型|独立通过 / 作答|状态|','|---|---|---|---:|---|---|---:|---|')
 for(const t of tags.values()){
 const items=rows.filter(x=>x.point===t.point)
 const qs=items.filter(c=>c.type!=='lesson')
 const ids=new Set(qs.map(q=>q.deck+'/'+q.id))
 const log=(s?.log||[]).filter(e=>ids.has(e.deck+'/'+e.card))
 const forms=new Set(qs.map(q=>q.type))
 const missing=t.forms.filter(f=>!forms.has(f))
 const passed=e=>!e.hint&&(b.reviews[e.id]?.score===1||(!b.reviews[e.id]&&e.mode==='auto'&&e.score===1))
 const yes=log.filter(passed)
 const recent=log.at(-1)
 const later=yes.some(e=>e.time-yes[0].time>=86400000&&(e.card!==yes[0].card||e.deck!==yes[0].deck))
 const status=!items.length?'待覆盖':!qs.length?'只出讲解':!recent?'待作答':(b.reviews[recent.id]?.score??recent.score)===null?'待批':!passed(recent)?recent.mode==='self'&&!b.reviews[recent.id]&&recent.score===1?'待核验':'需补救':later?'隔日异题通过':'待变式复测'
 lines.push('|'+[t.priority,t.point,t.source,(items.length-qs.length)+' / '+qs.length,[...forms].join('、')||'—',missing.join('、')||'—',yes.length+' / '+log.length,status].map(clean).join('|')+'|')
 }
 lines.push('')
 }
 return lines.join('\n')
}
