'use strict';
const crypto=require('node:crypto');
const random=()=>crypto.randomBytes(32).toString('hex');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');

// Only an explicit, previously unused deployment ID can change an existing owner.
// Called at server startup. No game command or public HTTP endpoint can invoke this.
async function provision(db,env,hash,login){
 const password=env.OWNER_PASSWORD,request=env.OWNER_RESET_ID;
 delete env.OWNER_PASSWORD;delete env.OWNER_RESET_ID;
 if(!password&&!request)return;
 const owner=db.prepare('SELECT id,role FROM users WHERE login=?').get(login);
 if(owner&&owner.role!=='OWNER')throw Error('Conta de proprietário inconsistente.');
 if(!request&&owner){console.log('OWNER existente. Senha preservada.');return}
 if(request&&!/^[a-zA-Z0-9_-]{6,80}$/.test(request))throw Error('OWNER_RESET_ID inválido. Use 6 a 80 letras, números, _ ou -.');
 db.exec('CREATE TABLE IF NOT EXISTS owner_changes(request TEXT PRIMARY KEY,at INTEGER NOT NULL)');
 if(request&&db.prepare('SELECT 1 FROM owner_changes WHERE request=?').get(request)){
  console.log('Pedido de recuperação já aplicado. Senha preservada.');return
 }
 if(!password||password.length<14||password.length>128)throw Error('OWNER_PASSWORD precisa ter 14 a 128 caracteres.');
 const salt=crypto.randomBytes(16).toString('hex'),v=(await hash(password,salt)).toString('hex');
 db.exec('BEGIN IMMEDIATE');
 try{
  if(request)db.prepare('INSERT INTO owner_changes VALUES(?,?)').run(request,Date.now());
  if(owner){
   db.prepare("UPDATE users SET salt=?,hash=? WHERE id=? AND role='OWNER'").run(salt,v,owner.id);
   db.prepare('DELETE FROM remembered WHERE uid=?').run(owner.id);
   db.prepare("INSERT INTO audit(at,who,action) VALUES(datetime('now'),?,?)").run(owner.id,JSON.stringify({op:'owner_reset'}))
  }else db.prepare("INSERT INTO users(login,salt,hash,role) VALUES(?,?,?,'OWNER')").run(login,salt,v);
  db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 console.log(owner?'OWNER atualizado. Remova OWNER_RESET_ID e OWNER_PASSWORD do ambiente.':'OWNER criado.')
}

function devices(db,port){
 db.exec('CREATE TABLE IF NOT EXISTS remembered(uid INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,secret TEXT UNIQUE NOT NULL,site TEXT NOT NULL,expires INTEGER NOT NULL)');
 const tickets=new Map();
 const prune=()=>{
  for(const [k,v] of tickets)if(v.until<=Date.now())tickets.delete(k);
  db.prepare('DELETE FROM remembered WHERE expires<=?').run(Date.now())
 };
 prune();setInterval(prune,60000).unref();
 const secure=site=>site.startsWith('https://');
 const cookieName=site=>secure(site)?'__Host-dh_keep':'dh_keep_'+port;
 function cookie(req){
  const start=cookieName(req.headers.origin)+'=';
  const raw=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(start))?.slice(start.length);
  return raw&&/^[0-9a-f]{64}$/.test(raw)?digest(raw):''
 }
 function revoke(uid){
  db.prepare('DELETE FROM remembered WHERE uid=?').run(uid);
  for(const [k,v] of tickets)if(v.uid===uid)tickets.delete(k)
 }
 function lookup(req){
  const id=cookie(req);if(!id)return;
  return db.prepare('SELECT u.*,r.expires FROM users u JOIN remembered r ON u.id=r.uid WHERE r.secret=? AND r.site=? AND r.expires>? AND u.ban<=?').get(id,req.headers.origin,Date.now(),Date.now())
 }
 function issue(u,site){
  const t=random();
  tickets.set(t,{uid:u.id,site,until:Date.now()+60000,seconds:(u.role==='OWNER'?1:30)*86400});
  return t
 }
 function handle(req,res,allowed){
  const site=req.headers.origin;
  res.setHeader('Cache-Control','no-store');
  if(!allowed||req.method!=='POST'||req.headers['x-dh-action']!=='session'){
   res.writeHead(403);return res.end()
  }
  const key=req.headers['x-dh-ticket'],ticket=tickets.get(key);
  if(req.url==='/session'&&(!ticket||ticket.site!==site||ticket.until<=Date.now())){
   res.writeHead(401);return res.end()
  }
  const token=req.url==='/session'?random():'',seconds=token?ticket.seconds:0;
  const old=cookie(req);
  if(old)db.prepare('DELETE FROM remembered WHERE secret=? AND site=?').run(old,site);
  if(token){
   tickets.delete(key);
   db.prepare('INSERT OR REPLACE INTO remembered VALUES(?,?,?,?)').run(ticket.uid,digest(token),site,Date.now()+1000*seconds)
  }
  res.setHeader('Set-Cookie',cookieName(site)+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(secure(site)?'; Secure':''));
  res.writeHead(204);res.end()
 }
 return {issue,lookup,revoke,handle}
}
module.exports={devices,provision};

