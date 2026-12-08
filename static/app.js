const main=$('main'),modal=$('modal'),box=$('modalBody')
const kindName={poll:'투표',tier:'티어리스트',text:'자유 토론'}
const labels=['S','A','B','C','D']
let state,detail,category='전체',queryText='',sort='new',stance='all',reply=null,authNext=null,serial=0,timer
const icon=name=>'<i class="icon" aria-hidden="true" style="--icon:url(/static/icons/'+name+'.svg)"></i>'
const imageMarkup=()=>'' // Text-only tier items.
const date=s=>new Date(s.replace(' ','T')+'Z').toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const checked=b=>b?' checked':''
function toast(msg){$('toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
let guestSetup
const guestActions=new Set(['create','edit','delete','vote','react','comment','rank'])
async function api(path,data){
 if(guestActions.has(path)&&!state?.me&&!state?.guest){
  guestSetup??=api('guest',{}).finally(()=>{guestSetup=null})
  await guestSetup
  state.guest=true
 }
 const res=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const obj=await res.json();if(!res.ok)throw Error(obj.error||'연결을 확인해 주세요.');return obj}
function openModal(html){box.innerHTML=html;if(!modal.open)modal.showModal();box.querySelector('input,textarea,button')?.focus()}
modal.querySelector('.close').onclick=()=>modal.close()
function auth(join){
 openModal('<h2>'+ (join?'회원가입':'로그인')+'</h2><form id="authform"><label class="formlabel">아이디<input name="login" autocomplete="username" required maxlength="32"></label>'+(join?'<label class="formlabel">닉네임<input name="nick" required maxlength="24"></label>':'')+'<label class="formlabel">비밀번호<input type="password" name="password" autocomplete="'+(join?'new-password':'current-password')+'" required minlength="'+(join?8:1)+'"></label><span class="notice"></span><button class="primary">'+(join?'가입하기':'로그인')+'</button><button type="button" id="swap">'+(join?'기존 계정으로 로그인':'새 계정 만들기')+'</button></form>')
 $('swap').onclick=()=>auth(!join);submit('authform',async d=>{await api(join?'join':'login',d);modal.close();await route();let fn=authNext;authNext=null;if(fn)fn()})
}
function submit(id,fn){const f=$(id);f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button:not([type=button])');if(btn)btn.disabled=true;try{await fn(Object.fromEntries(new FormData(f)))}catch(e){const msg=f.querySelector('.notice');if(msg)msg.textContent=e.message;else toast(e.message)}finally{if(btn)btn.disabled=false}}}
$('account').onclick=()=>state?.me?location.hash='profile':(authNext=null,auth(false))
function theme(t){document.documentElement.dataset.theme=t;localStorage.setItem('contro-theme',t);$('theme').innerHTML=icon(t==='dark'?'sun':'moon');$('theme').title=t==='dark'?'밝은 테마로':'어두운 테마로'}
theme(localStorage.getItem('contro-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark')
function navPost(id){const h='#p/'+id;if(location.hash===h)route();else location.hash=h}
async function route(){
 const seq=++serial,h=location.hash.slice(1);try{
 const feed=await api('feed');if(seq!==serial)return;state=feed;$('account').textContent=state.me?.nick||'로그인'
 $('homeLink').classList.toggle('active',h!=='tiers');$('tierLink').classList.toggle('active',h==='tiers')
 if(h.startsWith('p/')){const d=await api('post?id='+encodeURIComponent(h.slice(2)));if(seq!==serial)return;detail=d;showDetail()}
 else if(h==='profile'&&state.me){const d=await api('profile');if(seq===serial)profile(d)}
 else{detail=null;home(h==='tiers')}
 }catch(e){if(seq===serial)main.innerHTML='<div class="panel"><h2>페이지를 열 수 없습니다</h2><p>'+esc(e.message)+'</p><a href="#">광장으로 돌아가기</a></div>'}
}
window.addEventListener('hashchange',()=>{stance='all';reply=null;window.scrollTo(0,0);route()})
const avatar=id=>id?'<img class="avatar" src="/api/avatar?id='+Number(id)+'" alt="" loading="lazy">':''
const author=(nick,id)=>'<span class="author">'+avatar(id)+esc(nick)+'</span>'
const postLink=p=>'<a class="postrow" href="#p/'+p.id+'"><div class="tags"><span class="tag">'+kindName[p.kind]+'</span><small>'+esc(p.cat)+'</small></div><h3>'+esc(p.title)+'</h3><div class="meta"><span>'+author(p.author,p.avatar)+'</span><span>'+icon('comment-discussion')+' '+p.comments+'</span>'+(p.kind==='poll'?'<span>'+icon('graph')+' '+p.votes+'표</span>':'')+'<span>추천 '+p.up+'</span></div></a>'
function home(tiers){
 main.innerHTML='<section class="hero"><div><div class="eyebrow">'+(tiers?'CONTRO / TIER LIST':'CONTRO / DEBATE CLUB')+'</div><h1>'+(tiers?'나만의 티어리스트':'모든 논란과 이슈를 환영합니다.')+'</h1><p>'+(tiers?'같은 주제, 서로 다른 순위. 당신의 기준을 보여주세요.':'한 표로 입장을 정하고, 댓글로 이유를 나누세요.')+'</p></div><div class="art" aria-hidden="true"><i class="speech">✓</i><i class="speech b">≠</i></div></section><div class="layout"><section><div class="row sectionhead"><h2>'+(tiers?'티어리스트':'토론 광장')+'</h2><div class="tools"><label class="search">'+icon('search')+'<input id="search" aria-label="게시글 검색" placeholder="게시글 검색"></label><select id="sort" aria-label="정렬"><option value="new">최신순</option><option value="hot">참여순</option><option value="up">추천순</option></select></div></div><div id="cats" class="filters"></div><div id="list" class="list"></div></section><aside class="side"><section class="panel"><div class="kicker">DEBATE DESK</div><h3>어떤 생각을 나누고 싶나요?</h3><p>로그인 없이도 익명으로 글을 쓰고 투표에 참여할 수 있어요.</p><button id="compose" class="primary block">＋ '+(tiers?'티어 주제 만들기':'게시글 작성')+'</button></section><section class="panel"><div class="kicker">EDITOR’S PICK</div><h3>같이 이야기해요</h3>'+state.posts.filter(p=>p.id<0&&p.kind==='poll').slice(0,3).map((p,i)=>'<a href="#p/'+p.id+'"><b>0'+(i+1)+'</b>'+esc(p.title)+'</a>').join('')+'</section></aside></div>'
 $('compose').onclick=()=>compose(null,tiers?'tier':'poll');$('search').value=queryText;$('sort').value=sort
 const draw=()=>{const posts=state.posts.filter(p=>(!tiers||p.kind==='tier')&&(category==='전체'||p.cat===category)&&[p.title,p.body,p.author].some(s=>s.toLowerCase().includes(queryText.toLowerCase())));if(sort==='hot')posts.sort((a,b)=>b.votes+b.comments-a.votes-a.comments);if(sort==='up')posts.sort((a,b)=>b.up-a.up);$('list').innerHTML=posts.map(postLink).join('')||'<div class="panel">조건에 맞는 글이 없습니다.</div>'; $('cats').innerHTML=['전체',...state.categories].map(c=>'<button class="'+(category===c?'on':'')+'">'+esc(c)+'</button>').join('')}
 $('cats').onclick=e=>{if(e.target.tagName==='BUTTON'){category=e.target.textContent;draw()}};$('search').oninput=e=>{queryText=e.target.value;draw()};$('sort').onchange=e=>{sort=e.target.value;draw()};draw()
}
function compose(p,kind='poll'){
 openModal('<h2>'+(p?'게시글 수정':'게시글 작성')+'</h2><form id="editor">'+(!p?'<label class="formlabel">게시 형식<select name="kind" id="kind">'+Object.entries(kindName).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>':'')+'<label class="formlabel">카테고리<select name="cat">'+state.categories.map(c=>'<option'+(c===p?.cat?' selected':'')+'>'+c+'</option>').join('')+'</select></label><label class="formlabel">제목<input name="title" maxlength="100" required value="'+esc(p?.title||'')+'"></label><label class="formlabel">본문<textarea name="body" maxlength="5000">'+esc(p?.body||'')+'</textarea></label>'+(!p?'<label class="formlabel" id="optsLabel"><span id="optsTitle"></span><textarea name="options" placeholder="한 줄에 하나씩 입력하세요"></textarea></label>':'')+'<span class="notice"></span><button class="primary">'+(p?'수정 저장':'게시하기')+'</button></form>')
 if(!p){$('kind').value=kind;const togg=()=>{$('optsLabel').style.display=$('kind').value==='text'?'none':'';$('optsTitle').textContent=$('kind').value==='poll'?'투표 선택지 (2~30개)':'티어 항목 (2~30개)'};$('kind').onchange=togg;togg()}
 submit('editor',async d=>{const r=await api(p?'edit':'create',{...d,id:p?.id,choices:(d.options||'').split('\n').map(s=>s.trim()).filter(Boolean)});modal.close();navPost(r.id)})
}
function showDetail(){
 const d=detail,p=d.post,counts=p.choices.map((_,i)=>d.counts.find(c=>c.choice===i)?.n||0)
 const poll='<section class="panel"><div class="kicker">POLL RESULTS</div><div class="row"><h3>당신의 선택은?</h3><small>'+p.votes+'명 참여</small></div>'+p.choices.map((s,i)=>{const pct=p.votes?Math.round(100*counts[i]/p.votes):0;return '<button class="pollopt '+(d.mine?.choice===i?'selected':'')+'" data-vote="'+i+'" style="--pct:'+pct+'%"><span>'+(d.mine?.choice===i?'✓ ':'')+esc(s)+'</span><small>'+counts[i]+'표 · '+pct+'%</small></button>'}).join('')+'<label><input type="checkbox" id="public"'+checked(d.mine?.public)+'> 내 댓글에 선택지 공개</label><details><summary>투표 기록과 분석</summary><p>'+(!p.votes?'첫 표를 기다리고 있어요.':(counts.filter(n=>n===Math.max(...counts)).length>1?'공동 선두 · ':'최다 득표 · ')+p.choices.filter((_,i)=>counts[i]===Math.max(...counts)).map(esc).join(', '))+'</p><small>참여일별 투표·선택 변경 횟수</small>'+d.days.map(a=>'<div>'+esc(a.day)+' · '+a.n+'회</div>').join('')+'</details></section>'
 main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#">토론 광장</a> / '+esc(p.cat)+'</div><div class="stack"><article class="panel"><div class="tags"><span class="tag">'+kindName[p.kind]+'</span><small>'+esc(p.cat)+'</small></div><h1>'+esc(p.title)+'</h1><div class="meta">'+author(p.author,p.avatar)+' · '+date(p.created)+'</div><p class="bodytext">'+esc(p.body)+'</p><div class="controls"><button id="up" class="'+(d.reaction===1?'selected':'')+'">추천 '+p.up+'</button><button id="down" class="'+(d.reaction===-1?'selected':'')+'">비추천 '+p.down+'</button><button id="share">공유</button>'+(p.mine?'<button id="edit">수정</button><button id="del">삭제</button>':'')+'</div></article>'+(p.kind==='poll'?poll:p.kind==='tier'?'<section class="panel" id="tier"></section>':'')+'<section class="discussion" id="discussion"></section></div></div>'
 async function act(path,data){await api(path,{id:p.id,...data});await route()}
 function bind(id,fn){$(id).onclick=()=>Promise.resolve(fn()).catch(e=>toast(e.message))}
 bind('up',()=>act('react',{val:d.reaction===1?0:1}));bind('down',()=>act('react',{val:d.reaction===-1?0:-1}));bind('share',async()=>{try{await navigator.clipboard.writeText(location.href);toast('게시글 주소를 복사했습니다.')}catch{openModal('<h2>게시글 공유</h2><input readonly value="'+esc(location.href)+'">')}})
 if(p.mine){bind('edit',()=>compose(p));bind('del',async()=>{if(confirm('이 글과 댓글, 참여 결과를 삭제할까요?')){await api('delete',{id:p.id});location.hash=''}})}
 if(p.kind==='poll'){main.querySelectorAll('[data-vote]').forEach(b=>b.onclick=()=>act('vote',{choice:Number(b.dataset.vote),public:$('public').checked}).catch(e=>toast(e.message)));$('public').onchange=()=>{if(d.mine)act('vote',{choice:d.mine.choice,public:$('public').checked}).catch(e=>toast(e.message))}}
 if(p.kind==='tier')tierBoard();discussion()
}
function tierBoard(){const d=detail,p=d.post,mine=d.rankings.find(r=>r.mine)
 const model={labels,items:p.choices.map(name=>({name})),order:mine?JSON.parse(mine.ranks):labels.map(()=>[])}
 $('tier').innerHTML='<div class="kicker">TIER LIST</div><h3>내 티어리스트 만들기</h3><p class="muted">항목을 끌어 놓거나, 항목을 선택한 뒤 등급 칸을 누르세요.</p><div class="tier-board"></div><div class="tier-pool" tabindex="0"></div><button class="primary" id="saveTier">내 순위 저장</button><h3>참여자 순위 · '+d.rankings.length+'</h3>'+d.rankings.map(r=>'<details><summary>'+esc(r.nick)+'</summary>'+JSON.parse(r.ranks).map((row,i)=>'<div class="rankrow"><b>'+labels[i]+'</b> · '+(row.map(n=>esc(p.choices[n])).join(', ')||'—')+'</div>').join('')+'</details>').join('')
 tiles($('tier'),model,false);$('saveTier').onclick=async()=>{try{await api('rank',{id:p.id,order:model.order});await route();toast('내 순위를 저장했습니다.')}catch(e){toast(e.message)}}
}
function discussion(){
 const d=detail,p=d.post,roots=d.comments.filter(c=>!c.parent)
 const phrase=c=>c.stance==null?'입장 미표시':p.choices[c.stance]
 function comment(c,isReply){return '<div class="comment '+(isReply?'reply':'')+'"><div class="meta"><strong>'+author(c.nick,c.avatar)+'</strong>'+(p.kind==='poll'?'<span class="tag">'+esc(phrase(c))+'</span>':'')+'<small>'+date(c.created)+'</small></div><p class="bodytext">'+esc(c.body)+'</p>'+(!isReply?'<button class="tiny" data-reply="'+c.id+'">답글</button>':'')+'</div>'}
 const thread=c=>comment(c,false)+d.comments.filter(r=>r.parent===c.id).map(r=>comment(r,true)).join('')
 const group=arr=>arr.map(thread).join('')||'<p class="muted">아직 등록된 의견이 없습니다.</p>'
 const tabs=p.kind==='poll'?'<div class="tabs"><button data-tab="all">전체 대화</button>'+(p.choices.length===2?'<button data-tab="split">두 입장 비교</button>':'')+p.choices.map((s,i)=>'<button data-tab="'+i+'">'+esc(s)+'</button>').join('')+'<button data-tab="hidden">입장 미표시</button></div>':''
 const target=d.comments.find(r=>r.id===reply)
 $('discussion').innerHTML='<h3>댓글 '+d.comments.length+'</h3>'+tabs+(stance==='split'?'<div class="split">'+p.choices.map((s,i)=>'<div><h4>'+esc(s)+'</h4>'+group(roots.filter(c=>c.stance===i))+'</div>').join('')+'</div><h4>입장 미표시</h4>'+group(roots.filter(c=>c.stance==null)):group(roots.filter(c=>stance==='all'||(stance==='hidden'?c.stance==null:c.stance===Number(stance)))))+'<form id="commentform">'+(target?'<div>'+esc(target.nick)+'님에게 답글 <button type="button" class="tiny" id="cancelReply">취소</button></div>':'')+'<label class="formlabel">'+(target?'답글':'의견 남기기')+'<textarea name="body" maxlength="1500" required placeholder="생각과 그 이유를 들려주세요."></textarea></label><span class="notice"></span><button class="primary">'+(target?'답글 등록':'댓글 등록')+'</button></form>'
 $('discussion').querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('on',b.dataset.tab===stance);b.onclick=()=>{stance=b.dataset.tab;reply=null;discussion()}})
 $('discussion').querySelectorAll('[data-reply]').forEach(b=>b.onclick=()=>{reply=Number(b.dataset.reply);discussion();$('commentform').elements.body.focus()});if($('cancelReply'))$('cancelReply').onclick=()=>{reply=null;discussion()}
 submit('commentform',async data=>{await api('comment',{id:p.id,body:data.body,parent:reply});reply=null;await route()})
}
function profileFields(u){
 const input=(name,title,max)=>'<label class="formlabel">'+title+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(u[name]??'')+'"></label>'
 return '<label class="formlabel">프로필 사진<input id="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="controls"><img class="profile-photo" id="photoPreview" alt="프로필 사진 미리보기" '+(u.avatar?'src="/api/avatar?id='+Number(u.avatar)+'"':'hidden')+'><button type="button" id="removePhoto">사진 지우기</button></div><fieldset><legend>관심 분야 (선택)</legend><div class="tags">'+state.categories.map(c=>'<label><input name="interests" type="checkbox" value="'+esc(c)+'"'+checked((u.interests||[]).includes(c))+'> '+esc(c)+'</label>').join('')+'</div></fieldset><small>이름, 나이, 직업, 거주지와 관심 분야는 선택 사항이며 본인만 볼 수 있습니다.</small>'+input('name','이름',60)+'<label class="formlabel">나이<input type="number" min="0" max="130" name="age" value="'+esc(u.age??'')+'"></label>'+input('job','직업',80)+input('residence','거주지',100)
}
function profile(data){const u=data.me
 main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#">토론 광장</a> / 내 계정</div><div class="stack"><section class="panel"><h2>내 프로필</h2><p class="muted">아이디 · '+esc(u.login)+'</p><form id="profileForm"><label class="formlabel">닉네임<input name="nick" required maxlength="24" value="'+esc(u.nick)+'"></label>'+profileFields(u)+'<span class="notice"></span><button class="primary">프로필 저장</button></form><details><summary>비밀번호 변경</summary><form id="pwForm"><input name="current" type="password" aria-label="현재 비밀번호" placeholder="현재 비밀번호" required><input name="password" type="password" aria-label="새 비밀번호" placeholder="새 비밀번호 (8자 이상)" minlength="8" required><span class="notice"></span><button>변경</button></form></details><button id="logout">로그아웃</button></section><section class="panel"><h3>내 투표 기록</h3>'+ (data.history.map(r=>'<p><a href="#p/'+r.id+'"><b>'+esc(r.title)+'</b></a><br><small>'+date(r.created)+' · '+esc(JSON.parse(r.choices)[r.choice])+'</small></p>').join('')||'<p>아직 투표 기록이 없습니다.</p>')+'</section><section class="panel"><h3>내가 작성한 게시글</h3>'+ (state.posts.filter(p=>p.mine).map(postLink).join('')||'<p>아직 작성한 글이 없습니다.</p>')+'</section></div></div>'
 const file=$('profilePhoto')
 const preview=$('photoPreview')
 let pendingPhoto=null,photoVersion=0
 file.onchange=async()=>{
  const version=++photoVersion,selected=file.files[0]
  if(!selected)return
  $('profileForm').querySelector('button.primary').disabled=true
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(selected.type)||selected.size>10*1024*1024)throw Error('10MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.')
   const bitmap=await createImageBitmap(selected)
   const canvas=document.createElement('canvas');canvas.width=canvas.height=192
   const ctx=canvas.getContext('2d'),size=Math.min(bitmap.width,bitmap.height)
   ctx.fillStyle='#fff';ctx.fillRect(0,0,192,192)
   ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,192,192);bitmap.close()
   if(version!==photoVersion)return
   const jpeg=canvas.toDataURL('image/jpeg',0.85);pendingPhoto=jpeg.split(',')[1];preview.src=jpeg;preview.hidden=false
   $('profileForm').querySelector('.notice').textContent=''
  }catch(e){if(version===photoVersion){file.value='';$('profileForm').querySelector('.notice').textContent=e.message}}
  finally{if(version===photoVersion)$('profileForm').querySelector('button.primary').disabled=false}
 }
 $('removePhoto').onclick=()=>{photoVersion++;pendingPhoto='';file.value='';preview.hidden=true;preview.removeAttribute('src');$('profileForm').querySelector('button.primary').disabled=false}
 submit('profileForm',async d=>{d.interests=new FormData($('profileForm')).getAll('interests');d.photo=pendingPhoto;await api('profile',d);await route();toast('프로필을 저장했습니다.')});submit('pwForm',async d=>{await api('password',d);await route();toast('비밀번호를 변경했습니다.')});$('logout').onclick=async()=>{try{await api('logout',{});location.hash=''}catch(e){toast(e.message)}}
}
route()
