'use strict';
const Horizon=(()=>{
const unlock=[1,5,10,15,20,25,28,30,35,40,45,50,55,60,65,70];
const classes={Guerreiro:['Berserker','Golpe Poderoso','Corte Giratório','Investida','Impacto Terrestre','Grito de Guerra','Postura Defensiva','Fúria Crescente','Ira do Titã'],Arqueiro:['Atirador de Elite','Disparo Preciso','Flecha Dupla','Chuva de Flechas','Flecha Perfurante','Disparo Venenoso','Esquiva Rápida','Concentração','Tempestade de Flechas'],Mago:['Necromante','Bola de Fogo','Lança de Gelo','Raio Arcano','Explosão Mágica','Escudo Arcano','Teleporte','Tempestade Elemental','Meteoro'],Paladino:['Templário','Golpe Sagrado','Luz Curativa','Escudo Divino','Julgamento','Aura de Proteção','Consagração','Bênção Celestial','Ira Divina']};
const necro=['Projétil Sombrio','Invocação de Esqueleto','Drenagem Vital','Maldição Sombria','Barreira das Almas','Passo Espectral','Exército dos Mortos','Domínio das Trevas'];
const slots=['Capacete','Peitoral','Calça','Luvas','Botas','Arma principal','Arma secundária','Colar','Anel 1','Anel 2','Capa'];
const rarity=['Comum','Incomum','Raro','Épico','Lendário','Mítico'],colors=['#f1ece0','#7adc92','#5bc6ff','#cd8aff','#ffca5e','#ff6565'];
const maxLevel=100;
const oldBase={Guerreiro:[12,5,3,10,7,4],Arqueiro:[5,13,4,6,5,7],Mago:[3,6,13,5,4,11],Paladino:[9,4,5,12,8,8]};
const base=Object.fromEntries(Object.entries(oldBase).map(([name,values])=>[name,values.map(v=>Math.round(v*1.8))]));
const need=l=>Math.round(100*l**1.65+50*l);
const HP=c=>120+18*c.level+12*c.attr[3],MP=c=>100+8*c.level+5*c.attr[2]+2*c.attr[5];
const advances={
 Guerreiro:['Corte Sangrento','Rugido Selvagem','Salto do Predador','Sede de Sangue','Pele de Ferro','Carrasco','Redemoinho Rubro','Cólera Ancestral'],
 Arqueiro:['Tiro de Marcação','Flecha de Gelo','Passo do Falcão','Disparo Longo','Salva Fragmentada','Mira Implacável','Flecha Sanguínea','Ponto Cego'],
 Mago:necro,
 Paladino:['Lâmina da Aurora','Voto de Guarda','Martelo do Juízo','Alvorada','Égide dos Justos','Círculo de Fé','Castigo Radiante','Último Juramento']
};
const discipline={
 Guerreiro:{resource:'Fúria',stats:[0,3],spirit:'Lobo ancestral',color:'#ed895c',gain:16},
 Arqueiro:{resource:'Foco',stats:[1,5],spirit:'Falcão celeste',color:'#81d7ab',gain:18},
 Mago:{resource:'Essência',stats:[2,5],spirit:'Guardião arcano',color:'#a7afff',gain:15},
 Paladino:{resource:'Fé',stats:[0,5],spirit:'Quatro asas solares',color:'#f5ce73',gain:20}
};
const attributes=['Força','Destreza','Inteligência','Vitalidade','Constituição','Sabedoria'];
// Multiplicador de impacto, recarga, mana e efeitos. O cliente e o servidor usam a mesma fórmula.
const recipes={
 Guerreiro:[
  [1.32,2,8,{gain:8}],[1.1,3,11,{area:4}],[1.08,4,14,{dash:9,range:12}],
  [1.32,6,17,{area:5,slow:3}],[0,10,20,{team:true,boost:6}],[0,10,20,{shield:5}],
  [0,13,19,{boost:8,gain:20}],[2,11,33,{area:6}],
  [1.07,4,13,{dot:.23}],[.9,8,22,{area:7,slow:5,gain:16}],
  [1.25,8,21,{dash:12,range:14,area:3}],[1.29,7,18,{drain:.46}],
  [0,16,25,{shield:6,boost:5}],[1.7,8,22,{execute:.8}],
  [1.1,9,26,{area:5,dot:.12,drain:.14}],[1.85,16,36,{area:7,boost:6,team:true}]
 ],
 Arqueiro:[
  [1.26,2,8,{range:21,gain:8}],[.81,3,12,{hits:2}],[1.06,5,14,{area:5}],
  [1.63,5,17,{range:22}],[.96,6,18,{dot:.21}],[.8,8,16,{retreat:6,shield:2}],
  [0,11,19,{boost:7,gain:24}],[.82,11,32,{hits:3,area:6}],
  [.92,6,12,{mark:7}],[1.13,6,16,{slow:6}],[.91,8,16,{retreat:7,gain:21}],
  [1.9,8,23,{range:28,long:true}],[.86,9,24,{area:7,hits:2}],
  [0,13,18,{boost:8,regen:30}],[1.12,8,22,{dot:.2,drain:.25}],[1.47,12,32,{execute:1.15,range:25}]
 ],
 Mago:[
  [1.04,2,8,{dot:.14}],[1.19,3,12,{slow:4}],[1.62,4,14,{gain:6}],
  [1.45,6,18,{area:5}],[0,10,18,{shield:5}],[.92,7,19,{retreat:7}],
  [1.36,10,28,{area:6,slow:3}],[2.42,13,36,{area:6}],
  [1.05,3,11,{mark:4}],[0,6,14,{dogs:1}],[1.24,6,16,{drain:.46}],
  [.9,8,22,{slow:5,dot:.22,area:4}],[0,13,20,{shield:6,regen:25}],
  [.85,8,18,{retreat:6,drain:.24}],[0,15,34,{dogs:3}],[1.48,16,36,{area:7,mark:6,dot:.13}]
 ],
 Paladino:[
  [1.28,2,8,{gain:8}],[0,5,12,{heal:.23,team:true}],[0,9,16,{shield:5}],
  [1.65,5,16,{range:13}],[0,12,21,{team:true,shield:4}],[1.36,8,22,{area:5}],
  [0,14,29,{team:true,boost:5,heal:.16}],[2.14,12,32,{area:6}],
  [1.14,4,12,{drain:.22,range:8}],[0,11,22,{team:true,shield:3,heal:.11}],
  [1.21,7,19,{slow:5,area:4,range:13}],[0,12,27,{heal:.32,team:true,regen:17}],
  [0,14,19,{shield:7,gain:25}],[1.05,10,22,{area:5,heal:.12,team:true}],
  [1.51,9,25,{range:15,mark:6}],[1.37,17,36,{team:true,area:6,shield:4,boost:6}]
 ]
};
const catalogue={};
for(const cls of Object.keys(classes)){
 const names=classes[cls].slice(1).concat(advances[cls]);
 catalogue[cls]=recipes[cls].map(([ratio,cd,mana,effects],id)=>({
  id,name:names[id],cls,level:unlock[id],school:id<8?cls:classes[cls][0],
  range:['Arqueiro','Mago'].includes(cls)?18:5,ratio,cd,mana,...effects
 }))
}
const access=(c,i)=>Number.isInteger(i)&&i>=0&&i<16&&c.level>=unlock[i]&&(i<8||c.sub===classes[c.cls][0]);
const awakening=c=>c.level>=75&&c.sub===classes[c.cls][0]?Math.min(6,1+Math.floor((c.level-75)/5)):0;
function statsFor(c,i,points=c.skills[i],energy=0){
 const f=catalogue[c.cls][i],info=discipline[c.cls],a=info.stats;
 const gear=Object.values(c.eq).reduce((s,it)=>s+it.power*(1+.025*it.r),0);
 const power=15+6*c.level+c.attr[a[0]]*1.5+c.attr[a[1]]*.41+gear*.36;
 const tier=awakening(c),gain=i<8?info.gain+(f.gain||0):f.gain||0;
 const spend=i>=8&&energy>=30?30:0;
 const mult=(1+.087*points)*(1+tier*.038)*(spend?1.27:1);
 const time=1+.032*points+.03*tier+(spend?.2:0)+Math.min(.15,power/18000);
 return {power:Math.round(power),damage:Math.round(power*f.ratio*mult),cd:+(f.cd*(1-Math.min(.22,c.attr[1]/800))*(1-.014*points-.016*tier)).toFixed(2),
  cost:Math.max(1,f.mana-Math.floor(points/4)),heal:f.heal?Math.round((HP(c)*f.heal+power*.21)*mult):0,
  duration:n=>+(n*time).toFixed(1),petDamage:Math.round(power*(f.dogs===3?.245:.36)*mult),
  tier,spend,gain,shield:Math.min(.78,.52+.012*points+.012*tier+(spend?.06:0)),boost:.26+.016*points+.012*tier+(spend?.08:0)}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const zones=[
 ['Vila do Alvorecer','Lobo',1,0,44,'Lia','Erva do sol','Alfa do vale'],
 ['Floresta dos Sussurros','Lobo Selvagem',5,50,65,'Ivo','Seiva','Presas de âmbar'],
 ['Campos Abandonados','Esqueleto',10,-55,22,'Runa','Ferro','Ghorak, o Rei dos Ossos'],
 ['Pântano das Sombras','Espectro',15,-98,-22,'Ema','Flor de névoa','Bruxa do lodo'],
 ['Montanhas dos Exilados','Orc',20,88,-26,'Borin','Quartzo','Guardião da serra'],
 ['Ruínas do Império','Sentinela',30,58,-96,'Íris','Relíquia','Prelado das cinzas'],
 ['Abismo do Ocaso','Criatura Sombria',40,-51,-111,'Téo','Fragmento','Xerex, o Senhor do Abismo'],
 ['Costa de Âmbar','Corsário',50,158,87,'Maia','Pérola','O Almirante Afogado'],
 ['Jardins de Cinza','Lobo cinzento',60,-123,124,'Dário','Rosa de cinza','A Matriarca'],
 ['Vale das Almas','Esqueleto exilado',70,-185,-57,'Nara','Osso lunar','O Devorador'],
 ['Bastião da Aurora','Vanguarda',80,124,-147,'Eron','Cristal solar','Marechal do Sol'],
 ['Coroa do Eclipse','Esqueleto astral',90,-44,-198,'Selene','Estrela caída','A Soberana do Eclipse']
].map(([name,mob,level,x,z,npc,resource,chief],i)=>({name,mob,level,x,z,npc,resource,chief,i}));
const portal={x:0,z:-50},boss={x:0,z:-58},gate={x:-50,z:25},lake={x:46,z:12,r:17},radius=238;
const sign=z=>z.x>0?1:-1;
const node=(z,i)=>({x:z.x+sign(z)*(10+i*4),z:z.z-6+i*6});
const camp=z=>({x:z.x+sign(z)*16,z:z.z+(z.z < -160?17:-17)});
const zone=p=>zones.reduce((a,z)=>distance(p,a)<distance(p,z)?a:z);
const tasks=[];
function quest(z,type,title,desc,count,mult=1,level=z.level){
 tasks.push({id:tasks.length,z:z.i,type,title,desc,count,level,xp:Math.round(need(level)*mult),gold:level*5+20})
}
for(const z of zones.slice(0,7)){
 quest(z,'visit',['Bem-vindo ao Novo Reino','Um eco entre as folhas','O silêncio dos campos','A névoa viva','Uma passagem na neve','A cidade partida','O último farol'][z.i],'Fale com '+z.npc+' no acampamento.',1,.28);
 quest(z,'hunt',['Ameaça na Floresta','O bando faminto','O Despertar dos Mortos','Ecos no lodo','A trilha dos exilados','Última vigília','Sob o eclipse'][z.i],'Derrote 5 inimigos na região.',5,.75);
 quest(z,'gather',['Recursos Perdidos','Lágrimas da mata','O Ferreiro da Vila','Antídoto','O frio da serra','Memórias do império','Estilhaços'][z.i],'Colete 3 unidades de '+z.resource+' perto do acampamento.',3,.55);
}
quest(zones[0],'steps','Primeiros Passos','Percorra 25 metros na vila.',25,.25);
quest(zones[0],'daily','Patrulha Noturna','Derrote 8 inimigos na vila. Renova à meia-noite UTC.',8,.7);
quest(zones[2],'dragon','Chamas do Ocaso','Derrote Kaeldris na fortaleza central.',1,1,15);
quest(zones[2],'crypt','O Rei Esquecido','Abra o baú da Cripta após vencer o Rei.',1,1.5,15);
// IDs 0 a 24 pertencem aos personagens da primeira beta.
for(const z of zones.slice(7)){
 const i=z.i-7;
 quest(z,'visit',['Farol no nevoeiro','As flores voltam','Memórias do vale','O novo juramento','O céu sem lua'][i],'Fale com '+z.npc+' no refúgio.',1,.55);
 quest(z,'hunt',['Bandeira negra','Cinzas e presas','Caçadores de almas','Quebrar o cerco','A última guarda'][i],'Derrote 8 inimigos da região.',8,1.35);
 quest(z,'gather',['Tesouro da maré','Um ramo para casa','Ossos de prata','Fogo do amanhecer','O mapa das estrelas'][i],'Colete 3 unidades de '+z.resource+'.',3,.95);
 quest(z,'chief',z.chief,'Derrote o chefe de '+z.name+'.',1,1.6,z.level+7);
}
const evolutionQuest=tasks.length;
quest(zones[0],'evolution','A Ascensão do Herói','Alcance o nível 20 e confirme sua especialização com Lia.',1,.4,20);
const formations=[[-5,-13],[7,-15],[-16,-16],[15,-21],[-23,-10],[-9,-24],[1,-29],[-17,-22],[24,-12]];
function encounter(z,i){
 const [dx,dz]=formations[i];
 // Nos territórios ao norte, o campo de batalha fica voltado para o vale.
 const side=z.z < -160?1:-1;
 return {x:z.x+dx,z:z.z+Math.abs(dz)*side};
}
const chiefAt=z=>({x:z.x+22,z:z.z+(z.z < -160?27:-27)});
const topLevel=z=>[4,9,15,19,29,39,49,59,69,79,89,100][z.i];
const safe=p=>zones.some(z=>distance(p,z)<6);
const obstacles=[lake];
for(let i=0;i<30;i++){
 const a=i*Math.PI/15;if(Math.cos(a)>.93)continue;
 obstacles.push({x:Math.sin(a)*14,z:-52+Math.cos(a)*14,r:1.6})
}
for(let s of [-1,1])obstacles.push({x:s*6,z:-38.8,r:2.6},{x:s*3,z:-55,r:.9});
const decorations=[];let seed=7271;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
// Bosques e pedras nas bordas de cada povoado. A via central fica livre.
for(const town of zones)for(const [j,[a,b]] of [[-14,6],[15,8],[-19,10],[22,4],[-10,-10],[13,-9],[25,-3],[-24,-4],[-27,12],[26,15],[-11,11],[9,13],[-16,-2],[19,-12]].entries()){
 const p={x:town.x+a,z:town.z+b},s=.86+rand()*.59,tree=j<10;
 if(obstacles.some(o=>distance(o,p)<o.r+2.3)||[0,1,2].some(i=>distance(p,node(town,i))<3.3)||distance(p,gate)<4||distance(p,portal)<22)continue;
 decorations.push({...p,s,tree});obstacles.push({...p,r:s*(tree?.36:.72)})
}
for(let i=0;i<2950;i++){
 const a=rand()*Math.PI*2,r=Math.sqrt(rand())*radius,x=Math.sin(a)*r,z=Math.cos(a)*r,p={x,z};
 if(distance(p,portal)<23||zones.some(v=>distance(p,v)<36)||Math.abs(x)<8||obstacles.some(v=>distance(p,v)<v.r+3))continue;
 const tree=rand()>.24,s=.65+rand()*.9;
 decorations.push({x,z,s,tree});obstacles.push({x,z,r:s*(tree?.34:.72)})
}
const grid=new Map();
for(const o of obstacles){const rad=o.r+1;for(let x=Math.floor((o.x-rad)/10);x<=Math.floor((o.x+rad)/10);x++)for(let z=Math.floor((o.z-rad)/10);z<=Math.floor((o.z+rad)/10);z++){let k=x*100+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o)}}
function move(p,x,z,crypt=false,stage=0){
 if(crypt){
  z=Math.max(-stage*26-9,Math.min(10,z));let dz=Math.abs(z-Math.round(z/26)*26),w=dz>9?2.45:10;
  if(dz>9&&Math.abs(p.x)>2.6)z=p.z;
  else x=Math.max(-w,Math.min(w,x));
 }else{
  const r=Math.hypot(x,z);if(r>radius){x*=radius/r;z*=radius/r}
  for(const o of grid.get(Math.floor(x/10)*100+Math.floor(z/10))||[]){
   let dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz);
   if(d<o.r+.47){if(!d)return;x=o.x+dx*(o.r+.47)/d;z=o.z+dz*(o.r+.47)/d}
  }
 }
 p.x=x;p.z=z
}
return {classes,necro,access,statsFor,discipline,attributes,awakening,catalogue,evolutionQuest,base,oldBase,maxLevel,encounter,chiefAt,topLevel,obstacles,grid,slots,rarity,colors,unlock,need,HP,MP,zones,zone,distance,node,camp,tasks,gate,portal,boss,lake,radius,safe,decorations,move};
})();
if(typeof module!=='undefined')module.exports=Horizon;
