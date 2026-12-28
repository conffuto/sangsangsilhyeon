
'use strict';
const THEME_KEY='healthcool_theme_v2';
const DISEASES=[
 {id:'flu',name:'인플루엔자',aliases:['독감','influenza']},
 {id:'covid',name:'코로나19',aliases:['코로나','COVID','covid-19']},
 {id:'norovirus',name:'노로바이러스 감염증',aliases:['노로','노로장염']},
 {id:'varicella',name:'수두',aliases:['chickenpox']},
 {id:'measles',name:'홍역',aliases:[]},
 {id:'mumps',name:'유행성이하선염',aliases:['볼거리']},
 {id:'hfmd',name:'수족구병',aliases:['수족구']},
 {id:'scarlet',name:'성홍열',aliases:[]},
 {id:'pertussis',name:'백일해',aliases:[]},
 {id:'kerato',name:'유행성각결막염',aliases:['결막염','눈병']}
];
DISEASES.forEach((d,i)=>d.aliases.push(["독감", "코로나바이러스감염증-19", "노로바이러스", "수두", "홍역", "볼거리", "수족구", "성홍열", "백일해", "유행각결막염"][i]));
const SCHOOLS=[
 {id:'daejeon-high',name:'대전고등학교',levels:3,classes:[]},
];
const TYPES={disease:'공통 감염병 정보',guideline:'학교 보건 지침',attendance:'출결·서류 안내',assessment:'평가 처리 안내',contact:'학교 문의 안내',event:'지필평가 일정'};
const STATUSES={draft:'초안',pending:'검수 대기',published:'승인 완료',rejected:'반려',superseded:'이전 버전',archived:'공개 종료'};
const CATEGORIES={exam:'지필평가'};
const SITUATIONS={ill:'몸 상태가 좋지 않거나 증상이 있어요',diagnosed:'감염병 진단을 받았어요',contact:'감염병 노출이 걱정돼요',question:'결석·평가 관련 정보만 확인하고 싶어요'};
const PLANS={
 ill:{intro:'몸 상태를 보호자에게 알리고, 등교가 어렵다면 담임 선생님께 연락하세요.',first:'담임 선생님께 결석 사유 알리기'},
 diagnosed:{intro:'진료받을 때 등교 가능한 시점을 묻고, 담임 선생님께 제출 서류를 확인하세요.',first:'등교 가능한 날짜 확인하기'},
 contact:{intro:'언제 어디서 접촉했는지 정리해 보호자나 보건 선생님과 상의하세요.',first:'접촉한 날짜와 상황 정리하기'},
 question:{intro:'결석 기간과 시험일이 겹치는지 확인하세요.',first:'결석 예정일과 시험일 비교하기'}
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function addDays(days,base=new Date()){const d=new Date(base);d.setDate(d.getDate()+days);return localDate(d);}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const uid=()=>globalThis.crypto?.randomUUID?.()||'r-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const schoolBy=id=>SCHOOLS.find(s=>s.id===id);
const diseaseBy=id=>DISEASES.find(d=>d.id===id);
const clone=x=>JSON.parse(JSON.stringify(x));
const norm=s=>String(s||'').toLowerCase().trim().replace(/\s+/g,'');
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&localDate(new Date(s+'T12:00:00'))===s;
const safeUrl=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
const labelScope=r=>r.schoolId==='common'?'모든 학교 공통':r.scope==='class'?r.grade+'학년 '+r.classNo+'반':r.scope==='grade'?r.grade+'학년':'학교 전체';
const formatDate=s=>s?String(s).slice(0,10).replaceAll('-','. '):'미등록';
const formatDT=s=>s?String(s).replace('T',' ').slice(0,16).replaceAll('-','.'):'미등록';
function dateTimeValid(s){return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s||'')&&validDate(s.slice(0,10))&&+s.slice(11,13)<24&&+s.slice(14,16)<60;}
function validateRecord(r){
 const errors=[];
 if(!Object.hasOwn(TYPES,r.type))errors.push('자료 유형을 선택하세요.');
 if(!String(r.title||'').trim())errors.push('제목을 입력하세요.');
 if(!String(r.body||'').trim())errors.push('안내 내용을 입력하세요.');
 if(!String(r.source||'').trim())errors.push('출처 문서 또는 담당 기관을 입력하세요.');
 if(r.sourceUrl&&!safeUrl(r.sourceUrl))errors.push('원문 링크는 올바른 http 또는 https URL이어야 합니다.');
 if(!validDate(r.publishedDate))errors.push('원문 발행·확인일을 입력하세요.');else if(r.publishedDate>today())errors.push('원문 발행·확인일은 미래 날짜일 수 없습니다.');
 if(!validDate(r.validFrom))errors.push('공개 적용 시작일을 입력하세요.');
 if(r.validTo&&(!validDate(r.validTo)||r.validTo<r.validFrom))errors.push('적용 종료일은 시작일보다 빠를 수 없습니다.');
 if(!validDate(r.reviewBy)||r.reviewBy<r.validFrom)errors.push('재검토 예정일은 적용 시작일 이후여야 합니다.');
 if(r.type==='disease'){
   if(r.schoolId!=='common')errors.push('공통 감염병 자료는 공통 영역에 등록해야 합니다.');
   if(!diseaseBy(r.diseaseId))errors.push('감염병을 선택하세요.');
 }else{
   const school=schoolBy(r.schoolId);
   if(!school)errors.push('적용 학교를 선택하세요.');
   if(!['all','grade'].includes(r.scope))errors.push('공개 범위를 선택하세요.');
   if(r.scope!=='all'&&(!school||!Number.isInteger(+r.grade)||+r.grade<1||+r.grade>school.levels))errors.push('올바른 적용 학년을 선택하세요.');
   if(r.scope==='class'&&(!school||!Number.isInteger(+r.classNo)||+r.classNo<1||+r.classNo>school.classes[+r.grade-1]))errors.push('올바른 적용 반을 선택하세요.');
   if(r.type==='guideline'&&r.diseaseId&&!diseaseBy(r.diseaseId))errors.push('감염병 분류가 올바르지 않습니다.');
 }
 if(r.type==='event'){
   if(r.category!=='exam')errors.push('일정 분류를 선택하세요.');
   if(!dateTimeValid(r.eventStart)||!dateTimeValid(r.eventEnd))errors.push('시작 및 종료 일시를 입력하세요.');
   else if(r.eventEnd<r.eventStart)errors.push('일정 종료는 시작보다 빠를 수 없습니다.');
 }
 return errors;
}
function availability(r,date=today()){
 if(r.status!=='published')return 'hidden';
 if(r.validFrom>date)return 'future';
 if((r.validTo&&r.validTo<date)||(r.reviewBy&&r.reviewBy<date))return 'expired';
 return 'active';
}
function scopeMatches(r,ctx){
 if(r.schoolId==='common')return true;
 if(!ctx.schoolId||r.schoolId!==ctx.schoolId)return false;
 if(r.scope==='all')return true;
 if(!ctx.grade||String(ctx.grade)!==String(r.grade))return false;
 if(r.scope==='grade')return true;
 return !!ctx.classNo&&String(ctx.classNo)===String(r.classNo);
}
function publicRecords(db,ctx,date=today()){
 return db.records.filter(r=>availability(r,date)==='active'&&scopeMatches(r,ctx));
}
function eventRange(r,from,to){return r.eventEnd.slice(0,10)>=from&&r.eventStart.slice(0,10)<=to;}
function getEvents(db,ctx,from=today(),to=addDays(30),category='all'){
 return publicRecords(db,ctx).filter(r=>r.type==='event'&&r.category==='exam'&&(category==='all'||r.category===category)&&eventRange(r,from,to)).sort((a,b)=>a.eventStart.localeCompare(b.eventStart));
}
function guidanceModel(db,ctx,input){
 if(!SITUATIONS[input.situation])throw Error('현재 상황을 선택하세요.');
 if(!validDate(input.from)||!validDate(input.to)||input.from>input.to)throw Error('결석 마지막 날은 시작일과 같거나 늦어야 해요.');
 if(input.disease&&input.disease!=="other"&&!diseaseBy(input.disease))throw Error('감염병 선택을 확인하세요.');
 const all=publicRecords(db,ctx);
 return {plan:PLANS[input.situation],showHealth:input.situation!=='question'||!!input.disease,disease:all.filter(r=>r.type==='disease'&&input.disease&&r.diseaseId===input.disease),guidelines:all.filter(r=>r.type==='guideline'&&(!r.diseaseId||r.diseaseId===input.disease)),attendance:all.filter(r=>r.type==='attendance'),assessment:all.filter(r=>r.type==='assessment'),events:getEvents(db,ctx,input.from,input.to).filter(r=>r.category==='exam')};
}
const state={mode:'student',page:'home',role:'teacher',ctx:{schoolId:'daejeon-high',grade:'',classNo:''},disease:'',diseaseSearch:'',eventCategory:'all',eventRange:'30',adminSchool:'all',adminType:'all',adminStatus:'all',adminSearch:'',guide:{situation:'',disease:'',from:today(),to:today(),missDays:'unknown',task26:'auto'},guideResult:null,checklist:new Set()};
let modalPrevious=null,toastTimer;
let studentUrls=[];
let db={schema:2,records:[],audit:[]},version=0,authenticated=false,writing=false;
let routeNumber=0,publicTag='',connectionBusy=false;
function connectionNote(text=''){
 const el=q('#storageNotice');
 el.textContent=text;el.hidden=!text;
}
async function request(path,data,headers={}){
 let r;
 try{
  r=await fetch('/api/'+path,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',
   headers:{'X-Healthcool':'1',...(data?{'Content-Type':'application/json'}:{}),...headers},
   body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000)});
 }catch{throw Error('서버에 연결할 수 없어요. 연결을 확인한 뒤 다시 시도하세요.')}
 if(r.status===304)return null;
 let payload;try{payload=await r.json()}catch{throw Error('서버 응답을 확인할 수 없어요. 새로고침하세요.')}
 if(!r.ok)throw Object.assign(Error(payload.error||'요청을 처리하지 못했어요.'),{status:r.status});
 if(path==='public')payload.tag=r.headers.get('etag');
 return payload;
}
function useAdmin(snapshot){studentUrls=snapshot.studentUrls||[];db=snapshot.db;version=snapshot.rev;authenticated=true;connectionNote()}
function clearAdmin(){
 studentUrls=[];
 db={schema:2,records:[],audit:[]};version=0;authenticated=false;publicTag='';
 state.adminSearch='';state.adminSchool=state.adminType=state.adminStatus='all';state.role='teacher';
}
function loginPage(message=''){
 closeDialog(false);clearAdmin();connectionNote();
 q('#brandLink').href='#student/home';
 q('#modeButton').textContent='학생 화면으로';
 q('#sidebar').innerHTML='';q('#context').innerHTML='';
 document.title='관리자 로그인 · 대전고등학교';
 const allowed=location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname);
 q('#view').innerHTML='<section class="signin"><h1>관리자 로그인</h1><p>대전고등학교 · Healthcool</p>'+
 (allowed?'<form id="loginForm" method="post"><div class="form-group"><label for="password">비밀번호</label><input type="password" id="password" autocomplete="current-password" required maxlength="256"></div><p id="loginError" class="loginError" role="alert">'+esc(message)+'</p><button class="btn primary" type="submit">로그인</button></form>':'<p>관리자는 서버가 실행 중인 컴퓨터의 localhost 주소 또는 학교에서 설정한 HTTPS 주소로 접속하세요.</p>')+
 '<a href="#student/home">학생 화면으로 돌아가기</a></section>';
 q('#password')?.focus();
}
function resetView(){
 const pos=scrollY,focus=document.activeElement?.id,open=$$('main details').map(x=>x.open);
 const inputs={};
 for(const item of $$('.calc26 input'))inputs[item.id]=item.value;
 render();
 $$('main details').forEach((x,i)=>{if(open[i]!==undefined)x.open=open[i]});
 for(const [id,v] of Object.entries(inputs))if(q('#'+id))q('#'+id).value=v;
 if(q('#out26'))scoreInput26();
 if(focus)document.getElementById(focus)?.focus({preventScroll:true});
 window.scrollTo(0,pos);
}
async function refreshView(first=false){
 const route=routeNumber,admin=state.mode==='admin';
 if(!first&&(document.hidden||connectionBusy||writing||admin&&!authenticated))return;
 connectionBusy=true;
 try{
  if(admin){
   const snap=await request('session');
   if(route!==routeNumber||!authenticated||writing)return;
   if(snap.rev!==version){
    if(q('.dialog')){connectionNote('다른 창에서 자료를 변경했어요. 작성 중인 내용을 복사한 뒤 새로고침하세요.');return}
    const newer=await request('admin');
    if(route!==routeNumber||writing||q('.dialog')||!authenticated)return;
    useAdmin(newer);resetView();
   }
   connectionNote();return;
  }
  const packet=await request('public',null,publicTag&&!first?{'If-None-Match':publicTag}:{});
  if(route!==routeNumber||state.mode!=='student')return;
  connectionNote();if(!packet)return;
  publicTag=packet.tag;db={schema:2,records:packet.records,audit:[]};
  if(first&&state.page==='home')render();else{resetView();if(!first)toast('학교 자료를 업데이트했어요.')}
 }catch(e){
  if(route!==routeNumber)return;
  if(admin&&(e.status===401||e.status===403))loginPage('다시 로그인하세요.');
  else connectionNote('서버 연결을 확인하세요. 최신 자료를 불러오지 못해 다시 연결하고 있어요.');
 }finally{connectionBusy=false}
}
async function routeApp(){
 const was=state.mode,hadLogin=authenticated;
 const route=++routeNumber;
 closeDialog(false);readRoute();
 if(was!==state.mode)clearHealth();
 window.scrollTo(0,0);
 if(state.mode==='admin'){
  if(!authenticated){loginPage();return}
  render();refreshView();return;
 }
 if(hadLogin){
  clearAdmin();render();
  try{await request('logout',{})}catch{toast('서버에서 로그아웃을 확인하지 못했어요. 공용 PC라면 브라우저를 종료하세요.')}
  if(route!==routeNumber)return;
 }
 render();
 if(!publicTag)await refreshView(true);else refreshView();
}
async function writeServer(action,extra={}){
 if(!authenticated||state.mode!=='admin')throw Error('관리자 로그인이 필요합니다.');
 if(writing)throw Error('처리 중입니다.');
 const route=routeNumber;
 writing=true;
 try{
  const snap=await request(action==='reset'?'reset':'action',{rev:version,action,role:state.role,...extra});
  if(route!==routeNumber||!authenticated)throw Error('화면이 바뀌었어요. 저장 결과를 다시 확인하세요.');
  useAdmin(snap);return snap.id;
 }catch(e){
  if(e.status===401&&(action!=='reset'||e.message.includes('관리자 비밀번호')))loginPage('로그인 시간이 지났어요. 다시 로그인하세요.');
  if(e.status===409)connectionNote(e.message);
  throw e;
 }finally{writing=false}
}
document.addEventListener('submit',async e=>{
 const f=e.target;
 if(!['loginForm','passwordForm','resetForm'].includes(f.id))return;
 e.preventDefault();
 const submit=f.querySelector('[type="submit"]');
 if(submit.disabled)return;submit.disabled=true;
 const route=routeNumber;
 try{
  if(f.id==='loginForm'){
   const result=await request('login',{password:q('#password').value});
   if(route!==routeNumber){await request('logout',{});return}
   useAdmin(result);render();q('#main').focus({preventScroll:true});
  }else if(f.id==='passwordForm'){
   if(q('#nextPw').value!==q('#confirmPw').value)throw Error('새 비밀번호가 서로 달라요.');
   await request('password',{password:q('#oldPw').value,next:q('#nextPw').value});
   loginPage('변경한 비밀번호로 다시 로그인하세요.');
  }else{
   await writeServer('reset',{password:q('#resetPass').value});
   closeDialog(false);render();toast('서버 자료를 초기화했어요.');
  }
 }catch(err){
  if(f.id==='loginForm'&&q('#loginError')){q('#loginError').textContent=err.message;q('#password').select()}
  else if(q('.dialog'))modalError(err.message);else toast(err.message);
 }finally{submit.disabled=false}
});
function passwordDialog(){
 openDialog('관리자 비밀번호 변경','<form class="stack" id="passwordForm" method="post">'+
  field('oldPw','현재 비밀번호',input('oldPw','','password','required autocomplete="current-password"'))+
  field('nextPw','새 비밀번호 · 12자 이상',input('nextPw','','password','required minlength="12" maxlength="256" autocomplete="new-password"'))+
  field('confirmPw','새 비밀번호 확인',input('confirmPw','','password','required autocomplete="new-password"'))+
  '<button class="btn primary" type="submit">변경하고 로그아웃</button></form>');
}
function clearDialog(){
 openDialog('서버 자료 초기화','<form id="resetForm" method="post"><div class="notice warn">전체 기기에 적용됩니다. 작성한 자료와 변경 이력을 삭제하고 처음 자료만 남깁니다.</div>'+
 field('resetPass','관리자 비밀번호',input('resetPass','','password','required autocomplete="current-password"'))+
 '<div class="actions"><button type="submit" class="btn danger">초기화 확정</button>'+button('close-modal','취소')+'</div></form>');
}

function toast(msg){const el=q('#live');el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,4200);}
function opt(value,label,current){return '<option value="'+esc(value)+'"'+(String(value)===String(current)?' selected':'')+'>'+esc(label)+'</option>';}
const options=(obj,current)=>Object.entries(obj).map(([k,v])=>opt(k,v,current)).join('');
const numeric=(n,current,placeholder)=>opt('',placeholder,current)+Array.from({length:n},(_,i)=>opt(i+1,(i+1)+(placeholder.includes('반')?'반':'학년'),current)).join('');
const schoolOpts=(current,blank='학교 미선택')=>opt('',blank,current)+SCHOOLS.map(s=>opt(s.id,s.name,current)).join('');
const diseaseOpts=(current,blank='모름 / 해당 없음')=>opt('',blank,current)+DISEASES.map(d=>opt(d.id,d.name,current)).join('');
const typeTag=r=>'<span class="tag neutral">'+esc(TYPES[r.type]||r.type)+'</span>';
function statusTag(r){const a=availability(r);const label=a==='expired'?'재검토·기간 만료':a==='future'?'적용 예정':STATUSES[r.status]||r.status;return '<span class="tag '+(a==='expired'||r.status==='pending'?'warn':r.status==='rejected'?'danger':r.status==='published'?'':'neutral')+'">'+esc(label)+'</span>';}
const empty=t=>'<div class="empty">'+esc(t)+'</div>';
const header=(title,desc,action='')=>'<div class="header"><div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'+action+'</div>';
const section=(title,link='',label='전체 보기')=>'<div class="section-title"><h2>'+esc(title)+'</h2>'+(link?'<a href="'+esc(link)+'">'+esc(label)+' →</a>':'')+'</div>';
const linkBtn=(href,text,primary=false)=>'<a class="btn '+(primary?'primary':'')+'" href="'+esc(href)+'">'+esc(text)+'</a>';
const button=(action,text,extra='',cls='')=>'<button type="button" class="btn '+cls+'" data-action="'+esc(action)+'" '+extra+'>'+esc(text)+'</button>';
function scopeLine(r){const school=r.schoolId==='common'?'공통':schoolBy(r.schoolId)?.name||'학교';return school+' · '+labelScope(r)+(r.course?' · '+r.course:'');}
function bodyHtml(r){
 if(r.type!=='disease')return esc(r.body);
 return r.body.split('\n').map(line=>{const [label,...rest]=line.split('｜');return rest.length?'<div class="fact"><b>'+esc(label)+'</b><span>'+esc(rest.join('｜'))+'</span></div>':esc(line)}).join('');
}
function recordCard(r,detail=true){
 const url=safeUrl(r.sourceUrl);
 return '<article class="record">'+(r.type==='disease'?'':'<h3>'+esc(r.title)+'</h3>')+'<div class="record-body">'+bodyHtml(r)+'</div><div class="meta">'+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.source)+' ↗</a>':esc(r.source))+' · '+esc(formatDate(r.publishedDate))+'</div></article>';
}
const recordStack=(rs,message)=>rs.length?'<div class="stack">'+rs.map(r=>recordCard(r)).join('')+'</div>':empty(message);
function eventCard(r){
 const d=r.eventStart.slice(0,10).split('-');
 return '<article class="event-item"><div class="event-date"><span>'+Number(d[1])+'월</span><b>'+Number(d[2])+'</b></div><div><span class="tag">'+esc(CATEGORIES[r.category]||'일정')+'</span><h3>'+esc(r.title)+'</h3><p>'+esc(formatDT(r.eventStart))+' ~ '+esc(formatDT(r.eventEnd))+'</p><p>'+esc(labelScope(r)+(r.course?' · '+r.course:'')+(r.location?' · '+r.location:''))+'</p><p class="record-body">'+bodyHtml(r)+'</p><details><summary class="tiny muted">자료 출처·적용 정보</summary><div class="meta">'+esc(r.source)+' · '+esc(formatDate(r.publishedDate))+' · 버전 '+esc(r.rev)+(safeUrl(r.sourceUrl)?' · <a href="'+esc(safeUrl(r.sourceUrl))+'" target="_blank" rel="noopener noreferrer">원문 ↗</a>':'')+'</div></details></div></article>';
}
const eventStack=(rs,msg)=>rs.length?'<div class="stack">'+rs.map(eventCard).join('')+'</div>':empty(msg);
const studentNav=[['home','⌂','오늘의 안내'],['guide','✚','상황별 안내'],['diseases','⊕','감염병 정보'],['events','▦','지필평가 일정'],['rules','▤','출결·평가']];
const adminNav=[['dashboard','▦','운영 대시보드'],['content','▤','통합 자료 관리'],['review','✓','검수 및 승인'],['audit','◷','변경 이력'],['settings','⚙','설정']];
function readRoute(){
 const [mode,page]=(location.hash.replace(/^#/,'')||'student/home').split('/');
 if(mode==='admin'&&adminNav.some(x=>x[0]===page)){state.mode='admin';state.page=page;}
 else{state.mode='student';state.page=studentNav.some(x=>x[0]===page)||page==='policy'?page:'home';}
}
function goto(mode,page){const hash='#'+mode+'/'+page;if(location.hash!==hash)location.hash=hash;else{readRoute();render();}}
function renderSidebar(){
 const nav=state.mode==='admin'?adminNav:studentNav;
 q('#sidebar').innerHTML='<div class="side-label">'+(state.mode==='admin'?'ADMIN WORKSPACE':'STUDENT GUIDE')+'</div><nav class="nav" aria-label="'+(state.mode==='admin'?'관리자':'학생')+' 메뉴">'+nav.map(([id,icon,label])=>'<a href="#'+state.mode+'/'+id+'"'+(state.page===id?' aria-current="page"':'')+'><span class="nav-icon" aria-hidden="true">'+icon+'</span>'+esc(label)+'</a>').join('')+'</nav>';
 q('#modeButton').textContent=state.mode==='admin'?'로그아웃':'관리자';
 q('#brandLink').href=state.mode==='admin'?'#admin/dashboard':'#student/home';
}
function renderContext(){
 const s=schoolBy(state.ctx.schoolId);
 if(state.mode==='admin'){
 q('#context').innerHTML='<div class="context"><div><div class="context-title">대전고등학교 · 관리자</div></div><div class="context-controls"><label for="role">역할<select class="select" id="role">'+opt('editor','자료 작성자',state.role)+opt('teacher','검수 담당자',state.role)+'</select></label></div></div>';
 return;
 }
 q('#context').innerHTML='<div class="context"><div><div class="context-title">대전고등학교</div></div><div class="context-controls"><label for="grade"><select aria-label="학년 선택" class="select" id="grade">'+numeric(s?.levels||3,state.ctx.grade,'학년 선택')+'</select></label></div></div>';
}
function contactCard(){
 const s=schoolBy(state.ctx.schoolId);
 const contacts=publicRecords(db,state.ctx).filter(r=>r.type==='contact');
 return '<div class="card"><h2>문의처</h2>'+(contacts.length?recordStack(contacts):'<p>출결·서류는 담임 선생님, 건강 상담은 보건실, 시험은 교과 선생님께 문의하세요.</p>')+'</div>';
}
function home(){
 const es=getEvents(db,state.ctx,today(),addDays(7));
 const rs=publicRecords(db,state.ctx).filter(r=>['guideline','attendance','assessment'].includes(r.type)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
 const features=[['diseases','감염병 정보','증상과 학교 복귀 기준','M12 2v20M2 12h20M5 5l14 14M5 19L19 5'],['events','지필평가 일정','시험 날짜와 시간표','M3 6h18v15H3zM3 10h18M7 3v5M17 3v5M8 15h3'],['rules','출결·평가 안내','결석신고서와 인정점 계산','M5 3h10l4 4v14H5zM9 11h6M9 15h5']];
 return `<section class="hero"><div class="copy"><h1>아파서 학교를 쉬어야 할 때</h1><p>결석할 때 필요한 서류와<br>시험 일정을 확인하세요.</p>${linkBtn('#student/guide','상황별 안내　→',true)}</div><svg class="campus" viewBox="0 0 620 330" aria-hidden="true"><defs><g id="tree"><path d="M-44-64C-69-116-25-187 4-177C43-178 76-62 27-49Q-13-31-44-64"/><path d="M0-177Q-35-90-11-44C-76-53-50-176 0-177" fill="#fff" opacity=".16"/><path stroke="#345466" stroke-width="5" fill="none" d="M0 0v-122M0-68l27-32M0-84l-19-21"/></g></defs>
<circle cx="485" cy="86" r="43" fill="#ffcf62"/><path fill="#fff" d="M60 126q1-14 20-15q8-38 45-23q19-2 24 20q25-4 31 18ZM384 103q1-12 17-11q9-28 33-13q17-5 25 10q21-2 28 14Z"/>
<path fill="none" stroke="#345678" stroke-width="2.5" stroke-linecap="round" d="M184 58q11 0 15 8q5-9 16-10M225 35q8 0 12 6q5-7 11-7M562 100q7-1 11 5q3-7 12-8"/>
<path fill="#b1d6c7" d="M0 330Q60 158 225 214T620 145V330Z"/>
<path fill="#fff2d3" d="M136 151H580V330H136Z"/><path fill="#eac697" d="M136 151H580V164H136Z"/><path fill="#375785" d="M126 142H590V155H126Z"/><g transform="translate(155 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(155 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(155 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(202 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(202 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(202 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(249 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(249 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(249 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(391 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(391 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(391 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(438 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(438 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(438 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(485 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(485 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(485 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(532 173)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(532 221)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g><g transform="translate(532 269)"><path fill="#779ac0" d="M0 0h32v29H0z"/><path fill="#afcfe2" d="M0 0h32L0 25Z"/><path stroke="#fff9e6" stroke-width="2" d="M16 0v29M0 9h32"/><path stroke="#d9b996" stroke-width="3" d="M-3 30h38"/></g>
<path stroke="#405c80" stroke-width="3" d="M335 105V37"/><path fill="#f27550" d="M336 38q16-10 42 1v24q-21-10-42-1Z"/>
<path fill="#cb6545" d="M293 330V128L335 94L377 128V330Z"/><path fill="#ef9166" d="M301 330V128L335 94L369 128V330Z"/>
<path stroke="#2d4c77" fill="none" stroke-width="10" d="M282 134L335 90L388 134"/>
<circle cx="335" cy="154" r="24" fill="#fff9eb" stroke="#375785" stroke-width="4"/><path stroke="#375785" stroke-width="3" d="M335 138v16l11 6"/>
<path fill="#345678" d="M310 330V249H360V330Z"/><path stroke="#99c1d6" stroke-width="17" d="M324 263v37M346 263v37"/>
<path fill="#fff4db" d="M280 234h110v15H280Z"/><path stroke="#fff4db" stroke-width="7" d="M319 195v22M335 195v22M351 195v22"/>
<use href="#tree" transform="translate(36 327) scale(0.44)" fill="#8cc29b"/><use href="#tree" transform="translate(99 327) scale(0.95)" fill="#519981"/><use href="#tree" transform="translate(163 327) scale(0.69)" fill="#8abd72"/><use href="#tree" transform="translate(208 327) scale(0.4)" fill="#388470"/><use href="#tree" transform="translate(476 327) scale(0.56)" fill="#7ab575"/><use href="#tree" transform="translate(547 327) scale(1.12)" fill="#438c79"/><use href="#tree" transform="translate(610 327) scale(0.81)" fill="#91bf76"/><path fill="#71aa65" d="M0 330q12-35 53-25q26-39 65-8q39-10 50 14q35-34 66-4q46-4 50 23Zm390 0q15-39 55-22q26-31 62-15q21 5 28 19q36-44 85-19v37Z"/></svg></section>
 <div class="overview"><div>${section('다가오는 지필평가','#student/events','전체 일정')}
 ${es.length?es.map(r=>`<details class="exam"><summary><b>${+r.eventStart.slice(5,7)}월 ${+r.eventStart.slice(8,10)}일</b><span>${esc(r.title)}<small>${esc(labelScope(r))} · ${esc(r.eventStart.slice(11,16))}</small></span></summary>${eventCard(r)}</details>`).join(''):empty('앞으로 7일간 등록된 시험이 없습니다.')}
 ${state.ctx.grade?'':'<p class="fine">학년을 선택하면 학년별 일정도 볼 수 있어요.</p>'}</div>
 <div>${section('바로가기')}${features.map(([id,t,d,path])=>`<a class="quick" href="#student/${id}"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${id==='diseases'?'<circle cx="12" cy="12" r="7"/>':''}<path d="${path}"/></svg><span>${t}<small>${d}</small></span></a>`).join('')}</div></div>
 ${rs.length?section('최근 학교 안내','#student/rules','전체 안내')+'<div class="card">'+recordStack(rs.slice(0,2))+'</div>':''}`;
}
// 대전고등학교 2026학년도. 학교알리미 4-가의 공개 파일 번호는 학기별로 다르다.
const hwp26=(batch,num)=>'https://www.schoolinfo.go.kr/servlets/EiFileDownLoad.do?SHL_IDF_CD=cbbfc3a8-0eba-47a2-aff3-346149af2469&JG_BURYU_CD=JG040&JG_HANGMOK_CD=14&JG_GUBUN=1&JG_YEAR=2026&JG_CHASU='+batch+'&USE_YN=Y&FILE_SEQ='+num;
const djFile=(menu,key)=>'https://djhs.djsch.kr/boardCnts/fileDown.do?m='+menu+'&s=daejeon&fileSeq='+key;
const calendar26=m=>'https://djhs.djsch.kr/schedule/list.do?s=daejeon&schdYear=2026&schdMonth='+m;
const kdPage=(id,p)=>'https://www.kdca.go.kr/bbs/kdca/55/'+id+'/download.do#page='+p;
const refs26={
 rules:['대전고 학업성적관리규정 제18조 · 12월 개정본 HWP',hwp26(1,11)],
 old:['대전고 3월 시행본 HWP',hwp26(3,3)],
 school:['학교알리미 · 대전고 4-가','https://www.schoolinfo.go.kr/ei/ss/Pneiss_b01_s0.do?GS_CD=S060000174'],
 forms:['대전고 출결 양식 · HWP 및 PDF','https://djhs.djsch.kr/boardCnts/view.do?action=view&boardID=41828&boardSeq=9710324&lev=0&m=0201'],
 sick:['질병 결석신고서 PDF',djFile('0201','768da1c6e3433c4b5355bead216f3bef')],
 yes:['인정 결석신고서 PDF',djFile('0201','7ab24af7b5e14cda4337086fadf4ac7b')],
 ministry:['교육부 · 고등학교 기재요령','https://star.moe.go.kr/web/contents/m21100.do?schYr=2026'],
 attend:['교육부 · 출석인정 기준','https://star.moe.go.kr/afile/fileDownload/HtLmn?menuName=m21100&bdId=107752#page=54'],
 docs:['교육부 · 질병결석 증빙','https://star.moe.go.kr/web/contents/m30103.do?id=114184&schM=view'],
 deadline:['교육부 · 기한 계산','https://star.moe.go.kr/web/contents/m30103.do?id=116004&schM=view'],
 infection:['교육부 · 감염병 증빙','https://star.moe.go.kr/web/contents/m30103.do?id=111991&schM=view'],
 law:['학교보건법 시행령 제22조','https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%ED%95%99%EA%B5%90%EB%B3%B4%EA%B1%B4%EB%B2%95%EC%8B%9C%ED%96%89%EB%A0%B9/%EC%A0%9C22%EC%A1%B0'],
 region:['대전교육청 시행지침 제17조 PDF','https://www.dje.go.kr/boardCnts/fileDown.do?m=031401&s=dje&fileSeq=b49a757cfd7a7595a68ac9de8b5b17ea#page=17'],
 office:['대전교육청 · 지침 게시물','https://www.dje.go.kr/boardCnts/view.do?boardID=10395&boardSeq=3346594&lev=0&searchType=S&statusYN=W&page=1&s=dje&m=031401&opType=N&prntBoardID=0&prntBoardSeq=0&prntLev=0'],
 directive:['교육부훈령 제555호','https://www.law.go.kr/admRulInfoP.do?admRulSeq=2100000274694&chrClsCd=010202&urlMode=admRulRvsInfoR'],
 list:['질병관리청 · 법정감염병 목록','https://dportal.kdca.go.kr/pot/ii/sttyInftnsds/sttyInftnsds.do?icdCd=ND0405'],
 eye:['질병관리청 · 안과 감염병 분류','https://kdca.go.kr/bbs/kdca/55/307100/download.do#page=52'],
 april:['중간고사 시간표 PDF',djFile('0203','028ff31cdcc7d4caebaf0251e6265274')],
 june:['6월 학사일정',calendar26('06')],july:['7월 학사일정',calendar26('07')],oct:['10월 학사일정',calendar26('10')],
 dec:['기말고사 시간표 PDF',djFile('0203','bc5b588de21f67bd5332540f93c4ce40')]
};
const out26=(txt,url)=>'<a class="ref26" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(txt)+' ↗</a>';
const cite26=(...ids)=>'<div class="cite26">'+ids.map(k=>out26(...refs26[k])).join('')+'</div>';
const file26=k=>'<a class="btn small" target="_blank" rel="noopener noreferrer" href="'+esc(refs26[k][1])+'">'+refs26[k][0]+' ↓</a>';
const back26={
 flu:['해열제를 쓰지 않고 열이 내린 뒤 최소 24시간은 집에서 쉬세요. 해열제를 썼다면 마지막 투약 시점부터 48시간까지 경과를 살펴보세요.','인플루엔자',kdPage(310104,24)],
 covid:['기침·발열·두통 등 주요 증상이 나아진 뒤 24시간까지 격리를 권고해요. 증상이 심하거나 면역이 약하면 의료진과 기간을 정하세요.','코로나19','https://kdca.go.kr/bbs/kdca/55/309273/download.do#page=28'],
 norovirus:['구토와 설사 등 증상이 모두 사라진 뒤에도 48시간 동안 학교 등 단체생활을 피하세요.','수인성·식품매개감염병',kdPage(304362,398)],
 varicella:['발진이 시작된 뒤 최소 5일이 지나고 모든 물집에 딱지가 생길 때까지 쉬세요. 접종 후 감염돼 딱지가 생기지 않으면 새 발진이 24시간 동안 없는지 확인하세요.','수두',kdPage(307666,74)],
 measles:['발진이 시작된 날을 0일로 보고 4일째까지 등교를 중지해요. 면역이 약하면 격리 기간이 늘어날 수 있어요.','홍역',kdPage(307666,93)],
 mumps:['귀밑 침샘이 붓기 시작한 날을 0일로 보고 5일째까지 격리해요.','유행성이하선염',kdPage(307666,125)],
 hfmd:['열이 없고 물집이 마른 뒤 복귀해요. 몸 상태가 좋지 않다면 더 쉬어야 할지 의료진과 상의하세요.','수족구병',kdPage(305086,30)],
 scarlet:['적절한 항생제 치료를 시작한 뒤 최소 24시간 동안 등교를 중지해요.','성홍열',kdPage(306134,116)],
 pertussis:['적절한 항생제 치료를 시작한 뒤 5일이 지나야 해요. 치료받지 않았다면 최소 3주 이상, 기침이 멎을 때까지 격리하고 의료진에게 복귀 시점을 확인하세요.','백일해',kdPage(307666,19)],
 kerato:['유행성각결막염은 비법정 감염병이에요. 안과에서 전염 가능 기간을 확인하고, 학교가 정한 등교중지 기간을 따르세요.','유행각결막염','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5270']
};
function return26(id){
 const b=back26[id];
 if(!b)return '';
 return `<div class="return26"><h3>${esc(diseaseBy(id).name)} · 복귀 기준</h3><p>${b[0]}</p><p>${id==='kerato'?'교내 확산을 막기 위해 학교장이 필요하다고 인정한 기간은 출석인정 대상이에요.':'이 병 때문에 학교에 못 간 날은 출석인정 대상이에요. 학교에 증빙을 내고 인정 기간을 확인하세요.'}</p>
 <div class="cite26">${out26('질병관리청 · '+b[1],b[2])}${out26(...refs26[id==='kerato'?'eye':'list'])}${out26(...refs26.attend)}</div></div>`;
}
const periods26=[
 ['1학기 중간고사','123',['04-24','04-27','04-28','04-29','04-30'],['april']],
 ['1학기 기말고사','123',['06-29','06-30','07-01','07-02','07-03'],['june','july']],
 ['2학기 중간고사','12',['10-12','10-13','10-14','10-15','10-16'],['oct']],
 ['2학기 기말고사','3',['10-12','10-13','10-14','10-15','10-16'],['oct']],
 ['2학기 기말고사','12',['12-14','12-15','12-16','12-17','12-18'],['dec']]
];
function exams26(from='2026-03-01',to='2027-02-28'){
 const grade=state.ctx.grade;
 const lines=periods26.map(([title,grades,days,src])=>{
 if(grade&&!grades.includes(String(grade)))return '';
 const matches=days.filter(d=>'2026-'+d>=from&&'2026-'+d<=to);
 if(!matches.length)return '';
 return `<div class="exam26"><b>${grades==='123'?'전 학년':grades.split('').join('·')+'학년'} · ${title}</b><span>${matches.map(d=>d.replace('-','.')).join(' / ')}</span>${cite26(...src)}</div>`;
 }).join('');
 return lines?'<div class="calendar26">'+lines+'</div>':'';
}
function source26(){
 return `<details class="fold26"><summary>적용 학년도와 개정 이력</summary><p>2026학년도 · 2026년 12월 28일 확인</p>
 <p><b>대전고</b> 3월 1일 시행본과 12월 14일 시행본의 인정점 규정(제18조)은 같아요. 12월 개정본은 학교알리미 공시 4-가의 4월 항목에 있는 ‘14조 개정’ 파일이에요.</p>${cite26('rules','old','school')}
 <p><b>대전광역시교육청</b> 2026년 3월 1일 시행 고등학교 학업성적관리시행지침 제17조를 확인했어요.</p>${cite26('region','office')}
 <p><b>교육부</b> 2026년 2월 12일 개정된 훈령 제555호와 2026학년도 고등학교 기재요령을 적용했어요.</p>${cite26('directive','ministry')}</details>`;
}
function papers26(){
 return `<div class="two26">
 <article><h3>출석인정결석</h3><p>법정 감염병 때문에 학교에 못 갔거나 학교장이 등교를 중지한 기간은 출석으로 인정해요. 비법정 감염병도 학교장이 교내 확산 방지를 위해 필요하다고 인정하면 해당돼요.</p>
 <p><b>대전고 인정 양식</b>에 사유와 기간을 적고, 병명과 해당 날짜를 확인할 수 있는 자료를 준비하세요. 진료확인서·진단서·소견서·처방전 등이 양식에 있어요.</p>
 <p>담임 확인란에 문자 메시지도 있어요. 문자만으로 가능한지, 제출일은 언제인지 담임 선생님께 확인하세요.</p>${file26('yes')}${cite26('attend','infection','law')}</article>
 <article><h3>질병결석</h3><p>일반 질병으로 수업에 빠지면 질병결석 일수에 들어가요. 결석 시작일부터 <b>5일 이내</b>에 신고서와 증빙을 내고 학교장 승인을 받아야 해요.</p>
 <p><b>대전고 기준</b> 월 3일 이상 또는 연속 3일 이상이면 진료확인서·진단서·소견서 등 의료 증빙이 필요해요. 상습적이지 않은 2일 이내 결석은 처방전이나 담임교사 확인서도 가능해요.</p>
 <p>주말·공휴일 계산은 학교에 확인하세요. 부득이한 경우 학교장이 기한을 따로 정할 수 있어요.</p>${file26('sick')}${cite26('docs','deadline')}</article></div>
 <div class="note26"><b>신고서 작성</b> 학생과 보호자가 함께 서명하고, 서명할 때는 이름을 정자로 적으세요. 증빙은 뒤에 붙이세요. 지각·조퇴·결과는 별도 양식을 써요. ${out26(...refs26.forms)}</div>`;
}
function sequence26(){
 return `<ol class="steps26"><li><b>학교에 알리기</b>담임 선생님께 진단일과 결석 예정일을 알리고, 시험과 겹치면 응시 방법을 먼저 물어보세요.</li><li><b>진료 자료 챙기기</b>병명과 진료일, 등교를 쉬어야 할 기간이 기록됐는지 확인하세요.</li><li><b>서류 제출하기</b>인정·질병 중 맞는 양식을 고르고 복귀 전에 제출기한이 지나지 않도록 확인하세요.</li><li><b>학교로 돌아가기</b>의료진의 안내와 학교의 등교중지 기간을 확인한 뒤 밀린 수행평가 날짜를 정하세요.</li></ol>${cite26('law','forms','docs','rules')}`;
}
function score26(){
 return `<div class="rates26"><div><strong>100%</strong><b>감염병 등 인정 결시</b><p>법정 감염병으로 시험에 못 갔거나 학교장이 인정한 비법정 감염병, 학교보건법상 등교중지 등으로 결시한 경우</p></div>
 <div><strong>80%</strong><b>일반 질병 결시</b><p>질병으로 시험을 치르지 못하고 정해진 증빙을 제출해 학교장의 승인을 받은 경우</p></div></div>
 <p><b>정기시험 때 아프면</b> 결시한 날의 진료확인서를 챙기세요. 대전고는 질병 결시 증빙으로 병명·진료기간이 적힌 진단서나 의사 의견서를 첨부한 결석신고서, 또는 시험 당일 진료확인서를 명시해요. 결시일부터 5일 이내 제출하고 학교장 승인을 받아야 해요.</p>
 ${cite26('rules','region')}
 <details class="fold26"><summary>평소 결석과 시험 결시의 서류 차이</summary><p>대전교육청 제17조는 상습적이지 않은 2일 이내 질병결석에 학부모 의견서·처방전 등도 예로 들어요. 대전고 제18조 제4항은 정기고사 당일 진료확인서를 명시하므로 짧은 결석이라도 처방전만 준비하지 않도록 하세요.</p>
 <p>감염병으로 출석인정을 신청할 때는 증빙과 기한을 학교에 따로 확인하세요. 분리시험실 운영 여부는 시험별 공지를 확인하세요.</p>${cite26('region','rules','yes')}</details>
 <details class="fold26" id="math26"><summary>인정점 계산하기</summary>
 <p>100%는 환산한 점수 전체를 인정한다는 뜻이에요. 기준 시험과 결시한 시험의 같은 과목 평균을 사용해요.</p>
 <div class="eq26">내 기준 시험 점수 × (결시 시험 평균 ÷ 기준 시험 평균) × 인정 비율</div>
 <p>규정 예시대로 75점 × (65.4 ÷ 70.5) × 80%를 계산하면 약 55.66점이에요.</p>
 <div class="calc26">${[['base26','내 기준 시험 점수','75'],['avg26','기준 시험 과목 평균','70.5'],['miss26','결시 시험 과목 평균','65.4']].map(([id,label,ph])=>`<label for="${id}">${label}<input class="input" type="number" id="${id}" inputmode="decimal" min="0" max="100" step="any" placeholder="예) ${ph}" autocomplete="off"></label>`).join('')}</div>
 <output class="note26" id="out26" aria-live="polite">세 값을 입력하면 두 비율로 계산해요.</output>
 <p class="tiny">100점 만점 기준 예상값이에요. 만점을 넘으면 100점으로 제한하고 소수 둘째 자리까지 표시해요.</p>${cite26('rules')}</details>
 <details class="fold26"><summary>기준 시험 점수가 없다면</summary><p>응시한 기준 시험이 없으면 아래 순서에서 처음으로 쓸 수 있는 점수에 인정 비율을 적용해요. 시험을 한 번만 보는 과목도 같아요.</p>
 <ol><li>지난 학기 같은 과목의 중간·기말 평균</li><li>이번 학기 같은 교과의 중간·기말 평균</li><li>지난 학기 같은 교과의 중간·기말 평균</li><li>이번 시험에서 응시한 다른 과목의 평균</li><li>이번 시험에서 결시한 과목의 전체 평균</li></ol>
 <p>지난 학기는 같은 학년 안에서만 봐요. 같은 교과에 여러 과목이 있으면 과목 평균을 사용하고, 이미 받은 인정점은 다른 인정점의 기준으로 쓰지 않아요.</p>${cite26('rules')}</details>`;
}
function scoreInput26(){
 const [mine,avg,miss]=['base26','avg26','miss26'].map(k=>q('#'+k).valueAsNumber);
 const pts=rate=>Math.min(100,mine*(miss/avg)*rate).toFixed(2);
 q('#out26').textContent=[mine,avg,miss].some(Number.isNaN)?'세 값을 입력하면 두 비율로 계산해요.':[mine,avg,miss].some(x=>x<0||x>100)||avg<=0?'0~100 사이로 입력하세요. 기준 시험 평균은 0보다 커야 해요.':'100% 적용 시 '+pts(1)+'점 · 80% 적용 시 '+pts(.8)+'점';
}
function performance26(){
 const gr=Number(state.ctx.grade);
 const grades=gr?[gr]:[1,2,3];
 const example=['독서와 작문','공통국어2','독서와 작문','심화 국어'][gr||0];
 return `<p>교과 선생님께 놓친 평가와 복귀 예정일을 알리고 <b>별도 응시 날짜</b>를 먼저 확인하세요. 과목별 평가계획에서 ‘결시자’ 또는 ‘장기간 결석’을 찾으면 돼요.</p>
 <p>예를 들어 ${gr||2}학년 2학기 <b>${example}</b>은 결석으로 참여하지 못하면 복귀 후 따로 평가해요. 장기 미인정 결석은 제외해요. 질병으로 오래 결석해 응시할 수 없으면 해당 영역의 기본점수를 부여해요.</p>
 <div class="subjects26">${grades.map(i=>`<div><b>${i}학년</b> ${out26('1학기 계획 HWP',hwp26(1,[10,8,9][i-1]))} ${out26('2학기 계획 HWP',hwp26(3,i-1))}</div>`).join('')}</div>
 <p class="tiny">대전고 제9조 · 과목별 평가계획에서 결시자 처리 기준을 정해요.</p>${cite26('school','rules')}`;
}
const block26=(title,body)=>`<section class="box26"><h2>${title}</h2>${body}</section>`;
function extras26(records){
 return records.length?block26('학교 추가 안내',recordStack(records)):''; 
}
function rulesPage(){
 const rs=publicRecords(db,state.ctx).filter(r=>['guideline','attendance','assessment'].includes(r.type));
 return `<div class="page26">${header('출결·평가 안내','',linkBtn('#student/guide','내 상황 확인하기 →',true))}
 <div class="year26">2026학년도 · 12월 14일 개정 기준</div>
 ${block26('결석신고서와 증빙서류',papers26())}
 ${block26('지필평가를 놓쳤을 때',score26())}
 ${block26('수행평가를 놓쳤을 때',performance26())}
 ${block26('확진부터 학교 복귀까지',sequence26()+linkBtn('#student/diseases','감염병별 복귀 기준 보기'))}
 ${extras26(rs)}${contactCard()}${source26()}</div>`;
}
function guide(){
 const g=state.guide;
 return `<div class="page26">${header('내 상황에 맞는 안내','')}
 <form id="guideForm" class="card" autocomplete="off"><div class="form-grid">
 <div class="form-group"><label for="situation">현재 상황</label><select id="situation" name="situation" required>${opt('','상황을 선택하세요',g.situation)+options(SITUATIONS,g.situation)}</select></div>
 <div class="form-group"><label for="guideDisease">감염병 선택</label><select id="guideDisease" name="disease">${diseaseOpts(g.disease)+opt('other','기타 · 목록에 없는 감염병',g.disease)}</select></div>
 <div class="form-group"><label for="from">결석 시작일</label><input id="from" name="from" type="date" required value="${esc(g.from)}"></div>
 <div class="form-group"><label for="to">결석 마지막 날</label><input id="to" name="to" type="date" required value="${esc(g.to)}"></div>
 <div class="form-group"><label for="missDays">일반 질병결석 일수 <span class="tiny muted">수업일 기준</span></label><select name="missDays" id="missDays">${options({unknown:'아직 몰라요',short:'1~2일 · 월 누적 2일 이내',long:'연속 3일 이상 또는 월 누적 3일 이상'},g.missDays)}</select></div>
 <div class="form-group"><label for="task26">놓친 평가 또는 예정된 평가</label><select name="task26" id="task26">${options({auto:'등록된 시험일과 비교',exam:'지필평가',work:'수행평가',both:'지필평가와 수행평가',none:'해당 없음'},g.task26)}</select></div>
 </div><div class="actions"><button type="submit" class="btn primary">안내 보기</button>${button('clear-guide','입력 지우기')}</div></form>
 ${state.guideResult?guidanceResult():''}</div>`;
}
function guidanceResult(){
 const g=state.guide,m=guidanceModel(db,state.ctx,g),id=g.disease,known=!!back26[id];
 const diagnosed=g.situation==='diagnosed',grade=state.ctx.grade;
 const days=Math.round((Date.parse(g.to)-Date.parse(g.from))/86400000)+1;
 const yearOK=g.from>='2026-03-01'&&g.to<='2027-02-28';
 const dates=exams26(g.from,g.to);
 const overlap=!!dates||m.events.length>0;
 const exam=g.task26==='exam'||g.task26==='both'||(g.task26==='auto'&&overlap);
 const work=g.task26==='work'||g.task26==='both';
 const name=known?diseaseBy(id).name:id==='other'?'기타':'';
 const focus=diagnosed&&known&&id!=='kerato';
 const first=focus?'출석인정결석 서류를 먼저 확인하세요':g.situation==='contact'?'접촉 날짜와 학교의 등교 안내를 확인하세요':diagnosed?'학교가 인정하는 결석 사유와 기간을 확인하세요':'결석 사유에 맞는 서류를 준비하세요';
 const examAdvice=id==='kerato'?'교내 확산 방지를 위해 학교장이 필요하다고 인정한 결시는 환산 점수의 100%를 적용해요. 일반 질병 결시라면 당일 진료확인서를 준비하세요.':focus?'법정 감염병으로 결시가 인정되면 환산 점수의 100%를 적용해요.':'일반 질병으로 결시하면 시험 당일 진료확인서를 챙기세요. 승인되면 환산 점수의 80%를 적용해요.';
 const short='상습적이지 않고 연속·월 누적 모두 2일 이내라면 처방전이나 담임교사 확인서도 가능해요.';
 const long='월 3일 이상 또는 연속 3일 이상이면 진료확인서·진단서·소견서 등 의료 증빙이 필요해요.';
 const dayNote=g.missDays==='long'?long:g.missDays==='short'?short:days<=2?short+' 이번 달 다른 질병결석까지 합해 3일 이상이면 의료 증빙이 필요해요.':'휴일을 제외한 실제 수업일을 세세요. '+long+' '+short;
 const sickText=`<p><b>일반 질병결석</b> · ${dayNote} 결석 시작일부터 5일 이내에 신고서와 증빙을 제출해 학교장 승인을 받으세요. 휴일 계산은 담임 선생님께 확인하세요.</p>${file26('sick')}${cite26('docs','deadline')}`;
 const recognized=`<p><b>출석인정결석</b> · 법정 감염병으로 못 나온 날이나 학교가 등교중지를 명한 기간은 출석인정 대상이에요. 인정 양식에 결석 사유와 날짜를 적고 병명·기간을 확인할 자료를 붙이세요. 제출일은 담임 선생님께 확인하세요.</p>${file26('yes')}${cite26('attend','infection','law')}`;
 const sign=`<div class="note26">학생과 보호자가 함께 서명하고 이름은 정자로 적으세요. ${out26(...refs26.forms)}</div>`;
 const documents=focus?recognized+'<details class="fold26"><summary>인정 기간 이후에도 아프다면</summary>'+sickText+'</details>':sickText+recognized;
 const checks=[m.plan.first,exam?'응시 방법과 결시 당일 증빙 확인하기':'학교가 인정하는 결석 기간 확인하기','학생·보호자 서명과 증빙 제출하기',work?'교과별 추가 평가 일정 정하기':'복귀 전 등교 가능 시점 확인하기'];
 const custom=[...m.guidelines,...m.attendance,...m.assessment];
 const fold=(label,inner,active)=>`<details class="fold26" ${active?'open':''}><summary>${label}</summary>${inner}</details>`;
 return `<section id="guideResult" tabindex="-1">
 <div class="outcome26"><div class="year26">${esc(name||'결석 안내')} · ${esc(g.from)} ~ ${esc(g.to)} · 달력상 ${days}일</div>
 <h2>${yearOK?first:'2026학년도 밖의 날짜가 포함돼요'}</h2><p>${yearOK?esc(m.plan.intro):'아래 출결·평가 규정은 2026년 3월부터 2027년 2월까지만 참고하세요. 다른 학년도는 해당 학년도의 규정을 확인하세요.'}</p>
 ${exam&&yearOK?'<p><b>'+(overlap?'시험 기간과 겹쳐요.':'지필평가 확인')+'</b> 응시 방법을 학교에 먼저 물어보세요. '+examAdvice+'</p>'+cite26('rules'):''}</div>
 ${known?block26(diagnosed?'등교 전 확인':'선택한 감염병의 복귀 기준',return26(id)+(m.disease.length?fold('증상과 예방 수칙',recordStack(m.disease),false):'')):id==='other'?block26('기타 · 증상별 안내',otherHelp()):''}
 ${block26('제출할 서류 · 2026학년도',documents+sign)}
 ${block26('결석 기간과 겹치는 평가',dates+(m.events.length?eventStack(m.events):'')+(overlap?'<p>선택 과목과 반별 시간표에서 내 시험일을 확인하세요.</p>':'<p>이 기간에 등록된 지필평가가 없어요. 수행평가는 교과별 공지를 확인하세요.</p>')+(!grade?'<p class="tiny">학년을 고르면 해당 학년의 추가 등록 일정도 확인할 수 있어요.</p>':'')+fold('지필평가 · 증빙과 인정점 계산',score26(),exam&&yearOK)+fold('수행평가 · 추가 응시와 과목별 기준',performance26(),work&&yearOK))}
 ${extras26(custom)}
 ${block26('복귀 전 체크리스트','<ul class="checklist">'+checks.map((c,i)=>`<li><input type="checkbox" id="todo${i}" data-check="${i}" ${state.checklist.has(i)?'checked':''}><label for="todo${i}">${esc(c)}</label></li>`).join('')+'</ul><p class="tiny" id="checkCount">'+state.checklist.size+'/'+checks.length+'개 확인</p>')}
 ${linkBtn('#student/rules','전체 출결·평가 기준 보기')}${source26()}</section>`;
}
function otherHelp(){
 const groups=[
 ['열·기침·목 통증','다른 사람과 가까이 있는 시간을 줄이고, 함께 있어야 한다면 마스크를 쓰고 창문을 열어 환기하세요.',11],
 ['설사·구토','물을 조금씩 자주 마시고 비누로 손을 씻으세요. 증상이 있을 때는 다른 사람이 먹을 음식을 만들지 마세요.',12],
 ['눈 충혈·눈곱','눈을 비비지 말고 수건, 베개, 안약을 따로 쓰세요. 눈 주변을 닦기 전후에 손을 씻으세요.',13],
 ['그 밖의 증상','언제부터 어디가 불편했는지, 증상이 어떻게 달라졌는지 적어 보호자나 보건 선생님께 알려주세요.',10]];
 return '<div class="symptoms"><p>불편한 증상을 골라 대처 방법을 확인하세요.</p>'+groups.map(([title,body,i])=>'<details><summary>'+title+'</summary><p>'+body+'</p><a href="'+helpUrls[i-10]+'" target="_blank" rel="noopener noreferrer">미국 CDC · 예방 수칙 ↗</a></details>').join('')+'<p class="urgent">숨쉬기 어렵거나 가슴에 통증이 있으면 즉시 119에 도움을 요청하세요.</p></div>';
}
const helpUrls=["https://www.cdc.gov/hygiene/about/index.html", "https://www.cdc.gov/respiratory-viruses/prevention/precautions-when-sick.html", "https://www.cdc.gov/norovirus/prevention/index.html", "https://www.cdc.gov/conjunctivitis/prevention/index.html"];
function diseasePage(){
 return header('감염병 정보','')+

 '<div class="card"><div class="form-group"><label for="diseaseSearch">감염병 검색</label><input id="diseaseSearch" type="search" value="'+esc(state.diseaseSearch)+'" placeholder="병명 또는 약칭 검색 (독감, 볼거리 등)"></div><button class="otherLink" type="button" data-action="disease-select" data-id="other">기타 · 병명을 모르거나 목록에 없어요 <span>증상별 안내 →</span></button><div id="diseaseList" class="disease-grid" style="margin-top:15px"></div></div><div id="diseaseDetail" tabindex="-1" style="margin-top:15px"></div>';
}
function renderDiseaseItems(){
 const list=DISEASES.filter(d=>[d.name,...d.aliases].some(a=>norm(a).includes(norm(state.diseaseSearch))));
 if(state.disease!=="other"&&!list.some(d=>d.id===state.disease))state.disease="";const publicD=publicRecords(db,state.ctx).filter(r=>r.type==='disease');
 q('#diseaseList').innerHTML=list.length?list.map(d=>'<button type="button" class="disease-option" data-action="disease-select" data-id="'+esc(d.id)+'" aria-pressed="'+(d.id===state.disease)+'"><strong>'+esc(d.name)+'</strong><small>'+(publicD.some(r=>r.diseaseId===d.id)?'안내 보기 →':'승인 자료 미등록')+'</small></button>').join(''):'<p class="unlisted">검색 결과가 없어요. 아래에서 증상별 안내를 확인하세요.</p>';
 const other=state.disease==='other'||!list.length;
 q('.otherLink').hidden=!list.length;
 if(other){
 q('#diseaseDetail').innerHTML='<div class="card"><h2>기타 · 증상별 안내</h2>'+otherHelp()+'<div class="actions">'+button('guide-disease','상황별 안내 보기','data-id="other"','primary')+'</div></div>';
 return;
 }
 const d=diseaseBy(state.disease);const related26=publicRecords(db,state.ctx).filter(r=>r.type==='guideline'&&(!r.diseaseId||r.diseaseId===d?.id));
 q('#diseaseDetail').innerHTML=d?'<div class="card"><h2>'+esc(d.name)+'</h2><div class="stack">'+recordStack(publicD.filter(r=>r.diseaseId===d.id),'등록된 정보가 없습니다.')+return26(d.id)+(related26.length?recordStack(related26):'')+'</div><div class="actions">'+button('guide-disease','상황별 안내 보기','data-id="'+esc(d.id)+'"','primary')+'</div></div>':empty('감염병을 선택하세요.');
}
function eventsPage(){
 const to=addDays(Number(state.eventRange));
 const rs=getEvents(db,state.ctx,today(),to,state.eventCategory);
 return header('지필평가 일정','')+
 '<div class="card"><div class="toolbar"><label class="form-group"><span>기간</span><select id="eventRange">'+opt('7','앞으로 7일',state.eventRange)+opt('30','앞으로 30일',state.eventRange)+opt('90','앞으로 90일',state.eventRange)+'</select></label><span class="count">'+rs.length+'개 일정</span></div>'+eventStack(rs,'이 기간에 등록된 시험이 없습니다.')+'</div>'+block26('2026학년도 지필평가 일정',exams26()+'<p class="fine">월·일 기준입니다. 선택 과목과 반별 시간은 시간표를 확인하세요.</p>')+linkBtn('#student/guide','결석 기간과 비교하기');
}
function policyPage(){
 return header('개인정보 안내','')+
 '<div class="card stack"><h2>학생 입력</h2><p>학년, 감염병, 결석일, 체크리스트, 계산기 입력값은 이 탭에서만 사용하며 서버에 보내지 않습니다.</p><h2>관리자 자료</h2><p>자료와 변경 이력은 서버에 저장됩니다. 승인된 자료만 학생 화면에 표시됩니다. 관리자 자료에는 학생 이름이나 개인 건강정보를 적지 마세요.</p></div>';
}
// ── ADMIN: unified records, draft -> review -> publishing, version history ──
const allAdmin=()=>db.records.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
function adminDashboard(){
 const pending=db.records.filter(r=>r.status==='pending');
 const active=db.records.filter(r=>availability(r)==='active');
 const expired=db.records.filter(r=>availability(r)==='expired');
 const draft=db.records.filter(r=>['draft','rejected'].includes(r.status));
 return header('운영 대시보드','',button('new-record','＋ 자료 작성','','primary'))+
 '<div class="grid four">'+[['검수 대기',pending.length,'처리 필요'],['공개 중',active.length,'적용 범위 내'],['재검토·만료',expired.length,'학생에게 숨김'],['초안·반려',draft.length,'작성 필요']].map(([a,b,c])=>'<div class="card metric"><p>'+esc(a)+'</p><strong>'+b+'</strong><span class="tag neutral">'+esc(c)+'</span></div>').join('')+'</div>'+
 '<div class="grid" style="margin-top:15px"><div class="card"><h2>검수 대기</h2>'+ (pending.length?pending.slice(0,4).map(r=>'<div class="rowline"><div><h3>'+esc(r.title)+'</h3><span class="tiny muted">'+esc(scopeLine(r))+'</span></div>'+button('view-record','검토','data-id="'+esc(r.id)+'"','small')+'</div>').join(''):empty('검수 대기 자료가 없습니다.'))+'<div class="actions">'+linkBtn('#admin/review','검수 목록 보기')+'</div></div><div class="card"><h2>최신성 확인</h2>'+(expired.length?expired.slice(0,4).map(r=>'<div class="rowline"><div><h3>'+esc(r.title)+'</h3><span class="tiny muted">재검토: '+esc(formatDate(r.reviewBy))+'</span></div>'+button('revise','수정본 작성','data-id="'+esc(r.id)+'"','small')+'</div>').join(''):empty('현재 재검토 기간이 지난 공개 자료가 없습니다.'))+'<div class="actions">'+linkBtn('#admin/content','전체 자료 관리')+'</div></div></div>'+
 '';
}
function adminFiltered(){
 return allAdmin().filter(r=>(state.adminSchool==='all'||r.schoolId===state.adminSchool)&&(state.adminType==='all'||r.type===state.adminType)&&(state.adminStatus==='all'||(state.adminStatus==='expired'?availability(r)==='expired':r.status===state.adminStatus))&&norm(r.title+' '+r.body+' '+r.source+' '+(diseaseBy(r.diseaseId)?.name||'')).includes(norm(state.adminSearch)));
}
function contentPage(){
 return header('통합 자료 관리','',button('new-record','＋ 새 자료 작성','','primary'))+
 '<div class="card"><div class="toolbar"><label class="form-group wide"><span>자료 검색</span><input id="adminSearch" value="'+esc(state.adminSearch)+'" placeholder="제목, 내용, 출처 검색" type="search"></label><label class="form-group"><span>소속</span><select id="adminSchool">'+opt('all','전체',state.adminSchool)+opt('common','공통 자료',state.adminSchool)+SCHOOLS.map(s=>opt(s.id,s.name,state.adminSchool)).join('')+'</select></label><label class="form-group"><span>유형</span><select id="adminType">'+opt('all','전체',state.adminType)+options(TYPES,state.adminType)+'</select></label><label class="form-group"><span>상태</span><select id="adminStatus">'+opt('all','전체',state.adminStatus)+options(STATUSES,state.adminStatus)+opt('expired','재검토·만료',state.adminStatus)+'</select></label></div><div id="adminTable"></div></div>';
}
function renderAdminTable(){
 const rs=adminFiltered();
 q('#adminTable').innerHTML='<p class="tiny muted" style="margin-bottom:10px">'+rs.length+'개 자료 · 버전별 표시</p>'+(rs.length?'<div class="table-wrap"><table class="table"><thead><tr><th scope="col">자료</th><th scope="col">공개 범위</th><th scope="col">상태</th><th scope="col">재검토</th><th scope="col">작업</th></tr></thead><tbody>'+rs.map(r=>'<tr><td><b>'+esc(r.title)+'</b><small>'+esc(TYPES[r.type])+' · v'+esc(r.rev)+'</small></td><td>'+esc(scopeLine(r))+'</td><td>'+statusTag(r)+'</td><td>'+esc(formatDate(r.reviewBy))+'</td><td><div class="actions">'+button('view-record','보기','data-id="'+esc(r.id)+'"','small')+(['draft','rejected'].includes(r.status)?button('edit-record','편집','data-id="'+esc(r.id)+'"','small'):'')+(['published','archived'].includes(r.status)?button('revise','수정본','data-id="'+esc(r.id)+'"','small'):'')+'</div></td></tr>').join('')+'</tbody></table></div>':empty('조건에 맞는 자료가 없습니다.'));
}
function reviewPage(){
 const list=db.records.filter(r=>r.status==='pending').sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt));
 return header('검수 및 승인','')+
 (state.role==='teacher'?'':'<p>승인과 반려는 검수 담당자가 할 수 있습니다.</p>')+'<div class="card">'+(list.length?'<div class="stack">'+list.map(r=>'<div class="record"><div class="record-head"><h3>'+esc(r.title)+'</h3><span class="tag warn">검수 대기</span></div><p>'+esc(TYPES[r.type])+' · '+esc(scopeLine(r))+' · 버전 '+r.rev+'</p><div class="actions">'+button('view-record','상세 검토','data-id="'+esc(r.id)+'"','primary')+'</div></div>').join('')+'</div>':empty('현재 검수 요청된 자료가 없습니다.'))+'</div>';
}
function auditPage(){
 return header('변경 이력','')+'<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th scope="col">자료</th><th scope="col">작업</th><th scope="col">작업자</th><th scope="col">일시</th></tr></thead><tbody>'+db.audit.map(a=>'<tr><td>'+esc(a.title)+'</td><td>'+esc(a.action)+'</td><td>'+esc(a.actor)+'</td><td>'+esc(new Date(a.at).toLocaleString('ko-KR'))+'</td></tr>').join('')+'</tbody></table></div></div>';
}
function sharePanel(){
 const urls=studentUrls.map((url,k)=>'<div class="actions"><input readonly aria-label="학생 접속 주소" id="share'+k+'" class="input" style="min-width:0;flex:1" value="'+esc(url)+'"><button type="button" class="btn" data-action="copy-url" data-id="'+k+'">주소 복사</button></div>').join('');
 return '<section class="card" style="margin-bottom:18px"><h2>학생 접속 주소</h2><p>'+(urls?(studentUrls[0].startsWith('https://')?'학생에게 아래 주소를 알려주세요.':'같은 네트워크에 연결된 학생에게 서버 PC의 Wi-Fi 또는 유선 네트워크 주소를 알려주세요.'):'서버 실행 창에서 학생용 주소를 확인하세요.')+'</p>'+urls+'</section>';
}
function settingsPage(){
 return header('설정','')+sharePanel()+
 '<div class="card"><h2>데이터 관리</h2><p>자료와 변경 이력은 서버에 저장됩니다. 비밀번호를 바꾸면 모든 관리자가 로그아웃됩니다.</p><div class="actions">'+button('password','비밀번호 변경','','primary')+button('export-demo','JSON 내보내기')+button('reset-demo','데이터 초기화','','danger')+'</div></div>';
}
function render(){
 if(state.mode==='admin'&&!authenticated){loginPage();return}
 renderSidebar();renderContext();
 
 const views={home,guide,diseases:diseasePage,events:eventsPage,rules:rulesPage,policy:policyPage,dashboard:adminDashboard,content:contentPage,review:reviewPage,audit:auditPage,settings:settingsPage};
 q('#view').innerHTML=(views[state.page]||home)();
 if(state.page==='diseases')renderDiseaseItems();
 if(state.page==='content')renderAdminTable();
 document.title='대전고등학교 · Healthcool | '+(q('#view h1')?.textContent.replace(/\s+/g,' ').trim()||'학교생활 안내');
}
// ── Dialogs and event delegation ──
function openDialog(title,content){
 if(!q('#modalRoot').innerHTML)modalPrevious=document.activeElement;
 q('#modalRoot').innerHTML='<div class="dialog-overlay" data-overlay><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialogHeading" tabindex="-1"><div class="dialog-top"><h2 id="dialogHeading">'+esc(title)+'</h2>'+button('close-modal','닫기','','small')+'</div>'+content+'</section></div>';
 document.body.style.overflow='hidden';q('.dialog').focus();
}
function closeDialog(restore=true){q('#modalRoot').innerHTML='';document.body.style.overflow='';if(restore&&modalPrevious?.isConnected)modalPrevious.focus();modalPrevious=null;}
function modalError(msg){let el=q('#modalError');if(!el){el=document.createElement('div');el.id='modalError';el.className='notice warn';el.setAttribute('role','alert');q('.dialog').append(el);}el.hidden=false;el.textContent=msg;el.scrollIntoView?.({block:'nearest'});}
function field(id,label,control,cls=''){return '<div class="form-group '+cls+'"><label for="'+esc(id)+'">'+esc(label)+'</label>'+control+'</div>';}
function input(id,value='',type='text',attributes=''){return '<input id="'+esc(id)+'" name="'+esc(id)+'" type="'+type+'" value="'+esc(value)+'" '+attributes+'>';}
function select(id,opts,disabled=false){return '<select id="'+esc(id)+'" name="'+esc(id)+'" '+(disabled?'disabled':'')+'>'+opts+'</select>';}
function formRecord(record){
 const r=record||{type:state.adminType!=='all'?state.adminType:state.adminSchool==='common'?'disease':'guideline',schoolId:state.adminSchool==='all'||state.adminSchool==='common'?'daejeon-high':state.adminSchool,scope:'all',grade:'',classNo:'',diseaseId:'',title:'',body:'',source:'',sourceUrl:'',publishedDate:today(),validFrom:today(),validTo:'',reviewBy:addDays(30),category:'exam',course:'',location:'',eventStart:'',eventEnd:'',rev:1};
 const schoolId=r.schoolId==='common'?'daejeon-high':r.schoolId;
 const s=schoolBy(schoolId);
 const locked=!!record;
 openDialog(record?'자료 수정 · v'+record.rev:'새 자료 작성',
 '<div class="notice">학생 이름이나 건강정보는 입력하지 마세요.</div><form id="recordForm" data-id="'+esc(record?.id||'')+'"><div id="modalError" role="alert" class="notice warn" hidden></div><div class="form-grid">'+
 field('rType','자료 유형',select('rType',options(TYPES,r.type),locked))+
 '<input type="hidden" id="rSchool" name="rSchool" value="daejeon-high">'+
 field('rDisease','관련 감염병',select('rDisease',diseaseOpts(r.diseaseId,'공통 / 미분류')),'disease-field')+
 field('rScope','공개 범위',select('rScope',options({all:'학교 전체',grade:'특정 학년'},r.scope)),'school-field')+
 field('rGrade','적용 학년',select('rGrade',numeric(s?.levels||0,r.grade,'학년 선택')),'grade-field')+
 field('rClass','적용 반',select('rClass',numeric(s&&r.grade?s.classes[+r.grade-1]:0,r.classNo,'반 선택')),'class-field')+
 field('rTitle','자료 제목',input('rTitle',r.title,'text','required maxlength="100"'),'full')+
 field('rBody','안내 내용','<textarea id="rBody" name="rBody" maxlength="4000" placeholder="안내 내용">'+esc(r.body)+'</textarea>','full')+
 field('rSource','출처 문서 / 기관',input('rSource',r.source,'text','maxlength="150"'))+
 field('rUrl','원문 링크 (선택)',input('rUrl',r.sourceUrl,'url','placeholder="https://..." maxlength="500"'))+
 field('rPublished','원문 발행·확인일',input('rPublished',r.publishedDate,'date'))+
 field('rReview','재검토 예정일',input('rReview',r.reviewBy,'date'))+
 field('rFrom','적용 시작일',input('rFrom',r.validFrom,'date'))+
 field('rTo','적용 종료일 (선택)',input('rTo',r.validTo,'date'))+
 field('rCategory','일정 분류',select('rCategory',options(CATEGORIES,r.category||'exam')),'event-field')+
 field('rCourse','과목 (선택)',input('rCourse',r.course,'text','maxlength="70"'),'event-field')+
 field('rStart','일정 시작',input('rStart',r.eventStart,'datetime-local'),'event-field')+
 field('rEnd','일정 종료',input('rEnd',r.eventEnd,'datetime-local'),'event-field')+
 field('rPlace','장소 (선택)',input('rPlace',r.location,'text','maxlength="100"'),'event-field full')+
 '</div><p class="help">검수 요청 후 ‘검수 및 승인’에서 승인하면 다른 기기에도 공개됩니다.</p><div class="actions"><button class="btn primary" type="submit" value="draft">초안 저장</button><button class="btn" type="submit" value="submit">저장 후 검수 요청</button>'+button('close-modal','취소')+'</div></form>');
 updateRecordForm();
}
function updateRecordForm(rebuild=false){
 const f=q('#recordForm');if(!f)return;
 const type=q('#rType').value,scope=q('#rScope').value;
 const school=schoolBy(q('#rSchool').value);
 if(rebuild){
   let grade=q('#rGrade').value,cls=q('#rClass').value;
   if(!school||+grade>school.levels)grade='';
   q('#rGrade').innerHTML=numeric(school?.levels||0,grade,'학년 선택');
   if(!school||!grade||+cls>school.classes[+grade-1])cls='';
   q('#rClass').innerHTML=numeric(school&&grade?school.classes[+grade-1]:0,cls,'반 선택');
 }
 const show=(sel,on)=>$$(sel,f).forEach(el=>el.hidden=!on);
 show('.school-field',type!=='disease');
 show('.grade-field',type!=='disease'&&scope!=='all');
 show('.class-field',type!=='disease'&&scope==='class');
 show('.disease-field',type==='disease'||type==='guideline');
 show('.event-field',type==='event');
}
function recordValues(f,existing){
 const v=id=>q('#'+id,f).value.trim();
 const type=v('rType'),scope=type==='disease'?'all':v('rScope');
 const id=existing?.id||uid();
 return {...(existing||{}),id,seriesId:existing?.seriesId||id,rev:existing?.rev||1,type,
 schoolId:type==='disease'?'common':v('rSchool'),scope,
 grade:scope==='all'?'':v('rGrade'),classNo:scope==='class'?v('rClass'):'',
 diseaseId:['disease','guideline'].includes(type)?v('rDisease'):'',
 title:v('rTitle'),body:v('rBody'),source:v('rSource'),sourceUrl:v('rUrl'),
 publishedDate:v('rPublished'),validFrom:v('rFrom'),validTo:v('rTo'),reviewBy:v('rReview'),
 category:type==='event'?v('rCategory'):'',course:type==='event'?v('rCourse'):'',
 eventStart:type==='event'?v('rStart'):'',eventEnd:type==='event'?v('rEnd'):'',location:type==='event'?v('rPlace'):'',
 status:'draft',author:state.role==='teacher'?'검수 담당자':'자료 작성자',updatedAt:new Date().toISOString(),reviewNote:existing?.reviewNote||''};
}
function detailRecord(id){
 const r=db.records.find(x=>x.id===id);if(!r)throw Error('자료를 찾을 수 없습니다.');
 const old=db.records.find(x=>x.seriesId===r.seriesId&&x.id!==r.id&&x.status==='published');
 const actions=[];
 const arg='data-id="'+esc(r.id)+'"';
 if(['draft','rejected'].includes(r.status)){actions.push(button('edit-record','편집',arg));actions.push(button('submit-record','검수 요청',arg,'primary'));}
 if(['published','archived'].includes(r.status))actions.push(button('revise','새 수정본',arg));
 if(r.status==='published'&&state.role==='teacher')actions.push(button('decision','공개 종료',arg+' data-kind="archive"','danger'));
 if(r.status==='pending'&&state.role==='teacher'){actions.push(button('approve-record','승인 및 학생 공개',arg,'primary'));actions.push(button('decision','반려',arg+' data-kind="reject"','danger'));}
 const oldSection=old?'<div class="card" style="margin-top:12px"><h3>기존 공개본 · 대조용</h3>'+recordCard(old)+'</div>':'';
 const checks=r.status==='pending'&&state.role==='teacher'?'<label style="display:flex;gap:9px;align-items:start;margin:16px 0"><input type="checkbox" id="reviewConfirm" style="width:19px;height:19px;accent-color:var(--brand)"> <span>출처, 적용 대상, 기간, 내용를 확인했습니다.</span></label>':'';
 openDialog('자료 상세 검토','<div class="record-head">'+statusTag(r)+'<span class="tiny muted">버전 '+r.rev+' · '+esc(r.author)+'</span></div>'+recordCard(r)+(r.type==='event'?'<div class="notice" style="margin-top:12px">일정: '+esc(formatDT(r.eventStart))+' ~ '+esc(formatDT(r.eventEnd))+'<br>분류: '+esc(CATEGORIES[r.category]||'미등록')+' · 장소: '+esc(r.location||'미등록')+'</div>':'')+(r.reviewNote?'<p class="notice" style="margin-top:12px">검수 메모: '+esc(r.reviewNote)+'</p>':'')+oldSection+checks+'<div class="actions">'+actions.join('')+'</div>');
}
function decisionDialog(id,kind){
 const r=db.records.find(x=>x.id===id);if(!r)throw Error('자료가 없습니다.');
 const action=kind==='archive'?'공개 종료':'반려';
 openDialog(action+' 사유','<p class="muted">'+esc(r.title)+'</p><form id="decisionForm" data-id="'+esc(id)+'" data-kind="'+esc(kind)+'" style="margin-top:13px"><div class="form-group"><label for="decisionNote">'+action+' 사유</label><textarea required maxlength="1000" id="decisionNote"></textarea></div><div class="actions"><button type="submit" class="btn danger">'+action+' 확정</button>'+button('view-record','상세로 돌아가기','data-id="'+esc(id)+'"')+'</div></form>');
}
function renderPreserve(id){render();if(id)q('#'+id)?.focus();}
function changeContext(id,val){
 if(id==='school'){state.ctx.schoolId=val;state.ctx.grade='';state.ctx.classNo='';}
 if(id==='grade'){state.ctx.grade=val;state.ctx.classNo='';}
 if(id==='classNo')state.ctx.classNo=val;
 if(state.page!=='guide')state.guideResult=null;state.checklist.clear();renderPreserve(id);
}
function clearHealth(){state.guide={situation:'',disease:'',from:today(),to:today(),missDays:'unknown',task26:'auto'};state.guideResult=null;state.checklist.clear();}
function captureGuide(){const f=q('#guideForm');if(!f)return;const data=new FormData(f);state.guide={situation:data.get('situation')||'',disease:data.get('disease')||'',from:data.get('from')||'',to:data.get('to')||'',task26:data.get('task26')||'auto',missDays:data.get('missDays')||'unknown'};}
function changeTheme(){
 const next=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme(next);
 try{localStorage.setItem(THEME_KEY,next);}catch{}
}
function applyTheme(theme){theme=theme==='dark'?'dark':'light';document.documentElement.dataset.theme=theme;q('#themeButton').textContent=theme==='dark'?'☀':'☾';q('#themeButton').setAttribute('aria-label',theme==='dark'?'라이트 모드 전환':'다크 모드 전환');}
function exportDemo(){
 const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='healthcool-daejeon.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('데이터 내보내기를 요청했습니다.');
}
async function runAction(btn){
 const a=btn.dataset.action,id=btn.dataset.id;
 try{
 switch(a){
  case 'theme':changeTheme();break;
  case 'toggle-mode':if(!writing)goto(state.mode==='student'?'admin':'student',state.mode==='student'?'dashboard':'home');break;
  case 'clear-guide':clearHealth();render();q('#situation')?.focus();break;
  case 'disease-select':state.disease=id;renderDiseaseItems();q('#diseaseDetail').focus({preventScroll:true});q('#diseaseDetail').scrollIntoView({block:'start'});break;
  case 'guide-disease':clearHealth();state.guide.disease=id;goto('student','guide');break;
  case 'close-modal':closeDialog();break;
  case 'new-record':if(state.mode!=='admin')break;formRecord(null);break;
  case 'view-record':if(state.mode!=='admin')break;detailRecord(id);break;
  case 'edit-record':{
    if(state.mode!=='admin')break;
    const r=db.records.find(x=>x.id===id);if(!r||!['draft','rejected'].includes(r.status))throw Error('편집 가능한 초안·반려 자료가 아닙니다.');formRecord(r);break;}
  case 'revise':{
    if(state.mode!=='admin')break;
    const key=await writeServer('revise',{id});const r=db.records.find(x=>x.id===key);render();formRecord(r);toast('새 수정 초안을 만들었습니다. 기존 공개본은 유지됩니다.');break;}
  case 'submit-record':if(state.mode!=='admin')break;await writeServer('submit',{id});closeDialog(false);render();toast('검수 요청되었습니다. 아직 학생에게 공개되지 않습니다.');break;
  case 'approve-record':if(state.mode!=='admin')break;if(!q('#reviewConfirm')?.checked)throw Error('검수 확인 항목을 체크하세요.');await writeServer('approve',{id,confirm:true});closeDialog(false);render();toast('승인했어요. 해당 학생 화면에 곧 반영됩니다.');break;
  case 'decision':if(state.mode==='admin'&&state.role==='teacher')decisionDialog(id,btn.dataset.kind);break;
  case 'export-demo':if(state.mode==='admin')exportDemo();break;
  case 'copy-url':{
   if(!authenticated)break;
   const input=q('#share'+id);input.select();
   try{await navigator.clipboard.writeText(input.value);toast('학생용 주소를 복사했어요.')}catch{toast('선택한 주소를 복사하세요.')}
   break;
  }
  case 'password':if(authenticated)passwordDialog();break;
  case 'reset-demo':if(authenticated)clearDialog();break;
 }
 }catch(e){if(q('.dialog')){const err=q('#modalError');if(err)err.hidden=false;modalError(e.message);}else toast(e.message);}
}
document.addEventListener('click',e=>{
 const skip=e.target.closest('.skip');if(skip){e.preventDefault();q('#main').focus();q('#main').scrollIntoView({block:'start'});return;}
 const btn=e.target.closest('[data-action]');if(btn){runAction(btn);return;}
 if(e.target.matches('[data-overlay]'))closeDialog();
});
document.addEventListener('change',e=>{
 const el=e.target,id=el.id;
 if(['school','grade','classNo'].includes(id)){changeContext(id,el.value);return;}
 if(id==='role'){state.role=el.value;renderPreserve(id);toast('역할이 변경되었습니다.');return;}
 if(id==='eventCategory'||id==='eventRange'){state[id]=el.value;renderPreserve(id);return;}
 if(['adminSchool','adminType','adminStatus'].includes(id)){state[id]=el.value;renderAdminTable();return;}
 if(el.dataset.check!==undefined){const i=+el.dataset.check;el.checked?state.checklist.add(i):state.checklist.delete(i);q('#checkCount').textContent=state.checklist.size+'/'+$$('#guideResult [data-check]').length+'개 확인';return;}
 if(el.closest('#recordForm')&&['rType','rSchool','rScope','rGrade'].includes(id)){updateRecordForm(['rSchool','rGrade'].includes(id));return;}
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.closest('.calc26'))scoreInput26();
 if(el.id==='diseaseSearch'){state.disease='';state.diseaseSearch=el.value;renderDiseaseItems();}
 if(el.id==='adminSearch'){state.adminSearch=el.value;renderAdminTable();}
 if(el.closest('#guideForm')){if(el.id==='from'&&el.value&&(state.guide.from===state.guide.to||el.value>q('#to').value))q('#to').value=el.value;captureGuide();if(state.guideResult){state.guideResult=null;state.checklist.clear();q('#guideResult')?.remove();}}
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!['guideForm','recordForm','decisionForm'].includes(f.id))return;e.preventDefault();
 try{
 if(f.id==='guideForm'){
   captureGuide();guidanceModel(db,state.ctx,state.guide);state.guideResult=true;state.checklist.clear();render();q('#guideResult')?.focus();q('#guideResult')?.scrollIntoView({block:'start'});
 }else if(f.id==='recordForm'&&state.mode==='admin'){
   const previous=f.dataset.id?db.records.find(x=>x.id===f.dataset.id):null;
   if(previous&&!['draft','rejected'].includes(previous.status))throw Error('더 이상 편집할 수 없는 자료입니다.');
   const r=recordValues(f,previous);if(!r.title)throw Error('자료 제목을 입력하세요.');
   const submitting=e.submitter?.value==='submit';
   if(submitting){const errors=validateRecord(r);if(errors.length)throw Error(errors.join(' '));}
   await writeServer('save',{id:previous?.id||'',submit:submitting,record:r});closeDialog(false);render();toast(submitting?'자료를 저장하고 검수 요청했습니다.':'초안을 저장했습니다.');
 }else if(f.id==='decisionForm'&&state.mode==='admin'){
   await writeServer(f.dataset.kind,{id:f.dataset.id,note:q('#decisionNote').value});closeDialog(false);render();toast(f.dataset.kind==='archive'?'자료 공개를 종료했습니다.':'반려 사유를 등록했습니다.');
 }
 }catch(err){if(q('.dialog')){const el=q('#modalError');if(el)el.hidden=false;modalError(err.message);}else toast(err.message);}
});
document.addEventListener('keydown',e=>{
 const d=q('.dialog');if(!d)return;
 if(e.key==='Escape'){e.preventDefault();closeDialog();return;}
 if(e.key==='Tab'){
   const focusable=$$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',d).filter(el=>el.getClientRects().length);
   const first=focusable[0],last=focusable.at(-1);if(!first){e.preventDefault();return;}
   if(e.shiftKey&&(document.activeElement===first||document.activeElement===d)){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 }
});
window.addEventListener('hashchange',routeApp);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshView()});
setInterval(()=>refreshView(),8000);
try{applyTheme(localStorage.getItem(THEME_KEY));}catch{applyTheme('light');}
routeApp();
