function safeRich(value){
 const input=document.createElement('template'),out=document.createElement('div')
 input.innerHTML=String(value||'')
 function copy(node,parent){
  if(node.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(node.data));return}
  if(node.nodeType!==Node.ELEMENT_NODE||['SCRIPT','STYLE','IFRAME','SVG','MATH','TEMPLATE'].includes(node.tagName))return
  if(node.tagName==='IMG'){
   if(/^\d{1,2}$/.test(node.dataset.asset||'')){const img=document.createElement('img');img.dataset.asset=node.dataset.asset;parent.append(img)}return
  }
  const tag=node.tagName.toLowerCase()
  const dest=['p','div','span','br','strong','b','i','em','u','s','strike','del','mark','table','tbody','thead','tr','td','th'].includes(tag)?document.createElement(tag):parent
  if(dest!==parent){
   if(['12px','14px','16px','19px','23px','29px','36px'].includes(node.style.fontSize))dest.style.fontSize=node.style.fontSize
   if(/^(#[0-9a-f]{3,8}|rgb\([\d ,]+\))$/i.test(node.style.color))dest.style.color=node.style.color
   if(['Arial','Malgun Gothic','Georgia','Times New Roman','Courier New'].includes(node.style.fontFamily.replaceAll('"','')))dest.style.fontFamily=node.style.fontFamily
   if(/^(#[0-9a-f]{3,8}|rgb\([\d ,]+\))$/i.test(node.style.backgroundColor))dest.style.backgroundColor=node.style.backgroundColor
   const align=node.style.textAlign||node.getAttribute('align');if(['left','right','center','justify'].includes(align))dest.style.textAlign=align
   parent.append(dest)
  }
  for(const child of node.childNodes)copy(child,dest)
 }
 for(const n of input.content.childNodes)copy(n,out)
 return out.innerHTML
}
const sectionOf=p=>p.kind==='tier'?'tier':p.kind==='world'?'world':'post'
 const sectionName={post:'일반 게시판',tier:'티어리스트 게시판',world:'이상형월드컵 게시판'}
 const catURL=(c,section='post')=>'#b/'+section+'/'+encodeURIComponent(c)
const topicNames=p=>['tier','world'].includes(p.kind)?'<a href="#b/'+sectionOf(p)+'">'+sectionName[sectionOf(p)]+'</a>':(p.cats||[p.cat]).map(c=>'<a href="'+catURL(c,sectionOf(p))+'">'+esc(c)+'</a>').join(' · ')
const searchFields={all:'전체',interest:'관심 분야',title:'제목',body:'내용',author:'작성자'}
const searchControl=id=>'<label class="sr-only" for="'+id+'">검색 범위</label><select id="'+id+'" aria-label="검색 범위">'+Object.entries(searchFields).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>'
function searchMatch(p,query,scope){const value={interest:(p.cats||[]).join(' '),title:p.title,body:p.body,author:p.author};return (scope==='all'?Object.values(value):[value[scope]]).some(v=>searchKey(v).includes(searchKey(query)))}
const searchKey=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const popularity=p=>{
 const age=Math.max(0,(Date.now()-new Date(p.created.replace(' ','T')+'Z').getTime())/3600000)
 return (p.views+4*(p.up-p.down)+3*p.comments+p.votes)/(1+age/48)
}
const byPopularity=(a,b)=>popularity(b)-popularity(a)||b.created.localeCompare(a.created)||b.id-a.id
const progressShape=items=>JSON.stringify(items.map(i=>[i.name,i.image?.length||0,i.video||null]))
function boardOf(p){return p.board||{labels:[...'SABCD'],items:(p.choices||[]).map(name=>({name})),order:Array.from({length:5},()=>[])}}
function writeLinks(cat='',section='post'){
 const suffix=cat?'?cat='+encodeURIComponent(cat):''
 const label={post:'게시글 작성',tier:'티어리스트 작성',world:'이상형 월드컵 작성'}
 return '<div class="controls"><a class="btn primary" href="#write/'+section+suffix+'">'+label[section]+'</a><a class="btn" href="#drafts">임시저장함</a></div>'
}
function homeFeed(page,term='',mode='live'){
 const groups=[]
 for(const section of ['post'])for(const name of state.categories){
  const posts=state.posts.filter(p=>sectionOf(p)===section&&p.cats.includes(name)).sort(byPopularity)
  if(mode==='favorites'&&!state.favorites.includes(name))continue
  groups.push({name,section,posts,score:posts.length?Math.max(0,...posts.map(popularity)):0})
 }
 if(mode==='favorites')for(const section of ['tier','world']){const posts=state.posts.filter(p=>sectionOf(p)===section&&p.cats.some(c=>state.favorites.includes(c))).sort(byPopularity);if(posts.length)groups.push({name:sectionName[section],section,posts,score:Math.max(0,...posts.map(popularity))})}
 groups.sort((a,b)=>b.score-a.score||b.posts.length-a.posts.length)
 main.innerHTML='<section class="hero"><div><div class="eyebrow">CONTRO / COMMUNITY</div><h1>모든 논란과 이슈를 환영합니다.</h1><p>관심 있는 주제에서 오늘의 인기 토론을 만나보세요.</p></div><div class="art" aria-hidden="true"><i class="speech">✓</i><i class="speech b">≠</i></div></section><div class="row feed-actions">'+searchControl('homeScope')+'<label class="search">'+icon('search')+'<input id="catFind" type="search" aria-label="게시판 검색" placeholder="검색어 검색"><button type="button" id="catSearch" aria-label="게시판 검색 실행">검색</button></label>'+writeLinks()+'</div><div class="feed-tabs"><a class="btn '+(mode==='live'?'on':'')+'" href="#home/1">Live 핫글</a><a class="btn '+(mode==='favorites'?'on':'')+'" href="#home/1?mode=favorites">내 관심분야 게시판</a></div><div class="feed-grid"></div><nav aria-label="홈피드 페이지" class="pager"></nav>'
 const field=$('catFind');field.value=term
 function draw(page){
  const query=field.value.trim(),scope=$('homeScope').value
  if(mode==='live'){
   const rows=state.posts.filter(p=>!query||searchMatch(p,query,scope)).sort(byPopularity),pages=Math.ceil(rows.length/30)
   page=Math.max(1,Math.min(pages,Number(page)||1));const grid=main.querySelector('.feed-grid');grid.classList.add('live-list')
   grid.innerHTML='<div class="live-head"><span>게시판</span><div class="compact-header"><span>제목</span><span>작성자</span><span>작성일</span><span>조회</span><span>추천</span></div></div>'+rows.slice((page-1)*30,page*30).map(p=>'<div class="live-row"><div class="live-board">'+(p.kind==='poll'||p.kind==='text'?p.cats.map(c=>'<a href="'+catURL(c,'post')+'">'+esc(c)+' 게시판</a>').join(' · '):'<a href="#b/'+sectionOf(p)+'">'+sectionName[sectionOf(p)]+'</a>')+'</div>'+postLink(p)+'</div>').join('')||'<p class="panel">검색 결과가 없습니다.</p>'
   main.querySelector('.pager').innerHTML=Array.from({length:pages},(_,i)=>'<a class="btn '+(page===i+1?'primary':'')+'" href="#home/'+(i+1)+'?mode=live'+(query?'&q='+encodeURIComponent(query):'')+'">'+(i+1)+'</a>').join('');return
  }
  const filtered=groups.map(g=>({...g,posts:query?g.posts.filter(p=>searchMatch(p,query,scope)):g.posts})).filter((g,i)=>query?(g.posts.length||(scope==='interest'&&searchKey(g.name).includes(searchKey(query)))):(mode!=='live'||g.posts.length||i<6))
  const pages=Math.ceil(filtered.length/6);page=Math.max(1,Math.min(pages,Number(page)||1))
  main.querySelector('.feed-grid').innerHTML=filtered.slice((page-1)*6,page*6).map(g=>'<section class="panel feed-card"><h3><a href="'+(g.section==='post'?catURL(g.name,g.section):'#b/'+g.section)+'">'+esc(g.name)+'</a>'+(g.section==='post'?'<small>'+sectionName[g.section]+'</small>':'')+'</h3>'+(g.posts.length?'<ol>'+g.posts.slice(0,3).map(p=>'<li>'+(p.has_thumb?'<img class="feed-thumb" alt="" src="/api/thumb?id='+p.id+'">':'')+'<a href="#p/'+p.id+'">'+markedTitle(p)+'</a><small>댓글 '+p.comments+' · 추천 '+p.up+'</small></li>').join('')+'</ol>':'<p class="muted">아직 게시글이 없습니다.</p>')+'<a class="category-more" href="'+(g.section==='post'?catURL(g.name,g.section):'#b/'+g.section)+'">'+esc(g.name)+(g.section==='post'?' 게시판':'')+' 바로가기</a></section>').join('')||'<p class="panel">'+(mode==='favorites'&&!state.favorites.length?'관심 설정한 게시판이 없습니다.':'검색 결과가 없습니다.')+'</p>'
  main.querySelector('.pager').innerHTML=Array.from({length:pages},(_,i)=>'<a class="btn '+(page===i+1?'primary':'')+'" href="#home/'+(i+1)+'?mode='+mode+(query?'&q='+encodeURIComponent(query):'')+'" aria-label="'+(i+1)+'쪽">'+(i+1)+'</a>').join('')
 }
 $('catSearch').onclick=()=>draw(1);$('homeScope').onchange=()=>draw(1)
 field.oninput=()=>{history.replaceState(history.state,'','#home/1?mode='+mode+(field.value?'&q='+encodeURIComponent(field.value):''));draw(1)}
 draw(page)
}
let galleryNavScroll=0
function gallery(cat,section='post',templates=false){
 if(section!=='post')cat=null
 cat=cat==='음식'?'음식·요리':cat==='영화'?'영화·애니·드라마':cat==='시험'?'시험·교육':cat==='직장'?'취업·직장':cat==='문화·기술'?'과학·기술':cat==='방송'?'방송·연예인':cat
 const list=state.posts.filter(p=>sectionOf(p)===section&&(!cat||p.cats.includes(cat))&&(!templates||(p.openTemplate&&p.worldVisibility!=='friends'&&p.worldVisibility!=='private')))
 const showBoard=section==='post'&&!cat
 const title=templates?'공개 '+(section==='tier'?'티어리스트':'이상형월드컵')+' 템플릿':cat?cat+' - '+sectionName[section].replace('일반 게시판','일반게시판'):sectionName[section]
 main.innerHTML='<div class="breadcrumbs"><a href="#">홈피드</a> / '+esc(title)+'</div><section class="galleryHead">'+(!cat?'':'<button id="favorite" class="btn">'+(state.favorites.includes(cat)?'★ 관심 해제':'☆ 관심 설정')+'</button>')+'<h1>'+esc(title)+'</h1>'+writeLinks(cat||'',section)+'</section>'+(['tier','world'].includes(section)?'<div class="template-tabs"><a class="btn '+(!templates?'on':'')+'" '+(!templates?'aria-current="page"':'')+' href="#b/'+section+'">게시글</a><a class="btn '+(templates?'on':'')+'" '+(templates?'aria-current="page"':'')+' href="#templates/'+section+'">공개 '+(section==='tier'?'티어리스트':'이상형월드컵')+' 템플릿</a></div>':'')+(section==='post'?'<nav class="filters gallery-nav" aria-label="게시판 이동"><a class="btn '+(!cat?'on':'')+'" href="#b/post">전체</a>'+state.categories.map(c=>'<a class="btn '+(cat===c?'on':'')+'" href="'+catURL(c,'post')+'">'+esc(c)+'</a>').join('')+'</nav>':'')+'<div class="row sectionhead"><h2>게시글 '+list.length+'</h2><div class="controls">'+searchControl('galleryScope')+'<input id="gallerySearch" aria-label="게시글 검색" placeholder="검색어 검색"><select id="gallerySort" aria-label="정렬"><option value="latest">최신순</option><option value="popular"'+(templates?' selected':'')+'>인기순</option><option value="up">추천순</option><option value="views">조회순</option></select></div></div>'+(showBoard?'<div class="live-head"><span>게시판</span><div class="compact-header"><span>제목</span><span>작성자</span><span>작성일</span><span>조회</span><span>추천</span></div></div>':'<div class="compact-header"><span>제목</span><span>작성자</span><span>작성일</span><span>조회</span><span>추천</span></div>')+'<div class="list" id="galleryList"></div><nav class="pager" id="galleryPages" aria-label="게시글 페이지"></nav>'
 const categoryNav=main.querySelector('.gallery-nav');if(categoryNav){for(const c of (state.boardOrder||state.categories)){const a=[...categoryNav.querySelectorAll('a')].find(link=>link.getAttribute('href')===catURL(c,'post'));if(a)categoryNav.append(a)}categoryNav.scrollLeft=galleryNavScroll;categoryNav.addEventListener('scroll',()=>{galleryNavScroll=categoryNav.scrollLeft},{passive:true});categoryNav.addEventListener('click',()=>{galleryNavScroll=categoryNav.scrollLeft})}
 if(cat)$('favorite').onclick=async()=>{try{await api('favorite',{category:cat,value:!state.favorites.includes(cat)});await route()}catch(e){toast(e.message)}}
 let page=1
 function draw(){const term=searchKey($('gallerySearch').value),rows=list.filter(p=>searchMatch(p,term,$('galleryScope').value));if($('gallerySort').value==='popular')rows.sort(byPopularity);if($('gallerySort').value==='up')rows.sort((a,b)=>b.up-a.up);if($('gallerySort').value==='views')rows.sort((a,b)=>b.views-a.views);const pages=Math.ceil(rows.length/30);page=Math.max(1,Math.min(page,pages||1));$('galleryList').innerHTML=rows.slice((page-1)*30,page*30).map(p=>showBoard?'<div class="live-row"><div class="live-board">'+p.cats.map(c=>'<a href="'+catURL(c,'post')+'">'+esc(c)+' 게시판</a>').join(' · ')+'</div>'+postLink(p)+'</div>':postLink(p)).join('')||'<p class="panel">표시할 게시글이 없습니다.</p>';$('galleryPages').innerHTML=Array.from({length:pages},(_,i)=>'<button type="button" data-page="'+(i+1)+'" '+(page===i+1?'class="primary"':'')+'>'+(i+1)+'</button>').join('')}
 $('galleryPages').onclick=e=>{const b=e.target.closest('[data-page]');if(b){page=Number(b.dataset.page);draw()}};$('gallerySearch').oninput=()=>{page=1;draw()};$('galleryScope').onchange=()=>{page=1;draw()};$('gallerySort').onchange=()=>{page=1;draw()};draw()
}
function templateGallery(section){gallery(null,section,true)}
function draftList(rows){
 return '<section class="panel"><h3>임시저장함</h3>'+(rows.map(r=>'<p><a href="#write/'+r.kind+'?draft='+encodeURIComponent(r.id)+'"><span class="tag">'+(r.kind==='tier'?'티어리스트':r.kind==='world'?'이상형 월드컵':'게시글')+'</span> '+esc(r.title||'제목 없음')+'</a> <small>'+date(r.updated)+'</small> <button type="button" class="tiny" data-draft-delete="'+esc(r.id)+'">🗑 삭제</button></p>').join('')||'<p class="muted">임시저장한 글이 없습니다.</p>')+'</section>'
}

function categoryFields(values){
 return '<fieldset><legend>카테고리</legend><div class="tags category-picks">'+[...new Set([...state.categories,...(values.cats||[])])].map(c=>'<label><input type="checkbox" name="cats" value="'+esc(c)+'"'+checked(values.cats?.includes(c))+'><span>'+esc(c)+'</span></label>').join('')+'</div><label class="formlabel custom-category">게시판 직접 입력<input id="customCategory" maxlength="40" placeholder="입력 후 Enter"></label><small class="category-note">선택하지 않으면 기타에 게시됩니다.</small></fieldset>'
}
async function commonsImages(term,offset){
 const params=new URLSearchParams({action:'query',generator:'search',gsrsearch:term+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'12',gsroffset:String(offset),prop:'imageinfo',iiprop:'url',iiurlwidth:'300',format:'json',origin:'*'})
 const r=await fetch('https://commons.wikimedia.org/w/api.php?'+params);if(!r.ok)throw Error()
 const v=await r.json();return {images:Object.values(v.query?.pages||{}).filter(p=>p.imageinfo?.[0]?.thumburl).map(p=>({name:p.title.replace(/^File:/,''),image:p.imageinfo[0].thumburl,source:p.imageinfo[0].descriptionurl})),next:v.continue?.gsroffset}
}
async function writer(type,params,seq){
 const key=params.get('draft'),draft=key?await api('draft?id='+encodeURIComponent(key)):null
 const id=draft?.id??params.get('edit')
 const prior=id!=null?(await api('post?id='+encodeURIComponent(id))).post:null
 const template=['tier','world'].includes(type)&&!draft&&!prior&&params.has('from')?await api('template?id='+encodeURIComponent(params.get('from'))):null
 if(seq!==serial)return
 if(prior&&!prior.mine)throw Error('작성자만 수정할 수 있습니다.')
 const v=draft||prior||template||{cats:params.has('cat')?[params.get('cat')]:[]}
 const draftKey=key||crypto.randomUUID()
 const world=type==='world',tier=type==='tier'||world
 if(world){worldWriter(v,prior,draftKey);return}
 main.innerHTML='<div class="detail"><div class="breadcrumbs"><a href="#">홈피드</a> / '+(world?'이상형 월드컵':tier?'티어리스트':'게시글')+'</div><h1>'+(world?'이상형 월드컵':tier?'티어리스트':'게시글')+' '+(prior?'수정':'작성')+'</h1><form class="'+(tier?'writer tier-writer':'panel writer')+'" id="writer">'+(tier?'<div class="panel tier-writer-main">':'')+categoryFields(v)+'<label class="formlabel">제목<input name="title" maxlength="100" required></label>'+(tier?'<label class="formlabel">내용<textarea name="body" maxlength="5000"></textarea></label><section id="tierTools"></section></div><div class="panel tier-writer-actions"><label><input type="checkbox" name="openTemplate"> 티어리스트 템플릿 공개</label>':'<label class="formlabel">썸네일 (선택)<input id="thumbnail" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label><div id="thumbPreview"></div><label>본문<textarea name="body"></textarea></label>')+'<p role="status" aria-live="polite"></p><div class="controls"><button type="button" id="draftSave">임시저장</button><button type="submit" class="primary">'+(prior?'수정 저장':'게시하기')+'</button></div>'+(tier?'</div>':'')+'</form></div>'
 const form=$('writer'),status=form.querySelector('[role=status]');form.elements.title.value=v.title||''
 $('customCategory').onkeydown=e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();const name=e.target.value.trim();if(!name)return;let input=[...form.querySelectorAll('[name=cats]')].find(x=>x.value===name);if(!input){const label=document.createElement('label');input=document.createElement('input');input.type='checkbox';input.name='cats';input.value=name;const span=document.createElement('span');span.textContent=name;label.append(input,span);form.querySelector('.category-picks').append(label)}input.checked=true;e.target.value=''} 
 let readFields
 if(tier){
  form.elements.openTemplate.checked=!!v.openTemplate;confirmTemplate(form.elements.openTemplate,'티어리스트')
  const read=postEditorExtras(form,v);$('toolbarPoll').hidden=true
  const model=structuredClone(boardOf(v))
  mountTierTools(form,model,status)
  if(world){$('addRank').hidden=true;form.querySelector('.tier-board').hidden=true;form.elements.openTemplate.closest('label').hidden=true;form.querySelector('#activityBoard h3').textContent='월드컵 후보';form.querySelector('#activityBoard .note').textContent='텍스트 또는 사진으로 후보를 추가하세요.'}
  readFields=()=>({...read(true),kind:world?'world':'tier',board:model,openTemplate:form.elements.openTemplate.checked})
 }else{
  const locked=prior?.kind==='poll'?{question:prior.question||prior.title,options:prior.choices,multi:!!prior.multi,maxChoices:prior.maxChoices||prior.choices.length,images:prior.pollImages||[]}:null
  const read=postEditorExtras(form,{...v,poll:locked})
  let thumb=v.thumbnail||null
  const paintThumb=()=>{$('thumbPreview').innerHTML=thumb?imageMarkup(thumb)+' <button type="button" id="clearThumb">썸네일 제거</button>':'';if($('clearThumb'))$('clearThumb').onclick=()=>{thumb=null;$('thumbnail').value='';paintThumb()}}
  paintThumb();$('thumbnail').onchange=async e=>{try{thumb=await mediaSource(e.target.files[0]);paintThumb()}catch(err){status.textContent=err.message}}
  if(!locked&&draft?.pollOpen){$('toolbarPoll').click();$('pollMulti').checked=!!draft.pollMulti;$('pollMulti').onchange();form.elements.pollQuestion.value=draft.pollQuestion||'';const opts=draft.pollOptions||[];while(form.querySelectorAll('[name=pollChoice]').length<Math.min(15,opts.length))$('addPollChoice').click();form.querySelectorAll('[name=pollChoice]').forEach((f,i)=>{f.value=opts[i]||'';const image=draft.pollImagesDraft?.[i];if(image){f.closest('.poll-choice').dataset.image=image;const preview=f.closest('.poll-choice').querySelector('img');preview.src=image;preview.hidden=false}});if(draft.pollLimit)$('pollLimit').value=draft.pollLimit}
  readFields=partial=>{const extras=read(partial),poll=locked||extras.poll;return {...extras,kind:poll?'poll':'text',choices:poll?.options||[],question:poll?.question,multi:!!poll?.multi,maxChoices:poll?.maxChoices,pollImages:poll?.images||[],thumbnail:thumb,pollOpen:!!$('pollEditor')&&!$('pollEditor').hidden,pollMulti:!!$('pollMulti')?.checked,pollLimit:$('pollLimit')?.value,pollQuestion:form.elements.pollQuestion?.value,pollImagesDraft:[...form.querySelectorAll('.poll-choice')].map(row=>row.dataset.image||null),pollOptions:[...form.querySelectorAll('[name=pollChoice]')].map(f=>f.value)}}
 }
 async function save(partial){
  if(form.dataset.busy)return
  form.dataset.busy='1';try{
   const data={...readFields(partial),id:prior?.id,type,key:draftKey,templateSourceId:v.templateSourceId??v.templateOrigin?.id,title:form.elements.title.value,cats:new FormData(form).getAll('cats')}
   const r=await api(partial?'draft':prior?'edit':'create',data)
   if(partial){history.replaceState(history.state,'','#write/'+type+'?draft='+draftKey);status.textContent='임시저장했습니다. 임시저장함에서 이어 쓸 수 있습니다.'}else navPost(r.id)
  }catch(e){status.textContent=e.message}finally{delete form.dataset.busy}
 }
 form.onsubmit=e=>{e.preventDefault();save(false)};$('draftSave').onclick=()=>save(true)
}
function confirmTemplate(input,label){input.addEventListener('change',async()=>{if(input.checked&&!await askConfirm('템플릿을 공개하면 다른 이용자가 이 '+label+'의 항목을 복사해 자신의 게시글을 만들 수 있으며 원작자가 표시됩니다. 공개할까요?'))input.checked=false})}
async function toggleFullscreen(node){try{if(document.fullscreenElement){await document.exitFullscreen()}else if(node.requestFullscreen){await node.requestFullscreen()}else node.classList.toggle('expanded-view')}catch{node.classList.toggle('expanded-view')}}
async function tierDetail(){
 const {post:p,rankings}=detail,board=boardOf(p),root=$('tier'),own=rankings.find(r=>r.mine),saved=(await api('progress?id='+p.id)).progress
 root.innerHTML='<section class="tier-section"><h2>원본 티어리스트</h2>'+readOnlyTier(board)+'<div class="controls">'+(own?'':'<button id="joinTier" class="primary">참여하기</button>')+'<button id="exportBoard">⬇ 이미지 저장</button><button id="shareTier">'+shareIcon+' 공유</button>'+(p.openTemplate?'<a class="btn" href="#write/tier?from='+p.id+'">이 틀로 새 티어리스트 작성</a>':'')+'</div></section><p role="status" id="tierStatus"></p><div id="participant"></div><section id="mineTier"></section><section id="average"></section>'
 const format=(id,model)=>bindTierExport($(id),$('tierStatus'),p.title,model)
 format('exportBoard',board)
 $('shareTier').onclick=async()=>{try{await navigator.clipboard.writeText(location.href.split('?')[0]);toast('주소를 복사했습니다.')}catch{openModal('<h2>공유</h2><input readonly value="'+esc(location.href.split('?')[0])+'">')}}
 if(own){const order=JSON.parse(own.ranks);$('mineTier').innerHTML='<details class="tier-section"><summary>내 티어리스트</summary>'+readOnlyTier({...board,order})+'<div class="controls"><button id="joinTier">✎ 내 티어 수정</button><button id="exportMine">⬇ 이미지 저장</button><button id="deleteRank">🗑 참여 삭제</button></div></details>';format('exportMine',{...board,order});$('deleteRank').onclick=async()=>{if(await askConfirm('내 티어 참여 결과를 삭제할까요?'))try{await api('rank-delete',{id:p.id});await route()}catch(e){toast(e.message)}}}
 const sums={}
 for(const r of rankings)JSON.parse(r.ranks).forEach((row,i)=>row.forEach((n,j)=>{sums[n]??=[0,0,0];sums[n][0]+=i;sums[n][1]+=j;sums[n][2]++}))
 for(const sum of Object.values(sums)){sum[0]/=sum[2];sum[1]/=sum[2]}
 $('average').innerHTML='<details class="tier-section"><summary>평균 티어리스트</summary><div id="averageBoard"></div></details>'
 showResults($('averageBoard'),{kind:'tier',board},{count:rankings.length,averages:sums})
 $('joinTier').onclick=()=>{const valid=saved?.kind==='tier'&&saved.shape===progressShape(board.items)&&Array.isArray(saved.order)&&saved.order.length===board.labels.length;const model={...board,order:valid?saved.order:own?JSON.parse(own.ranks):board.labels.map(()=>[])};const el=$('participant');el.innerHTML='<section class="tier-section"><div class="tier-edit-heading"><h3>내 티어리스트 편집</h3><button type="button" id="tierFullscreen">⛶ 전체화면</button></div>'+editorBoard()+'<div class="controls"><button id="saveTierProgress">임시저장</button><button id="submitRank" class="primary">완료</button><button id="exportRank">⬇ 이미지 저장</button></div></section>';tiles(el,model,false);$('tierFullscreen').onclick=()=>toggleFullscreen(el);format('exportRank',model);$('saveTierProgress').onclick=async()=>{try{await api('progress-save',{id:p.id,progress:{kind:'tier',shape:progressShape(board.items),order:model.order}});toast('참여 내용을 임시저장했습니다.')}catch(e){toast(e.message)}};$('submitRank').onclick=async()=>{try{await api('rank',{id:p.id,order:model.order});await api('progress-delete',{id:p.id});await route();toast('내 순위를 저장했습니다.')}catch(e){toast(e.message)}}}
 if(own&&new URLSearchParams(location.hash.split('?')[1]).has('editRank')){$('mineTier').querySelector('details').open=true;$('joinTier').click()}
}
function mountTierTools(form,model,status){
  $("tierTools").innerHTML=    '<button type="button" id="addRank">등급 추가</button>'+
    '<div id="activityBoard">'+editorBoard()+'</div>'+'<div class="asset-controls"><input id="itemName" placeholder="항목 이름" maxlength="80" aria-label="항목 이름"><button type="button" id="addItem">항목 추가</button><label>PC 이미지 추가<input id="itemFiles" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif"></label></div><div class="asset-controls"><input id="imageTerm" placeholder="검색어 검색" aria-label="이미지 검색어"><button type="button" id="imageSearch">이미지 검색</button></div><div id="imageResults"></div><p class="note">복사한 이미지는 이 편집 화면에서 붙여넣어 보관함에 담을 수 있습니다.</p>';
  const redraw=tiles($("activityBoard"),model,true);
  $("activityBoard").querySelector(".tier-pool").focus({preventScroll:true});
  function add(name,image,source=null) {
    const label=name.trim().slice(0,80);
    if (!label) throw new Error("항목 이름을 입력하세요.");
    model.items.push({name:label,image,source});
    redraw();
  }
  form.addEventListener("keydown",event=>{
    if(event.key!=="Enter" || event.isComposing || !(event.target instanceof HTMLInputElement) || event.target.type==="file")return;
    event.preventDefault();
    if(event.target.id==="itemName")$("addItem").click();
    else if(event.target.id==="imageTerm")$("imageSearch").click();
    else event.target.blur();
  });
  form.onpaste=async event=>{
    if(event.target.closest('#postEditor'))return;
    const files=clipboardPictures(event);
    if(!files.length||!form.isConnected)return;
    event.preventDefault();
    try{
      for(const file of files)add("붙여넣은 이미지 "+(model.items.length+1),await mediaSource(file));
      status.textContent="보관함에 추가했습니다.";
    }catch(error){status.textContent=error.message;}
  };
  $("addRank").onclick=()=>{
    if(model.labels.length>=12) return;
    let name="등급 "+(model.labels.length+1);
    while(model.labels.includes(name)) name+=" +";
    model.labels.push(name);model.order.push([]);redraw();
  };
  $("addItem").onclick=()=>{try{add($("itemName").value,null);$("itemName").value="";status.textContent="";}catch(e){status.textContent=e.message;}};
  $("itemFiles").onchange=async event=>{
    try {
      for (const file of event.target.files) add(file.name.replace(/\.[^.]+$/,""),await mediaSource(file));
      status.textContent="";
    } catch(error){status.textContent=error.message;}
    event.target.value="";
  };
  let searchRun=0, observer;
  $("imageSearch").onclick=()=>{
    const term=$("imageTerm").value.trim(), target=$("imageResults");
    if(!term)return;
    const task=++searchRun;
    observer?.disconnect();
    target.innerHTML='<div class="image-grid"></div><p role="status"></p><button type="button" class="more-images">사진 더 보기</button>';
    const grid=target.firstElementChild, statusLine=target.children[1], more=target.lastElementChild;
    let next=0, loading=false;
    async function loadPage(){
      if(loading||next===null||task!==searchRun||!target.isConnected)return;
      loading=true;more.disabled=true;statusLine.textContent="검색 중…";
      try{
        const page=await commonsImages(term,next);
        if(task!==searchRun||!target.isConnected)return;
        for(const item of page.images){
          const card=document.createElement("div");
          card.innerHTML='<button type="button" aria-label="'+esc(item.name)+' 추가" title="보관함에 추가">'+imageMarkup(item.image,"item-picture")+'</button><a href="'+esc(item.source)+'" target="_blank" rel="noopener noreferrer">출처</a>';
          card.firstElementChild.onclick=()=>{
            try {add(item.name,item.image,item.source);status.textContent="보관함에 추가했습니다.";}
            catch(error){status.textContent=error.message;}
          };
          grid.append(card);
        }
        next=page.next??null;
        statusLine.textContent=!grid.childElementCount&&next===null?"검색 결과가 없습니다.":"";
        more.hidden=next===null;
        if(next===null)observer?.disconnect();
      }catch{statusLine.textContent="검색에 연결하지 못했습니다. 사진 더 보기를 눌러 다시 시도하세요.";}
      finally{loading=false;more.disabled=false;}
    }
    more.onclick=loadPage;
    observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))void loadPage();},{root:target,rootMargin:"120px"});
    observer.observe(more);
    void loadPage();
  };
}

function bindClipLoop(frame,clip){
 if(!clip?.end)return
 const send=(func,args=[])=>frame.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}), 'https://www.youtube.com')
 const listener=event=>{if(!frame.isConnected){window.removeEventListener('message',listener);return}if(event.origin!=='https://www.youtube.com'||event.source!==frame.contentWindow)return;let msg;try{msg=typeof event.data==='string'?JSON.parse(event.data):event.data}catch{return}if(msg?.event==='onStateChange'&&msg.info===0){send('seekTo',[clip.start,true]);send('playVideo')}}
 window.addEventListener('message',listener)
 frame.addEventListener('load',()=>{frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'contro'}),'https://www.youtube.com');send('addEventListener',['onStateChange'])},{once:true})
}
async function worldDetail(){
 const p=detail.post,items=boardOf(p).items,root=$('world');let round=[],next=[],match=0,locked=false;let saved=(await api('progress?id='+p.id)).progress
 const options=[];for(let n=2;n<=items.length;n*=2)options.unshift(n)
 root.innerHTML='<h2>이상형 월드컵</h2><p>후보 수를 선택하고 더 마음에 드는 쪽을 고르세요.</p><div class="controls"><label>시작 라운드 <select id="worldSize">'+options.map(n=>'<option>'+n+'</option>').join('')+'</select></label><button id="worldStart" class="primary">대결 시작</button><button type="button" id="worldFullscreen">⛶ 전체화면</button>'+(p.openTemplate?'<a class="btn" href="#write/world?from='+p.id+'">이 틀로 새 월드컵 작성</a>':'')+'</div><div id="worldMatch"></div><details class="world-results"><summary>누적 결과</summary><section id="worldStats"></section></details>'
 $('worldFullscreen').onclick=()=>toggleFullscreen(root)
 async function stats(){const rows=await api('world-results?id='+p.id),total=rows.reduce((n,r)=>n+r.n,0);$('worldStats').innerHTML=(rows.sort((a,b)=>b.n-a.n).map(r=>{const item=items[r.winner]||{};const media=item.video?'<iframe class="result-video" title="후보 동영상" referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube.com/embed/'+encodeURIComponent(item.video.id)+'?origin='+encodeURIComponent(location.origin)+'&start='+item.video.start+(item.video.end?'&end='+item.video.end:'')+'" allowfullscreen></iframe>':imageMarkup(item.image,'result-image');return '<div class="world-result-row">'+media+'<span>'+esc(item.name||'이미지 후보')+' · '+r.n+'회 ('+Math.round(r.n/total*100)+'%)</span></div>'}).join('')||'<p>아직 참여 결과가 없습니다.</p>')}
 function draw(){
  if(round.length===1){const winner=round[0];$('worldMatch').innerHTML='<h3>최종 우승</h3><div class="world-winner">'+imageMarkup(items[winner].image,'world-image')+'<b>'+esc(items[winner].name||'이미지 후보')+'</b></div><p id="worldStatus">결과 저장 중…</p>';if(!locked){locked=true;api('world-result',{id:p.id,winner}).then(async()=>{await api('progress-delete',{id:p.id});if($('worldStatus'))$('worldStatus').textContent='우승 결과를 저장했습니다.';return stats()}).catch(e=>{$('worldStatus').textContent=e.message;locked=false})}return}
  const video=item=>item.video?'<iframe class="world-video" referrerpolicy="strict-origin-when-cross-origin" title="후보 동영상" src="https://www.youtube.com/embed/'+encodeURIComponent(item.video.id)+'?origin='+encodeURIComponent(location.origin)+'&start='+item.video.start+(item.video.end?'&end='+item.video.end:'')+'&enablejsapi=1" allowfullscreen></iframe><a class="video-fallback" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v='+encodeURIComponent(item.video.id)+'">YouTube에서 열기</a>':''
  const pair=round.slice(match*2,match*2+2);$('worldMatch').innerHTML='<h3>'+(round.length===2?'결승전':round.length+'강')+' · '+(match+1)+' / '+(round.length/2)+'</h3><button type="button" id="saveWorldProgress">임시저장</button><div class="world-pair">'+pair.map(i=>'<div class="world-contender '+(!items[i].video&&!items[i].image?'text-contender':'')+'">'+video(items[i])+imageMarkup(items[i].image,'world-image')+'<button type="button" data-world="'+i+'"><strong>'+esc(items[i].name||'이미지 후보')+'</strong></button></div>').join('')+'</div>'
  $('saveWorldProgress').onclick=async()=>{try{await api('progress-save',{id:p.id,progress:{kind:'world',shape:progressShape(items),round,next,match}});toast('진행 단계를 임시저장했습니다.')}catch(e){toast(e.message)}};
  $('worldMatch').querySelectorAll('.world-contender').forEach((contender,index)=>{const frame=contender.querySelector('.world-video');if(frame)bindClipLoop(frame,items[pair[index]].video)})
  $('worldMatch').querySelectorAll('[data-world]').forEach(b=>b.onclick=()=>{next.push(Number(b.dataset.world));match++;if(match===round.length/2){round=next;next=[];match=0}draw()})
 }
 $('worldStart').onclick=()=>{if(saved?.kind==='world'&&saved.shape===progressShape(items)&&Array.isArray(saved.round)&&Array.isArray(saved.next)&&Number.isInteger(saved.match)&&saved.round.length>=2&&saved.round.length%2===0&&saved.match>=0&&saved.match<saved.round.length/2&&saved.next.length===saved.match&&[...saved.round,...saved.next].every(i=>Number.isInteger(i)&&i>=0&&i<items.length)){round=[...saved.round];next=[...saved.next];match=saved.match;saved=null;locked=false;draw();return}round=items.map((_,i)=>i);for(let i=round.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[round[i],round[j]]=[round[j],round[i]]}round=round.slice(0,Number($('worldSize').value));next=[];match=0;locked=false;draw()};await stats()
}

function worldWriter(v,prior,key){
 const board=structuredClone(boardOf(v)),items=board.items
 main.innerHTML='<div class="detail world-editor"><div class="breadcrumbs"><a href="#b/world">이상형월드컵 게시판</a> / 작성</div><h1>이상형 월드컵 '+(prior?'수정':'작성')+'</h1><form id="worldForm"><section class="panel">'+categoryFields(v)+'<label class="formlabel">제목<input name="title" maxlength="100" required></label><label class="formlabel">설명<textarea name="body" maxlength="5000"></textarea></label></section><section class="panel"><h2>이상형 월드컵 이미지 업로드 <small id="worldCount">총 0개</small></h2><label class="world-upload" id="worldDrop" tabindex="0">여기에 사진이나 움짤을 놓거나 붙여넣거나 클릭해 파일을 선택하세요.<input type="file" id="worldFiles" accept="image/png,image/jpeg,image/webp,image/gif" multiple></label><div class="world-candidates" id="worldCandidates"></div></section><section class="panel"><h2>이상형 월드컵 동영상 링크 추가</h2><label class="formlabel">YouTube 동영상 주소<input id="videoURL" type="url" placeholder="YouTube 주소"></label><div class="controls"><label>시작시간 (초)<input id="videoStart" type="number" min="0" max="86400" value="0"></label><label>종료시간 (초, 선택)<input id="videoEnd" type="number" min="1" max="86400"></label><button id="videoAdd" type="button">동영상 추가</button></div><label class="formlabel">텍스트 후보<input id="worldText" maxlength="80"></label><button id="worldTextAdd" type="button">후보 추가</button></section><section class="panel world-writer-actions"><label><input type="checkbox" name="openTemplate"> 이상형 월드컵 템플릿 공개</label><p role="status" id="worldStatus"></p><div class="controls"><button type="button" id="worldDraft2">임시저장</button><button class="primary" type="submit">'+(prior?'수정 저장':'게시하기')+'</button></div></section></form></div>'
 const form=$('worldForm'),status=$('worldStatus');form.elements.openTemplate.checked=!!v.openTemplate;confirmTemplate(form.elements.openTemplate,'월드컵');if(prior&&prior.worldVisibility!=='public'){form.elements.openTemplate.checked=false;form.elements.openTemplate.disabled=true;form.elements.openTemplate.parentElement.insertAdjacentHTML('afterend','<p class="note">기존 비공개 월드컵의 접근 설정은 유지됩니다. 템플릿은 전체 공개 월드컵에서 사용할 수 있습니다.</p>')}
 form.elements.title.value=v.title||'';form.elements.body.value=v.body||''
 $('customCategory').onkeydown=e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();const name=e.target.value.trim();if(!name)return;let input=[...form.querySelectorAll('[name=cats]')].find(x=>x.value===name);if(!input){const label=document.createElement('label');input=document.createElement('input');input.type='checkbox';input.name='cats';input.value=name;const span=document.createElement('span');span.textContent=name;label.append(input,span);form.querySelector('.category-picks').append(label)}input.checked=true;e.target.value=''}
 function draw(){const area=$('worldCandidates');$('worldCount').textContent='총 '+items.length+'개';area.innerHTML=items.map((item,i)=>'<div class="world-candidate">'+(item.image?imageMarkup(item.image,'candidate-image'):item.video?'<span>▶ YouTube</span>':'<span>텍스트</span>')+'<input data-name="'+i+'" maxlength="80" aria-label="후보 이름" value="'+esc(item.name||'')+'" placeholder="이름 (선택)"><button type="button" data-remove="'+i+'" aria-label="후보 삭제">×</button></div>').join('');area.querySelectorAll('[data-name]').forEach(f=>f.oninput=()=>{items[Number(f.dataset.name)].name=f.value});area.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{items.splice(Number(b.dataset.remove),1);draw()})}
 async function addFiles(files){try{for(const file of files){if(items.length>=100)throw Error('후보는 100개까지 추가할 수 있습니다.');const name=typeof file==='string'?'붙여넣은 이미지 '+(items.length+1):(file.name||'붙여넣은 이미지 '+(items.length+1)).replace(/\.[^.]+$/,'');items.push({name,image:await mediaSource(file)})}draw();status.textContent=''}catch(e){status.textContent=e.message}}
 $('worldFiles').onchange=e=>{addFiles([...e.target.files]);e.target.value=''}
 form.addEventListener('paste',e=>{const files=clipboardPictures(e);if(!files.length)return;e.preventDefault();addFiles(files)});
 form.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target instanceof HTMLInputElement){e.preventDefault();if(e.target.id==='worldText')$('worldTextAdd').click();else if(e.target.id==='videoURL')$('videoAdd').click()}});
 $('worldDrop').ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};$('worldDrop').ondrop=e=>{e.preventDefault();addFiles([...e.dataTransfer.files])}
 $('videoAdd').onclick=()=>{try{const source=videoAddress($('videoURL').value);if(!source||!source.includes('youtube-nocookie.com'))throw Error('YouTube 동영상 주소를 입력하세요.');const id=new URL(source).pathname.split('/').pop(),start=Number($('videoStart').value||0),end=$('videoEnd').value?Number($('videoEnd').value):null;if(!Number.isInteger(start)||start<0||start>86400||(end!==null&&(!Number.isInteger(end)||end<=start||end>86400)))throw Error('종료시간은 시작시간보다 커야 합니다.');if(items.length>=100)throw Error('후보는 100개까지 추가할 수 있습니다.');items.push({name:'동영상 후보 '+(items.length+1),video:{id,start,end}});draw();$('videoURL').value='';status.textContent=''}catch(e){status.textContent=e.message}}
 $('worldTextAdd').onclick=()=>{const name=$('worldText').value.trim();if(!name){status.textContent='후보 이름을 입력하세요.';return}if(items.length>=100){status.textContent='후보는 100개까지 추가할 수 있습니다.';return}items.push({name});$('worldText').value='';draw()}
 async function save(draft){if(form.dataset.busy)return;form.dataset.busy='1';try{const data={type:'world',kind:'world',key,id:prior?.id,templateSourceId:v.templateSourceId??v.templateOrigin?.id,title:form.elements.title.value,body:form.elements.body.value,cats:new FormData(form).getAll('cats'),board:{labels:['S','A','B','C','D'],items,order:[[],[],[],[],[]]},openTemplate:form.elements.openTemplate.checked,worldVisibility:prior?.worldVisibility||v.worldVisibility||'public'};if(new TextEncoder().encode(JSON.stringify(data)).length>1900000)throw Error('첨부 파일의 전체 크기가 너무 큽니다. 이미지 수나 파일 크기를 줄여 주세요.');const result=await api(draft?'draft':prior?'edit':'create',data);if(draft){history.replaceState(history.state,'','#write/world?draft='+key);status.textContent='임시저장했습니다.'}else navPost(result.id)}catch(e){status.textContent=e.message}finally{delete form.dataset.busy}}
 form.onsubmit=e=>{e.preventDefault();save(false)};$('worldDraft2').onclick=()=>save(true);draw()
}
