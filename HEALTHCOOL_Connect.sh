#!/usr/bin/env bash
# Healthcool 3.7 · Raspberry Pi / Cloudflare Quick Tunnel
# bash HEALTHCOOL_Connect.sh          학생용 임시 주소 열기
# bash HEALTHCOOL_Connect.sh --check  공개 없이 서버 및 연결 프로그램 검사
set -euo pipefail
umask 077
fail(){ printf '\n%s\n' "$*" >&2; exit 1; }
case "$*" in
  ''|--check) ;;
  *) fail '사용법  bash HEALTHCOOL_Connect.sh [--check]' ;;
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
// Only these fixed resources are copied from the running server. Never forward
// browser-provided hostnames, cookies, request bodies or arbitrary paths.
const assets = new Map();
const mime = {'/':'text/html','/app.js':'text/javascript','/style.css':'text/css','/api/public':'application/json'};
const originHeaders={'X-Forwarded-Proto':'https'};
async function prepare(){
  for (const key of ['/','/app.js','/style.css']){
    const reply=await get(source+key,originHeaders);
    if(reply.code!==200) throw Error('Healthcool의 화면 파일을 읽지 못했어요.');
    let text=reply.body.toString();
    if(key==='/'){
      if(!text.includes('id="modeButton"')||!text.includes('Healthcool')) throw Error('Healthcool 3.7 서버인지 확인하세요.');
      text=text.replace(/<button\b[^>]*\bid="modeButton"[^>]*>[^<]*<\/button>/,'<span id="modeButton" hidden></span>')
               .replace('</head>','<meta name="hc-share" content="'+nonce+'"></head>');
      if(!text.includes('<span id="modeButton" hidden>'))throw Error('학생용 화면을 준비할 수 없어요.');
    }
    if(key==='/app.js'){
      const pattern=/^const adminNav=\[.*\];$/m;
      if(!pattern.test(text)||!text.includes('adminNav.some(')) throw Error('현재 앱 버전에 맞는 연결 파일이 필요해요.');
      text=text.replace(pattern,'const adminNav=[];');
    }
    if(key==='/style.css') text+='\n#modeButton{display:none!important}\n';
    assets.set(key,Buffer.from(text));
  }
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
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'");
  function stop(status){res.writeHead(status);res.end();}
  if(!['GET','HEAD'].includes(req.method))return stop(405);
  let key=req.url.split('?')[0];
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
  console.log('\n학생용 임시 주소\n\n  '+address+'\n\n휴대폰 Wi-Fi를 끄고 이 주소를 열어 보세요.\n이 주소를 아는 사람은 누구나 학생 화면을 볼 수 있어요.\n창을 열어 두세요. 외부 연결을 끄려면 Ctrl+C를 누르세요.\n');
}
async function verify(url){
  for(let n=0;n<10&&!closed;n++){
    await delay(n===0?1300:2500);
    try{
      const html=await get(url+'/',{},4500);
      if(html.code!==200 || !html.body.includes('name="hc-share" content="'+nonce+'"'))continue;
      const data=await get(url+'/api/public',{},4500);
      if(data.code===200&&Array.isArray(JSON.parse(data.body.toString()).records)){
        show();console.log('외부 주소에서 학생 화면과 공개 자료의 응답을 확인했어요.');return;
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
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
  const local='http://127.0.0.1:'+server.address().port;
  if((await get(local+'/api/public')).code!==200 || (await get(local+'/api/admin')).code!==404)
    throw Error('학생 전용 연결을 확인하지 못했어요.');
  if(checkOnly){console.log('[3/3] 정상이에요. 검사만 진행해 외부에는 공개되지 않았어요.');shutdown();return;}
  console.log('[3/3] Cloudflare에서 학생용 임시 주소를 발급받고 있어요.');
  connect(local);
}
main().catch(e=>{console.error('연결 오류  '+e.message);shutdown(1)});
HC_CONNECT
