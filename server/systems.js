'use strict';
const H=require('../client/shared'),{distance:d,zone,zones,slots,base,unlock,classes,HP,MP}=H;
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f<>]/g,' ').trim().slice(0,150):'';
const date=()=>new Date().toISOString().slice(0,10);
module.exports={
 social(){
  for(const p of this.players.values())p.send({t:'social',list:[...this.players.values()].filter(b=>!b.stealth||p===b||p.user.role==='OWNER').map(b=>({id:b.id,name:b.c.name,cls:b.c.cls,level:b.c.level})),party:[...p.party.members].map(b=>b.id),lead:p.party.lead,event:this.event,rate:this.rate,drop:this.drop})
 },
 split(p){
  const g=p.party;g.members.delete(p);if(g.lead===p.id)g.lead=[...g.members][0]?.id;
  p.party={lead:p.id,members:new Set([p])};p.invite=null
 },
 enter(p){
  const group=[...p.party.members];
  if(p.realm||p.party.lead!==p.id||group.length>4||group.some(b=>b.realm||d(b,H.gate)>7||b.c.level<15))return this.note(p,'O líder deve reunir até 4 heróis de nível 15+ junto à entrada nos Campos.');
  const realm={id:require('node:crypto').randomUUID(),mobs:[],stage:0,n:group.length,claimed:new Set(),clear:false,participants:new Set(group.map(x=>x.id))};
  this.realms.set(realm.id,realm);this.wave(realm);
  for(const b of group){this.persist(b);this.teleport(b,{x:0,z:8},realm.id);this.note(b,'Cripta do Rei Esquecido · elimine os esqueletos.')}
 },
 wave(r){
  const k=r.stage,n=r.n,z=-26*k;
  r.clear=false;r.mobs=[];r.wave=1;r.keys=0;
  this.reinforce(r)
 },
 reinforce(r){
  const k=r.stage,n=r.n,z=-26*k;
  r.mobs=[];
  if(k<2)for(let i=0;i<3+n;i++)this.spawn(r,2,k?'Guarda de ossos':'Esqueleto da cripta',15+k,(i%3-1)*4,z-5+Math.floor(i/3)*3,k&&i%2?'elite':'mob',2.2+.95*(n-1));
  else this.spawn(r,2,k===2?'Guardião da Cripta':'Rei Esquecido',k===2?17:19,0,z-4,k===2?'guard':'king',5.5+3.4*(n-1))
 },
 interact(p){
  const c=p.c,r=this.realms.get(p.realm);
  if(p.realm){
   if(!r.clear)return this.note(p,'Derrote os inimigos desta sala.');
   if(r.stage===1&&r.keys!==3){
    const bit=p.x<0?1:2;
    if(d(p,{x:bit===1?-7:7,z:-30})<2.9){
     r.keys|=bit;
     this.each(p,b=>this.note(b,r.keys===3?'Runas acesas! Volte ao centro.':'Busque a outra runa azul.'),150);return
    }
    return this.note(p,'Acenda as duas runas azuis com E, uma de cada lado da sala.')
   }
   if(d(p,{x:0,z:-26*r.stage})>4)return this.note(p,'Aproxime-se do selo no centro da sala.');
   if(r.stage<3){
    r.stage++;this.wave(r);this.each(p,b=>this.note(b,'Selo rompido · siga pelo corredor ao norte.'),150);return
   }
   if(r.claimed.has(p.id)||c.chests.includes(r.id)||!r.participants.has(p.id))return this.note(p,'Baú já coletado.');
   r.claimed.add(p.id);c.chests=[...c.chests.slice(-8),r.id];this.progress(p,'crypt',2);
   this.award(p,H.need(16)*.4,400);
   const v=Math.random();this.dropItem(p,19,v<.03?4:v<.28?3:2);this.change(p);this.note(p,'Baú aberto! Volte aos Campos pelo menu da Cripta.');return
  }
  const z=zone(p);
  if(d(p,H.gate)<3.8&&d(p,z)>2.6)return p.send({t:'gate'});
  for(let i=0;i<3;i++)if(d(H.node(z,i),p)<2.9){
   const k=z.i+':'+i;
   if(c.gather[k]>this.time)return this.note(p,'O recurso cresce novamente em alguns segundos.');
   c.gather[k]=this.time+20;this.progress(p,'gather',z.i);c.gold+=2;this.change(p);
   const q=H.tasks[p.collectRoute];p.collectRoute=null;
   if(q&&q.z===z.i&&c.quests[q.id]<q.count)this.navigate(p,q.id,true);
   return this.note(p,'Coleta · '+z.resource+'  +2 ouro')
  }
  if(d(p,z)>5.8)return this.note(p,'Fale com '+z.npc+' no círculo do mapa ou aproxime-se de um recurso.');
  p.send({t:'npc',z:z.i})
 },
 command(p,a){
  const c=p.c,t=this.time,k=a.t,i=a.i,z=zone(p),shop=!p.realm&&d(z,p)<6;
  const fail=msg=>this.note(p,msg);
  if(k==='move'){
   if(!Number.isFinite(a.x)||!Number.isFinite(a.z)||Math.abs(a.x)>1||Math.abs(a.z)>1)return;
   p.move=[a.x,a.z,!!a.run];p.last=t;
   if(Math.abs(a.x)+Math.abs(a.z)>.05){p.auto=false;p.route=null;p.collectRoute=null}return
  }
  if(k==='route')return this.navigate(p,i);
  if(k==='auto'){p.route=null;p.auto=!!a.on;p.target=0;p.move=[0,0,false];return}
  if(k==='cast'){p.route=null;return this.skill(p,i,a.id)}
  if(k==='interact')return this.interact(p);
  if(k==='enter')return this.enter(p);
  if(k==='exit'&&p.realm)return this.teleport(p,zones[2]);
  if(k==='admin')return this.admin(p,a);
  if(['build','up','resetSkill'].includes(k))return this.configure(p,a);
  if(k==='sub')return fail('Conclua A Ascensão do Herói com Lia no nível 20.');
  if(k==='say'){
   const text=clean(a.text);if(!text||t<p.mutedUntil)return;
   p.mutedUntil=t+1;let ch=['local','grupo'].includes(a.channel)?a.channel:'global';
   const send=b=>b.send({t:'chat',name:c.name,channel:ch,text});
   if(ch==='local')this.each(p,send,32);else for(const b of ch==='grupo'?p.party.members:this.players.values())send(b);
   return
  }
  if(k==='invite'){
   const b=this.players.get(a.id);
   if(p.realm||!b||b.realm||p===b||b.party.members.size>1||p.party.lead!==p.id||p.party.members.size>=4||p.nextInvite>t)return fail('Convite indisponível.');
   p.nextInvite=t+2;b.invite={id:p.id,until:t+40};b.send({t:'invite',name:c.name});return fail('Convite enviado.')
  }
  if(k==='accept'){
   const b=this.players.get(p.invite?.id);
   if(p.realm||!b||b.realm||p.party.members.size>1||b.party.lead!==b.id||b.party.members.size>=4||p.invite.until<t)return fail('Convite expirado.');
   this.split(p);p.party=b.party;p.party.members.add(p);return this.social()
  }
  if(k==='leave'){this.split(p);return this.social()}
  if(k==='quest'){
   if(!shop||!int(i,0,H.tasks.length-1))return fail('Vá ao acampamento da missão.');
   const q=H.tasks[i];
   if(c.day!==date()){c.done=c.done.filter(n=>n!==22);delete c.quests[22];c.day=date()}
   if(q.z!==z.i||q.level>c.level||c.done.includes(i))return fail('Missão indisponível.');
   if(!(i in c.quests)){
    c.quests[i]=['visit','evolution'].includes(q.type)?1:0;fail('Missão aceita · '+q.title)
   }else if(c.quests[i]>=q.count){
    if(q.type==='evolution'&&this.combat(p))return fail('Aguarde o fim do combate.');
    delete c.quests[i];c.done.push(i);if(q.type==='evolution')require('./abilities').specialize(c,true);this.award(p,q.xp,q.gold);fail('Missão concluída · '+q.title)
   }else return fail('Complete o objetivo antes de entregar.')
  }else if(k==='travel'){
   if(!shop||!int(i,0,zones.length-1)||zones[i].level>c.level)return fail('Viagem indisponível.');
   return this.teleport(p,zones[i])
  }else if(k==='buy'){
   if(!shop||c.gold<12||c.potions>=99)return fail('Confira o ouro e o limite de 99 poções.');
   c.gold-=12;c.potions++
  }else if(k==='potion'){
   if(c.potions<=0||p.potion>t||c.hp>=HP(c)&&c.mp>=MP(c))return fail('Poção indisponível.');
   c.potions--;p.potion=t+8;this.heal(p,.48*HP(c));c.mp=Math.min(MP(c),c.mp+MP(c)*.4)
  }else if(k==='equip'||k==='sell'){
   const v=c.inv.findIndex(it=>it.id===a.id);if(v<0)return fail('Item indisponível.');
   const it=c.inv[v];if(k==='sell'){
    if(!shop)return fail('Vá até o comerciante.');
    c.inv.splice(v,1);c.gold+=it.power
   }else{
    if(it.cls!==c.cls||it.l>c.level)return fail('Verifique a classe e o nível.');
    const old=c.eq[it.slot];c.inv.splice(v,1);if(old)c.inv.push(old);c.eq[it.slot]=it
   }
  }else if(k==='unequip'){
   if(!int(i,0,slots.length-1)||!c.eq[slots[i]]||c.eq[slots[i]].id!==a.id||c.inv.length>=60)return fail('Confira a mochila.');
   c.inv.push(c.eq[slots[i]]);delete c.eq[slots[i]]
  }else if(k==='sortBag')c.inv.sort((a,b)=>b.r-a.r||b.power-a.power);
  else if(k==='attr'&&int(i,0,5)&&int(a.n,1,c.ap)){c.ap-=a.n;c.attr[i]+=a.n}
  else if(k==='resetAttr'){c.ap+=c.attr.reduce((n,v,i)=>n+v-base[c.cls][i],0);c.attr=[...base[c.cls]]}
  else return;
  if(c.sub!=='Necromante')p.pets=[];
  c.hp=Math.min(c.hp,HP(c));c.mp=Math.min(c.mp,MP(c));this.change(p)
 }
};
