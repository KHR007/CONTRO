import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {remoteDatabase} from '../lib/remote-sqlite.mjs'
import {handle} from '../api.mjs'

const sqlite=new DatabaseSync(':memory:')
const unbox=v=>v.type==='null'?null:v.type==='integer'?Number(v.value):v.value
const box=v=>v===null?{type:'null'}:typeof v==='number'?{type:Number.isInteger(v)?'integer':'float',value:Number.isInteger(v)?String(v):v}:{type:'text',value:v}
let began=false
async function fakeFetch(url,options){
 const request=JSON.parse(options.body),batch=request.requests[0].batch,results=[],errors=[]
 for(const [i,step] of batch.steps.entries()){
  if(step.condition&&!results[step.condition.step]){results.push(null);errors.push(null);continue}
  try{
   const s=sqlite.prepare(step.stmt.sql),data=s.all(...(step.stmt.args||[]).map(unbox)),cols=s.columns().map(c=>({name:c.name,decltype:null}))
   if(/^BEGIN/i.test(step.stmt.sql))began=true;if(/^COMMIT/i.test(step.stmt.sql))began=false
   results.push({cols,rows:data.map(r=>cols.map(c=>box(r[c.name]))),affected_row_count:0});errors.push(null)
  }catch(e){results.push(null);errors.push({message:e.message})}
 }
 if(began){sqlite.exec('ROLLBACK');began=false}
 return Response.json({baton:null,results:[{type:'ok',response:{type:'batch',result:{step_results:results,step_errors:errors}}},{type:'ok',response:{type:'close'}}]})
}
const db=remoteDatabase({url:'libsql://example.turso.io',authToken:'test',fetcher:fakeFetch})
const migrations=['0000_contro.sql','0001_profiles.sql','0002_community.sql','0003_activity.sql','0004_world.sql','0005_world_access.sql','0006_poll_privacy.sql'].flatMap(f=>readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))
await db.batch(migrations.map(sql=>db.prepare(sql).bind()))
assert.equal((await db.prepare('PRAGMA foreign_keys').bind().first()).foreign_keys,1)
await assert.rejects(db.batch([db.prepare("INSERT INTO users(login,nick) VALUES('rollback-user','rollback-nick')").bind(),db.prepare('INSERT INTO missing_table VALUES(1)').bind()]))
assert.equal(await db.prepare("SELECT id FROM users WHERE login='rollback-user'").bind().first(),null)
async function call(path,data,cookie=''){
 const request=new Request('https://contro.example/api/'+path,{method:data?'POST':'GET',headers:{...(data?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{})},...(data?{body:JSON.stringify(data)}:{})})
 const response=await handle(request,db,{}),body=await response.json();assert(response.ok,JSON.stringify(body));return {response,body}
}
const guest=await call('guest',{}),cookie=guest.response.headers.get('set-cookie').split(';')[0]
const created=await call('create',{title:'테스트 주제',body:'테스트 본문',cats:['기타'],kind:'poll',choices:['하나','둘']},cookie)
await call('vote',{id:created.body.id,choice:0,public:true},cookie)
await call('comment',{id:created.body.id,body:'테스트 댓글'},cookie)
const detail=await call('post?id='+created.body.id,undefined,cookie)
assert.equal(detail.body.comments.length,1);assert.equal(detail.body.counts[0].n,1)
await call('delete',{id:created.body.id},cookie)
assert.equal((await db.prepare('SELECT COUNT(*) n FROM comments').bind().first()).n,0)
assert.equal((await db.prepare('SELECT COUNT(*) n FROM ballots').bind().first()).n,0)
const signup=await call('join',{login:'sampleuser',nick:'샘플사용자',password:'example-password'})
const account=signup.response.headers.get('set-cookie').split(';')[0]
const profile=await call('profile',undefined,account);assert.equal(profile.body.me.nick,'샘플사용자')
const board={labels:['S','A','B'],items:[{name:'하나'},{name:'둘'},{name:'셋'},{name:'넷'}],order:[[0],[1],[2,3]]}
const tier=await call('create',{title:'티어 시험',body:'내용',cats:['기타'],kind:'tier',board,openTemplate:true},account)
await call('rank',{id:tier.body.id,order:[[2],[1],[0,3]]},account)
assert.equal((await call('template?id='+tier.body.id,undefined,account)).body.board.items.length,4)
const world=await call('create',{title:'월드컵 시험',body:'내용',cats:['기타'],kind:'world',board,openTemplate:true},account)
await call('world-result',{id:world.body.id,winner:2},account)
assert.equal((await call('world-results?id='+world.body.id,undefined,account)).body[0].winner,2)
console.log('PASS: migrations, transaction rollback, foreign keys, account, guest, poll, comments, tier, templates, world cup and cascading delete')
