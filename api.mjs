const categories = ['일상','스포츠','정치','연애','방송·연예인','인터넷방송','취업·직장','음식·요리','게임','과학·기술','문화','시험·교육','여행','역사','음악','영화·애니·드라마','음모론','재테크','종교','기타']
const err=(msg,status=400)=>{throw Object.assign(new Error(msg),{status})}
function clean(v,max,min=1){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)err('입력 길이를 확인해 주세요.');return v.trim()}
const canonicalCategory=v=>v==='음식'?'음식·요리':v==='영화'?'영화·애니·드라마':v==='시험'?'시험·교육':v==='직장'?'취업·직장':v==='문화·기술'?'과학·기술':v==='방송'?'방송·연예인':v
function tags(values){
 if(!Array.isArray(values)||values.length>40)err('관심 분야는 40개까지 입력할 수 있습니다.')
 return [...new Set(values.map(v=>canonicalCategory(clean(v,40))))]
}
function media(value){
 if(!value)return null
 if(typeof value!=='string'||!(/^(data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*|https:\/\/[^\s]+)$/i.test(value)))err('지원하지 않는 이미지입니다.')
 return value
}
function clipData(value){
 if(!value)return null
 if(typeof value!=='object'||typeof value.id!=='string'||!/^[a-zA-Z0-9_-]{11}$/.test(value.id))err('YouTube 주소를 확인하세요.')
 const start=Number(value.start||0),end=value.end==null||value.end===''?null:Number(value.end)
 if(!Number.isInteger(start)||start<0||start>86400||(end!==null&&(!Number.isInteger(end)||end<=start||end>86400)))err('동영상 시작·종료 시간을 확인하세요.')
 return {id:value.id,start,end}
}
function boardData(raw){
 if(!raw||!Array.isArray(raw.labels)||!Array.isArray(raw.items)||!Array.isArray(raw.order)||raw.labels.length<1||raw.labels.length>12||raw.order.length!==raw.labels.length||raw.items.length<2||raw.items.length>100)err('등급은 1~12개, 항목은 2~100개를 입력하세요.')
 const labels=raw.labels.map(v=>clean(v,24))
 const items=raw.items.map(v=>({name:clean(v.name??'',80,(v.image||v.video)?0:1),image:media(v.image),video:clipData(v.video),source:typeof v.source==='string'&&v.source.startsWith('https://')?v.source:null}))
 const flat=raw.order.flat()
 if(!raw.order.every(Array.isArray)||flat.some(i=>!Number.isInteger(i)||i<0||i>=items.length)||flat.length!==new Set(flat).size)err('항목 배치를 확인하세요.')
 return {labels,items,order:raw.order}
}
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)))
const bytes=s=>new TextEncoder().encode(s)
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',bytes(s)))
async function derive(p,s,iterations=100000){const key=await crypto.subtle.importKey('raw',bytes(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(s),iterations},key,256))}
const passwordIterations=600000
const hashPassword=async(p,s)=>'pbkdf2-sha256$'+passwordIterations+'$'+await derive(p,s,passwordIterations)
async function verifyPassword(p,s,stored){
 if(typeof stored!=='string'||typeof s!=='string')return false
 const match=/^pbkdf2-sha256\$(\d+)\$([0-9a-f]{64})$/.exec(stored)
 if(!match&&!/^[0-9a-f]{64}$/.test(stored))return false
 const rounds=match?Number(match[1]):100000;if(!Number.isSafeInteger(rounds)||rounds<100000||rounds>1000000)return false
 const expected=match?match[2]:stored,actual=await derive(p,s,rounds)
 let difference=0;for(let i=0;i<expected.length;i++)difference|=expected.charCodeAt(i)^actual.charCodeAt(i)
 return difference===0
}
const deletedActivitySQL="action IN ('댓글 삭제','게시글 삭제','티어리스트 삭제','이상형월드컵 삭제','티어리스트 참여 삭제','투표 취소','추천 취소','댓글 반응 취소')"
const json=(v,headers={})=>Response.json(v,{headers:{'cache-control':'no-store',...headers}})
export async function api(req,db){
 const url=new URL(req.url),path=url.pathname.slice(5),q=(sql,...args)=>db.prepare(sql).bind(...args)
 const all=async(sql,...args)=>(await q(sql,...args).all()).results
 const first=(sql,...args)=>q(sql,...args).first()
 const run=(sql,...args)=>q(sql,...args).run()
 const token=(req.headers.get('cookie')||'').match(/(?:^|;\s*)contro_sid=([0-9a-f]{64})(?:;|$)/)?.[1]||''
 const now=Math.floor(Date.now()/1000)
 const me=token?await first('SELECT u.id,login,nick FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND s.expires>?',await digest(token),now):null
 const guestToken=(req.headers.get('cookie')||'').match(/(?:^|;\s*)contro_guest=([0-9a-f]{64})(?:;|$)/)?.[1]
 const guest=!me&&guestToken?await first('SELECT id FROM users WHERE guest_key=?',await digest(guestToken)):null
 const uid=me?.id||guest?.id||0
 const account=()=>{if(!me)err('로그인이 필요합니다.',401)}
 const cookie=(s,ttl)=>'contro_sid='+s+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+ttl+(url.protocol==='https:'?'; Secure':'')
 const session=async(id)=>{const key=random(32);await run('INSERT INTO sessions VALUES(?,?,?)',await digest(key),id,now+2592000);return json({ok:true},{'set-cookie':cookie(key,2592000)})}
 async function access(row){
  if(!row||row.kind!=='world')return true
  const spec=JSON.parse(row.content||'{}').worldAccess||{visibility:'public'}
  if(spec.visibility==='public'||(uid&&row.uid===uid))return true
  if(spec.visibility==='private')return false
  return !!(uid&&spec.hash&&await first('SELECT 1 FROM world_access WHERE pid=? AND uid=? AND secret_hash=?',row.id,uid,spec.hash))
 }
 async function protectedPost(id){
  const row=await first('SELECT id,uid,kind,content FROM posts WHERE id=?',id)
  if(!row)err('게시글을 찾을 수 없습니다.',404)
  if(!await access(row)){
   const mode=JSON.parse(row.content||'{}').worldAccess?.visibility
   const e=new Error(mode==='friends'?'비밀번호를 입력해 주세요.':'비공개 월드컵입니다.');e.status=mode==='friends'?423:403;e.locked=mode==='friends';throw e
  }
  return row
 }
 const base='SELECT p.id,p.uid,p.kind,p.cat,p.cats,p.interests,p.views,p.created,p.title,p.body,p.choices,json_extract(p.content,\'$.worldAccess.visibility\') worldVisibility,json_extract(p.content,\'$.openTemplate\') openTemplate,length(COALESCE(json_extract(p.content,\'$.thumbnail\'),json_extract(p.content,\'$.images[0]\'),json_extract(p.content,\'$.board.items[0].image\'),json_extract(p.content,\'$.pollImages[0]\')))>0 has_thumb,CASE WHEN u.guest_key IS NOT NULL THEN \'익명\' ELSE COALESCE(u.nick,\'CONTRO 편집부\') END author,CASE WHEN length(u.photo)>0 THEN u.id END avatar,(SELECT COUNT(*) FROM ballots WHERE pid=p.id) votes,(SELECT COUNT(*) FROM comments WHERE pid=p.id) comments,(SELECT COUNT(*) FROM reactions WHERE pid=p.id AND val=1) up,(SELECT COUNT(*) FROM reactions WHERE pid=p.id AND val=-1) down FROM posts p LEFT JOIN users u ON u.id=p.uid '
 const post=({uid:authorId,...row})=>({...row,cat:canonicalCategory(row.cat),cats:[...new Set((row.cats?JSON.parse(row.cats):[row.cat]).map(canonicalCategory))],interests:JSON.parse(row.interests),choices:JSON.parse(row.choices),mine:uid!==0&&authorId===uid})
 if(req.method==='GET'){
  if(path==='feed'){
   const rawPosts=await all(base+"WHERE p.kind<>'world' OR COALESCE(json_extract(p.content,'$.worldAccess.visibility'),'public')<>'private' OR p.uid=? ORDER BY p.created DESC,p.id DESC",uid)
   const posts=rawPosts.map(post).map(row=>row.kind==='world'&&row.worldVisibility==='friends'&&!row.mine?{...row,body:'',choices:[],has_thumb:0}:row)
   const stored=uid?await first('SELECT details FROM users WHERE id=?',uid):null
   const favorites=stored?[...new Set((JSON.parse(stored.details).interests||[]).map(canonicalCategory))]:[]
   const allCategories=[...new Set([...categories,...posts.flatMap(p=>p.cats),...favorites])]
   // Aggregate preferences without exposing individual users, merging old category names.
   const interested=await all(`SELECT CASE j.value WHEN '음식' THEN '음식·요리' WHEN '영화' THEN '영화·애니·드라마' WHEN '시험' THEN '시험·교육' WHEN '직장' THEN '취업·직장' WHEN '문화·기술' THEN '과학·기술' WHEN '방송' THEN '방송·연예인' ELSE j.value END category,COUNT(DISTINCT u.id) n FROM users u,json_each(CASE WHEN json_valid(u.details) THEN u.details ELSE '{}' END,'$.interests') j WHERE j.type='text' GROUP BY category`)
   const activeComments=await all('SELECT pid,COUNT(*) n FROM comments WHERE deleted=0 GROUP BY pid')
   const scores=new Map(allCategories.map(c=>[c,0])),commentCounts=new Map(activeComments.map(r=>[r.pid,r.n]))
   for(const row of interested)if(scores.has(row.category))scores.set(row.category,scores.get(row.category)+10*row.n)
   // Only ordinary posts belong to category boards; each selected category receives its activity.
   for(const p of posts)if(p.kind==='text'||p.kind==='poll')for(const c of p.cats)scores.set(c,(scores.get(c)||0)+p.views+3*(commentCounts.get(p.id)||0)+5*p.votes+2*p.up)
   const boardOrder=[...allCategories].sort((a,b)=>scores.get(b)-scores.get(a))
   return json({me,guest:!!guest,favorites,categories:allCategories,boardOrder,posts})
  }
  if(path==='template'){
   const row=await first("SELECT p.id,p.title,p.body,p.cat,p.cats,p.choices,p.content,CASE WHEN u.guest_key IS NULL THEN COALESCE(u.nick,'CONTRO 편집부') ELSE '익명' END author FROM posts p LEFT JOIN users u ON u.id=p.uid WHERE p.id=? AND p.kind IN ('tier','world') AND json_extract(p.content,'$.openTemplate')=1 AND (p.kind='tier' OR COALESCE(json_extract(p.content,'$.worldAccess.visibility'),'public')='public')",Number(url.searchParams.get('id')))
   if(!row)err('재사용이 허용된 티어리스트만 복사할 수 있습니다.',403)
   return json({title:row.title,body:row.body,cats:(row.cats?JSON.parse(row.cats):[row.cat]).map(canonicalCategory),choices:JSON.parse(row.choices),board:JSON.parse(row.content).board,templateSourceId:row.id,templateOrigin:{id:row.id,author:row.author}})
  }
  if(path==='activity'){account();return json(await all('SELECT a.id,a.post,a.title,a.action,a.created,p.id IS NOT NULL available FROM activity_log a LEFT JOIN posts p ON p.id=a.post WHERE a.uid=? ORDER BY a.created DESC,a.id DESC',uid).then(rows=>rows.map(row=>({...row,deletable:['댓글 삭제','게시글 삭제','티어리스트 삭제','이상형월드컵 삭제','티어리스트 참여 삭제','투표 취소','추천 취소','댓글 반응 취소'].includes(row.action)}))))}
  if(path==='my-rankings')return json(uid?await all('SELECT p.id,p.title FROM rankings r JOIN posts p ON r.pid=p.id WHERE r.uid=? ORDER BY r.rowid DESC',uid):[])
  if(path==='drafts')return json(uid?await all("SELECT id,kind,title,updated FROM drafts WHERE uid=? AND id NOT LIKE 'progress-%' ORDER BY updated DESC",uid):[])
  if(path==='progress'){const id=Number(url.searchParams.get('id'));const post=await protectedPost(id);if(!uid||!['tier','world'].includes(post.kind))return json({progress:null});const row=await first('SELECT payload FROM drafts WHERE id=? AND uid=?','progress-'+post.kind+'-'+uid+'-'+id,uid);return json({progress:row?JSON.parse(row.payload):null})}
  if(path==='world-results'){const id=Number(url.searchParams.get('id'));await protectedPost(id);return json(await all('SELECT winner,COUNT(*) n FROM world_results WHERE pid=? GROUP BY winner',id))}
  if(path==='draft'){
   const row=await first('SELECT payload FROM drafts WHERE uid=? AND id=?',uid,url.searchParams.get('id'))
   if(!row)err('임시저장 글을 찾을 수 없습니다.',404)
   return json(JSON.parse(row.payload))
  }
  if(path==='thumb'){
   await protectedPost(Number(url.searchParams.get('id')))
   const row=await first("SELECT COALESCE(json_extract(content,'$.thumbnail'),json_extract(content,'$.images[0]'),json_extract(content,'$.board.items[0].image'),json_extract(content,'$.pollImages[0]')) image FROM posts WHERE id=?",Number(url.searchParams.get('id')))
   if(!row?.image)err('썸네일이 없습니다.',404)
   if(row.image.startsWith('https://'))return Response.redirect(row.image,302)
   const [type,data]=row.image.split(',');return new Response(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),{headers:{'Content-Type':type.slice(5,-7),'X-Content-Type-Options':'nosniff'}})
  }
  if(path==='avatar'){
   const pic=await first("SELECT photo FROM users WHERE id=? AND photo<>''",Number(url.searchParams.get('id')))
   if(!pic)err('사진이 없습니다.',404)
   return new Response(Uint8Array.from(atob(pic.photo),c=>c.charCodeAt(0)),{headers:{'content-type':'image/jpeg','x-content-type-options':'nosniff','cache-control':'no-store'}})
  }
  if(path==='profile'){account();const info=await first('SELECT details,length(photo)>0 hasPhoto FROM users WHERE id=?',uid);return json({me:{...me,...JSON.parse(info.details),interests:[...new Set((JSON.parse(info.details).interests||[]).map(canonicalCategory))],avatar:info.hasPhoto?uid:null},history:await all('SELECT h.choice,h.created,p.title,p.choices,p.id FROM history h JOIN posts p ON p.id=h.pid WHERE h.uid=? ORDER BY h.id DESC LIMIT 100',uid)})}
  if(path==='post'){
   const id=Number(url.searchParams.get('id'))
   await protectedPost(id)
   if(url.searchParams.has('visit'))await run('UPDATE posts SET views=views+1 WHERE id=?',id)
   const raw=await first(base+'WHERE p.id=?',id);if(!raw)err('게시글을 찾을 수 없습니다.',404)
   const content=JSON.parse((await first('SELECT content FROM posts WHERE id=?',id)).content)
   const worldVisibility=content.worldAccess?.visibility||'public';delete content.worldAccess
   return json({post:{...post(raw),...content,worldVisibility},mine:await first('SELECT choice,public,selections FROM ballots WHERE pid=? AND uid=?',id,uid),counts:await all('SELECT CAST(j.value AS INTEGER) choice,count(*) n FROM ballots b,json_each(COALESCE(b.selections,json_array(b.choice))) j WHERE b.pid=? GROUP BY j.value',id),
    demographics:await all(`SELECT CAST(j.value AS INTEGER) choice,COUNT(CASE WHEN json_extract(u.details,'$.demographicConsent')=1 AND json_type(u.details,'$.age') IN ('integer','real') THEN 1 END) age_n,AVG(CASE WHEN json_extract(u.details,'$.demographicConsent')=1 AND json_type(u.details,'$.age') IN ('integer','real') THEN json_extract(u.details,'$.age') END) age_avg,COUNT(CASE WHEN json_extract(u.details,'$.demographicConsent')=1 AND json_extract(u.details,'$.gender') IN ('남성','여성','기타') THEN 1 END) gender_n,SUM(CASE WHEN json_extract(u.details,'$.demographicConsent')=1 AND json_extract(u.details,'$.gender')='남성' THEN 1 ELSE 0 END) male,SUM(CASE WHEN json_extract(u.details,'$.demographicConsent')=1 AND json_extract(u.details,'$.gender')='여성' THEN 1 ELSE 0 END) female,SUM(CASE WHEN json_extract(u.details,'$.demographicConsent')=1 AND json_extract(u.details,'$.gender')='기타' THEN 1 ELSE 0 END) other FROM ballots b JOIN users u ON u.id=b.uid,json_each(COALESCE(b.selections,json_array(b.choice))) j WHERE b.pid=? GROUP BY j.value`,id).then(rows=>rows.map(({age_n,age_avg,gender_n,male,female,other,...row})=>({...row,age_n,age_avg:age_n>=3?age_avg:null,gender_n,gender:gender_n>=3?{male,female,other}:null}))),
    days:await all('SELECT date(created) day,count(*) n FROM history WHERE pid=? GROUP BY day ORDER BY day DESC LIMIT 7',id),
    reaction:(await first('SELECT val FROM reactions WHERE pid=? AND uid=?',id,uid))?.val||0,
    comments:(await all('SELECT c.id,c.parent,c.body,c.created,c.deleted,CASE WHEN u.guest_key IS NULL THEN u.nick ELSE \'익명\' END nick,CASE WHEN length(u.photo)>0 THEN u.id END avatar,c.uid=? mine,(SELECT count(*) FROM comment_reactions v WHERE v.cid=c.id AND val=1) up,(SELECT count(*) FROM comment_reactions v WHERE v.cid=c.id AND val=-1) down,COALESCE((SELECT val FROM comment_reactions v WHERE v.cid=c.id AND v.uid=?),0) reaction,CASE WHEN b.public=1 THEN COALESCE(b.selections,json_array(b.choice)) END stance FROM comments c LEFT JOIN users u ON u.id=c.uid LEFT JOIN ballots b ON b.pid=c.pid AND b.uid=c.uid WHERE c.pid=? ORDER BY c.id',uid,uid,id)).map(c=>c.deleted?{id:c.id,parent:c.parent,deleted:1,body:'삭제된 댓글입니다.'}:c),
    rankings:await all('SELECT r.rowid result_id,CASE WHEN u.guest_key IS NULL THEN u.nick ELSE \'익명\' END nick,ranks,r.uid=? mine FROM rankings r JOIN users u ON u.id=r.uid WHERE r.pid=? ORDER BY nick',uid,id)})
  }
  err('주소를 확인해 주세요.',404)
 }
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||(req.headers.get('origin')&&req.headers.get('origin')!==url.origin))err('요청을 확인해 주세요.',403)
 const raw=await req.text();if(raw.length>(['create','edit','draft'].includes(path)?1900000:path==='profile'?146000:24000))err('내용이 너무 깁니다.')
 let d;try{d=JSON.parse(raw)}catch{err('입력 형식을 확인해 주세요.')}if(!d||typeof d!=='object')err('잘못된 요청입니다.')
 if(path==='guest'){
  if(uid)return json({ok:true})
  const key=random(32),hash=await digest(key)
  await run('INSERT INTO users(login,nick,guest_key) VALUES(?,?,?)','@guest:'+hash,'@guest:'+hash,hash)
  return json({ok:true},{'set-cookie':'contro_guest='+key+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000'+(url.protocol==='https:'?'; Secure':'')})
 }
 async function nicknameKey(nick,exclude=0){
  const normalize=s=>s.normalize('NFKC').trim().toLowerCase(),key=normalize(nick)
  if(!key||key==='익명'||key.startsWith('@guest:'))err('사용할 수 없는 닉네임입니다.')
  const legacy=await all('SELECT nick FROM users WHERE nick_key IS NULL AND guest_key IS NULL AND id<>?',exclude)
  if(legacy.some(row=>normalize(row.nick)===key))err('이미 사용 중인 닉네임입니다.',409)
  return key
 }
 if(path==='join'||path==='login'){
  const login=clean(d.login,32).toLowerCase(),pw=clean(d.password,128)
  if(path==='join'){
   if(!/^[a-z0-9_]{3,32}$/.test(login)||pw.length<8)err('아이디는 영문·숫자·밑줄 3자 이상, 비밀번호는 8자 이상이어야 합니다.')
   const salt=random(16),nick=clean(d.nick,24)
   const row=await first('INSERT INTO users(login,nick,salt,hash,nick_key) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id',login,nick,salt,await hashPassword(pw,salt),await nicknameKey(nick));if(!row)err('이미 사용 중인 아이디 또는 닉네임입니다.',409);return session(row.id)
  }
  const u=await first('SELECT * FROM users WHERE login=?',login)
  if(!u?.hash){await derive(pw,'00000000000000000000000000000000',passwordIterations);err('아이디 또는 비밀번호를 확인해 주세요.',401)}
  if(!await verifyPassword(pw,u.salt,u.hash))err('아이디 또는 비밀번호를 확인해 주세요.',401)
  if(!u.hash.startsWith('pbkdf2-sha256$'+passwordIterations+'$')){const salt=random(16);await run('UPDATE users SET salt=?,hash=? WHERE id=? AND hash=?',salt,await hashPassword(pw,salt),u.id,u.hash)}
  return session(u.id)
 }
 if(['profile','password','logout'].includes(path))account()
 if(!uid)err('익명 참여를 시작하려면 쿠키를 허용해 주세요.',401)
 if(path==='report'){
  const post=await protectedPost(Number(d.id)),cid=d.cid==null?null:Number(d.cid)
  if(cid!==null&&(!Number.isSafeInteger(cid)||cid<1||!await first('SELECT id FROM comments WHERE id=? AND pid=? AND deleted=0',cid,post.id)))err('신고할 댓글을 찾을 수 없습니다.',404)
  const reason=clean(d.reason,500,5)
  if(await first("SELECT id FROM reports WHERE post_id=? AND reporter_id=? AND COALESCE(comment_id,0)=COALESCE(?,0) AND status='접수'",post.id,uid,cid))err('이미 접수한 신고입니다.',409)
  await run('INSERT INTO reports(post_id,comment_id,reporter_id,reason) VALUES(?,?,?,?)',post.id,cid,uid,reason)
  return json({ok:true})
 }
 if(path==='logout'){await run('DELETE FROM sessions WHERE token=?',await digest(token));return json({ok:true},{'set-cookie':cookie('',0)})}
 if(path==='world-unlock'){
  const row=await first('SELECT id,kind,content FROM posts WHERE id=?',d.id)
  if(!row||row.kind!=='world')err('월드컵을 찾을 수 없습니다.',404)
  const spec=JSON.parse(row.content).worldAccess
  if(spec?.visibility!=='friends'||!spec.hash||await derive(clean(d.password,128),spec.salt)!==spec.hash)err('비밀번호를 확인해 주세요.',403)
  await run('INSERT INTO world_access(pid,uid,secret_hash) VALUES(?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET secret_hash=excluded.secret_hash',row.id,uid,spec.hash)
  return json({ok:true})
 }
 if(path==='favorite'){
  const name=clean(d.category,40),row=await first('SELECT details FROM users WHERE id=?',uid),details=JSON.parse(row.details)
  const interests=new Set((details.interests||[]).map(canonicalCategory));d.value?interests.add(canonicalCategory(name)):interests.delete(canonicalCategory(name))
  details.interests=tags([...interests]);await run('UPDATE users SET details=? WHERE id=?',JSON.stringify(details),uid);return json({interests:details.interests})
 }
 if(path==='activity-delete'||path==='activity-delete-all'){account();if(path==='activity-delete-all'){await run('DELETE FROM activity_log WHERE uid=? AND '+deletedActivitySQL,uid);return json({ok:true})}const row=await first('DELETE FROM activity_log WHERE id=? AND uid=? AND '+deletedActivitySQL+' RETURNING id',Number(d.id),uid);if(!row)err('삭제할 수 없는 활동 기록입니다.',404);return json({ok:true})}
 if(path==='draft-delete'){
  const result=await first('DELETE FROM drafts WHERE id=? AND uid=? RETURNING id',d.key,uid)
  if(!result)err('임시저장 글을 찾을 수 없습니다.',404);return json({ok:true})
 }
 if(path==='profile'){
  const nick=clean(d.nick,24),key=await nicknameKey(nick,uid)
  const interests=tags(d.interests??[])
  const age=d.age==null||d.age===''?null:Number(d.age)
  if(age!==null&&(!Number.isInteger(age)||age<0||age>130))err('나이를 확인해 주세요.')
  const existing=JSON.parse((await first('SELECT details FROM users WHERE id=?',uid)).details)
  const gender=d.gender===undefined?(existing.gender||''):d.gender
  if(!['','남성','여성','기타'].includes(gender))err('성별을 확인해 주세요.')
  const demographicConsent=d.demographicConsent===undefined?existing.demographicConsent===true:d.demographicConsent===true
  const details=JSON.stringify({gender,demographicConsent,name:clean(d.name??'',60,0),age,job:clean(d.job??'',80,0),residence:clean(d.residence??'',100,0),interests:[...new Set(interests)]})
  const photo=d.photo??null
  if(photo!==null&&photo!==''){
   if(typeof photo!=='string'||photo.length>140000||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo)||photo.length%4)err('사진 형식을 확인해 주세요.')
   if(!atob(photo).endsWith('\xff\xd9'))err('JPEG 사진을 확인해 주세요.')
  }
  const changed=await first('UPDATE OR IGNORE users SET nick=?,nick_key=?,details=?,photo=COALESCE(?,photo) WHERE id=? RETURNING id',nick,key,details,photo,uid)
  if(!changed)err('이미 사용 중인 닉네임입니다.',409)
  return json({ok:true})
 }
 if(path==='password'){
  const u=await first('SELECT salt,hash FROM users WHERE id=?',uid)
  if(!await verifyPassword(clean(d.current,128),u.salt,u.hash))err('현재 비밀번호를 확인해 주세요.')
  const salt=random(16);await db.batch([q('UPDATE users SET hash=?,salt=? WHERE id=?',await hashPassword(clean(d.password,128,8),salt),salt,uid),q('DELETE FROM sessions WHERE uid=?',uid)]);return session(uid)
 }
 if(path==='draft'){
  if(!/^[a-zA-Z0-9-]{16,64}$/.test(d.key)||!['post','tier','world'].includes(d.type))err('임시저장 요청을 확인하세요.')
  const row=await first('INSERT INTO drafts(id,uid,kind,title,payload) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,payload=excluded.payload,updated=CURRENT_TIMESTAMP WHERE drafts.uid=excluded.uid RETURNING id',d.key,uid,d.type,clean(d.title||'',100,0),JSON.stringify({...d,worldPassword:undefined}))
  if(!row)err('저장 권한이 없습니다.',403)
  return json(row)
 }
 if(path==='create'||path==='edit'){
  const title=clean(d.title,100),body=clean(d.body??'',5000,0)
  const cats=tags(d.cats??(d.cat?[d.cat]:[]));if(!cats.length)cats.push('기타')
  if(cats.some(c=>c.length>40))err('카테고리를 확인해 주세요.')
  const interests=[],key=d.key??null
  if(key!==null&&!/^[a-zA-Z0-9-]{16,64}$/.test(key))err('작성 식별자가 올바르지 않습니다.')
  const old=path==='edit'?await first('SELECT * FROM posts WHERE id=? AND uid=?',d.id,uid):null
  if(path==='edit'&&!old)err('수정 권한이 없습니다.',403)
  const previous=old?JSON.parse(old.content):{}
  const kind=d.kind||old?.kind
  if(!['poll','tier','text','world'].includes(kind))err('글 형식을 확인해 주세요.')
  if(old&&kind!==old.kind&&!(old.kind==='text'&&kind==='poll'))err('게시된 주제 형식을 유지해 주세요.')
  const board=['tier','world'].includes(kind)&&d.board?boardData(d.board):previous.board
  const opts=board?board.items.map(v=>v.name):d.choices??(old?JSON.parse(old.choices):[])
  if(!Array.isArray(opts)||(kind!=='text'&&opts.length<2)||opts.length>(['tier','world'].includes(kind)?100:30))err('항목 수를 확인해 주세요.')
  const choices=opts.map((o,i)=>clean(o,['tier','world'].includes(kind)?80:70,(board?.items[i]?.image||board?.items[i]?.video)?0:1))
  if(kind==='poll'&&new Set(choices.map(o=>o.toLowerCase())).size!==choices.length)err('중복된 선택지가 있습니다.')
  const question=kind==='poll'?clean(d.question||previous.question||old?.title||title,120):null
  if(old?.kind==='poll'&&(old.choices!==JSON.stringify(choices)||question!==(previous.question||old.title)))err('게시된 투표의 질문과 선택지는 유지해 주세요.')
  const images=d.images??previous.images??[]
  if(!Array.isArray(images)||images.length>8)err('본문 이미지는 8개까지 가능합니다.')
  const pollImages=kind==='poll'?(d.pollImages??previous.pollImages??[]):[]
  if(!Array.isArray(pollImages)||pollImages.length>choices.length)err('투표 이미지를 확인해 주세요.')
  const multi=old?.kind==='poll'?!!previous.multi:d.multi===true
  let worldAccess
  if(kind==='world'){
   const visibility=d.worldVisibility??previous.worldAccess?.visibility??'public'
   if(!['public','private','friends'].includes(visibility))err('공개 설정을 확인하세요.')
   worldAccess={visibility}
   if(visibility==='friends'){
    if(d.worldPassword){const password=clean(d.worldPassword,128,4),salt=random(16);worldAccess={visibility,salt,hash:await derive(password,salt)}}
    else if(previous.worldAccess?.visibility==='friends')worldAccess=previous.worldAccess
    else err('친구 공개 비밀번호를 4자 이상 입력하세요.')
   }
  }
  const maxChoices=kind==='poll'?(multi?(old?.kind==='poll'?(previous.maxChoices??choices.length):Number(d.maxChoices??choices.length)):1):null
  if(kind==='poll'&&(!Number.isInteger(maxChoices)||maxChoices<1||maxChoices>choices.length))err('최대 선택 수를 확인해 주세요.')
  let templateOrigin=previous.templateOrigin||null
  if(!old&&d.templateSourceId!=null){
   const source=await first("SELECT p.id,p.kind,p.content,CASE WHEN u.guest_key IS NULL THEN COALESCE(u.nick,'CONTRO 편집부') ELSE '익명' END author FROM posts p LEFT JOIN users u ON u.id=p.uid WHERE p.id=?",Number(d.templateSourceId))
   const spec=source?JSON.parse(source.content):null
   if(!source||source.kind!==kind||!spec.openTemplate||(kind==='world'&&(spec.worldAccess?.visibility||'public')!=='public'))err('공개된 원본 템플릿을 확인해 주세요.',403)
   templateOrigin=spec.templateOrigin||{id:source.id,author:source.author}
  }
  const content={templateOrigin,worldAccess,multi,maxChoices,pollImages:pollImages.map(media),board,openTemplate:['tier','world'].includes(kind)&&d.openTemplate===true,question,rich_body:clean(d.rich_body??previous.rich_body??'',90000,0)||null,images:images.map(media),thumbnail:media(d.thumbnail===undefined?previous.thumbnail:d.thumbnail)}
  const fields=[title,body,cats[0],JSON.stringify(cats),JSON.stringify(interests),kind,JSON.stringify(choices),JSON.stringify(content),key]
  if(old){
   const priorLabels=previous.board?.labels||['S','A','B','C','D']
   const structureChanged=['tier','world'].includes(kind)&&(old.choices!==JSON.stringify(choices)||JSON.stringify(priorLabels)!==JSON.stringify(board?.labels||priorLabels))
   const row=await first('UPDATE posts SET title=?,body=?,cat=?,cats=?,interests=?,kind=?,choices=?,content=?,draft_key=? WHERE id=? AND uid=? AND (?=0 OR (NOT EXISTS(SELECT 1 FROM rankings WHERE pid=posts.id) AND NOT EXISTS(SELECT 1 FROM world_results WHERE pid=posts.id))) RETURNING id',...fields,d.id,uid,structureChanged?1:0)
   if(!row)err('참여 기록이 있는 티어의 등급·항목 구성은 유지해 주세요.',409)
   return json(row)
  }
  return json(await first('INSERT INTO posts(title,body,cat,cats,interests,kind,choices,content,draft_key,uid) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(uid,draft_key) DO UPDATE SET draft_key=excluded.draft_key RETURNING id',...fields,uid))
 }
 await protectedPost(d.id)
 const p=await first('SELECT * FROM posts WHERE id=?',d.id);if(!p)err('게시글을 찾을 수 없습니다.',404)
 const opts=JSON.parse(p.choices)
 if(path==='progress-save'||path==='progress-delete'){
  if(!['tier','world'].includes(p.kind))err('참여 내용을 확인하세요.')
  const key='progress-'+p.kind+'-'+uid+'-'+p.id
  if(path==='progress-delete')await run('DELETE FROM drafts WHERE id=? AND uid=?',key,uid)
  else {if(!d.progress||typeof d.progress!=='object'||JSON.stringify(d.progress).length>12000)err('참여 내용을 확인하세요.');await run('INSERT INTO drafts(id,uid,kind,title,payload) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated=CURRENT_TIMESTAMP WHERE drafts.uid=excluded.uid',key,uid,p.kind,p.title,JSON.stringify(d.progress))}
  return json({ok:true})
 }
 if(path==='delete'){
  if(p.uid!==uid)err('삭제 권한이 없습니다.',403)
  await db.batch([q('DELETE FROM posts WHERE id=? AND uid=?',p.id,uid),q('DELETE FROM activity_log WHERE post=?',p.id),q("DELETE FROM drafts WHERE uid=? AND CAST(json_extract(payload,'$.id') AS INTEGER)=?",uid,p.id),q('INSERT INTO activity_log(uid,post,title,action) VALUES(?,NULL,NULL,?)',uid,p.kind==='tier'?'티어리스트 삭제':p.kind==='world'?'이상형월드컵 삭제':'게시글 삭제')])
 }
 else if(path==='world-result'){
  if(p.kind!=='world'||!Number.isInteger(d.winner)||d.winner<0||d.winner>=opts.length)err('우승 후보를 확인해 주세요.')
  await run('INSERT INTO world_results(pid,uid,winner) VALUES(?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET winner=excluded.winner,updated=CURRENT_TIMESTAMP',p.id,uid,d.winner)
 }else if(path==='vote'){
  if(p.kind!=='poll')err('투표를 확인해 주세요.')
  const multi=!!JSON.parse(p.content).multi
  const choices=multi?(Array.isArray(d.choices)?d.choices:[]):d.choice===null?[]:[d.choice]
  if(choices.length>(JSON.parse(p.content).maxChoices||opts.length))err('설정된 최대 선택 수를 초과했습니다.')
  if(new Set(choices).size!==choices.length||choices.some(i=>!Number.isInteger(i)||i<0||i>=opts.length))err('선택지를 확인해 주세요.')
  if(!choices.length){await db.batch([q('INSERT INTO history(pid,uid,choice) SELECT pid,uid,NULL FROM ballots WHERE pid=? AND uid=?',p.id,uid),q('DELETE FROM ballots WHERE pid=? AND uid=?',p.id,uid)]);return json({ok:true})}
  await db.batch([q('INSERT INTO history(pid,uid,choice) VALUES(?,?,?)',p.id,uid,choices[0]),q('INSERT INTO ballots(pid,uid,choice,public,selections) VALUES(?,?,?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET choice=excluded.choice,public=excluded.public,selections=excluded.selections',p.id,uid,choices[0],d.public===true?1:0,JSON.stringify(choices))])
 }else if(path==='react'){
  if(![-1,0,1].includes(d.val))err('잘못된 값입니다.')
  await run('INSERT INTO reactions VALUES(?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET val=excluded.val',p.id,uid,d.val)
 }else if(path==='rank-delete'){
  await run('DELETE FROM rankings WHERE pid=? AND uid=?',p.id,uid)
 }else if(path==='comment-edit'||path==='comment-delete'){
  const row=await first('SELECT id FROM comments WHERE id=? AND pid=? AND uid=? AND deleted=0',d.cid,p.id,uid)
  if(!row)err('댓글 작성자만 변경할 수 있습니다.',403)
  if(path==='comment-delete')await db.batch([q('DELETE FROM comment_reactions WHERE cid=?',d.cid),q('DELETE FROM activity_log WHERE comment_id=?',d.cid),q("UPDATE comments SET body='삭제된 댓글입니다.',uid=NULL,created=NULL,deleted=1 WHERE id=?",d.cid),q("INSERT INTO activity_log(uid,post,title,action) VALUES(?,?,?,'댓글 삭제')",uid,p.id,p.title)])
  else await run('UPDATE comments SET body=? WHERE id=?',clean(d.body,1500),d.cid)
 }else if(path==='comment-react'){
  if(![-1,0,1].includes(d.val)||!await first('SELECT id FROM comments WHERE id=? AND pid=? AND deleted=0',d.cid,p.id))err('댓글을 확인하세요.')
  await run('INSERT INTO comment_reactions VALUES(?,?,?) ON CONFLICT(cid,uid) DO UPDATE SET val=excluded.val',d.cid,uid,d.val)
 }else if(path==='comment'){
  if(d.parent&&!await first('SELECT id FROM comments WHERE id=? AND pid=?',d.parent,p.id))err('원댓글을 확인해 주세요.')
  await run('INSERT INTO comments(pid,uid,parent,body) VALUES(?,?,?,?)',p.id,uid,d.parent||null,clean(d.body,1500))
 }else if(path==='rank'){
  if(p.kind!=='tier'||!Array.isArray(d.order)||d.order.length!==(JSON.parse(p.content).board?.labels.length||5)||!d.order.every(Array.isArray))err('등급을 확인해 주세요.')
  const flat=d.order.flat();if(!flat.length||new Set(flat).size!==flat.length||!flat.every(i=>Number.isInteger(i)&&i>=0&&i<opts.length))err('하나 이상의 항목을 중복 없이 배치해 주세요.')
  await run('INSERT INTO rankings VALUES(?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET ranks=excluded.ranks',p.id,uid,JSON.stringify(d.order))
 }else err('주소를 확인해 주세요.',404)
 return json({ok:true})
}
export async function handle(req,db,assets){
 try{
  const path=new URL(req.url).pathname
  if(path.startsWith('/api/'))return await api(req,db)
  const asset=assets[path];if(!asset)return new Response('Not found',{status:404})
  return new Response(asset[1],{headers:{'content-type':asset[0], 'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'self' https://commons.wikimedia.org; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"}})
 }catch(e){if(!e.status)console.error(e.message);return Response.json({error:e.status?e.message:'서버에서 요청을 처리하지 못했습니다.',locked:!!e.locked},{status:e.status||500})}
}
