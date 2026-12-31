(() => {
  const agents = window.AGENTS;
  const regular = agents.flatMap(a => a.abilities.filter(b=>b.slot!=='Ultimate').map(b=>({...b,agent:a})));
  const ultimates = agents.flatMap(a => a.abilities.filter(b=>b.slot==='Ultimate').map(b=>({...b,agent:a})));
  const stages = ['Agent body','Signature Ability','Ability 2','Ability 3','Ultimate'];
  const tiers = [{name:'S',points:5},{name:'A',points:4},{name:'B',points:3},{name:'C',points:2},{name:'D',points:1}];
  const el = id => document.getElementById(id);
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths = {
    body:'<circle cx="12" cy="7" r="3.5"/><path d="M4 21v-3c0-4 3-6 8-6s8 2 8 6v3Z"/>',
    ability:'<path d="m12 2 9 10-9 10L3 12Z"/><path d="m12 7 4 5-4 5-4-5Z"/>',
    ult:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
    rules:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',
    mute:'<path d="M3 9h4l5-4v14l-5-4H3Z M16 9l5 6 M21 9l-5 6"/>',
    sound:'<path d="M3 9h4l5-4v14l-5-4H3Z M16 8c3 2 3 6 0 8 M19 5c5 4 5 10 0 14"/>'
  };
  function icon(type){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[type]+'</svg>'}
  let state, soundOn=true, audio, rollingTimer, tickNoise;
  try{soundOn=localStorage.getItem('agentforge-sound')!=='off'}catch(e){}
  const featured=agents.find(a=>a.name==='Jett')||agents[0];
  let showcaseAgent=featured, showcaseVersion=0, showcaseFinish;
  function stopShowcaseTransition(){
    showcaseVersion++;
    clearTimeout(showcaseFinish);
    el('hero-portrait-next').classList.remove('is-visible');
    document.querySelector('.hero-art').classList.remove('showcase-change');
  }
  function setShowcaseLabels(agent){
    el('art-word').textContent=agent.name.toUpperCase();
    el('art-name').textContent=agent.name.toUpperCase();
  }
  function rotateShowcase(){
    if(!state||state.mode!=='intro'||el('draft-page').hidden||document.hidden||
       matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const candidates=agents.filter(a=>a.id!==showcaseAgent.id);
    if(!candidates.length)return;
    const next=random(candidates),version=++showcaseVersion;
    const preload=new Image();
    preload.onload=()=>{
      if(version!==showcaseVersion||state.mode!=='intro'||el('draft-page').hidden)return;
      const overlay=el('hero-portrait-next'),art=document.querySelector('.hero-art');
      overlay.src=next.portrait;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(version!==showcaseVersion||state.mode!=='intro')return;
        art.classList.add('showcase-change');
        overlay.classList.add('is-visible');
        setShowcaseLabels(next);
        showcaseFinish=setTimeout(()=>{
          if(version!==showcaseVersion)return;
          el('hero-portrait').src=next.portrait;
          showcaseAgent=next;
          overlay.classList.remove('is-visible');
          art.classList.remove('showcase-change');
        },750);
      }));
    };
    preload.src=next.portrait;
  }
  function reset(){
    clearTimeout(rollingTimer);
    state={mode:'intro',picks:[],options:[],rerolls:3};
    render();
  }
  function audioContext(){
    if(!soundOn)return null;
    try{
      audio ||= new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      return audio;
    }catch(e){return null}
  }
  function tone(ctx,frequency,start,duration,volume,type='sine'){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(frequency,start);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(gain);gain.connect(ctx.destination);
    osc.start(start);osc.stop(start+duration+.01);
  }
  function rollTick(frame=0){
    const ctx=audioContext();if(!ctx)return;
    const now=ctx.currentTime;
    if(!tickNoise){
      tickNoise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.035),ctx.sampleRate);
      const data=tickNoise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2);
    }
    const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    noise.buffer=tickNoise;filter.type='bandpass';filter.frequency.value=2100+Math.random()*500;
    filter.Q.value=1.1;gain.gain.value=.13;
    noise.connect(filter);filter.connect(gain);gain.connect(ctx.destination);noise.start(now);
    tone(ctx,680+Math.random()*90-frame*9,now,.045,.035,'triangle');
  }
  function sound(){
    const ctx=audioContext();if(!ctx)return;
    tone(ctx,620,ctx.currentTime,.10,.045,'sine');
  }
  function finishRoll(){
    const ctx=audioContext();if(!ctx)return;
    const now=ctx.currentTime;
    tone(ctx,520,now,.12,.055,'triangle');
    tone(ctx,780,now+.075,.18,.045,'sine');
  }
  function random(list){return list[Math.floor(Math.random()*list.length)]}
  function tierRoll(){
    const n=Math.random();return tiers[n<.12?0:n<.35?1:n<.70?2:n<.92?3:4];
  }
  function key(item){return item.agent ? item.agent.id+':'+item.slot : item.id}
  function pool(excluded=[]){
    const stage=state.picks.length;
    const used=new Set(state.picks.filter(p=>p.item.agent).map(p=>p.item.name.toLowerCase()));
    const list=stage===0?agents:stage===4?ultimates:regular;
    const exclude=new Set(excluded.map(key));
    return list.filter(x=>!exclude.has(key(x))&&(!x.agent||!used.has(x.name.toLowerCase())));
  }
  function drawOptions(excluded=[]){
    const list=pool(excluded),first=random(list);
    if(state.picks.length>0)return [first];
    const second=random(list.filter(x=>key(x)!==key(first)&&(!x.agent||x.name!==first.name)));
    return [first,second];
  }
  function scrollToChoices(){
    el('choices').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  }
  function roll(reroll=false){
    if(state.mode==='rolling'||state.mode==='choosing'||state.mode==='done')return;
    if(reroll && state.rerolls<=0)return;
    const excluded=reroll?state.options.map(o=>o.item):[];
    if(reroll)state.rerolls--;
    const final=drawOptions(excluded).map(item=>({item,tier:state.picks.length?tierRoll():null}));
    state.mode='rolling';
    state.options=drawOptions().map(item=>({item}));
    render();scrollToChoices();rollTick();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=2000+Math.random()*1800;
    const started=performance.now();
    const tick=()=>{
      const progress=(performance.now()-started)/duration;
      if(reduced || progress>=1){
        state.options=final;state.mode='choosing';render();finishRoll();
        if(!el('draft-page').hidden)el('choice-grid').querySelector('button')?.focus({preventScroll:true});
        return;
      }
      state.options=drawOptions().map(item=>({item}));
      renderChoices();rollTick(Math.min(27,progress*27));
      rollingTimer=setTimeout(tick,55+Math.pow(progress,4)*130);
    };
    rollingTimer=setTimeout(tick,reduced?20:55);
  }
  function choose(i){
    if(state.mode!=='choosing')return;
    state.picks.push(state.options[i]);state.options=[];
    state.mode=state.picks.length===5?'done':'between';
    sound();render();el('hero').scrollIntoView({behavior:'smooth',block:'start'});
    el('action')?.focus({preventScroll:true});
  }
  function badge(t){return '<span class="tier '+t.name.toLowerCase()+'">'+t.name+' TIER</span>'}
  function score(){return state.picks.slice(1).reduce((sum,p,i)=>sum+p.tier.points*(i===3?2:1),0)}
  function grade(n){return n>=22?'S':n>=18?'A':n>=14?'B':n>=10?'C':'D'}
  function description(text){
    // Preserve the API's wording and line breaks. Render only its known color tags.
    return esc(text).replace(/&lt;(\/|[a-zA-Z]+)&gt;/g,(all,tag)=>tag==='/'?'</span>':'<span class="game-emphasis">');
  }
  function renderChoices(){
    const visible=state.mode==='rolling'||state.mode==='choosing';
    el('choices').hidden=!visible;
    if(!visible)return;
    const stage=state.picks.length,rolling=state.mode==='rolling';
    el('choices-title').textContent=rolling?'Rolling…':stage===0?'Choose a body':stage===4?'Your ultimate':stage===1?'Your signature ability':'Your ability '+stage;
    el('reroll-count').innerHTML='<span>REROLLS LEFT</span><b>'+state.rerolls+' / 3</b>';
    el('reroll').disabled=rolling||state.rerolls===0;
    el('reroll').textContent=stage===0?'Reroll both ↻':stage===4?'Reroll ultimate ↻':stage===1?'Reroll signature ↻':'Reroll ability ↻';
    el('choice-grid').classList.toggle('single-choice',stage>0);
    el('choice-grid').classList.toggle('is-rolling',rolling);
    el('choice-grid').innerHTML=state.options.map((option,i)=>{
      const item=option.item,body=!item.agent,source=body?item.role:item.agent.name;
      const image=body?item.icon:item.icon;
      const desc=body?item.description:item.description;
      return '<article class="choice-card"><div class="choice-card-top"><div class="choice-icon '+(body?'agent-icon':'')+'"><img src="'+esc(image)+'" alt=""></div><div><div class="choice-overline">'+(body?'AGENT BODY / '+(i===0?'A':'B'):stage===4?'ULTIMATE':stage===1?'SIGNATURE ABILITY':'ABILITY '+stage)+'</div><h3>'+esc(item.name)+'</h3><div class="choice-source">'+esc(source)+'</div></div></div>'+
      (rolling?'<p class="rolling-label">Rolling…</p>':'<p class="game-description">'+description(desc)+'</p>')+
      '<button class="choose-button" data-choice="'+i+'" '+(rolling?'disabled':'')+'>'+(rolling?'Rolling…':body?'Choose '+(i===0?'A':'B')+' →':stage===4?'Lock ultimate →':stage===1?'Lock signature →':'Lock ability →')+'</button></article>';
    }).join('');
    el('choice-grid').querySelectorAll('[data-choice]').forEach(b=>b.addEventListener('click',()=>choose(Number(b.dataset.choice))));
  }
  function slotMarkup(i){
    const pick=state.picks[i],active=i===state.picks.length&&state.mode!=='done';
    const item=pick?.item;
    const art=item?'<img src="'+esc(item.icon)+'" alt="">':icon(i===0?'body':i===4?'ult':'ability');
    return '<article class="slot '+(pick?'locked':active?'current':'')+'"><div class="slot-top"><span class="slot-number">0'+(i+1)+'</span><span class="slot-tag">'+(pick?'LOCKED':active?'NEXT':i===4?'×2':'SLOT')+'</span></div><div class="slot-icon '+(item&&!item.agent?'body-icon':'')+'">'+art+'</div><div><div class="slot-name">'+esc(item?.name||stages[i])+'</div><div class="slot-sub">'+esc(item?(item.agent?item.agent.name:item.role):i===0?'Character frame':i===4?'Double points':'Hidden tier')+'</div>'+(pick?.tier?'<div style="margin-top:7px">'+badge(pick.tier)+'</div>':'')+'</div></article>';
  }
  function button(label){return '<button class="primary" id="action">'+label+' <span aria-hidden="true">→</span></button>'}
  let shownHeroAbilities='';
  function renderHeroAbilities(){
    const tray=el('hero-ability-icons');
    const abilities=state.picks.slice(1).map(p=>p.item);
    const signature=abilities.map(a=>a.icon).join('|');
    if(signature===shownHeroAbilities)return;
    shownHeroAbilities=signature;
    tray.hidden=!abilities.length;
    tray.innerHTML=abilities.map((a,i)=>
      '<span class="hero-ability-icon" style="--icon-order:'+i+'"><img src="'+esc(a.icon)+'" alt=""></span>'
    ).join('');
  }
  function render(){
    stopShowcaseTransition();
    const n=state.picks.length,body=state.picks[0]?.item||featured;
    el('hero').classList.toggle('drafting',state.mode!=='intro');
    showcaseAgent=body;
    renderHeroAbilities();
    el('hero-portrait').src=body.portrait;
    el('art-word').textContent=body.name.toUpperCase();el('art-name').textContent=body.name.toUpperCase();
    document.querySelector('.art-caption small').textContent=n?'AGENT BODY':'FEATURED AGENT';
    let html='';
    if(state.mode==='intro'){
      html='<div class="hero-kicker"><span class="kicker-line"></span> VALORANT / RANDOMIZER</div><h1>Build your<br><em>S-tier</em> agent.</h1><p class="hero-copy">Choose between two agent bodies, then roll three abilities and one ultimate. Lock each roll or use a shared reroll.</p><div class="actions">'+button('Start draft')+'</div><div class="button-note">5 stages · 3 shared rerolls · 1 final grade</div>';
    }else if(state.mode==='between'){
      const last=state.picks[n-1];
      html='<div class="hero-kicker"><span class="kicker-line"></span> PICK 0'+n+' LOCKED</div><h2 class="pick-title">'+esc(last.item.name)+'</h2><div class="pick-detail">'+(last.tier?badge(last.tier):'<span>Body locked</span>')+'</div><div class="actions">'+button('Spin '+(n===4?'ultimate':n===1?'signature':'ability '+n))+'</div><div class="button-note">'+n+' / 5 picks locked · '+state.rerolls+' rerolls left</div>';
    }else if(state.mode==='done'){
      const points=score();
      html='<div class="hero-kicker"><span class="kicker-line"></span> DRAFT COMPLETE</div><h2 class="pick-title">Grade <span style="color:var(--gold)">'+grade(points)+'</span></h2><div class="result-score">'+points+' / 25 points</div><p class="hero-copy">'+esc(body.name)+' is ready. Your ultimate counted double.</p><div class="actions">'+button('Draft again')+'<button class="secondary" id="save-draft">Save to library</button><button class="secondary" id="share-draft">Share</button><button class="secondary" id="copy">Copy build</button></div>';
    }else{
      html='<div class="hero-kicker"><span class="kicker-line"></span> STAGE 0'+(n+1)+' / 05</div><h2 class="pick-title">'+esc(stages[n])+'</h2><p class="hero-copy">'+(n===0?'Roll for two agent bodies. Choose one to begin.':n===4?'Lock your rolled ultimate or reroll it. Its tier counts double.':'Lock your rolled ability or reroll it. Your tier is revealed when you lock it.')+'</p><div class="button-note">'+state.rerolls+' shared rerolls left</div>';
    }
    el('hero-content').innerHTML=html;
    el('slots').innerHTML=stages.map((_,i)=>slotMarkup(i)).join('');
    el('progress-text').textContent=n+' / 5 LOCKED';
    el('progress-track').innerHTML=stages.map((_,i)=>'<i class="'+(i<n?'filled':'')+'"></i>').join('');
    el('action')?.addEventListener('click',()=>{
      if(state.mode==='intro'||state.mode==='between')roll();
      else if(state.mode==='done'){reset();roll()}
    });
    el('copy')?.addEventListener('click',copyBuild);
    el('save-draft')?.addEventListener('click',()=>{
      const saved=window.AgentForgeLibrary?.saveDraft(state.picks.map(p=>p.item));
      el('save-draft').textContent=saved?'Saved ✓':'Storage unavailable';
    });
    el('share-draft')?.addEventListener('click',()=>window.AgentForgeLibrary?.shareDraft(state.picks.map(p=>p.item)));
    renderChoices();
  }
  async function copyBuild(){
    const text='Agent Forge — '+state.picks[0].item.name+' · '+grade(score())+' tier ('+score()+'/25)\n'+state.picks.slice(1).map((p,i)=>(i===3?'Ultimate':i===0?'Signature Ability':'Ability '+(i+1))+': '+p.item.name+' ['+p.tier.name+']').join('\n');
    try{await navigator.clipboard.writeText(text);el('copy').textContent='Copied ✓'}
    catch(e){window.prompt('Copy your build',text)}
  }
  el('reroll').addEventListener('click',()=>{if(state.mode==='choosing'){state.mode='between';roll(true)}});
  el('rules-icon').innerHTML=icon('rules');
  el('sound').innerHTML=icon(soundOn?'sound':'mute');
  el('sound').setAttribute('aria-pressed',String(soundOn));
  el('sound').setAttribute('aria-label',soundOn?'Turn sound off':'Turn sound on');
  el('sound').addEventListener('click',()=>{
    soundOn=!soundOn;
    try{localStorage.setItem('agentforge-sound',soundOn?'on':'off')}catch(e){}
    el('sound').innerHTML=icon(soundOn?'sound':'mute');
    el('sound').setAttribute('aria-pressed',String(soundOn));
    el('sound').setAttribute('aria-label',soundOn?'Turn sound off':'Turn sound on');sound();
  });
  const dialog=el('help-dialog');
  el('help-nav').addEventListener('click',()=>dialog.showModal());
  ['close-help','help-done'].forEach(id=>el(id).addEventListener('click',()=>dialog.close()));
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  reset();
  setInterval(rotateShowcase,4000);
})();
