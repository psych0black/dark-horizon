'use strict';
const H=require('../client/shared'),{distance:d,safe,HP,MP}=H;
const fixed=n=>Math.round(n*100)/100;
module.exports={
 advance(p,dt){
  const t=this.time,c=p.c,realm=this.realms.get(p.realm);
  if(p.route)this.follow(p,dt);else{
  let [x,z,run]=p.last>t-.55?p.move:[0,0,false],speed=run?13:7.5;
  if(p.auto&&!x&&!z){
   let m=realm.mobs.find(m=>m.id===p.target);if(!this.can(p,m)||d(p,m)>42)m=this.nearest(p,40);
   p.target=m?.id||0;
   if(m){
    const gap=d(p,m),range=['Mago','Arqueiro'].includes(c.cls)?15:3.7;
    if(gap>range||!p.realm&&safe(p)){
     let next=m;
     if(p.realm&&Math.abs(p.z-m.z)>10&&Math.abs(p.x)>2.36)next={x:0,z:p.z};
     else if(p.realm&&Math.abs(p.z-m.z)>10)next={x:0,z:m.z};
     const diff=d(p,next)||1;x=(next.x-p.x)/diff;z=(next.z-p.z)/diff;speed=8.6
    }
    else if(t>=p.cast){
     for(let k=7;k>=0;k--){
      const i=c.bar[k];if(!H.access(c,i)||p.cd[i]>t)continue;
      const f=H.catalogue[c.cls][i];
      if(f.heal&&!f.ratio&&!f.boost&&!f.shield&&![...p.party.members].some(b=>b.c.hp<HP(b.c)*.8))continue;
      if(f.dogs===1&&p.pets.length===3)continue;
      if(this.skill(p,k,m.id,true))break
     }
    }
   }
  }
  let before={x:p.x,z:p.z},len=Math.hypot(x,z);p.walk=false;
  if(len>.01){
   x/=Math.max(1,len);z/=Math.max(1,len);
   H.move(p,p.x+x*dt*speed,p.z+z*dt*speed,p.realm,realm.stage);
   if(p.auto&&d(before,p)<dt*speed*.33){
    H.move(p,p.x-z*dt*speed,p.z+x*dt*speed,p.realm,realm.stage)
   }
   let delta=d(p,before);
   if(delta>.002){
    p.walk=true;p.face=Math.atan2(before.x-p.x,before.z-p.z);
    if(!p.realm)this.progress(p,'steps',H.zone(p).i,delta)
   }
  }
  }
  this.companions(p,dt);
  const rest=!p.realm&&safe(p);
  c.hp=Math.min(HP(c),c.hp+dt*(rest?HP(c)*.12:1.6+c.attr[4]*.05));c.mp=Math.min(MP(c),c.mp+dt*(rest?25:5+c.attr[5]*.15))
 },
 ai(m,players,dt,realm){
  const t=this.time;
  if(m.dead){
   if(!realm.id&&m.dead<t){m.dead=0;m.hp=m.max;m.x=m.home.x;m.z=m.home.z;m.phase=1;m.hit=0}
   return
  }
  for(const [id,e] of m.dots){
   const p=this.players.get(e.owner??id);if(!p||p.realm!==realm.id||e.until<t){m.dots.delete(id);continue}
   if(e.at<=t){e.at=t+1;this.hurt(p,m,e.n);if(m.dead)return}
  }
  const boss=!['mob','elite'].includes(m.kind),limit=realm.id?17:boss?13:m.region===0?4.5:7.2;
  let vict=null,best=100;
  for(const p of players){
   if(p.stealth||(!realm.id&&safe(p))||!this.can(p,m))continue;
   const gap=d(m,p);if(gap<best&&gap<(m.credit.has(p.id)?22:limit)){best=gap;vict=p}
  }
  if(m.wind){
   if(m.wind.at<t){
    const w=m.wind;m.wind=null;
    for(const p of players)if(!p.stealth&&(realm.id||!safe(p))&&d(w,p)<w.r&&d(w,p)>=(w.inner||0)&&this.can(p,m))this.enemyHit(p,m,2.6);
    m.hit=t+1.7
   }return
  }
  if(!vict||d(m,m.home)>23){
   m.x+=(m.home.x-m.x)*dt*2;m.z+=(m.home.z-m.z)*dt*2;
   if(!vict&&m.hp<m.max&&![...m.credit.values()].some(v=>v>t-14))m.hp=Math.min(m.max,m.hp+m.max*.07*dt);
   return
  }
  let slow=m.slow>t?.55:1;
  if(vict&&best<=(boss?14:3))vict.combatUntil=t+6;
  if(boss&&m.hit<=t&&best<14){
   m.face=Math.atan2(m.x-vict.x,m.z-vict.z);
   m.phase=m.hp<m.max*.45?2:1;
   m.swing=(m.swing||0)+1;
   const ring=m.phase===2&&m.swing%2===0;
   m.wind={x:ring?m.x:vict.x,z:ring?m.z:vict.z,r:ring?11:m.phase===2?5.3:3.8,inner:ring?3.6:0,at:t+(ring?1.8:m.phase===2?1.12:1.65)/slow};return
  }
  if(best>(boss?4:1.95)){
   const walk=Math.min(best,dt*(boss?3:2.55)*slow);
   const x=m.x+(vict.x-m.x)*walk/best,z=m.z+(vict.z-m.z)*walk/best;
   if(!realm.id&&safe({x,z}))return;
   H.move(m,x,z,realm.id,realm.stage)
  }else if(!boss&&m.hit<t){m.hit=t+1.55/slow;this.enemyHit(vict,m,m.kind==='elite'?1.38:1)}
  m.face=Math.atan2(m.x-vict.x,m.z-vict.z)
 },
 enemyHit(p,m,mult){
  p.combatUntil=this.time+6;if(p.invul)return;const c=p.c;
  const armor=Object.values(c.eq).reduce((n,it)=>n+it.power,0)*.025+c.attr[4]*.5+(c.sub==='Templário'?8:0);
  let n=Math.max(2,Math.floor(((7+m.lv*2.35)*mult-armor)*(p.shield>this.time?1-(p.block||.52):1)*(p.realm&&mult<2?.66:1)));
  c.hp-=n;this.fx(p,{x:p.x,z:p.z,text:'−'+n,color:'#ff887a'});
  if(c.hp<=0){
   c.hp=HP(c);c.mp=MP(c);
   if(p.realm)this.teleport(p,{x:0,z:8-26*this.realms.get(p.realm).stage},p.realm);else this.teleport(p,H.zone(p));
   this.note(p,'Você caiu e voltou ao refúgio.');this.change(p)
  }
 },
 tick(dt){
  this.time=Date.now()/1000;this.step++;
  for(const p of this.players.values())this.advance(p,dt);
  for(const realm of this.realms.values()){
   const group=[...this.players.values()].filter(p=>p.realm===realm.id);
   if(!group.length){if(realm.id&&![...(realm.resuming?.values()||[])].some(x=>x.until>this.time))this.realms.delete(realm.id);continue}
   for(const m of realm.mobs)this.ai(m,group,dt,realm);
   if(realm.id&&!realm.clear&&realm.mobs.every(m=>m.dead)){
    if(realm.stage<2&&realm.wave<3){
     realm.wave++;this.reinforce(realm);
     for(const p of group){this.heal(p,HP(p.c)*.24);this.note(p,'Reforços! Onda '+realm.wave+' de 3.')}
     continue
    }
    realm.clear=true;for(const p of group)this.note(p,realm.stage===3?'O Rei caiu! Abra o baú no centro com E.':realm.stage===1?'Área limpa! Ative as duas runas azuis com E.':'Área limpa! Use E no selo dourado da sala.')
   }
  }
  for(const p of this.players.values()){
   if(this.step%100===0)this.persist(p);
   if(this.step%2===0)this.snapshot(p)
  }
 },
 snapshot(p){
  const t=this.time,realm=this.realms.get(p.realm),people=[],monsters=[];
  if(p.dirty){p.send({t:'hero',c:p.c});p.dirty=false}
  this.each(p,b=>{
   if(b.stealth&&p!==b)return;
   const c=b.c;
   people.push({id:b.id,name:c.name,level:c.level,cls:c.cls,sub:c.sub,awake:H.awakening(c),x:fixed(b.x),z:fixed(b.z),face:fixed(b.face),walk:b.walk,hp:Math.ceil(c.hp),max:HP(c),mp:Math.ceil(c.mp),mpmax:MP(c),pets:b.pets.map(s=>({x:fixed(s.x),z:fixed(s.z),face:fixed(s.face),walk:s.walk,swing:fixed(Math.max(0,(s.swing||0)-t))})),shield:b.shield>t,owner:c.admin})
  },78);
  for(const m of realm.mobs){
   if(m.dead||d(m,p)>68)continue;
   monsters.push({id:m.id,x:fixed(m.x),z:fixed(m.z),name:m.name,kind:m.kind,lv:m.lv,hp:Math.ceil(m.hp),max:m.max,face:fixed(m.face||0),wind:m.wind,phase:m.phase})
  }
  p.send({t:'state',time:t,realm:p.realm,stage:realm.stage,wave:realm.wave,runes:realm.keys,clear:!!realm.clear,loot:!!realm.claimed?.has(p.id),people,monsters,
   route:p.route?{i:p.route.i,label:p.route.goal.label,points:p.route.nodes.map(v=>[fixed(v.x),fixed(v.z)])}:null,
   target:p.target,auto:p.auto,combat:this.combat(p),energy:p.energy,cd:p.c.bar.map(i=>i!=null&&p.cd[i]>t?fixed(p.cd[i]-t):0),party:[...p.party.members].map(b=>[b.id,Math.ceil(b.c.hp),HP(b.c)]),guard:p.invul,hidden:p.stealth})
 }
};
