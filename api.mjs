const categories = ['일상','스포츠','정치','연애','방송','인터넷방송','직장','음식','게임','문화·기술']
const seed = [
 [-1,'퇴근 후 업무 연락, 어디까지 괜찮을까?','메시지만 남기는 건 괜찮다는 쪽과 퇴근 후에는 업무를 끊어야 한다는 쪽. 여러분의 기준은 어디인가요?','직장','poll',['긴급할 때만','연락 자체를 자제','답장 강요만 없으면']],
 [-2,'영화관 엔딩 크레딧, 끝까지 보는 편인가요?','조명이 켜졌을 때 여러분은 자리를 지키나요?','일상','poll',['끝까지 본다','바로 나간다']],
 [-3,'분식집에서 꼭 시키는 메뉴 티어','떡볶이부터 튀김까지, 내 취향대로 등급을 매겨 보세요.','음식','tier',['떡볶이','순대','어묵','김밥','튀김','라면']],
 [-4,'비디오 판독이 길어져도 정확성이 먼저일까?','경기의 흐름과 판정의 정확성 중 어느 쪽에 무게를 두시나요?','스포츠','poll',['정확성이 우선','경기 흐름이 우선']],
 [-5,'친구와 여행할 때 각자 보내는 시간','함께 떠나도 반나절쯤 따로 다니는 여행, 어떤 경험이 있으세요?','일상','text',[]]]
const err=(msg,status=400)=>{throw Object.assign(new Error(msg),{status})}
function clean(v,max,min=1){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)err('입력 길이를 확인해 주세요.');return v.trim()}
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)))
const bytes=s=>new TextEncoder().encode(s)
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',bytes(s)))
async function derive(p,s){const key=await crypto.subtle.importKey('raw',bytes(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(s),iterations:100000},key,256))}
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
 const base='SELECT p.*,CASE WHEN u.guest_key IS NOT NULL THEN \'익명\' ELSE COALESCE(u.nick,\'CONTRO 편집부\') END author,CASE WHEN length(u.photo)>0 THEN u.id END avatar,(SELECT COUNT(*) FROM ballots WHERE pid=p.id) votes,(SELECT COUNT(*) FROM comments WHERE pid=p.id) comments,(SELECT COUNT(*) FROM reactions WHERE pid=p.id AND val=1) up,(SELECT COUNT(*) FROM reactions WHERE pid=p.id AND val=-1) down FROM posts p LEFT JOIN users u ON u.id=p.uid '
 const post=({uid:authorId,...row})=>({...row,choices:JSON.parse(row.choices),mine:uid!==0&&authorId===uid})
 if(req.method==='GET'){
  if(path==='feed'){
   if(!await first('SELECT id FROM posts WHERE id=-1'))await db.batch(seed.map(([id,title,body,cat,kind,opts])=>q('INSERT OR IGNORE INTO posts(id,title,body,cat,kind,choices) VALUES(?,?,?,?,?,?)',id,title,body,cat,kind,JSON.stringify(opts))))
   return json({me,guest:!!guest,categories,posts:(await all(base+'ORDER BY p.created DESC,p.id DESC')).map(post)})
  }
  if(path==='avatar'){
   const pic=await first("SELECT photo FROM users WHERE id=? AND photo<>''",Number(url.searchParams.get('id')))
   if(!pic)err('사진이 없습니다.',404)
   return new Response(Uint8Array.from(atob(pic.photo),c=>c.charCodeAt(0)),{headers:{'content-type':'image/jpeg','x-content-type-options':'nosniff','cache-control':'no-store'}})
  }
  if(path==='profile'){account();const info=await first('SELECT details,length(photo)>0 hasPhoto FROM users WHERE id=?',uid);return json({me:{...me,...JSON.parse(info.details),avatar:info.hasPhoto?uid:null},history:await all('SELECT h.choice,h.created,p.title,p.choices,p.id FROM history h JOIN posts p ON p.id=h.pid WHERE h.uid=? ORDER BY h.id DESC LIMIT 100',uid)})}
  if(path==='post'){
   const id=Number(url.searchParams.get('id')),raw=await first(base+'WHERE p.id=?',id);if(!raw)err('게시글을 찾을 수 없습니다.',404)
   return json({post:post(raw),mine:await first('SELECT choice,public FROM ballots WHERE pid=? AND uid=?',id,uid),counts:await all('SELECT choice,count(*) n FROM ballots WHERE pid=? GROUP BY choice',id),
    days:await all('SELECT date(created) day,count(*) n FROM history WHERE pid=? GROUP BY day ORDER BY day DESC LIMIT 7',id),
    reaction:(await first('SELECT val FROM reactions WHERE pid=? AND uid=?',id,uid))?.val||0,
    comments:await all('SELECT c.id,c.parent,c.body,c.created,CASE WHEN u.guest_key IS NULL THEN u.nick ELSE \'익명\' END nick,CASE WHEN length(u.photo)>0 THEN u.id END avatar,c.uid=? mine,CASE WHEN b.public=1 THEN b.choice END stance FROM comments c JOIN users u ON u.id=c.uid LEFT JOIN ballots b ON b.pid=c.pid AND b.uid=c.uid WHERE c.pid=? ORDER BY c.id',uid,id),
    rankings:await all('SELECT CASE WHEN u.guest_key IS NULL THEN u.nick ELSE \'익명\' END nick,ranks,r.uid=? mine FROM rankings r JOIN users u ON u.id=r.uid WHERE r.pid=? ORDER BY nick',uid,id)})
  }
  err('주소를 확인해 주세요.',404)
 }
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||(req.headers.get('origin')&&req.headers.get('origin')!==url.origin))err('요청을 확인해 주세요.',403)
 const raw=await req.text();if(raw.length>(path==='profile'?146000:24000))err('내용이 너무 깁니다.')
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
   const row=await first('INSERT INTO users(login,nick,salt,hash,nick_key) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id',login,nick,salt,await derive(pw,salt),await nicknameKey(nick));if(!row)err('이미 사용 중인 아이디 또는 닉네임입니다.',409);return session(row.id)
  }
  const u=await first('SELECT * FROM users WHERE login=?',login)
  if(!u?.hash||await derive(pw,u.salt)!==u.hash)err('아이디 또는 비밀번호를 확인해 주세요.',401);return session(u.id)
 }
 if(['profile','password','logout'].includes(path))account()
 if(!uid)err('익명 참여를 시작하려면 쿠키를 허용해 주세요.',401)
 if(path==='logout'){await run('DELETE FROM sessions WHERE token=?',await digest(token));return json({ok:true},{'set-cookie':cookie('',0)})}
 if(path==='profile'){
  const nick=clean(d.nick,24),key=await nicknameKey(nick,uid)
  const interests=d.interests??[]
  if(!Array.isArray(interests)||interests.some(i=>!categories.includes(i)))err('관심 분야를 확인해 주세요.')
  const age=d.age==null||d.age===''?null:Number(d.age)
  if(age!==null&&(!Number.isInteger(age)||age<0||age>130))err('나이를 확인해 주세요.')
  const details=JSON.stringify({name:clean(d.name??'',60,0),age,job:clean(d.job??'',80,0),residence:clean(d.residence??'',100,0),interests:[...new Set(interests)]})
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
  if(await derive(clean(d.current,128),u.salt)!==u.hash)err('현재 비밀번호를 확인해 주세요.')
  const salt=random(16);await db.batch([q('UPDATE users SET hash=?,salt=? WHERE id=?',await derive(clean(d.password,128,8),salt),salt,uid),q('DELETE FROM sessions WHERE uid=?',uid)]);return session(uid)
 }
 if(path==='create'||path==='edit'){
  const title=clean(d.title,100),body=clean(d.body,5000,0);if(!categories.includes(d.cat))err('카테고리를 선택해 주세요.')
  if(path==='edit'){const r=await first('UPDATE posts SET title=?,body=?,cat=? WHERE id=? AND uid=? RETURNING id',title,body,d.cat,d.id,uid);if(!r)err('수정 권한이 없습니다.',403);return json(r)}
  if(!['poll','tier','text'].includes(d.kind))err('글 형식을 확인해 주세요.')
  let opts=d.kind==='text'?[]:d.choices
  if(!Array.isArray(opts)||opts.length>30||(d.kind!=='text'&&opts.length<2))err('항목을 2~30개 입력해 주세요.')
  opts=opts.map(o=>clean(o,70));if(new Set(opts.map(o=>o.toLowerCase())).size!==opts.length)err('중복 항목을 확인해 주세요.')
  return json(await first('INSERT INTO posts(uid,title,body,cat,kind,choices) VALUES(?,?,?,?,?,?) RETURNING id',uid,title,body,d.cat,d.kind,JSON.stringify(opts)))
 }
 const p=await first('SELECT * FROM posts WHERE id=?',d.id);if(!p)err('게시글을 찾을 수 없습니다.',404)
 const opts=JSON.parse(p.choices)
 if(path==='delete'){if(p.uid!==uid)err('삭제 권한이 없습니다.',403);await run('DELETE FROM posts WHERE id=? AND uid=?',p.id,uid)}
 else if(path==='vote'){
  if(p.kind!=='poll'||!Number.isInteger(d.choice)||d.choice<0||d.choice>=opts.length)err('선택지를 확인해 주세요.')
  await db.batch([q('INSERT INTO history(pid,uid,choice) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM ballots WHERE pid=? AND uid=? AND choice=?)',p.id,uid,d.choice,p.id,uid,d.choice),q('INSERT INTO ballots VALUES(?,?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET choice=excluded.choice,public=excluded.public',p.id,uid,d.choice,d.public===true?1:0)])
 }else if(path==='react'){
  if(![-1,0,1].includes(d.val))err('잘못된 값입니다.')
  await run('INSERT INTO reactions VALUES(?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET val=excluded.val',p.id,uid,d.val)
 }else if(path==='comment'){
  if(d.parent&&!await first('SELECT id FROM comments WHERE id=? AND pid=? AND parent IS NULL',d.parent,p.id))err('원댓글을 확인해 주세요.')
  await run('INSERT INTO comments(pid,uid,parent,body) VALUES(?,?,?,?)',p.id,uid,d.parent||null,clean(d.body,1500))
 }else if(path==='rank'){
  if(p.kind!=='tier'||!Array.isArray(d.order)||d.order.length!==5||!d.order.every(Array.isArray))err('등급을 확인해 주세요.')
  const flat=d.order.flat();if(flat.length!==opts.length||new Set(flat).size!==opts.length||!flat.every(i=>Number.isInteger(i)&&i>=0&&i<opts.length))err('모든 항목을 한 번씩 배치해 주세요.')
  await run('INSERT INTO rankings VALUES(?,?,?) ON CONFLICT(pid,uid) DO UPDATE SET ranks=excluded.ranks',p.id,uid,JSON.stringify(d.order))
 }else err('주소를 확인해 주세요.',404)
 return json({ok:true})
}
export async function handle(req,db,assets){
 try{
  const path=new URL(req.url).pathname
  if(path.startsWith('/api/'))return await api(req,db)
  const asset=assets[path];if(!asset)return new Response('Not found',{status:404})
  return new Response(asset[1],{headers:{'content-type':asset[0], 'x-content-type-options':'nosniff','referrer-policy':'same-origin','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"}})
 }catch(e){if(!e.status)console.error(e.message);return Response.json({error:e.status?e.message:'서버에서 요청을 처리하지 못했습니다.'},{status:e.status||500})}
}
