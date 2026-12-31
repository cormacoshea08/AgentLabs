(() => {
  const el=id=>document.getElementById(id);
  const agents=window.AGENTS;
  const abilities=agents.flatMap(a=>a.abilities.map(b=>({...b,agent:a})));
  const labels=['Agent body','Signature Ability','Ability 2','Ability 3','Ultimate'];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const description=s=>esc(s).replace(/&lt;(\/|[a-zA-Z]+)&gt;/g,(_,tag)=>tag==='/'?'</span>':'<span class="game-emphasis">');
  const key=item=>item.agent?item.agent.id+':'+item.slot:item.id;
  const nameOf=item=>item.agent?item.name:item.name;
  const sourceOf=item=>item.agent?item.agent.name:item.role;
  const storageKey='agentforge-custom-build-v1';
  let picks=Array(5).fill(null), active=0, buildName='';
  function pool(slot){
    if(slot===0)return agents;
    return abilities.filter(b=>slot===4?b.slot==='Ultimate':b.slot!=='Ultimate');
  }
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
    if(saved){
      buildName=typeof saved.name==='string'?saved.name.slice(0,48):'';
      picks=labels.map((_,i)=>pool(i).find(x=>key(x)===saved.picks?.[i])||null);
    }
  }catch(e){}
  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify({name:buildName,picks:picks.map(x=>x?key(x):null)}))}catch(e){}
  }
  function renderSlots(){
    el('builder-slots').innerHTML=labels.map((label,i)=>{
      const pick=picks[i];
      return '<button type="button" class="builder-slot '+(active===i?'selected':'')+'" data-slot="'+i+'" aria-pressed="'+(active===i)+'"><span class="builder-slot-label">0'+(i+1)+' / '+label+'</span><span class="builder-slot-main">'+(pick?'<img src="'+esc(pick.icon)+'" alt="">':'<span class="slot-plus">+</span>')+'<span><b>'+esc(pick?nameOf(pick):'Select')+'</b><small>'+esc(pick?sourceOf(pick):'Empty slot')+'</small></span></span></button>';
    }).join('');
    el('builder-slots').querySelectorAll('[data-slot]').forEach(b=>b.addEventListener('click',()=>{
      active=Number(b.dataset.slot);el('library-search').value='';el('agent-filter').value='';render();
      el('builder-library')?.scrollIntoView({behavior:'smooth',block:'start'});
    }));
    ['copy-custom','save-custom','share-custom'].forEach(id=>el(id).disabled=picks.some(p=>!p));
    el('builder-status').textContent=picks.filter(Boolean).length+' / 5 slots selected';
  }
  function renderLibrary(){
    const body=active===0,query=el('library-search').value.trim().toLowerCase(),filter=el('agent-filter').value;
    el('library-title').textContent=body?'Choose an agent body':'Choose '+labels[active];
    el('agent-filter-label').hidden=body;
    const list=pool(active).filter(item=>{
      if(!body&&filter&&item.agent.id!==filter)return false;
      const text=[nameOf(item),sourceOf(item),item.description||''].join(' ').toLowerCase();
      return !query||text.includes(query);
    }).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
    el('library-count').textContent=list.length+' ITEMS';
    el('library-grid').innerHTML=list.length?list.map(item=>{
      const id=key(item),selected=picks[active]&&key(picks[active])===id;
      const used=!body&&picks.some((p,i)=>i!==active&&p&&p.agent&&p.name.toLowerCase()===item.name.toLowerCase());
      return '<article class="library-card"><div class="choice-card-top"><div class="choice-icon '+(body?'agent-icon':'')+'"><img src="'+esc(item.icon)+'" alt=""></div><div><div class="choice-overline">'+(body?'AGENT BODY':active===4?'ULTIMATE':'ABILITY')+'</div><h3>'+esc(nameOf(item))+'</h3><div class="choice-source">'+esc(sourceOf(item))+'</div></div></div>'+
        (!body?'<p class="game-description">'+description(item.description)+'</p>':'')+
        '<button class="choose-button" data-pick="'+esc(id)+'" '+(selected||used?'disabled':'')+'>'+(selected?'Selected ✓':used?'Already in build':'Select')+'</button></article>';
    }).join(''):'<p class="empty-library">No matches. Try another search or agent.</p>';
    el('library-grid').querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>{
      const item=pool(active).find(x=>key(x)===b.dataset.pick);
      if(!item)return;
      picks[active]=item;save();
      const next=picks.findIndex(p=>!p);
      if(next!==-1){active=next;el('library-search').value='';el('agent-filter').value=''}
      render();
      el('builder-status').textContent=picks.filter(Boolean).length===5?'Build complete. You can copy it or edit any slot.':picks.filter(Boolean).length+' / 5 slots selected. Next is '+labels[active]+'.';
      el('builder-library').scrollIntoView({behavior:'smooth',block:'start'});
    }));
  }
  function render(){renderSlots();renderLibrary()}
  const filter=el('agent-filter');
  agents.slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(a=>{
    const option=document.createElement('option');option.value=a.id;option.textContent=a.name;filter.appendChild(option);
  });
  el('build-name').value=buildName;
  el('build-name').addEventListener('input',e=>{buildName=e.target.value;save()});
  el('library-search').addEventListener('input',renderLibrary);
  filter.addEventListener('change',renderLibrary);
  el('clear-build').addEventListener('click',()=>{
    picks=Array(5).fill(null);active=0;buildName='';el('build-name').value='';
    el('library-search').value='';filter.value='';save();render();
  });
  el('copy-custom').addEventListener('click',async()=>{
    if(picks.some(p=>!p))return;
    const text=(buildName.trim()||picks[0].name)+'\n'+labels.map((label,i)=>label+': '+nameOf(picks[i])+(i?' ('+sourceOf(picks[i])+')':'')).join('\n');
    try{await navigator.clipboard.writeText(text);el('builder-status').textContent='Build copied.'}
    catch(e){window.prompt('Copy your build',text)}
  });
  const collectionKey='agentforge-build-library-v1';
  let collection=[],preview=null;
  function validate(payload){
    if(!payload||!Array.isArray(payload.picks)||payload.picks.length!==5)return null;
    const items=payload.picks.map((id,i)=>pool(i).find(x=>key(x)===id));
    if(items.some(x=>!x))return null;
    const regularNames=items.slice(1,4).map(x=>x.name.toLowerCase());
    if(new Set(regularNames).size!==3)return null;
    return {name:String(payload.name||items[0].name).trim().slice(0,48)||items[0].name,picks:items.map(key)};
  }
  try{
    const saved=JSON.parse(localStorage.getItem(collectionKey)||'[]');
    if(Array.isArray(saved))collection=saved.map(x=>validate(x)).filter(Boolean);
  }catch(e){}
  function persistCollection(){
    try{localStorage.setItem(collectionKey,JSON.stringify(collection));return true}
    catch(e){return false}
  }
  function currentBuild(){
    return validate({name:buildName,picks:picks.map(x=>x?key(x):null)});
  }
  function itemsFor(build){return build.picks.map((id,i)=>pool(i).find(x=>key(x)===id))}
  function saveBuild(build){
    build=validate(build);if(!build)return;
    if(collection.some(x=>x.name===build.name&&x.picks.join('|')===build.picks.join('|'))){
      el('library-status').textContent='This build is already in your library.';
      el('builder-status').textContent='This build is already in your library.';return true;
    }
    collection.unshift(build);
    const ok=persistCollection();
    if(!ok)collection.shift();
    const message=ok?'Saved to Build Library.':'Browser storage is unavailable. You can still share a code.';
    el('builder-status').textContent=message;el('library-status').textContent=message;
    renderCollection();return ok;
  }
  function loadBuild(build){
    const items=itemsFor(build);
    picks=items;buildName=build.name;active=0;
    el('build-name').value=buildName;el('library-search').value='';el('agent-filter').value='';
    save();render();showPage('builder');
  }
  function encode(build){
    const bytes=new TextEncoder().encode(JSON.stringify(build));
    let binary='';bytes.forEach(b=>binary+=String.fromCharCode(b));
    return 'AF1.'+btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function decode(input){
    try{
      let code=input.trim();
      const marker=code.indexOf('#share=');
      if(marker!==-1)code=decodeURIComponent(code.slice(marker+7));
      if(!code.startsWith('AF1.')||code.length>5000)return null;
      const b64=code.slice(4).replace(/-/g,'+').replace(/_/g,'/');
      const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      return validate(JSON.parse(new TextDecoder().decode(bytes)));
    }catch(e){return null}
  }
  function shareBuild(build){
    build=validate(build);if(!build)return;
    const code=encode(build),hosted=location.protocol==='http:'||location.protocol==='https:';
    el('share-title').textContent='Share '+build.name;
    el('share-note').textContent=hosted?'Send this link to someone who can open the site.':'This is a local file. Share this code so a friend can paste it into Build Library.';
    el('share-value').value=hosted?location.href.split('#')[0]+'#share='+encodeURIComponent(code):code;
    el('share-status').textContent='';
    el('share-dialog').showModal();
  }
  function buildCard(build,previewMode=false){
    const items=itemsFor(build);
    return '<article class="saved-card"><div class="choice-card-top"><div class="choice-icon agent-icon"><img src="'+esc(items[0].icon)+'" alt=""></div><div><div class="choice-overline">'+esc(items[0].name)+' BODY</div><h3>'+esc(build.name)+'</h3></div></div>'+
      '<div class="saved-abilities">'+items.slice(1).map((item,i)=>'<div><img src="'+esc(item.icon)+'" alt=""><span><small>'+esc(labels[i+1])+'</small><b>'+esc(item.name)+'</b></span></div>').join('')+'</div>'+
      '<div class="saved-actions"><button class="secondary" data-load>Open in builder</button>'+
      (previewMode?'<button class="secondary" data-save>Save to library</button>':'<button class="secondary" data-share>Share</button><button class="secondary" data-delete>Delete</button>')+'</div></article>';
  }
  function bindCard(card,build,index,previewMode=false){
    card.querySelector('[data-load]').addEventListener('click',()=>loadBuild(build));
    if(previewMode)card.querySelector('[data-save]').addEventListener('click',()=>saveBuild(build));
    else{
      card.querySelector('[data-share]').addEventListener('click',()=>shareBuild(build));
      card.querySelector('[data-delete]').addEventListener('click',()=>{
        if(!confirm('Delete '+build.name+' from this browser’s library?'))return;
        const old=collection.slice();collection.splice(index,1);
        if(!persistCollection()){collection=old;el('library-status').textContent='Could not update browser storage.'}
        else el('library-status').textContent='Build deleted.';
        renderCollection();
      });
    }
  }
  function renderCollection(){
    el('saved-count').textContent=collection.length+' BUILDS';
    el('saved-grid').innerHTML=collection.length?collection.map(b=>buildCard(b)).join(''):'<p class="empty-library">No saved builds yet. Save one from Custom Builder or a completed draft.</p>';
    el('saved-grid').querySelectorAll('.saved-card').forEach((card,i)=>bindCard(card,collection[i],i));
  }
  function showPreview(build){
    preview=build;
    el('import-preview').hidden=!build;
    el('import-preview').innerHTML=build?buildCard(build,true):'';
    if(build)bindCard(el('import-preview').querySelector('.saved-card'),build,0,true);
  }
  el('save-custom').addEventListener('click',()=>saveBuild(currentBuild()));
  el('share-custom').addEventListener('click',()=>shareBuild(currentBuild()));
  el('import-build').addEventListener('click',()=>{
    const build=decode(el('import-code').value);
    showPreview(build);
    el('import-status').textContent=build?'Preview ready. Open it or save it to your library.':'That code or link is invalid.';
  });
  el('close-share').addEventListener('click',()=>el('share-dialog').close());
  el('copy-share').addEventListener('click',async()=>{
    const field=el('share-value');
    try{await navigator.clipboard.writeText(field.value);el('share-status').textContent='Copied.'}
    catch(e){field.focus();field.select();const ok=document.execCommand('copy');el('share-status').textContent=ok?'Copied.':'Select and copy the text above.'}
  });
  window.AgentForgeLibrary={
    saveDraft(items){return saveBuild(validate({name:items[0].name,picks:items.map(key)}))},
    shareDraft(items){shareBuild(validate({name:items[0].name,picks:items.map(key)}))}
  };
  function showPage(page,updateHash=true){
    ['draft','builder','library','abilities'].forEach(p=>el(p+'-page').hidden=page!==p);
    ['lab-nav','builder-nav','library-nav','abilities-nav'].forEach((id,i)=>{
      const current=page===['draft','builder','library','abilities'][i];
      el(id).classList.toggle('nav-active',current);
      if(current)el(id).setAttribute('aria-current','page');else el(id).removeAttribute('aria-current');
    });
    if(updateHash&&location.hash!=='#'+page)history.pushState(null,'','#'+page);
    if(page==='library')renderCollection();
    window.scrollTo({top:0,behavior:'auto'});
  }
  function route(){
    const hash=location.hash;
    if(hash.startsWith('#share=')){
      let code=hash.slice(7);
      try{code=decodeURIComponent(code)}catch(e){}
      const build=decode(code);
      showPage('library',false);showPreview(build);
      el('import-status').textContent=build?'Shared build ready to preview.':'That share link is invalid.';
    }else showPage(hash==='#builder'?'builder':hash==='#library'?'library':hash==='#abilities'?'abilities':'draft',false);
  }
  el('lab-nav').addEventListener('click',()=>showPage('draft'));
  el('builder-nav').addEventListener('click',()=>showPage('builder'));
  el('library-nav').addEventListener('click',()=>showPage('library'));
  el('abilities-nav').addEventListener('click',()=>showPage('abilities'));
  el('home').addEventListener('click',e=>{e.preventDefault();showPage('draft')});
  window.addEventListener('popstate',route);
  window.addEventListener('hashchange',route);
  render();route();
})();
