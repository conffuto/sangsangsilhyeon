'use strict';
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
const HEALTH=[{"alias": "독감", "body": "주요 증상｜갑자기 열이 나고 머리와 근육이 아프면서 기침이나 목 통증이 생길 수 있어요.\n전파 경로｜주로 기침이나 재채기 때 나온 침방울로 옮아요. 오염된 손으로 눈·코·입을 만져도 전파될 수 있어요.\n예방 수칙｜매년 예방접종을 확인하고 기침할 때는 옷소매로 입과 코를 가리세요.", "source": "질병관리청 · 2026–2027절기 인플루엔자 관리지침", "sourceUrl": "https://www.kdca.go.kr/bbs/kdca/55/310104/download.do#page=38"}, {"alias": "코로나바이러스감염증-19", "body": "주요 증상｜기침, 발열, 인후통, 피로가 나타나거나 냄새와 맛을 잘 느끼지 못할 수 있어요.\n전파 경로｜말하거나 숨 쉴 때 나온 바이러스 입자를 들이마시면 감염될 수 있어요. 환기가 부족한 실내에서 위험이 커져요.\n예방 수칙｜교실 창문을 자주 열어 환기하고 호흡기 증상이 있으면 마스크를 착용하세요.", "source": "질병관리청 · 국가건강정보포털 · 코로나바이러스감염증-19", "sourceUrl": "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6677"}, {"alias": "노로바이러스", "body": "주요 증상｜갑자기 토하거나 물처럼 묽은 설사를 할 수 있어요. 배가 아프고 미열이 나기도 해요.\n전파 경로｜오염된 음식이나 물을 먹거나 구토물·대변에 오염된 물건을 만진 손을 입에 대면 옮을 수 있어요.\n예방 수칙｜화장실에 다녀온 뒤와 식사 전에는 흐르는 물에 비누로 30초 이상 손을 씻으세요. 음식은 충분히 익혀 드세요.", "source": "질병관리청 · 2026년도 수인성 및 식품매개감염병 관리지침", "sourceUrl": "https://www.kdca.go.kr/bbs/kdca/55/304362/download.do#page=144"}, {"alias": "수두", "body": "주요 증상｜미열과 피로감이 나타나고 가려운 붉은 반점이 물집으로 바뀌었다가 딱지가 생겨요.\n전파 경로｜호흡기 분비물이 공기 중으로 퍼지거나 물집 속 액체가 다른 사람에게 직접 닿으면 옮을 수 있어요.\n예방 수칙｜예방접종 기록을 확인하세요. 다른 사람의 물집에 직접 닿지 않도록 하고 손을 자주 씻으세요.", "source": "질병관리청 · 예방접종도우미 · 수두", "sourceUrl": "https://nip.kdca.go.kr/irhp/infm/goVcntInfo.do?menuCd=1108&menuLv=1"}, {"alias": "홍역", "body": "주요 증상｜고열, 기침, 콧물, 눈 충혈이 먼저 나타나고 얼굴에서 시작한 붉은 발진이 몸으로 번질 수 있어요.\n전파 경로｜바이러스가 공기 중으로 퍼져 같은 공간에 있는 사람에게도 쉽게 옮아요.\n예방 수칙｜MMR 예방접종 기록을 확인하세요. 홍역 환자와 접촉한 뒤 증상이 생겼다면 병원에 가기 전에 전화로 접촉 사실을 알리세요.", "source": "질병관리청 · 국가건강정보포털 · 홍역, 볼거리, 풍진", "sourceUrl": "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5283"}, {"alias": "볼거리", "body": "주요 증상｜귀 아래 침샘이 부어 한쪽 또는 양쪽 볼이 붓고 씹을 때 아플 수 있어요. 열이나 두통이 생기기도 해요.\n전파 경로｜감염된 사람의 침이나 기침할 때 나오는 침방울을 통해 옮아요.\n예방 수칙｜MMR 예방접종 기록을 확인하고 물병이나 컵처럼 입에 닿는 물건은 따로 쓰세요.", "source": "질병관리청 · 예방접종도우미 · 유행성이하선염", "sourceUrl": "https://nip.kdca.go.kr/irhp/infm/goVcntInfo.do?menuCd=1121&menuLv=1"}, {"alias": "수족구", "body": "주요 증상｜열이 나고 입안에 물집이나 헌 곳이 생겨 음식을 삼키기 힘들 수 있어요. 손발에도 물집이 생길 수 있어요.\n전파 경로｜침, 콧물, 물집의 진물, 대변에 있던 바이러스가 손이나 물건을 통해 옮을 수 있어요.\n예방 수칙｜화장실 사용 후와 식사 전에는 비누로 손을 꼼꼼히 씻으세요. 컵과 수건은 따로 쓰세요.", "source": "질병관리청 · 2026년도 엔테로바이러스감염증·수족구병 관리지침", "sourceUrl": "https://www.kdca.go.kr/bbs/kdca/55/305086/download.do#page=50"}, {"alias": "성홍열", "body": "주요 증상｜열이 나고 목이 아픈 뒤 피부에 좁쌀 같은 붉은 발진이 퍼질 수 있어요. 혀가 딸기처럼 붉고 오돌토돌해지기도 해요.\n전파 경로｜원인균인 A군 연쇄상구균이 침방울이나 분비물과의 직접 접촉을 통해 옮아요.\n예방 수칙｜기침할 때는 옷소매로 가리고 흐르는 물에 비누로 30초 이상 손을 씻으세요.", "source": "질병관리청 · 국가건강정보포털 · 성홍열", "sourceUrl": "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5317"}, {"alias": "백일해", "body": "주요 증상｜처음엔 콧물과 가벼운 기침이 나다가 기침이 연달아 심하게 나고 기침 끝에 토하기도 해요.\n전파 경로｜주로 기침이나 재채기로 나온 침방울을 통해 다른 사람에게 옮아요.\n예방 수칙｜백일해 예방접종 기록을 확인하고 기침할 때는 입과 코를 가리세요. 특히 어린 아기와의 밀접 접촉에 주의하세요.", "source": "질병관리청 · 국가건강정보포털 · 백일해", "sourceUrl": "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6676"}, {"alias": "유행각결막염", "body": "주요 증상｜눈이 충혈되고 눈물이 나며 모래가 들어간 것처럼 불편할 수 있어요. 눈꺼풀이 붓기도 해요.\n전파 경로｜눈 분비물이 묻은 손이나 수건으로 다른 사람의 눈에 바이러스가 옮겨갈 수 있어요.\n예방 수칙｜씻지 않은 손으로 눈을 비비지 마세요. 체육 시간에도 수건이나 세면도구를 친구와 함께 쓰지 마세요.", "source": "질병관리청 · 국가건강정보포털 · 유행각결막염", "sourceUrl": "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5270"}];
DISEASES.forEach((d,i)=>d.aliases.push(HEALTH[i].alias));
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
const uid=()=>require('node:crypto').randomUUID();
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
function seed(){
 const base={rev:1,scope:'all',grade:'',classNo:'',course:'',diseaseId:'',source:'',sourceUrl:'',publishedDate:today(),validFrom:today(),validTo:'',reviewBy:addDays(45),category:'',eventStart:'',eventEnd:'',location:'',status:'published',author:'작성자',updatedAt:new Date().toISOString(),reviewNote:''};
 const make=(id,type,schoolId,title,body,extra={})=>({...base,id,seriesId:id,type,schoolId,title,body,...extra});
 return {schema:2,records:[
 ...DISEASES.map((d,i)=>make('common-'+d.id,'disease','common',d.name+(['flu','mumps'].includes(d.id)?' ('+HEALTH[i].alias+')':''),HEALTH[i].body,{diseaseId:d.id,source:HEALTH[i].source,sourceUrl:HEALTH[i].sourceUrl,publishedDate:'2026-12-28',reviewBy:'2027-06-28',author:'Healthcool',reviewNote:HEALTH[i].source+' 요약'})),






 ],audit:[]};
}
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
function addAudit(db,r,role,action){db.audit.unshift({id:uid(),at:new Date().toISOString(),actor:role==='teacher'?'검수 담당자':'자료 작성자',action,title:r.title,schoolId:r.schoolId});db.audit=db.audit.slice(0,300);}
function transitionRecord(db,id,action,role,note=''){
 const r=db.records.find(x=>x.id===id);
 if(!r)throw Error('자료를 찾을 수 없습니다.');
 if(action==='submit'){
   if(!['draft','rejected'].includes(r.status))throw Error('초안 또는 반려 자료만 검수 요청할 수 있습니다.');
   const errors=validateRecord(r);if(errors.length)throw Error(errors.join(' '));
   r.status='pending';r.reviewNote='';
 }else if(action==='approve'||action==='reject'||action==='archive'){
   if(role!=='teacher')throw Error('검수 담당자만 실행할 수 있습니다.');
   if(action==='archive'){
     if(r.status!=='published')throw Error('공개 승인된 자료만 공개 종료할 수 있습니다.');
     if(!note.trim())throw Error('공개 종료 사유를 입력하세요.');
     r.status='archived';r.reviewNote=note.trim();
   }else{
     if(r.status!=='pending')throw Error('검수 대기 자료만 처리할 수 있습니다.');
     if(action==='reject'){
       if(!note.trim())throw Error('반려 사유를 입력하세요.');
       r.status='rejected';r.reviewNote=note.trim();
     }else{
       const errors=validateRecord(r);
       if(r.validFrom>today())errors.push('적용 시작일은 오늘 또는 이전 날짜로 선택하세요.');
       if(r.validTo&&r.validTo<today())errors.push('적용 기간이 종료되었습니다.');
       if(r.reviewBy<today())errors.push('재검토 예정일이 지났습니다.');
       if(errors.length)throw Error(errors.join(' '));
       if(db.records.some(x=>x.seriesId===r.seriesId&&x.rev>=r.rev&&x.id!==r.id&&['published','superseded','archived'].includes(x.status)))throw Error('더 최신 버전이 존재합니다.');
       for(const old of db.records)if(old.seriesId===r.seriesId&&old.id!==r.id&&old.status==='published'){old.status='superseded';old.updatedAt=new Date().toISOString();}
       r.status='published';r.reviewNote=note.trim()||'승인';
     }
   }
 }else throw Error('지원하지 않는 작업입니다.');
 r.updatedAt=new Date().toISOString();
 addAudit(db,r,role,({submit:'검수 요청',approve:'승인 및 공개',reject:'반려',archive:'공개 종료'})[action]);
 return r;
}
function createRevision(db,id){
 const old=db.records.find(x=>x.id===id);
 if(!old||!['published','archived'].includes(old.status))throw Error('승인된 자료에서만 수정 버전을 만들 수 있습니다.');
 if(db.records.some(x=>x.seriesId===old.seriesId&&['draft','pending','rejected'].includes(x.status)))throw Error('이미 진행 중인 수정본이 있습니다. 기존 수정본을 이용하세요.');
 const rev=Math.max(...db.records.filter(x=>x.seriesId===old.seriesId).map(x=>x.rev))+1;
 const r={...clone(old),id:uid(),rev,status:'draft',reviewNote:'',author:'자료 작성자',updatedAt:new Date().toISOString(),validFrom:today()};
 db.records.push(r);addAudit(db,r,'editor','수정 초안 생성');return r;
}

module.exports={TYPES,seed,validateRecord,addAudit,transitionRecord,createRevision,availability,uid,today};
