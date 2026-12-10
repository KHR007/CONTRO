"use strict";
function pastedImages(event) {
  return [...(event.clipboardData?.items||[])].filter(item=>item.kind==="file"&&item.type.startsWith("image/")).map(item=>item.getAsFile()).filter(Boolean);
}
function clipboardPictures(event) {
  const files=pastedImages(event), clipboard=event.clipboardData;if(!clipboard)return files;
  const template=document.createElement("template");
  template.innerHTML=clipboard.getData("text/html");
  const htmlImages=[...template.content.querySelectorAll("img")].flatMap(img=>[img.getAttribute('data-original'),img.getAttribute('data-src'),img.getAttribute('src')]).filter(src=>src&&(src.startsWith('https://')||src.startsWith('data:image/')));
  const uri=clipboard.getData('text/uri-list').split(/\r?\n/).find(line=>line.startsWith('https://'));if(uri)htmlImages.push(uri);const plain=clipboard.getData('text/plain').trim();if(/^https:\/\/[^\s]+\.(gif|webp)(?:[?#].*)?$/i.test(plain))htmlImages.push(plain);
  const gifs=htmlImages.filter(src=>/\.gif(?:[?#]|$)|[?&]format=gif|^data:image\/gif/i.test(src));
  const gifFiles=files.filter(file=>file.type==="image/gif");
  return gifFiles.length?gifFiles:gifs.length?gifs:files.length?files:htmlImages;
}
async function mediaSource(source) {
  if(typeof source==="string"){
    if(/^data:image\/(?:gif|png|jpeg|webp);base64,/i.test(source))return source;
    const address=new URL(source);
    if(address.protocol==="https:"&&!address.username&&!address.password)return address.href;
    throw new Error("HTTPS 이미지 주소나 이미지 파일을 붙여넣으세요.");
  }
  if(source.size>8000000)throw new Error("8MB 이하 파일을 선택하세요.");
  if(source.type!=="image/gif")return localImage(source);
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error("GIF를 읽지 못했습니다."));
    reader.readAsDataURL(source);
  });
}
function videoAddress(value) {
  try {
    const address=new URL(value);
    if(!["http:","https:"].includes(address.protocol))return null;
    const host=address.hostname.replace(/^www\./,"");
    let id;
    if(host==="youtu.be") id=address.pathname.split("/")[1];
    if(["youtube.com","m.youtube.com"].includes(host)) id=address.searchParams.get("v")||address.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
    if(id&&/^[A-Za-z0-9_-]{11}$/.test(id))return "https://www.youtube-nocookie.com/embed/"+id;
    if(host==="vimeo.com"||host==="player.vimeo.com"){
      id=address.pathname.match(/^\/(?:video\/)?(\d+)\/?$/)?.[1];
      if(id)return "https://player.vimeo.com/video/"+id;
    }
  }catch{}
  return null;
}
function bodyMarkup(body) {
  return body.split("\n").map(line=>{
    const source=videoAddress(line.trim());
    if(!source)return esc(line);
    return '<iframe class="video-embed" loading="lazy" title="동영상" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen src="'+esc(source)+'"></iframe><a href="'+esc(line.trim())+'" target="_blank" rel="noopener noreferrer">영상 원본 열기</a>';
  }).join("\n");
}
function richMarkup(post) {
  if(post.rich_body===null||post.rich_body===undefined)return bodyMarkup(post.body);
  const template=document.createElement("template");
  template.innerHTML=safeRich(post.rich_body);
  template.content.querySelectorAll("img[data-asset]").forEach(image=>{
    const source=post.images?.[Number(image.dataset.asset)];
    if(!source){image.remove();return;}
    image.referrerPolicy="no-referrer";image.loading="lazy";image.src=source;
  });
  for(const node of [...template.content.querySelectorAll("div,p"),template.content]){
    for(const child of [...node.childNodes]){
      if(child.nodeType!==Node.TEXT_NODE)continue;
      if(!child.textContent.split("\n").some(line=>videoAddress(line.trim())))continue;
      const bits=document.createElement("template");
      bits.innerHTML=bodyMarkup(child.textContent);
      child.replaceWith(bits.content);
    }
  }
  return template.innerHTML;
}
function postEditorExtras(form,prior) {
  const images=[...(prior?.images||[])], field=form.elements.body;
  field.parentElement.outerHTML='<section class="compose-document"><div class="compose-toolbar"><button type="button" id="toolbarImage">파일첨부</button><button type="button" id="toolbarPoll">투표</button><select id="editorSize" aria-label="글자 크기"><option>12px</option><option>14px</option><option>16px</option><option>19px</option><option>23px</option><option>29px</option><option>36px</option></select><select id="editorFont" aria-label="글꼴"><option value="Arial">Arial</option><option value="Malgun Gothic">맑은 고딕</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Courier New">Courier New</option></select><button type="button" id="insertTable">표</button><details id="editorColor"><summary><span id="currentColor">기본색</span> ▾</summary><div id="editorColorOptions"></div></details><button type="button" id="toolbarEmoji">이모티콘</button><button type="button" data-format="bold" title="굵게" aria-label="굵게"><b>B</b></button><button type="button" data-format="italic" title="기울임" aria-label="기울임"><i>I</i></button><button type="button" data-format="underline" title="밑줄" aria-label="밑줄"><u>U</u></button><button type="button" data-format="strikeThrough" title="취소선" aria-label="취소선"><s>S</s></button><details id="highlightMenu"><summary title="형광펜" aria-label="형광펜">▨ <span id="highlightSwatch">■</span> ▾</summary><div id="highlightOptions"></div></details><details id="textAlignment"><summary aria-label="문단 정렬" title="문단 정렬"><i class="align-icon align-left"></i> ▾</summary><div class="alignment-options" role="group" aria-label="문단 정렬"><button type="button" data-align="Left" aria-label="왼쪽 정렬" title="왼쪽 정렬"><i class="align-icon align-left"></i></button><button type="button" data-align="Center" aria-label="가운데 정렬" title="가운데 정렬"><i class="align-icon align-center"></i></button><button type="button" data-align="Right" aria-label="오른쪽 정렬" title="오른쪽 정렬"><i class="align-icon align-right"></i></button><button type="button" data-align="Full" aria-label="양쪽 정렬" title="양쪽 정렬"><i class="align-icon align-full"></i></button></div></details></div><div id="emojiOptions" hidden></div><input id="postImageFiles" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden><div id="postEditor" contenteditable="true" role="textbox" aria-label="본문" aria-multiline="true"></div><p class="note editor-note">복사한 이미지·움짤과 YouTube·Vimeo 링크를 본문에 붙여넣을 수 있습니다.</p></section>';
  const editor=$("postEditor"), status=form.querySelector("[role=status]"), file=$("postImageFiles");
  if(prior?.rich_body!=null){
    editor.innerHTML=safeRich(prior.rich_body);
    editor.querySelectorAll("[data-asset]").forEach(image=>{image.src=images[Number(image.dataset.asset)];image.referrerPolicy="no-referrer";});
  }else{
    editor.innerText=prior?.body||"";
    for(let i=0;i<images.length;i++){
      const image=document.createElement("img");
      image.dataset.asset=i;image.src=images[i];image.alt="";
      image.referrerPolicy="no-referrer";editor.append(document.createElement("br"),image);
    }
  }
  let selection;
  function remember(){
    const current=getSelection();
    if(current.rangeCount&&editor.contains(current.anchorNode)&&editor.contains(current.focusNode)){
     selection=current.getRangeAt(0).cloneRange()
     form.querySelectorAll('[data-format]').forEach(button=>{const on=document.queryCommandState(button.dataset.format);button.classList.toggle('on',on);button.setAttribute('aria-pressed',String(on))})
     const align=['Left','Center','Right','Full'].find(name=>document.queryCommandState('justify'+name))||'Left'
     $('textAlignment').querySelector('summary i').className='align-icon align-'+({Left:'left',Center:'center',Right:'right',Full:'full'}[align])
    }
  }
  ["keyup","mouseup","input","focusout"].forEach(type=>editor.addEventListener(type,remember));
  function range(){
    if(selection&&editor.contains(selection.startContainer))return selection.cloneRange();
    const end=document.createRange();
    end.selectNodeContents(editor);end.collapse(false);
    return end;
  }
  function insert(node,target){
    editor.focus();
    target.deleteContents();target.insertNode(node);
    target.setStartAfter(node);target.collapse(true);
    getSelection().removeAllRanges();getSelection().addRange(target);remember();
  }
  function format(prop,value){
    if(!value)return;
    const target=range(), wrap=document.createElement("span");
    wrap.style[prop]=value;
    if(target.collapsed)wrap.textContent="\u200b";
    else wrap.append(target.extractContents());
    insert(wrap,target);
    target.selectNodeContents(wrap);target.collapse(false);
    getSelection().removeAllRanges();getSelection().addRange(target);remember();
  }
  form.querySelectorAll('[data-format]').forEach(button=>{
   button.onmousedown=e=>e.preventDefault();button.onclick=()=>{const target=range();editor.focus();getSelection().removeAllRanges();getSelection().addRange(target);document.execCommand(button.dataset.format,false,button.dataset.format==='hiliteColor'?'#fff29c':null);remember()}
  });
  const alignment=$("textAlignment");
  alignment.onmousedown=event=>{if(event.target.closest("[data-align]"))event.preventDefault();};
  alignment.onclick=event=>{
    const button=event.target.closest("[data-align]");
    if(!button)return;
    const target=range();
    editor.focus();getSelection().removeAllRanges();getSelection().addRange(target);
    document.execCommand("justify"+button.dataset.align,false,null);
    alignment.open=false;remember();
  };
  const size=$("editorSize"),color=$("editorColor");
  const defaultColor=()=>{const dark=document.documentElement.dataset.theme==='dark';$('currentColor').textContent=dark?'흰색':'검정색';$('currentColor').style.color=dark?'#ffffff':'#000000'};defaultColor();
  new MutationObserver((_,observer)=>{if(!editor.isConnected){observer.disconnect();return}if(!$('currentColor').dataset.explicit)defaultColor()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  size.onchange=()=>format("fontSize",size.value);
  $("editorFont").onchange=event=>format("fontFamily",event.target.value);
  $("insertTable").onclick=()=>{
   const dialog=openSmallDialog('표 만들기','<form id="tableForm"><label class="formlabel">세로 · 행 수 (1~20)<input name="rows" type="number" min="1" max="20" value="3" required></label><label class="formlabel">가로 · 열 수 (1~10)<input name="columns" type="number" min="1" max="10" value="3" required></label><button class="primary">표 삽입</button></form>')
   dialog.querySelector('form').onsubmit=e=>{e.preventDefault();const rows=Number(e.target.rows.value),columns=Number(e.target.columns.value),table=document.createElement('table'),body=document.createElement('tbody');for(let i=0;i<rows;i++){const row=document.createElement('tr');for(let j=0;j<columns;j++){const cell=document.createElement('td');cell.append(document.createElement('br'));row.append(cell)}body.append(row)}table.append(body);dialog.close();insert(table,range())}
  };
  const colors=[["흰색","#ffffff"],["검정색","#000000"],["빨간색","#b32643"],["초록색","#23634f"],["파란색","#2956a6"],["보라색","#76469a"],["주황색","#ac5c00"],["노란색","#f2ca26"],["회색","#707770"]];
  $("editorColorOptions").innerHTML=colors.map(([name,value])=>'<button type="button" data-color="'+value+'" style="color:'+value+'">'+name+'</button>').join("");
  color.addEventListener("toggle",()=>{
    if(!color.open)return;
    const palette=$("editorColorOptions");
    palette.style.removeProperty("--palette-offset");
    const bounds=editor.closest(".compose-document").getBoundingClientRect();
    const box=palette.getBoundingClientRect();
    const offset=Math.max(bounds.left+6-box.left,0)-Math.max(box.right-bounds.right+6,0);
    palette.style.setProperty("--palette-offset",offset+"px");
  });
  $("editorColorOptions").onclick=event=>{
    const option=event.target.closest("[data-color]");
    if(option){color.open=false;$('currentColor').dataset.explicit='1';$('currentColor').textContent=option.textContent;$('currentColor').style.color=option.dataset.color;format('color',option.dataset.color);}
  };
  const highlights=[['노란색','#fff29c'],['초록색','#b9f6ca'],['파란색','#b9ddff'],['분홍색','#ffc9df'],['주황색','#ffd29b']]
  $('highlightOptions').innerHTML=highlights.map(([name,value])=>'<button type="button" data-highlight="'+value+'"><span style="background:'+value+'">　</span> '+name+'</button>').join('')
  $('highlightSwatch').style.color=highlights[0][1]
  $('highlightOptions').onmousedown=e=>e.preventDefault()
  $('highlightOptions').onclick=e=>{const option=e.target.closest('[data-highlight]');if(!option)return;$('highlightMenu').open=false;$('highlightSwatch').style.color=option.dataset.highlight;const target=range();editor.focus();getSelection().removeAllRanges();getSelection().addRange(target);document.execCommand('hiliteColor',false,option.dataset.highlight);remember()}
  const selectionUpdate=()=>{if(!editor.isConnected){document.removeEventListener('selectionchange',selectionUpdate);return}remember()}
  document.addEventListener('selectionchange',selectionUpdate)
  const emojis=$("emojiOptions");
  emojis.innerHTML=[..."😀😂👏⚽🔥🏆👍🎉😮"].map(symbol=>'<button type="button">'+symbol+'</button>').join("");
  $("toolbarEmoji").onclick=()=>{emojis.hidden=!emojis.hidden;};
  emojis.onclick=event=>{
    if(event.target.tagName==="BUTTON"){insert(document.createTextNode(event.target.textContent),range());emojis.hidden=true;}
  };
  $("toolbarImage").onclick=()=>file.click();
  async function append(sources,target){
    try{
      for(const source of sources){
        if(editor.querySelectorAll("[data-asset]").length>=8)throw new Error("본문 이미지는 최대 8개입니다.");
        const data=await mediaSource(source);
        if(!editor.isConnected)return;
        const image=document.createElement("img");
        image.dataset.asset=images.push(data)-1;image.src=data;image.alt="";
        image.referrerPolicy="no-referrer";insert(image,target);
      }
      status.textContent="";
    }catch(error){status.textContent=error.message;}
  }
  editor.addEventListener("paste",event=>{
    const sources=clipboardPictures(event), clipboard=event.clipboardData;
    event.preventDefault();remember();
    if(sources.length){void append(sources,range());return;}
    const plain=clipboard.getData("text/plain");
    if(plain)insert(document.createTextNode(plain),range());
  });
  file.onchange=event=>{void append([...event.target.files],range());event.target.value="";};
  form.querySelector(".compose-document").insertAdjacentHTML("afterend",prior?.poll?
    '<p class="note">게시된 투표의 항목과 질문은 유지됩니다.</p>':
    '<section id="pollEditor" hidden><h2>투표</h2><div class="poll-settings"><label><input type="checkbox" id="pollMulti"> 중복 선택 허용</label><label id="pollLimitLabel" hidden>최대 선택 수 <input type="number" id="pollLimit" min="1" max="2" value="2"></label></div><label>질문<input name="pollQuestion" maxlength="120"></label><div id="pollChoices"></div><button type="button" id="addPollChoice">선택지 추가</button><p class="note">최대 15개</p></section>');
  $("toolbarPoll").disabled=!!prior?.poll;
  if(!prior?.poll){
    const poll=$("pollEditor"),choices=$("pollChoices"), add=$("addPollChoice");
    $('pollMulti').onchange=()=>{$('pollLimitLabel').hidden=!$('pollMulti').checked};
    $("toolbarPoll").onclick=()=>{poll.hidden=!poll.hidden;if(!poll.hidden)form.elements.pollQuestion.focus();};
    function update(){
      [...choices.children].forEach((row,i)=>{
        const input=row.querySelector("input");
        input.placeholder="선택지 "+(i+1);input.setAttribute("aria-label",input.placeholder);
        row.querySelector("button").disabled=choices.children.length<=2;
      });
      add.disabled=choices.children.length>=15;
      const limit=$('pollLimit');limit.max=String(Math.max(2,choices.children.length));if(choices.children.length>=2&&Number(limit.value)>choices.children.length)limit.value=limit.max;
    }
    function appendChoice(){
      if(choices.children.length>=15)return;
      const row=document.createElement("div");
      row.className="poll-choice";
      row.innerHTML='<input name="pollChoice" maxlength="70"><label class="poll-image-label" title="사진 또는 움짤 첨부">📎<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="선택지 사진"></label><img class="poll-preview" hidden alt="선택지 사진 미리보기"><button type="button">삭제</button>';
      const photo=row.querySelector('[type=file]'),preview=row.querySelector('img');
      async function attach(source){try{row.dataset.image=await mediaSource(source);preview.src=row.dataset.image;preview.hidden=false;status.textContent=''}catch(e){status.textContent=e.message;photo.value=''}}
      photo.onchange=()=>{if(photo.files[0])attach(photo.files[0])};
      row.querySelector('[name=pollChoice]').addEventListener('paste',event=>{const sources=clipboardPictures(event);if(sources.length){event.preventDefault();attach(sources[0])}});
      row.querySelector("button").onclick=()=>{if(choices.children.length>2){row.remove();update();}};
      choices.append(row);update();
    }
    add.onclick=appendChoice;
    appendChoice();appendChoice();
  }
  return (draft=false)=>{
    const question=$("pollEditor")?.hidden?"":form.elements.pollQuestion?.value.trim();
    const choices=$("pollEditor")?.hidden?[]:[...form.querySelectorAll('[name=pollChoice]')].map(input=>input.value.trim()).filter(Boolean);
    if(!draft&&(question||choices.length)&&(!question||choices.length<2||choices.length>15||choices.some(x=>x.length>70)||new Set(choices.map(x=>x.toLowerCase())).size!==choices.length))
      throw new Error("투표 질문과 서로 다른 선택지 2~15개를 입력하세요. 선택지는 70자 이내입니다.");
    const limit=$('pollMulti')?.checked?Number($('pollLimit').value):1
    if(!draft&&$('pollMulti')?.checked&&(!Number.isInteger(limit)||limit<1||limit>choices.length))throw new Error('최대 선택 수를 선택지 개수 이내로 설정하세요.')
    const clone=editor.cloneNode(true), included=[];
    for(const image of clone.querySelectorAll("img")){
      const source=images[Number(image.dataset.asset)];
      if(!source){image.remove();continue;}
      image.removeAttribute("src");image.dataset.asset=included.push(source)-1;
    }
    const body=editor.innerText.replaceAll("\u200b","").trim();
    if(!draft&&!body&&!included.length&&!question&&!prior?.poll)throw new Error("본문에 글 또는 이미지를 입력하세요.");
    if(body.length>5000)throw new Error("본문은 5,000자 이내로 입력하세요.");
    return {body,rich_body:clone.innerHTML.replaceAll("\u200b",""),images:included,poll:question?{question,options:choices,multi:!!$('pollMulti')?.checked,maxChoices:limit,images:[...form.querySelectorAll(".poll-choice")].filter(row=>row.querySelector("[name=pollChoice]").value.trim()).map(row=>row.dataset.image||null)}:null};
  };
}
function mountPoll(root, id, initial) {
  function draw(poll) {
    const total=poll.counts.reduce((a,b)=>a+b,0);
    root.innerHTML='<h2>'+esc(poll.question)+'</h2>'+poll.options.map((option,i)=>
      '<button type="button" data-option="'+i+'" aria-pressed="'+(poll.multi?poll.selected.includes(i):i===poll.choice)+'"><span>'+imageMarkup(poll.images?.[i],"poll-option-image")+esc(option)+'</span><span>'+poll.counts[i]+'표'+(poll.voters?' · '+Math.round(poll.counts[i]*100/poll.voters)+'%':'')+'</span></button>').join("")+'<p class="note">총 '+total+'표 · '+(poll.multi?'최대 '+poll.maxChoices+'개 선택 · ':'')+'선택한 항목을 다시 누르면 취소됩니다.</p><p role="status"></p>';
    root.querySelectorAll("[data-option]").forEach(button=>button.onclick=async()=>{
      const choice=Number(button.dataset.option);
      root.querySelectorAll("button").forEach(control=>control.disabled=true);
      try{if(poll.multi&&!poll.selected.includes(choice)&&poll.selected.length>=poll.maxChoices)throw Error('최대 '+poll.maxChoices+'개까지 선택할 수 있습니다.');const choices=poll.multi?(poll.selected.includes(choice)?poll.selected.filter(i=>i!==choice):[...poll.selected,choice]):null;await api("vote",{id,choice:choice===poll.choice?null:choice,choices,public:$("public").checked});await route();}
      catch(error){
        root.querySelector("[role=status]").textContent=error.message;
        root.querySelectorAll("button").forEach(control=>control.disabled=false);
      }
    });
  }
  draw(initial);
}
function imageMarkup(image, css="thumb") {
  return image ? '<img class="'+css+'" src="'+esc(image)+'" alt="" draggable="false" loading="lazy" referrerpolicy="no-referrer">' : "";
}
async function localImage(file) {
  if (!file) return null;
  if (!["image/png","image/jpeg","image/gif","image/webp"].includes(file.type) || file.size > 8000000) {
    throw new Error("8MB 이하 PNG, JPG, WebP 또는 GIF를 선택하세요.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1,480/Math.max(bitmap.width,bitmap.height));
    canvas.width = Math.max(1,Math.round(bitmap.width*scale));
    canvas.height = Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",.8);
  } finally { bitmap.close(); }
}
function editorBoard() {
  return '<div class="tier-board"></div><h3>항목 보관함 <small class="tier-count">총 0개</small></h3><p class="note">항목을 원하는 위치로 끌어 놓으세요. 터치에서는 항목을 선택한 뒤 등급의 빈 곳을 탭하세요.</p><div class="tier-pool" tabindex="0" aria-label="항목 보관함"></div>';
}
function miniTier(rows) {
  return '<span class="tier-thumb" aria-hidden="true">'+rows.map(row=>'<span class="mini-row"><b>'+esc(row.label)+'</b>'+row.items.map(item=>imageMarkup(item.image,"mini-image")||'<i>'+esc(item.name.slice(0,2))+'</i>').join("")+'</span>').join("")+'</span>';
}
function boardPreview(board) {
  return board.labels.slice(0,4).map((label,i)=>({label,items:board.order[i].slice(0,2).map(index=>board.items[index])}));
}
function readOnlyTier(model) {
  return model.labels.map((label,i)=>'<div class="tier-strip"><b class="tier-label">'+esc(label)+'</b><div class="tile-zone">'+
    (model.order[i].map(j=>{
      const item=model.items[j];
      return '<div class="tier-card'+(item.image?"":" tier-text-only")+'">'+imageMarkup(item.image,"item-picture")+'<span>'+esc(item.name)+'</span></div>';
    }).join("")||'<span class="note">—</span>')+'</div></div>').join("");
}
function showResults(root, entry, result) {
  if(entry.kind==="tier"){
    const {labels,items}=entry.board;
    const grouped=labels.map(()=>[]);
    for(const [id,[rank]] of Object.entries(result.averages||{})){
      grouped[Math.round(rank)].push(Number(id));
    }
    grouped.forEach(row=>row.sort((a,b)=>result.averages[a][1]-result.averages[b][1]||result.averages[a][0]-result.averages[b][0]||a-b));
    root.className="tier-panel tier-average";
    root.innerHTML='<h2>평균 티어리스트</h2><p class="note">'+result.count+'명 참여</p>'+
      (result.count?readOnlyTier({labels,items,order:grouped}):'<p>참여 결과가 모이면 평균 등급과 순위가 나타납니다.</p>');
    return;
  }
  root.innerHTML='<h2>참여 결과</h2><p>'+result.count+'명 참여</p>'+
    Object.entries(result.wins).sort((a,b)=>b[1]-a[1]).map(([id,wins])=>'<p>'+esc(entry.board.items[id].name)+' · 우승 '+wins+'회 · '+(100*wins/result.count).toFixed(1)+'%</p>').join("");
}
"use strict";
async function exportTier(title,labels,items,order,format) {
  const theme=getComputedStyle(document.documentElement);
  const color=name=>theme.getPropertyValue("--"+name).trim();
  const palette={background:color("bg"),text:color("ink"),surface:color("paper"),
    raised:color("bg"),tint:color("tint"),line:color("edge"),accent:color("accent")};
  const assignments=new Set(order.flat());
  const rows=labels.map((label,i)=>({label,items:order[i]}));
  if(assignments.size<items.length) rows.push({label:"보관함",items:items.map((_,i)=>i).filter(i=>!assignments.has(i))});
  const images=await Promise.all(items.map(item=>new Promise(resolve=>{
    if(!item.image){resolve(null);return;}
    const picture=new Image(),timer=setTimeout(()=>resolve(null),3000);
    if(item.image.startsWith("https:"))picture.crossOrigin="anonymous";
    picture.onload=()=>{clearTimeout(timer);resolve(picture);};
    picture.onerror=()=>{clearTimeout(timer);resolve(null);};
    picture.src=item.image;
  })));
  const width=1100, margin=24, gradeWidth=116, startX=margin+gradeWidth, columns=7;
  const cell=(width-margin-startX)/columns, head=92, gap=6;
  for(const row of rows){
    row.lines=[];
    for(let i=0;i<row.items.length;i+=columns){
      const entries=row.items.slice(i,i+columns);
      row.lines.push({entries,height:entries.some(index=>images[index])?122:64});
    }
    row.height=Math.max(64,row.lines.reduce((total,line)=>total+line.height,0));
  }
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=head+rows.reduce((sum,row)=>sum+row.height+gap,0)+50;
  const ctx=canvas.getContext("2d");
  const font="system-ui, sans-serif";
  ctx.fillStyle=palette.background;ctx.fillRect(0,0,width,canvas.height);
  ctx.fillStyle=palette.text;ctx.font="bold 34px "+font;ctx.fillText(title,margin,58,width-margin*2);
  ctx.textBaseline="middle";
  ctx.textAlign="center";
  let y=head;
  rows.forEach((row,i)=>{
    ctx.fillStyle=palette.tint;ctx.fillRect(margin,y,gradeWidth,row.height);
    ctx.fillStyle=i%2?palette.raised:palette.surface;ctx.fillRect(startX,y,width-margin-startX,row.height);
    ctx.strokeStyle=palette.line;ctx.lineWidth=1;
    ctx.strokeRect(margin+.5,y+.5,width-margin*2-1,row.height-1);
    ctx.beginPath();ctx.moveTo(startX+.5,y);ctx.lineTo(startX+.5,y+row.height);ctx.stroke();
    ctx.fillStyle=palette.accent;ctx.font="bold 23px "+font;
    ctx.fillText(row.label,margin+gradeWidth/2,y+row.height/2,gradeWidth-20);
    let top=y;
    for(const line of row.lines){
      line.entries.forEach((index,j)=>{
        const centerX=startX+(j+.5)*cell;
        const picture=images[index];
        if(picture){
          const scale=Math.min((cell-24)/picture.width,72/picture.height);
          const w=picture.width*scale,h=picture.height*scale;
          ctx.drawImage(picture,centerX-w/2,top+11+(72-h)/2,w,h);
        }
        ctx.fillStyle=palette.text;ctx.font="600 16px "+font;
        ctx.fillText(items[index].name,centerX,top+(picture?100:line.height/2),cell-18);
      });
      top+=line.height;
    }
    y+=row.height+gap;
  });
  ctx.fillStyle=palette.accent;ctx.font="italic bold 18px "+font;ctx.textAlign="right";
  const logo=new Image();logo.src=$("brandLogo").currentSrc||$("brandLogo").src;await logo.decode();
  const logoHeight=27,logoWidth=logoHeight*logo.naturalWidth/logo.naturalHeight;
  ctx.drawImage(logo,width-margin-logoWidth,canvas.height-logoHeight-10,logoWidth,logoHeight);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,format==="jpg"?"image/jpeg":"image/png",.92));
  if(!blob)throw new Error("이미지를 만들 수 없습니다.");
  const link=document.createElement("a"),address=URL.createObjectURL(blob);
  link.href=address;link.download="contro-tier."+format;link.click();
  setTimeout(()=>URL.revokeObjectURL(address),1000);
  return items.filter((item,i)=>item.image&&!images[i]).length;
}
function bindTierExport(button,status,title,model) {
  button.onclick=()=>{
    const dialog=openSmallDialog("이미지 저장",'<p>파일 형식을 선택하세요.</p><div class="popup-formats"><button type="button" data-format="png">PNG</button><button type="button" data-format="jpg">JPG</button></div><p role="status"></p>');
    const choices=[...dialog.querySelectorAll("[data-format]")];
    for(const choice of choices)choice.onclick=async()=>{
      const format=choice.dataset.format;
      choices.forEach(control=>control.disabled=true);
      try {
        const missing=await exportTier(title,model.labels,model.items,model.order,format);
        status.textContent=format.toUpperCase()+"를 저장했습니다."+(missing?" 일부 사진은 이름으로 표시했습니다.":"");
        dialog.close();
      }catch(error){
        dialog.querySelector("[role=status]").textContent=error.message;
        choices.forEach(control=>control.disabled=false);
      }
    };
  };
}

"use strict";
function openSmallDialog(title,content) {
  document.querySelector(".small-dialog")?.close();
  const dialog=document.createElement("dialog");
  dialog.className="small-dialog";
  dialog.setAttribute("aria-label",title);
  dialog.innerHTML='<div class="popup-heading"><button type="button" class="dialog-move" aria-label="팝업 이동" title="끌어서 팝업 이동">✥</button><h2>'+esc(title)+'</h2><button type="button" aria-label="닫기">×</button></div>'+content;
  document.body.append(dialog);
  dialog.firstElementChild.lastElementChild.onclick=()=>dialog.close();
  enableDialogDrag(dialog,dialog.querySelector('.dialog-move'));
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  dialog.showModal();
  return dialog;
}

function enableDialogDrag(dialog,handle){
 if(handle.dataset.bound)return;handle.dataset.bound='1'
 handle.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();const rect=dialog.getBoundingClientRect(),startX=event.clientX,startY=event.clientY;dialog.style.margin='0';dialog.style.left=rect.left+'px';dialog.style.top=rect.top+'px';dialog.style.right='auto';dialog.style.bottom='auto';handle.setPointerCapture(event.pointerId);const move=e=>{dialog.style.left=Math.max(0,Math.min(innerWidth-dialog.offsetWidth,rect.left+e.clientX-startX))+'px';dialog.style.top=Math.max(0,Math.min(innerHeight-dialog.offsetHeight,rect.top+e.clientY-startY))+'px'};handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',()=>handle.removeEventListener('pointermove',move),{once:true});handle.addEventListener('pointercancel',()=>handle.removeEventListener('pointermove',move),{once:true})})
}
function askConfirm(message){
 return new Promise(resolve=>{const dialog=openSmallDialog('확인','<p>'+esc(message)+'</p><div class="controls"><button type="button" data-cancel>취소</button><button type="button" class="primary" data-confirm>확인</button></div>');let result=false;dialog.querySelector('[data-confirm]').onclick=()=>{result=true;dialog.close()};dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>resolve(result),{once:true})})
}
function askText(title,value){
 return new Promise(resolve=>{const dialog=openSmallDialog(title,'<form><label class="formlabel">내용<textarea name="body" maxlength="1500" required></textarea></label><button class="primary">저장</button></form>');const form=dialog.querySelector('form');form.elements.body.value=value;let result=null;form.onsubmit=event=>{event.preventDefault();result=form.elements.body.value;dialog.close()};dialog.addEventListener('close',()=>resolve(result),{once:true});form.elements.body.focus()})
}
