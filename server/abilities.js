'use strict';
const H=require('../client/shared');
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const empty=()=>Array(16).fill(0);
const unlocked=c=>H.unlock.map((_,i)=>i).filter(i=>H.access(c,i));
function prepare(c){
 if(c.skillVersion!==2){
  const invested=(c.skills||[]).map(v=>Math.max(0,v-1));
  const earned=Math.max(0,(c.sp||0)+invested.reduce((a,b)=>a+b,0)-(c.level-1));
  c.bonusSp=earned;c.skillVersion=2;
  c.skills=empty();c.bar=[];c.cooldowns=[];
  const offset=c.sub==='Necromante'?8:0;
  invested.forEach((n,i)=>{if(H.access(c,i+offset))c.skills[i+offset]=Math.min(n,10)});
  if(offset)c.bar=Array.from({length:8},(_,i)=>8+i);
  if(c.sub&&c.level>=20&&!c.done.includes(H.evolutionQuest))c.done.push(H.evolutionQuest)
 }
 if(c.level<20||c.sub!==H.classes[c.cls][0])c.sub='';
 if(!c.sub)c.done=c.done.filter(i=>i!==H.evolutionQuest);
 c.bonusSp=valid(c.bonusSp,10000000)?c.bonusSp:0;
 c.sp=c.level+c.bonusSp;
 c.skills=empty().map((_,i)=>{
  const n=c.skills?.[i];if(!H.access(c,i)||!valid(n,10)||c.sp<n)return 0;
  c.sp-=n;return n
 });
 const available=unlocked(c),used=new Set();
 const bar=Array.from({length:8},(_,i)=>{
  const v=c.bar?.[i];if(!H.access(c,v)||used.has(v))return null;
  used.add(v);return v
 });
 for(const v of available)if(!used.has(v)&&bar.includes(null))bar[bar.indexOf(null)]=v;
 c.bar=bar
}
function specialize(c,on){
 c.sub=on?H.classes[c.cls][0]:'';
 delete c.quests[H.evolutionQuest];
 c.done=c.done.filter(i=>i!==H.evolutionQuest);
 if(on)c.done.push(H.evolutionQuest);
 prepare(c)
}
function validBar(c,slots){
 if(!Array.isArray(slots)||slots.length!==8)return false;
 const ids=slots.filter(i=>i!==null);
 return ids.length===Math.min(8,unlocked(c).length)&&ids.length===new Set(ids).size&&ids.every(i=>H.access(c,i))
}
const handlers={
 combat(p){
  return Math.max(0,Math.ceil((p.combatUntil||0)-this.time))
 },
 configure(p,a){
  const c=p.c,{i,n}=a;
  if(this.combat(p))return this.note(p,'Aguarde o fim do combate para alterar habilidades.');
  if(a.t==='build'){
   if(!validBar(c,a.slots))return this.note(p,'Use habilidades liberadas, sem repetir.');
   c.bar=a.slots.slice();p.auto=false;
  }else if(a.t==='up'){
   if(!H.access(c,i)||!Number.isSafeInteger(n)||n<1||n>c.sp||c.skills[i]+n>10)return this.note(p,'Confira o nível e os pontos disponíveis.');
   c.skills[i]+=n;c.sp-=n
  }else if(a.t==='resetSkill'){
   if(p.realm||H.distance(p,H.zones[0])>=5.8)return this.note(p,'Fale com Lia na Vila do Alvorecer para redistribuir os pontos.');
   c.skills=empty();prepare(c);this.note(p,'Lia devolveu todos os pontos de habilidade.')
  }else return;
  this.change(p)
 },
 skill(p,slot,id,auto=false){
  if(!valid(slot,7))return false;
  const c=p.c,t=this.time,i=c.bar[slot];
  if(!H.access(c,i)||p.cast>t||p.cd[i]>t)return false;
  const f=H.catalogue[c.cls][i],v=H.statsFor(c,i,c.skills[i],p.energy);
  if(c.mp<v.cost)return false;
  const realm=this.realms.get(p.realm),support=!f.ratio&&!f.dogs;
  let m=realm.mobs.find(o=>o.id===id);
  if(!this.can(p,m))m=this.nearest(p);
  if(!support&&(!m||H.distance(m,p)>f.range+.45||!p.realm&&H.safe(p))){
   if(!auto)this.note(p,!p.realm&&H.safe(p)?'Saia do círculo de proteção.':m?'Aproxime-se do alvo.':'Nenhum alvo válido por perto.');
   return false
  }
  if(!support)p.face=Math.atan2(p.x-m.x,p.z-m.z);
  p.cd[i]=t+v.cd;p.cast=t+.48;c.mp-=v.cost;
  p.energy=Math.min(100,p.energy+v.gain-v.spend);
  if(!support||p.combatUntil>t)p.combatUntil=t+6;
  const target=support?p:m;
  this.fx(p,{from:p.id,i,x:target.x,z:target.z,spell:f.school,awake:v.tier});
  if(f.heal||f.shield||f.boost||f.regen){
   for(const b of p.party.members){
    if((b!==p&&!f.team)||b.realm!==p.realm||H.distance(p,b)>18)continue;
    if(f.heal)this.heal(b,v.heal);
    if(f.shield){b.shield=t+v.duration(f.shield);b.block=v.shield}
    if(f.boost){b.buff=t+v.duration(f.boost);b.boost=v.boost}
    if(f.regen)b.c.mp=Math.min(H.MP(b.c),b.c.mp+f.regen)
   }
  }
  if(support)return true;
  if(f.dogs){this.summon(p,m,f.dogs,v.petDamage);return true}
  const gap=H.distance(p,m);
  if(f.dash||f.retreat){
   const dir=f.dash?1:-1,a=p.face;
   for(let k=0;k<(f.dash||f.retreat)*2;k++){
    if(f.dash&&H.distance(p,m)<2.2)break;
    H.move(p,p.x-Math.sin(a)*dir*.5,p.z-Math.cos(a)*dir*.5,p.realm,realm.stage)
   }
  }
  const strike=(o,mult)=>{
   if(f.slow)o.slow=t+v.duration(f.slow);
   if(f.mark)o.mark=t+v.duration(f.mark);
   const damage=v.damage*mult*(p.buff>t?1+(p.boost||.26):1)*(f.execute&&o.hp/o.max<.35?1+f.execute:1)*(f.long&&gap>=14?1.38:1);
   if(f.dot)o.dots.set(p.id+':'+i,{owner:p.id,until:t+5.1,at:t+1,n:damage*f.dot});
   const before=o.hp;
   for(let j=0;j<(f.hits||1)&&!o.dead;j++)this.hurt(p,o,damage);
   if(f.drain)this.heal(p,(before-o.hp)*f.drain)
  };
  strike(m,1);
  if(f.area)for(const o of realm.mobs)if(o!==m&&this.can(p,o)&&H.distance(m,o)<f.area)strike(o,.65);
  return true
 }
};
module.exports={prepare,validBar,specialize,handlers};
