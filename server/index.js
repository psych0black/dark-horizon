'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite'),{WebSocketServer}=require('../vendor/ws');
const H=require('../client/shared'),{Game,newHero}=require('./world');
const root=path.resolve(__dirname,'..');
if(fs.existsSync(path.join(root,'.env')))process.loadEnvFile(path.join(root,'.env'));
const env=process.env,port=Number(env.PORT||8790),host=env.HOST||'127.0.0.1';
const origin=(env.PUBLIC_ORIGIN||env.RENDER_EXTERNAL_URL||'').replace(/\/$/,'');
if(!['127.0.0.1','localhost','::1'].includes(host)&&!/^https:\/\/[\w.-]+(:\d+)?$/.test(origin))throw Error('Defina PUBLIC_ORIGIN=https://seu-dominio para o servidor público.');
const folder=path.resolve(root,env.DATA_DIR||'data');fs.mkdirSync(folder,{recursive:true});
const db=new DatabaseSync(path.join(folder,'horizon.sqlite'));
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,salt TEXT,hash TEXT,role TEXT DEFAULT "PLAYER" ,ban INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS heroes(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users(id),name TEXT UNIQUE,data TEXT); CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,at TEXT,who INTEGER,action TEXT);'.replace('"PLAYER"',"'PLAYER'"));
const q=sql=>db.prepare(sql);
const getUser=q('SELECT * FROM users WHERE login=?'),save=q('UPDATE heroes SET data=? WHERE id=? AND uid=?');
const access=require('./access'),devices=access.devices(db,port);
const game=new Game({
 save:p=>save.run(JSON.stringify(p.c),p.id,p.user.id),
 audit:(p,o)=>q("INSERT INTO audit(at,who,action) VALUES(datetime('now'),?,?)").run(p.user.id,JSON.stringify(o).slice(0,650)),
 logs:()=>q('SELECT at,action FROM audit ORDER BY id DESC LIMIT 25').all(),
 ban:(p,until)=>{devices.revoke(p.user.id);q('UPDATE users SET ban=? WHERE id=?').run(until,p.user.id)}
});
const hash=(s,salt)=>new Promise((resolve,reject)=>crypto.argon2('argon2id',{message:Buffer.from(s),nonce:Buffer.from(salt,'hex'),parallelism:1,memory:24576,passes:3,tagLength:32},(e,v)=>e?reject(e):resolve(v)));
async function create(login,pass,role='PLAYER'){
 const salt=crypto.randomBytes(16).toString('hex'),v=await hash(pass,salt);
 return q('INSERT INTO users(login,salt,hash,role) VALUES(?,?,?,?)').run(login,salt,v.toString('hex'),role);
}
const assets=new Map(['/','/index.html','/shared.js','/online.js','/beta.css','/talents.js','/talents.css'].map(u=>[u,fs.readFileSync(path.join(root,'client',u==='/'?'index.html':u.slice(1)))]));
function peer(from){
 if(!from)return null;
 if(origin)return from===origin?{}:null;
 if(['http://127.0.0.1:'+port,'http://localhost:'+port].includes(from))return {};
 const live=require('./quick').bridge(folder);
 return live&&live.url===from?{code:live.code}:null
}
const server=http.createServer((req,res)=>{
 const u=req.url.split('?')[0];
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
 if(req.url==='/session'||req.url==='/forget'){
  try{return devices.handle(req,res,peer(req.headers.origin))}catch{res.writeHead(500);res.end();return}
 }
 if(u==='/health'){res.setHeader('X-Dark-Horizon','beta-24');res.end('ok');return}
 if(!assets.has(u)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',(u.endsWith('js')?'text/javascript':u.endsWith('css')?'text/css':'text/html')+'; charset=utf-8');
 res.setHeader('Cache-Control','no-store');res.end(assets.get(u))
});
const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
server.on('upgrade',(req,socket,head)=>{
 const remote=peer(req.headers.origin);
 if(!remote||req.url!=='/world'||wss.clients.size>=80)return socket.destroy();
 req.joinCode=remote.code;
 wss.handleUpgrade(req,socket,head,w=>wss.emit('connection',w,req))
});
const sessions=new Map(),limits=new Map(),active=new Map();
function limited(key,cap,ms){
 const now=Date.now();let r=limits.get(key);
 if(!r||r.end<now){r={n:0,end:now+ms};limits.set(key,r)}
 return ++r.n>cap
}
const key=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s/g,'');
let busy=0;
const dummySalt=crypto.randomBytes(16).toString('hex');
const ownerName='impofc',reservedNames=new Set([ownerName,'psychoblack']);
wss.on('connection',(w,req)=>{
 const ip=origin&&env.TRUST_PROXY==='1'?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').at(-1).trim():req.socket.remoteAddress;
 let user=null,p=null,token='',ticket='',pending=false,alive=true,bucket=65,then=Date.now();
 const send=data=>{if(w.readyState===1&&w.bufferedAmount<524288)w.send(JSON.stringify(data))};
 const error=msg=>send({t:'error',msg});
 const list=()=>{send({t:'account',role:user.role,token,ticket,heroes:q('SELECT * FROM heroes WHERE uid=?').all(user.id).map(r=>{
  const c=JSON.parse(r.data);return {id:r.id,name:c.name,cls:c.cls,sub:c.sub,level:c.level,gear:Object.values(c.eq).map(o=>o.name),area:H.zone(c).name,x:Math.round(c.x),z:Math.round(c.z)}
 })});ticket=''};
 const timer=setInterval(()=>{
  if(req.joinCode&&require('./quick').bridge(folder)?.code!==req.joinCode){w.close(4001);return}
  if(!alive||!user&&Date.now()-opened>180000){w.terminate();return}alive=false;w.ping()
 },25000),opened=Date.now();
 w.on('pong',()=>alive=true);w.on('error',()=>w.terminate());
 function leave(){if(p){game.leave(p,!!sessions.has(token));p=null}if(user&&active.get(user.id)===w)active.delete(user.id)}
 w.leave=leave;w.on('close',()=>{clearInterval(timer);leave()});
 w.on('message',async(raw,binary)=>{
  const now=Date.now();bucket=Math.min(65,bucket+(now-then)*.04);then=now;
  if(binary||--bucket<0)return w.close(1008);
  let a;try{a=JSON.parse(raw)}catch{return}
  if(!a||typeof a.t!=='string'||pending)return;
  try{
   if(a.t==='ping')return send({t:'pong',n:Number(a.n)});
   if(!user){
    const site=req.headers.origin;
    const expired=()=>send({t:'expired',invite:!!(req.joinCode||env.BETA_CODE)});
    let end=now+12*3600000;
    if(a.t==='resume'){
     const s=sessions.get(a.token);
     if(s&&s.site===site&&s.end>now){
      const u=getUser.get(s.login);if(!u||u.ban>now)return expired();
      user=u;token=a.token
     }else{
      const saved=a.remember===true&&devices.lookup(req);
      if(!saved)return expired();
      user=saved;end=Math.min(end,saved.expires)
     }
    }else{
     if(!['register','login'].includes(a.t))return error('Entre na conta.');
     const name=typeof a.login==='string'?a.login.trim().toLowerCase():'',pass=a.password;
     if(!/^[a-z0-9_]{3,24}$/.test(name)||typeof pass!=='string'||pass.length<8||pass.length>128)return error('Use login de 3 a 24 letras sem acento, números ou _. A senha deve ter de 8 a 128 caracteres.');
     if(busy>=4||limited('a'+ip,45,60000)||limited('l'+name,9,60000))return error('Muitas tentativas. Aguarde um minuto.');
     pending=true;busy++;
     try{
      if(a.t==='register'){
       if(reservedNames.has(name)||getUser.get(name))return error('Esse login está reservado ou em uso.');
       const invite=req.joinCode||env.BETA_CODE;
       if(invite&&a.code!==invite)return error('Código de convite incorreto.');
       if(limited('r'+ip,25,3600000))return error('Limite de cadastros. Tente mais tarde.');
       await create(name,pass)
      }else{
       const u=getUser.get(name),v=await hash(pass,u?.salt||dummySalt);
       if(!u&&name===ownerName)return error('Administrador ainda não configurado neste reino. Defina OWNER_PASSWORD no servidor.');
       if(!u||!crypto.timingSafeEqual(v,Buffer.from(u.hash,'hex'))||u.ban>now)return error('Acesso recusado. Confira os dados ou a suspensão.')
      }
     }finally{pending=false;busy--}
     if(w.readyState!==1)return;
     user=getUser.get(name);
     devices.revoke(user.id);
     if(a.remember===true)ticket=devices.issue(user,site)
    }
    if(!token){
     token=crypto.randomBytes(32).toString('hex');
     for(const [k,s] of sessions)if(s.login===user.login)sessions.delete(k);
     sessions.set(token,{login:user.login,site,end})
    }
    const prev=active.get(user.id);
    if(prev&&prev!==w){prev.leave();prev.close(4001);prev.emitDisconnect?.()}
    active.set(user.id,w);return list()
   }
   if(active.get(user.id)!==w||!sessions.has(token))return w.close(4001);
   if(sessions.get(token).end<=now)return w.close(4002);
   if(a.t==='logout'){devices.revoke(user.id);sessions.delete(token);leave();return w.close(4001)}
   if(a.t==='roster'){if(p){game.leave(p);p=null}return list()}
   if(!p){
    if(a.t==='create'){
     if(typeof a.cls!=='string'||!Object.hasOwn(H.classes,a.cls)||typeof a.name!=='string')return error('Escolha a classe e o nome.');
     const name=a.name.trim().replace(/ +/g,' '),n=key(name);
     if(!/^[\p{L}][\p{L}0-9 ]{2,19}$/u.test(name)||n.length<3||(reservedNames.has(n)&&user.role!=='OWNER'))return error('Nome inválido ou reservado. Use de 3 a 20 letras e números.');
     if(q('SELECT count(*) AS n FROM heroes WHERE uid=?').get(user.id).n>=4)return error('Quatro personagens por conta.');
     const c=newHero(name,a.cls,user.role==='OWNER');
     a.id=q('INSERT INTO heroes(uid,name,data) VALUES(?,?,?)').run(user.id,n,JSON.stringify(c)).lastInsertRowid
    }else if(a.t!=='play')return list();
    if(!Number.isSafeInteger(a.id))return;
    const h=q('SELECT * FROM heroes WHERE uid=? AND id=?').get(user.id,a.id);
    if(!h)return error('Personagem indisponível.');
    if(game.players.size>=20)return error('O reino atingiu os 20 lugares desta beta.');
    p=game.join(h.id,JSON.parse(h.data),{id:user.id,role:user.role},send,()=>{devices.revoke(user.id);sessions.delete(token);w.close(4001)});
    return
   }
   game.command(p,a)
  }catch(e){if(!String(e.message).includes('UNIQUE'))console.error(e.message);error(String(e.message).includes('UNIQUE')?'Esse nome já existe.':'Não foi possível concluir a ação.')}
 })
});
async function start(){
 if(process.argv.includes('--owner')&&!env.OWNER_PASSWORD)throw Error('Defina a senha no terminal.');
 await access.provision(db,env,hash,ownerName);
 if(process.argv.includes('--owner')){console.log('OWNER cadastrado. Se a conta ja existia, a senha anterior foi preservada.');db.close();return}
 let last=Date.now();
 setInterval(()=>{let now=Date.now();game.tick(Math.min(.18,(now-last)/1000));last=now},50);
 setInterval(()=>{for(const map of [sessions,limits])for(const [k,v]of map)if(v.end<Date.now())map.delete(k)},60000);
 server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Porta ocupada. Se o jogo ja estiver aberto, use a janela atual.':e.message);process.exit(1)});
 server.listen(port,host,()=>console.log('Dark Horizon: Guerra Eterna • '+(origin||'http://'+host+':'+port)+' • '+(getUser.get(ownerName)?'OWNER cadastrado':'OWNER reservado. Configure OWNER_PASSWORD para ativar.')))
}
function stop(){for(const p of game.players.values())game.persist(p);db.close();process.exit(0)}
if(process.argv.includes('--desktop')){
 const input=require('node:readline').createInterface({input:process.stdin});
 input.on('line',line=>{if(line.trim()==='stop')stop()});input.on('close',stop)
}
process.on('SIGINT',stop);process.on('SIGTERM',stop);process.on('message',msg=>{if(msg==='stop')stop()});
start().catch(e=>{console.error(e.message);process.exit(1)});
