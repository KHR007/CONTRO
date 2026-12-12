import {DatabaseSync} from 'node:sqlite'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export function checkBackup(path){
 if(!path)throw new Error('검사할 SQLite 백업 파일 경로가 필요합니다.')
 const db=new DatabaseSync(resolve(path),{readOnly:true})
 try{
  const integrity=db.prepare('PRAGMA integrity_check').all()
  if(integrity.length!==1||Object.values(integrity[0])[0]!=='ok')throw new Error('백업 파일 무결성 검사에 실패했습니다.')
  const names=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name))
  const required=['users','sessions','posts','ballots','history','reactions','comments','comment_reactions','rankings','drafts','activity_log','world_results','world_access']
  const missing=required.filter(name=>!names.has(name));if(missing.length)throw new Error('CONTRO 백업에서 필요한 테이블을 찾지 못했습니다: '+missing.join(', '))
  const foreignKeys=db.prepare('PRAGMA foreign_key_check').all()
  if(foreignKeys.length)throw new Error('백업의 데이터 관계 오류가 '+foreignKeys.length+'개 발견되었습니다.')
  return {integrity:'ok',tables:required.length,foreignKeyErrors:0}
 }finally{db.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{console.log(JSON.stringify(checkBackup(process.argv[2])))}catch(e){console.error(e.message);process.exitCode=1}
}
