import {readFileSync} from 'node:fs'
import {remoteDatabase} from '../lib/remote-sqlite.mjs'

const db=remoteDatabase({url:process.env.TURSO_DATABASE_URL,authToken:process.env.TURSO_AUTH_TOKEN})
const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' LIMIT 1").bind().all()
if(tables.results.length)throw new Error('데이터가 있는 데이터베이스입니다. 자동 초기화를 중단합니다.')
const names=['0000_contro.sql','0001_profiles.sql','0002_community.sql','0003_activity.sql','0004_world.sql','0005_world_access.sql','0006_poll_privacy.sql','0007_rate_limits.sql','0008_reports.sql']
const statements=names.flatMap(name=>readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))
await db.batch(statements.map(sql=>db.prepare(sql).bind()))
console.log('빈 데이터베이스에 CONTRO 스키마를 생성했습니다.')
