(() => {
  const el=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const description=s=>esc(s).replace(/&lt;(\/|[a-zA-Z]+)&gt;/g,(_,tag)=>tag==='/'?'</span>':'<span class="game-emphasis">');
  const agents=window.AGENTS.slice().sort((a,b)=>a.name.localeCompare(b.name));
  const select=el('ability-agent');
  agents.forEach(a=>{
    const option=document.createElement('option');
    option.value=a.id;option.textContent=a.name;select.appendChild(option);
  });
  function render(){
    const query=el('ability-search').value.trim().toLowerCase();
    const agentId=select.value,type=el('ability-type').value;
    const groups=agents.filter(a=>!agentId||a.id===agentId).map(agent=>{
      const agentMatches=agent.name.toLowerCase().includes(query);
      const abilities=agent.abilities.filter(b=>{
        if(type==='ultimate'&&b.slot!=='Ultimate')return false;
        if(type==='basic'&&b.slot==='Ultimate')return false;
        return !query||agentMatches||[b.name,b.description].join(' ').toLowerCase().includes(query);
      }).sort((a,b)=>(a.slot==='Ultimate')-(b.slot==='Ultimate'));
      return {agent,abilities};
    }).filter(g=>g.abilities.length);
    const count=groups.reduce((n,g)=>n+g.abilities.length,0);
    el('ability-count').textContent=groups.length+' AGENTS · '+count+' ABILITIES';
    el('ability-groups').classList.toggle('ultimate-view',type==='ultimate');
    if(type==='ultimate'){
      el('ability-groups').innerHTML=groups.length?groups.map(({agent,abilities})=>
        '<section class="ultimate-agent-card"><div class="ultimate-agent-heading"><span class="choice-icon agent-icon"><img src="'+esc(agent.icon)+'" alt=""></span><div><div class="choice-overline">'+esc(agent.role)+'</div><h3>'+esc(agent.name)+'</h3></div></div>'+
        abilities.map(b=>'<details class="ultimate-detail"><summary><span class="choice-icon"><img src="'+esc(b.icon)+'" alt=""></span><span class="ultimate-name">'+esc(b.name)+'</span><span class="ultimate-chevron" aria-hidden="true">⌄</span></summary><p class="game-description">'+description(b.description)+'</p></details>').join('')+'</section>'
      ).join(''):'<p class="empty-library">No matching abilities. Try clearing the filters.</p>';
      return;
    }
    el('ability-groups').innerHTML=groups.length?groups.map(({agent,abilities})=>
      '<section class="agent-group"><div class="agent-group-heading"><div class="choice-icon agent-icon"><img src="'+esc(agent.icon)+'" alt=""></div><div><div class="choice-overline">'+esc(agent.role)+'</div><h3>'+esc(agent.name)+'</h3></div></div>'+
      '<div class="ability-group-grid">'+abilities.map(b=>
        '<article class="index-ability-card"><div class="choice-card-top"><div class="choice-icon"><img src="'+esc(b.icon)+'" alt=""></div><div><div class="choice-overline">'+(b.slot==='Ultimate'?'ULTIMATE':'BASIC / SIGNATURE')+'</div><h4>'+esc(b.name)+'</h4></div></div><p class="game-description">'+description(b.description)+'</p></article>'
      ).join('')+'</div></section>'
    ).join(''):'<p class="empty-library">No matching abilities. Try clearing the filters.</p>';
  }
  el('ability-search').addEventListener('input',render);
  select.addEventListener('change',render);
  el('ability-type').addEventListener('change',render);
  el('ability-reset').addEventListener('click',()=>{
    el('ability-search').value='';select.value='';el('ability-type').value='';render();
  });
  render();
})();
