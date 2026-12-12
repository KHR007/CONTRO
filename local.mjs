import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {assets} from './build.mjs'
import {handle} from './api.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('data',{recursive:true})
const db=new DatabaseSync(process.env.CONTRO_DB||'data/contro.sqlite')
db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL')
if(!db.prepare('PRAGMA user_version').get().user_version){
 db.exec('BEGIN');try{db.exec(readFileSync('drizzle/0000_contro.sql','utf8'));db.exec('PRAGMA user_version=1; COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===1){
 db.exec('BEGIN IMMEDIATE')
 try{
  if(db.prepare('PRAGMA user_version').get().user_version===1){
   db.exec(readFileSync('drizzle/0001_profiles.sql','utf8'))
   db.exec('PRAGMA user_version=2')
  }
  db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===2){
 db.exec('BEGIN IMMEDIATE')
 try{
  if(db.prepare('PRAGMA user_version').get().user_version===2){
   db.exec(readFileSync('drizzle/0002_community.sql','utf8'));db.exec('PRAGMA user_version=3')
  }
  db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===3){
 db.exec('BEGIN IMMEDIATE')
 try{if(db.prepare('PRAGMA user_version').get().user_version===3){db.exec(readFileSync('drizzle/0003_activity.sql','utf8'));db.exec('PRAGMA user_version=4')}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===4){
 db.exec('BEGIN IMMEDIATE');try{if(db.prepare('PRAGMA user_version').get().user_version===4){db.exec(readFileSync('drizzle/0004_world.sql','utf8'));db.exec('PRAGMA user_version=5')}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===5){
 db.exec('BEGIN IMMEDIATE');try{if(db.prepare('PRAGMA user_version').get().user_version===5){db.exec(readFileSync('drizzle/0005_world_access.sql','utf8'));db.exec('PRAGMA user_version=6')}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===6){
 db.exec('BEGIN IMMEDIATE');try{if(db.prepare('PRAGMA user_version').get().user_version===6){db.exec(readFileSync('drizzle/0006_poll_privacy.sql','utf8'));db.exec('PRAGMA user_version=7')}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===7){
 db.exec('BEGIN IMMEDIATE');try{if(db.prepare('PRAGMA user_version').get().user_version===7){db.exec(readFileSync('drizzle/0007_rate_limits.sql','utf8'));db.exec('PRAGMA user_version=8')}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
if(db.prepare('PRAGMA user_version').get().user_version===8){
 db.exec('BEGIN IMMEDIATE');try{if(db.prepare('PRAGMA user_version').get().user_version===8){db.exec(readFileSync('drizzle/0008_reports.sql','utf8'));db.exec('PRAGMA user_version=9')}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
const binding={prepare(sql){return {bind(...args){const st=db.prepare(sql);return {run:()=>st.run(...args),first:()=>st.get(...args)??null,all:()=>({results:st.all(...args)})}}}},batch(stmts){db.exec('BEGIN IMMEDIATE');try{const rows=stmts.map(s=>s.run());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}}
const files=assets(), port=Number(process.env.CONTRO_PORT||8765),host='127.0.0.1'
createServer(async(req,res)=>{try{
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1950000){res.writeHead(413).end();return}chunks.push(chunk)}
 const request=new Request('http://'+host+':'+port+req.url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})})
 const result=await handle(request,binding,files);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))
 }catch{res.writeHead(500).end()}
}).listen(port,host,()=>console.log('CONTRO http://'+host+':'+port))
