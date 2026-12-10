function tiles(editor, model, editable) {
  const board=editor.querySelector(".tier-board"), pool=editor.querySelector(".tier-pool");
  let picked=null, dragged=null, marker=null, destination=null;
  function card(index){
    const item=model.items[index],label=esc(item.name||'이미지 항목')
    const face='<button draggable="true" type="button" class="tier-card" data-item="'+index+'" aria-label="'+label+'">'+imageMarkup(item.image,"item-picture")+(editable?'<span class="item-grip" aria-hidden="true">✥</span>':'<span>'+esc(item.name)+'</span>')+'</button>'
    if(!editable)return face
    return '<div class="editable-item">'+face+'<input class="pool-name" data-rename="'+index+'" maxlength="80" aria-label="항목 이름 수정" placeholder="'+(item.image?'이름 (선택)':'이름')+'" value="'+esc(item.name)+'"><button type="button" data-remove-item="'+index+'" aria-label="'+label+' 삭제">×</button></div>'
  }
  function draw(){
    const used=new Set(model.order.flat());
    board.innerHTML=model.labels.map((name,i)=>'<div class="tier-strip" data-grade="'+i+'"><div class="tier-label">'+
      (editable?'<button class="rank-grip" type="button" draggable="true" data-grade-drag="'+i+'" aria-label="'+esc(name)+' 등급 이동 (위·아래 방향키)">✥</button><input maxlength="24" aria-label="등급 이름" data-label="'+i+'" value="'+esc(name)+'"><button type="button" data-delete="'+i+'" aria-label="등급 삭제">×</button>':esc(name))+
      '</div><div class="tile-zone" tabindex="0" aria-label="'+esc(name)+' 등급" data-rank="'+i+'">'+model.order[i].map(card).join("")+'</div></div>').join("");
    pool.innerHTML=model.items.map((item,i)=>used.has(i)?"":'<div class="pool-card">'+card(i)+'</div>').join("")||'<span class="note">여기로 항목을 끌어 놓으세요.</span>';
    const count=editor.querySelector(".tier-count");if(count)count.textContent="총 "+model.items.length+"개";
    decorate();
  }
  function decorate(){
    editor.querySelectorAll("[data-item]").forEach(button=>button.setAttribute("aria-pressed",String(Number(button.dataset.item)===picked)));
  }
  function moveItem(item,rank,position){
    const original=model.order[rank]?.indexOf(item)??-1;
    if(original>=0&&original<position)position--;
    model.order=model.order.map(row=>row.filter(value=>value!==item));
    if(rank>=0)model.order[rank].splice(Math.max(0,position),0,item);
    picked=null;draw();
  }
  function moveGrade(index,position){
    if(index<position)position--;
    if(index===position)return;
    const [label]=model.labels.splice(index,1), [items]=model.order.splice(index,1);
    model.labels.splice(position,0,label);model.order.splice(position,0,items);draw();
  }
  if(editable)editor.addEventListener('paste',async event=>{const item=event.target.closest('[data-item], [data-rename]');if(!item)return;const files=clipboardPictures(event);if(!files.length)return;event.preventDefault();event.stopPropagation();const index=Number(item.dataset.item??item.dataset.rename);try{model.items[index].image=await mediaSource(files[0]);draw()}catch(error){toast(error.message)}});
  editor.addEventListener("input",event=>{
    if(event.target.matches("[data-label]"))model.labels[Number(event.target.dataset.label)]=event.target.value;
  });
  editor.addEventListener("input",event=>{
    const field=event.target
    if(!field.matches("[data-rename]"))return
    const item=model.items[Number(field.dataset.rename)]
    item.name=field.value
    field.parentElement.querySelector("[data-item]").setAttribute("aria-label",item.name||"이미지 항목")
  })
  editor.addEventListener("click",event=>{
    const item=event.target.closest("[data-item]"), remove=event.target.closest("[data-remove-item]");
    const deletion=event.target.closest("[data-delete]"), zone=event.target.closest("[data-rank],.tier-pool");
    if(remove){
      const index=Number(remove.dataset.removeItem);
      model.items.splice(index,1);
      model.order=model.order.map(row=>row.filter(i=>i!==index).map(i=>i>index?i-1:i));
      picked=null;draw();return;
    }
    if(deletion&&model.labels.length>1){
      const index=Number(deletion.dataset.delete);
      model.labels.splice(index,1);model.order.splice(index,1);draw();return;
    }
    if(item){
      const index=Number(item.dataset.item);picked=picked===index?null:index;decorate();return;
    }
    if(zone&&picked!==null&&!event.target.closest("input")){
      const rank=Number(zone.dataset.rank??-1);
      moveItem(picked,rank,model.order[rank]?.length??0);
    }else if(zone===pool&&!event.target.closest("input"))pool.focus({preventScroll:true});
  });
  editor.addEventListener("keydown",event=>{
    const handle=event.target.closest("[data-grade-drag]");
    if(handle&&["ArrowUp","ArrowDown"].includes(event.key)){
      const index=Number(handle.dataset.gradeDrag), next=index+(event.key==="ArrowUp"?-1:1);
      if(next<0||next>=model.labels.length)return;
      event.preventDefault();moveGrade(index,next>index?next+1:next);
      board.querySelector('[data-grade-drag="'+next+'"]').focus();
    }else if(picked!==null&&event.target.matches("[data-rank],.tier-pool")&&event.key==="Enter"){
      event.preventDefault();
      const rank=Number(event.target.dataset.rank??-1);
      moveItem(picked,rank,model.order[rank]?.length??0);
    }
  });
  function placeMarker(zone,before){
    if(marker.parentElement===zone&&marker.nextElementSibling===before)return;
    const elements=[...editor.querySelectorAll(dragged.kind==="grade"?".tier-strip":".tile-zone .tier-card,.pool-card")];
    const positions=elements.map(node=>node.getBoundingClientRect());
    zone.insertBefore(marker,before);
    dragged.element.classList.add("drag-lifted");
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    elements.forEach((node,i)=>{
      node.getAnimations().forEach(animation=>animation.cancel());
      const after=node.getBoundingClientRect(), before=positions[i];
      const dx=before.left-after.left,dy=before.top-after.top;
      if(dx||dy)node.animate([{transform:"translate("+dx+"px,"+dy+"px)"},{transform:"none"}],{duration:140,easing:"ease-out"});
    });
  }
  function aim(event){
    if(destination&&marker.isConnected){
      const box=marker.getBoundingClientRect();
      if(event.clientX>=box.left&&event.clientX<=box.right&&event.clientY>=box.top&&event.clientY<=box.bottom)return true;
    }
    if(dragged.kind==="grade"){
      const row=event.target.closest("[data-grade]");
      if(!row||!board.contains(row))return false;
      const box=row.getBoundingClientRect(), after=event.clientY>box.top+box.height/2;
      destination={position:Number(row.dataset.grade)+(after?1:0)};
      placeMarker(board,after?row.nextElementSibling:row);return true;
    }
    const zone=event.target.closest("[data-rank],.tier-pool");
    if(!zone||!editor.contains(zone))return false;
    const rank=Number(zone.dataset.rank??-1);
    const children=[...zone.children].filter(node=>node.matches(rank<0?".pool-card":editable?".editable-item":".tier-card"));
    const card=event.target.closest(rank<0?".pool-card":".tier-card");
    let position=children.length;
    if(card&&children.includes(card)){
      const box=card.getBoundingClientRect();
      position=children.indexOf(card)+(event.clientX>box.left+box.width/2?1:0);
    }
    destination={rank,position};
    placeMarker(zone,children[position]||null);return true;
  }
  function reset(){
    marker?.remove();
    dragged?.element.classList.remove("drag-origin","drag-lifted");
    marker=null;dragged=null;destination=null;
  }
  editor.addEventListener("dragstart",event=>{
    const handle=event.target.closest("[data-grade-drag]"), item=event.target.closest("[data-item]");
    if(!handle&&!item)return;
    const element=handle?handle.closest("[data-grade]"):item.closest(".pool-card")||item.closest(".editable-item")||item;
    dragged={kind:handle?"grade":"item",id:Number(handle?handle.dataset.gradeDrag:item.dataset.item),element};
    const box=element.getBoundingClientRect();
    marker=document.createElement("div");
    marker.className="drop-preview "+(handle?"drop-grade":"drop-item");
    marker.style.height=box.height+"px";marker.style.width=handle?"100%":box.width+"px";
    event.dataTransfer.setData("text/plain",String(dragged.id));
    event.dataTransfer.effectAllowed="move";
    element.classList.add("drag-origin");
  });
  editor.addEventListener("dragover",event=>{
    if(dragged&&aim(event)){event.preventDefault();event.dataTransfer.dropEffect="move";}
  });
  editor.addEventListener("drop",event=>{
    if(!dragged||!aim(event))return;
    event.preventDefault();
    const current=dragged, target=destination;reset();
    if(current.kind==="grade")moveGrade(current.id,target.position);
    else moveItem(current.id,target.rank,target.position);
  });
  editor.addEventListener("dragend",reset);
  draw();return draw;
}
