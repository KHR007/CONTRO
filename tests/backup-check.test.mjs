import {DatabaseSync,backup} from 'node:sqlite'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {checkBackup} from '../scripts/check-backup.mjs'

const dir=mkdtempSync(join(tmpdir(),'contro-backup-test-')),path=join(dir,'snapshot.sqlite'),db=new DatabaseSync(':memory:')
try{
 for(const f of ['0000_contro.sql','0001_profiles.sql','0002_community.sql','0003_activity.sql','0004_world.sql','0005_world_access.sql','0006_poll_privacy.sql','0007_rate_limits.sql'])db.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'))
 db.prepare("INSERT INTO users(login,nick) VALUES('backup-test','backup-test')").run()
 await backup(db,path)
 assert.deepEqual(checkBackup(path),{integrity:'ok',tables:13,foreignKeyErrors:0})
 const empty=join(dir,'empty.sqlite');new DatabaseSync(empty).close();assert.throws(()=>checkBackup(empty),/테이블/)
 console.log('PASS: backup integrity, schema validation and invalid-backup rejection')
}finally{db.close();rmSync(dir,{recursive:true,force:true})}
