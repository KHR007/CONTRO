import {readFileSync} from 'node:fs'
import {remoteDatabase} from '../lib/remote-sqlite.mjs'

const db=remoteDatabase({url:process.env.TURSO_DATABASE_URL,authToken:process.env.TURSO_AUTH_TOKEN})
const existing=await db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name IN ('users','posts','sessions')").bind().first()
if(existing?.n!==3)throw new Error('기존 CONTRO 데이터베이스가 아닙니다. 변경하지 않았습니다.')
const statements=readFileSync(new URL('../drizzle/0007_rate_limits.sql',import.meta.url),'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean)
await db.batch(statements.map(sql=>db.prepare(sql).bind()))
const table=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='rate_limits'").bind().first()
if(!table)throw new Error('보호 설정을 확인하지 못했습니다.')
console.log('기존 데이터는 유지하고 요청 제한용 테이블을 준비했습니다.')
