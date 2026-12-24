'use strict';
const abilities=require('./abilities');
const H=require('../client/shared'),{randomUUID}=require('node:crypto');
const {zones,zone,slots,base,unlock,classes,need,HP,MP,distance:d,safe}=H;
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b,clip=(n,a,b)=>Math.min(b,Math.max(a,n)),fixed=n=>Math.round(n*100)/100;
const roll=n=>Math.floor(Math.random()*n),today=()=>new Date().toISOString().slice(0,10);
function item(cls,i,l,r,experimental=false){
 const slot=slots[i],coef=(experimental?[1,2,4,8,25,40]:[1,1.24,1.58,2,2.6,3.4])[r];
 return {id:randomUUID(),slot,l,r,cls,power:Math.round((4+2*l)*coef),name:slot+' · '+cls+' '+H.rarity[r]}
}
function newHero(name,cls,admin=false){
 const c={baseVersion:2,name,cls,admin,sub:'',x:0,z:44,face:0,level:1,xp:0,gold:35,ap:0,skillVersion:2,sp:1,bonusSp:0,bar:[],attr:[...base[cls]],skills:Array(16).fill(0),inv:[item(cls,1,1,0)],eq:{},potions:3,quests:{},done:[],gather:{},kills:0,day:today(),chests:[],cooldowns:[]};
 abilities.prepare(c);c.eq[slots[5]]=item(cls,5,1,0);c.hp=HP(c);c.mp=MP(c);return c
}
function level(c,n,reset=false){
 c.level=n;if(reset){c.attr=[...base[c.cls]];c.xp=0;c.ap=5*(n-1)}
 abilities.prepare(c);c.hp=HP(c);c.mp=MP(c)
}
function makeGroup(p){return {lead:p.id,members:new Set([p])}}
const misc=require('./systems');
class Game{
 constructor(db){
  this.db=db;this.players=new Map();this.realms=new Map();this.serial=1;this.time=Date.now()/1000;this.step=0;
  this.event='';this.rate=1;this.drop=1;this.reset();
 }
 reset(){
  const world={id:0,mobs:[],stage:0};this.realms.set(0,world);
  for(const z of zones){
   for(let i=0;i<9;i++){
    const {x,z:b}=H.encounter(z,i);
    const spread=Math.min(9,H.topLevel(z)-z.level-1);
    this.spawn(world,z.i,z.mob,z.level+Math.round(spread*i/8),x,b,i===8?'elite':'mob')
   }
   const chief=H.chiefAt(z);
   this.spawn(world,z.i,z.chief,H.topLevel(z),chief.x,chief.z,z.i<2?'elite':'boss')
  }
  this.spawn(world,2,'Kaeldris',15,0,-58,'dragon')
 }
 spawn(realm,region,name,lv,x,z,kind='mob',scale=1){
  const factor={mob:1,elite:2.7,boss:12,dragon:16,guard:7,king:14}[kind];
  const m={id:this.serial++,region,name,lv,x,z,face:kind==='dragon'?Math.PI:0,home:{x,z},kind,max:Math.round((111+lv*38+lv*lv*.75)*factor*scale),dead:0,hit:0,slow:0,dots:new Map(),credit:new Map(),wind:null,phase:1};
  m.hp=m.max;realm.mobs.push(m);return m
 }
 join(id,c,user,send,kick){
  // Atualiza apenas o valor inicial. Dias, equipamentos e pontos gastos permanecem intactos.
  if(!c.baseVersion){
   const hp=HP(c),mp=MP(c);
   c.attr=c.attr.map((v,i)=>v+base[c.cls][i]-H.oldBase[c.cls][i]);
   c.hp+=HP(c)-hp;c.mp+=MP(c)-mp;c.baseVersion=2;
   if(!H.safe(c))H.move(c,c.x,c.z);
  }
  abilities.prepare(c);
  const p={energy:0,combatUntil:Math.min(this.time+6,c.combatUntil||0),id,c,user,send,kick,x:c.x,z:c.z,face:c.face||0,realm:0,move:[0,0,false],last:0,cd:c.cooldowns||[],cast:0,auto:false,target:0,party:null,mutedUntil:0,shield:0,buff:0,stealth:false,invul:false,pets:[],route:null,stamp:0,steps:0,dirty:true,walk:false};
  if(c.day!==today()){c.day=today();c.done=c.done.filter(i=>i!==22);delete c.quests[22]}
  this.players.set(id,p);p.party=makeGroup(p);
  for(const r of this.realms.values()){
   const resume=r.resuming?.get(id);if(!resume)continue;
   r.resuming.delete(id);
   if(resume.until>this.time){
    p.realm=r.id;p.x=resume.x;p.z=resume.z;
    const mate=[...this.players.values()].find(b=>b.id!==id&&b.realm===r.id&&b.party.members.size<4);
    if(mate){p.party=mate.party;p.party.members.add(p)}
    break
   }
  }
  this.persist(p);
  send({t:'start',id,c,role:user.role,inviteOnly:false});this.note(p,'Bem-vindo ao reino, '+c.name+'! Fale com '+zone(p).npc+' usando E.');
  this.snapshot(p);this.social();return p
 }
 leave(p,resume=false){
  if(!this.players.has(p.id))return;
  if(resume&&p.realm){
   const r=this.realms.get(p.realm);
   if(r){r.resuming??=new Map();r.resuming.set(p.id,{x:p.x,z:p.z,until:this.time+45})}
  }
  this.persist(p);this.players.delete(p.id);this.split(p);this.social()
 }
 persist(p){
  if(!p.realm){p.c.x=p.x;p.c.z=p.z;p.c.face=p.face}
  p.c.combatUntil=p.combatUntil;p.c.cooldowns=p.cd;this.db.save(p)
 }
 note(p,msg){p.send({t:'note',msg})}
 each(p,fn,r=65){for(const b of this.players.values())if(b.realm===p.realm&&d(p,b)<r)fn(b)}
 fx(p,a){this.each(p,b=>b.send({t:'fx',...a}))}
 change(p){this.persist(p);p.send({t:'hero',c:p.c});p.dirty=false}
 teleport(p,at,realm=0){
  p.realm=realm;p.x=at.x;p.z=at.z;p.move=[0,0,false];p.auto=false;p.target=0;p.face=0;p.pets=[];p.route=null;p.collectRoute=null;
  this.persist(p);p.dirty=true;p.send({t:'warp',x:p.x,z:p.z,realm})
 }
 award(p,xp,gold){
  const c=p.c,old=c.level;
  xp=Math.round(xp*this.rate);c.xp+=xp;c.gold+=gold;
  while(c.level<H.maxLevel&&c.xp>=need(c.level)){c.xp-=need(c.level);c.ap+=5;level(c,c.level+1)}
  if(c.level===H.maxLevel)c.xp=0;
  if(old!==c.level){this.note(p,'Nível '+c.level+'! Distribua seus pontos em C e K.');this.social()}
  p.send({t:'fx',x:p.x,z:p.z,text:'+'+xp+' XP  ·  +'+gold+' ouro',color:'#ffe69b'})
 }
 dropItem(p,lv,r){
  const c=p.c;if(c.inv.length>=60){c.gold+=lv*8;return this.note(p,'Mochila cheia. Espólio convertido em ouro.')}
  const it=item(c.cls,roll(slots.length),Math.min(c.level,lv),r);c.inv.push(it);this.note(p,'Recebeu '+it.name)
 }
 progress(p,type,z,n=1){
  for(const [id,v]of Object.entries(p.c.quests)){
   const q=H.tasks[id];if(q.z!==z||q.type!==type&&!(type==='hunt'&&q.type==='daily'))continue;
   const prev=Math.floor(v);p.c.quests[id]=Math.min(q.count,v+n);if(prev!==Math.floor(p.c.quests[id]))p.dirty=true
  }
 }
 hurt(p,m,n){
  if(m.dead||m.hp<=0||!this.players.has(p.id))return;
  p.combatUntil=this.time+6;if(m.mark>this.time)n*=1.22;
  const crit=roll(100)<Math.min(40,4+p.c.attr[1]*.33);
  n=Math.min(m.hp,Math.round(n*(crit?1.55:1)));m.hp-=n;m.credit.set(p.id,this.time);
  this.fx(p,{x:m.x,z:m.z,text:(crit?'✦ ':'')+n,color:crit?'#ffe267':'#fff1dd'});
  if(m.hp>0)return;
  m.dead=this.time+(p.realm?86400:m.kind==='mob'?9:35);m.dots.clear();m.wind=null;m.mark=0;
  const recipients=new Set();
  for(const [id,t] of m.credit){
   let b=this.players.get(id);if(!b||this.time-t>22||p.realm!==b.realm||d(b,m)>38)continue;
   for(const ally of b.party.members)if(ally.realm===p.realm&&d(ally,m)<35&&ally.c.level>=m.lv-7&&(!(m.kind==='dragon'||m.kind==='boss')||ally.c.level>=15)&&(!m.name.startsWith('Xerex')||ally.c.level>=49))recipients.add(ally)
  }
  for(const b of recipients){
   const c=b.c,k=m.kind,ratio=Math.max(.05,1-Math.max(0,c.level-m.lv-3)*.12);
   const xp=Math.max(12,need(m.lv)/Math.min(34,11+1.6*m.lv))*ratio*({mob:1,elite:3,guard:8,king:20,boss:20,dragon:20}[k]);
   c.kills++;if(k==='boss'&&m.name===zones[m.region].chief)this.progress(b,'chief',m.region);if(!p.realm)this.progress(b,'hunt',m.region);if(k==='dragon'){c.dragon=true;this.progress(b,'dragon',2)}
   if(m.name.startsWith('Xerex'))c.xerex=true;
   this.award(b,xp,Math.ceil(3+m.lv*1.6));
   if(Math.random()<this.drop*(k==='mob'?.27:k==='elite'?.65:1)){
    let v=Math.random();this.dropItem(b,m.lv,Math.max(['king','boss','dragon'].includes(k)?2:0,v<.46?0:v<.78?1:v<.95?2:v<.992?3:v<.9997?4:5))
   }
   this.change(b)
  }
  m.credit.clear()
 }
 can(p,m){return m&&!m.dead&&m.hp>0&&p.c.level>=m.lv-7&&(!(m.kind==='dragon'||m.kind==='boss')||p.c.level>=Math.min(15,m.lv))&&(!m.name.startsWith('Xerex')||p.c.level>=49)}
 nearest(p,rad=49){
  let target=null;for(const m of this.realms.get(p.realm).mobs){
   const rating=d(p,m)+(p.auto&&!p.realm?Math.max(0,m.lv-p.c.level)*3+(m.kind==='elite'?5:0):0);
   if(this.can(p,m)&&rating<rad){target=m;rad=rating}
  }return target
 }
 heal(p,n){const c=p.c,v=Math.min(HP(c)-c.hp,Math.round(n));c.hp+=v;if(v>0)this.fx(p,{x:p.x,z:p.z,text:'+'+Math.round(v),color:'#72ffad'})}
}
Object.assign(Game.prototype,require('./simulation'),require('./navigation'),abilities.handlers,misc,{admin:require('./admin')});
module.exports={Game,newHero,item,level};
