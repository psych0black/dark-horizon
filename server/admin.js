'use strict';
const H=require('../client/shared');
const text=v=>typeof v==='string'?v.replace(/[<>\x00-\x1f]/g,' ').trim().slice(0,140):'';
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
module.exports=function admin(p,a){
 if(p.user.role!=='OWNER')return this.note(p,'Acesso restrito.');
 const {op,n,i,cls,r}=a,b=this.players.get(a.id)||(!a.id?p:null),say=msg=>this.note(p,msg);
 const {item,level}=require('./world');
 this.db.audit(p,{op,id:a.id,n,i,cls,r,txt:text(a.txt),legacy:a.legacy===true});
 if(op==='logs')return p.send({t:'logs',logs:this.db.logs()});
 if(op==='announce'||op==='event'){
  if(op==='event')this.event=text(a.txt);
  for(const o of this.players.values())o.send({t:'chat',name:'Psycho Black',channel:'reino',text:text(a.txt)||'Evento encerrado.'});
  return this.social()
 }
 if(['rate','drop'].includes(op)&&Number.isFinite(n)&&n>=.1&&n<=100){
  this[op]=n;this.social();return say('Multiplicador alterado para '+n+'×.')
 }
 if(op==='reload'){this.reset();return say('Monstros do mundo restaurados.')}
 if(op==='crypt'){
  for(const o of this.players.values())if(o.realm)this.teleport(o,H.zones[2]);
  for(const id of this.realms.keys())if(id)this.realms.delete(id);
  return say('Instâncias encerradas.')
 }
 if(!b)return say('Jogador indisponível.');
 if(op==='kick'||op==='ban'){
  if(b.user.role==='OWNER')return say('A conta do proprietário está protegida.');
  if(op==='ban'){if(!int(n,1,10080))return say('Suspensão de 1 a 10080 minutos.');this.db.ban(b,Date.now()+n*60000)}
  b.kick();return say('Jogador desconectado.')
 }
 const c=b.c;
 if(['class','level','sub','buildReset','skillReset','awaken'].includes(op)&&this.combat(b))return say('Personagem em combate. Aguarde para alterar a build.');
 if(op==='awaken')return say(H.awakening(c)?H.discipline[c.cls].spirit+' · estágio '+H.awakening(c):'Requer evolução e nível 75.');
 if(op==='buildReset'||op==='skillReset'){
  if(op==='buildReset')c.bar=[];else c.skills=Array(16).fill(0);
  require('./abilities').prepare(c);this.change(b);return say('Configuração restaurada.')
 }
 if(op==='warp'&&int(i,0,H.zones.length)){this.teleport(b,i===H.zones.length?{x:0,z:-43}:H.zones[i])}
 else if(op==='spawn'||op==='boss'){
  if(b.realm)return say('Faça isso no mundo aberto.');
  const w=this.realms.get(0),z=H.zone(b);if(w.mobs.length>=H.zones.length*10+50)return say('Reinicie os monstros antes de criar outros.');
  this.spawn(w,z.i,op==='boss'?z.chief:z.mob,int(n,1,H.maxLevel)?n:z.level,b.x,b.z-9,op==='boss'?'boss':'mob')
 }else if(op==='invul'||op==='stealth'){if(b!==p)return say('Apenas para o proprietário.');b[op]=!b[op]}
 else if(op==='heal'){c.hp=H.HP(c);c.mp=H.MP(c)}
 else if(op==='quest'&&i!==H.evolutionQuest&&int(i,0,H.tasks.length-1)){delete c.quests[i];c.done=c.done.filter(v=>v!==i);c.admin=true}
 else if(op==='item'&&int(i,0,10)&&int(r,0,5)&&int(n,1,60)&&c.inv.length+n<=60){
  if(a.legacy&&p!==b)return say('Os fatores experimentais são exclusivos do proprietário.');
  for(let j=0;j<n;j++)c.inv.push(item(c.cls,i,c.level,r,a.legacy===true));c.admin=true
 }else if(['gold','xp','sp','ap'].includes(op)&&int(n,1,1000000)){
  if(op==='xp')this.award(b,n,0);else if(op==='sp'){if(c.bonusSp+n>10000000)return say('Valor acima do limite.');c.bonusSp+=n;c.sp+=n}else c[op]+=n;c.admin=true
 }else if(op==='reset'){this.command(b,{t:'resetAttr'})}
 else if(op==='level'&&int(n,1,H.maxLevel)||op==='class'&&typeof cls==='string'&&Object.hasOwn(H.classes,cls)){
  const lv=op==='level'?n:c.level;
  const remove=Object.values(c.eq).filter(v=>v.l>lv||op==='class'&&v.cls!==cls);
  if(c.inv.length+remove.length>60)return say('Abra espaço na mochila primeiro.');
  for(const o of remove){delete c.eq[o.slot];c.inv.push(o)}
  if(op==='class'&&cls!==c.cls){c.cls=cls;c.skills=[];c.bar=[];require('./abilities').specialize(c,false);b.cd=[];b.energy=0}level(c,lv,true);b.pets=[];c.admin=true
 }else if(op==='sub'&&c.level>=20){require('./abilities').specialize(c,!c.sub);b.pets=[];c.admin=true}
 else return say('Confira o valor, o nível e o espaço disponível.');
 this.change(b);this.social();say('Ação aplicada a '+c.name+'.')
};
