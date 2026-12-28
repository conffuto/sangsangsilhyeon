#!/usr/bin/env bash
# Healthcool 3.7 · Raspberry Pi / Cloudflare Quick Tunnel
# bash HEALTHCOOL_Admin.sh          관리자 로그인을 지원하는 임시 주소 열기
# bash HEALTHCOOL_Admin.sh --check  공개 없이 서버 및 연결 프로그램 검사
set -euo pipefail
umask 077
fail(){ printf '\n%s\n' "$*" >&2; exit 1; }
case "$*" in
  ''|--check|--password) ;;
  *) fail '사용법  bash HEALTHCOOL_Admin.sh [--check|--password]' ;;
esac
mode="${1:-start}"
runtime=/opt/healthcool-pi/node
if [[ ! -x "$runtime" ]]; then
  runtime=$(command -v node || true)
  [[ -n "$runtime" ]] || fail 'Healthcool 설치 폴더를 찾지 못했어요. 사이트가 실행 중인 라즈베리 파이에서 실행하세요.'
fi
command -v curl >/dev/null || fail '먼저 sudo apt install curl 을 실행하세요.'
echo '[1/3] 라즈베리 파이에서 Healthcool 확인 중'
curl --noproxy '*' --max-time 8 -fsS http://127.0.0.1:8787/api/public -o /dev/null ||
  fail '서버가 응답하지 않아요. sudo systemctl restart healthcool-pi 를 실행하고 다시 시도하세요.'
echo '[2/3] Cloudflare 연결 프로그램 확인 중'
cf=$(type -P cloudflared || true)
if [[ -z "$cf" ]]; then
  for tool in dpkg dpkg-deb sha256sum; do
    command -v "$tool" >/dev/null || fail 'Raspberry Pi OS의 dpkg와 coreutils가 필요해요.'
  done
  ver=2026.12.2
  arch=$(dpkg --print-architecture)
  case "$arch" in
    arm64)
      debhash=4965447dd47f3a30d3a98cc6b2f17e3bdacf2576d7a987a934b38986397caa33
      binhash=4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947 ;;
    armhf)
      debhash=aa3ac3eb36ac4499a5e8a9d75e2d7dab3ed743e1026766e3fca46bd56a54736a
      binhash=b27d4805874a1731e11ef0830a586e3bc522fd17530c3feecc897897fcb6d7ab ;;
    amd64)
      debhash=a260a36f2ca67f64f71c8cdfda0e1c7a5c8bc32c6da0bb186f4a3e4481a11ac9
      binhash=758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2 ;;
    *) fail "지원하지 않는 운영체제예요 ($arch). Cloudflare 공식 cloudflared를 설치하고 다시 실행하세요." ;;
  esac
  cache="$HOME/.cache/healthcool"
  mkdir -p -- "$cache"
  cf="$cache/cloudflared-$ver-$arch"
  matches(){ [[ -f "$1" ]] && [[ "$(sha256sum <"$1" | cut -d' ' -f1)" == "$2" ]]; }
  if ! matches "$cf" "$binhash"; then
    tmp=$(mktemp -d "$cache/.download.XXXXXXXX")
    trap 'rm -rf -- "$tmp"' EXIT
    echo '처음 한 번 공식 저장소에서 cloudflared를 내려받아요 (약 19 MB).'
    curl -fLsS --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 180 --retry 2 \
      "https://pkg.cloudflare.com/cloudflared/pool/main/c/cloudflared/cloudflared_${ver}_${arch}.deb" -o "$tmp/cf.deb" ||
      fail '다운로드 실패. 인터넷 연결을 확인하세요. 공식 설치 안내 https://pkg.cloudflare.com/'
    matches "$tmp/cf.deb" "$debhash" || fail '다운로드 검증 실패로 중단했어요. 파일을 다시 받아 주세요.'
    dpkg-deb -x "$tmp/cf.deb" "$tmp/pkg"
    matches "$tmp/pkg/usr/bin/cloudflared" "$binhash" || fail '실행 파일을 확인할 수 없어요.'
    chmod 700 "$tmp/pkg/usr/bin/cloudflared"
    mv -fT "$tmp/pkg/usr/bin/cloudflared" "$cf"
    rm -rf -- "$tmp"
    trap - EXIT
  fi
fi
cf=$(readlink -f "$cf")
"$cf" --version || fail 'cloudflared가 실행되지 않아요. 운영체제 종류와 실행 권한을 확인하세요.'
exec "$runtime" - "$cf" "$mode" <<'HC_CONNECT'
'use strict';
const http = require('node:http'), https = require('node:https');
const {spawn} = require('node:child_process');
const {createInterface} = require('node:readline');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const nonce = require('node:crypto').randomBytes(12).toString('hex');
const source = 'http://127.0.0.1:8787';
const cfPath = process.argv[2], checkOnly = process.argv[3] === '--check';
const forcePassword = process.argv[3] === '--password';
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
function get(url, headers={}, timeout=6000){
  return new Promise((resolve,reject)=>{
    const req=(url.startsWith('https:')?https:http).get(url, {headers}, res=>{
      const parts=[]; let length=0;
      res.on('data', chunk=>{
        length+=chunk.length;
        if(length>24*1024*1024)res.destroy(Error('응답 용량이 너무 커요.'));
        else parts.push(chunk);
      });
      res.on('error',reject);
      res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body:Buffer.concat(parts)}));
    });
    const timer=setTimeout(()=>req.destroy(Error('응답 시간 초과')),timeout);
    req.on('close',()=>clearTimeout(timer));
    req.on('error',reject);
  });
}
// Static views and approved content are read separately from password-protected APIs.
const assets = new Map();
const mime = {'/':'text/html','/app.js':'text/javascript','/style.css':'text/css','/api/public':'application/json'};
const originHeaders={'X-Forwarded-Proto':'https'};
async function prepare(){
  for(const key of ['/','/app.js','/style.css']){
    const reply=await get(source+key,originHeaders);
    if(reply.code!==200) throw Error('Healthcool의 화면 파일을 읽지 못했어요.');
    let text=reply.body.toString();
    if(key==='/'){
      if(!text.includes('id="modeButton"')||!text.includes('Healthcool')) throw Error('Healthcool 3.7 서버인지 확인하세요.');
      text=text.replace('</head>','<meta name="hc-share" content="'+nonce+'"></head>');
    }
    if(key==='/app.js' && (!text.includes('adminNav.some(')||!text.includes('loginForm')))
      throw Error('관리자 화면을 포함한 Healthcool 3.7이 필요해요.');
    assets.set(key,Buffer.from(text));
  }
}
const adminRoutes = new Map([
  ['/api/admin','GET'],['/api/session','GET'],['/api/login','POST'],['/api/logout','POST'],
  ['/api/password','POST'],['/api/action','POST'],['/api/reset','POST']
]);
// A fixed loopback client for the existing Healthcool service. The service still
// authenticates each login, owns the account, and checks all changes and permissions.
function localApi(route,payload,localSession){
  const method=adminRoutes.get(route);
  if(!method)throw Error('잘못된 요청이에요.');
  return new Promise((resolve,reject)=>{
    const data=method==='POST'?Buffer.from(JSON.stringify(payload)) : null;
    const headers={'X-Healthcool':'1'};
    if(data)Object.assign(headers,{'Origin':source,'Content-Type':'application/json','Content-Length':data.length});
    if(localSession)headers.Cookie='hcadmin='+localSession;
    const q=http.request(source+route,{method,headers,agent:false},resp=>{
      let size=0;
      const chunks=[];
      resp.on('data',c=>{
        size+=c.length;
        if(size>24*1024*1024)resp.destroy(Error('응답 용량이 너무 커요.'));
        else chunks.push(c);
      });
      resp.on('error',reject);
      resp.on('end',()=>{
        try{
          const value=JSON.parse(Buffer.concat(chunks).toString());
          const session=resp.headers['set-cookie']?.[0]?.match(/^hcadmin=([0-9a-f]{64});/)?.[1];
          resolve({status:resp.statusCode,value,session});
        }catch{reject(Error('Healthcool 응답을 읽을 수 없어요.'));}
      });
    });
    q.on('error',reject);
    q.setTimeout(42000,()=>q.destroy(Error('서버 응답이 늦어지고 있어요.')));
    q.end(data);
  });
}
function askHidden(prompt){
  const answer=require('node:child_process').spawnSync('/bin/bash',
    ['-c','IFS= read -rs -p "$1" value </dev/tty || exit 1; printf "\\n" >&2; printf "%s" "$value"','healthcool',prompt],
    {encoding:'utf8',stdio:['ignore','pipe','inherit'],maxBuffer:2048});
  if(answer.status!==0)throw Error('라즈베리 파이 터미널이나 SSH 창에서 실행해 주세요.');
  if(!answer.stdout || answer.stdout.length>256)throw Error('비밀번호를 확인하고 다시 실행하세요.');
  return answer.stdout;
}
async function configure(){
  const done=path.join(os.homedir(),'.cache','healthcool','webadmin-v1');
  if(!forcePassword && fs.existsSync(done))return;
  console.log('\n관리자 계정 확인 · 입력한 글자는 화면에 보이지 않아요.');
  const password=askHidden('현재 Healthcool 관리자 비밀번호  ');
  const login=await localApi('/api/login',{password});
  if(login.status!==200 || !login.session)throw Error(login.value.error || '현재 비밀번호를 확인하세요.');
  try{
    if(forcePassword || password.length<12){
      console.log('새 비밀번호를 설정하면 라즈베리 파이와 외부 주소에서 같은 비밀번호를 사용해요.');
      const next=askHidden('새 관리자 비밀번호 (12자 이상)  ');
      if(next.length<12||next===password)throw Error('현재 비밀번호와 다른 12자 이상으로 정하세요.');
      if(askHidden('새 비밀번호 한 번 더  ')!==next)throw Error('새 비밀번호가 서로 달라요. 변경하지 않았어요.');
      const update=await localApi('/api/password',{password,next},login.session);
      if(update.status!==200 || !update.value.ok)throw Error(update.value.error||'비밀번호를 변경하지 못했어요.');
      console.log('관리자 비밀번호를 변경했어요. 기존 로그인은 종료됐어요.');
    }else console.log('기존 관리자 비밀번호를 계속 사용해요.');
  }finally{
    await localApi('/api/logout',{},login.session).catch(()=>{});
  }
  // Empty marker for the first-run prompt. It never grants access.
  fs.mkdirSync(done,{recursive:true,mode:0o700});
}
const {randomBytes}=require('node:crypto');
const cookieName='__Host-hcweb';
const sessions=new Map();
const idle=30*60*1000;
function cleanup(){
  for(const [id,s] of sessions)if(s.until<=Date.now())sessions.delete(id);
}
setInterval(cleanup,60000).unref();
function browserCookie(res,id){
  res.setHeader('Set-Cookie',cookieName+'='+id+'; Path=/; HttpOnly; Secure; SameSite=Strict'+(!id?'; Max-Age=0':''));
}
async function parseData(req){
  let n=0;
  const parts=[];
  for await(const part of req){
    n+=part.length;
    if(n>65536)throw Error('oversize');
    parts.push(part);
  }
  const data=JSON.parse(Buffer.concat(parts).toString());
  if(data===null||typeof data!=='object'||Array.isArray(data))throw Error('invalid');
  return data;
}
let failures=[];
async function admin(req,res,key){
  const h=req.headers;
  function send(status,value){
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(value));
  }
  const deny=(status,error)=>send(status,{error});
  if(req.method!==adminRoutes.get(key))return deny(405,'요청 방식을 확인하세요.');
  if((h.origin && h.origin!==address) || (h['sec-fetch-site'] && !['same-origin','none'].includes(h['sec-fetch-site'])))
    return deny(403,'현재 사이트에서 접속하세요.');
  if(req.method==='POST'&&(h.origin!==address || h['x-healthcool']!=='1' ||
     h['content-type']?.split(';')[0].trim()!=='application/json'))
    return deny(403,'현재 사이트에서 요청하세요.');
  const sid=(h.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  cleanup();
  const pair=sessions.get(sid);
  if(key==='/api/logout'){
    sessions.delete(sid);browserCookie(res,'');
    if(pair)await localApi(key,{},pair.local).catch(()=>{});
    return send(200,{ok:true});
  }
  if(key!=='/api/login'&&!pair)return deny(401,'관리자 비밀번호를 입력하세요.');
  let payload;
  if(req.method==='POST'){
    if(+h['content-length']>65536)return deny(413,'자료가 너무 커요.');
    try{payload=await parseData(req);}catch{return deny(400,'입력 내용을 확인하세요.');}
  }
  const login=key==='/api/login';
  if(login){
    if(typeof payload.password!=='string'||payload.password.length<12||payload.password.length>256)
      return deny(401,'외부 접속에는 변경한 12자 이상 비밀번호를 사용하세요.');
    failures=failures.filter(time=>time>Date.now()-60000);
    if(failures.length>=5)return deny(429,'시도가 많아요. 1분 후 다시 로그인하세요.');
    payload={password:payload.password};
  }
  const result=await localApi(key,payload,pair?.local);
  const {status,value}=result;
  if(status!==200){
    if(status===401&&login)failures.push(Date.now());
    if(status===401&&!login && key!=='/api/password'&&key!=='/api/reset'){
      sessions.delete(sid);browserCookie(res,'');
    }
    return deny(status,value.error||'요청을 처리하지 못했어요.');
  }
  if(login){
    if(!result.session)return deny(502,'로그인 결과를 확인하지 못했어요.');
    failures=[];
    sessions.delete(sid);
    const token=randomBytes(32).toString('hex');
    sessions.set(token,{local:result.session,until:Date.now()+idle});
    browserCookie(res,token);
  }else if(key==='/api/password'){
    sessions.clear();browserCookie(res,'');
  }else if(key!=='/api/session'){
    pair.until=Date.now()+idle;
  }
  if(login||key==='/api/admin')value.studentUrls=[address];
  return send(200,value);
}
let current, pending;
async function readPublic(){
  // Collapse simultaneous polls on the Pi, never reuse a failed response.
  if(current && Date.now()-current.at<750) return current;
  if(pending) return pending;
  pending=(async()=>{
    const h={...originHeaders};
    if(current?.etag) h['If-None-Match']=current.etag;
    const reply=await get(source+'/api/public',h);
    if(reply.code===304 && current) {current.at=Date.now();return current;}
    if(reply.code!==200) throw Error('승인 자료를 불러올 수 없어요.');
    const value=JSON.parse(reply.body.toString());
    if(!Array.isArray(value?.records) || Object.keys(value).length!==1 ||
       value.records.some(r=>r.status!=='published')) throw Error('공개 자료 형식을 확인하세요.');
    current={body:reply.body,etag:reply.headers.etag,at:Date.now()};
    return current;
  })();
  try {return await pending;} finally {pending=null;}
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('CDN-Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'");
  function stop(status){res.writeHead(status);res.end();}
  // Accept only this launch's Quick Tunnel host over HTTPS. No arbitrary upstream.
  if(!address)return stop(503);
  const host=address.slice(8);
  if(req.headers.host!==host&&req.headers.host!==host+':443')return stop(403);
  if(req.headers['x-forwarded-proto']!=='https'){
    if(req.headers['x-forwarded-proto']==='http' && req.method==='GET'){
      res.writeHead(302,{Location:address+'/'});return res.end();
    }
    return stop(403);
  }
  let key=req.url.split('?')[0];
  if(adminRoutes.has(key)){
    try{await admin(req,res,key);}catch{if(!res.headersSent)stop(503);else res.end();}
    return;
  }
  if(!['GET','HEAD'].includes(req.method))return stop(405);
  if(key==='/index.html')key='/';
  if(!assets.has(key)&&key!=='/api/public')return stop(404);
  try{
    let out=assets.get(key);
    if(key==='/api/public'){
      const info=await readPublic();
      if(info.etag){
        res.setHeader('ETag',info.etag);
        if(req.headers['if-none-match']===info.etag)return stop(304);
      }
      out=info.body;
    }
    res.writeHead(200,{'Content-Type':mime[key]+'; charset=utf-8','Content-Length':out.length});
    res.end(req.method==='HEAD'?undefined:out);
  }catch{stop(503);}
});
server.headersTimeout=12000; server.requestTimeout=15000;
let child, home, closed=false, address, printed=false;
function shutdown(code=0){
  if(closed)return;
  closed=true;
  server.close(); server.closeAllConnections();
  const finish=()=>{
    if(home)fs.rmSync(home,{recursive:true,force:true});
    if(!checkOnly&&child) console.log('\n외부 연결을 종료했어요. 원래 Healthcool 서버는 그대로 실행돼요.');
    process.exit(code);
  };
  if(child?.pid && child.exitCode===null && child.signalCode===null){
    child.once('exit',finish);
    child.kill('SIGTERM');
    setTimeout(()=>child.kill('SIGKILL'),3500).unref();
  } else finish();
}
for(const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal,()=>shutdown());
function show(){
  if(closed||printed||!address)return;
  printed=true;
  console.log('\n학생과 관리자 공용 주소\n\n  '+address+'\n\n오른쪽 위 관리자 버튼을 눌러 로그인하세요.\n관리자 로그인 바로가기  '+address+'/#admin/dashboard\n학생에게는 위의 공용 주소를 공유하세요.\n창을 열어 두세요. 외부 연결을 끄려면 Ctrl+C를 누르세요.\n');
}
async function verify(url){
  for(let n=0;n<10&&!closed;n++){
    await delay(n===0?1300:2500);
    try{
      const html=await get(url+'/',{},4500);
      if(html.code!==200 || !html.body.includes('name="hc-share" content="'+nonce+'"'))continue;
      const data=await get(url+'/api/public',{},4500);
      const locked=await get(url+'/api/admin',{},4500);
      if(data.code===200&&Array.isArray(JSON.parse(data.body.toString()).records)&&locked.code===401){
        show();console.log('공개 자료가 열리고 로그인 전에는 관리자 자료가 차단되는 것을 확인했어요.');return;
      }
    }catch{}
  }
  if(!closed){show();console.log('외부 응답 확인이 늦어지고 있어요. 휴대폰 데이터로 열어 보고, 계속 안 되면 Ctrl+C를 누르고 다시 실행하세요.');}
}
function connect(target){
  // Isolate this Quick Tunnel from the user's named tunnel settings.
  for(const dir of ['/etc/cloudflared','/usr/local/etc/cloudflared']){
    for(const file of ['config.yml','config.yaml']){
      if(fs.existsSync(path.join(dir,file))) throw Error(dir+'에 기존 터널 설정이 있어요. 기존 설정을 보존하려고 임시 연결을 중단했어요.');
    }
  }
  home=fs.mkdtempSync(path.join(os.tmpdir(),'hc-share-'));
  const env={HOME:home,PATH:process.env.PATH,LANG:'C.UTF-8',NO_AUTOUPDATE:'true'};
  child=spawn(cfPath,['tunnel','--no-autoupdate','--url',target],{env,cwd:home,stdio:['ignore','pipe','pipe']});
  child.once('error',e=>{console.error(e.message);shutdown(1)});
  child.once('exit',()=>{
    if(!closed){
      console.error('터널 연결이 끝났어요. 인터넷 연결을 확인한 뒤 다시 실행해 주세요.');
      shutdown(1);
    }
  });
  let errors=0;
  function line(s){
    const match=s.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i);
    if(match&&!address){
      address=match[0];
      show();
      console.log('외부에서 열리는지 확인 중이에요. 처음에는 잠시 걸릴 수 있어요.');
      verify(address).catch(()=>{});
    }
    if(/\b(ERR|FTL|FATAL|ERROR)\b|failed to request quick tunnel/i.test(s)&&errors++<4)
      console.error(s.slice(0,330));
  }
  for(const stream of [child.stdout,child.stderr]) createInterface({input:stream}).on('line',line);
  setTimeout(()=>{if(!address&&!closed)console.log('주소 발급을 기다리고 있어요. 연결이 지연되면 인터넷 또는 방화벽 설정을 확인하세요.');},30000).unref();
}
async function main(){
  await prepare();
  await readPublic();
  if((await localApi('/api/admin')).status!==401) throw Error('관리자 로그인 설정을 확인하세요.');
  if(checkOnly){console.log('[3/3] 서버가 정상이에요. 관리자 로그인과 외부 공개는 실행하지 않았어요.');shutdown();return;}
  await configure();
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
  const local='http://127.0.0.1:'+server.address().port;
  console.log('[3/3] Cloudflare에서 공용 임시 주소를 발급받고 있어요.');
  connect(local);
}
main().catch(e=>{console.error('연결 오류  '+e.message);shutdown(1)});
HC_CONNECT
