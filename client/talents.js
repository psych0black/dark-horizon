'use strict';
// A arte de cada selo combina a insígnia de classe e a ação daquela técnica.
const Seals=(()=>{
 const paths={
 sword:'M6 26L25 4H29L27 10L9 28M4 18L14 28M10 21L25 7',
 bow:'M4 7Q24 5 25 27L4 7M5 26L27 4M21 4H27V10',
 spark:'M16 2L19 12L29 15L19 19L16 30L13 19L3 15L13 12ZM6 5L9 8M26 5L23 8',
 shield:'M16 3Q21 7 27 7V15Q26 23 16 29Q6 23 5 15V7Q11 7 16 3ZM16 8V23M10 14H22',
 fire:'M8 25Q2 18 11 10L12 16Q19 11 15 3Q31 14 24 25Q17 32 8 25M13 25Q12 21 18 16Q23 25 16 27Z',
 snow:'M16 2V30M4 9L28 23M4 23L28 9M11 6L16 10L21 6M11 26L16 22L21 26M6 14L10 12L9 7M23 25L22 20L27 18',
 bolt:'M19 2L5 18H14L11 30L27 12H18Z',
 eye:'M2 16Q16 -2 30 16Q16 34 2 16ZM21 16A5 5 0 1 1 11 16A5 5 0 1 1 21 16M16 2V6M16 26V30',
 skull:'M10 23L5 19V11Q16 -3 27 11V19L22 23V27H10ZM9 14L14 16L10 18ZM23 14L18 16L22 18ZM14 24V27M18 24V27',
 wing:'M6 27Q3 16 11 12L29 4L23 13L14 16L24 16L16 21L10 22L16 24Z',
 blood:'M16 2Q10 11 7 17A10 10 0 1 0 25 17Q22 11 16 2ZM11 19Q10 23 15 25',
 cross:'M12 4H20V12H28V20H20V28H12V20H4V12H12ZM13 16H19M16 13V19',
 spiral:'M29 16A13 13 0 1 0 16 29Q29 29 27 16A10 10 0 1 0 16 26A7 7 0 1 0 11 16Q11 21 17 20L19 16',
 crown:'M5 24L3 9L11 15L16 4L21 15L29 9L27 24ZM7 28H25M13 19H19',
 aim:'M16 2V10M16 22V30M2 16H10M22 16H30M26 16A10 10 0 1 1 6 16A10 10 0 1 1 26 16M14 16L16 14L18 16L16 18Z',
 moon:'M24 5A13 13 0 1 0 27 25Q8 23 16 8ZM23 11V19M19 15H27',
 axe:'M7 27L24 4M7 5Q17 3 29 16L22 21L12 11ZM5 24L10 29',
 sun:'M23 16A7 7 0 1 1 9 16A7 7 0 1 1 23 16M16 2V6M16 26V30M2 16H6M26 16H30M6 6L9 9M23 23L26 26M6 26L9 23M23 9L26 6',
 arrows:'M4 28L21 11M14 11H21V18M16 28L28 16M22 16H28V22M4 16L16 4M10 4H16V10',
 star:'M16 2L20 12L30 12L22 19L24 29L16 23L8 29L10 19L2 12L12 12Z'
 };
 const order={
  Guerreiro:'sword spiral bolt star crown shield fire axe blood moon wing cross sun skull arrows spark',
  Arqueiro:'bow arrows star sword blood wing eye spiral aim snow moon bolt spark crown fire skull',
  Mago:'fire snow bolt spark shield wing spiral star moon skull blood eye crown bow arrows sun',
  Paladino:'sword cross shield bolt sun moon wing crown fire eye axe star snow spiral aim spark'
 };
 const base={Guerreiro:'#ffad76',Arqueiro:'#93dfb1',Mago:'#a2d3ff',Paladino:'#ffe097'};
 const advanced={Guerreiro:'#ff6e69',Arqueiro:'#8ae5ed',Mago:'#c29bff',Paladino:'#fff3bf'};
 function icon(cls,id){
  const symbol=order[cls].split(' ')[id],color=(id<8?base:advanced)[cls];
  const strokes=Array.from({length:4},(_,j)=>id+1&1<<j?'<path d="M'+(6+j*6)+' 35h3"/>':'').join('');
  return '<svg aria-hidden="true" viewBox="0 0 36 38" style="color:'+color+'" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linejoin="round" stroke-linecap="round"><g transform="translate(2 1)"><path d="'+(paths[symbol]||paths.moon)+'"/></g>'+strokes+'</svg>'
 }
 return {icon}
})();
const TalentBook=(()=>{
 let selected=0,drag=null,stamp='',lastCombat,firstId;
 const percent=x=>Math.round(x*100)+'%';
 function describe(f,v){
  const effect=[];
  if(f.ratio)effect.push((f.hits?f.hits+' golpes de ':'')+v.damage+' de dano'+(f.area?' e 65% nos inimigos a até '+f.area+' m do alvo':'')+'.');
  if(f.dogs)effect.push('Invoca '+(f.dogs===1?'um esqueleto':'três esqueletos')+' por 18 s. Cada um ataca de perto por '+v.petDamage+' de dano e busca novos alvos. Máximo de três.');
  if(f.heal)effect.push('Restaura '+v.heal+' de vida.');
  if(f.shield)effect.push('Reduz o dano recebido em '+percent(v.shield)+' por '+v.duration(f.shield)+' s.');
  if(f.boost)effect.push('Aumenta o dano em '+percent(v.boost)+' por '+v.duration(f.boost)+' s.');
  if(f.slow)effect.push('Reduz a velocidade do alvo em 45% por '+v.duration(f.slow)+' s.');
  if(f.mark)effect.push('O alvo recebe 22% a mais de dano por '+v.duration(f.mark)+' s.');
  if(f.dot)effect.push('Causa mais '+Math.round(f.dot*v.damage)+' de dano por segundo durante 5 s.');
  if(f.execute)effect.push('Mais '+percent(f.execute)+' de dano contra alvos abaixo de 35% de vida.');
  if(f.long)effect.push('Mais 38% de dano a partir de 14 m.');
  if(f.dash)effect.push('Avança até '+f.dash+' m.');
  if(f.retreat)effect.push('Recua até '+f.retreat+' m.');
  if(f.drain)effect.push('Recupera '+percent(f.drain)+' do dano causado como vida.');
  if(f.regen)effect.push('Recupera '+f.regen+' de mana.');
  if(f.team)effect.push('Os benefícios atingem o grupo em até 18 m.');
  return effect.join(' ')
 }
 function summary(f,v){
  if(f.dogs)return f.dogs+' × '+v.petDamage+' por ataque';
  if(f.ratio)return (f.hits||1)*v.damage+' de dano';
  if(f.heal)return '+'+v.heal+' de vida';
  if(f.shield)return '−'+percent(v.shield)+' recebido';
  return '+'+percent(v.boost)+' de dano'
 }
 function open(){
  drag=null;if(firstId!==selfId){firstId=selfId;selected=C.bar.find(Number.isInteger)??0}
  const info=DH.discipline[C.cls];
  if(!$('talents')){
   closePreview();mode='wpause';stamp='';lastCombat=-1;
   ui.innerHTML='<main id="talents" style="--class:'+info.color+'"><header><div><small>DARK HORIZON &nbsp; / &nbsp; GUERRA ETERNA</small><h1>Árvore de habilidades</h1></div><div id="talentBudget"></div>'+btn('world','Fechar [K]')+'</header><section class="skillBody"><aside class="identity"><div class="rpgportraitText"></div><div id="spiritCard"></div></aside><section id="branches"></section><aside id="talentDetail"></aside></section><footer><div class="barInfo"><b>Barra de combate</b><span id="buildLock"></span></div><div id="buildBar"></div><small>Arraste um selo para a barra ou selecione a habilidade e clique em um espaço. Arraste entre espaços para trocar.</small></footer></main>';
   openPreview();
   const root=$('talents');
   root.ondragstart=e=>e.preventDefault();
   root.onpointerdown=e=>{
    const b=e.target.closest('[draggable="true"]');
    if(!b||e.button!==0||state.combat)return;
    drag={id:+b.dataset.id,x:e.clientX,y:e.clientY,pointer:e.pointerId,b};
    b.setPointerCapture(e.pointerId)
   };
   function clearHover(){root.querySelectorAll('.drop').forEach(o=>o.classList.remove('drop'))}
   function under(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]')}
   root.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
    if(!drag.ghost){
     const o=drag.ghost=document.createElement('div');
     o.className='dragSeal';o.innerHTML=Seals.icon(C.cls,drag.id);root.append(o)
    }
    drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
    clearHover();under(e)?.classList.add('drop')
   };
   root.onpointercancel=()=>{drag?.ghost?.remove();drag=null;clearHover()};
   root.onpointerup=e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const b=under(e),id=drag.id,moved=drag.ghost||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5;
    root.onpointercancel();
    if(!moved)return;
    const block=event=>{event.preventDefault();event.stopImmediatePropagation()};
    root.addEventListener('click',block,{once:true,capture:true});
    setTimeout(()=>root.removeEventListener('click',block,true),90);
    if(b)equip(id,+b.dataset.slot)
   };
  }
  refresh()
 }
 function branch(n,title){
  const body=Array.from({length:8},(_,j)=>{
   const i=n+j,f=DH.catalogue[C.cls][i],ok=DH.access(C,i),slot=C.bar.indexOf(i);
   const meta=ok?(slot>=0?'Barra '+(slot+1):'Livre')+' · '+C.skills[i]+'/10':'Nv. '+f.level+' · Bloq.';
   return '<button type="button" draggable="'+ok+'" data-id="'+i+'" class="skillNode '+(ok?'':'locked ')+(selected===i?'picked ':'')+(slot<0?'':'equipped')+'" data-act="talent:'+i+'" title="'+f.name+' · '+meta+'" aria-pressed="'+(selected===i)+'"><i>'+Seals.icon(C.cls,i)+'</i><strong>'+f.name+'</strong><small>'+meta+'</small></button>'
  }).join('');
  return '<div class="branch"><h2>'+title+'<small>'+DH.catalogue[C.cls].slice(n,n+8).filter(f=>DH.access(C,f.id)).length+' / 8</small></h2><div class="constellation">'+body+'</div></div>'
 }
 function detail(){
  const i=selected,f=DH.catalogue[C.cls][i],ok=DH.access(C,i),level=C.skills[i],info=DH.discipline[C.cls],slot=C.bar.indexOf(i);
  const v=DH.statsFor(C,i,level,state.energy),next=DH.statsFor(C,i,level+1,state.energy);
  const row=(name,val)=>'<div class="detailRow"><span>'+name+'</span><b>'+val+'</b></div>';
  const req='Nível '+f.level+(i>=8?' · '+classes[C.cls][0]+' com Lia':'');
  const gain=(i>=8?(v.spend?'−30 · reforçada':'30 para reforçar'):'+'+v.gain);
  return '<div class="school">'+f.school+' &nbsp; / &nbsp; '+(ok?(slot>=0?'Equipada · '+(slot+1):'Disponível'):'Bloqueada')+'</div><h2>'+f.name+'</h2><small>'+req+'</small><p>'+describe(f,v)+'</p>'+
   row('Mana',v.cost)+row('Recarga',v.cd+' s')+row('Alcance',f.ratio||f.dogs?f.range+' m':f.team?'Grupo · 18 m':'Pessoal')+row(info.resource,gain)+
   '<p class="scaling">Poder '+v.power+' · '+DH.attributes[info.stats[0]]+' × 1,5 + '+DH.attributes[info.stats[1]]+' × 0,41, nível, equipamento e raridade.</p>'+
   '<div class="pointPips">'+Array.from({length:10},(_,k)=>'<i class="'+(k<level?'filled':'')+'"></i>').join('')+'</div>'+
   '<b>Aprimoramento '+level+' / 10</b><p class="future">'+(level===10?'Aprimoramento máximo':summary(f,v)+' → '+summary(f,next)+'<br>Recarga '+v.cd+' → '+next.cd+' s · '+next.cost+' mana')+'</p>'+
   '<button class="learn" data-act="train:'+i+'" '+(!ok||!C.sp||level>=10||state.combat?'disabled':'')+'>'+(level===10?'Máximo':!ok?'Ainda bloqueada':state.combat?'Em combate':!C.sp?'Sem pontos':'Aprimorar · 1 ponto')+'</button><small>'+(ok?'Para equipar, clique no espaço desejado.':'O desbloqueio é gratuito.')+'</small>'
 }
 function refresh(){
  if(!$('talents'))return;
  const info=DH.discipline[C.cls],tier=DH.awakening(C),d=JSON.stringify([C.cls,C.level,C.sp,C.skills,C.sub,C.bar,C.attr,C.eq,selected,state.energy>=30,!!state.combat]);
  if(d!==stamp){
   stamp=d;
   $('talents').style.setProperty('--class',info.color);
   $('talentBudget').innerHTML='<strong>'+C.sp+'</strong> ponto'+(C.sp===1?'':'s')+(C.sp===1?' disponível':' disponíveis')+'<small>'+C.skills.reduce((a,b)=>a+b,0)+' / 160 investidos</small>';
   $('talents').querySelector('.rpgportraitText').innerHTML='<b>'+safeText(C.name)+'</b><small>'+C.cls+' · Nv. '+C.level+'</small>';
   $('branches').innerHTML=branch(0,C.cls)+branch(8,classes[C.cls][0]);
   $('spiritCard').innerHTML='<h3>'+info.spirit+'</h3>'+(tier?'Despertar '+tier+' / 6 · +'+percent(tier*.038)+' de potência': 'Despertar no nível 75 após evoluir')+'<p>'+(C.sub?C.sub+' · evolução concluída':'A Ascensão do Herói · Lia, nível 20')+'</p><small>Redistribua os pontos com Lia na Vila do Alvorecer.</small>'+(C.level>=20&&!C.sub&&!state.realm?btn('route:'+DH.evolutionQuest,'Ir até Lia'):'');
   $('talentDetail').innerHTML=detail();
   $('buildBar').innerHTML=C.bar.map((id,k)=>'<button class="buildSlot '+(id===selected?'picked':'')+'" data-act="place:'+k+'" data-slot="'+k+'" data-id="'+id+'" draggable="'+(id!=null)+'" title="Espaço '+(k+1)+' · '+(id==null?'Vazio':DH.catalogue[C.cls][id].name)+'"><small>'+(k+1)+'</small>'+(id==null?'<i>+</i>':Seals.icon(C.cls,id))+'<span>'+(id==null?'Vazio':DH.catalogue[C.cls][id].name)+'</span></button>').join('')
  }
  const lock=state.combat?'Em combate · '+state.combat+' s':info.resource+' '+state.energy+'/100 · barra editável';
  if(lastCombat!==lock){lastCombat=lock;$('buildLock').textContent=lock}
 }
 function equip(id,index){
  if(state.combat)return message('Aguarde o fim do combate.');
  if(!DH.access(C,id))return message('Selecione uma habilidade liberada.');
  const slots=C.bar.slice(),prior=slots.indexOf(id);if(prior===index)return;
  if(prior!==-1)slots[prior]=slots[index];slots[index]=id;selected=id;send({t:'build',slots})
 }
 function act(k,i){
  if(k==='talent'){selected=i;refresh()}
  if(k==='place')equip(selected,i);
  if(k==='train'&&!state.combat)send({t:'up',i,n:1})
 }
 return {open,refresh,act,describe}
})();
