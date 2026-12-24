'use strict';
// Reading this file never publishes anything. Only an explicit command starts the temporary tunnel.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file=folder=>path.join(folder,'beta-bridge.json');
function bridge(folder){
 try{
  const o=JSON.parse(fs.readFileSync(file(folder),'utf8'));
  if(o.until>Date.now()&&/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(o.url)&&/^[a-f0-9]{12}$/.test(o.code))return o
 }catch{}
 return null
}
module.exports={bridge};
if(require.main===module){
 const {spawn}=require('node:child_process');
 const root=path.resolve(__dirname,'..');
 if(fs.existsSync(path.join(root,'.env')))process.loadEnvFile(path.join(root,'.env'));
 const dir=path.resolve(root,process.env.DATA_DIR||'data'),port=Number(process.env.PORT||8790);
 const local='http://127.0.0.1:'+port;
 async function run(){
  if(process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL)throw Error('Este atalho e exclusivo do teste local.');
  const health=await fetch(local+'/health',{signal:AbortSignal.timeout(3000)}).catch(()=>null);
  if(!health||health.headers.get('x-dark-horizon')!=='beta-24')throw Error('Inicie o start-server.bat desta pasta primeiro.');
  const info={code:crypto.randomBytes(6).toString('hex'),until:0};
  fs.mkdirSync(dir,{recursive:true});if(bridge(dir))throw Error('Ja existe um convite ativo. Aguarde 15 segundos depois de fechar a janela anterior.');
  const exe=['cloudflared-windows-amd64.exe','cloudflared.exe'].map(f=>path.join(root,f)).find(f=>fs.existsSync(f))||'cloudflared';
  const proc=spawn(exe,['tunnel','--url',local],{windowsHide:true,stdio:['ignore','pipe','pipe']});
  let timer;const update=()=>{info.until=Date.now()+15000;fs.writeFileSync(file(dir),JSON.stringify(info),{mode:0o600})};
  const read=b=>{
   const url=String(b).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0];if(!url||timer)return;
   info.url=url;update();timer=setInterval(update,5000);
   console.log('\nDark Horizon: Guerra Eterna\nLink temporario: '+info.url+'\nConvite para registro: '+info.code+'\nCompartilhe em particular. Para encerrar, pressione Ctrl+C nesta janela.')
  };
  proc.stderr.on('data',read);proc.stdout.on('data',read);
  const finish=()=>{if(timer){clearInterval(timer);info.until=0;fs.writeFileSync(file(dir),JSON.stringify(info))}else console.error('Nenhum link gerado. Confira a rede e a instalacao de cloudflared.')};
  proc.on('error',()=>{console.error('Instale cloudflared pelo site oficial da Cloudflare. Consulte LEIA-ME.md.');process.exitCode=1});
  proc.on('close',finish);process.on('SIGINT',()=>proc.kill());process.on('SIGTERM',()=>proc.kill())
 }
 run().catch(e=>{console.error(e.message);process.exitCode=1})
}
