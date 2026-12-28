'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {promisify} = require('node:util');
const {DatabaseSync} = require('node:sqlite');
const {seed,uid,TYPES,addAudit,transitionRecord,createRevision,availability,today} = require('./records.cjs');
const env=process.env;
const port=Number(env.PORT||8787);
const root=path.resolve(env.DATA_DIR||path.join(__dirname,'data'));
const httpsOrigin=env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN) : null;
if(httpsOrigin && (httpsOrigin.protocol!=='https:' || httpsOrigin.origin!==env.PUBLIC_ORIGIN)) throw Error('PUBLIC_ORIGIN must be an HTTPS origin without a trailing slash.');
const bind=env.HOST_ADDRESS||(httpsOrigin?'127.0.0.1':'0.0.0.0');
const localHost=new Set(['localhost','127.0.0.1']);
let interfaces={};try{interfaces=os.networkInterfaces()}catch{}
const ips=Object.values(interfaces).flat().filter(a=>a.family==='IPv4'&&!a.internal).map(a=>a.address);
const hosts=new Set([...localHost,...ips].map(h=>h+':'+port));
if(httpsOrigin)hosts.add(httpsOrigin.host);
const studentUrls=httpsOrigin?[httpsOrigin.origin]:bind==='0.0.0.0'?ips.map(ip=>'http://'+ip+':'+port):[];
const initial=require('./initial.json');
const scrypt=promisify(crypto.scrypt);
const options={N:131072,r:8,p:1,maxmem:200*1024*1024};
const derive=(pw,salt)=>scrypt(pw,Buffer.from(salt,'hex'),64,options);
const token=()=>crypto.randomBytes(32).toString('hex');
const file=path.join(root,'healthcool.sqlite');
fs.mkdirSync(root,{recursive:true,mode:0o700});
const conn=new DatabaseSync(file);
conn.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY CHECK(id=1), rev INTEGER NOT NULL, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS account(id INTEGER PRIMARY KEY CHECK(id=1),salt TEXT NOT NULL,hash TEXT NOT NULL)');
conn.prepare('INSERT OR IGNORE INTO content VALUES(1,1,?)').run(JSON.stringify(seed()));
conn.prepare('INSERT OR IGNORE INTO account VALUES(1,?,?)').run(initial.salt,initial.hash);
const account=()=>conn.prepare('SELECT * FROM account WHERE id=1').get();
const content=()=>{const row=conn.prepare('SELECT * FROM content WHERE id=1').get();return {rev:row.rev,db:JSON.parse(row.body),studentUrls}};
const currentRev=conn.prepare('SELECT rev FROM content WHERE id=1');
const persist=conn.prepare('UPDATE content SET rev=rev+1, body=? WHERE id=1 AND rev=?');
if(httpsOrigin && account().hash===initial.hash)throw Error('Change the initial password on localhost before enabling PUBLIC_ORIGIN.');
const sessions=new Map(),attempts=new Map();
const lifetime=30*60*1000;
let busy=false;
setInterval(()=>{
 const now=Date.now();
 for(const [t,expiry] of sessions)if(expiry<=now)sessions.delete(t);
 for(const [addr,v] of attempts)if(v.until<=now)attempts.delete(addr);
},60000).unref();
function error(status,message){throw Object.assign(new Error(message),{status})}
function valid(v,len){
 if(typeof v!=='string'||v.length>len)error(400,'입력 내용을 확인하세요.');
 return v.trim();
}
async function body(req){
 if(req.headers['content-type']?.split(';')[0]!=='application/json')error(415,'JSON 요청만 가능해요.');
 let n=0;const chunks=[];
 for await(const c of req){n+=c.length;if(n>65536)error(413,'입력한 자료가 너무 커요.');chunks.push(c)}
 let v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{error(400,'잘못된 요청입니다.')}
 if(!v||typeof v!=='object'||Array.isArray(v))error(400,'요청 형식이 잘못되었습니다.');
 return v;
}
function mutate(data,p){
 const id=valid(p.id??'',100),role=p.role==='teacher'?'teacher':'editor';
 if(p.action==='save'){
  const old=id?data.records.find(x=>x.id===id):null;
  if(id&&(!old||!['draft','rejected'].includes(old.status)))error(409,'수정할 수 없는 자료예요. 다시 불러오세요.');
  const form=p.record;
  if(!form || !Object.hasOwn(TYPES,form.type)||typeof form.type!=='string')error(400,'자료 유형을 확인하세요.');
  const r={};
  for(const [key,len] of Object.entries({type:24,scope:10,grade:1,diseaseId:50,title:100,body:4000,source:150,sourceUrl:500,publishedDate:10,validFrom:10,validTo:10,reviewBy:10,category:24,course:70,eventStart:16,eventEnd:16,location:100})){
    r[key]=valid(form[key]??'',len);
  }
  if(!r.title)error(400,'제목을 입력하세요.');
  if(old&&r.type!==old.type)error(400,'기존 자료 유형은 바꿀 수 없습니다.');
  r.schoolId=r.type==='disease'?'common':'daejeon-high';
  r.classNo='';
  if(r.type==='disease')r.scope='all';
  if(!['all','grade'].includes(r.scope))error(400,'공개 범위를 확인하세요.');
  if(r.scope==='all')r.grade='';
  if(!['disease','guideline'].includes(r.type))r.diseaseId='';
  if(r.type!=='event')for(const k of ['eventStart','eventEnd','category','course','location'])r[k]='';
  r.id=old?.id||uid();r.seriesId=old?.seriesId||r.id;r.rev=old?.rev||1;
  r.status='draft';r.author=role==='teacher'?'검수 담당자':'자료 작성자';
  r.reviewNote=old?.reviewNote||'';r.updatedAt=new Date().toISOString();
  if(old)Object.assign(old,r);else data.records.push(r);
  addAudit(data,r,role,old?'초안 수정':'초안 생성');
  if(p.submit===true)transitionRecord(data,r.id,'submit',role);
  return r.id;
 }
 if(p.action==='revise')return createRevision(data,id).id;
 if(!['approve','submit','reject','archive'].includes(p.action))error(400,'지원하지 않는 작업입니다.');
 if(p.action==='approve' && p.confirm!==true)error(400,'검수 확인이 필요합니다.');
 transitionRecord(data,id,p.action,role,valid(p.note??'',1000));
 return id;
}
const files=new Map([['/','index.html'],['/index.html','index.html'],['/app.js','app.js'],['/style.css','style.css']]);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
let cached;
function studentData(){
 const rev=currentRev.get().rev,day=today();
 if(cached?.rev===rev&&cached?.day===day)return cached;
 const records=content().db.records.filter(r=>availability(r,day)==='active').map(({reviewNote,author,seriesId,...publicFields})=>publicFields);
 const result=JSON.stringify({records});
 const tag='"'+crypto.createHash('sha256').update(result).digest('hex')+'"';
 return cached={rev,day,result,tag};
}
const server=http.createServer(async(req,res)=>{
 const send=(obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(typeof obj==='string'?obj:JSON.stringify(obj))};
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'");
 try{
  const host=req.headers.host;
  if(!hosts.has(host)&&host!==req.socket.localAddress+':'+port)error(403,'서버에 표시된 주소를 사용하세요.');
  const address=req.socket.remoteAddress;
  const loopback=address==='127.0.0.1'||address==='::1'||address==='::ffff:127.0.0.1';
  const secure=!!httpsOrigin&&host===httpsOrigin.host&&loopback&&req.headers['x-forwarded-proto']==='https';
  const local=loopback&&localHost.has(host.split(':')[0]);
  const adminOK=secure||local;
  const origin=secure?httpsOrigin.origin:'http://'+host;
  const url=req.url;
  if(req.method==='GET'&&files.has(url)){
   const name=files.get(url),payload=fs.readFileSync(path.join(__dirname,'web',name));
   res.writeHead(200,{'Content-Type':mime[path.extname(name)]+'; charset=utf-8'});return res.end(payload);
  }
  if(req.method==='GET'&&url==='/api/public'){
   const {result,tag}=studentData();res.setHeader('ETag',tag);
   if(req.headers['if-none-match']===tag){res.writeHead(304);return res.end()}
   return send(result);
  }
  if(!url.startsWith('/api/'))error(404,'페이지를 찾을 수 없어요.');
  if(!adminOK)error(403,'관리자는 서버 PC의 http://localhost:'+port+' 또는 설정한 HTTPS 주소에서 로그인하세요.');
  const name=secure?'__Host-hcadmin':'hcadmin';
  const sid=(req.headers.cookie||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(name+'='))?.slice(name.length+1);
  const cookie=(id,clear=false)=>res.setHeader('Set-Cookie',name+'='+id+'; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':'')+(clear?'; Max-Age=0':''));
  const auth=()=>{if(!(sessions.get(sid)>Date.now()))error(401,'관리자 비밀번호를 입력하세요.')};
  if(req.method==='GET'&&url==='/api/admin'){auth();sessions.set(sid,Date.now()+lifetime);return send(content())}
  if(req.method==='GET'&&url==='/api/session'){auth();return send({rev:currentRev.get().rev})}
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-healthcool']!=='1')error(403,'접속 주소를 확인하세요.');
  if(url==='/api/logout'){sessions.delete(sid);cookie('',true);return send({ok:true})}
  if(url!=='/api/login')auth();
  const p=await body(req);
  if(['/api/login','/api/password','/api/reset'].includes(url)){
   const key=secure?'proxy':address;
   const log=attempts.get(key);
   if(log&&log.until>Date.now()&&log.count>=6)error(429,'로그인 시도가 많아요. 잠시 후 다시 시도하세요.');
   if(busy)error(429,'인증 처리 중입니다. 잠시 후 다시 시도하세요.');
   if(typeof p.password!=='string'||!p.password||p.password.length>256)error(400,'비밀번호를 입력하세요.');
   busy=true;
   try{
    const info=account();
    const hash=await derive(p.password,info.salt);
    if(!crypto.timingSafeEqual(hash,Buffer.from(info.hash,'hex'))){
     const record=log&&log.until>Date.now()?log:{until:Date.now()+60000,count:0};
     record.count++;attempts.set(key,record);error(401,'비밀번호가 맞지 않아요.');
    }
    attempts.delete(key);
    if(url==='/api/login'){
     const key=token();sessions.delete(sid);sessions.set(key,Date.now()+lifetime);cookie(key);return send(content());
    }
    auth();
    if(url==='/api/password'){
     if(typeof p.next!=='string'||p.next.length<12||p.next.length>256||p.next===p.password)error(400,'새 비밀번호를 12자 이상으로 입력하세요.');
     const salt=crypto.randomBytes(16).toString('hex');
     const next=await derive(p.next,salt);auth();
     conn.prepare('UPDATE account SET salt=?,hash=? WHERE id=1').run(salt,next.toString('hex'));
     sessions.clear();cookie('',true);return send({ok:true});
    }
   }finally{busy=false}
  }
  auth();
  if(url!=='/api/action'&&url!=='/api/reset')error(404,'지원하지 않는 요청입니다.');
  const snap=content();
  const conflict='다른 창에서 변경한 자료가 있어요. 입력 내용을 복사한 후 새로고침하세요.';
  if(snap.rev!==p.rev)error(409,conflict);
  let id;
  if(url==='/api/reset')snap.db=seed();
  else try{id=mutate(snap.db,p)}catch(e){error(e.status||400,e.message)}
  const json=JSON.stringify(snap.db);
  if(Buffer.byteLength(json)>20*1024*1024)error(413,'학교 자료 저장 한도를 초과했어요.');
  if(!persist.run(json,snap.rev).changes)error(409,conflict);
  sessions.set(sid,Date.now()+lifetime);
  return send({db:snap.db,rev:snap.rev+1,id});
 }catch(e){
  if(!e.status)console.error('Server error:',e.code||e.name);
  if(!res.headersSent)send({error:e.status?e.message:'서버 처리 오류입니다. 저장 상태를 확인하세요.'},e.status||500);
 }
});
server.requestTimeout=15000;
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'이미 서버가 실행 중이거나 포트를 사용 중입니다.':e.message);process.exit(1)});
server.listen(port,bind,()=>{
 console.log('\n  Healthcool 3.7   대전고등학교\n');
 console.log('  관리자    http://localhost:'+port);
 if(!httpsOrigin&&bind==='0.0.0.0'&&!ips.length)console.log('  학생 공유 주소는 ipconfig로 확인한 PC의 IPv4 주소 뒤에 :'+port+' 를 붙이세요.');
 if(bind==='0.0.0.0')for(const ip of ips)console.log('  학생 공유 http://'+ip+':'+port);
 if(httpsOrigin)console.log('  외부 주소 '+httpsOrigin.origin);
 console.log('\n  자료 위치 '+file+'\n  서버 종료  Ctrl+C\n');
 if(process.argv.includes('--open')&&process.platform==='win32')require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://localhost:'+port],{stdio:'ignore'}).on('error',()=>console.log('브라우저에서 관리자 주소를 여세요.'));
});
