const main=$('main'),modal=$('modal'),box=$('modalBody')
const kindName={poll:'투표',tier:'티어리스트',world:'이상형 월드컵',text:'자유 토론'}
const labels=['S','A','B','C','D']
let state,detail,category='전체',queryText='',sort='new',stance='all',reply=null,authNext=null,serial=0,timer
const shareIcon='<svg class="ui-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12 17 6M7 12l10 6" fill="none" stroke="currentColor" stroke-width="2.3"/><circle cx="5" cy="12" r="3" fill="currentColor"/><circle cx="19" cy="5" r="3" fill="currentColor"/><circle cx="19" cy="19" r="3" fill="currentColor"/></svg>'
const accountIcon='<svg class="ui-symbol account-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="9" r="3.1" fill="currentColor"/><path d="M5 18c1-3.2 3.4-4.7 7-4.7s6 1.5 7 4.7" fill="currentColor"/></svg>'
const icon=name=>'<i class="icon" aria-hidden="true" style="--icon:url(/static/icons/'+name+'.svg)"></i>'
let lastViewed=null
const date=s=>new Date(s.replace(' ','T')+'Z').toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
function dateLines(value){const text=date(value),match=text.match(/^(.*?)\s+(오전|오후)\s+(\d{1,2}:\d{2})$/);return match?'<span>'+esc(match[1])+'</span><span class="date-time">'+esc(match[2]+' '+match[3])+'</span>':esc(text)}
const checked=b=>b?' checked':''
function toast(msg){$('toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
let guestSetup
const guestActions=new Set(['world-unlock','favorite','draft-delete','world-result','comment-edit','comment-delete','rank-delete','comment-react','draft','progress-save','progress-delete','create','edit','delete','vote','react','comment','rank','report'])
async function api(path,data){
 if(guestActions.has(path)&&!state?.me&&!state?.guest){
  guestSetup??=api('guest',{}).finally(()=>{guestSetup=null})
  await guestSetup
  state.guest=true
 }
 const res=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const obj=await res.json();if(!res.ok){const e=new Error(obj.error||'연결을 확인해 주세요.');e.locked=obj.locked;throw e};return obj}
function openModal(html){box.innerHTML=html;if(!modal.querySelector('.dialog-move')){const handle=document.createElement('button');handle.type='button';handle.className='dialog-move';handle.innerHTML='<span class="move-glyph" aria-hidden="true"></span>';handle.title='끌어서 팝업 이동';handle.setAttribute('aria-label','팝업 이동');modal.prepend(handle);enableDialogDrag(modal,handle)}if(!modal.open)modal.showModal();box.querySelector('input,textarea,button')?.focus()}
function reportContent(id,cid=null){openModal('<h2>'+ (cid?'댓글':'게시글')+' 신고</h2><p>신고 사유를 적어 주세요. 불필요한 개인정보는 입력하지 마세요.</p><form id="reportform"><label class="formlabel">신고 사유<textarea name="reason" minlength="5" maxlength="500" required></textarea></label><span class="notice"></span><button class="primary">신고 접수</button></form>');submit('reportform',async d=>{await api('report',{id,cid,reason:d.reason});modal.close();toast('신고가 접수되었습니다.')})}
modal.querySelector('.close').onclick=()=>modal.close()
function auth(join){
 openModal('<h2>'+ (join?'회원가입':'로그인')+'</h2><form id="authform"><label class="formlabel">아이디<input name="login" autocomplete="username" required maxlength="32"></label>'+(join?'<label class="formlabel">닉네임<input name="nick" required maxlength="24"></label>':'')+'<label class="formlabel">비밀번호<input type="password" name="password" autocomplete="'+(join?'new-password':'current-password')+'" required minlength="'+(join?8:1)+'"></label><span class="notice"></span><button class="primary">'+(join?'가입하기':'로그인')+'</button><button type="button" id="swap">'+(join?'기존 계정으로 로그인':'새 계정 만들기')+'</button></form>')
 $('swap').onclick=()=>auth(!join);submit('authform',async d=>{await api(join?'join':'login',d);modal.close();await route();let fn=authNext;authNext=null;if(fn)fn()})
}
function submit(id,fn){const f=$(id);f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button:not([type=button])');if(btn)btn.disabled=true;try{await fn(Object.fromEntries(new FormData(f)))}catch(e){const msg=f.querySelector('.notice');if(msg)msg.textContent=e.message;else toast(e.message)}finally{if(btn)btn.disabled=false}}}
$('account').onclick=()=>state?.me?location.hash='profile':(authNext=null,auth(false))
$('headerLogout').onclick=async()=>{try{await api('logout',{});if(location.hash)location.hash='';else await route();toast('로그아웃했습니다.')}catch(e){toast(e.message)}}
function theme(t){document.documentElement.dataset.theme=t;localStorage.setItem('contro-theme',t);$('theme').innerHTML=icon(t==='dark'?'sun':'moon');$('theme').title=t==='dark'?'밝은 테마로':'어두운 테마로'}
theme(localStorage.getItem('contro-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark')
function navPost(id){const h='#p/'+id;if(location.hash===h)route();else location.hash=h}
async function route(){
 const seq=++serial,h=location.hash.slice(1);try{
 const feed=await api('feed');if(seq!==serial)return;state=feed;$('account').innerHTML=state.me?accountIcon+' 내 정보':'로그인';$('headerLogout').hidden=!state.me
 const active=h.startsWith('b/')?h.split('/')[1]:h==='tiers'?'tier':h==='worlds'?'world':h.startsWith('c/')?'post':''
 $('homeLink').classList.toggle('active',!active);$('boardsLink').classList.toggle('active',active==='post');$('tierLink').classList.toggle('active',active==='tier');$('worldLink').classList.toggle('active',active==='world')
 const [path,search='']=h.split('?'),[section,arg]=path.split('/'),params=new URLSearchParams(search)
 if(section!=='p')lastViewed=null
 if(section==='p'){
  const visit=lastViewed!==arg;lastViewed=arg
  const d=await api('post?id='+encodeURIComponent(arg)+(visit?'&visit=1':''));if(seq!==serial)return;detail=d;showDetail()
 }else if(section==='write'){await writer(['tier','world'].includes(arg)?arg:'post',params,seq)}
 else if(section==='profile'&&state.me){const [d,drafts,activities]=await Promise.all([api('profile'),api('drafts'),api('activity')]);if(seq===serial){profile(d);main.querySelector('.stack').insertAdjacentHTML('beforeend','<section class="panel"><details><summary>내 활동내역</summary><div class="activity-actions"><button type="button" id="activityDeleteAll">전체 삭제</button></div><div id="activityRows"></div><nav id="activityPages" class="pager"></nav></details></section>'+draftList(drafts));let page=1;const paint=()=>{const rows=activities.slice((page-1)*20,page*20);$('activityRows').innerHTML=rows.map(a=>'<div class="activity-row"><span>'+(a.available?'<a href="#p/'+a.post+'">'+esc(a.title)+'</a>':esc(a.title||'삭제된 게시글'))+' · '+esc(a.action)+'</span><small>'+date(a.created)+'</small>'+(a.deletable?'<button type="button" class="tiny" data-activity-delete="'+a.id+'">삭제</button>':'')+'</div>').join('')||'<p class="muted">활동 내역이 없습니다.</p>';$('activityPages').innerHTML=Array.from({length:Math.ceil(activities.length/20)},(_,i)=>'<button type="button" data-page="'+(i+1)+'" '+(page===i+1?'class="primary"':'')+'>'+(i+1)+'</button>').join('')};$('activityDeleteAll').onclick=async()=>{if(!activities.some(a=>a.deletable)){toast('삭제할 수 있는 활동 기록이 없습니다.');return}if(!await askConfirm('삭제할 수 있는 활동 기록만 전체 삭제합니다. 계속할까요?'))return;try{await api('activity-delete-all',{});for(let i=activities.length-1;i>=0;i--)if(activities[i].deletable)activities.splice(i,1);page=Math.max(1,Math.min(page,Math.ceil(activities.length/20)));paint();toast('삭제 가능한 활동 기록을 삭제했습니다.')}catch(err){toast(err.message)}};$('activityPages').onclick=e=>{const btn=e.target.closest('[data-page]');if(btn){page=Number(btn.dataset.page);paint()}};$('activityRows').onclick=async e=>{const btn=e.target.closest('[data-activity-delete]');if(!btn)return;try{await api('activity-delete',{id:Number(btn.dataset.activityDelete)});activities.splice(activities.findIndex(a=>a.id===Number(btn.dataset.activityDelete)),1);page=Math.max(1,Math.min(page,Math.ceil(activities.length/20)));paint()}catch(err){toast(err.message)}};paint()}}
 else if(section==='templates'&&['tier','world'].includes(arg))templateGallery(arg)
 else if(section==='drafts'){const rows=await api('drafts');if(seq===serial)main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#">홈피드</a> / 임시저장함</div>'+draftList(rows)+'</div>'}
 else if(section==='tiers')gallery(null,'tier')
 else if(section==='worlds')gallery(null,'world')
 else if(section==='c'&&state.categories.includes(decodeURIComponent(arg)))gallery(decodeURIComponent(arg),'post')
 else if(section==='b'&&['post','tier','world'].includes(arg)){const category=path.split('/')[2];gallery(category?decodeURIComponent(category):null,arg)}
 else homeFeed(section==='home'?arg:1,params.get('q')||'',params.get('mode')==='favorites'?'favorites':'live')
  }catch(e){if(seq===serial){if(e.locked&&h.startsWith('p/')){const id=Number(h.slice(2).split('?')[0]);main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#b/world">이상형월드컵 게시판</a> / 친구 공개</div><section class="panel"><h2>친구 공개 월드컵</h2><form id="worldUnlock"><label class="formlabel">비밀번호<input type="password" name="password" required></label><span class="notice"></span><button class="primary">열기</button></form></section></div>';submit('worldUnlock',async d=>{await api('world-unlock',{id,password:d.password});await route()})}else main.innerHTML='<div class="panel"><h2>페이지를 열 수 없습니다</h2><p>'+esc(e.message)+'</p><a href="#">홈피드로 돌아가기</a></div>'}}finally{if(seq===serial)mountBack()}
}
let navDepth=Number(history.state?.controDepth)||0
history.replaceState({...history.state,controDepth:navDepth},'')
function mountBack(){
 let line=main.querySelector('.breadcrumbs')
 if(!line){line=document.createElement('div');line.className='breadcrumbs';main.prepend(line)}
 const b=document.createElement('button');b.type='button';b.className='back-btn';b.textContent='‹ 돌아가기'
 b.disabled=!navDepth&&(!location.hash||location.hash==='#')
 b.onclick=()=>navDepth?history.back():location.hash=''
 line.prepend(b)
}
window.addEventListener('hashchange',()=>{navDepth=history.state?.controDepth??navDepth+1;history.replaceState({...history.state,controDepth:navDepth},'');stance='all';reply=null;window.scrollTo(0,0);route()})
const avatar=id=>id?'<img class="avatar" src="/api/avatar?id='+Number(id)+'" alt="" loading="lazy">':''
const author=(nick,id)=>'<span class="author">'+avatar(id)+esc(nick)+'</span>'
const markedTitle=p=>esc(p.title)+(p.kind==='poll'?'<span class="poll-mark" role="img" aria-label="투표 포함" title="투표 포함">'+icon('graph')+'</span>':'')
main.addEventListener('click',async e=>{const button=e.target.closest('[data-draft-delete]');if(!button)return;if(!await askConfirm('이 임시저장 글을 삭제할까요?'))return;try{await api('draft-delete',{key:button.dataset.draftDelete});await route()}catch(err){toast(err.message)}})
 const postLink=(p,showBoard=false)=>'<a class="postrow compact-row" href="#p/'+p.id+'">'+(p.has_thumb?'<img class="row-thumb" alt="" src="/api/thumb?id='+p.id+'">':'<span class="row-placeholder"></span>')+'<span class="row-title">'+(showBoard?'<small class="row-board">'+esc(p.cats.join(' · '))+' 게시판</small> ':'')+markedTitle(p)+' <small>['+p.comments+']</small></span><span class="row-author">'+author(p.author,p.avatar)+'</span><span class="row-date">'+dateLines(p.created)+'</span><span class="row-views">'+p.views+'</span><span class="row-votes">'+p.up+'</span></a>'

function showDetail(){
 const d=detail,p=d.post,counts=p.choices.map((_,i)=>d.counts.find(c=>c.choice===i)?.n||0)
 const analysis=p.choices.map((name,i)=>{const row=d.demographics.find(x=>x.choice===i),rate=p.votes?Math.round(counts[i]*100/p.votes):0
  const age=row?.age_avg==null?'자료 부족':Math.floor(row.age_avg/10)*10+'대 (평균 '+Math.round(row.age_avg)+'세)'
  const gender=row?.gender?'남성 '+row.gender.male+' · 여성 '+row.gender.female+' · 기타 '+row.gender.other:'자료 부족'
  return '<div class="result-option"><strong>'+esc(name)+'</strong><span>'+counts[i]+'명 · '+rate+'%</span><small>평균 연령 '+age+' · 성별 '+gender+'</small></div>'}).join('')
 const poll='<section class="panel"><div class="kicker">POLL RESULTS</div><div id="sportsPoll"></div><details><summary>결과</summary><p class="muted">선택 비율은 전체 투표 참여자 기준입니다. 복수 선택 시 합계가 100%를 넘을 수 있습니다.</p>'+analysis+'<small>연령과 성별은 분석 제공에 동의한 회원의 응답이 선택지별 3명 이상일 때 집계됩니다.</small>'+d.days.map(a=>'<div>'+esc(a.day)+' · '+a.n+'회</div>').join('')+'</details></section>'

 main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#">홈피드</a> / '+topicNames(p)+'</div><div class="stack"><article class="panel"><div class="tags"><span class="tag">'+kindName[p.kind]+'</span>'+(['tier','world'].includes(p.kind)?'':'<small>'+esc(p.cat)+'</small>')+'</div><h1>'+markedTitle(p)+'</h1><div class="meta">'+author(p.author,p.avatar)+' · '+date(p.created)+'</div>'+(p.templateOrigin?'<p class="template-origin">원작자: '+esc(p.templateOrigin.author)+'</p>':'')+imageMarkup(p.thumbnail,'article-thumb')+'<div class="bodytext rich-document">'+richMarkup(p)+'</div><div class="controls"><button id="up" class="'+(d.reaction===1?'selected':'')+'">추천 '+p.up+'</button><button id="down" class="'+(d.reaction===-1?'selected':'')+'">비추천 '+p.down+'</button><button id="share">'+shareIcon+' 공유</button>'+(p.mine?'<button id="edit">✎ 수정</button><button id="del">🗑 삭제</button>':'')+'</div></article>'+(p.kind==='poll'?poll:p.kind==='tier'?'<section class="panel" id="tier"></section>':p.kind==='world'?'<section class="panel" id="world"></section>':'')+'<section class="discussion" id="discussion"></section></div></div>'
 async function act(path,data){await api(path,{id:p.id,...data});await route()}
 function bind(id,fn){$(id).onclick=()=>Promise.resolve(fn()).catch(e=>toast(e.message))}
 bind('up',()=>act('react',{val:d.reaction===1?0:1}));bind('down',()=>act('react',{val:d.reaction===-1?0:-1}));bind('share',async()=>{try{await navigator.clipboard.writeText(location.href);toast('게시글 주소를 복사했습니다.')}catch{openModal('<h2>게시글 공유</h2><input readonly value="'+esc(location.href)+'">')}})
 const reportButton=document.createElement('button');reportButton.type='button';reportButton.textContent='⚑ 신고';reportButton.onclick=()=>reportContent(p.id);$('share').after(reportButton)
 if(p.mine){bind('edit',()=>location.hash='write/'+(['tier','world'].includes(p.kind)?p.kind:'post')+'?edit='+p.id);bind('del',async()=>{if(await askConfirm('이 글과 댓글, 참여 결과를 삭제할까요?')){await api('delete',{id:p.id});location.hash=''}})}
 if(p.kind==='poll'){mountPoll($('sportsPoll'),p.id,{question:p.question||p.title,options:p.choices,images:p.pollImages||[],counts,voters:p.votes,maxChoices:p.maxChoices||p.choices.length,choice:d.mine?.choice,multi:!!p.multi,selected:d.mine?(d.mine.selections?JSON.parse(d.mine.selections):[d.mine.choice]):[]})}
 if(p.kind==='tier')tierDetail();if(p.kind==='world')worldDetail();discussion()
}
function discussion(){
 const d=detail,p=d.post,roots=d.comments.filter(c=>!c.parent)
 const selected=c=>c.stance==null?[]:JSON.parse(c.stance)
 const phrase=c=>c.stance==null?'입장 미표시':selected(c).map(i=>p.choices[i]).join(' · ')
 function comment(c,isReply){if(c.deleted)return '<div class="comment deleted-comment '+(isReply?'reply':'')+'">삭제된 댓글입니다.</div>';return '<div class="comment '+(isReply?'reply':'')+'"><div class="meta"><strong>'+author(c.nick,c.avatar)+'</strong>'+(p.kind==='poll'?'<span class="tag">'+esc(phrase(c))+'</span>':'')+(isReply?'<small>↳ '+esc(d.comments.find(r=>r.id===c.parent)?.nick||'삭제된 댓글')+'님에게</small>':'')+'<small>'+date(c.created)+'</small></div><p class="bodytext">'+esc(c.body)+'</p>'+('<button class="tiny" data-point="1" data-cid="'+c.id+'" aria-pressed="'+(c.reaction===1)+'">추천 '+c.up+'</button> <button class="tiny" data-point="-1" data-cid="'+c.id+'" aria-pressed="'+(c.reaction===-1)+'">비추천 '+c.down+'</button> <button class="tiny" data-reply="'+c.id+'">↩ 답글</button>'+(c.mine&&!c.deleted?' <button class="tiny" data-edit-comment="'+c.id+'">✎ 수정</button> <button class="tiny" data-delete-comment="'+c.id+'">🗑 삭제</button>':''))+'</div>'}
 const thread=(c,depth=0)=>comment(c,depth>0)+d.comments.filter(r=>r.parent===c.id).sort((a,b)=>a.id-b.id).map(r=>thread(r,depth+1)).join('')
 const commentScore=(a,b)=>b.up-a.up||a.id-b.id
 const group=arr=>arr.sort(commentScore).map(c=>thread(c)).join('')||'<p class="muted">아직 등록된 의견이 없습니다.</p>'
 const tabs=p.kind==='poll'?'<details class="stance-filter" '+(stance==='all'?'':'open')+'><summary>선택지별 댓글 보기</summary><div class="tabs"><button data-tab="all">전체 대화</button>'+(p.choices.length===2?'<button data-tab="split">두 입장 비교</button>':'')+p.choices.map((s,i)=>'<button data-tab="'+i+'">'+esc(s)+'</button>').join('')+'<button data-tab="hidden">입장 미표시</button></div></details>':''
 const target=d.comments.find(r=>r.id===reply)
 $('discussion').innerHTML='<h3>댓글 '+d.comments.length+'</h3>'+tabs+(stance==='split'?'<div class="split">'+p.choices.map((s,i)=>'<div><h4>'+esc(s)+'</h4>'+group(roots.filter(c=>selected(c).includes(i)))+'</div>').join('')+'</div><h4>입장 미표시</h4>'+group(roots.filter(c=>c.stance==null)):group(roots.filter(c=>stance==='all'||(stance==='hidden'?c.stance==null:selected(c).includes(Number(stance))))))+'<form id="commentform">'+(target?'<div>'+esc(target.nick)+'님에게 답글 <button type="button" class="tiny" id="cancelReply">취소</button></div>':'')+'<div class="comment-heading"><strong>'+(target?'답글':'댓글 달기')+'</strong>'+(p.kind==='poll'?'<label><input type="checkbox" id="public"'+checked(d.mine?.public)+'> 내 댓글에 선택지 공개</label>':'')+'</div><label class="formlabel"><span class="sr-only">'+(target?'답글':'댓글 달기')+'</span><textarea name="body" maxlength="1500" required placeholder="생각과 그 이유를 들려주세요."></textarea></label><span class="notice"></span><button class="primary">'+(target?'답글 등록':'댓글 등록')+'</button></form>'
 if(p.kind==='poll')$('public').onchange=()=>{if(d.mine)api('vote',{id:p.id,choice:d.mine.choice,choices:d.mine.selections?JSON.parse(d.mine.selections):[d.mine.choice],public:$('public').checked}).then(route).catch(e=>toast(e.message))}
 $('discussion').querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('on',b.dataset.tab===stance);b.onclick=()=>{stance=b.dataset.tab;reply=null;discussion()}})
 $('discussion').querySelectorAll('[data-point]').forEach(b=>b.onclick=async()=>{try{await api('comment-react',{id:p.id,cid:Number(b.dataset.cid),val:b.getAttribute('aria-pressed')==='true'?0:Number(b.dataset.point)});await route()}catch(e){toast(e.message)}})
 $('discussion').querySelectorAll('[data-edit-comment]').forEach(b=>b.onclick=async()=>{const c=d.comments.find(x=>x.id===Number(b.dataset.editComment)),body=await askText('댓글 수정',c.body);if(body===null)return;try{await api('comment-edit',{id:p.id,cid:c.id,body});await route()}catch(e){toast(e.message)}})
 $('discussion').querySelectorAll('[data-delete-comment]').forEach(b=>b.onclick=async()=>{if(!await askConfirm('댓글을 삭제할까요?'))return;try{await api('comment-delete',{id:p.id,cid:Number(b.dataset.deleteComment)});await route()}catch(e){toast(e.message)}})
 $('discussion').querySelectorAll('[data-reply]').forEach(b=>{const report=document.createElement('button');report.type='button';report.className='tiny';report.textContent='⚑ 신고';report.onclick=()=>reportContent(p.id,Number(b.dataset.reply));b.after(report)})
 $('discussion').querySelectorAll('[data-reply]').forEach(b=>b.onclick=()=>{reply=Number(b.dataset.reply);discussion();$('commentform').elements.body.focus()});if($('cancelReply'))$('cancelReply').onclick=()=>{reply=null;discussion()}
 submit('commentform',async data=>{await api('comment',{id:p.id,body:data.body,parent:reply});reply=null;await route()})
}
function profileFields(u){
 const input=(name,title,max)=>'<label class="formlabel">'+title+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(u[name]??'')+'"></label>'
 return '<label class="formlabel">프로필 사진<input id="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="controls"><img class="profile-photo" id="photoPreview" alt="프로필 사진 미리보기" '+(u.avatar?'src="/api/avatar?id='+Number(u.avatar)+'"':'hidden')+'><button type="button" id="removePhoto">사진 지우기</button></div><fieldset><legend>관심 설정</legend><div class="tags">'+state.categories.map(c=>'<label><input name="interests" type="checkbox" value="'+esc(c)+'"'+checked((u.interests||[]).includes(c)||(c==='영화·애니·드라마'&&(u.interests||[]).includes('영화'))||(c==='음식·요리'&&(u.interests||[]).includes('음식'))||(c==='시험·교육'&&(u.interests||[]).includes('시험'))||(c==='취업·직장'&&(u.interests||[]).includes('직장')))+'> '+esc(c)+'</label>').join('')+'</div><label class="formlabel interest-input">관심 분야 직접 입력<input id="customInterests" maxlength="40" placeholder="입력 후 Enter"></label><div class="tags" id="interestChips"></div></fieldset><small>이름, 나이, 성별, 거주지와 관심 분야는 선택 사항입니다. 동의한 나이와 성별은 익명 통계에 반영됩니다.</small>'+input('name','이름',60)+'<label class="formlabel">나이<input type="number" min="0" max="130" name="age" value="'+esc(u.age??'')+'"></label>'+'<label class="formlabel">성별<select name="gender"><option value="">선택 안 함</option>'+['남성','여성','기타'].map(g=>'<option'+(u.gender===g?' selected':'')+'>'+g+'</option>').join('')+'</select></label><label class="analysis-consent"><input type="checkbox" id="demographicConsent"'+checked(u.demographicConsent)+'> 나이와 성별을 익명 투표 분석에 제공</label><small>동의한 정보는 선택지별 응답이 3명 이상일 때만 통계로 표시됩니다.</small>'+input('residence','거주지',100)
}
function profile(data){const u=data.me
 main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#">홈피드</a> / 내 정보</div><div class="stack"><section class="panel"><h2>내 정보</h2><p class="muted">아이디 · '+esc(u.login)+'</p><form id="profileForm"><label class="formlabel">닉네임<input name="nick" required maxlength="24" value="'+esc(u.nick)+'"></label>'+profileFields(u)+'<span class="notice"></span><button class="primary">프로필 저장</button></form><details><summary>비밀번호 변경</summary><form id="pwForm"><input name="current" type="password" aria-label="현재 비밀번호" placeholder="현재 비밀번호" required><input name="password" type="password" aria-label="새 비밀번호" placeholder="새 비밀번호 (8자 이상)" minlength="8" required><span class="notice"></span><button>변경</button></form></details><button id="logout">로그아웃</button></section></div></div>'
 const custom=new Set((u.interests||[]).filter(t=>![...state.categories,'영화','음식','시험','직장'].includes(t)))
 const entry=$('customInterests'),chips=$('profileForm').querySelector('fieldset .tags')
 function paint(){chips.querySelectorAll('[data-custom]').forEach(n=>n.remove());for(const name of custom){const label=document.createElement('label');label.dataset.custom='1';const input=document.createElement('input');input.type='checkbox';input.checked=true;input.value=name;input.onchange=()=>{if(!input.checked){custom.delete(name);paint()}};label.append(input,document.createTextNode(' '+name));chips.append(label)}}
 function addInterest(){const name=entry.value.trim();if(!name)return;const preset=[...$('profileForm').querySelectorAll('[name=interests]')].find(f=>f.value===name);if(preset)preset.checked=true;else custom.add(name);entry.value='';paint()}
 entry.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();addInterest()}}
 paint()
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
 submit('profileForm',async d=>{addInterest();d.interests=new FormData($('profileForm')).getAll('interests').concat([...custom]);d.photo=pendingPhoto;d.demographicConsent=$('demographicConsent').checked;await api('profile',d);await route();toast('프로필을 저장했습니다.')});submit('pwForm',async d=>{await api('password',d);await route();toast('비밀번호를 변경했습니다.')});$('logout').onclick=async()=>{try{await api('logout',{});location.hash=''}catch(e){toast(e.message)}}
}
route()

