'use strict';
const H=require('../client/shared'),{distance:d}=H;
const point=o=>({x:o.x,z:o.z});
const norm=o=>Math.hypot(o.x,o.z);
function open(a,b,padding=.59){
 const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz||1;
 const count=Math.ceil(Math.sqrt(den)/1.6);
 let last;
 for(let j=0;j<=count;j++){
  const k=Math.floor((a.x+dx*j/count)/10)*100+Math.floor((a.z+dz*j/count)/10);
  if(k===last)continue;last=k;
  for(const o of H.grid.get(k)||[]){
   const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.z-a.z)*dz)/den));
   if(t===0&&d(a,o)>=o.r+.46)continue;
   if((a.x+dx*t-o.x)**2+(a.z+dz*t-o.z)**2<(o.r+padding)**2)return false
  }
 }
 return true
}
// A* em uma malha de 2 m. Os segmentos são validados contra as mesmas colisões da simulação.
function path(a,b,crypt=false){
 if(crypt){
  if(Math.abs(a.z-b.z)<10&&Math.abs(a.z-Math.round(a.z/26)*26)<9&&Math.round(a.z/26)===Math.round(b.z/26))return [point(b)];
  return [{x:0,z:a.z},{x:0,z:b.z},point(b)]
 }
 if(open(a,b))return [point(b)];
 const todo=[],costs=new Map();
 function push(p){
  let j=todo.length;todo.push(p);
  while(j){const k=(j-1)>>1;if(todo[k].f<=p.f)break;todo[j]=todo[k];j=k}
  todo[j]=p
 }
 function pop(){
  const top=todo[0],last=todo.pop();
  if(todo.length){
   let j=0;while(j*2+1<todo.length){
    let k=j*2+1;if(todo[k+1]?.f<todo[k].f)k++;
    if(todo[k].f>=last.f)break;todo[j]=todo[k];j=k
   }todo[j]=last
  }
  return top
 }
 const key=(x,z)=>x*1024+z;
 const start={...point(a),f:0,g:0};push(start);costs.set(key(a.x,a.z),0);
 for(let n=0;todo.length&&n<5000;n++){
  const p=pop();if(costs.get(key(p.x,p.z))<p.g)continue;
  if((n%7===0||d(p,b)<5)&&open(p,b,.48)){
   const route=[point(b)];let v=p;
   while(v.prev){if(!open(v.prev,route[0],.54))route.unshift(point(v));v=v.prev}
   return route
  }
  for(let dx=-2;dx<=2;dx+=2)for(let dz=-2;dz<=2;dz+=2){
   if(!dx&&!dz)continue;
   const q={x:p.x+dx,z:p.z+dz},k=key(q.x,q.z),g=p.g+(dx*dz?2.82843:2);
   if(g>=(costs.get(k)??Infinity)||norm(q)>H.radius||!open(p,q))continue;
   costs.set(k,g);push({...q,g,f:g+d(q,b)*1.08,prev:p})
  }
 }
 return []
}
function nearest(list,p){return list.reduce((a,b)=>!a||d(p,b)<d(p,a)?b:a,null)}
function objective(game,p,q){
 const z=H.zones[q.z],r=game.realms.get(p.realm),value=p.c.quests[q.id];
 const dest=(o,label,reach,act='',mob=0)=>({...point(o),label,reach,act,mob});
 const fight=m=>m&&dest(m,m.name,['Mago','Arqueiro'].includes(p.c.cls)?11:3.3,'fight',m.id);
 if(p.realm){
  if(q.type!=='crypt'||r.claimed.has(p.id))return;
  if(!r.clear)return fight(nearest(r.mobs.filter(m=>game.can(p,m)),p));
  if(r.stage===1&&r.keys!==3)return dest({x:r.keys&1?7:-7,z:-30},'Runa azul',1.3,'interact');
  return dest({x:0,z:-26*r.stage},r.stage===3?'Baú do Rei':'Selo da sala',1.5,'interact')
 }
 if(value==null||value>=q.count)return dest(z,z.npc+' · '+(value==null?'aceitar':'entregar'),1.65,'npc');
 switch(q.type){
  case 'crypt':return dest(H.gate,'Vigia da Cripta',.9,'gate');
  case 'steps':return dest({x:z.x+(p.x>z.x?-4:4),z:z.z+1},'Caminhe pela vila',.35,'walk');
  case 'gather':{
   const j=nearest([0,1,2].filter(i=>!(p.c.gather[z.i+':'+i]>game.time)).map(i=>H.node(z,i)),p);
   return j&&dest(j,z.resource,1.35,'gather')
  }
  default:{
   const list=r.mobs.filter(m=>m.region===z.i&&game.can(p,m)&&(q.type==='dragon'?m.kind==='dragon':q.type==='chief'?m.name===z.chief:m.kind==='mob'||m.kind==='elite'));
   return fight(nearest(list,p))
  }
 }
}
function step(body,goal,dist,id,stage){
 const l=d(body,goal);if(l<.001)return 0;
 const before=point(body),ratio=Math.min(1,dist/l);
 H.move(body,body.x+(goal.x-body.x)*ratio,body.z+(goal.z-body.z)*ratio,id,stage);
 body.face=Math.atan2(before.x-body.x,before.z-body.z);
 return d(body,before)
}
module.exports={
 navigate(p,i,continuing=false){
  if(i===-1){p.route=null;p.collectRoute=null;return}
  if(!Number.isInteger(i)||!H.tasks[i])return;
  const q=H.tasks[i],c=p.c;
  if(c.done.includes(i)||c.level<q.level||(!continuing&&p.planAt>this.time))return;
  if(!continuing)p.planAt=this.time+.25;
  p.route=null;p.collectRoute=null;
  if(p.realm&&q.type==='crypt'&&c.quests[i]>=q.count)this.teleport(p,H.zones[2]);
  if(p.realm&&q.type!=='crypt')return this.note(p,'Saia da Cripta para seguir essa missão.');
  const goal=objective(this,p,q);
  if(!goal)return this.note(p,q.type==='gather'?'Aguarde o recurso reaparecer.':'Aguarde os inimigos reaparecerem.');
  const nodes=path(p,goal,p.realm);
  if(!nodes.length)return this.note(p,'Caminho obstruído. Aproxime-se e tente outra vez.');
  p.auto=false;p.move=[0,0,false];p.target=0;
  p.route={i,goal,nodes,stuck:0,next:this.time+.45};
 },
 follow(p,dt){
  const r=p.route,q=H.tasks[r.i],goal=r.goal,realm=this.realms.get(p.realm);
  p.walk=false;
  if(p.c.done.includes(q.id)||p.c.level<q.level){p.route=null;return}
  if(goal.mob){
   const m=realm.mobs.find(o=>o.id===goal.mob);
   if((!p.realm&&p.c.quests[q.id]>=q.count)||!this.can(p,m)||this.time>r.next&&d(m,goal)>2)return this.navigate(p,q.id,true);
  }
  if((r.nodes.length===1&&d(p,goal)<=goal.reach&&(p.realm||open(p,goal,.46))&&!(goal.mob&&!p.realm&&H.safe(p)))||
     (goal.act==='walk'&&p.c.quests[q.id]>=q.count)){
   p.route=null;
   if(goal.act==='walk'&&p.c.quests[q.id]<q.count)return this.navigate(p,q.id,true);
   if(goal.act==='npc')return p.send({t:'npc',z:q.z});
   if(goal.act==='gate')return p.send({t:'gate'});
   if(goal.act==='fight'){p.target=goal.mob;p.send({t:'focus',id:goal.mob});return this.note(p,'Alvo encontrado · use uma habilidade ou H para caçar.')}
   if(goal.act==='gather')p.collectRoute=q.id;
   return this.note(p,goal.act==='walk'?'Percurso concluído. Volte para entregar.':'Use E · '+goal.label)
  }
  const moved=step(p,r.nodes[0],Math.min(1.3,dt*13),p.realm,realm.stage);
  if(r.nodes.length>1&&d(p,r.nodes[0])<.1)r.nodes.shift();
  if(moved>.001){p.walk=true;r.stuck=0;if(!p.realm)this.progress(p,'steps',H.zone(p).i,moved)}
  else if(++r.stuck>15){p.route=null;this.note(p,'Rota interrompida. Use R para tentar novamente.')}
 },
 summon(p,m,n,damage){
  p.pets=p.pets.filter(s=>s.until>this.time);
  for(let i=0;i<n;i++){
   const s=p.pets[i]??{x:p.x,z:p.z,face:p.face,strike:this.time+.36+i*.19};
   Object.assign(s,{damage,until:this.time+18,target:m.id,plan:0});p.pets[i]=s
  }
 },
 companions(p,dt){
  const r=this.realms.get(p.realm),t=this.time;
  if(!p.pets.length)return;
  if(p.c.sub!=='Necromante'){p.pets=[];return}
  p.pets=p.pets.filter(s=>s.until>t);
  const secure=!p.realm&&H.safe(p);
  for(const [i,s]of p.pets.entries()){
   s.walk=false;
   const valid=m=>!secure&&this.can(p,m)&&d(p,m)<24;
   let m=r.mobs.find(m=>m.id===s.target&&valid(m));
   if(!m&&!secure){
    m=nearest(r.mobs.filter(o=>valid(o)&&d(s,o)<19&&d(p,o)<19&&(!['dragon','boss'].includes(o.kind)||o.credit.has(p.id))),s);
    if(s.target!==(m?.id||0))s.plan=0;s.target=m?.id||0
   }
   if(d(s,p)>34){s.x=p.x;s.z=p.z;s.plan=0}
   const angle=(m?.face||0)+[0,1.25,-1.25][i],goal=m?{x:m.x+Math.sin(angle)*1.35,z:m.z+Math.cos(angle)*1.35}:{x:p.x+[-1.55,1.55,0][i],z:p.z+[1.3,1.3,2.6][i]};
   if(m&&!p.realm&&!open(m,goal,.49))Object.assign(goal,point(m));
   if(d(s,goal)>(m?.24:.68)){
    if(t>=s.plan||!s.nodes){s.nodes=path(s,goal,p.realm);s.plan=t+.38+i*.05}
    if(s.nodes.length){
     s.walk=step(s,s.nodes[0],dt*(m?10.6:13.5),p.realm,r.stage)>.01;
     if(d(s,s.nodes[0])<.13)s.nodes.shift()
    }
   }
   if(m&&d(s,m)<2.15&&(p.realm||open(s,m,.28))){
    s.face=Math.atan2(s.x-m.x,s.z-m.z);
    if(s.strike<=t){
     s.swing=t+.42;s.strike=t+1.14;
     this.hurt(p,m,s.damage*(p.buff>t?1+(p.boost||.26):1))
    }
   }
  }
 }
};
