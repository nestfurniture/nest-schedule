let CREW=[];
let jobs=[],files=[],money={},pending=[],sb=null,calY,calM,editing=null,loaded=false;
let uid="",isAdmin=false,migrated=true,curTab="board";
const BUCKET="job-files",MAX_BYTES=50*1024*1024,KINDS={drawing:"도면",estimate:"견적서"};
const STAGES=["실측","시공 전","시공 후","마감","AS","기타"];
const PAY_LABELS=["계약금","중도금","잔금","추가금"];
const COST_CATS=["자재비","시공 인건비","추가 투입 인건비","외주·가공","운반·기타"];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const now=new Date();let TODAY=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
calY=now.getFullYear();calM=now.getMonth();
const fmt=d=>d?d.slice(5).replace("-","/"):"—";
const addDays=(d,n)=>{const t=new Date(d+"T12:00:00");t.setDate(t.getDate()+n);return `${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}`};
const dayDiff=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
const sub=j=>[j.item,j.addr].filter(Boolean).map(esc).join(" · ");
/* 고객 전화번호: 숫자만 적어도 010-1234-5678 꼴로 맞춤. 보기 화면에서 누르면 전화·문자 */
function fmtTel(v){const t=String(v||"").trim(),d=t.replace(/\D/g,"");if(!/^[\d\s.-]+$/.test(t))return t;
  if(/^02\d{7,8}$/.test(d))return d.replace(/^(02)(\d{3,4})(\d{4})$/,"$1-$2-$3");
  if(/^0\d{9,10}$/.test(d))return d.replace(/^(0\d{2})(\d{3,4})(\d{4})$/,"$1-$2-$3");return t;}
const telNum=v=>{const m=String(v||"").match(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/);return m?m[0].replace(/\D/g,""):"";};
const telBtns=v=>{const n=telNum(v);return n?`<a class="btn ghost sm" href="tel:${n}">전화</a><a class="btn ghost sm" href="sms:${n}">문자</a>`:"";};
const WD="일월화수목금토";
/* 빨간날 (공휴일 · 대체공휴일 · 선거일). 한국천문연구원 월력요항 기준, 2028년은 예정. 해마다 새 해 줄을 더하고, 임시공휴일이 정해지면 넣기.
   값: 이름 또는 [이름, 휴대폰 달력에 쓸 짧은 이름] */
const HOLI=(()=>{const o={},S="대체공휴일",add=(y,list)=>list.split(";").forEach(p=>{const [md,...nm]=p.trim().split(" ");const v=nm.join(" ");o[`${y}-${md}`]=v.includes("|")?v.split("|"):v;});
  add(2025,"01-01 신정;01-27 임시공휴일|임시;01-28 설날;01-29 설날;01-30 설날;03-01 삼일절;03-03 "+S+"|대체;05-05 어린이날 · 부처님오신날|어린이;05-06 "+S+"|대체;06-03 대통령선거|선거;06-06 현충일;08-15 광복절;10-03 개천절;10-05 추석;10-06 추석;10-07 추석;10-08 "+S+"|대체;10-09 한글날;12-25 성탄절");
  add(2026,"01-01 신정;02-16 설날;02-17 설날;02-18 설날;03-01 삼일절;03-02 "+S+"|대체;05-01 노동절;05-05 어린이날|어린이;05-24 부처님오신날|부처님;05-25 "+S+"|대체;06-03 지방선거|선거;06-06 현충일;07-17 제헌절;08-15 광복절;08-17 "+S+"|대체;09-24 추석;09-25 추석;09-26 추석;10-03 개천절;10-05 "+S+"|대체;10-09 한글날;12-25 성탄절");
  add(2027,"01-01 신정;02-06 설날;02-07 설날;02-08 설날;02-09 "+S+"|대체;03-01 삼일절;05-01 노동절;05-03 "+S+"|대체;05-05 어린이날|어린이;05-13 부처님오신날|부처님;06-06 현충일;07-17 제헌절;07-19 "+S+"|대체;08-15 광복절;08-16 "+S+"|대체;09-14 추석;09-15 추석;09-16 추석;10-03 개천절;10-04 "+S+"|대체;10-09 한글날;10-11 "+S+"|대체;12-25 성탄절;12-27 "+S+"|대체");
  add(2028,"01-01 신정;01-26 설날;01-27 설날;01-28 설날;03-01 삼일절;04-12 국회의원선거|선거;05-01 노동절;05-02 부처님오신날|부처님;05-05 어린이날|어린이;06-06 현충일;07-17 제헌절;08-15 광복절;10-02 추석;10-03 추석 · 개천절|추석;10-04 추석;10-05 "+S+"|대체;10-09 한글날;12-25 성탄절");
  return o;})();
const holi=ds=>{const v=HOLI[ds];return v?(Array.isArray(v)?v[0]:v):"";},holiS=ds=>{const v=HOLI[ds];return v?(Array.isArray(v)?v[1]:v):"";};
const dow=d=>new Date(d+"T12:00:00").getDay();
const fmtW=d=>d?`${fmt(d)}<span class="wk">(${WD[dow(d)]})</span>`:"—";
/* 실측 시간 (고객과 약속한 시각, "14:00"). 날짜 옆에 붙여 보여 줌 */
const mT=j=>j.m.date&&j.m.time?` ${j.m.time}`:"",mAt=j=>j.m.date?fmtW(j.m.date)+mT(j):"—",byMT=(a,b)=>(a.m.time||"99").localeCompare(b.m.time||"99");
const okTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||"")?t:"";
const short=j=>esc(j.name.replace(" 고객",""));
/* 시공 작업일: 시작~종료 중 토·일은 따로 체크한 경우에만 포함, '쉬는 날'로 뺀 날은 제외 */
function spanDays(i){const out=[];if(!i.start)return out;const end=i.end&&i.end>=i.start?i.end:i.start;
  for(let d=i.start,n=0;d<=end&&n<370;d=addDays(d,1),n++){const w=dow(d);if((w===6&&!i.sat)||(w===0&&!i.sun))continue;out.push(d);}return out;}
function workDays(j){const off=j.i.off||[];return spanDays(j.i).filter(d=>!off.includes(d));}
/* 그날 들어가는 시공자: 날짜별로 따로 정했으면 그 사람들, 아니면 기본 시공자 */
const crewOn=(j,d)=>Array.isArray(j.i.days&&j.i.days[d])?j.i.days[d]:j.i.crew;
const crewAll=j=>{const wd=workDays(j);return wd.length?[...new Set(wd.flatMap(d=>crewOn(j,d)))]:j.i.crew;};
const noCrewDays=j=>workDays(j).filter(d=>!crewOn(j,d).length);
const dayCustom=j=>Object.keys(j.i.days||{}).length>0||(j.i.off||[]).length>0;
/* 현장 상태: 종료(시공 마감 완료 체크, 또는 종료 처리) · 진행중(시공 시작한 뒤) · 대기중(시공 전, 날짜 미정 포함).
   정산(수금·매입)과는 따로: 수금이 남아도 시공이 끝나면 종료 현장 */
const ended=j=>!!(j.f.done||j.f.closed);
const jobStage=j=>ended(j)?"end":j.i.start&&j.i.start<=TODAY?"run":"wait";
const JOB_STAGE={wait:"대기중",run:"진행중",end:"종료"};
const stageTag=j=>{const s=jobStage(j);return`<span class="tag st-${s}">${JOB_STAGE[s]}</span>`;};
/* 진행 흐름: 문의 → 실측 → 설계·견적 → 도면 확정 → 생산 → 시공 대기 → 시공 → 정산 → 완료. 달력에는 넣지 않음.
   지금 단계 = 기록된 가장 뒤 단계의 다음. 시공일이 잡힌 현장은 계약한 것으로 봄. 정산 단계는 관리자에게만 */
const FLOW=[["ask","문의"],["msr","실측"],["des","설계·견적"],["dwg","도면 확정"],["prd","생산"],["rdy","시공 대기"],["ins","시공"],["set","정산"],["done","완료"]];
const FLOW_NAME=Object.fromEntries(FLOW);
const contracted=j=>!!(j.i.fl.ct||j.i.start);
function flowStage(j){const fl=j.i.fl;
  if(ended(j)){const m=moneyOf(j.id);return isAdmin&&billTotal(m)>0&&!settledM(m)?"set":"done";}
  if(j.i.start&&j.i.start<=TODAY)return"ins";
  if(fl.pr.ok)return"rdy";if(fl.dw.ok)return"prd";if(contracted(j))return"dwg";
  return j.m.done?"des":j.m.date?"msr":"ask";}
const flowTag=j=>{const s=flowStage(j);return`<span class="tag fl-tag fl-${s}">${FLOW_NAME[s]}</span>`;};
/* 지나온 표시: 실측 · 계약 · 도면 확정 · 생산 · 시공 · 마감 · 정산(관리자, 계약금액 있을 때) */
function flowSteps(j){const fl=j.i.fl,lw=lastWork(j),started=!!(j.i.start&&j.i.start<=TODAY);
  const s=[{l:"실측",ok:j.m.done,on:j.m.date,plan:j.m.date?`${fmt(j.m.date)}${mT(j)} 예정`:"",due:j.m.date},
    {l:"계약",ok:contracted(j),on:j.i.fl.ct},
    {l:"도면 확정",ok:!!fl.dw.ok,on:fl.dw.ok,plan:fl.dw.due?`${fmt(fl.dw.due)}까지`:"",due:fl.dw.due},
    {l:"생산",ok:!!fl.pr.ok,on:fl.pr.ok,plan:fl.pr.due?`납기 ${fmt(fl.pr.due)}`:"",due:fl.pr.due},
    {l:"시공",ok:started,on:j.i.start,plan:j.i.start?`${fmt(j.i.start)} 시작`:""},
    {l:"마감",ok:ended(j),plan:lw?`${fmt(lw)} 끝`:"",due:lw}];
  if(isAdmin){const m=moneyOf(j.id);if(billTotal(m)>0){const u=unpaidOf(m);s.push({l:"정산",ok:settledM(m),plan:u?`미수 ${won(u)}`:""});}}
  const last=s.map(x=>x.ok).lastIndexOf(true);
  s.forEach((x,i)=>{x.c=x.ok?"ok":i<last?"gap":i===last+1?"cur":"todo";x.late=x.c==="cur"&&!!x.due&&x.due<TODAY;});
  return s;}
function flowStrip(j){return`<ol class="fl-steps">${flowSteps(j).map(x=>{const d=x.ok?(x.on?fmt(x.on):""):x.c==="gap"?"기록 없음":x.plan||"";
  return`<li class="${x.c}${x.late?" late":""}"><span class="fl-l">${x.ok?"✓ ":""}${x.l}</span>${d?`<span class="fl-d">${d}</span>`:""}</li>`;}).join("")}</ol>`;}
function flowBar(j){const s=flowSteps(j);
  return`<span class="fl-bar" role="img" aria-label="${s.map(x=>`${x.l} ${x.ok?"됨":x.c==="gap"?"기록 없음":"전"}`).join(", ")}">${s.map(x=>`<i class="${x.c}"></i>`).join("")}</span>`;}
const range=j=>{if(!j.i.start)return"";const one=!j.i.end||j.i.end===j.i.start;const n=workDays(j).length;
  return (one?fmtW(j.i.start):`${fmtW(j.i.start)}~${fmtW(j.i.end)}`)+(one?"":` <span class="wk">· 작업 ${n}일</span>`);};
const COLORS=["orange","banana","avocado"];
const kc=j=>"k-"+(COLORS.includes(j.i.color)?j.i.color:"orange");
const asOpen=j=>j.f.as.filter(a=>!a.done);
const extraSum=j=>j.f.extra.reduce((a,e)=>a+(+e.people||0),0);
const noCrewSoon=j=>!ended(j)&&noCrewDays(j).some(d=>d>=TODAY&&d<=addDays(TODAY,7));
const thisWeek=j=>workDays(j).some(d=>d>=TODAY&&d<=addDays(TODAY,6));
function norm(id,d){d=d||{};return{id,name:d.name||"",item:d.item||"",addr:d.addr||"",
  m:{date:d.m?.date||"",done:!!d.m?.done,time:d.m?.date?okTime(d.m?.time):""},i:{start:d.i?.start||"",end:d.i?.end||"",crew:Array.isArray(d.i?.crew)?d.i.crew:[],sat:!!d.i?.sat,sun:!!d.i?.sun,color:COLORS.includes(d.i?.color)?d.i.color:"orange",
    gate:d.i?.gate||"",door:d.i?.door||"",tel:typeof d.i?.tel==="string"?d.i.tel:"",co:typeof d.i?.co==="string"?d.i.co.trim().slice(0,40):"",mgr:Array.isArray(d.i?.mgr)?d.i.mgr:[],days:normDays(d.i?.days),off:(Array.isArray(d.i?.off)?d.i.off:[]).filter(isDate),
    apps:(Array.isArray(d.i?.apps)?d.i.apps:[]).filter(a=>a&&a.id).map(a=>({id:String(a.id),type:a.type||"",model:a.model||"",spec:a.spec||"",...(typeof a.join==="boolean"?{join:a.join}:{})})),
    chk:Array.isArray(d.i?.chk)?d.i.chk.map(String).filter(Boolean):[],fl:normFl(d.i?.fl)},
  f:{done:!!d.f?.done,extra:Array.isArray(d.f?.extra)?d.f.extra:[],as:Array.isArray(d.f?.as)?d.f.as:[],asc:(Array.isArray(d.f?.asc)?d.f.asc:[]).filter(c=>c&&c.id).map(normCase),closed:isDate(d.f?.closed)?d.f.closed:"",closedBy:d.f?.closedBy==="auto"?"auto":d.f?.closed?"manual":""},createdAt:d.created_at||""};}
const isDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);
/* 도면 · 생산 (진행 흐름). jobs.i.fl 에 둠 (새 칸 없이): ct 계약일(수금에서 가져옴) · dw 설계 담당·도면 확정 목표일·확정일 · pr 생산 방식·외주처·납기·생산 완료일 */
const PR_HOW={own:"자체 공장",out:"외주",both:"자체 + 외주"};
function normFl(x){x=x&&typeof x==="object"?x:{};const dw=x.dw||{},pr=x.pr||{},str=v=>typeof v==="string"?v:"",dt=v=>isDate(v)?v:"";
  return{ct:dt(x.ct),dw:{by:str(dw.by),due:dt(dw.due),ok:dt(dw.ok)},pr:{how:PR_HOW[pr.how]?pr.how:"",out:str(pr.out),due:dt(pr.due),ok:dt(pr.ok)}};}
function normDays(o){const out={};if(o&&typeof o==="object")for(const k in o)if(isDate(k)&&Array.isArray(o[k]))out[k]=o[k].map(String).filter(Boolean);return out;}

/* 돈: 계약금액·입금·원가 (관리자만) */
const toNum=v=>+String(v??"").replace(/[^\d]/g,"")||0;
const comma=n=>n?n.toLocaleString("ko-KR"):"";
const won=n=>`${(n<0?"-":"")+Math.abs(n).toLocaleString("ko-KR")}원`;
const pct=(a,b)=>b?`${Math.round(a/b*100)}%`:"—";
const TAX_TXT={inv:"계산서",cash:"현금"};/* 입금마다 부가세: 아래 payVat 설명 */
/* 받을 날 자동: 계약금 = 계약일, 중도금 = 시공 시작일, 잔금 = 시공 끝나는 날(마지막 작업일).
   받을 날이 비어 있는 입금에만 넣고(auto 표시), 그 뒤 일정이 바뀌면 따라 바뀜. 받을 날을 직접 고치면 자동이 풀림 */
const AUTO_KINDS=["contract","start","end"],AUTO_OF={계약금:"contract",중도금:"start",잔금:"end"},AUTO_TXT={contract:"계약일",start:"시공 시작일",end:"시공 끝나는 날"};
const autoDate=(j,m,k)=>k==="contract"?m.contract.date:!j?"":k==="start"?j.i.start:(lastWork(j)||j.i.end);
function fillDues(j,m){let ch=false;
  const pays=m.pays.map(p=>{if(p.paid)return p;const k=p.auto||(!p.due&&AUTO_OF[p.label])||"";if(!k)return p;
    const d=autoDate(j,m,k)||"";if(!p.auto&&!d)return p;if(p.auto===k&&p.due===d)return p;ch=true;return{...p,auto:k,due:d};});
  return ch?{...m,pays}:null;}
function normMoney(d){d=d||{};const c=d.contract||{};
  return{contract:{date:c.date||"",amount:toNum(c.amount),vat:!!c.vat},
    pays:(Array.isArray(d.pays)?d.pays:[]).map(p=>({label:p.label||"계약금",amount:toNum(p.amount),due:p.due||"",paid:!!p.paid,paidOn:p.paidOn||"",...(AUTO_KINDS.includes(p.auto)?{auto:p.auto}:{}),...(TAX_TXT[p.tax]?{tax:p.tax}:{})})),
    costs:(Array.isArray(d.costs)?d.costs:[]).map(normCost)};}
/* 매입 한 줄: 항목·금액·메모 + (있을 때만) 거래처 v, 매입일 d, 입고 예정 due, 입고일 got, 지급 paid·paidOn */
function normCost(x){x=x||{};const o={cat:x.cat||COST_CATS[0],amount:toNum(x.amount),note:x.note||""},v=String(x.v||"").trim();
  if(v)o.v=v;["d","due","got"].forEach(k=>{if(isDate(x[k]))o[k]=x[k];});
  if(x.paid){o.paid=true;o.paidOn=isDate(x.paidOn)?x.paidOn:"";}
  return o;}
const moneyOf=id=>money[id]||normMoney();
/* 부가세 (2026-12-30 사장님 요청): 계약금액은 늘 부가세 뺀 금액. 입금마다 tax = 'inv' 계산서(부가세 10%를 더 받음) · 'cash' 현금 매출(부가세 없음) · 없으면 미정.
   입금 금액(amount)은 부가세 뺀 금액이고, 계산서를 고르면 부가세가 그 위에 더해짐. 고르지 않아도 수금 처리는 됨(미정은 부가세 없이 계산).
   예전 '부가세 별도' 계약(contract.vat)은 입금 금액에 부가세가 이미 들어 있어서 예전대로 계산(정산 보기에서 '입금마다 고르기'로 바꾸기 전까지) */
const payVat=(m,p)=>!m.contract.vat&&p.tax==="inv"?Math.round(p.amount/10):0;
const payIn=(m,p)=>p.amount+payVat(m,p);
const planTotal=m=>Math.round(m.contract.amount*(m.contract.vat?1.1:1));
const billTotal=m=>{const b=planTotal(m);return b?b+m.pays.reduce((a,p)=>a+payVat(m,p),0):0;};
const vatOf=m=>billTotal(m)-m.contract.amount;
const received=m=>m.pays.filter(p=>p.paid).reduce((a,p)=>a+payIn(m,p),0);
const unpaidOf=m=>Math.max(0,billTotal(m)-received(m));
const costSum=m=>m.costs.reduce((a,x)=>a+x.amount,0);
const overdue=m=>m.pays.filter(p=>!p.paid&&p.due&&p.due<TODAY);
const hasMoney=m=>m.contract.amount>0||m.pays.length>0||m.costs.length>0;
function payTotals(){let bill=0,recv=0,unpaid=0,lateN=0,lateAmt=0;
  jobs.forEach(j=>{const m=moneyOf(j.id);bill+=billTotal(m);recv+=received(m);unpaid+=unpaidOf(m);overdue(m).forEach(p=>{lateN++;lateAmt+=payIn(m,p)})});
  return{bill,recv,unpaid,lateN,lateAmt};}
function payTag(j){const m=moneyOf(j.id),t=billTotal(m);if(!t)return`<span class="hint">미입력</span>`;
  const u=unpaidOf(m);if(!u)return`<span class="tag ok">완납</span>`;
  return overdue(m).length?`<span class="tag late">지연 · 미수 ${won(u)}</span>`:`<span class="tag soon">미수 ${won(u)}</span>`;}

/* 시공자별: 사람 → 날짜 → 그날 들어가는 현장/AS */
function crewMap(from,to){const map={};const add=(n,d,it)=>{(map[n]??={});(map[n][d]??=[]).push(it)};
  jobs.forEach(j=>{workDays(j).forEach(d=>{if(d<from||d>to)return;const cr=crewOn(j,d);if(cr.length)cr.forEach(c=>add(c,d,{t:"i",j}));else add("",d,{t:"i",j});});
    j.f.as.forEach(a=>{if(a.date&&a.date>=from&&a.date<=to)add(a.crew||"",a.date,{t:"a",j,a});});});
  return map;}
const clashAt=items=>new Set(items.filter(x=>!(x.t==="a"&&x.a.done)).map(x=>x.j.id)).size>=2;
function clashList(from,to){const m=crewMap(from,to),out=[];
  for(const n in m){if(!n)continue;for(const d in m[n])if(clashAt(m[n][d]))out.push({n,d});}return out;}

function measureTag(j){if(!j.m.date)return`<span class="tag wait">날짜 미정</span>`;
  if(j.m.done)return`<span class="tag ok">완료</span>`;
  return j.m.date<TODAY?`<span class="tag late">지남·미완료</span>`:`<span class="tag wait">예정</span>`;}
function crewHtml(j){if(!j.i.start)return`<span class="tag wait">시공일 미정</span>`;
  const all=crewAll(j),none=noCrewDays(j).length;
  if(!all.length)return`<span class="tag ${noCrewSoon(j)?"late":"soon"}">미배정</span>`;
  return`<span class="tag ok">배정</span><span class="crew">${all.map(esc).join(", ")}</span>`+(none?`<span class="tag ${noCrewSoon(j)?"late":"soon"}">미배정 ${none}일</span>`:"")+(dayCustom(j)?`<span class="hint">날짜별</span>`:"");}
function finishTag(j){if(j.f.done)return`<span class="tag ok">완료</span>`;
  if(j.i.end&&j.i.end<TODAY)return`<span class="tag soon">마감 중</span>`;
  return`<span class="tag wait">시공 전</span>`;}
function asTag(j){const o=asOpen(j);if(!o.length)return"";const next=o.map(a=>a.date).filter(Boolean).sort()[0];
  return`<span class="tag ${next&&next<TODAY?"late":"soon"}">AS ${o.length}건${next?` · ${fmt(next)}`:""}</span>`;}
function extraHtml(j){const n=extraSum(j);if(!n)return`<span class="hint">없음</span>`;
  return`<span class="tag soon">+${n}명 · ${j.f.extra.length}회</span>`;}

const filesOf=(jobId,kind)=>files.filter(f=>f.job_id===jobId&&(!kind||f.kind===kind));
function fileCount(j){const parts=[["drawing","도면"],["estimate","견적"],["photo","사진"]].map(([k,l])=>{const n=filesOf(j.id,k).length;return n?`${l} ${n}`:""}).filter(Boolean);
  return parts.length?`<span class="fcount">${parts.join(" · ")}</span>`:`<span class="hint">없음</span>`;}
const fsize=b=>b>=1048576?(b/1048576).toFixed(1)+"MB":Math.max(1,Math.round(b/1024))+"KB";

/* 위쪽 분류: 누르면 현장 목록을 그 분류만 보여 줌 (다시 누르면 전체). 기본은 종료 현장을 뺀 전체 */
let boardCat="";
function clashIds(){const m=crewMap(TODAY,addDays(TODAY,60)),clash=new Set();
  for(const n in m){if(!n)continue;for(const d in m[n])if(clashAt(m[n][d]))m[n][d].forEach(x=>clash.add(x.j.id));}
  return clash;}
function catDefs(clash=clashIds()){
  return[["wait","대기중인 현장","",j=>jobStage(j)==="wait"],["run","진행중인 현장","",j=>jobStage(j)==="run"],["end","종료 현장","",j=>jobStage(j)==="end"],
    ["as","AS","soon",j=>asOpen(j).length>0],["nocrew","시공자 미배정","late",j=>!ended(j)&&noCrewDays(j).some(d=>d>=TODAY)],["clash","시공자 겹침","late",j=>clash.has(j.id)]];}
/* 현장 검색: 이름·품목·주소·고객 전화·시공자·현장 담당자. 검색할 때는 종료 현장도 같이 찾음. 전화는 숫자만 맞아도 찾음 */
let boardQ="";
function qHit(j){const q=boardQ.trim().toLowerCase();if(!q)return true;
  if([j.name,j.item,j.addr,j.i.tel,...crewAll(j),...j.i.mgr].join(" ").toLowerCase().includes(q))return true;
  const d=q.replace(/[^\d]/g,"");return d.length>=3&&d.length===q.replace(/[\s-]/g,"").length&&[j.i.tel,...j.i.mgr].some(t=>String(t||"").replace(/\D/g,"").includes(d));}
function render(){renderBoard();
  renderCal();renderAs();
  if(isAdmin){renderPay();renderVend();renderSales();renderWage();renderEst();renderBank();}
  renderDwg();$("coList").innerHTML=coNames().map(n=>`<option value="${esc(n)}">`).join("");
  $("vendList").innerHTML=isAdmin?vendNames().map(n=>`<option value="${esc(n)}">`).join(""):"";
  renderHome();renderTodo();
  if(viewing)renderView();
  if(crewAs||acctWait())renderMine();
}
/* 휴대폰 현장 목록은 한 현장에 한두 줄: 윗줄 = 이름·상태·다음 날짜, 아랫줄 = 품목·주소 + 확인할 것만.
   자세한 내용(시공자·파일·수금 등)은 현장을 누르면 보임. PC 표는 그대로 */
function nextHtml(j){const lw=lastWork(j),wd=workDays(j);
  if(ended(j)){const d=j.f.closed||lw;return d?`<span class="hint">종료 ${fmt(d)}</span>`:"";}
  if(wd.includes(TODAY))return`<b class="cs-today">오늘 시공</b>${lw>TODAY?` <span class="d">~${fmtW(lw)}</span>`:""}`;
  if(j.i.start&&j.i.start<=TODAY)return lw&&lw<TODAY?`<span class="d">시공 끝 ${fmtW(lw)}</span>`:`<span class="d">시공 중 ~${fmtW(lw)}</span>`;
  if(j.i.start){const one=!j.i.end||j.i.end===j.i.start;return`<span class="d"><i class="dot k ${kc(j)}"></i> 시공 ${fmtW(j.i.start)}${one?"":`~${fmtW(j.i.end)}`}</span>`;}
  if(j.m.date&&!j.m.done)return j.m.date===TODAY?`<b class="cs-today">오늘 실측${mT(j)}</b>`:`<span class="d">실측 ${mAt(j)}</span>`;
  return`<span class="hint">${contracted(j)||j.m.done?"시공일 미정":"날짜 미정"}</span>`;}
function probHtml(j,clash){const t=[];
  if(!ended(j)){
    if(flowStage(j)==="msr"&&j.m.date<TODAY)t.push(`<span class="tag late">실측 지남</span>`);
    const nc=noCrewDays(j).filter(d=>d>=TODAY).length;if(nc)t.push(`<span class="tag ${noCrewSoon(j)?"late":"soon"}">시공자 미배정${nc<workDays(j).length?` ${nc}일`:""}</span>`);
    if(clash.has(j.id))t.push(`<span class="tag late">시공자 겹침</span>`);
    const lw=lastWork(j);if(lw&&lw<TODAY)t.push(`<span class="tag soon">마감 완료 체크 전</span>`);
    if(prLate(j))t.push(`<span class="tag late">납기가 시공보다 늦음</span>`);}
  t.push(asTag(j),clTag(j));
  if(isAdmin){const m=moneyOf(j.id),u=unpaidOf(m);
    if(u&&overdue(m).length)t.push(`<span class="tag late">수금 지연 ${won(u)}</span>`);else if(u&&ended(j))t.push(`<span class="tag soon">미수 ${won(u)}</span>`);}
  return t.filter(Boolean).join("");}
function cardHtml(j,clash){const s=sub(j),p=probHtml(j,clash);
  return`<button class="card cs${noCrewSoon(j)?" flag":""}" data-j="${esc(j.id)}">
    <span class="cs-top"><b class="cs-name">${esc(j.name)} ${stageTag(j)}</b><span class="cs-next">${nextHtml(j)}</span></span>${s||p?`
    <span class="cs-sub">${s?`<small>${s}</small>`:""}${p}</span>`:""}</button>`;}
function renderBoard(){
  const clash=clashIds(),cats=catDefs(clash),cur=cats.find(c=>c[0]===boardCat);if(!cur)boardCat="";
  $("summary").innerHTML=cats.map(([k,label,tone,fn])=>{const n=jobs.filter(fn).length;
    return`<button class="chip ${n&&tone?tone:""}${k===boardCat?" on":""}" type="button" data-cat="${k}" aria-pressed="${k===boardCat}">${label} <b>${n}</b></button>`;}).join("");
  const q=boardQ.trim(),shown=(cur?jobs.filter(cur[3]):q?jobs:jobs.filter(j=>!ended(j))).filter(qHit),closedN=jobs.filter(ended).length;
  $("catNote").innerHTML=q?`‘${esc(q)}’ 검색 결과 ${shown.length}곳${cur?` (<b>${cur[1]}</b> 안에서)`:" (종료 현장 포함)"}. <button class="linkish" type="button" id="qClear">검색 지우기</button>`
    :cur?`<b>${cur[1]}</b>만 보고 있어요 (${shown.length}곳). <button class="linkish" type="button" data-cat="${cur[0]}">전체 보기</button>`
    :closedN?`종료된 현장 ${closedN}곳은 위의 <b>종료 현장</b>을 누르면 보여요.`:"";
  $("catNote").hidden=!$("catNote").innerHTML;
  const key=j=>(noCrewSoon(j)?"0":"1")+(ended(j)?"1":"0")+(j.i.start||j.m.date||"9"),endDay=j=>j.f.closed||lastWork(j)||"";
  const sorted=[...shown].sort((a,b)=>boardCat==="end"?endDay(b).localeCompare(endDay(a)):key(a).localeCompare(key(b)));
  $("catEmpty").hidden=!(loaded&&jobs.length&&!sorted.length);$("catEmpty").textContent=q?`‘${q}’에 맞는 현장이 없어요.`:"이 분류에 해당하는 현장이 없어요.";
  const empty=loaded&&!jobs.length;
  $("empty").hidden=!empty;
  $("thead").innerHTML=`<tr><th>현장</th><th>실측일</th><th>시공 기간</th><th>시공자</th><th>마감</th><th>추가 투입</th><th>파일 · 사진</th>${isAdmin?"<th>수금</th>":""}</tr>`;
  $("tbody").innerHTML=sorted.map(j=>`<tr data-j="${esc(j.id)}" tabindex="0">
    <td class="job"><b>${esc(j.name)} ${stageTag(j)}</b><small>${sub(j)}</small></td>
    <td><div class="cell"><span class="d">${mAt(j)}</span>${measureTag(j)}</div></td>
    <td><span class="d">${j.i.start?`<i class="dot k ${kc(j)}"></i> `:""}${range(j)||"—"}</span></td>
    <td><div class="cell">${crewHtml(j)}</div></td>
    <td><div class="cell">${finishTag(j)}${asTag(j)}${clTag(j)}</div></td>
    <td>${extraHtml(j)}</td>
    <td>${fileCount(j)}</td>${isAdmin?`<td>${payTag(j)}</td>`:""}</tr>`).join("");
  $("cards").innerHTML=sorted.map(j=>cardHtml(j,clash)).join("");
}
$("q").addEventListener("input",()=>{boardQ=$("q").value;renderBoard();});
$("q").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("q").blur();}if(e.key==="Escape"&&$("q").value){$("q").value="";boardQ="";renderBoard();}});
document.addEventListener("click",e=>{if(e.target.id==="qClear"){$("q").value="";boardQ="";renderBoard();}});
/* 월별 달력: 보기 전용. 날짜를 누르면 그날 일정만 보여줌 (수정은 현장 목록에서) */
let selDay="",dayFrom=null;
/* 시공자 화면 달력(업데이트 18 '달력 보기'): 자기 일정만. 자기 시공일만 남기고(나머지 날은 쉬는 날로), 자기 AS만, 실측·추가 투입은 뺌 */
const calMine=n=>j=>{const mine=new Set(myDays(j,n));return{...j,m:{...j.m,date:""},i:{...j.i,off:[...(j.i.off||[]),...spanDays(j.i).filter(d=>!mine.has(d))]},f:{...j.f,extra:[],as:(j.f.as||[]).filter(a=>a&&a.crew===n&&a.date)}};};
const calJobs=()=>crewAs?jobs.map(calMine(crewAs)).filter(j=>workDays(j).length||j.f.as.length):jobs;
function dayItems(ds){const out=[],cj=calJobs();
  cj.filter(j=>j.m.date===ds).sort(byMT).forEach(j=>out.push({t:"m",j}));
  cj.forEach(j=>{if(workDays(j).includes(ds))out.push({t:"i",j});});
  cj.forEach(j=>j.f.as.forEach(a=>{if(a.date===ds)out.push({t:"a",j,a});}));
  cj.forEach(j=>j.f.extra.forEach(x=>{if(x.date===ds)out.push({t:"x",j,x});}));
  return out;}
/* 달력(칸 막대 · 날짜 팝업)에는 실측을 안 보여 줌 (2026-12-21 사장님 요청). 실측은 오늘 할 일 · 현장 목록 · 현장 보기에서 봄 */
const calItems=ds=>dayItems(ds).filter(x=>x.t!=="m");
/* 같은 현장의 연속된 시공일은 한 주 안에서 막대 하나로 이어서 그림. 그날 시공자가 바뀌면 막대 안에서 나눠 표시 */
function renderCal(){
  $("calTitle").textContent=`${calY}년 ${calM+1}월`;
  const first=new Date(calY,calM,1),start=new Date(first);start.setDate(1-first.getDay());
  let h="일월화수목금토".split("").map((d,k)=>`<div class="dow${k===0?" sun":""}">${d}</div>`).join("");
  const weeks=Math.ceil((first.getDay()+new Date(calY,calM+1,0).getDate())/7),ord={i:0,a:1,x:2},cj=calJobs();
  const wd=new Map(cj.map(j=>[j.id,new Set(workDays(j))]));
  for(let w=0;w<weeks;w++){
    const dd=[...Array(7)].map((_,k)=>{const d=new Date(start);d.setDate(start.getDate()+w*7+k);return d;}),ds=dd.map(d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`);
    const items=[];
    cj.forEach(j=>{const set=wd.get(j.id);for(let k=0;k<7;k++){if(!set.has(ds[k]))continue;let e=k;while(e<6&&set.has(ds[e+1]))e++;
      items.push({t:"i",j,s:k,e,cl:k===0&&set.has(addDays(ds[0],-1)),cr:e===6&&set.has(addDays(ds[6],1))});k=e;}});
    ds.forEach((d,k)=>cj.forEach(j=>{j.f.as.forEach(a=>{if(a.date===d)items.push({t:"a",j,a,s:k,e:k});});j.f.extra.forEach(x=>{if(x.date===d)items.push({t:"x",j,x,s:k,e:k});});}));
    items.sort((a,b)=>(a.t==="i"?0:1)-(b.t==="i"?0:1)||a.s-b.s||(b.e-b.s)-(a.e-a.s)||ord[a.t]-ord[b.t]||(a.j.i.start||"").localeCompare(b.j.i.start||""));
    const lanes=[];items.forEach(it=>{let L=0;while((lanes[L]||[]).some(o=>o.s<=it.e&&it.s<=o.e))L++;(lanes[L]=lanes[L]||[]).push(it);it.L=L;});
    const pos=(s,e,L)=>`style="grid-column:${s+1}/${e+2};grid-row:${L+2}" data-ds="${ds.slice(s,e+1).join(" ")}"`;
    const ev=items.map(x=>{const j=x.j;
      if(x.t==="i"){const subs=[];for(let k=x.s;k<=x.e;k++){const cr=crewOn(j,ds[k]),key=cr.join("·"),u=subs[subs.length-1];if(u&&u.key===key)u.e=k;else subs.push({s:k,e:k,key,cr});}
        return subs.map((u,n)=>{const who=u.cr.length?u.cr.join("·"):"미배정",jl=n>0||x.cl,jr=n<subs.length-1||x.cr;
          return`<div class="ev i ${kc(j)}${u.cr.length?"":" none"}${jl?" jl":""}${jr?" jr":""}${n>0?" sub":""}${u.e-u.s>=2?" w3":""}" ${pos(u.s,u.e,x.L)}>${n?`&#8203;<span class="evc">${esc(who)}</span>`:`${short(j)}<span class="evc"> · ${esc(who)}</span>`}</div>`;}).join("");}
      if(x.t==="a")return`<div class="ev a ${x.a.done?"done":""}" ${pos(x.s,x.e,x.L)}><span class="evp">AS </span>${short(j)}<span class="evc">${x.a.crew?` · ${esc(x.a.crew)}`:""}</span></div>`;
      return`<div class="ev x ${kc(j)}" ${pos(x.s,x.e,x.L)}>+${+x.x.people}명 ${short(j)}</div>`;}).join("");
    h+=`<div class="wk" style="grid-template-rows:var(--nh)${lanes.length?` repeat(${lanes.length},auto)`:""} 1fr">`+dd.map((d,k)=>{const hn=holi(ds[k]),we=k===0||k===6||!!hn,n=calItems(ds[k]).length;
      return`<div class="day ${d.getMonth()!==calM?"other":""} ${ds[k]===TODAY?"today":""} ${we?"we":""}${k===0||hn?" red":""} ${ds[k]===selDay?"sel":""}" style="grid-column:${k+1}" data-day="${ds[k]}" role="button" tabindex="0" aria-label="${d.getMonth()+1}월 ${d.getDate()}일${hn?` ${esc(hn)}`:""} 일정 ${n}건"><div class="dh"><span class="n">${d.getDate()}</span>${hn?`<span class="hn" title="${esc(hn)}"><span class="hl">${esc(hn)}</span><span class="hs">${esc(holiS(ds[k]))}</span></span>`:""}</div></div>`;}).join("")+ev+`</div>`;}
  $("cal").innerHTML=h;
}
function openDay(ds){selDay=ds;
  const [y,m]=ds.split("-").map(Number);if(y!==calY||m-1!==calM){calY=y;calM=m-1;}
  renderCal();
  const items=calItems(ds),by=t=>items.filter(x=>x.t===t);
  const place=j=>sub(j)?`<small>${sub(j)}</small>`:"",nm=j=>crewAs?`<b class="jv-plain">${esc(j.name)}</b>`:jvName(j);
  const sec=(title,list,fn)=>list.length?`<div class="dsec"><h3>${title} <span class="hint">${list.length}곳</span></h3><ul class="dlist">${list.map(fn).join("")}</ul></div>`:"";
  $("dayTitle").innerHTML=`${+ds.slice(5,7)}월 ${+ds.slice(8)}일 <span class="wk">(${WD[dow(ds)]})</span>${holi(ds)?` <span class="hol-tag">${esc(holi(ds))}</span>`:""}`;
  $("dayBody").innerHTML=(
    sec("시공",by("i"),x=>{const wd=workDays(x.j),k=wd.indexOf(ds)+1;
      const cr=crewOn(x.j,ds);
      return`<li><i class="dot k ${kc(x.j)}"></i><div>${nm(x.j)}${place(x.j)}<div class="dmeta">${cr.length?`시공자 ${cr.map(esc).join(", ")}`:`<span class="tag late">시공자 미배정</span>`}<span class="hint">${wd.length>1?`작업 ${wd.length}일 중 ${k}일째`:"하루 작업"}</span></div>${crewAs?"":`<button class="btn ghost sm cp-msg" type="button" data-msg="${esc(x.j.id)}">시공자 문자 복사</button>${clOf(x.j.id)?` <button class="btn ghost sm cp-msg" type="button" data-clmsg="${esc(x.j.id)}">체크리스트 문자 복사</button>`:""}`}</div></li>`})+
    sec("AS",by("a"),x=>`<li><i class="dot" style="background:var(--c-as)"></i><div>${nm(x.j)}${place(x.j)}<div class="dmeta">담당 ${esc(x.a.crew||"미정")}${x.a.note?` · ${esc(x.a.note)}`:""}${x.a.done?` <span class="tag ok">완료</span>`:""}</div></div></li>`)+
    sec("마감 추가 투입",by("x"),x=>`<li><i class="dot ring ${kc(x.j)}"></i><div>${nm(x.j)}${place(x.j)}<div class="dmeta">추가 ${+x.x.people}명${x.x.note?` · ${esc(x.x.note)}`:""}</div></div></li>`)
  )||`<p class="sub" style="margin:0">이날은 잡힌 일정이 없어요.</p>`;
  if($("daySheet").hidden){dayFrom=document.activeElement;$("daySheet").hidden=false;document.body.style.overflow="hidden";$("dayClose").focus();}
}
function closeDay(){$("daySheet").hidden=true;document.body.style.overflow="";selDay="";renderCal();
  if(dayFrom&&dayFrom.isConnected&&dayFrom.focus)dayFrom.focus({preventScroll:true});dayFrom=null;}
document.addEventListener("click",e=>{const c=e.target.closest("[data-day]");if(c)openDay(c.dataset.day);});
document.addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ")&&e.target.dataset&&e.target.dataset.day){e.preventDefault();openDay(e.target.dataset.day);return;}
  if($("daySheet").hidden)return;
  if(e.key==="Escape")closeDay();});
$("dayClose").onclick=closeDay;
$("dayPrev").onclick=()=>openDay(addDays(selDay,-1));
$("dayNext").onclick=()=>openDay(addDays(selDay,1));
$("daySheet").addEventListener("click",e=>{if(e.target===$("daySheet"))closeDay();});

/* 현장 보기: 목록에서 누르면 먼저 내용만 보여 주고, '수정'을 눌러야 입력 화면이 열림 (휴대폰 키패드가 바로 뜨지 않게) */
let viewing=null,viewFrom=null;
const jvName=j=>`<button type="button" class="linkish jv-name" data-jv="${esc(j.id)}">${esc(j.name)}</button>`;
/* 정산·결산 화면에서 현장을 누르면 '정산 보기'(수금·매입·이익·견적서·종료만), 그 밖에서는 '현장 보기' */
let viewMode="site",msAdd=false,msErr="";
const MONEY_TABS=["pay","wage","vend","sales","exp"];
const costIn=m=>m.costs.length>0;
/* 정산 종료: 받을 돈을 다 받음. 현장 종료와는 따로.
   2026-11부터 현장별 매입은 적어도 되고 안 적어도 됨(자재·외주비는 회사 지출에 월별로 적어도 결산 매입에 들어감) */
const settledM=m=>billTotal(m)>0&&!unpaidOf(m);
const settleTag=j=>settledM(moneyOf(j.id))?`<span class="tag st-end">정산 종료</span>`:`<span class="tag st-run">정산 중</span>`;
function openView(j,mode){viewing=j.id;qc={jid:j.id,done:[],err:""};msAdd=false;msErr="";if(qe.jid!==j.id)qe={jid:j.id,k:"",err:"",warn:"",warnKey:"",done:null};
  viewMode=isAdmin&&(mode==="money"||(!mode&&MONEY_TABS.includes(curTab)))?"money":"site";renderView();
  if($("jobSheet").hidden){viewFrom=document.activeElement;$("jobSheet").hidden=false;document.body.style.overflow="hidden";$("jvClose").focus({preventScroll:true});}}
function closeView(){$("jobSheet").hidden=true;viewing=null;qc={jid:"",done:[],err:""};if($("daySheet").hidden)document.body.style.overflow="";
  if(viewFrom&&viewFrom.isConnected&&viewFrom.focus)viewFrom.focus({preventScroll:true});viewFrom=null;}
function renderView(){const j=jobs.find(x=>x.id===viewing);if(!j){if(!$("jobSheet").hidden)closeView();return;}
  if(viewMode==="money"&&isAdmin)return renderMoneyView(j);
  const kv=(k,v)=>v?`<dt>${k}</dt><dd>${v}</dd>`:"",li=a=>a.length?`<ul class="jv-list">${a.map(x=>`<li>${x}</li>`).join("")}</ul>`:"";
  const off=j.i.off||[],days=dayCustom(j)?spanDays(j.i).map(d=>{const cr=crewOn(j,d);return`<span class="d">${fmtW(d)}</span> ${off.includes(d)?`<span class="tag wait">쉬는 날</span>`:cr.length?cr.map(esc).join(", "):`<span class="tag late">미배정</span>`}`;}):[];
  const c=clOf(j.id),apps=j.i.apps.filter(a=>a.model||a.type);
  $("jvTitle").innerHTML=`${esc(j.name)} ${stageTag(j)}`;
  let h=sub(j)?`<p class="sub" style="margin:0">${sub(j)}</p>`:"";
  if(j.i.co)h+=`<p class="sub jv-co" style="margin:0">업체 <b>${esc(j.i.co)}</b></p>`;
  if(j.i.tel)h+=`<div class="jv-tel"><span>고객 전화</span><b class="d">${esc(j.i.tel)}</b>${telBtns(j.i.tel)}</div>`;
  const fl=j.i.fl,flm=[fl.dw.by&&`설계 ${esc(fl.dw.by)}`,fl.pr.how&&`생산 ${PR_HOW[fl.pr.how]}${fl.pr.out?` (${esc(fl.pr.out)})`:""}`].filter(Boolean);
  h+=`<div class="dsec jv-flow"><h3>진행 단계 ${flowTag(j)}</h3>${flowStrip(j)}${flm.length?`<p class="sub" style="margin:0">${flm.join(" · ")}</p>`:""}${prLate(j)?`<p class="ms-warn">납기(${fmt(fl.pr.due)})가 시공 시작(${fmt(j.i.start)})보다 늦어요.</p>`:""}</div>`;
  h+=qcHtml(j);
  h+=`<div class="dsec"><h3>일정</h3><dl class="kv">${kv("실측",`<span class="d">${mAt(j)}</span>${measureTag(j)}`)}${kv("시공",`<span class="d">${j.i.start?`<i class="dot k ${kc(j)}"></i> `:""}${range(j)||"—"}</span>`)}
    ${kv("시공자",crewHtml(j))}${kv("마감",`${finishTag(j)}${extraSum(j)?extraHtml(j):""}`)}</dl>${days.length?`<h3 style="margin-top:8px">날짜별 시공자</h3>${li(days)}`:""}
    ${qeOn("sch")?qeSchHtml(j):`<div class="jv-btns"><button class="btn ghost sm" type="button" data-qe="sch">일정 바꾸기</button></div>`}${qeDone("sch")}</div>`;
  if(j.f.extra.length)h+=`<div class="dsec"><h3>마감 추가 투입</h3>${li(j.f.extra.map(x=>`<span class="d">${fmtW(x.date)}</span> ${+x.people}명${x.note?` · ${esc(x.note)}`:""}`))}</div>`;
  h+=asJobHtml(j);
  h+=jvPhotos(j);
  h+=`<div class="dsec"><h3>현장 출입</h3><dl class="kv">${kv("공동현관",esc(j.i.gate)||"—")}${kv("세대현관",esc(j.i.door)||"—")}${kv("담당자",j.i.mgr.map(esc).join(", ")||"—")}</dl>
    <div class="jv-btns"><button class="btn ghost sm" type="button" data-msg="${esc(j.id)}">시공자 문자 복사</button>${c?`<button class="btn ghost sm" type="button" data-clmsg="${esc(j.id)}">체크리스트 문자 복사</button>`:""}</div></div>`;
  const more=[kv("가전",apps.map(a=>esc(`${NEST_CL.typeName(NEST_CL.appType(a))}${a.model?` ${a.model}`:""}`)).join(", ")),kv("체크리스트",c?(clTag(j)||(c.status==="submitted"?`<span class="tag ok">제출됨</span>`:`<span class="tag wait">링크 보냄</span>`)):""),kv("파일",fileCount(j))].join("");
  if(more)h+=`<div class="dsec"><h3>가전 · 체크리스트 · 파일</h3><dl class="kv">${more}</dl></div>`;
  if(isAdmin){const m=moneyOf(j.id),b=billTotal(m),cost=jobCost(j),labor=jobLabor(j),buy=cost-labor;
    if(b||cost)h+=`<div class="dsec"><h3>${buy?"수금 · 매입":"수금"} ${b?settleTag(j):""}</h3><dl class="kv">${kv("받을 돈",won(b))}${kv("받은 돈",won(received(m)))}${kv("미수금",b?payTag(j):"")}${kv("매입",buy?won(buy):"")}${kv("시공비",labor?won(labor):"")}${kv("거래처 미지급",vendDue(m)?won(vendDue(m)):"")}${kv("입고 대기",(n=>n?`${n}건${m.costs.some(x=>gotWait(x)&&x.due<TODAY)?` <span class="tag late">늦음</span>`:""}`:"")(m.costs.filter(gotWait).length))}${kv("이익",m.contract.amount&&cost?`${won(m.contract.amount-cost)} <span class="hint">${pct(m.contract.amount-cost,m.contract.amount)}</span>`:"")}</dl><div class="jv-btns"><button class="btn ghost sm" type="button" data-vmode="money">정산 보기</button></div></div>`;
    h+=jvEst(j);}
  const money=isAdmin&&billTotal(moneyOf(j.id))>0?` 수금은 정산에서 따로 마무리해요 (${settledM(moneyOf(j.id))?"정산 종료":"정산 중"}).`:"";
  h+=`<div class="dsec jv-stage">${ended(j)?`<p class="sub" style="margin:0">${j.f.closed?`${+j.f.closed.slice(5,7)}월 ${+j.f.closed.slice(8)}일 ${j.f.closedBy==="auto"?"종료 현장으로 옮겨졌어요":"종료 처리됐어요"}`:"시공 마감 완료라 종료 현장이에요"}.${money}</p><div><button class="btn ghost sm" type="button" id="jvOpen">다시 진행중으로</button></div>`
    :`<p class="sub" style="margin:0">시공 마감 완료를 체크하면 종료 현장으로 넘어가요.${money}</p><div><button class="btn ghost sm" type="button" id="jvEnd">지금 종료 처리</button></div>`}</div>`;
  const kp={},foc=document.activeElement&&document.activeElement.closest&&document.activeElement.closest("#jvBody")?document.activeElement.dataset.keep:"";
  if($("jvBody").dataset.jid===j.id)$("jvBody").querySelectorAll("[data-keep]").forEach(el=>{kp[el.dataset.keep]=el.type==="checkbox"?el.checked:el.value;});
  $("jvBody").innerHTML=h;$("jvBody").dataset.jid=j.id;
  $("jvBody").querySelectorAll("[data-keep]").forEach(el=>{const v=kp[el.dataset.keep];if(v===undefined)return;if(el.type==="checkbox")el.checked=v;else el.value=v;});
  if(foc){const el=[...$("jvBody").querySelectorAll("[data-keep]")].find(x=>x.dataset.keep===foc);if(el)el.focus({preventScroll:true});}
  const imgs=[...$("jvBody").querySelectorAll("img[data-path]:not([src])")];if(imgs.length)signed(imgs.map(i=>i.dataset.path)).then(us=>imgs.forEach((i,k)=>{if(us[k])i.src=us[k]}));}
/* 현장 보기에서 바로: 일정 바꾸기 · AS 접수 · 사진 올리기. 수정 화면 없이 그 칸(jobs.m/i/f, 사진 파일)만 저장 */
let qe={jid:"",k:"",err:"",warn:"",warnKey:"",done:null};
const qeOn=k=>qe.jid===viewing&&qe.k===k;
function qeDone(k){return qe.jid===viewing&&qe.done&&qe.done.k===k?`<div class="qc-done"><span>✓ ${qe.done.l}</span><button type="button" class="linkish" data-qe-undo>되돌리기</button></div>`:"";}
function clashFor(j,ni){const hits={},off=ni.off||[];
  spanDays(ni).filter(d=>!off.includes(d)).forEach(d=>{const cs=Array.isArray(ni.days&&ni.days[d])?ni.days[d]:ni.crew;
    cs.forEach(c=>jobs.forEach(o=>{if(o.id===j.id)return;const busy=(crewOn(o,d).includes(c)&&workDays(o).includes(d))||o.f.as.some(a=>!a.done&&a.crew===c&&a.date===d);
      if(busy)(hits[c+"\u0000"+o.id]??={c,o,ds:[]}).ds.push(d);}));});
  return Object.values(hits);}
async function jobWrite(j,patch){const {error}=await sb.from("jobs").update({...patch,updated_at:new Date().toISOString()}).eq("id",j.id);if(error)return false;Object.assign(j,patch);laborCache=null;return true;}
function qeSchHtml(j){const names=[...new Set([...CREW,...j.i.crew])];
  return`<div class="qe"><div class="qe-grid sch"><label>실측일<input type="date" id="qe-m" data-keep="m" value="${esc(j.m.date)}"></label><label>실측 시간<input type="time" id="qe-mt" data-keep="mt" value="${esc(j.m.time)}"></label><label>시공 시작<input type="date" id="qe-s" data-keep="s" value="${esc(j.i.start)}"></label><label>시공 끝<input type="date" id="qe-e" data-keep="e" value="${esc(j.i.end)}"></label></div>
    <div class="qe-crew"><span class="lbl">시공자</span>${names.map(n=>`<label class="qe-chk"><input type="checkbox" value="${esc(n)}" data-keep="c:${esc(n)}"${j.i.crew.includes(n)?" checked":""}>${esc(n)}</label>`).join("")}<input id="qe-new" data-keep="new" placeholder="새 이름 추가" aria-label="새 시공자 이름"></div>
    ${dayCustom(j)?`<p class="hint" style="margin:0">날짜별로 따로 정한 시공자·쉬는 날은 새 기간 안에 있는 날만 남아요. 날짜별로 바꾸려면 <b>수정</b>에서 해요.</p>`:""}
    ${qe.warn?`<div class="ms-warn">같은 날 다른 현장에도 잡혀 있어요.<ul>${qe.warn}</ul>한 번 더 누르면 그대로 저장돼요.</div>`:""}${qe.err?`<p class="err">${qe.err}</p>`:""}
    <div class="qe-btns"><button class="btn sm" type="button" data-qe-save="sch">${qe.warn?"그래도 저장":"저장"}</button><button class="btn ghost sm" type="button" data-qe-cancel>취소</button></div></div>`;}
function jvPhotos(j){const all=photosOf(j.id),rec=[...all].sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||"")),show=rec.slice(0,8),more=rec.length-show.length;
  const up=pending.filter(p=>p.kind==="photo"&&p.jid===j.id).length,tu=f=>urlCache.get(f.thumb||f.path)?.url||"";
  return`<div class="dsec jv-ph"><h3>사진 ${all.length?`<span class="hint">${all.length}장</span>`:""}</h3>
    ${show.length?`<div class="ph-grid jv-phg">${show.map(f=>`<button type="button" class="ph" data-ph="${esc(f.id)}" aria-label="${esc(stageOf(f))} 사진 ${fmt((f.created_at||"").slice(0,10))}"><img alt="" data-path="${esc(f.thumb||f.path)}"${tu(f)?` src="${esc(tu(f))}"`:""}><span class="ph-st">${esc(stageOf(f))}</span></button>`).join("")}${more?`<button type="button" class="ph ph-more" data-ph="${esc(all[0].id)}">+${more}장<br>전체 보기</button>`:""}</div>`
      :`<p class="hint" style="margin:0">아직 사진이 없어요. 실측·시공 전후·마감 사진을 남겨 두면 AS 때 도움이 돼요.</p>`}
    ${up?`<p class="hint" style="margin:0">사진 ${up}장 올리는 중…</p>`:""}${qe.jid===j.id&&qe.phErr?`<p class="err">${esc(qe.phErr)}</p>`:""}
    <div class="jv-btns jv-phbtns"><select id="qe-phs" data-keep="phs" aria-label="사진 단계">${STAGES.map(x=>`<option${x===guessStage(j)?" selected":""}>${x}</option>`).join("")}</select><label class="btn ghost sm">사진 찍기<input type="file" accept="image/*" capture="environment" class="jvpick"></label><label class="btn ghost sm">앨범에서<input type="file" accept="image/*" multiple class="jvpick"></label></div></div>`;}
function qeSaveSch(btn){const j=jobs.find(x=>x.id===viewing);if(!j)return;
  const md=$("qe-m").value,mt=md?okTime($("qe-mt").value):"",s=$("qe-s").value;let e=$("qe-e").value;if(!s)e="";else if(!e)e=s;
  if(s&&e<s){qe.err="시공 끝 날짜가 시작보다 빨라요.";qe.warn="";renderView();return;}
  const nn=$("qe-new").value.trim(),crew=[...new Set([...$("jvBody").querySelectorAll(".qe-crew input[type=checkbox]:checked")].map(x=>x.value).concat(nn?[nn]:[]))];
  const base={...j.i,start:s,end:e,crew},span=spanDays(base),days={};span.forEach(d=>{const x=(j.i.days||{})[d];if(Array.isArray(x))days[d]=x;});
  const pat={start:s,end:e,crew,days,off:(j.i.off||[]).filter(d=>span.includes(d))},hits=clashFor(j,{...base,...pat}),key=JSON.stringify([md,mt,pat]);
  if(hits.length&&qe.warnKey!==key){qe.warn=hits.map(h=>`<li><b>${esc(h.c)}</b> · ${h.ds.sort().map(fmtW).join(", ")} · ${esc(h.o.name)}</li>`).join("");qe.warnKey=key;qe.err="";renderView();return;}
  btn.disabled=true;const prev={md:j.m.date,mt:j.m.time,i:{start:j.i.start,end:j.i.end,crew:j.i.crew,days:j.i.days||{},off:j.i.off||[]}};
  qcRun(j.id,async j=>{const ok=await jobWrite(j,{m:{...j.m,date:md,time:mt},i:{...j.i,...pat}});
    if(ok){if(nn&&!CREW.includes(nn)){CREW.push(nn);try{await sb.from("crew").upsert({name:nn})}catch(e){}}
      qe={jid:j.id,k:"",err:"",warn:"",warnKey:"",done:{k:"sch",l:"일정을 바꿨어요",fn:x=>({m:{...x.m,date:prev.md,time:prev.mt},i:{...x.i,...prev.i}})}};if(isAdmin)autoDue();}
    else{qe.err="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";}
    render();});}
$("jvBody").addEventListener("click",e=>{
  const o=e.target.closest("[data-qe]");if(o){qe={jid:viewing,k:o.dataset.qe,err:"",warn:"",warnKey:"",done:null};renderView();return;}
  if(e.target.closest("[data-qe-cancel]")){qe={...qe,k:"",err:"",warn:"",warnKey:""};renderView();return;}
  const u=e.target.closest("[data-qe-undo]");if(u&&qe.done){const d=qe.done;u.disabled=true;
    qcRun(viewing,async j=>{const pt=d.fn(j),ok=pt?await jobWrite(j,pt):true;qe={...qe,done:null,err:ok?"":"되돌리지 못했어요. 다시 눌러 주세요."};if(ok&&isAdmin&&d.k==="sch")autoDue();render();});return;}
  const sv=e.target.closest("[data-qe-save]");if(sv)qeSaveSch(sv);});
document.addEventListener("change",async e=>{const inp=e.target;if(!inp.classList||!inp.classList.contains("jvpick"))return;const jid=viewing;
  const list=[...inp.files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)),st=$("qe-phs")?$("qe-phs").value:"기타";inp.value="";
  if(qe.jid===jid)qe.phErr="";
  for(const f of list)await uploadPhoto(jid,f,st,m=>{if(qe.jid===jid)qe.phErr=m;});});
/* 바로 체크: '수정'에 들어가지 않고 보기 화면에서 실측 완료 · 입금 확인(관리자) · 시공 마감 완료 · AS 완료를 체크.
   체크하면 바로 저장되고 그 체크칸은 사라짐. 잘못 눌렀을 때를 위해 이 화면을 닫기 전까지는 '되돌리기'가 남음 */
let qc={jid:"",done:[],err:""},qcQ=Promise.resolve();
function qcItems(j){const out=[];
  if(!j.m.done)out.push({k:"m",l:"실측 완료",h:j.m.date?mAt(j):"실측일이 없으면 오늘 날짜로 적혀요",late:j.m.date&&j.m.date<TODAY});
  const st=flowStage(j),fl=j.i.fl;
  if(st==="dwg")out.push({k:"dw",l:"도면 확정",h:fl.dw.due?`${fmt(fl.dw.due)}까지 · 고객이 최종 도면을 확인하면`:"고객이 최종 도면을 확인하면 체크",late:fl.dw.due&&fl.dw.due<TODAY});
  if(st==="prd")out.push({k:"pr",l:"생산 완료",h:fl.pr.due?`납기 ${fmt(fl.pr.due)}`:"납기 미정",late:fl.pr.due&&fl.pr.due<TODAY});
  if(isAdmin){const m=moneyOf(j.id),open=m.pays.filter(p=>!p.paid&&p.amount>0),all=unpaidOf(m)&&payAllVal(m,TODAY);
    m.pays.forEach((p,n)=>{if(!p.paid&&p.amount>0)out.push({k:`p${n}`,l:`${esc(p.label)} 입금 확인`,h:`${won(payIn(m,p))}${payVat(m,p)?" (계산서·부가세 포함)":""}${p.due?` · ${fmt(p.due)}까지`:""}`,late:p.due&&p.due<TODAY});});
    if(all&&(open.length>=2||all.add))out.push({k:"pall",l:"<b>수금 완료</b>",h:`남은 돈 ${won(all.amt)} 다 받음 · 입금일은 오늘로 적혀요`});}
  if(!j.f.done&&j.i.start&&j.i.start<=TODAY){const lw=lastWork(j);out.push({k:"f",l:"시공 마감 완료",h:`${lw&&lw<TODAY?`시공 끝 ${fmt(lw)}`:"시공 중"} · 체크하면 종료 현장으로`});}
  j.f.as.forEach((a,n)=>{if(!a.done)out.push({k:`a${n}`,l:a.cid?"AS 방문 다녀옴":"AS 완료",h:`${a.date?fmtW(a.date):"날짜 미정"}${a.note?` · ${esc(a.note)}`:""}`,late:a.date&&a.date<TODAY});});
  return out;}
function qcHtml(j){if(qc.jid!==j.id)qc={jid:j.id,done:[],err:""};
  const items=qcItems(j);if(!items.length&&!qc.done.length)return"";
  return`<div class="dsec jv-qc"><h3>바로 체크<span class="hint">체크하면 바로 저장돼요</span></h3>${items.map(x=>`<label class="qc"><input type="checkbox" data-qc="${x.k}"><span>${x.l}</span><span class="hint">${x.h}</span>${x.late?`<span class="tag late">지남</span>`:""}</label>`).join("")}
    ${qc.done.map((x,i)=>`<div class="qc-done"><span>✓ ${x.l} 체크했어요</span>${x.ns&&isAdmin?taxChips(j.id,moneyOf(j.id),x.ns):""}<button type="button" class="linkish" data-qu="${i}">되돌리기</button></div>`).join("")}${qc.err?`<p class="err">${qc.err}</p>`:""}</div>`;}
/* 수금 완료 한 번에 (2026-12-08): 입금일을 따로 안 넣어도 되게. 남은 입금 일정을 모두 받은 걸로(입금일 = day, 보통 오늘),
   입금 일정 합계가 받을 돈보다 적으면(일정을 안 넣은 현장 포함) 모자란 만큼 '잔금' 한 줄을 받은 걸로 더함.
   입금일은 정산 보기의 날짜를 눌러 바로 고칠 수 있음 */
const payGap=m=>Math.max(0,planTotal(m)-m.pays.reduce((a,p)=>a+p.amount,0));/* 부가세 뺀 금액끼리 비교 (계산서 부가세는 입금 줄마다 따로 더함) */
function payAllVal(m,day){const idx=m.pays.map((p,i)=>p.paid?-1:i).filter(i=>i>=0),add=payGap(m);
  if(!idx.length&&!add)return null;
  const pays=m.pays.map((p,i)=>idx.includes(i)?{...p,paid:true,paidOn:day}:p);
  if(add)pays.push({label:"잔금",amount:add,due:"",paid:true,paidOn:day});
  return{idx,add,amt:idx.reduce((a,i)=>a+payIn(m,m.pays[i]),0)+add,val:{...m,pays}};}
/* 되돌리기: 체크한 일정은 다시 안 받은 걸로, 더한 '잔금' 줄은 지움 */
function payUndoVal(m,x){let pays=m.pays.map((p,i)=>(x.idx||[]).includes(i)&&p.paid?{...p,paid:false,paidOn:""}:p);
  if(x.add){const n=pays.map((p,i)=>p.paid&&p.label==="잔금"&&p.amount===x.add&&!p.due?i:-1).filter(i=>i>=0).pop();if(n!==undefined)pays=pays.filter((p,i)=>i!==n);}
  return{...m,pays};}
/* 바뀌는 칸(실측 m · 마감/AS f · 수금 job_money)만 저장 */
function qcChange(j,k,on,prev){
  if(k==="m")return{col:"m",val:{...j.m,done:on,date:on?(j.m.date||TODAY):(prev&&"date" in prev?prev.date:j.m.date)}};
  if(k==="f")return{col:"f",val:{...j.f,done:on}};
  if(k==="dw"||k==="pr"){const fl=j.i.fl;return{col:"i",val:{...j.i,fl:{...fl,[k]:{...fl[k],ok:on?TODAY:""}}}};}
  if(k==="pall"){const m=moneyOf(j.id);if(on){const r=payAllVal(m,TODAY);return r&&{col:"money",idx:r.idx,add:r.add,val:r.val};}
    if(!prev||!(prev.idx||[]).length&&!prev.add)return null;return{col:"money",val:payUndoVal(m,prev)};}
  if(k==="c"){const m=moneyOf(j.id),x=prev&&prev.cost,n=x?m.costs.map((y,i)=>y.cat===x.cat&&y.amount===x.amount&&y.note===x.note?i:-1).filter(i=>i>=0).pop():undefined;
    if(on||n===undefined)return null;return{col:"money",val:{...m,costs:m.costs.filter((y,i)=>i!==n)}};}
  const n=+k.slice(1);
  if(k[0]==="a"){if(!j.f.as[n])return null;return{col:"f",val:{...j.f,as:j.f.as.map((a,i)=>i===n?{...a,done:on}:a)}};}
  const m=moneyOf(j.id);if(!m.pays[n])return null;
  return{col:"money",val:{...m,pays:m.pays.map((p,i)=>i===n?{...p,paid:on,paidOn:on?TODAY:""}:p)}};}
async function qcWrite(j,c){const at=new Date().toISOString();
  if(c.col==="money"){const {error}=await sb.from("job_money").upsert({job_id:j.id,data:c.val,updated_at:at});if(error)return false;money[j.id]=c.val;laborCache=null;return true;}
  const {error}=await sb.from("jobs").update({[c.col]:c.val,updated_at:at}).eq("id",j.id);if(error)return false;j[c.col]=c.val;return true;}
function qcRun(jid,fn){qcQ=qcQ.then(async()=>{const j=jobs.find(x=>x.id===jid);if(j)await fn(j);}).catch(()=>{});}
$("jvBody").addEventListener("change",e=>{const box=e.target.closest("input[data-qc]");if(!box||!box.checked)return;const k=box.dataset.qc;
  box.disabled=true;const label=box.nextElementSibling.innerHTML;
  qcRun(viewing,async j=>{const prev={date:j.m.date},c=qcChange(j,k,true);
    if(c&&await qcWrite(j,c)){if(qc.jid===j.id){qc.done.push({k,l:k==="pall"?"수금 완료":label,prev:{...prev,idx:c.idx,add:c.add},ns:k==="pall"?[...c.idx,...(c.add?[c.val.pays.length-1]:[])]:/^p\d+$/.test(k)?[+k.slice(1)]:null});qc.err="";}render();}
    else{if(qc.jid===j.id)qc.err="저장하지 못했어요. 인터넷 연결을 확인하고 다시 체크해 주세요.";render();}});});
$("jvBody").addEventListener("click",e=>{const u=e.target.closest("[data-qu]");if(!u)return;const x=qc.done[+u.dataset.qu];if(!x)return;u.disabled=true;
  qcRun(viewing,async j=>{const c=qcChange(j,x.k,false,x.prev);
    if(c&&await qcWrite(j,c)){qc.done=qc.done.filter(y=>y!==x);qc.err="";}
    else qc.err="되돌리지 못했어요. 다시 눌러 주세요.";render();});});
/* 정산 보기 (관리자): 수금(입금 확인·수금 완료 체크) · 현장 매입(적고 싶을 때만) · 이익 · 견적서 · 정산 종료.
   받을 돈을 다 받으면 정산 종료. 현장 종료(시공)와는 따로 */
function renderMoneyView(j){const m=moneyOf(j.id),b=billTotal(m),u=unpaidOf(m),net=m.contract.amount,cost=jobCost(j),labor=jobLabor(j),buy=cost-labor;
  const kv=(k,v)=>`<dt>${k}</dt><dd>${v}</dd>`,done=pre=>qc.done.map((x,i)=>x.k.startsWith(pre)?`<div class="qc-done"><span>✓ ${x.l}했어요</span><button type="button" class="linkish" data-qu="${i}">되돌리기</button></div>`:"").join("");
  $("jvTitle").innerHTML=`${esc(j.name)} ${settleTag(j)}`;
  let h=`<p class="sub" style="margin:0">${[sub(j),j.i.start?`시공 ${range(j)}`:"",`현장 ${JOB_STAGE[jobStage(j)]}`].filter(Boolean).join(" · ")}</p>`;
  // 수금
  const open=m.pays.map((p,n)=>({p,n})).filter(x=>!x.p.paid),gap=planTotal(m)-m.pays.reduce((a,p)=>a+p.amount,0),old=m.contract.vat,vt=vatOf(m);
  h+=`<div class="dsec ms-sec"><h3>수금 ${b?(u?`<span class="tag ${overdue(m).length?"late":"soon"}">미수 ${won(u)}</span>`:`<span class="tag ok">수금 완료</span>`):""}</h3>`;
  if(!b)h+=`<p class="ms-note">계약금액이 아직 없어요. <b>수정</b>에서 넣거나, 견적서를 계약으로 확정하면 들어가요.</p>`;
  else{h+=`<dl class="kv">${kv("계약금액",`${won(net)} <span class="hint">${old?`+ 부가세 ${won(vt)} (예전 방식 · 계약 전체 부가세 별도)`:"부가세 뺀 금액"}</span>`)}${!old&&vt?kv("부가세",`${won(vt)} <span class="hint">계산서 ${m.pays.filter(p=>payVat(m,p)).length}건 · 받을 돈 ${won(b)}</span>`):""}${kv("받은 돈",won(received(m)))}</dl><div class="ms-list">`;
    const amt=p=>`<b class="num">${won(payIn(m,p))}${payVat(m,p)?`<small class="ms-vat">부가세 ${won(payVat(m,p))} 포함</small>`:""}</b>`;
    h+=m.pays.map((p,n)=>p.paid?`<div class="ms-row paid"><span class="ms-l">✓ ${esc(p.label)}</span><span class="hint">입금</span>${pdayHtml(j.id,n,p.paidOn)}${taxChips(j.id,m,[n])}${amt(p)}</div>`
      :`<label class="qc"><input type="checkbox" data-qc="p${n}"><span class="ms-l">${esc(p.label)} 입금 확인</span>${open.length===1&&gap<=0?`<em class="ms-fin">→ 수금 완료</em>`:""}<span class="hint">${p.due?`${fmt(p.due)}까지`:"받을 날 없음"}</span>${p.due&&p.due<TODAY?`<span class="tag late">지남</span>`:""}${taxChips(j.id,m,[n])}${amt(p)}</label>`).join("");
    // 수금 완료: 남은 일정이 2건 이상이거나, 일정이 모자라거나 없을 때(모자란 돈은 '잔금'으로 같이 적힘)
    const all=u?payAllVal(m,TODAY):null;
    if(all&&(open.length>=2||all.add))h+=`<label class="qc ms-all"><input type="checkbox" data-qc="pall"><span class="ms-l"><b>수금 완료</b></span><span class="hint">${open.length?`남은 ${open.length}건${all.add?` + 일정 없는 ${won(all.add)}`:""}`:"남은 돈"} 다 받음 · 입금일 오늘</span><b class="num">${won(all.amt)}</b></label>`;
    h+=`</div>${done("p")}`;
    if(m.pays.length&&gap>0)h+=`<p class="ms-note">입금 일정 합계가 ${old?"받을 돈":"계약금액"}보다 ${won(gap)} 적어요. <b>수금 완료</b>를 누르면 모자란 돈은 잔금으로 같이 적혀요.</p>`;
    if(old)h+=`<div class="ms-note ms-old">예전 방식이라 입금 금액에 부가세가 들어 있어요. <button type="button" class="linkish" data-vsplit="${esc(j.id)}">입금마다 계산서·현금 고르기로 바꾸기</button>${vsAsk===j.id?vsAskHtml(j.id,m):""}</div>`;
    else if(m.pays.length)h+=`<p class="hint ms-dayh"><b>계산서</b>를 고르면 그 입금에 부가세 10%가 더해지고, <b>현금</b>은 부가세 없이 그대로예요. 안 골라도 수금 처리는 되고 나중에 바꿔도 돼요.${received(m)?" 입금 날짜를 누르면 바로 고칠 수 있어요.":""}</p>`;
}
  if(qc.err)h+=`<p class="err">${qc.err}</p>`;
  h+=`</div>`;
  // 매입: 예전에 적은 현장 매입이 있을 때만 보여 줌(2026-12-22부터 현장에서는 매입 · 매입처를 안 적음. 매입은 매출 · 매입 › 매입에 월별로)
  if(m.costs.length){h+=`<div class="dsec ms-sec ms-cost"><h3>현장 매입 ${costIn(m)||labor?`<span class="hint">${costIn(m)?won(buy):""}${costIn(m)&&labor?" · ":""}${labor?`시공비 ${won(labor)}`:""}</span>`:`<span class="hint">선택</span>`}</h3><div class="ms-list">`;
  h+=m.costs.map((x,i)=>{const sig=esc(costSig(x)),vd=isVend(x),gw=!isLabor(x)&&x.due;
    return`<div class="ms-row"><span class="ms-l">${esc(x.cat)}</span>${x.v?`<b class="ms-v">${esc(x.v)}</b>`:""}${x.note?`<span class="hint">${esc(x.note)}</span>`:""}<b class="num">${won(x.amount)}</b>${gw||vd?`<div class="ms-st">${gw?`<label class="check"><input type="checkbox" data-cgot="${i}" data-sig="${sig}"${x.got?" checked":""}>${x.got?`입고 ${fmt(x.got)}`:`입고 확인 <span class="hint">예정 ${fmt(x.due)}</span>`}</label>${!x.got&&x.due<TODAY?`<span class="tag late">입고 늦음</span>`:""}`:""}${vd?`<label class="check"><input type="checkbox" data-cpaid="${i}" data-sig="${sig}"${x.paid?" checked":""}>${x.paid?`지급 ${x.paidOn?fmt(x.paidOn):"완료"}`:"거래처 지급"}</label>${x.paid?"":`<span class="tag wait">미지급</span>`}`:""}</div>`:""}</div>`;}).join("")

  h+=`</div>${done("c")}`;
  h+=`</div>`;}
  // 이익
  if(net&&cost)h+=`<div class="dsec"><h3>이익</h3><dl class="kv">${kv("매출",won(net))}${costIn(m)?kv("매입",won(buy)):""}${kv("시공비",won(labor))}${kv("이익",`<b class="${net-cost<0?"neg":""}">${won(net-cost)}</b> <span class="hint">${pct(net-cost,net)}</span>`)}</dl>${costIn(m)?"":`<p class="hint" style="margin:4px 0 0">현장 매입을 안 적어서 매출에서 시공비만 뺀 금액이에요. 자재비까지 뺀 이익은 결산에서 월별로 봐요.</p>`}</div>`;
  // 견적서
  h+=jvEst(j);
  // 정산 종료
  if(settledM(m))h+=`<div class="dsec jv-stage"><h3>정산 종료</h3><p class="sub" style="margin:0">받을 돈을 다 받아서 정산이 끝났어요.</p></div>`;
  else h+=`<div class="dsec jv-stage"><h3>정산 종료로 넘어가려면</h3><ul class="ms-conds"><li class="no">○ 받을 돈 다 받음 <span class="hint">${!b?"계약금액 없음":`미수 ${won(u)}`}</span></li></ul><p class="sub" style="margin:0">받을 돈을 다 받으면 정산 종료로 넘어가요. 현장 종료(시공 마감)와는 따로예요.</p></div>`;
  h+=`<div class="jv-btns"><button class="btn ghost sm" type="button" data-vmode="site">현장 내용 보기</button></div>`;
  // 매입 입력 중에 화면이 다시 그려져도 적던 값은 그대로
  const MSF=["ms-cat","ms-amt","ms-v","ms-due","ms-note"],keep=MSF.map(id=>$(id)?$(id).value:null),foc=document.activeElement&&document.activeElement.id;
  $("jvBody").innerHTML=h;$("jvBody").dataset.jid="";
  MSF.forEach((id,i)=>{if($(id)&&keep[i]!==null)$(id).value=keep[i];});if(foc&&foc.startsWith("ms-")&&$(foc))$(foc).focus({preventScroll:true});}
$("jvBody").addEventListener("click",e=>{const vm=e.target.closest("[data-vmode]");if(vm){viewMode=vm.dataset.vmode;msAdd=false;renderView();$("jobSheet").querySelector(".sheet-card").scrollTop=0;return;}
  if(e.target.closest("[data-msadd]")){msAdd=true;msErr="";renderView();if($("ms-amt"))$("ms-amt").focus();return;}
  if(e.target.id==="ms-cancel"){msAdd=false;msErr="";renderView();return;}
  if(e.target.id!=="ms-save")return;const cat=$("ms-cat").value,amount=toNum($("ms-amt").value),note=$("ms-note").value.trim(),v=$("ms-v").value.trim(),due=$("ms-due").value;
  if(!amount&&!note){msErr="금액을 넣어 주세요.";renderView();$("ms-amt").focus();return;}
  e.target.disabled=true;
  qcRun(viewing,async j=>{const m=moneyOf(j.id),val={...m,costs:[...m.costs,normCost({cat,amount,note,v,d:TODAY,due})]};
    if(await qcWrite(j,{col:"money",val})){["ms-amt","ms-v","ms-due","ms-note"].forEach(id=>{if($(id))$(id).value=""});msAdd=false;msErr="";if(qc.jid===j.id)qc.done.push({k:"c",l:`매입 ${esc(cat)} ${won(amount)} 입력`,prev:{cost:{cat,amount,note}}});render();}
    else{msErr="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";render();}});});
/* 정산 보기 · 거래처 정산: 매입 줄의 입고 확인 · 거래처 지급 체크 (풀면 되돌림) */
const gotPatch=on=>x=>({got:on?TODAY:""}),paidPatch=on=>x=>({paid:on,paidOn:on?TODAY:""});
document.addEventListener("change",e=>{const b=e.target.closest("input[data-cgot],input[data-cpaid]");if(!b)return;
  const got="cgot" in b.dataset,jid=b.dataset.jid||viewing,i=+(got?b.dataset.cgot:b.dataset.cpaid);b.disabled=true;
  costSet([{jid,i,sig:b.dataset.sig}],got?gotPatch(b.checked):paidPatch(b.checked)).then(ok=>{
    if(!ok){if(b.closest("#jvBody"))qc.err="저장하지 못했어요. 인터넷 연결을 확인하고 다시 체크해 주세요.";else vdErr="저장하지 못했어요. 인터넷 연결을 확인하고 다시 체크해 주세요.";}
    else{qc.err="";vdErr="";}render();});});
/* 지금 종료 처리(취소된 현장 등) · 다시 진행중으로(마감 완료 체크도 풀림) */
async function setClosed(j,close,btn){
  const f=close?{...j.f,closed:TODAY,closedBy:"manual"}:{...j.f,done:false,closed:"",closedBy:""};
  if(btn)btn.disabled=true;
  const {error}=await sb.from("jobs").update({f,updated_at:new Date().toISOString()}).eq("id",j.id);
  if(error){if(btn){btn.disabled=false;flash(btn,"저장 못 함 · 다시 눌러 주세요",false);}return;}
  j.f=f;render();}
/* 관리자 앱이 열릴 때: 시공일이 바뀐(직원이 고친 것 포함) 현장의 자동 받을 날을 맞춤. 종료 현장은 건드리지 않음 */
let duing=false;
async function autoDue(){if(!isAdmin||duing)return;const due=[];
  jobs.forEach(j=>{if(j.f.closed||!money[j.id])return;const m=fillDues(j,money[j.id]);if(m)due.push([j,m]);});if(!due.length)return;
  duing=true;try{for(const [j,m] of due){const {error}=await sb.from("job_money").upsert({job_id:j.id,data:m,updated_at:new Date().toISOString()});if(!error)money[j.id]=m;}}finally{duing=false;}render();}
/* 관리자 앱이 열릴 때: 계약금액이 있는데 현장에 계약일이 없으면 적어 둠 (직원도 '계약' 단계를 보게) */
let cting=false;
async function autoCt(){if(!isAdmin||cting)return;const due=jobs.filter(j=>!j.i.fl.ct&&billTotal(moneyOf(j.id))>0);if(!due.length)return;
  cting=true;try{for(const j of due){const i={...j.i,fl:{...j.i.fl,ct:moneyOf(j.id).contract.date||TODAY}};const {error}=await sb.from("jobs").update({i}).eq("id",j.id);if(!error)j.i=i;}}finally{cting=false;}render();}
const prLate=j=>{const fl=j.i.fl;return!fl.pr.ok&&!!fl.pr.due&&!!j.i.start&&j.i.start>TODAY&&fl.pr.due>j.i.start;};
$("jvClose").onclick=closeView;
$("jvEdit").onclick=()=>{const j=jobs.find(x=>x.id===viewing),money=viewMode==="money";closeView();if(j){tab("board");openForm(j);if(money)setTimeout(()=>$("sec-money").scrollIntoView({block:"start"}),300);}};
$("jobSheet").addEventListener("click",e=>{if(e.target===$("jobSheet"))closeView();
  const j=jobs.find(x=>x.id===viewing);if(!j)return;
  if(e.target.id==="jvEnd")setClosed(j,true,e.target);else if(e.target.id==="jvOpen")setClosed(j,false,e.target);});
document.addEventListener("click",e=>{const b=e.target.closest("[data-jv]");if(!b)return;const j=jobs.find(x=>x.id===b.dataset.jv);if(!j)return;
  if(!$("daySheet").hidden)closeDay();openView(j);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("jobSheet").hidden){e.stopImmediatePropagation();closeView();}},true);


/* 수금 (관리자) */
/* 입금일 바로 고치기: 날짜를 누르면 달력이 뜨고, 고르면 바로 저장. ns = 같이 바꿀 입금 줄 번호(쉼표) */
const pdayHtml=(jid,ns,d)=>`<label class="pday" title="입금일 바꾸기">${d?fmt(d):"날짜 없음"}<input type="date" data-pday="${ns}" data-jid="${esc(jid)}" value="${esc(d||"")}" aria-label="입금일 바꾸기"></label>`;
document.addEventListener("click",e=>{const i=e.target.closest("input[data-pday]");if(i&&matchMedia("(pointer:fine)").matches)try{i.showPicker()}catch(er){}});
document.addEventListener("change",e=>{const inp=e.target;if(!inp.matches||!inp.matches("input[data-pday]"))return;
  const d=inp.value,jid=inp.dataset.jid,ns=inp.dataset.pday.split(",").map(Number);if(!isDate(d)){render();return;}inp.disabled=true;
  qcRun(jid,async j=>{const m=moneyOf(j.id),ok=await qcWrite(j,{col:"money",val:{...m,pays:m.pays.map((p,i)=>ns.includes(i)&&p.paid?{...p,paidOn:d}:p)}});
    pqErr=ok?"":"입금일을 저장하지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.";if(!ok&&qc.jid===j.id)qc.err=pqErr;render();});});
/* 계산서·현금 고르기 (2026-12-30): 입금 줄(ns, 여러 줄이면 같이)마다 칩 두 개. 누르면 바로 저장, 고른 칩을 다시 누르면 미정으로.
   예전 '부가세 별도' 계약은 입금 금액에 부가세가 이미 들어 있어서 칩 대신 표시만 */
function taxChips(jid,m,ns){const ps=ns.map(i=>m.pays[i]).filter(Boolean);if(!ps.length)return"";
  if(m.contract.vat)return`<span class="taxc"><span class="tag wait">부가세 포함</span></span>`;
  const cur=ps.every(p=>p.tax===ps[0].tax)?ps[0].tax||"":"";
  return`<span class="taxc" role="group" aria-label="부가세">${["inv","cash"].map(k=>`<button type="button" class="txb${cur===k?" on":""}" data-tax="${k}" data-jid="${esc(jid)}" data-ns="${ns.join(",")}" aria-pressed="${cur===k}" title="${k==="inv"?"계산서 끊음 · 부가세 10% 더 받음":"현금 매출 · 부가세 없음"}">${TAX_TXT[k]}</button>`).join("")}</span>`;}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tax]");if(!b)return;e.preventDefault();
  const jid=b.dataset.jid,ns=b.dataset.ns.split(",").map(Number),k=b.dataset.tax;b.disabled=true;
  if(curTab==="pay"&&payInCat==="q"&&b.closest("#payDone"))ns.forEach(i=>pqTax.add(`${jid}|${i}`));
  qcRun(jid,async j=>{const m=moneyOf(j.id);if(m.contract.vat||!ns.every(i=>m.pays[i])){render();return;}
    const on=!ns.every(i=>m.pays[i].tax===k),pays=m.pays.map((p,i)=>{if(!ns.includes(i))return p;const q={...p};if(on)q.tax=k;else delete q.tax;return q;});
    const ok=await qcWrite(j,{col:"money",val:{...m,pays}});
    pqErr=ok?"":"계산서·현금을 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";if(qc.jid===j.id)qc.err=ok?"":pqErr;render();});});
/* 예전 '부가세 별도' 계약 → 입금마다 고르기: 입금 금액에서 부가세를 빼고(÷1.1) 모두 '계산서'로. 받을 돈·받은 돈은 그대로(원 단위 반올림 차이만).
   입금 일정이 받을 돈과 딱 맞으면 반올림 차이는 마지막 줄에서 맞춰 입금 합계 = 계약금액 */
function vatSplitVal(m){if(!m.contract.vat)return null;
  const pays=m.pays.map(p=>({...p,amount:Math.round(p.amount/1.1),tax:"inv"}));
  if(pays.length&&m.pays.reduce((a,p)=>a+p.amount,0)===planTotal(m))pays[pays.length-1].amount+=m.contract.amount-pays.reduce((a,p)=>a+p.amount,0);
  return{...m,contract:{...m.contract,vat:false},pays};}
let vsAsk="";
function vsAskHtml(jid,m){const v=vatSplitVal(m);if(!v)return"";
  const rows=m.pays.map((p,i)=>`${esc(p.label)} ${won(p.amount)} → ${won(v.pays[i].amount)} + 부가세 ${won(payVat(v,v.pays[i]))}`);
  const b0=billTotal(m),b1=billTotal(v),r0=received(m),r1=received(v);
  return`<div class="confirm ms-vs">입금 금액을 부가세 뺀 금액으로 바꾸고 모두 <b>계산서</b>로 표시해요. 현금으로 받은 입금은 바꾼 뒤 <b>현금</b>을 누르면 돼요.${rows.length?`<br>${rows.join("<br>")}`:""}<br>받을 돈 ${b0===b1?`${won(b0)} 그대로`:`${won(b0)} → ${won(b1)}`} · 받은 돈 ${r0===r1?`${won(r0)} 그대로`:`${won(r0)} → ${won(r1)}`}
    <div class="row"><button class="btn sm" type="button" data-vsyes="${esc(jid)}">바꾸기</button><button class="btn ghost sm" type="button" data-vsno>취소</button></div></div>`;}
document.addEventListener("click",e=>{const a=e.target.closest("[data-vsplit]"),y=e.target.closest("[data-vsyes]"),n=e.target.closest("[data-vsno]");
  if(a){vsAsk=vsAsk===a.dataset.vsplit?"":a.dataset.vsplit;render();return;}
  if(n){vsAsk="";render();return;}
  if(!y)return;y.disabled=true;
  qcRun(y.dataset.vsyes,async j=>{const v=vatSplitVal(moneyOf(j.id));if(!v){vsAsk="";render();return;}
    const ok=await qcWrite(j,{col:"money",val:v});if(ok)vsAsk="";if(qc.jid===j.id)qc.err=ok?"":"바꾸지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";render();});});
/* 고객 수금 · 오늘 할 일에서 바로: [입금 확인] 그 입금 한 건, [수금 완료] 남은 돈 전부(payAllVal). 입금일 = 오늘.
   누른 줄은 이 화면을 떠날 때까지 그 자리에 '✓ · 입금일 · 되돌리기'로 남음 */
let pq=[],pqErr="",pqTax=new Set();/* pqTax: 안 고름 목록에서 이번에 고른 줄(현장|번호), 화면을 떠날 때까지 그 자리에 둠 */
function pqDo(jid,kind,n,from){
  qcRun(jid,async j=>{const m=moneyOf(j.id);let val,ent;
    if(kind==="all"){const r=payAllVal(m,TODAY);if(!r){render();return;}val=r.val;ent={jid,kind,from,amt:r.amt,undo:{idx:r.idx,add:r.add},ns:[...r.idx,...(r.add?[val.pays.length-1]:[])]};}
    else{const p=m.pays[n];if(!p||p.paid){render();return;}val={...m,pays:m.pays.map((x,i)=>i===n?{...x,paid:true,paidOn:TODAY}:x)};ent={jid,kind,from,n,label:p.label,amt:payIn(m,p),undo:{idx:[n],add:0},ns:[n]};}
    if(await qcWrite(j,{col:"money",val})){pq.push(ent);pqErr="";}else pqErr="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";render();});}
document.addEventListener("click",e=>{const b=e.target.closest("[data-pq]");
  if(b){b.disabled=true;pqDo(b.dataset.jid,b.dataset.pq,+b.dataset.n||0,curTab);return;}
  const u=e.target.closest("[data-pqu]"),x=u&&pq[+u.dataset.pqu];if(!x)return;u.disabled=true;
  qcRun(x.jid,async j=>{if(await qcWrite(j,{col:"money",val:payUndoVal(moneyOf(j.id),x.undo)})){pq=pq.filter(y=>y!==x);pqErr="";}else pqErr="되돌리지 못했어요. 다시 눌러 주세요.";render();});});
const pqAmt=x=>{const m=moneyOf(x.jid);return x.ns.reduce((a,i)=>a+(m.pays[i]?payIn(m,m.pays[i]):0),0);};/* 계산서를 고르면 부가세까지 */
const pqFind=(kind,jid,n)=>pq.find(x=>x.kind===kind&&x.jid===jid&&(kind==="all"||x.n===n));
function pqDone(x,txt){const m=moneyOf(x.jid),p=m.pays[x.ns[0]];
  return`<span class="pq-ok">✓ ${txt}</span><span class="pq-day"><span class="hint">입금일</span>${pdayHtml(x.jid,x.ns.join(","),p&&p.paidOn)}</span>${taxChips(x.jid,m,x.ns)}<button type="button" class="linkish pq-undo" data-pqu="${pq.indexOf(x)}">되돌리기</button>`;}
function dueTag(p){if(!p.due)return`<span class="tag wait">날짜 미정</span>`;const n=dayDiff(TODAY,p.due);
  if(n<0)return`<span class="tag late">지연 ${-n}일</span>`;if(n===0)return`<span class="tag soon">오늘</span>`;
  return`<span class="tag ${n<=7?"soon":"wait"}">D-${n}</span>`;}
let payCat="open",payInCat="30";
/* 금액 칸: 계산서를 고른 입금은 부가세까지 더한 금액 + 작은 글씨로 부가세 */
const payAmtHtml=(m,p)=>`${won(payIn(m,p))}${payVat(m,p)?`<small class="ms-vat">부가세 ${won(payVat(m,p))} 포함</small>`:""}`;
function renderPay(){
  const t=payTotals(),vat=jobs.reduce((s,j)=>s+vatOf(moneyOf(j.id)),0);
  // 받을 돈은 고객이 실제로 낼 돈(계산서를 고른 입금·예전 부가세 별도 계약은 부가세 포함), 기간 없이 전체. 결산 매출은 부가세 뺀 금액을 시공 시작 달로 나눔
  $("payTiles").innerHTML=`<div class="tile"><small>받을 돈 (전체)</small><b>${won(t.bill)}</b>${vat?`<small>부가세 ${won(vat)} 포함</small>`:""}</div>
    <div class="tile"><small>받은 돈</small><b>${won(t.recv)}</b></div>
    <div class="tile ${t.unpaid?"warn":""}"><small>미수금</small><b>${won(t.unpaid)}</b></div>
    <div class="tile ${t.lateN?"bad":""}"><small>입금 지연</small><b>${t.lateN}건</b>${t.lateN?`<small>${won(t.lateAmt)}</small>`:""}</div>`;
  const withM=jobs.map(j=>({j,m:moneyOf(j.id)})).filter(x=>hasMoney(x.m));
  $("payEmpty").hidden=withM.length>0;
  $("payQErr").hidden=!pqErr;$("payQErr").textContent=pqErr;
  const todo=withM.flatMap(x=>x.m.pays.map((p,n)=>({...x,p,n,q:pqFind("one",x.j.id,n)})).filter(o=>!o.p.paid||o.q)).sort((a,b)=>(a.p.due||"9999").localeCompare(b.p.due||"9999"));
  $("payTodo").innerHTML=todo.length?todo.map(x=>`<tr data-j="${esc(x.j.id)}" tabindex="0"${x.q?` class="pq-row"`:""}><td><span class="d">${fmtW(x.p.due)}</span></td><td class="job"><b>${esc(x.j.name)}</b></td><td>${esc(x.p.label)}</td><td class="num push">${payAmtHtml(x.m,x.p)}</td>
      <td class="pq-cell"><div class="cell">${x.q?pqDone(x.q,"입금 확인"):`${dueTag(x.p)}<button type="button" class="btn ghost sm pq-btn" data-pq="one" data-jid="${esc(x.j.id)}" data-n="${x.n}">입금 확인</button>`}</div></td></tr>`).join("")
    :`<tr><td colspan="5" class="hint">받기로 한 입금 일정이 없어요.</td></tr>`;
  // 입금 내역: 최근 30일 / 계산서·현금 안 고른 입금(기간 없이 전체, 예전 부가세 별도 계약은 빼고). 칩을 누르면 바로 저장
  const paidAll=withM.flatMap(x=>x.m.pays.map((p,n)=>({...x,p,n})).filter(o=>o.p.paid&&o.p.amount>0));
  const undec=paidAll.filter(o=>!o.m.contract.vat&&!o.p.tax);
  if(payInCat==="q"&&!undec.length&&!pqTax.size)payInCat="30";
  const done=(payInCat==="q"?paidAll.filter(o=>!o.m.contract.vat&&(!o.p.tax||pqTax.has(`${o.j.id}|${o.n}`))):paidAll.filter(o=>o.p.paidOn&&o.p.paidOn>=addDays(TODAY,-30))).sort((a,b)=>(b.p.paidOn||"").localeCompare(a.p.paidOn||""));
  $("payInCats").innerHTML=[["30","최근 30일",paidAll.filter(o=>o.p.paidOn&&o.p.paidOn>=addDays(TODAY,-30)).length],["q","계산서·현금 안 고름",undec.length]].map(([k,l,n])=>`<button class="chip${k===payInCat?" on":""}${k==="q"&&n?" warn":""}" type="button" data-payin="${k}" aria-pressed="${k===payInCat}">${l} <b>${n}</b></button>`).join("");
  const sumBy=k=>done.filter(o=>!o.m.contract.vat&&(o.p.tax||"")===k),sw=a=>a.reduce((s,o)=>s+payIn(o.m,o.p),0);
  const inv=sumBy("inv"),cash=sumBy("cash"),und=sumBy(""),olds=done.filter(o=>o.m.contract.vat);
  $("payInSum").innerHTML=done.length?[inv.length?`계산서 ${inv.length}건 <b>${won(sw(inv))}</b> (부가세 ${won(inv.reduce((s,o)=>s+payVat(o.m,o.p),0))} 포함)`:"",cash.length?`현금 ${cash.length}건 <b>${won(sw(cash))}</b>`:"",und.length?`안 고름 ${und.length}건 <b>${won(sw(und))}</b>`:"",olds.length?`예전 부가세 별도 ${olds.length}건 ${won(sw(olds))}`:""].filter(Boolean).join(" · "):"";
  $("payDone").innerHTML=done.length?done.map(x=>`<tr data-j="${esc(x.j.id)}" tabindex="0"><td><span class="d">${x.p.paidOn?fmtW(x.p.paidOn):"날짜 없음"}</span></td><td class="job"><b>${esc(x.j.name)}</b></td><td>${esc(x.p.label)}</td><td class="num push">${payAmtHtml(x.m,x.p)}</td><td class="tx-cell">${taxChips(x.j.id,x.m,[x.n])}</td></tr>`).join("")
    :`<tr><td colspan="5" class="hint">${payInCat==="q"?"계산서·현금을 안 고른 입금이 없어요.":"최근 30일 동안 들어온 입금이 없어요."}</td></tr>`;
  // 현장별 수금: 정산 중 / 정산 종료(받을 돈 다 받음)로 나눔
  const perAll=withM.filter(x=>billTotal(x.m)>0),doneN=perAll.filter(x=>settledM(x.m)).length,lastIn=m=>m.pays.map(p=>p.paidOn||"").sort().pop()||"";
  $("payCats").innerHTML=perAll.length?[["open","정산 중",perAll.length-doneN],["done","정산 종료",doneN]].map(([k,l,n])=>`<button class="chip${k===payCat?" on":""}" type="button" data-paycat="${k}" aria-pressed="${k===payCat}">${l} <b>${n}</b></button>`).join(""):"";
  const perJob=perAll.filter(x=>pqFind("all",x.j.id)?payCat==="open":settledM(x.m)===(payCat==="done")).sort((a,b)=>payCat==="done"?lastIn(b.m).localeCompare(lastIn(a.m)):unpaidOf(b.m)-unpaidOf(a.m)||a.j.name.localeCompare(b.j.name));
  $("payJobs").innerHTML=perJob.length?perJob.map(({j,m})=>{const u=unpaidOf(m),next=m.pays.filter(p=>!p.paid&&p.due).map(p=>p.due).sort()[0];
    const gap=planTotal(m)-m.pays.reduce((a,p)=>a+p.amount,0),q=pqFind("all",j.id);
    if(q)return`<tr data-j="${esc(j.id)}" tabindex="0" class="pq-row"><td class="job"><b>${esc(j.name)}</b><small>${sub(j)}</small></td><td class="num" data-l="받을 돈">${won(billTotal(m))}</td><td class="num" data-l="받은 돈">${won(received(m))}</td><td class="num" data-l="미수금">0원</td>
      <td class="full pq-cell"><div class="cell">${pqDone(q,`수금 완료 · ${won(pqAmt(q))} 받음`)}</div></td></tr>`;
    return`<tr data-j="${esc(j.id)}" tabindex="0"><td class="job"><b>${esc(j.name)}</b><small>${sub(j)}</small></td><td class="num" data-l="받을 돈">${won(billTotal(m))}</td><td class="num" data-l="받은 돈">${won(received(m))}</td><td class="num" data-l="미수금">${u?`<b>${won(u)}</b>`:"0원"}</td>
      <td class="full"><div class="cell">${settledM(m)?`<span class="tag st-end">정산 종료</span>`:payTag(j)}${next?`<span class="hint">다음 ${fmt(next)}</span>`:""}${gap>0&&u?`<span class="hint">일정 없는 금액 ${won(gap)}</span>`:""}${u?`<button type="button" class="btn sm pq-btn pq-all" data-pq="all" data-jid="${esc(j.id)}">수금 완료</button>`:""}</div></td></tr>`}).join("")
    :`<tr><td colspan="5" class="hint">${!perAll.length?"계약금액을 넣은 현장이 없어요.":payCat==="done"?"정산이 끝난 현장이 아직 없어요.":"정산 중인 현장이 없어요."}</td></tr>`;
}
document.addEventListener("click",e=>{const c=e.target.closest("[data-paycat]");if(!c)return;payCat=c.dataset.paycat;renderPay();});
document.addEventListener("click",e=>{const c=e.target.closest("[data-payin]");if(!c)return;payInCat=c.dataset.payin;pqTax.clear();renderPay();});

/* 거래처 정산 (관리자): 현장 매입 중 거래처를 적은 것만 모아 거래처별 줄 돈(미지급)과 입고 대기를 봄. 지급·입고 체크는 그 현장 매입 줄에 저장 */
let vdErr="",vdUndo=null;const vdOpen=new Set();
function renderVend(){if(!isAdmin)return;
  const all=costList(),rows=all.filter(o=>isVend(o.x)),mon=TODAY.slice(0,7),sum=a=>a.reduce((t,o)=>t+o.x.amount,0);
  const unpaid=rows.filter(o=>!o.x.paid),wait=all.filter(o=>gotWait(o.x)).sort((a,b)=>a.x.due.localeCompare(b.x.due)),late=wait.filter(o=>o.x.due<TODAY);
  const names=[...new Set(rows.map(o=>o.x.v))];
  $("vdTiles").innerHTML=`<div class="tile ${unpaid.length?"warn":""}"><small>줄 돈 (미지급)</small><b>${won(sum(unpaid))}</b><small>거래처 ${new Set(unpaid.map(o=>o.x.v)).size}곳 · ${unpaid.length}건</small></div>
    <div class="tile"><small>${+mon.slice(5)}월 매입</small><b>${won(sum(rows.filter(o=>(o.x.d||"").startsWith(mon))))}</b><small>매입일 기준</small></div>
    <div class="tile"><small>${+mon.slice(5)}월 지급</small><b>${won(sum(rows.filter(o=>o.x.paid&&(o.x.paidOn||"").startsWith(mon))))}</b></div>
    <div class="tile ${late.length?"bad":""}"><small>입고 대기</small><b>${wait.length}건</b>${late.length?`<small>예정일 지남 ${late.length}건</small>`:""}</div>`;
  $("vdEmpty").hidden=rows.length>0||wait.length>0;
  const chk=(o,kind)=>`<input type="checkbox" data-c${kind}="${o.i}" data-jid="${esc(o.j.id)}" data-sig="${esc(costSig(o.x))}"`;
  const jb=j=>`<button type="button" class="wg-job" data-j="${esc(j.id)}">${esc(j.name)}</button>`;
  $("vdWaitBox").hidden=!wait.length;
  $("vdWait").innerHTML=wait.map(o=>`<tr><td><span class="d">${fmtW(o.x.due)}</span></td><td class="job">${jb(o.j)}${o.j.i.start?` <small class="hint">시공 ${fmt(o.j.i.start)}</small>`:""}</td><td>${o.x.v?`<b>${esc(o.x.v)}</b> · `:""}${esc(o.x.cat)}${o.x.note?` <span class="hint">${esc(o.x.note)}</span>`:""}</td><td class="num push">${won(o.x.amount)}</td>
    <td><div class="cell">${o.x.due<TODAY?`<span class="tag late">늦음</span>`:o.j.i.start&&o.x.due>o.j.i.start&&o.j.i.start>=TODAY?`<span class="tag late">시공보다 늦음</span>`:""}<label class="check">${chk(o,"got")}>입고 확인</label></div></td></tr>`).join("");
  const cards=names.map(n=>{const rs=rows.filter(o=>o.x.v===n),un=rs.filter(o=>!o.x.paid),old=un.map(o=>o.x.d||"").filter(Boolean).sort()[0];
    return{n,rs,un,due:sum(un),old};}).sort((a,b)=>b.due-a.due||a.n.localeCompare(b.n,"ko"));
  const since=addDays(TODAY,-90),rowLi=o=>`<li class="${o.x.paid?"paid":""}"><div class="vd-l"><span class="d">${o.x.d?fmt(o.x.d):"—"}</span>${jb(o.j)}<b class="num">${won(o.x.amount)}</b></div><div class="vd-l"><span class="hint">${esc(o.x.cat)}${o.x.note?` · ${esc(o.x.note)}`:""}</span><label class="check">${chk(o,"paid")}${o.x.paid?" checked":""}>${o.x.paid?`지급 ${o.x.paidOn?fmt(o.x.paidOn):"완료"}`:"지급"}</label></div></li>`;
  $("vdList").innerHTML=cards.map(c=>{const shown=c.rs.filter(o=>!o.x.paid||(o.x.paidOn||o.x.d||"")>=since).sort((a,b)=>(a.x.paid-b.x.paid)||(a.x.paid?(b.x.paidOn||"").localeCompare(a.x.paidOn||""):(a.x.d||"").localeCompare(b.x.d||""))),hid=c.rs.length-shown.length;
    const undo=vdUndo&&vdUndo.n===c.n;
    return`<div class="wg-card vd-card${c.un.length?"":" done"}"><div class="wg-head"><b class="wg-name">${esc(c.n)}</b>${c.un.length?"":`<span class="tag ok">다 지급</span>`}<b class="wg-sum">${c.un.length?won(c.due):"0원"}</b></div>
      <div class="wg-line">${c.un.length?`미지급 ${c.un.length}건${c.old?` · 가장 오래된 매입 ${fmt(c.old)}`:""}`:`매입 ${c.rs.length}건 모두 지급`} · 이번 달 매입 ${won(sum(c.rs.filter(o=>(o.x.d||"").startsWith(mon))))}</div>
      <details class="wg-more" data-vdd="${esc(c.n)}"${vdOpen.has(c.n)?" open":""}><summary>매입 내역 ${shown.length}건</summary><div class="wg-in"><ul class="vd-rows">${shown.map(rowLi).join("")||`<li class="hint">최근 90일 매입이 없어요.</li>`}</ul>${hid?`<p class="hint" style="margin:0">90일 전에 지급 끝난 ${hid}건은 엑셀 백업의 매입 시트에 있어요.</p>`:""}</div></details>
      ${undo?`<div class="qc-done"><span>✓ ${vdUndo.list.length}건 지급 완료했어요</span><button type="button" class="linkish" data-vdundo>되돌리기</button></div>`:c.un.length?`<div><button class="btn ghost sm" type="button" data-vdall="${esc(c.n)}">미지급 ${c.un.length}건 모두 지급 완료</button></div>`:""}</div>`;}).join("");
  $("vdErr").hidden=!vdErr;$("vdErr").textContent=vdErr;
  const noV=all.filter(o=>!o.x.v&&!isLabor(o.x));
  $("vdNote").innerHTML=`현장 정산 보기에서 매입을 넣을 때 거래처를 적으면 여기에 모여요. 지급·입고 체크는 그 현장 매입에도 똑같이 저장돼요. 시공 인건비는 시공자 정산에서 따로 봐요.${noV.length?` 거래처를 안 적은 매입 ${noV.length}건(${won(sum(noV))})은 여기 안 나와요.`:""}`;}
document.addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.vdd!==undefined){if(d.open)vdOpen.add(d.dataset.vdd);else vdOpen.delete(d.dataset.vdd);}},true);
document.addEventListener("click",e=>{const a=e.target.closest("[data-vdall]");
  if(a){const n=a.dataset.vdall,list=costList().filter(o=>isVend(o.x)&&!o.x.paid&&o.x.v===n).map(o=>({jid:o.j.id,i:o.i,sig:costSig(o.x)}));if(!list.length)return;a.disabled=true;
    costSet(list,paidPatch(true)).then(ok=>{vdErr=ok?"":"일부를 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";
      vdUndo={n,list:list.map(o=>{const m=moneyOf(o.jid),x=m.costs[o.i];return x&&x.paid?{jid:o.jid,i:o.i,sig:costSig(x)}:null;}).filter(Boolean)};if(!vdUndo.list.length)vdUndo=null;render();});return;}
  const u=e.target.closest("[data-vdundo]");if(u&&vdUndo){const x=vdUndo;u.disabled=true;
    costSet(x.list,paidPatch(false)).then(ok=>{vdUndo=null;vdErr=ok?"":"되돌리지 못했어요. 다시 눌러 주세요.";render();});}});

/* 시공자 정산 (관리자). 일당 × 시공일 + AS + 조정. 한 사람이 같은 날 두 현장이면 하루로 세고, 원가에는 그날 일당을 현장끼리 나눠 넣음 */
let wage={rates:{day:{},extra:0,as:0},months:{}},pay08=true,wageChan=null,laborCache=null,wgLater=false;
let wgY=now.getFullYear(),wgM=now.getMonth()+1;const wgOpen=new Set();
const ymKey=(y,m)=>`${y}-${pad(m)}`;
const sNum=v=>(String(v??"").trim().startsWith("-")?-1:1)*toNum(v);
const sComma=n=>n?(n<0?"-":"")+comma(Math.abs(n)):"";
const sWon=n=>(n>0?"+":"")+won(n);
function normRates(d){d=d||{};const day={};Object.entries(d.day||{}).forEach(([k,v])=>{const n=toNum(v);if(k&&n)day[k]=n;});return{day,extra:toNum(d.extra),as:toNum(d.as)};}
const normSnap=s=>s&&typeof s==="object"?s:null;
function normWm(d){d=d||{};const p={};Object.entries(d.p||{}).forEach(([k,v])=>{v=v||{};p[k]={adj:Math.round(+v.adj||0),note:String(v.note||""),paid:String(v.paid||""),snap:normSnap(v.snap)};});
  const x=d.x||{};return{p,x:{paid:String(x.paid||""),snap:normSnap(x.snap)}};}
const wmOf=k=>wage.months[k]||normWm();
const rateOf=n=>wage.rates.day[n]||0,asRateOf=n=>wage.rates.as||rateOf(n);
/* 사람별·날짜별 일: i = 그날 시공한 현장들, a = 그날 AS */
function workBook(from,to){const book={},at=(n,d)=>((book[n]??={})[d]??={i:[],a:[]});
  jobs.forEach(j=>{workDays(j).forEach(d=>{if(d>=from&&d<=to)[...new Set(crewOn(j,d).filter(Boolean))].forEach(c=>at(c,d).i.push(j));});
    j.f.as.forEach(a=>{if(a.crew&&a.date&&a.date>=from&&a.date<=to)at(a.crew,a.date).a.push({j,a});});});
  return book;}
/* 현장별 인건비 (일정 기준 자동): 시공·AS = 그날 일당을 현장끼리 나눔, 추가 투입 = 인원 × 1인 일당 */
function laborOf(j){
  if(!laborCache){laborCache={};const get=id=>(laborCache[id]??={crew:0,extra:0,miss:new Set()});
    if(isAdmin&&pay08){
      const book=workBook("0000","9999");
      Object.entries(book).forEach(([n,days])=>Object.entries(days).forEach(([d,u])=>{const reg=cdGet(n,d);
        if(u.i.length){const r=reg?cdTot(reg):rateOf(n);u.i.forEach(x=>{const o=get(x.id);if(r)o.crew+=r/u.i.length;else o.miss.add(n);});}
        else{const r=reg?cdTot(reg):asRateOf(n);u.a.forEach(x=>{const o=get(x.j.id);if(r)o.crew+=r/u.a.length;else o.miss.add(n);});}}));
      /* 일정에 없는 날 시공자가 등록한 일당은 고른 현장에 */
      cdays.forEach(r=>{if(r.job_id&&!(book[r.crew]&&book[r.crew][r.day])&&jobs.some(j=>j.id===r.job_id))get(r.job_id).crew+=cdTot(r);});
      if(wage.rates.extra)jobs.forEach(j=>{const n=extraSum(j);if(n)get(j.id).extra=n*wage.rates.extra;});}}
  return laborCache[j.id]||{crew:0,extra:0,miss:new Set()};}
/* 현장 원가 = 현장에 직접 적은 매입 · 인건비만 (2026-12-22 사장님 요청: 현장별 시공비 자동 입력 뺌, 현장 적는 곳에서 매입 · 매입처도 뺌 → 예전에 적은 것만 남음).
   시공비는 03 매출 · 매입 › 시공비에서 팀장별로 달마다 적음. laborOf(일정 × 일당)는 시공비 탭의 추가 투입 카드에만 씀 */
const jobCosts=j=>moneyOf(j.id).costs;
const jobCost=j=>jobCosts(j).reduce((a,x)=>a+x.amount,0);
/* 현장에서 따로 보는 시공비 = 현장에 직접 적은 시공 인건비 + 추가 투입 인건비. 나머지(자재·외주·운반)는 매입 */
const LABOR_CATS=["시공 인건비","추가 투입 인건비"],isLabor=x=>LABOR_CATS.includes(x.cat);
const jobLabor=j=>jobCosts(j).filter(isLabor).reduce((a,x)=>a+x.amount,0);
const jobBuy=j=>jobCost(j)-jobLabor(j);
/* 거래처 매입 = 거래처를 적은 자재·외주·운반 매입(시공 인건비는 시공자 정산에서). 입고 예정일을 적은 매입은 입고 확인까지 따라감 */
const isVend=x=>!!x.v&&!isLabor(x),gotWait=x=>!!x.due&&!x.got&&!isLabor(x);
const costSig=x=>[x.cat,x.amount,x.v||"",x.note].join("|");
const costList=()=>jobs.flatMap(j=>moneyOf(j.id).costs.map((x,i)=>({j,x,i})));
const vendDue=m=>m.costs.filter(x=>isVend(x)&&!x.paid).reduce((a,x)=>a+x.amount,0);
function vendNames(){const n=new Set();jobs.forEach(j=>{moneyOf(j.id).costs.forEach(x=>{if(x.v)n.add(x.v);});if(j.i.fl&&j.i.fl.pr.out)n.add(j.i.fl.pr.out);});
  return[...n].sort((a,b)=>a.localeCompare(b,"ko"));}
/* 매입 줄 고치기(입고·지급 체크). list = [{jid,i,sig}], sig가 다르면(그새 바뀐 줄) 건드리지 않음 */
function costSet(list,patch){const by={};list.forEach(o=>(by[o.jid]??=[]).push(o));
  return Promise.all(Object.entries(by).map(([jid,os])=>new Promise(res=>{qcQ=qcQ.then(async()=>{const j=jobs.find(x=>x.id===jid);if(!j)return res(false);
    const m=moneyOf(j.id);let hit=0;
    const costs=m.costs.map((x,i)=>{if(!os.some(o=>o.i===i&&o.sig===costSig(x)))return x;hit++;return normCost({...x,...patch(x)});});
    res(hit?await qcWrite(j,{col:"money",val:{...m,costs}}):false);}).catch(()=>res(false));}))).then(r=>r.every(Boolean));}
function wageMonth(y,m){const key=ymKey(y,m),from=key+"-01",to=key+"-31",book=workBook(from,to),rec=wmOf(key),cdm=cdays.filter(r=>r.day>=from&&r.day<=to);
  const people=[...new Set([...Object.keys(book),...Object.keys(rec.p),...cdm.map(r=>r.crew)])].map(n=>{
    const days=book[n]||{},ds=Object.keys(days).sort(),iD=ds.filter(d=>days[d].i.length),aD=ds.filter(d=>!days[d].i.length);
    const r=rec.p[n]||{adj:0,note:"",paid:"",snap:null},rate=rateOf(n),asRate=asRateOf(n);
    /* 시공자가 등록한 날은 그 금액, 나머지 날은 정해 둔 일당. 일정에 없는 날 등록은 따로 표시 */
    const reg=cdm.filter(x=>x.crew===n).map(x=>({...x,off:!days[x.day]})),has=new Set(reg.map(x=>x.day));
    const iS=iD.filter(d=>!has.has(d)).length,aS=aD.filter(d=>!has.has(d)).length,regSum=reg.reduce((a,x)=>a+x.amount,0),offN=reg.filter(x=>x.off).length;
    /* 시공자가 그날 일당과 함께 적은 추가 수당 (업데이트 16) */
    const xS=reg.reduce((a,x)=>a+x.xs,0),xN=reg.reduce((a,x)=>a+x.extras.length,0);
    const miss=!!((iS&&!rate)||(aS&&!asRate));
    const byJob=new Map(),add=(j,d,t)=>{if(!byJob.has(j.id))byJob.set(j.id,{j,i:[],a:[]});byJob.get(j.id)[t].push(d);};
    iD.forEach(d=>days[d].i.forEach(j=>add(j,d,"i")));aD.forEach(d=>days[d].a.forEach(x=>add(x.j,d,"a")));
    return{n,days:iD.length,as:aD.length,iS,aS,reg,regSum,xS,xN,offN,rate,asRate,adj:r.adj,note:r.note,paid:r.paid,snap:r.snap,miss,
      total:miss?null:iS*rate+aS*asRate+regSum+xS+r.adj,later:ds.filter(d=>d>TODAY).length,shared:iD.filter(d=>days[d].i.length>1).length,byJob:[...byJob.values()]};})
    .filter(p=>p.days||p.as||p.adj||p.paid||p.reg.length).sort((a,b)=>(b.days+b.as+b.offN)-(a.days+a.as+a.offN)||a.n.localeCompare(b.n,"ko"));
  const list=[];jobs.forEach(j=>j.f.extra.forEach(x=>{if(x.date&&x.date>=from&&x.date<=to&&+x.people>0)list.push({j,x});}));
  list.sort((a,b)=>a.x.date.localeCompare(b.x.date));
  const xn=list.reduce((a,o)=>a+(+o.x.people||0),0),xr=wage.rates.extra;
  const extra={list,people:xn,rate:xr,total:!xn?0:xr?xn*xr:null,paid:rec.x.paid,snap:rec.x.snap};
  const none=jobs.map(j=>({j,n:noCrewDays(j).filter(d=>d>=from&&d<=to).length})).filter(o=>o.n);
  return{key,people,extra,none};}
const shownPay=p=>p.paid&&p.snap?+p.snap.total||0:p.total;
const md=d=>`${+d.slice(5,7)}/${+d.slice(8)}`;
function wageMsg(y,m,p){const L=[`[네스트퍼니처 ${y}년 ${m}월 정산] ${p.n}님`];
  const rg=p.reg.length;
  if(p.days){L.push("",rg?`시공 ${p.days}일`:`시공 ${p.days}일 × ${won(p.rate)} = ${won(p.days*p.rate)}`);p.byJob.filter(b=>b.i.length).forEach(b=>L.push(`- ${b.j.name}: ${b.i.map(md).join(", ")} (${b.i.length}일)`));
    if(p.shared)L.push(`(같은 날 두 현장은 하루로 계산)`);}
  if(p.as){L.push("",rg?`AS ${p.as}일`:`AS ${p.as}일 × ${won(p.asRate)} = ${won(p.as*p.asRate)}`);p.byJob.filter(b=>b.a.length).forEach(b=>L.push(`- ${b.j.name}: ${b.a.map(md).join(", ")}`));}
  if(rg){L.push("",`등록한 일당 ${rg}일 = ${won(p.regSum)}`);p.reg.forEach(x=>L.push(`- ${md(x.day)} ${won(x.amount)}${x.note?` (${x.note})`:""}${x.extras.length?` + ${xTxt(x.extras)}`:""}${x.off?" · 일정에 없던 날":""}`));
    if(p.xS)L.push(`추가 수당 ${p.xN}건 = ${won(p.xS)}`);
    if(p.iS)L.push(`나머지 시공 ${p.iS}일 × ${won(p.rate)} = ${won(p.iS*p.rate)}`);
    if(p.aS)L.push(`나머지 AS ${p.aS}일 × ${won(p.asRate)} = ${won(p.aS*p.asRate)}`);}
  if(p.adj)L.push("",`조정 ${sWon(p.adj)}${p.note?` (${p.note})`:""}`);
  L.push("",`합계 ${won(p.total)}`);return L.join("\n");}
const wgBusy=()=>{const a=document.activeElement;return!!(a&&a.tagName==="INPUT"&&a.type!=="checkbox"&&a.closest("#view-wage"));};
function renderWage(){if(!isAdmin)return;
  $("wgUpdate").hidden=pay08;$("wgBody").hidden=!pay08;if(!pay08)return;$("wgUpd11").hidden=day11;$("wgUpd16").hidden=!(day11&&day16===false);
  if(wgBusy()){wgLater=true;return;}wgLater=false;
  const W=wageMonth(wgY,wgM),x=W.extra,xv=x.paid&&x.snap?+x.snap.total||0:x.total,xOn=!!(x.people||x.paid);
  $("wgTitle").textContent=`${wgY}년 ${wgM}월`;
  const items=W.people.map(p=>({v:shownPay(p),paid:!!p.paid})).concat(xOn?[{v:xv,paid:!!x.paid}]:[]);
  const tot=items.reduce((a,o)=>a+(o.v||0),0),paid=items.filter(o=>o.paid).reduce((a,o)=>a+(o.v||0),0),miss=items.filter(o=>o.v===null).length;
  $("wgTiles").innerHTML=`<div class="tile ${miss?"warn":""}"><small>이달 줄 돈</small><b>${won(tot)}</b>${miss?`<small>일당 미입력 ${miss}건은 빠짐</small>`:""}</div>
    <div class="tile"><small>지급 완료</small><b>${won(paid)}</b></div>
    <div class="tile ${tot-paid>0?"warn":""}"><small>남은 돈</small><b>${won(tot-paid)}</b></div>
    <div class="tile"><small>시공 연인원</small><b>${W.people.reduce((a,p)=>a+p.days+p.offN,0)+x.people}일</b>${x.people?`<small>추가 투입 ${x.people}명 포함</small>`:""}</div>`;
  const rt=(r,what="일당")=>r?won(r):`<span class="tag late">${what} 미입력</span>`;
  const head=(name,paidOn,v)=>`<div class="wg-head"><b class="wg-name">${name}</b>${paidOn?`<span class="tag ok">지급 ${fmt(paidOn)}</span>`:""}<b class="wg-sum">${v===null?"—":won(v)}</b></div>`;
  const jobBtn=j=>`<button type="button" class="wg-job" data-j="${esc(j.id)}">${esc(j.name)}</button>`;
  const card=p=>{const changed=p.paid&&p.snap&&p.total!==null&&p.total!==+p.snap.total,hints=[p.later&&`오늘 이후 예정 ${p.later}일 포함`,p.shared&&`같은 날 두 현장 ${p.shared}일은 하루로 계산`].filter(Boolean);
    return`<div class="wg-card${p.paid?" done":""}">${head(esc(p.n),p.paid,shownPay(p))}
      ${p.iS?`<div class="wg-line">시공 ${p.iS}일 × ${rt(p.rate)}</div>`:""}
      ${p.aS?`<div class="wg-line">AS ${p.aS}일 × ${rt(p.asRate)}</div>`:""}
      ${p.reg.length?`<div class="wg-line">시공자가 등록한 일당 ${p.reg.length}일 · ${won(p.regSum)}${p.offN?` <span class="tag soon">일정에 없는 날 ${p.offN}일</span>`:""}</div>`:""}
      ${p.xS?`<div class="wg-line">시공자가 적은 추가 수당 ${p.xN}건 · ${won(p.xS)}</div>`:""}
      ${p.adj?`<div class="wg-line">조정 ${sWon(p.adj)}${p.note?` · ${esc(p.note)}`:""}</div>`:""}
      ${hints.length?`<div class="hint">${hints.join(" · ")}</div>`:""}
      ${changed?`<div class="hint wg-warn">지급한 뒤 일정이 바뀌었어요. 지금 계산하면 ${won(p.total)}이에요.</div>`:""}
      <details class="wg-more" data-wgd="${esc(p.n)}"${wgOpen.has(p.n)?" open":""}><summary>현장별 날짜 · 조정 · 문자</summary><div class="wg-in">
        ${p.reg.length?`<div class="wg-reg"><b>시공자가 등록한 일당</b><ul class="wg-jobs">${p.reg.map(x=>{const j=x.job_id&&jobs.find(o=>o.id===x.job_id);
          return`<li><span class="d">${fmtW(x.day)}</span> ${won(x.amount)}${x.note?` · ${esc(x.note)}`:""}${x.extras.length?` <span class="wg-x">+ ${esc(xTxt(x.extras))}</span>`:""}${x.off?` <span class="tag soon">일정에 없는 날${j?` · ${esc(j.name)}`:""}</span>`:""}${x.by&&x.by!==p.n?` <span class="hint">${esc(x.by)} 등록</span>`:""}${x.locked?"":` <button class="linkish" type="button" data-cddel="${esc(x.id)}">지우기</button>`}</li>`;}).join("")}</ul></div>`:""}
        <ul class="wg-jobs">${p.byJob.map(b=>`<li>${jobBtn(b.j)} <span class="hint">${[b.i.length&&`시공 ${b.i.map(fmtW).join(", ")}`,b.a.length&&`AS ${b.a.map(fmtW).join(", ")}`].filter(Boolean).join(" · ")}</span></li>`).join("")||`<li class="hint">이달 일정이 없어요.</li>`}</ul>
        <div class="wg-adj"><label>조정 금액(원)<input class="swon" data-wgadj="${esc(p.n)}" value="${sComma(p.adj)}" placeholder="예: -125,000"></label><label>메모<input data-wgnote="${esc(p.n)}" value="${esc(p.note)}" placeholder="예: 반일 1번, 유류비"></label></div>
        <div><button class="btn ghost sm" type="button" data-wgmsg="${esc(p.n)}"${p.total===null?" disabled":""}>정산 문자 복사</button></div></div></details>
      <label class="check wg-paid"><input type="checkbox" data-wgpaid="${esc(p.n)}"${p.paid?" checked":""}${!p.paid&&p.total===null?" disabled":""}>지급 완료</label></div>`;};
  const xcard=!xOn?"":`<div class="wg-card${x.paid?" done":""}">${head("마감 추가 투입",x.paid,xv)}
      <div class="wg-line">연인원 ${x.people}명 × ${rt(x.rate,"1인 일당")}</div>
      <div class="hint">현장에 '추가 인원'으로만 적은 인원이에요 (이름 없이 기록).</div>
      <details class="wg-more" data-wgd=" x"${wgOpen.has(" x")?" open":""}><summary>날짜별 보기</summary><div class="wg-in"><ul class="wg-jobs">${x.list.map(o=>`<li>${jobBtn(o.j)} <span class="hint">${fmtW(o.x.date)} · ${+o.x.people}명${o.x.note?` · ${esc(o.x.note)}`:""}</span></li>`).join("")}</ul></div></details>
      <label class="check wg-paid"><input type="checkbox" data-wgxpaid${x.paid?" checked":""}${!x.paid&&x.total===null?" disabled":""}>지급 완료</label></div>`;
  $("wgList").innerHTML=W.people.map(card).join("")+xcard||`<div class="empty">${wgM}월에는 시공자가 잡힌 시공·AS 일정이 없어요.</div>`;
  $("wgNote").innerHTML=W.none.length?`<span class="tag late">시공자 미배정</span> ${W.none.map(o=>`${esc(o.j.name)} ${o.n}일`).join(", ")}은 시공자가 정해지지 않은 날이라 정산에 안 들어가요.`:"";
  const roster=[...new Set([...CREW,...jobs.flatMap(crewAll),...jobs.flatMap(j=>j.f.as.map(a=>a.crew)),...Object.keys(wage.rates.day)].filter(Boolean))];
  $("wgRates").innerHTML=roster.map(n=>`<label>${esc(n)}<input class="won" inputmode="numeric" data-rate="${esc(n)}" value="${comma(rateOf(n))}" placeholder="일당(원)"></label>`).join("")+
    `<label>마감 추가 투입 1인<input class="won" inputmode="numeric" data-ratex value="${comma(wage.rates.extra)}" placeholder="1인 일당(원)"></label>
    <label>AS 하루<input class="won" inputmode="numeric" data-rateas value="${comma(wage.rates.as)}" placeholder="비우면 각자 일당"></label>`;}
async function saveWage(key,data){$("wgSaved").textContent="저장 중…";
  const {error}=await sb.from("crew_pay").upsert({key,data,updated_at:new Date().toISOString()});
  $("wgSaved").textContent=error?"저장 못 함 · 인터넷 확인 후 다시 고쳐 주세요":"저장됨";return!error;}
/* 지급 완료 체크 (시공자 정산 화면 · 통장 내역): 그때 금액을 그대로 남김(snap). n = null 이면 마감 추가 투입. 지급일 day(없으면 오늘) */
function wagePaySet(y,m,n,on,day){const key=ymKey(y,m),W=wageMonth(y,m),p=n===null?W.extra:W.people.find(x=>x.n===n);
  const rec=normWm(JSON.parse(JSON.stringify(wmOf(key)))),o=n===null?rec.x:(rec.p[n]??={adj:0,note:"",paid:"",snap:null});
  if(on&&p&&p.total!==null){o.paid=day||TODAY;o.snap={total:p.total,days:p.days,as:p.as,rate:p.rate,asRate:p.asRate,adj:p.adj,people:p.people,...(p.reg&&p.reg.length?{reg:p.regSum,regDays:p.reg.length}:{}),...(p.xS?{xs:p.xS,xn:p.xN}:{})};}else{o.paid="";o.snap=null;}
  wage.months[key]=rec;const saved=saveWage(key,rec);
  if(n!==null&&p&&p.reg)cdLock(p.reg,on&&p.total!==null);
  return saved;}
function wmEdit(n,fn){const key=ymKey(wgY,wgM),rec=normWm(JSON.parse(JSON.stringify(wmOf(key))));
  fn(n===null?rec.x:(rec.p[n]??={adj:0,note:"",paid:"",snap:null}));wage.months[key]=rec;saveWage(key,rec);renderWage();}
$("view-wage").addEventListener("change",e=>{const t=e.target,d=t.dataset||{};
  if("rate" in d||"ratex" in d||"rateas" in d){const box=$("wgRates"),day={...wage.rates.day};
    box.querySelectorAll("[data-rate]").forEach(i=>{const n=toNum(i.value);if(n)day[i.dataset.rate]=n;else delete day[i.dataset.rate];});
    wage.rates=normRates({day,extra:box.querySelector("[data-ratex]").value,as:box.querySelector("[data-rateas]").value});laborCache=null;saveWage("rates",wage.rates);render();return;}
  if("wgadj" in d){const v=Math.round(sNum(t.value));wmEdit(d.wgadj,o=>{o.adj=v;});return;}
  if("wgnote" in d){const v=t.value.trim();wmEdit(d.wgnote,o=>{o.note=v;});return;}
  if("wgpaid" in d||"wgxpaid" in d){wagePaySet(wgY,wgM,"wgpaid" in d?d.wgpaid:null,t.checked);renderWage();}});
$("view-wage").addEventListener("focusout",()=>setTimeout(()=>{if(wgLater&&!wgBusy())renderWage();},0));
$("view-wage").addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&"wgd" in d.dataset)(d.open?wgOpen.add(d.dataset.wgd):wgOpen.delete(d.dataset.wgd));},true);
document.addEventListener("click",async e=>{const b=e.target.closest("[data-wgmsg]");if(!b)return;
  const p=wageMonth(wgY,wgM).people.find(x=>x.n===b.dataset.wgmsg);if(!p||p.total===null)return;
  flash(b,await copyText(wageMsg(wgY,wgM,p))?"복사됨":"복사 안 됨",true);});
$("wgPrev").onclick=()=>{if(--wgM<1){wgM=12;wgY--}renderWage()};
$("wgNext").onclick=()=>{if(++wgM>12){wgM=1;wgY++}renderWage()};
$("wgNow").onclick=()=>{wgY=now.getFullYear();wgM=now.getMonth()+1;renderWage()};
async function loadWage(){if(!isAdmin)return;
  const {data,error}=await sb.from("crew_pay").select("*");
  pay08=!(error&&/crew_pay|42P01|PGRST20/i.test(`${error.code} ${error.message}`));
  if(!error){const w={rates:normRates(),months:{}};(data||[]).forEach(r=>{if(r.key==="rates")w.rates=normRates(r.data);else if(/^\d{4}-\d{2}$/.test(r.key))w.months[r.key]=normWm(r.data);});wage=w;}
  laborCache=null;
  if(pay08&&!error&&!wageChan)wageChan=sb.channel("nest-pay").on("postgres_changes",{event:"*",schema:"public",table:"crew_pay"},()=>loadWage().then(render)).subscribe();}

/* 결산 (관리자). 매출 = 계약금액(부가세 별도 계약은 부가세 뺀 금액), 매입 = 현장 원가(자재·외주 등) + 회사 지출에 '자재·외주 매입'으로 적은 돈,
   시공비 = 인건비, 회사 지출 = 임대료·급여 같은 고정비, 잡비 = 식대·주유 같은 자잘한 비용(2026-12-22 회사 지출에서 나눔).
   현장 매출·매입의 기준 달 = 시공 시작한 달(없으면 계약일), 지출은 쓴 날의 달. 매달 반복 지출은 시작한 달부터 이번 달까지(끝나는 달이 있으면 거기까지) */
let salesY=now.getFullYear(),salesM=0,expenses=[],pay09=true,expChan=null,expEdit=null;
/* 자재·외주 매입: 현장마다 안 나누고 '매입' 탭에 한 달에 한 번 적는 매입(expenses 표, 이 항목으로). 손익에서는 지출이 아니라 매입으로 셈.
   회사 지출 탭에는 이 항목이 안 나오고(EXP_ETC), 매입 탭이 이 항목만 다룸 */
const BUY_EXP="자재·외주 매입";
/* 잡비: 달마다 카드·통장 엑셀을 올려서 고른 식대·주유 등. expenses 표에 cat = '잡비·식대'처럼 저장(SQL 필요 없음). 잡비 탭만 다룸 */
const JAP_CATS=["잡비·식대","잡비·주유·주차","잡비·소모품","잡비·택배·퀵","잡비·기타"];
const isJap=x=>JAP_CATS.includes(x.cat),japName=c=>String(c||"").replace(/^잡비·/,"");
/* 회사 지출(고정비)에서 새로 고르는 항목. 소모품 · 식대·복리후생은 잡비로 옮겨서 새로는 안 고르지만, 예전에 적은 줄은 그대로 회사 지출에 남음 */
const EXP_FIX=["임대료","급여·4대보험","세금·공과금","통신·사무","차량·유류","공구·장비","광고·홍보","수수료·기타"],EXP_OLD=["소모품","식대·복리후생"];
const EXP_CATS=[BUY_EXP,...EXP_FIX,...EXP_OLD,...JAP_CATS];
/* 시공비를 팀장별로 직접 적기 (2026-12-22): 매입처처럼 달마다 팀장 이름별 금액. expenses 표에 cat '시공비', day = 그 달 1일, note = 팀장 이름.
   팀장 목록 = 금액 0 · 매달(repeat) · note = 이름인 줄(isLmark). 월별 · 연 시공비와 손익의 시공비 = 팀장별로 적은 금액 합계만(사장님 요청).
   일당 자동 계산 · 현장에 적은 인건비는 현장 원가에만 쓰고 손익 시공비에는 안 넣음 */
const LAB_EXP="시공비";
/* 매출 직접 적기 (2026-12-28 사장님 요청 "매출도 매입처럼 업체 적고 매출금액 직접 넣을 수 있게도"): 매입처처럼 업체마다 그 달 매출 금액.
   expenses 표에 cat '매출', day = 그 달 1일, note = 업체 이름(SQL 필요 없음). 업체 목록 = 금액 0 · 매달(repeat) · note = 이름인 줄(isRmark).
   어떤 달 어떤 업체에 직접 적은 금액이 있으면 그 달 그 업체 매출 = 적은 금액(그 업체의 그 달 현장 계약금액은 안 더해서 두 번 안 셈).
   직접 안 적은 업체 · 달은 지금처럼 현장 계약금액. 업체 이름은 매출 탭 업체별 표의 이름(현장 업체 칸, 없으면 고객명)과 같아야 겹침을 알아봄 */
const REV_EXP="매출";
const isRmark=x=>x.cat===REV_EXP&&x.repeat&&!x.amount;
const revEnt=()=>expenses.filter(x=>x.cat===REV_EXP&&!isRmark(x));
const revKey=s=>String(s||"").trim();
const revDir=()=>{const m=new Map();revEnt().forEach(x=>{if(!x.amount)return;const k=`${x.day.slice(0,7)}|${revKey(x.note)}`;m.set(k,(m.get(k)||0)+x.amount);});return m;};
const revOver=(j,D=revDir())=>D.has(`${jobMonth(j)}|${coOf(j)}`);
/* 기간 매출 = 직접 적은 매출 + (직접 안 적은 업체 · 달의) 현장 계약금액 */
const revTot=(yms,js,D=revDir())=>{let s=0;D.forEach((v,k)=>{if(yms.includes(k.slice(0,7)))s+=v;});
  js.forEach(j=>{const ym=jobMonth(j);if(yms.includes(ym)&&!D.has(`${ym}|${coOf(j)}`))s+=moneyOf(j.id).contract.amount;});return s;};
/* 통장 내역에서 고르는 항목: 예전 항목은 빼고 */
const EXP_PICK=[BUY_EXP,...EXP_FIX,...JAP_CATS];
const jobMonth=j=>(j.i.start||moneyOf(j.id).contract.date||"").slice(0,7);
const bar=(v,max,cls="")=>!v?"":`<span class="bar ${cls}"><i style="width:${max>0?Math.max(0,Math.min(100,v/max*100)):0}%"></i></span>`;
const curYM=()=>TODAY.slice(0,7);
const expIn=(x,ym)=>x.repeat?x.day.slice(0,7)<=ym&&ym<=curYM()&&(!x.until||ym<=x.until):x.day.slice(0,7)===ym;
/* only: "buy" = 자재·외주 매입만, "lab" = 팀장별로 적은 시공비만, "jap" = 잡비만, "etc" = 회사 지출(고정비)만, "rev" = 직접 적은 매출만(지출 아님), 없으면 전부 */
const expKind=x=>x.cat===BUY_EXP?"buy":x.cat===LAB_EXP?"lab":x.cat===REV_EXP?"rev":isJap(x)?"jap":"etc";
const expSum=(yms,only)=>expenses.reduce((a,x)=>only&&expKind(x)!==only?a:a+x.amount*yms.filter(m=>expIn(x,m)).length,0);
const yearMonths=y=>[...Array(12)].map((_,k)=>`${y}-${pad(k+1)}`);
const EXP_ETC=[...EXP_FIX,...EXP_OLD];
const isLmark=x=>x.cat===LAB_EXP&&x.repeat&&!x.amount;
/* 그 달 시공비 = 팀장별로 적은 금액 합계. labMiss = 매출(계약금액)은 있는데 시공비를 안 적은 달(이번 달까지). js = 현장 목록 */
const labDirect=ym=>expSum([ym],"lab");
const labMiss=(yms,js)=>{const D=revDir();return yms.filter(ym=>ym<=curYM()&&!labDirect(ym)&&revTot([ym],js,D)>0);};
const moList=(list,max=3)=>list.length>max?`${list.slice(0,max).map(moL).join(", ")} 등 ${list.length}개월`:list.map(moL).join(", ");
const normExp=r=>({id:r.id,day:String(r.day||"").slice(0,10),cat:r.cat||"수수료·기타",amount:+r.amount||0,note:r.note||"",repeat:!!r.repeat,until:r.until||"",...(r.bank_id?{bank_id:String(r.bank_id)}:{})});
function renderSales(){
  const counted=jobs.filter(j=>moneyOf(j.id).contract.amount>0||jobCosts(j).length>0);
  const years=[...new Set([now.getFullYear(),...counted.map(j=>+jobMonth(j).slice(0,4)).filter(Boolean),...expenses.map(x=>+x.day.slice(0,4)).filter(Boolean)])].sort((a,b)=>b-a);
  if(!years.includes(salesY))salesY=years[0];
  ["sa","ex","rv","by","lb","jp"].forEach(k=>{$(k+"-y").innerHTML=years.map(y=>`<option value="${y}" ${y===salesY?"selected":""}>${y}년</option>`).join("");if($(k+"-m"))$(k+"-m").value=String(salesM);});
  const yms=salesM?[`${salesY}-${pad(salesM)}`]:yearMonths(salesY),inPer=j=>yms.includes(jobMonth(j));
  const sel=counted.filter(inPer),undated=counted.filter(j=>!jobMonth(j)).length;
  const rev=a=>a.reduce((s,j)=>s+moneyOf(j.id).contract.amount,0),buy=a=>a.reduce((s,j)=>s+jobBuy(j),0);
  const cashIn=list=>jobs.reduce((s,j)=>{const m=moneyOf(j.id);return s+m.pays.filter(p=>p.paid&&list.includes((p.paidOn||"").slice(0,7))).reduce((a,p)=>a+payIn(m,p),0);},0);
  const labP=list=>expSum(list,"lab"),miss=labMiss(yms,counted);
  const RDm=revDir(),RD=expSum(yms,"rev"),EB=expSum(yms,"buy"),R=revTot(yms,counted,RDm),B=buy(sel)+EB,L=labP(yms),C=B+L,E=expSum(yms,"etc"),J=expSum(yms,"jap"),P=R-C-E-J;
  const ofR=(v,t="")=>R?`<small class="ofr">매출의 <em>${pct(v,R)}</em>${t}</small>`:"";
  $("saTiles").innerHTML=`<div class="tile"><small>매출</small><b>${won(R)}</b><small>현장 ${sel.length}곳${RD?` · 직접 적은 ${won(RD)} 포함`:""} · 부가세 뺀 금액 · <button class="linkish" type="button" data-tab="rev">매출 보기</button></small></div><div class="tile"><small>매입</small><b>${won(B)}</b>${ofR(B)}<small>${EB?`매입 탭에 적은 ${won(EB)} 포함`:"자재·외주·운반"} · <button class="linkish" type="button" data-tab="buy">매입 보기</button></small></div>
    <div class="tile"><small>시공비</small><b>${won(L)}</b>${ofR(L)}<small>팀장별로 적은 금액 · <button class="linkish" type="button" data-tab="lab">시공비 보기</button></small></div>
    <div class="tile"><small>회사 지출 (고정비)</small><b>${won(E)}</b>${ofR(E)}<small><button class="linkish" type="button" data-tab="exp">회사 지출 보기</button></small></div>
    <div class="tile"><small>잡비</small><b>${won(J)}</b>${ofR(J)}<small><button class="linkish" type="button" data-tab="jap">잡비 보기</button></small></div><div class="tile ${P<0?"bad":""}"><small>순이익</small><b>${won(P)}</b>${ofR(P," (이익률)")}</div>
    <div class="tile"><small>실제 들어온 돈 (입금)</small><b>${won(cashIn(yms))}</b></div>
    ${miss.length?`<div class="tile warn"><small>시공비 안 적은 달</small><b>${miss.length}개월</b><small>${moList(miss)} · 매출은 있는데 시공비가 0원이라 순이익이 커 보여요 · <button class="linkish" type="button" data-lgto="${miss[miss.length-1]}">시공비 적기</button></small></div>`:""}`;
  $("saMix").hidden=!R;
  if(R){const parts=[["b","매입",B],["l","시공비",L],["e","회사 지출",E],["j","잡비",J],["p","순이익",Math.max(P,0)]],tot=Math.max(R,C+E+J);
    $("saMix").innerHTML=`<div class="mix-h"><small>매출 대비 비율 (매출 ${won(R)} = 100%)</small></div>
      <div class="mixbar" role="img" aria-label="매입 ${pct(B,R)}, 시공비 ${pct(L,R)}, 회사 지출 ${pct(E,R)}, 잡비 ${pct(J,R)}, 순이익 ${pct(P,R)}">${parts.filter(x=>x[2]>0).map(x=>`<i class="mx-${x[0]}" style="width:${x[2]/tot*100}%"></i>`).join("")}</div>
      <div class="mix-l">${[["b","매입",B],["l","시공비",L],["e","회사 지출",E],["j","잡비",J],["p","순이익",P]].map(x=>`<span class="${x[0]==="p"&&P<0?"neg":""}"><i class="dot mx-${x[0]}"></i>${x[1]} <b>${pct(x[2],R)}</b></span>`).join("")}</div>
      ${P<0?`<small class="neg">비용이 매출보다 ${won(-P)} 많아요.</small>`:""}`;}
  $("saYearsBox").hidden=!!salesM;$("saMonthsBox").hidden=!!salesM;
  const pc=(v,r)=>r&&v?`<small class="pc">${pct(v,r)}</small>`:"";
  const row=(label,attr,n,r,b,l,e,jp,max,ms=0)=>{const c=b+l,p=r-c-e-jp,any=r||c||e||jp;
    return`<tr ${attr} tabindex="0" class="${any?"":"zero"}"><td class="job"><b>${label}</b>${n?`<small class="m-only">${n}곳</small>`:""}</td><td class="num d-only">${n||""}</td><td class="num" data-l="매출">${r?won(r):"—"}</td><td class="num" data-l="매입">${b?won(b):"—"}${pc(b,r)}</td><td class="num" data-l="시공비">${l?won(l):ms?"":"—"}${ms?` <span class="tag wait" title="시공비 탭에서 팀장별로 적어 주세요">${ms>1?`${ms}개월 `:""}안 적음</span>`:""}${pc(l,r)}</td><td class="num" data-l="회사 지출">${e?won(e):"—"}${pc(e,r)}</td><td class="num" data-l="잡비">${jp?won(jp):"—"}${pc(jp,r)}</td><td class="num ${p<0?"neg":""}" data-l="순이익">${any?won(p):"—"}${pc(p,r)}</td><td class="barcell">${bar(r,max)}${bar(c+e+jp,max,"cost")}</td></tr>`;};
  if(!salesM){
    const ys=[...years].sort((a,b)=>a-b).map(y=>{const ym=yearMonths(y),js=counted.filter(j=>ym.includes(jobMonth(j)));return{y,n:js.length,r:revTot(ym,js,RDm),b:buy(js)+expSum(ym,"buy"),l:labP(ym),e:expSum(ym,"etc"),j:expSum(ym,"jap")};});
    const ymax=Math.max(1,...ys.map(x=>Math.max(x.r,x.b+x.l+x.e+x.j)));
    $("saYears").innerHTML=ys.map(x=>row(`${x.y}년`,`data-year="${x.y}"`,x.n,x.r,x.b,x.l,x.e,x.j,ymax,labMiss(yearMonths(x.y),counted).length)).join("");
    const months=yearMonths(salesY).map((ym,k)=>{const js=counted.filter(j=>jobMonth(j)===ym);return{k:k+1,ms:labMiss([ym],counted).length,n:js.length,r:revTot([ym],js,RDm),b:buy(js)+expSum([ym],"buy"),l:labP([ym]),e:expSum([ym],"etc"),j:expSum([ym],"jap")};});
    const max=Math.max(1,...months.map(x=>Math.max(x.r,x.b+x.l+x.e+x.j)));
    $("saMonths").innerHTML=months.map(x=>row(`${x.k}월`,`data-month="${x.k}"`,x.n,x.r,x.b,x.l,x.e,x.j,max,x.ms)).join("");}
  $("saJobs").innerHTML=sel.length?[...sel].sort((a,b)=>jobMonth(a).localeCompare(jobMonth(b))).map(j=>{const m=moneyOf(j.id),r=m.contract.amount,b=jobBuy(j),l=jobLabor(j),c=b+l;
    return`<tr data-j="${esc(j.id)}" tabindex="0"><td class="job"><b>${esc(j.name)}</b><small>${sub(j)}</small><small class="m-only">${sub(j)?" · ":""}${+jobMonth(j).slice(5)}월 기준</small></td><td class="d-only"><span class="d">${+jobMonth(j).slice(5)}월</span></td><td class="num" data-l="매출">${won(r)}${revOver(j,RDm)?` <span class="tag wait" title="이 달 이 업체 매출은 매출 탭에 직접 적은 금액으로 셈">직접 적은 매출로 셈</span>`:""}</td><td class="num" data-l="매입">${b?won(b):"—"}${pc(b,r)}</td><td class="num" data-l="시공비">${l?won(l):"—"}${pc(l,r)}</td><td class="num ${r-c<0?"neg":""}" data-l="현장 이익">${won(r-c)}${pc(r-c,r)}</td></tr>`}).join("")
    :`<tr><td colspan="6" class="hint">이 기간에 계약금액이나 매입·시공비를 넣은 현장이 없어요.</td></tr>`;
  /* 구성: 매입 = 현장 매입 항목별 + 매입 탭, 시공비 = 팀장별 */
  const cats=COST_CATS.filter(c=>!LABOR_CATS.includes(c)).map(c=>({c,v:sel.reduce((s,j)=>s+jobCosts(j).filter(x=>x.cat===c).reduce((a,x)=>a+x.amount,0),0)})).concat([{c:`${BUY_EXP} (매입 탭)`,v:EB}]).filter(x=>x.v);
  const labBy={};labEnt().forEach(x=>{const n=yms.filter(m=>expIn(x,m)).length,k=x.note.trim()||"이름 없음";if(n&&x.amount)labBy[k]=(labBy[k]||0)+x.amount*n;});
  const labRows=Object.entries(labBy).map(([n,v])=>({c:`${n} (팀장)`,v})).sort((a,b)=>b.v-a.v||koSort(a.c,b.c));
  const catRows=(list,tot,head)=>list.length?`<tr class="grp"><td><b>${head}</b></td><td class="num"><b>${won(tot)}</b></td><td class="num">${pct(tot,R)}</td><td class="barcell">${bar(tot,R)}</td></tr>`+list.map(x=>`<tr><td>${esc(x.c)}</td><td class="num">${won(x.v)}</td><td class="num">${pct(x.v,R)}</td><td class="barcell">${bar(x.v,R,"cost")}</td></tr>`).join(""):"";
  $("saCosts").innerHTML=cats.length||labRows.length?catRows(cats,B,"매입")+catRows(labRows,L,"시공비")
    :`<tr><td colspan="4" class="hint">매입·시공비 기록이 없어요.</td></tr>`;
  renderExpenses(yms,E);renderRev(yms,counted,R);renderBuy(counted);renderLab(counted);renderJap(yms,J,R);
  $("saNote").textContent=`매입·시공비·회사 지출·잡비·순이익 밑의 %는 그 기간 매출에 대한 비율이에요(매출 100원 중 몇 원인지). 매출은 계약금액이에요(부가세 별도 계약은 부가세를 뺀 금액). 매출 탭에서 업체별로 직접 적은 달은 그 업체 매출이 적은 금액이에요(그 업체 그 달 현장 계약금액은 안 더함). 매입은 자재비·외주·가공·운반 등이고(현장 매입 + 매입 탭에 한 달에 한 번 적은 돈), 시공비는 시공비 탭에서 팀장별로 적은 금액 합계예요(안 적은 달은 0원이라 그 달 순이익이 커 보여요). 현장 매입을 안 적은 현장은 현장별 표의 현장 이익에 자재비가 빠져 있어요. 현장별 표의 시공비는 그 현장에 직접 적은 인건비만이에요(일당 자동 계산은 안 넣어요). 회사 지출은 임대료·급여 같은 고정비이고, 잡비는 잡비 탭에서 카드·통장 엑셀로 골라 넣은 식대·주유 같은 비용이에요. 현장 매출·매입·시공비의 기준 달은 시공을 시작한 달이고(10월 30일 시작이면 10월), 시공일이 없으면 계약일 기준이에요. 회사 지출·잡비는 쓴 날의 달에 들어가고, 매달 반복 지출은 이번 달까지만 셉니다.${undated?` 시공일·계약일이 모두 없는 현장 ${undated}곳은 빠져 있어요.`:""}`;
}
function renderExpenses(yms,E){
  $("exUpdate").hidden=pay09;$("exBody").hidden=!pay09;$("exFilt").hidden=!pay09;if(!pay09)return;
  const list=expenses.filter(x=>expKind(x)==="etc").map(x=>({x,n:yms.filter(m=>expIn(x,m)).length})).filter(o=>o.n).sort((a,b)=>b.x.day.localeCompare(a.x.day));
  const monthly=expenses.filter(x=>expKind(x)==="etc"&&x.repeat&&expIn(x,curYM())).reduce((a,x)=>a+x.amount,0);
  $("exTiles").innerHTML=`<div class="tile"><small>회사 지출 합계 (${salesM?`${salesY}년 ${salesM}월`:`${salesY}년`})</small><b>${won(E)}</b><small>${list.length}건 · 식대·주유 같은 건 <button class="linkish" type="button" data-tab="jap">잡비</button>에</small></div>
    <div class="tile"><small>매달 나가는 고정비 (이번 달 기준)</small><b>${won(monthly)}</b><small>임대료처럼 매달 체크한 지출</small></div>`;
  const cats=EXP_ETC.map(c=>({c,v:list.filter(o=>o.x.cat===c).reduce((a,o)=>a+o.x.amount*o.n,0)})).filter(o=>o.v);
  $("exCats").innerHTML=cats.length?cats.map(o=>`<tr><td>${esc(o.c)}</td><td class="num">${won(o.v)}</td><td class="num">${pct(o.v,E)}</td><td class="barcell">${bar(o.v,E,"cost")}</td></tr>`).join("")
    :`<tr><td colspan="4" class="hint">이 기간에 적은 지출이 없어요.</td></tr>`;
  $("exList").innerHTML=list.length?list.map(({x,n})=>`<tr data-ex="${esc(x.id)}" tabindex="0"><td><span class="d">${fmtW(x.day)}</span></td><td>${esc(x.cat)}</td><td class="num push">${won(x.amount*n)}${n>1?` <small class="hint">${won(x.amount)} × ${n}달</small>`:""}</td>
    <td class="full">${x.repeat?`<span class="tag soon">매달${x.until?` · ~${+x.until.slice(5)}월`:""}</span> `:""}${x.bank_id?`<span class="tag wait">통장</span> `:""}${esc(x.note)}</td></tr>`).join("")
    :`<tr><td colspan="4" class="hint">이 기간에 적은 지출이 없어요. 아래에서 추가해 주세요.</td></tr>`;}
function fillExpForm(x){if(x&&x.cat===BUY_EXP){buyYm=x.day.slice(0,7);tab("buy");renderSales();return;}
  if(x&&isJap(x)){tab("jap");fillJapForm(x);return;}expEdit=x?x.id:null;
  /* 새로 적을 때는 고정비 항목만. 예전 항목(소모품 등)으로 적은 줄을 고칠 때만 그 항목도 보여 줌 */
  $("ex-cat").innerHTML=EXP_FIX.concat(x&&!EXP_FIX.includes(x.cat)?[x.cat]:[]).map(c=>`<option>${esc(c)}</option>`).join("");
  $("ex-day").value=x?x.day:TODAY;$("ex-cat").value=x?x.cat:EXP_FIX[0];$("ex-amt").value=x?comma(x.amount):"";$("ex-note").value=x?x.note:"";
  $("ex-rep").checked=x?!!x.repeat:true;$("ex-until").value=x?x.until:"";$("ex-untilBox").hidden=!$("ex-rep").checked;
  $("ex-save").textContent=x?"고치기":"지출 추가";$("ex-formTitle").textContent=x?"지출 고치기":"지출 적기";$("ex-del").hidden=!x;$("ex-cancel").hidden=!x;$("ex-err").hidden=true;}
async function saveExp(){const row={day:$("ex-day").value,cat:$("ex-cat").value,amount:toNum($("ex-amt").value),note:$("ex-note").value.trim(),repeat:$("ex-rep").checked,until:$("ex-rep").checked?$("ex-until").value:""};
  const err=t=>{$("ex-err").textContent=t;$("ex-err").hidden=false;};
  if(!row.day)return err("날짜를 넣어 주세요.");if(!row.amount)return err("금액을 넣어 주세요.");
  if(row.until&&row.until<row.day.slice(0,7))return err("반복이 끝나는 달이 시작한 달보다 빨라요.");
  $("ex-save").disabled=true;
  const {data,error}=expEdit?await sb.from("expenses").update(row).eq("id",expEdit).select():await sb.from("expenses").insert(row).select();
  $("ex-save").disabled=false;if(error)return err("저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
  const r=data&&data[0]?normExp(data[0]):null;if(r){expenses=expenses.filter(x=>x.id!==r.id);expenses.push(r);}
  fillExpForm(null);renderSales();}
async function delExp(){if(!expEdit)return;const gone=expenses.find(x=>x.id===expEdit);const {error}=await sb.from("expenses").delete().eq("id",expEdit);
  if(error){$("ex-err").textContent="지우지 못했어요. 다시 눌러 주세요.";$("ex-err").hidden=false;return;}
  expenses=expenses.filter(x=>x.id!==expEdit);fillExpForm(null);renderSales();
  /* 통장 내역에서 넣은 지출이면 그 거래는 다시 '확인할 것'으로 */
  if(gone&&gone.bank_id)bankUnlinkExp(gone.bank_id,gone.id).then(()=>{renderBank();renderHome();});}
async function loadExpenses(){if(!isAdmin){expenses=[];return;}
  const {data,error}=await sb.from("expenses").select("*").order("day");
  pay09=!(error&&/expenses|42P01|PGRST20/i.test(`${error.code} ${error.message}`));
  if(!error)expenses=(data||[]).map(normExp).filter(x=>x.day);
  if(pay09&&!error&&!expChan)expChan=sb.channel("nest-exp").on("postgres_changes",{event:"*",schema:"public",table:"expenses"},()=>{/* 잡비 엑셀처럼 여러 줄을 한 번에 넣으면 줄마다 알림이 와서, 잠깐 모았다가 한 번만 다시 읽음 */
    clearTimeout(expReT);expReT=setTimeout(()=>loadExpenses().then(()=>{if(isAdmin){renderSales();if(curTab==="home")renderHome();}}),700);}).subscribe();}
let expReT=null;
$("ex-rep").onchange=e=>{$("ex-untilBox").hidden=!e.target.checked;};
$("ex-save").onclick=saveExp;$("ex-del").onclick=delExp;$("ex-cancel").onclick=()=>fillExpForm(null);
fillExpForm(null);
document.addEventListener("click",e=>{const r=e.target.closest("[data-ex]");if(!r)return;const x=expenses.find(o=>o.id===r.dataset.ex);if(x){fillExpForm(x);$("ex-form").scrollIntoView({behavior:"smooth",block:"center"});}});
document.addEventListener("click",e=>{const r=e.target.closest("[data-year]");if(r){salesY=+r.dataset.year;salesM=0;renderSales();}});
["sa","ex","rv","by","lb","jp"].forEach(k=>{$(k+"-y").onchange=e=>{salesY=+e.target.value;renderSales()};if($(k+"-m"))$(k+"-m").onchange=e=>{salesM=+e.target.value;renderSales()};});
document.addEventListener("click",e=>{const r=e.target.closest("[data-month]");if(r){salesM=+r.dataset.month;renderSales();}});

/* 03 매출 · 매입 › 시공비 (2026-12-22, 사장님이 정한 구성): 위 카드 = 시공비 (그 해) · 시공 인건비 (그 달) · 추가 투입 인건비 (그 달 · 마감),
   아래 = 월별 시공비 표, 그 아래 = 팀장별 금액 적기(renderLg). 월별 · 연 시공비 = 팀장별로 적은 금액 합계(손익과 같음).
   추가 투입 인건비 = 그 달에 시공을 시작한 현장의 마감 추가 인원 인건비(현장에 적은 것, 없으면 추가 인원 × 1인 일당). 참고로만 보여 주고 합계엔 안 넣음 */
const labExtra=j=>{const man=moneyOf(j.id).costs.filter(x=>x.cat==="추가 투입 인건비").reduce((a,x)=>a+x.amount,0);return man||Math.round(laborOf(j).extra);};
const labNames=ym=>new Set(labEnt().filter(x=>x.amount&&x.day.slice(0,7)===ym).map(x=>x.note.trim())).size;
function renderLab(counted){
  const gm=lgMonth(),Y=salesY,yAll=yearMonths(Y),RDm=revDir(),revOf=list=>revTot(list,counted,RDm);
  const LY=expSum(yAll,"lab"),RY=revOf(yAll),LM=labDirect(gm),RM=revOf([gm]),nM=labNames(gm),missY=labMiss(yAll,counted),missM=labMiss([gm],counted).length>0;
  const xj=counted.filter(j=>jobMonth(j)===gm).map(j=>({x:labExtra(j),n:extraSum(j)})),XM=xj.reduce((a,o)=>a+o.x,0),XN=xj.reduce((a,o)=>a+o.n,0);
  const ofR=(v,r)=>r&&v?`<small class="ofr">매출의 <em>${pct(v,r)}</em></small>`:"";
  /* 네 번째 카드 (2026-12-29 사장님 요청): 팀장 이름별 그 해 시공비 합계(연 정산). 목록에 올린 팀장은 0원이어도 보여 줌 */
  const byLead={};labEnt().forEach(x=>{const n=yAll.filter(m=>expIn(x,m)).length;if(!n||!x.amount)return;const k=x.note.trim()||"이름 없음";byLead[k]=(byLead[k]||0)+x.amount*n;});
  labLeads().forEach(n=>{if(!(n in byLead))byLead[n]=0;});
  const leadRows=Object.entries(byLead).sort((a,b)=>b[1]-a[1]||koSort(a[0],b[0]));
  const leadTile=`<div class="tile lb-leads"><small>팀장별 연 정산 (${Y}년)</small>${leadRows.length?`<ul class="lb-ll">${leadRows.map(([n,v])=>`<li><span>${esc(n)}</span><b>${v?won(v):"—"}</b></li>`).join("")}</ul>`
    :`<b>—</b><small><button class="linkish" type="button" data-lgm="${gm}">아래에서 팀장 넣기</button></small>`}</div>`;
  $("lbTiles").innerHTML=`<div class="tile"><small>시공비 (${Y}년)</small><b>${won(LY)}</b>${ofR(LY,RY)}<small>${missY.length?`팀장별로 적은 금액 합계 · <span class="neg">${moList(missY)} 안 적음</span>`:"팀장별로 적은 금액 합계"}</small></div>
    <div class="tile${missM?" warn":""}"><small>시공 인건비 (${moL(gm)})</small><b>${LM?won(LM):"아직 안 적음"}</b>${ofR(LM,RM)}<small>${LM?`팀장 ${nM}명`:`<button class="linkish" type="button" data-lgm="${gm}">아래에서 팀장별로 적기</button>`}</small></div>
    <div class="tile"><small>추가 투입 인건비 (${moL(gm)} · 마감)</small><b>${won(XM)}</b><small>${XN?`마감 추가 인원 ${XN}명 · `:""}시공비 합계엔 안 들어가요</small></div>${leadTile}`;
  $("lbMonthsBox").hidden=!!salesM;
  if(!salesM){const ms=yAll.map((ym,k)=>({ym,k:k+1,n:labNames(ym),t:labDirect(ym),r:revOf([ym]),miss:missY.includes(ym)})),max=Math.max(1,...ms.map(m=>m.t));
    $("lbMonths").innerHTML=ms.map(m=>`<tr data-lgm="${m.ym}" tabindex="0" class="${m.t||m.miss||m.ym===gm?"":"zero"}${m.ym===gm?" on":""}"><td class="job"><b>${m.k}월</b>${m.n?`<small class="m-only">팀장 ${m.n}명</small>`:""}</td><td class="num d-only">${m.n?`${m.n}명`:""}</td><td class="num" data-l="시공비">${m.t?`<b>${won(m.t)}</b>`:m.miss?`<span class="tag wait">안 적음</span>`:"—"}</td><td class="num" data-l="매출 대비">${m.r&&m.t?pct(m.t,m.r):"—"}</td><td class="barcell">${bar(m.t,max,"cost")}</td></tr>`).join("");}
  renderLg(gm);
  $("lbNote").innerHTML=`월별 · 연 시공비는 <b>팀장별로 적은 금액 합계</b>예요. 손익의 시공비도 같은 금액이라, 안 적은 달은 시공비가 0원이 되어 그 달 순이익이 커 보여요. 일한 달은 꼭 적어 주세요. 일당 자동 계산과 현장에 적은 인건비는 합계에 안 들어가고, 팀장 칸 옆 회색 글씨로만 보여요(참고). 추가 투입 인건비(마감)는 그 달에 시공을 시작한 현장의 마감 추가 인원 인건비예요(현장에 적은 금액, 없으면 추가 인원 × 1인 일당). 이것도 시공비 합계엔 안 들어가니, 팀장에게 같이 줬다면 그 팀장 금액에 넣어 주세요. 시공자에게 줄 돈과 지급 완료 체크는 <button class="linkish" type="button" data-tab="wage">04 수금 · 지급 › 시공자 정산</button>에서 해요.`;}
/* 시공비 적기: 매입처처럼 팀장 목록 + 달마다 금액. 고친 칸만 저장, 금액을 지우고 저장하면 그 달 그 팀장 금액이 지워짐. 칸 옆 회색 = 그 팀장의 그 달 일당 계산(참고) */
let labYm="",lgDraft={},lgMsg="",lgErr="",lgDelKey="",lgDelT=null;
const labEnt=()=>expenses.filter(x=>x.cat===LAB_EXP&&!isLmark(x));
const labLeads=()=>[...new Set(expenses.filter(isLmark).map(x=>x.note.trim()).filter(Boolean))].sort(koSort);
const labSugg=()=>{const have=new Set(labLeads());return[...new Set([...CREW,...Object.keys((wage.rates&&wage.rates.day)||{}),...labEnt().map(x=>x.note.trim())])].filter(n=>n&&n.length<=30&&!have.has(n)).sort(koSort);};
/* 적는 달: 위에서 한 달을 고르면 그 달, 1년 전체면 표에서 누른 달, 없으면 지난 달(지난 달을 이미 적었으면 이번 달). 고른 해 밖이면 그 해 12월 */
const lgMonth=()=>{if(salesM)return`${salesY}-${pad(salesM)}`;if(labYm&&+labYm.slice(0,4)===salesY)return labYm;
  const d=labEnt().some(x=>x.day.slice(0,7)===prevYM())?curYM():prevYM();return +d.slice(0,4)===salesY?d:`${salesY}-12`;};
const lgGo=ym=>{lgDelKey="";labYm=ym;salesY=+ym.slice(0,4);if(salesM)salesM=+ym.slice(5,7);};
const lgEnts=(ym,n)=>labEnt().filter(x=>x.day.slice(0,7)===ym&&x.note.trim()===n);
const lgCur=(ym,n)=>lgEnts(ym,n).reduce((a,x)=>a+x.amount,0);
const lgDirty=gm=>Object.keys(lgDraft).filter(k=>k.startsWith(gm+"|")&&toNum(lgDraft[k])!==lgCur(gm,k.slice(gm.length+1))).length;
function renderLg(gm){
  const box=$("lgList"),ae=document.activeElement,focusIn=!!(ae&&ae.dataset&&ae.dataset.lgn!==undefined&&box.contains(ae))&&box.dataset.gm===gm;
  const leads=labLeads(),extra=[...new Set(labEnt().filter(x=>x.day.slice(0,7)===gm).map(x=>x.note.trim()))].filter(n=>!leads.includes(n)).sort(koSort);
  const names=[...leads,...extra],sum=names.reduce((a,n)=>a+lgCur(gm,n),0);
  let W=null;if(pay08)try{W=wageMonth(+gm.slice(0,4),+gm.slice(5,7));}catch(e){W=null;}
  const ref=n=>{const p=W&&W.people.find(x=>x.n===n),v=p?shownPay(p):null;return p&&v?`일당 계산 ${won(v)}`:"";};
  $("lgTitle").textContent=`${+gm.slice(0,4)}년 ${moL(gm)} 시공비 적기`;$("lg-month").value=gm;
  $("lgSum").textContent=sum?`적은 합계 ${won(sum)} · 이 달 시공비예요`:"아직 안 적었어요 · 안 적으면 이 달 시공비는 0원";
  if(!focusIn){box.dataset.gm=gm;
    box.innerHTML=names.length?names.map(n=>{const v=lgCur(gm,n),key=`${gm}|${n}`,d=lgDraft[key],reg=leads.includes(n),r=ref(n);
      const delOn=lgDelKey===key,del=v?`<button type="button" class="bg-x lg-del${delOn?" on":""}" data-lgdel="${esc(n)}" aria-label="${esc(n)} ${moL(gm)} 시공비 지우기">${delOn?"한 번 더 누르면 지워요":"지우기"}</button>`:"";
      return`<li class="bg-row${d!==undefined&&toNum(d)!==v?" dirty":""}"><span class="bg-n">${esc(n)}${reg?"":` <small class="hint">이 달만</small>`}</span>${r?`<small class="hint lg-ref">${r}</small>`:""}<input class="won bg-amt" inputmode="numeric" data-lgn="${esc(n)}" value="${esc(d!==undefined?d:v?comma(v):"")}" placeholder="0" autocomplete="off" aria-label="${esc(n)} ${moL(gm)} 시공비">${del}${reg?`<button type="button" class="bg-x" data-lgx="${esc(n)}" aria-label="${esc(n)} 목록에서 빼기">목록에서 빼기</button>`:`<button type="button" class="bg-x" data-lgreg="${esc(n)}">목록에 넣기</button>`}</li>`;}).join("")
      :`<li class="none">아직 올린 팀장이 없어요. 아래에서 팀장 이름을 넣어 두면 달마다 금액만 적으면 돼요.</li>`;}
  const dirty=lgDirty(gm);
  $("lg-save").textContent=dirty?`저장 (${dirty}명)`:"저장";$("lg-save").disabled=!names.length;
  $("lg-ok").textContent=lgMsg;$("lg-ok").hidden=!lgMsg;$("lg-err").textContent=lgErr;$("lg-err").hidden=!lgErr;
  const sg=labSugg();$("lgSugg").innerHTML=sg.map(n=>`<option value="${esc(n)}">`).join("");
  $("lgSuggBox").hidden=!sg.length;
  $("lgSuggBox").innerHTML=sg.length?`<small class="hint">시공자 명단에 있는 이름이에요. 팀장이면 누르세요.</small><div class="bg-chips">${sg.slice(0,30).map(n=>`<button type="button" class="chip" data-lgreg="${esc(n)}">${esc(n)} +</button>`).join("")}</div>`:"";}
async function saveLg(){const gm=lgMonth(),inputs=[...document.querySelectorAll("#lgList [data-lgn]")];lgErr="";lgMsg="";lgDelKey="";
  if(document.activeElement&&$("lgList").contains(document.activeElement))document.activeElement.blur();
  $("lg-save").disabled=true;let n=0,bad=0;
  for(const inp of inputs){const name=inp.dataset.lgn,v=toNum(inp.value),ents=lgEnts(gm,name),cur=ents.reduce((a,x)=>a+x.amount,0),key=`${gm}|${name}`;
    if(v===cur){delete lgDraft[key];continue;}
    try{
      if(v>0&&ents.length){const {data,error}=await sb.from("expenses").update({amount:v}).eq("id",ents[0].id).select();if(error)throw error;
        const r=data&&data[0]?normExp(data[0]):{...ents[0],amount:v};expenses=expenses.map(x=>x.id===r.id?r:x);for(const x of ents.slice(1))await bgDel(x);}
      else if(v>0){const {data,error}=await sb.from("expenses").insert({day:`${gm}-01`,cat:LAB_EXP,amount:v,note:name,repeat:false,until:""}).select();if(error)throw error;
        if(data&&data[0])expenses.push(normExp(data[0]));}
      else for(const x of ents)await bgDel(x);
      delete lgDraft[key];n++;}catch(e){bad++;}}
  lgGo(gm);
  lgErr=bad?"일부를 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.":"";lgMsg=bad?"":n?`✓ ${moL(gm)} 시공비 ${n}명을 저장했어요.`:"바뀐 금액이 없어요.";
  renderSales();}
async function lgReg(list){const have=new Set(labLeads()),add=[...new Set(list.map(n=>String(n||"").trim().slice(0,30)).filter(n=>n&&!have.has(n)))];lgErr="";lgMsg="";
  if(!add.length){renderSales();return;}
  const {data,error}=await sb.from("expenses").insert(add.map(n=>({day:`${curYM()}-01`,cat:LAB_EXP,amount:0,note:n,repeat:true,until:""}))).select();
  if(error){lgErr="팀장을 넣지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";renderSales();return;}
  (data||[]).forEach(r=>{const x=normExp(r);expenses=expenses.filter(o=>o.id!==x.id);expenses.push(x);});
  lgMsg=`✓ ${add.length>1?`팀장 ${add.length}명을`:`${add[0]}을(를)`} 목록에 넣었어요.`;renderSales();}
/* 잘못 적은 금액 지우기: 두 번 눌러야 지움(처음 누르면 '한 번 더 누르면 지워요', 5초 지나면 원래대로). 그 달 그 팀장 금액만, 목록은 그대로 */
async function lgDel(gm,name){const key=`${gm}|${name}`;clearTimeout(lgDelT);lgErr="";lgMsg="";
  if(lgDelKey!==key){lgDelKey=key;lgDelT=setTimeout(()=>{if(lgDelKey===key){lgDelKey="";renderSales();}},5000);renderSales();return;}
  lgDelKey="";const was=lgCur(gm,name);
  try{for(const x of lgEnts(gm,name))await bgDel(x);delete lgDraft[key];lgMsg=`✓ ${name} ${moL(gm)} 시공비 ${won(was)}을(를) 지웠어요.`;}
  catch(e){lgErr="지우지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";}
  renderSales();}
async function lgUnreg(name){lgErr="";lgMsg="";lgDelKey="";
  try{for(const x of expenses.filter(o=>isLmark(o)&&o.note.trim()===name))await bgDel(x);lgMsg=`${name}을(를) 목록에서 뺐어요. 예전에 적은 시공비는 그대로예요.`;}
  catch(e){lgErr="목록에서 빼지 못했어요. 다시 눌러 주세요.";}
  renderSales();}
$("lg-save").onclick=saveLg;
$("lg-month").addEventListener("change",e=>{const v=e.target.value;if(!/^\d{4}-\d{2}$/.test(v))return;lgGo(v);lgMsg="";lgErr="";renderSales();});
$("lg-addBtn").onclick=()=>{const v=$("lg-new").value.trim();if(!v){$("lg-new").focus();return;}$("lg-new").value="";lgReg([v]);};
$("lg-new").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("lg-addBtn").click();}});
$("view-lab").addEventListener("input",e=>{const el=e.target;if(!el.dataset||el.dataset.lgn===undefined)return;const gm=$("lgList").dataset.gm;lgDraft[`${gm}|${el.dataset.lgn}`]=el.value;lgMsg="";
  el.closest(".bg-row").classList.toggle("dirty",toNum(el.value)!==lgCur(gm,el.dataset.lgn));
  const dirty=lgDirty(gm);$("lg-save").textContent=dirty?`저장 (${dirty}명)`:"저장";$("lg-ok").hidden=true;});
$("view-lab").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset&&e.target.dataset.lgn!==undefined){e.preventDefault();const all=[...document.querySelectorAll("#lgList [data-lgn]")],k=all.indexOf(e.target);if(all[k+1])all[k+1].focus();else saveLg();}
  else if(e.key==="Enter"){const r=e.target.closest&&e.target.closest("tr[data-lgm]");if(r){e.preventDefault();r.click();}}});
document.addEventListener("click",e=>{const b=e.target.closest("[data-lgto]");if(!b)return;lgGo(b.dataset.lgto);lgMsg="";lgErr="";tab("lab");renderSales();
  setTimeout(()=>$("lgTitle").scrollIntoView({behavior:"smooth",block:"start"}),60);});
$("view-lab").addEventListener("click",e=>{const dl=e.target.closest("[data-lgdel]");if(dl){lgDel($("lgList").dataset.gm,dl.dataset.lgdel);return;}
  const x=e.target.closest("[data-lgx]");if(x){lgUnreg(x.dataset.lgx);return;}
  const g=e.target.closest("[data-lgreg]");if(g){lgReg([g.dataset.lgreg]);return;}
  const m=e.target.closest("[data-lgm]");if(m){const ym=m.dataset.lgm,tile=m.tagName!=="TR";
    lgGo(ym);lgMsg="";lgErr="";renderSales();$("lgTitle").scrollIntoView({behavior:"smooth",block:"start"});
    const f=document.querySelector("#lgList [data-lgn]");if(f&&tile)setTimeout(()=>f.focus({preventScroll:true}),350);}});

/* 03 매출 · 매입 › 잡비 (2026-12-22): 식대·주유·소모품처럼 자잘한 비용. 달마다 카드사·은행에서 받은 이용내역 엑셀을 올리면
   가맹점 이름(업종 칸이 있으면 그것도)으로 잡비를 골라 체크해 두고, 사장님이 확인한 뒤 넣음. expenses 표에 cat '잡비·…'(SQL 필요 없음).
   엑셀은 통장 내역과 같은 일꾼(bank-xlsx.js · bank.js의 bxRead)으로 읽음. 이미 넣은 줄(같은 날 · 금액 · 내용)은 다시 안 넣음.
   전에 잡비로 넣은 가맹점은 그때 항목으로, 체크를 풀고 넣은 가맹점은 다음에도 빼 둠(이 기기에 기억) */
let japX=null,japEdit=null,japMsg="",japMsgOk=true,japClr="",japBusyGo=false;
const JAP_RULE=[
  ["잡비·식대",/식당|음식|한식|중식|일식|양식|분식|김밥|국밥|국수|냉면|찌개|백반|뷔페|치킨|피자|버거|맥도날드|롯데리아|맘스터치|서브웨이|카페|커피|스타벅스|이디야|투썸|메가엠지씨|메가커피|컴포즈|빽다방|할리스|폴바셋|파스쿠찌|베이커리|제과|파리바게|뚜레쥬르|편의점|gs25|\bcu\b|씨유|세븐일레븐|7-?eleven|이마트24|미니스톱|배달의민족|배민|요기요|쿠팡이츠|도시락|본죽|떡볶이|족발|보쌈|고기|갈비|삼겹|횟집|해장|순대|감자탕|반점|짬뽕|돈까스|돈가스|우동|라멘|초밥|스시|푸드|주점|호프|포차|휴게음식|대중음식|음료/i],
  ["잡비·주유·주차",/주유|오일뱅크|칼텍스|s-?oil|에쓰오일|sk에너지|gs에너지|충전소|lpg|주차|파킹|parking|하이패스|도로공사|통행료|톨게이트|택시|카카오t|카카오모빌리티|티머니|세차|휴게소/i],
  ["잡비·택배·퀵",/택배|퀵|우체국|대한통운|로젠|한진|용달|화물/i],
  ["잡비·소모품",/다이소|철물|공구|문구|오피스|알파|홈플러스|이마트|롯데마트|코스트코|트레이더스|마트|슈퍼|할인점|쿠팡|11번가|지마켓|g마켓|옥션|네이버페이|스마트스토어|위메프|티몬|인터파크|하나로|생활용품/i]];
const JAP_NOT=[["자재 매입 같음",/목재|합판|보드|자재|도장|하드웨어|블룸|blum|헤펠레|hafele|유리|상판|필름|몰딩|엣지|가구|인테리어|건재/i],
  ["고정비 같음",/통신|\bkt\b|skt|sk텔레콤|lgu|유플러스|국세|지방세|세무서|보험|국민연금|건강보험|고용보험|급여|월세|임대|관리비|전기요금|한국전력|한전|수도요금|도시가스|광고|리스|렌탈|할부/i]];
const jxKey=s=>String(s||"").toLowerCase().replace(/\(주\)|㈜|주식회사|\s+|[()\[\]·.,\-_/*]/g,"").slice(0,40);
let japSkip=new Set();try{japSkip=new Set(JSON.parse(localStorage.getItem("nest-jap-skip")||"[]"))}catch(e){}
const japSkipSave=()=>{try{localStorage.setItem("nest-jap-skip",JSON.stringify([...japSkip].slice(-500)))}catch(e){}};
/* 카드사 이용내역 · 은행 거래내역 머리줄. 앞에 있는 것일수록 먼저 씀 (예: 결제일보다 이용일) */
const JXC={date:[/^(이용일|이용일자|이용일시|이용날짜|이용년월일)$/,/^(승인일|승인일자|승인일시|승인날짜|승인년월일)$/,/^(사용일|사용일자|사용일시|매출일|매출일자)$/,/^(결제일|결제일자)$/],
  amt:[/^(이용금액|이용원금|국내이용금액|이용금액원화)$/,/^(승인금액|사용금액|매출금액)$/,/^(금액|거래금액|원금|결제원금|원화금액)$/,/^(결제금액|청구금액|결제예정금액)$/],
  who:[/^(가맹점|가맹점명|이용가맹점|이용가맹점명|가맹점상호|가맹점이름|이용하신가맹점|이용처|사용처|이용하신곳|사용하신곳|상호|상호명)$/],
  kind:[/^(업종|업종명|가맹점업종|가맹점업종명|업태|업종구분)$/],
  st:[/^(취소여부|취소구분|승인구분|승인상태|거래상태|상태|매출구분|이용구분|승인취소구분)$/]};
const jxOkDay=d=>{const t=new Date(d+"T12:00:00Z");return!isNaN(t)&&t.toISOString().slice(0,10)===d;};
/* 날짜 칸 → YYYY-MM-DD. 통장 엑셀과 같은 모양 + 26.11.23 · 11.23(연도 없음 → 파일 머리의 연도, 없으면 올해) */
function jxDay(v,yr){const w=bxWhen(v);if(w)return w.day;const s=String(v??"").trim();let m;
  if((m=s.match(/^(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?!\d)/))){const d=`20${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;return jxOkDay(d)?d:"";}
  if((m=s.match(/^(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?(?![\d.\-\/])/))){const y=yr||+TODAY.slice(0,4);let d=`${y}-${pad(+m[1])}-${pad(+m[2])}`;
    if(!yr&&d>addDays(TODAY,31))d=`${y-1}-${d.slice(5)}`;return jxOkDay(d)?d:"";}
  return"";}
function jxParse(sheets,fname){let best=null;
  for(const sh of sheets){const rows=sh.rows||[];
    for(let r=0;r<Math.min(rows.length,40);r++){const H=(rows[r]||[]).map(bxH),pick=list=>{for(const re of list){const i=H.findIndex(h=>re.test(h));if(i>=0)return i;}return-1;};
      const bIn=H.findIndex(h=>BXC.in.test(h)),bOut=H.findIndex(h=>BXC.out.test(h)),bank=bIn>=0&&bOut>=0;
      const C={date:bank?pick([BXC.date]):pick(JXC.date),amt:bank?bOut:pick(JXC.amt),kind:pick(JXC.kind),st:pick(JXC.st)};
      if(C.date<0)C.date=pick([BXC.date]);
      if(C.date<0||C.amt<0)continue;
      let who=pick(JXC.who);const whoB=H.map((h,i)=>BXC.who.test(h)&&i!==C.date?i:-1).filter(i=>i>=0),sums=H.map((h,i)=>BXC.sum.test(h)&&i!==C.st?i:-1).filter(i=>i>=0);
      if(who<0)who=whoB[0]??-1;
      const head=rows.slice(0,r).map(x=>(x||[]).join(" ")).join(" "),ym=(`${head} ${fname||""}`.match(/20\d{2}/)||[])[0],yr=ym?+ym:0,out=[];
      for(let i=r+1;i<rows.length;i++){const row=rows[i]||[],g=c=>c>=0&&c<row.length?row[c]:"",txt=c=>String(g(c)??"").replace(/\s+/g," ").trim().slice(0,60);
        const day=jxDay(g(C.date),yr);if(!day)continue;
        const a=bxAmt(g(C.amt));if(!a)continue;
        if(bank&&(a<0||bxAmt(g(bIn))>0))continue;
        const st=txt(C.st);if(/거절|실패|오류|불능/.test(st))continue;
        const w=txt(who)||whoB.map(txt).find(Boolean)||sums.map(txt).find(Boolean)||"";
        out.push({day,who:w,kind:txt(C.kind),amount:Math.abs(a),cancel:!bank&&(a<0||/취소/.test(st)),bank});}
      if(out.length&&(!best||out.length>best.rows.length))best={rows:out,sheet:sh.name,bank};
      break;}}
  if(!best)return{rows:[],err:"날짜·금액 칸을 찾지 못했어요. 카드사 홈페이지의 '이용내역 조회'나 은행의 '거래내역 조회'에서 엑셀로 저장한 파일인지 확인해 주세요."};
  return best;}
/* 줄마다 잡비인지 짐작: 취소된 결제 · 이미 넣은 줄은 빼고, 전에 잡비로 넣은 가맹점 → 그 항목, 시공자 · 매입처 · 고정비 같은 이름은 체크 안 함 */
function jxPlan(rows,opt={}){const out=rows.map((r,i)=>({...r,i,state:"",cat:"잡비·기타",why:"",on:false,auto:false}));
  /* 엑셀을 올릴 때: 카드 문자로 이미 넣은 잡비(같은 금액 · 하루 안팎)는 가게 이름이 조금 달라도 겹침으로 봄. 카드 문자 자동 처리(fromCard)에서는 안 봄(같은 금액을 이틀 연속 쓸 수 있어서) */
  const cardJ=opt.fromCard?[]:expenses.filter(x=>isJap(x)&&x.bank_id&&isCardBid(x.bank_id)).map(x=>({x,used:false}));
  out.filter(r=>r.cancel).forEach(c=>{c.state="cancel";const m=out.find(o=>!o.cancel&&!o.state&&o.amount===c.amount&&jxKey(o.who)===jxKey(c.who));if(m)m.state="cancel";});
  const jp=expenses.filter(isJap),cnt={},hist={};
  /* 카드 문자끼리는 같은 날 · 같은 가게 · 같은 금액이어도 따로 결제한 것(커피 두 잔 따로) → 카드 문자로 넣은 잡비는 겹침 셈에서 뺌 */
  jp.forEach(x=>{const w=jxKey(x.note);if(w.length>=2)hist[w]=x.cat;if(opt.fromCard&&x.bank_id&&isCardBid(x.bank_id))return;const k=`${x.day}|${x.amount}|${w}`;cnt[k]=(cnt[k]||0)+1;});
  const other=expenses.filter(x=>expKind(x)!=="jap"&&expKind(x)!=="rev"&&!x.repeat&&x.amount>0);
  const crew=[...new Set([...CREW,...Object.keys((wage.rates&&wage.rates.day)||{})].map(jxKey))].filter(k=>k.length>=2);
  const vend=[...new Set([...buyVends(),...vendNames()].map(jxKey))].filter(k=>k.length>=2);
  out.forEach(r=>{if(r.state)return;const k=`${r.day}|${r.amount}|${jxKey(r.who)}`;if(cnt[k]>0){cnt[k]--;r.state="dup";const o=cardJ.find(o=>!o.used&&o.x.amount===r.amount&&o.x.day===r.day&&jxKey(o.x.note)===jxKey(r.who));if(o)o.used=true;return;}
    const cj=cardJ.find(o=>!o.used&&o.x.amount===r.amount&&near(o.x.day,r.day,1));if(cj){cj.used=true;r.state="dup";r.card=true;return;}
    const wk=jxKey(r.who),t=`${r.who} ${r.kind}`,g=JAP_RULE.find(([,re])=>re.test(t)),n=JAP_NOT.find(([,re])=>re.test(t));
    r.cat=hist[wk]||(g?g[0]:"잡비·기타");
    r.why=wk&&japSkip.has(wk)?"전에 뺀 곳":hist[wk]?""
      :wk&&crew.some(c=>wk.includes(c))?"시공자 이름":wk&&vend.some(v=>wk.includes(v)||(wk.length>=3&&v.includes(wk)))?"매입처"
      :other.some(x=>x.amount===r.amount&&near(x.day,r.day,2))?"회사 지출·매입에 같은 금액":n&&!g?n[0]:!g?"잡비인지 모름"
      :g[0]==="잡비·소모품"&&r.amount>300000?"금액이 커요":"";
    r.on=r.auto=!r.why;});
  return out;}
async function japOpen(file){japX={name:file.name,busy:true};japMsg="";$("jpUp").innerHTML=japUpHtml();
  try{const sheets=await bxRead(file),p=jxParse(sheets,file.name);
    japX=p.rows.length?{name:file.name,bank:p.bank,src:p.rows,rows:jxPlan(p.rows),more:false}:{name:file.name,err:p.err||"결제 내역을 찾지 못했어요."};}
  catch(e){japX={name:file.name,err:e.message||String(e)};}
  $("jpUp").innerHTML=japUpHtml();}
function japUpHtml(){const X=japX;
  if(!X)return`<div class="bk-conn jp-up"><p><b>카드·통장 엑셀 올리기</b> <span class="hint">한 달에 한 번</span></p>
    <p class="hint">카드사 홈페이지의 이용내역이나 은행 거래내역을 엑셀로 받아 올리면 식대·주유·소모품 같은 잡비만 골라 드려요. 확인하고 넣기를 누르면 들어가요.</p>
    <div class="bk-btns"><label class="btn sm jp-pick">엑셀 파일 고르기<input type="file" id="jp-file" accept=".xls,.xlsx,.csv,.htm,.html" hidden></label>${japMsg?`<span class="${japMsgOk?"cd-ok":"err"}">${esc(japMsg)}</span>`:""}</div></div>`;
  if(X.busy)return`<div class="bk-conn"><p class="hint">${esc(X.name)} 읽는 중…</p></div>`;
  if(X.err)return`<div class="bk-conn bad"><p><b>${esc(X.name)}</b></p><p class="err">${esc(X.err)}</p><div class="bk-btns"><button class="btn ghost sm" type="button" data-jpxno>닫기</button></div></div>`;
  const R=X.rows,live=R.filter(r=>!r.state),on=live.filter(r=>r.on),dup=R.filter(r=>r.state==="dup").length,can=R.filter(r=>r.state==="cancel"&&!r.cancel).length;
  const days=R.map(r=>r.day).sort(),sum=on.reduce((a,r)=>a+r.amount,0),A=live.filter(r=>r.auto),B=live.filter(r=>!r.auto);
  const line=r=>`<li class="jp-row${r.on?" on":""}"><label class="jp-chk"><input type="checkbox" data-jpon="${r.i}" ${r.on?"checked":""} aria-label="${esc(r.who||"내용 없음")} 잡비로 넣기"></label><span class="jp-d">${md(r.day)}</span><span class="jp-w">${esc(r.who||"(내용 없음)")}${r.kind?` <small class="hint">${esc(r.kind)}</small>`:""}${r.why?` <span class="tag wait">${esc(r.why)}</span>`:""}</span><b class="jp-a">${won(r.amount)}</b><select data-jpcat="${r.i}" aria-label="항목">${JAP_CATS.map(c=>`<option value="${esc(c)}" ${c===r.cat?"selected":""}>${esc(japName(c))}</option>`).join("")}</select></li>`;
  return`<div class="bk-conn jp-x"><p><b>${X.bank?"통장":"카드"} 엑셀에서 잡비 고르기</b> <span class="hint">${esc(X.name)}</span></p>
    <p>${fmt(days[0])} ~ ${fmt(days[days.length-1])} · ${X.bank?"나간 돈":"결제"} ${R.filter(r=>!r.cancel).length}건${dup?` · 이미 넣은 ${dup}건은 건너뛰어요`:""}${can?` · 취소된 결제 ${can}건은 뺐어요`:""}</p>
    <p class="jp-sum">넣을 잡비 <b>${on.length}건 · ${won(sum)}</b></p>
    ${A.length?`<h4 class="jp-h">잡비로 고른 줄 <span class="hint">${A.length}건 · 아니면 체크를 풀고, 항목은 오른쪽에서 바꿔요</span></h4><ul class="jp-list">${A.map(line).join("")}</ul>`:`<p class="hint">자동으로 고른 줄이 없어요. 아래에서 잡비인 줄을 체크해 주세요.</p>`}
    ${B.length?`<details class="jp-more" data-jpmore${X.more?" open":""}><summary>잡비가 아닌 것 같은 줄 ${B.length}건 <span class="hint">· 잡비면 체크</span></summary><ul class="jp-list">${B.map(line).join("")}</ul></details>`:""}
    <div class="bk-btns"><button class="btn sm" type="button" data-jpxgo ${on.length&&!japBusyGo?"":"disabled"}>${japBusyGo?"넣는 중…":`잡비 ${on.length}건 넣기`}</button><button class="btn ghost sm" type="button" data-jpxno>취소</button></div></div>`;}
async function japGo(){const X=japX;if(!X||!X.rows||japBusyGo)return;
  const pick=X.rows.filter(r=>!r.state&&r.on);if(!pick.length)return;
  japBusyGo=true;$("jpUp").innerHTML=japUpHtml();
  const rows=pick.map(r=>({day:r.day,cat:JAP_CATS.includes(r.cat)?r.cat:"잡비·기타",amount:r.amount,note:(r.who||"").slice(0,60),repeat:false,until:""}));
  let err="",added=[];
  for(let i=0;i<rows.length&&!err;i+=200){const {data,error}=await sb.from("expenses").insert(rows.slice(i,i+200)).select();if(error)err=error.message;else added.push(...(data||[]).map(normExp));}
  japBusyGo=false;
  added.forEach(x=>{expenses=expenses.filter(o=>o.id!==x.id);expenses.push(x);});
  /* 자동으로 고른 줄을 사장님이 뺐으면 그 가맹점은 다음에도 빼 둠, 다시 넣으면 기억을 지움 */
  if(!err){X.rows.filter(r=>!r.state).forEach(r=>{const k=jxKey(r.who);if(k.length<2)return;if(r.auto&&!r.on)japSkip.add(k);else if(r.on)japSkip.delete(k);});japSkipSave();}
  const sum=added.reduce((a,x)=>a+x.amount,0);
  japMsg=err?`${added.length?`${added.length}건은 넣었지만 `:""}다 넣지 못했어요. 다시 올리면 넣은 줄은 건너뛰어요. (${err})`:`잡비 ${added.length}건 · ${won(sum)}을 넣었어요.`;japMsgOk=!err;
  if(!err){japX=null;const ms=[...new Set(added.map(x=>x.day.slice(0,7)))];if(ms.length===1){salesY=+ms[0].slice(0,4);salesM=+ms[0].slice(5,7);}}
  else X.rows=jxPlan(X.src);
  renderSales();}
const japBusy=()=>{const a=document.activeElement;return!!(a&&a.closest&&a.closest("#jpUp")&&a.tagName==="SELECT");};
function renderJap(yms,J,R){
  $("jpUpdate").hidden=pay09;$("jpBody").hidden=!pay09;$("jpFilt").hidden=!pay09;if(!pay09)return;
  if(!japBusy())$("jpUp").innerHTML=japUpHtml();
  const per=salesM?`${salesY}년 ${salesM}월`:`${salesY}년`,all=expenses.filter(isJap);
  const list=all.map(x=>({x,n:yms.filter(m=>expIn(x,m)).length})).filter(o=>o.n).sort((a,b)=>b.x.day.localeCompare(a.x.day)||b.x.amount-a.x.amount);
  const pm=prevYM(),cm=curYM(),nOf=ym=>all.filter(x=>expIn(x,ym)).length;
  const mt=(ym,l)=>{const v=expSum([ym],"jap");return`<div class="tile${!v&&ym===pm?" warn":""}"><small>${l} (${moL(ym)})</small><b>${v?won(v):"아직 안 올림"}</b><small>${v?`${nOf(ym)}건`:ym===pm?`<label class="linkish" for="jp-file">${moL(ym)} 엑셀 올리기</label>`:"—"}</small></div>`;};
  $("jpTiles").innerHTML=`<div class="tile"><small>잡비 (${per})</small><b>${won(J)}</b>${R&&J?`<small class="ofr">매출의 <em>${pct(J,R)}</em></small>`:""}<small>${list.length}건</small></div>${mt(pm,"지난 달")}${mt(cm,"이번 달")}`;
  const cats=JAP_CATS.map(c=>({c,v:list.filter(o=>o.x.cat===c).reduce((a,o)=>a+o.x.amount*o.n,0),n:list.filter(o=>o.x.cat===c).length})).filter(o=>o.v);
  $("jpCats").innerHTML=cats.length?cats.map(o=>`<tr><td>${esc(japName(o.c))} <small class="hint">${o.n}건</small></td><td class="num">${won(o.v)}</td><td class="num">${pct(o.v,J)}</td><td class="barcell">${bar(o.v,J,"cost")}</td></tr>`).join("")
    :`<tr><td colspan="4" class="hint">이 기간에 넣은 잡비가 없어요.</td></tr>`;
  $("jpMonthsBox").hidden=!!salesM;
  if(!salesM){const ms=yearMonths(salesY).map((ym,k)=>({ym,k:k+1,v:expSum([ym],"jap"),n:nOf(ym)})),max=Math.max(1,...ms.map(m=>m.v));
    $("jpMonths").innerHTML=ms.map(m=>`<tr data-month="${m.k}" tabindex="0" class="${m.v||m.ym===pm?"":"zero"}"><td class="job"><b>${m.k}월</b>${!m.v&&m.ym===pm?` <span class="tag late">안 올림</span>`:""}</td><td class="num" data-l="건수">${m.n?`${m.n}건`:"—"}</td><td class="num" data-l="잡비"><b>${m.v?won(m.v):"—"}</b></td><td class="barcell">${bar(m.v,max,"cost")}</td></tr>`).join("");}
  $("jpListTitle").textContent=`잡비 내역 (${per})`;
  const shown=list.slice(0,300);
  $("jpList").innerHTML=shown.length?shown.map(({x,n})=>`<tr data-jp="${esc(x.id)}" tabindex="0"><td><span class="d">${fmtW(x.day)}</span></td><td>${esc(japName(x.cat))}</td><td class="num push">${won(x.amount*n)}</td><td class="full">${x.bank_id?`<span class="tag wait">${isCardBid(x.bank_id)?"카드 문자":"통장"}</span> `:""}${esc(x.note)}</td></tr>`).join("")+(list.length>shown.length?`<tr><td colspan="4" class="hint">${list.length-shown.length}건 더 있어요. 위에서 달을 고르면 그 달만 보여요.</td></tr>`:"")
    :`<tr><td colspan="4" class="hint">이 기간에 넣은 잡비가 없어요. 위에서 카드·통장 엑셀을 올리거나 아래에 직접 적어 주세요.</td></tr>`;
  const ym=salesM?`${salesY}-${pad(salesM)}`:"",mine=ym?all.filter(x=>x.day.slice(0,7)===ym):[];
  if(japClr&&japClr!==ym)japClr="";
  $("jpClearBox").innerHTML=mine.length?`<button class="btn del sm" type="button" data-jpclr="${ym}">${japClr===ym?`한 번 더 누르면 ${salesM}월 잡비 ${mine.length}건을 지워요`:`${salesM}월 잡비 모두 지우기`}</button> <span class="hint">엑셀을 잘못 올렸을 때 지우고 다시 올려요.</span>`:"";}
function fillJapForm(x){japEdit=x?x.id:null;
  $("jp-day").value=x?x.day:TODAY;$("jp-cat").value=x&&JAP_CATS.includes(x.cat)?x.cat:"잡비·식대";$("jp-amt").value=x?comma(x.amount):"";$("jp-note").value=x?x.note:"";
  $("jp-save").textContent=x?"고치기":"잡비 추가";$("jp-formTitle").textContent=x?"잡비 고치기":"잡비 직접 적기";$("jp-del").hidden=!x;$("jp-cancel").hidden=!x;$("jp-err").hidden=true;
  if(x)setTimeout(()=>$("jp-form").scrollIntoView({behavior:"smooth",block:"center"}),30);}
async function saveJap(){const row={day:$("jp-day").value,cat:$("jp-cat").value,amount:toNum($("jp-amt").value),note:$("jp-note").value.trim().slice(0,60),repeat:false,until:""};
  const err=t=>{$("jp-err").textContent=t;$("jp-err").hidden=false;};
  if(!row.day)return err("날짜를 넣어 주세요.");if(!row.amount)return err("금액을 넣어 주세요.");
  $("jp-save").disabled=true;
  const {data,error}=japEdit?await sb.from("expenses").update(row).eq("id",japEdit).select():await sb.from("expenses").insert(row).select();
  $("jp-save").disabled=false;if(error)return err("저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
  const r=data&&data[0]?normExp(data[0]):null;if(r){expenses=expenses.filter(x=>x.id!==r.id);expenses.push(r);}
  fillJapForm(null);renderSales();}
async function delJap(){if(!japEdit)return;const gone=expenses.find(x=>x.id===japEdit);const {error}=await sb.from("expenses").delete().eq("id",japEdit);
  if(error){$("jp-err").textContent="지우지 못했어요. 다시 눌러 주세요.";$("jp-err").hidden=false;return;}
  expenses=expenses.filter(x=>x.id!==japEdit);fillJapForm(null);renderSales();
  if(gone&&gone.bank_id)bankUnlinkExp(gone.bank_id,gone.id).then(()=>{renderBank();renderHome();});}
async function japClear(ym,b){const list=expenses.filter(x=>isJap(x)&&x.day.slice(0,7)===ym);if(!list.length)return;
  b.disabled=true;let bad=0;
  for(let i=0;i<list.length;i+=200){const part=list.slice(i,i+200),{error}=await sb.from("expenses").delete().in("id",part.map(x=>x.id));
    if(error){bad+=part.length;continue;}const ids=new Set(part.map(x=>x.id));expenses=expenses.filter(x=>!ids.has(x.id));
    part.filter(x=>x.bank_id).forEach(x=>bankUnlinkExp(x.bank_id,x.id).then(()=>{renderBank();renderHome();}));}
  japClr="";japMsg=bad?`${bad}건은 지우지 못했어요. 다시 눌러 주세요.`:`${+ym.slice(5)}월 잡비 ${list.length}건을 지웠어요.`;japMsgOk=!bad;if(japEdit&&!expenses.some(x=>x.id===japEdit))fillJapForm(null);renderSales();}
$("jp-cat").innerHTML=JAP_CATS.map(c=>`<option value="${esc(c)}">${esc(japName(c))}</option>`).join("");
$("jp-save").onclick=saveJap;$("jp-del").onclick=delJap;$("jp-cancel").onclick=()=>fillJapForm(null);
fillJapForm(null);
$("view-jap").addEventListener("change",e=>{const t=e.target,d=t.dataset||{};
  if(t.id==="jp-file"){const f=t.files&&t.files[0];t.value="";if(f)japOpen(f);return;}
  if(!japX||!japX.rows)return;
  if("jpon" in d){const r=japX.rows[+d.jpon];if(r)r.on=t.checked;$("jpUp").innerHTML=japUpHtml();const el=document.querySelector(`[data-jpon="${d.jpon}"]`);if(el)el.focus({preventScroll:true});return;}
  if("jpcat" in d){const r=japX.rows[+d.jpcat];if(r){r.cat=t.value;if(!r.on){r.on=true;$("jpUp").innerHTML=japUpHtml();}}return;}});
$("view-jap").addEventListener("toggle",e=>{if(japX&&e.target.dataset&&"jpmore" in e.target.dataset)japX.more=e.target.open;},true);
$("view-jap").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if("jpxno" in d){japX=null;japMsg="";$("jpUp").innerHTML=japUpHtml();return;}
  if("jpxgo" in d){japGo();return;}
  if(d.jpclr){if(japClr!==d.jpclr){japClr=d.jpclr;renderSales();return;}japClear(d.jpclr,b);}});
document.addEventListener("click",e=>{const r=e.target.closest("[data-jp]");if(!r)return;const x=expenses.find(o=>o.id===r.dataset.jp);if(x)fillJapForm(x);});

/* 03 매출 · 매입 › 매출: 업체(거래처)별. 업체 = 현장에 적은 '일 맡긴 곳'(jobs.i.co). 업체를 안 적은 현장은 현장 이름(고객명)으로 저절로 묶음:
   이름 앞에 [OO디자인] · (OO디자인)이 있으면 그것, 아니면 고객명에서 '고객 · 고객님 · 님'을 뗀 이름. 그래서 현장에 계약금액만 적으면 따로 안 적어도 바로 들어감.
   기간 · 매출(계약금액, 부가세 뺀 금액) · 기준 달(시공 시작한 달)은 손익과 같음. 줄을 누르면 그 업체 현장이 펼쳐지고, 업체를 안 적은 현장은 그 자리에서 다른 업체로 묶을 수 있음 */
let rvOpen=new Set();
const custKey=j=>{const n=String(j.name||"").trim(),m=/^[\[(（【]\s*([^\]\)）】]{1,40}?)\s*[\]\)）】]/.exec(n);if(m)return m[1].trim();
  return n.replace(/\s*(고객님|고객|님)\s*$/,"").trim()||"(이름 없음)";};
const coOf=j=>j.i.co||custKey(j);
function renderRev(yms,counted,R){
  const D=revDir(),by=new Map(),amt=j=>moneyOf(j.id).contract.amount;
  const get=k=>{if(!by.has(k))by.set(k,{k,js:[],set:false,r:0,d:[],over:new Set()});return by.get(k);};
  const list=counted.filter(j=>yms.includes(jobMonth(j))&&amt(j)>0);
  list.forEach(j=>{const k=coOf(j),o=get(k);o.js.push(j);if(j.i.co)o.set=true;if(D.has(`${jobMonth(j)}|${k}`))o.over.add(j.id);else o.r+=amt(j);});
  /* 직접 적은 매출: 그 달 그 업체 현장 계약금액 대신 */
  D.forEach((v,key)=>{const ym=key.slice(0,7);if(!yms.includes(ym))return;const o=get(key.slice(8));o.d.push({ym,v});o.r+=v;o.set=true;});
  const rows=[...by.values()].filter(x=>x.r>0||x.d.length).sort((a,b)=>b.r-a.r||koSort(a.k,b.k));
  const top=rows[0],auto=rows.filter(x=>!x.set).length,per=salesM?`${salesY}년 ${salesM}월`:`${salesY}년`,RD=expSum(yms,"rev"),nD=rows.filter(x=>x.d.length).length;
  const lbl=k=>k||"업체 없음";
  $("rvTiles").innerHTML=`<div class="tile"><small>매출 (${per})</small><b>${won(R)}</b><small>현장 ${list.length}곳${RD?` · 직접 적은 ${won(RD)} 포함`:""} · 부가세 뺀 금액</small></div>
    <div class="tile"><small>업체 · 거래처</small><b>${rows.length}곳</b><small>${!rows.length?"—":[nD?`${nD}곳은 직접 적음`:"",auto?`${auto}곳은 업체 칸이 비어 고객명으로 묶음`:""].filter(Boolean).join(" · ")||"모두 업체 칸으로 묶음"}</small></div>
    ${top?`<div class="tile"><small>가장 많은 곳</small><b class="rv-top">${esc(lbl(top.k))}</b><small>${won(top.r)} · 매출의 ${pct(top.r,R)}</small></div>`:""}`;
  const max=Math.max(1,...rows.map(x=>x.r));
  $("rvList").innerHTML=rows.length?rows.map(x=>{const open=rvOpen.has(x.k),n=x.js.length;
    const head=`<tr class="rv-row${open?" open":""}" data-rv="${esc(x.k)}" tabindex="0" aria-expanded="${open}"><td class="job"><b><span class="rv-car" aria-hidden="true">${open?"▾":"▸"}</span>${esc(lbl(x.k))}</b>${x.d.length?`<small class="rv-auto rv-dir">직접 적음</small>`:x.set?"":`<small class="rv-auto">고객명</small>`}${n?`<small class="m-only">${n}곳</small>`:""}</td><td class="num d-only">${n||""}</td><td class="num" data-l="매출">${won(x.r)}</td><td class="num" data-l="비율">${pct(x.r,R)}</td><td class="barcell">${bar(x.r,max)}</td></tr>`;
    if(!open)return head;
    const js=[...x.js].sort((a,b)=>jobMonth(a).localeCompare(jobMonth(b))||a.name.localeCompare(b.name,"ko"));
    const dl=[...x.d].sort((a,b)=>a.ym.localeCompare(b.ym)).map(o=>`<li class="rv-d"><button type="button" class="linkish rv-jn" data-rgm="${o.ym}">${moL(o.ym)} 직접 적은 매출</button><span class="hint rv-m">매출 적기</span><b class="num rv-a">${won(o.v)}</b></li>`).join("");
    return head+`<tr class="rv-jobs"><td colspan="5"><ul class="rv-jl">${dl}${js.map(j=>{const ov=x.over.has(j.id);return`<li><button type="button" class="linkish rv-jn" data-j="${esc(j.id)}">${esc(j.name)}</button><span class="hint rv-m">${+jobMonth(j).slice(5)}월${ov?" · 직접 적은 금액으로 셈":""}</span><b class="num rv-a">${ov?`<s class="hint">${won(amt(j))}</s>`:won(amt(j))}</b>${j.i.co?"":`<span class="rv-set"><input class="rv-co" data-rvco="${esc(j.id)}" list="coList" maxlength="40" autocomplete="off" placeholder="다른 업체로 묶기 (안 해도 돼요)" aria-label="${esc(j.name)} 업체"><button class="btn ghost sm" type="button" data-rvsave="${esc(j.id)}">묶기</button></span>`}</li>`;}).join("")}</ul></td></tr>`;}).join("")
    :`<tr><td colspan="5" class="hint">이 기간에 계약금액을 넣은 현장이나 직접 적은 매출이 없어요.</td></tr>`;
  renderRg(rgMonth());
  $("rvNote").innerHTML=`현장에 계약금액을 적으면 여기에 바로 들어와요. 현장의 <b>업체</b> 칸을 적었으면 그 업체로, 비어 있으면 고객명으로 묶어요(이름 앞에 [OO디자인]처럼 적었으면 그 이름으로). 여러 현장을 한 업체로 모으려면 현장 <b>수정</b>에서 업체를 적거나, 줄을 펼쳐 <b>묶기</b>를 누르세요. 현장으로 안 넣은 매출은 아래 <b>매출 적기</b>에 업체별로 적어요. 매출은 계약금액(부가세 별도 계약은 부가세 뺀 금액)이고, 기준 달은 손익과 같이 시공을 시작한 달이에요.`;}
/* 매출 적기: 매입 적기처럼 업체 목록 + 달마다 금액. 고친 칸만 저장, 금액을 지우고 저장하거나 '지우기'(두 번)로 그 달 그 업체 금액을 지움.
   칸 옆 회색 = 그 업체의 그 달 현장 계약금액(참고). 적은 달은 그 금액 대신 적은 금액으로 셈 */
let rvYm="",rgDraft={},rgMsg="",rgErr="",rgDelKey="",rgDelT=null;
const revCos=()=>[...new Set(expenses.filter(isRmark).map(x=>revKey(x.note)).filter(Boolean))].sort(koSort);
const rgEnts=(ym,n)=>revEnt().filter(x=>x.day.slice(0,7)===ym&&revKey(x.note)===n);
const rgCur=(ym,n)=>rgEnts(ym,n).reduce((a,x)=>a+x.amount,0);
const rgDirty=gm=>Object.keys(rgDraft).filter(k=>k.startsWith(gm+"|")&&toNum(rgDraft[k])!==rgCur(gm,k.slice(gm.length+1))).length;
const rgJobs=(ym,n)=>jobs.filter(j=>jobMonth(j)===ym&&coOf(j)===n&&moneyOf(j.id).contract.amount>0);
/* 적는 달: 위에서 한 달을 고르면 그 달, 아니면 고른 달, 없으면 지난 달(지난 달을 이미 적었으면 이번 달). 고른 해 밖이면 그 해 12월 */
const rgMonth=()=>{if(salesM)return`${salesY}-${pad(salesM)}`;if(rvYm&&+rvYm.slice(0,4)===salesY)return rvYm;
  const d=revEnt().some(x=>x.amount&&x.day.slice(0,7)===prevYM())?curYM():prevYM();return +d.slice(0,4)===salesY?d:`${salesY}-12`;};
const rgGo=ym=>{rgDelKey="";rvYm=ym;salesY=+ym.slice(0,4);if(salesM)salesM=+ym.slice(5,7);};
/* 넣을 만한 업체: 그 달 현장이 있는 업체(표의 이름 그대로) → 현장 업체 칸 → 예전에 적은 업체 */
const rgSugg=gm=>{const have=new Set(revCos());return[...new Set([...jobs.filter(j=>jobMonth(j)===gm&&moneyOf(j.id).contract.amount>0).map(coOf),...coNames(),...revEnt().map(x=>revKey(x.note))])].filter(n=>n&&n.length<=40&&!have.has(n));};
function renderRg(gm){
  const box=$("rgList"),ae=document.activeElement,focusIn=!!(ae&&ae.dataset&&ae.dataset.rgn!==undefined&&box.contains(ae))&&box.dataset.gm===gm;
  const cos=revCos(),extra=[...new Set(revEnt().filter(x=>x.amount&&x.day.slice(0,7)===gm).map(x=>revKey(x.note)))].filter(n=>!cos.includes(n)).sort(koSort);
  const names=[...cos,...extra],sum=names.reduce((a,n)=>a+rgCur(gm,n),0);
  const ref=n=>{const js=rgJobs(gm,n),v=js.reduce((a,j)=>a+moneyOf(j.id).contract.amount,0);return v?`현장 계약 ${won(v)} · ${js.length}곳`:"";};
  $("rgTitle").textContent=`${+gm.slice(0,4)}년 ${moL(gm)} 매출 적기`;$("rg-month").value=gm;
  $("rgSum").textContent=sum?`적은 합계 ${won(sum)}`:"";
  if(!focusIn){box.dataset.gm=gm;
    box.innerHTML=names.length?names.map(n=>{const v=rgCur(gm,n),key=`${gm}|${n}`,d=rgDraft[key],reg=cos.includes(n),r=ref(n);
      const delOn=rgDelKey===key,del=v?`<button type="button" class="bg-x lg-del${delOn?" on":""}" data-rgdel="${esc(n)}" aria-label="${esc(n||"업체 없음")} ${moL(gm)} 매출 지우기">${delOn?"한 번 더 누르면 지워요":"지우기"}</button>`:"";
      return`<li class="bg-row${d!==undefined&&toNum(d)!==v?" dirty":""}"><span class="bg-n">${esc(n||"업체 없음")}${reg?"":` <small class="hint">이 달만</small>`}</span>${r?`<small class="hint lg-ref">${r}</small>`:""}<input class="won bg-amt" inputmode="numeric" data-rgn="${esc(n)}" value="${esc(d!==undefined?d:v?comma(v):"")}" placeholder="0" autocomplete="off" aria-label="${esc(n||"업체 없음")} ${moL(gm)} 매출">${del}${reg?`<button type="button" class="bg-x" data-rgx="${esc(n)}" aria-label="${esc(n)} 목록에서 빼기">목록에서 빼기</button>`:""}</li>`;}).join("")
      :`<li class="none">아직 올린 업체가 없어요. 아래에서 업체 이름을 넣어 두면 달마다 매출 금액만 적으면 돼요.</li>`;}
  const dirty=rgDirty(gm);
  $("rg-save").textContent=dirty?`저장 (${dirty}곳)`:"저장";$("rg-save").disabled=!names.length;
  $("rg-ok").textContent=rgMsg;$("rg-ok").hidden=!rgMsg;$("rg-err").textContent=rgErr;$("rg-err").hidden=!rgErr;
  const sg=rgSugg(gm);$("rgSugg").innerHTML=sg.map(n=>`<option value="${esc(n)}">`).join("");
  $("rgSuggBox").hidden=!sg.length;
  $("rgSuggBox").innerHTML=sg.length?`<small class="hint">위 업체별 표에 있는 이름이에요. 누르면 목록에 들어가요. 같은 이름이어야 현장 금액과 겹치지 않게 셈해요.</small><div class="bg-chips">${sg.slice(0,30).map(n=>`<button type="button" class="chip" data-rgreg="${esc(n)}">${esc(n)} +</button>`).join("")}</div>`:"";}
async function saveRg(){const gm=rgMonth(),inputs=[...document.querySelectorAll("#rgList [data-rgn]")];rgErr="";rgMsg="";rgDelKey="";
  if(document.activeElement&&$("rgList").contains(document.activeElement))document.activeElement.blur();
  $("rg-save").disabled=true;let n=0,bad=0;
  for(const inp of inputs){const name=inp.dataset.rgn,v=toNum(inp.value),ents=rgEnts(gm,name),cur=ents.reduce((a,x)=>a+x.amount,0),key=`${gm}|${name}`;
    if(v===cur){delete rgDraft[key];continue;}
    try{
      if(v>0&&ents.length){const {data,error}=await sb.from("expenses").update({amount:v}).eq("id",ents[0].id).select();if(error)throw error;
        const r=data&&data[0]?normExp(data[0]):{...ents[0],amount:v};expenses=expenses.map(x=>x.id===r.id?r:x);for(const x of ents.slice(1))await bgDel(x);}
      else if(v>0){const {data,error}=await sb.from("expenses").insert({day:`${gm}-01`,cat:REV_EXP,amount:v,note:name,repeat:false,until:""}).select();if(error)throw error;
        if(data&&data[0])expenses.push(normExp(data[0]));}
      else for(const x of ents)await bgDel(x);
      delete rgDraft[key];n++;}catch(e){bad++;}}
  rgGo(gm);
  rgErr=bad?"일부를 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.":"";rgMsg=bad?"":n?`✓ ${moL(gm)} 매출 ${n}곳을 저장했어요.`:"바뀐 금액이 없어요.";
  renderSales();}
async function rgReg(list){const have=new Set(revCos()),add=[...new Set(list.map(n=>String(n||"").trim().slice(0,40)).filter(n=>n&&!have.has(n)))];rgErr="";rgMsg="";
  if(!add.length){renderSales();return;}
  const {data,error}=await sb.from("expenses").insert(add.map(n=>({day:`${curYM()}-01`,cat:REV_EXP,amount:0,note:n,repeat:true,until:""}))).select();
  if(error){rgErr="업체를 넣지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";renderSales();return;}
  (data||[]).forEach(r=>{const x=normExp(r);expenses=expenses.filter(o=>o.id!==x.id);expenses.push(x);});
  rgMsg=`✓ ${add.length>1?`업체 ${add.length}곳을`:`${add[0]}을(를)`} 목록에 넣었어요.`;renderSales();}
/* 잘못 적은 금액 지우기: 두 번 눌러야 지움(5초 지나면 원래대로). 그 달 그 업체 금액만, 목록은 그대로 */
async function rgDel(gm,name){const key=`${gm}|${name}`;clearTimeout(rgDelT);rgErr="";rgMsg="";
  if(rgDelKey!==key){rgDelKey=key;rgDelT=setTimeout(()=>{if(rgDelKey===key){rgDelKey="";renderSales();}},5000);renderSales();return;}
  rgDelKey="";const was=rgCur(gm,name);
  try{for(const x of rgEnts(gm,name))await bgDel(x);delete rgDraft[key];rgMsg=`✓ ${name||"업체 없음"} ${moL(gm)} 매출 ${won(was)}을(를) 지웠어요.`;}
  catch(e){rgErr="지우지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";}
  renderSales();}
async function rgUnreg(name){rgErr="";rgMsg="";rgDelKey="";
  try{for(const x of expenses.filter(o=>isRmark(o)&&revKey(o.note)===name))await bgDel(x);rgMsg=`${name}을(를) 목록에서 뺐어요. 예전에 적은 매출은 그대로예요.`;}
  catch(e){rgErr="목록에서 빼지 못했어요. 다시 눌러 주세요.";}
  renderSales();}
$("rg-save").onclick=saveRg;
$("rg-month").addEventListener("change",e=>{const v=e.target.value;if(!/^\d{4}-\d{2}$/.test(v))return;rgGo(v);rgMsg="";rgErr="";renderSales();});
$("rg-addBtn").onclick=()=>{const v=$("rg-new").value.trim();if(!v){$("rg-new").focus();return;}$("rg-new").value="";rgReg([v]);};
$("rg-new").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("rg-addBtn").click();}});
$("view-rev").addEventListener("input",e=>{const el=e.target;if(!el.dataset||el.dataset.rgn===undefined)return;const gm=$("rgList").dataset.gm;rgDraft[`${gm}|${el.dataset.rgn}`]=el.value;rgMsg="";
  el.closest(".bg-row").classList.toggle("dirty",toNum(el.value)!==rgCur(gm,el.dataset.rgn));
  const dirty=rgDirty(gm);$("rg-save").textContent=dirty?`저장 (${dirty}곳)`:"저장";$("rg-ok").hidden=true;});
$("view-rev").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset&&e.target.dataset.rgn!==undefined){e.preventDefault();const all=[...document.querySelectorAll("#rgList [data-rgn]")],k=all.indexOf(e.target);if(all[k+1])all[k+1].focus();else saveRg();}});
$("view-rev").addEventListener("click",e=>{const dl=e.target.closest("[data-rgdel]");if(dl){rgDel($("rgList").dataset.gm,dl.dataset.rgdel);return;}
  const x=e.target.closest("[data-rgx]");if(x){rgUnreg(x.dataset.rgx);return;}
  const g=e.target.closest("[data-rgreg]");if(g){rgReg([g.dataset.rgreg]);return;}
  const m=e.target.closest("[data-rgm]");if(m){rgGo(m.dataset.rgm);rgMsg="";rgErr="";renderSales();$("rgTitle").scrollIntoView({behavior:"smooth",block:"start"});}});
const coNames=()=>[...new Set(jobs.map(j=>j.i.co).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ko"));
async function saveRvCo(jid){const j=jobs.find(x=>x.id===jid),inp=document.querySelector(`[data-rvco="${CSS.escape(jid)}"]`),b=document.querySelector(`[data-rvsave="${CSS.escape(jid)}"]`);
  const v=(inp&&inp.value||"").trim().slice(0,40);if(!j||!v){if(inp)inp.focus();return;}
  if(b)b.disabled=true;const ok=await jobWrite(j,{i:{...j.i,co:v}});if(b)b.disabled=false;
  if(!ok){if(b)b.textContent="다시 저장";return;}rvOpen.add(v);render();}
document.addEventListener("click",e=>{const s=e.target.closest("[data-rvsave]");if(s){saveRvCo(s.dataset.rvsave);return;}
  const r=e.target.closest("tr[data-rv]");if(r){const k=r.dataset.rv;if(rvOpen.has(k))rvOpen.delete(k);else rvOpen.add(k);renderSales();}});
document.addEventListener("keydown",e=>{if(e.key!=="Enter"||!e.target.closest)return;
  if(e.target.matches&&e.target.matches("[data-rvco]")){e.preventDefault();saveRvCo(e.target.dataset.rvco);return;}
  const r=e.target.closest("tr[data-rv],tr[data-bym],tr[data-by]");if(r){e.preventDefault();r.click();}});

/* 03 매출 · 매입 › 매입: 한 달에 한 번 그 달 자재·외주 매입을 매입처마다 금액만 적음.
   expenses 표에 cat = '자재·외주 매입', day = 그 달 1일, note = 매입처 이름으로 저장(업데이트 10 표 그대로, SQL 필요 없음).
   매입처 목록도 같은 표에: 금액 0 · 매달(repeat) · note = 이름인 줄이 '목록에 올린 매입처'(isVmark). 금액이 0이라 합계에는 안 들어감.
   목록에서 빼면 그 표시 줄만 지우고, 예전에 적은 매입은 그대로. 월별 표 = 직접 적은 매입 + 현장에 적은 매입 = 손익의 매입과 같은 숫자 */
let buyYm="",bgDraft={},bgMsg="",bgErr="";
const prevYM=()=>{const [y,m]=curYM().split("-").map(Number);return m===1?`${y-1}-12`:`${y}-${pad(m-1)}`;};
const koSort=(a,b)=>a.localeCompare(b,"ko");
const isVmark=x=>x.cat===BUY_EXP&&x.repeat&&!x.amount;
const buyEnt=()=>expenses.filter(x=>x.cat===BUY_EXP&&!isVmark(x));
const buyVends=()=>[...new Set(expenses.filter(isVmark).map(x=>x.note.trim()).filter(Boolean))].sort(koSort);
const buySugg=()=>{const have=new Set(buyVends());return[...new Set([...buyEnt().map(x=>x.note.trim()),...vendNames()])].filter(n=>n&&n.length<=30&&!have.has(n)).sort(koSort);};
/* 적는 달: 고른 달, 없으면 지난 달(아직 안 적었으면) 아니면 이번 달 */
const bgMonth=()=>buyYm||(buyEnt().some(x=>expIn(x,prevYM()))?curYM():prevYM());
const bgEnts=(ym,n)=>buyEnt().filter(x=>!x.repeat&&x.day.slice(0,7)===ym&&x.note.trim()===n);
const bgRep=(ym,n)=>buyEnt().filter(x=>x.repeat&&expIn(x,ym)&&x.note.trim()===n).reduce((a,x)=>a+x.amount,0);
const moL=ym=>`${+ym.slice(5,7)}월`;
function renderBuy(counted){
  $("byUpdate").hidden=pay09;$("byBody").hidden=!pay09;$("byFilt").hidden=!pay09;if(!pay09)return;
  if(buyYm&&+buyYm.slice(0,4)!==salesY)buyYm="";
  const yms=yearMonths(salesY),rows=buyEnt(),cur=curYM(),pm=prevYM(),gm=bgMonth(),RDm=revDir();
  const ms=yms.map((ym,k)=>{const js=counted.filter(j=>jobMonth(j)===ym);return{ym,k:k+1,d:expSum([ym],"buy"),n:rows.filter(x=>expIn(x,ym)).length,j:js.reduce((a,j)=>a+jobBuy(j),0),r:revTot([ym],js,RDm)};});
  const anyJ=ms.some(x=>x.j),J=ms.reduce((a,x)=>a+x.j,0),R=ms.reduce((a,x)=>a+x.r,0),T=ms.reduce((a,x)=>a+x.d,0)+J;
  const dOf=ym=>expSum([ym],"buy"),nOf=ym=>rows.filter(x=>expIn(x,ym)).length;
  const mt=(ym,l)=>{const v=dOf(ym);return`<div class="tile${!v&&ym===pm?" warn":""}"><small>${l} (${moL(ym)})</small><b>${v?won(v):"아직 안 적음"}</b><small>${v?`${nOf(ym)}곳 적음`:`<button class="linkish" type="button" data-bym="${ym}">${moL(ym)} 매입 적기</button>`}</small></div>`;};
  $("byTiles").innerHTML=`<div class="tile"><small>${salesY}년 매입</small><b>${won(T)}</b><small>${R?`매출의 ${pct(T,R)}`:"—"}${J?` · 현장 매입 ${won(J)} 포함`:""}</small></div>${mt(pm,"지난 달")}${mt(cur,"이번 달")}`;
  $("byHead").innerHTML=`<tr><th>월</th><th class="num">직접 적은 매입</th>${anyJ?`<th class="num">현장 매입</th><th class="num">합계</th>`:""}<th class="num">매출 대비</th><th></th></tr>`;
  const max=Math.max(1,...ms.map(x=>x.d+x.j));
  $("byMonths").innerHTML=ms.map(x=>{const t=x.d+x.j;
    return`<tr data-bym="${x.ym}" tabindex="0" class="${t||x.ym===pm||x.ym===cur||x.ym===gm?"":"zero"}${x.ym===gm?" on":""}"><td class="job"><b>${x.k}월</b>${x.n?`<small>${x.n}곳</small>`:x.ym===pm?` <span class="tag late">안 적음</span>`:""}</td><td class="num" data-l="직접 적은 매입">${x.d?won(x.d):"—"}</td>${anyJ?`<td class="num" data-l="현장 매입">${x.j?won(x.j):"—"}</td><td class="num" data-l="합계"><b>${t?won(t):"—"}</b></td>`:""}<td class="num" data-l="매출 대비">${x.r&&t?pct(t,x.r):"—"}</td><td class="barcell">${bar(t,max,"cost")}</td></tr>`;}).join("");
  renderBg(gm);
  const shown=rows.filter(x=>buyYm?expIn(x,buyYm):yms.some(m=>expIn(x,m))).sort((a,b)=>b.day.localeCompare(a.day)||koSort(a.note,b.note));
  $("byListTitle").innerHTML=buyYm?`${+buyYm.slice(0,4)}년 ${moL(buyYm)}에 적은 매입 <button class="linkish" type="button" id="byAll">1년 전체 보기</button>`:`${salesY}년에 적은 매입`;
  $("byList").innerHTML=shown.length?shown.map(x=>`<tr data-by="${esc(x.id)}" tabindex="0"><td><span class="d">${moL(x.day)}</span>${x.day.slice(8)!=="01"?` <small class="hint">${fmt(x.day)}</small>`:""}</td><td class="num push">${won(x.amount)}${x.repeat?` <span class="tag soon">매달${x.until?` · ~${+x.until.slice(5)}월`:""}</span>`:""}</td><td class="full">${x.bank_id?`<span class="tag wait">통장</span> `:""}${x.note?esc(x.note):`<span class="hint">거래처 없음</span>`}</td></tr>`).join("")
    :`<tr><td colspan="3" class="hint">${buyYm?`${moL(buyYm)}에 적은 매입이 없어요.`:"이 해에 적은 매입이 없어요."}</td></tr>`;}
/* 매입 적기: 목록에 올린 매입처 + 그 달에 적은 곳을 줄마다 금액 칸으로. 고친 칸만 저장. 입력 중(칸에 커서)이면 다시 그리지 않음 */
function renderBg(gm){
  const box=$("bgList"),ae=document.activeElement,focusIn=!!(ae&&ae.dataset&&ae.dataset.bgn!==undefined&&box.contains(ae))&&box.dataset.gm===gm;
  const vends=buyVends(),inMonth=buyEnt().filter(x=>expIn(x,gm)).map(x=>x.note.trim());
  const extra=[...new Set(inMonth)].filter(n=>!vends.includes(n)).sort((a,b)=>(!a)-(!b)||koSort(a,b));
  const names=[...vends,...extra],sum=names.reduce((a,n)=>a+bgEnts(gm,n).reduce((s,x)=>s+x.amount,0)+bgRep(gm,n),0);
  $("bgTitle").textContent=`${+gm.slice(0,4)}년 ${moL(gm)} 매입 적기`;$("bg-month").value=gm;
  $("bgSum").textContent=sum?`적은 합계 ${won(sum)}`:"";
  if(!focusIn){box.dataset.gm=gm;
    box.innerHTML=names.length?names.map(n=>{const v=bgEnts(gm,n).reduce((a,x)=>a+x.amount,0),key=`${gm}|${n}`,d=bgDraft[key],reg=vends.includes(n),rep=bgRep(gm,n);
      return`<li class="bg-row${d!==undefined&&toNum(d)!==v?" dirty":""}"><span class="bg-n">${n?esc(n):"거래처 없음"}${reg||!n?"":` <small class="hint">이 달만</small>`}</span><input class="won bg-amt" inputmode="numeric" data-bgn="${esc(n)}" value="${esc(d!==undefined?d:v?comma(v):"")}" placeholder="0" autocomplete="off" aria-label="${esc(n||"거래처 없음")} ${moL(gm)} 매입 금액">${rep?`<small class="hint bg-rep">+ 매달 ${won(rep)}</small>`:""}${reg?`<button type="button" class="bg-x" data-bgx="${esc(n)}" aria-label="${esc(n)} 목록에서 빼기">빼기</button>`:n?`<button type="button" class="bg-x" data-bgreg="${esc(n)}">목록에 넣기</button>`:""}</li>`;}).join("")
      :`<li class="none">아직 올린 매입처가 없어요. 아래에서 매입처를 넣어 두면 달마다 금액만 적으면 돼요.</li>`;}
  const dirty=Object.keys(bgDraft).filter(k=>k.startsWith(gm+"|")&&toNum(bgDraft[k])!==bgEnts(gm,k.slice(gm.length+1)).reduce((a,x)=>a+x.amount,0)).length;
  $("bg-save").textContent=dirty?`저장 (${dirty}곳)`:"저장";$("bg-save").disabled=!names.length;
  $("bg-ok").textContent=bgMsg;$("bg-ok").hidden=!bgMsg;$("bg-err").textContent=bgErr;$("bg-err").hidden=!bgErr;
  const sg=buySugg();$("bgSugg").innerHTML=sg.map(n=>`<option value="${esc(n)}">`).join("");
  $("bgSuggBox").hidden=!sg.length;
  $("bgSuggBox").innerHTML=sg.length?`<small class="hint">앱에 적혀 있는 거래처예요. 누르면 목록에 들어가요.</small><div class="bg-chips">${sg.slice(0,30).map(n=>`<button type="button" class="chip" data-bgreg="${esc(n)}">${esc(n)} +</button>`).join("")}${sg.length>1?`<button type="button" class="chip on" data-bgall>모두 넣기</button>`:""}</div>`:"";}
async function bgDel(x){const {error}=await sb.from("expenses").delete().eq("id",x.id);if(error)throw error;
  expenses=expenses.filter(o=>o.id!==x.id);if(x.bank_id)bankUnlinkExp(x.bank_id,x.id).then(()=>{renderBank();renderHome();});}
async function saveBg(){const gm=bgMonth(),inputs=[...document.querySelectorAll("#bgList [data-bgn]")];bgErr="";bgMsg="";
  if(document.activeElement&&$("bgList").contains(document.activeElement))document.activeElement.blur();
  $("bg-save").disabled=true;let n=0,bad=0;
  for(const inp of inputs){const name=inp.dataset.bgn,v=toNum(inp.value),ents=bgEnts(gm,name),cur=ents.reduce((a,x)=>a+x.amount,0),key=`${gm}|${name}`;
    if(v===cur){delete bgDraft[key];continue;}
    try{
      if(v>0&&ents.length){const {data,error}=await sb.from("expenses").update({amount:v}).eq("id",ents[0].id).select();if(error)throw error;
        const r=data&&data[0]?normExp(data[0]):{...ents[0],amount:v};expenses=expenses.map(x=>x.id===r.id?r:x);for(const x of ents.slice(1))await bgDel(x);}
      else if(v>0){const {data,error}=await sb.from("expenses").insert({day:`${gm}-01`,cat:BUY_EXP,amount:v,note:name,repeat:false,until:""}).select();if(error)throw error;
        if(data&&data[0])expenses.push(normExp(data[0]));}
      else for(const x of ents)await bgDel(x);
      delete bgDraft[key];n++;}catch(e){bad++;}}
  buyYm=gm;if(+gm.slice(0,4)!==salesY){salesY=+gm.slice(0,4);salesM=0;}
  bgErr=bad?"일부를 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.":"";bgMsg=bad?"":n?`✓ ${moL(gm)} 매입 ${n}곳을 저장했어요.`:"바뀐 금액이 없어요.";
  renderSales();}
async function bgReg(list){const have=new Set(buyVends()),add=[...new Set(list.map(n=>String(n||"").trim().slice(0,30)).filter(n=>n&&!have.has(n)))];bgErr="";bgMsg="";
  if(!add.length){renderSales();return;}
  const {data,error}=await sb.from("expenses").insert(add.map(n=>({day:`${curYM()}-01`,cat:BUY_EXP,amount:0,note:n,repeat:true,until:""}))).select();
  if(error){bgErr="매입처를 넣지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";renderSales();return;}
  (data||[]).forEach(r=>{const x=normExp(r);expenses=expenses.filter(o=>o.id!==x.id);expenses.push(x);});
  bgMsg=`✓ ${add.length>1?`매입처 ${add.length}곳을`:`${add[0]}을(를)`} 목록에 넣었어요.`;renderSales();}
async function bgUnreg(name){bgErr="";bgMsg="";
  try{for(const x of expenses.filter(o=>isVmark(o)&&o.note.trim()===name))await bgDel(x);bgMsg=`${name}을(를) 목록에서 뺐어요. 예전에 적은 매입은 그대로예요.`;}
  catch(e){bgErr="목록에서 빼지 못했어요. 다시 눌러 주세요.";}
  renderSales();}
$("bg-save").onclick=saveBg;
$("bg-month").addEventListener("change",e=>{const v=e.target.value;if(!/^\d{4}-\d{2}$/.test(v))return;buyYm=v;bgMsg="";bgErr="";if(+v.slice(0,4)!==salesY){salesY=+v.slice(0,4);salesM=0;}renderSales();});
$("bg-addBtn").onclick=()=>{const v=$("bg-new").value.trim();if(!v){$("bg-new").focus();return;}$("bg-new").value="";bgReg([v]);};
$("bg-new").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("bg-addBtn").click();}});
document.addEventListener("input",e=>{const el=e.target;if(!el.dataset||el.dataset.bgn===undefined)return;const gm=$("bgList").dataset.gm;bgDraft[`${gm}|${el.dataset.bgn}`]=el.value;bgMsg="";
  const v=bgEnts(gm,el.dataset.bgn).reduce((a,x)=>a+x.amount,0);el.closest(".bg-row").classList.toggle("dirty",toNum(el.value)!==v);
  const dirty=Object.keys(bgDraft).filter(k=>k.startsWith(gm+"|")&&toNum(bgDraft[k])!==bgEnts(gm,k.slice(gm.length+1)).reduce((a,x)=>a+x.amount,0)).length;
  $("bg-save").textContent=dirty?`저장 (${dirty}곳)`:"저장";$("bg-ok").hidden=true;});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset&&e.target.dataset.bgn!==undefined){e.preventDefault();const all=[...document.querySelectorAll("#bgList [data-bgn]")],k=all.indexOf(e.target);if(all[k+1])all[k+1].focus();else saveBg();}});
document.addEventListener("click",e=>{if(e.target.id==="byAll"){buyYm="";renderSales();return;}
  const x=e.target.closest("[data-bgx]");if(x){bgUnreg(x.dataset.bgx);return;}
  if(e.target.closest("[data-bgall]")){bgReg(buySugg());return;}
  const g=e.target.closest("[data-bgreg]");if(g){bgReg([g.dataset.bgreg]);return;}
  const r=e.target.closest("[data-by]");if(r){const it=expenses.find(o=>o.id===r.dataset.by);if(!it)return;
    buyYm=it.repeat?bgMonth():it.day.slice(0,7);renderSales();$("bgTitle").scrollIntoView({behavior:"smooth",block:"start"});
    const inp=document.querySelector(`#bgList [data-bgn="${CSS.escape(it.note.trim())}"]`);if(inp)setTimeout(()=>inp.focus({preventScroll:true}),350);return;}
  const m=e.target.closest("[data-bym]");if(m){const ym=m.dataset.bym,tile=m.tagName!=="TR";
    if(+ym.slice(0,4)!==salesY){salesY=+ym.slice(0,4);salesM=0;}
    buyYm=!tile&&buyYm===ym?"":ym;bgMsg="";bgErr="";renderSales();
    $("bgTitle").scrollIntoView({behavior:"smooth",block:"start"});
    if(tile){const f=document.querySelector("#bgList [data-bgn]");if(f)setTimeout(()=>f.focus({preventScroll:true}),350);}}});

/* 견적서 (관리자). 앱에서 품목을 넣어 작성 → 미리보기·인쇄(PDF) → 고객에게 링크(est.html?t=열쇠) → 계약으로 확정하면 계약금액·입금 일정이 수금·결산에 들어감.
   같은 견적의 2차·3차는 base(처음 견적 id)로 묶음. 회사 정보·도장과 단가표는 est_conf */
const E=window.NEST_EST;
(()=>{const st=document.createElement("style");st.textContent=E.css;document.head.appendChild(st);})();
let ests=[],estConf={company:E.normCompany(),items:[]},est10=true,estChan=null,estCat="",esCur=null,esSnap="",esPreview=false,esFrom=null,coStamp="",coFilled=false;
const EST_ST={draft:"작성중",sent:"보냄",won:"계약",lost:"안 됨"},EST_TONE={draft:"wait",sent:"soon",won:"ok",lost:"wait"};
const normEstRow=r=>({id:r.id,job_id:r.job_id||"",token:r.token||"",status:EST_ST[r.status]?r.status:"draft",d:E.norm(r.data),views:+r.views||0,first:r.first_seen||"",seen:r.seen_at||"",created:r.created_at||""});
const normLib=d=>(Array.isArray(d&&d.list)?d.list:[]).map(x=>({name:String(x.name||"").slice(0,120),spec:String(x.spec||"").slice(0,120),mat:String(x.mat||"").slice(0,160),hw:String(x.hw||"").slice(0,120),unit:String(x.unit||"").slice(0,10),price:toNum(x.price)})).filter(x=>x.name);
const estTag=e=>`<span class="tag ${EST_TONE[e.status]}">${EST_ST[e.status]}</span>`;
const estUrl=t=>new URL(`est.html?t=${t}`,location.href.split(/[?#]/)[0]).href;
const estMsg=e=>`[네스트퍼니처 견적서]\n\n${e.d.cust.name?`${e.d.cust.name.replace(/\s*(고객|고객님|님)$/,"")} 고객님, `:""}요청하신 견적서를 보내 드려요.\n아래 링크를 누르면 보실 수 있어요.\n${estUrl(e.token)}`;
const seenTxt=ts=>{if(!ts)return"";const d=new Date(ts);return`${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;};
const estOfJob=id=>ests.filter(e=>e.job_id===id).sort((a,b)=>(a.d.date||"").localeCompare(b.d.date||"")||a.d.ver-b.d.ver);
async function loadEst(){if(!isAdmin){ests=[];return;}
  const [a,b]=await Promise.all([sb.from("estimates").select("*").order("created_at"),sb.from("est_conf").select("*")]);
  est10=!(a.error&&/estimates|42P01|PGRST20/i.test(`${a.error.code} ${a.error.message}`));
  if(!a.error)ests=(a.data||[]).map(normEstRow);
  if(!b.error){const rows=b.data||[],c=rows.find(r=>r.key==="company"),it=rows.find(r=>r.key==="items");estConf={company:E.normCompany(c&&c.data),items:normLib(it&&it.data)};}
  if(!coFilled||!$("esCoBox").open)fillCompany();
  if(est10&&!a.error&&!estChan)estChan=sb.channel("nest-est").on("postgres_changes",{event:"*",schema:"public",table:"estimates"},estRefresh).on("postgres_changes",{event:"*",schema:"public",table:"est_conf"},estRefresh).subscribe();}
function estRefresh(){loadEst().then(()=>{if(!isAdmin)return;renderEst();renderHome();if(viewing)renderView();if(esCur){const r=ests.find(x=>x.id===esCur.id);if(r){esCur={...esCur,status:r.status,views:r.views,seen:r.seen,first:r.first,job_id:esCur.job_id};renderEsMeta();}}});}
/* 견적 › 현장별 견적서 (관리자): 현장마다 올려 둔 견적서 파일(files.kind "estimate")을 현장별로 모아 봄.
   찾기(현장·주소·전화·파일 이름) · 분류(대기중·진행중·종료 · 견적서 없음) · 눌러서 열기 · 그 자리에서 올리기·지우기.
   2026-11부터 앱에서 견적서를 쓰는 기능은 안 씀(견적서는 엑셀로 만들어 현장에 올림). 예전에 앱에서 만든 견적서는 아래 접힌 칸에서 그대로 열림 */
let esQ="",esFcat="",efErr="";
/* 05 자료 보관: 도면(사무실 직원도) · 견적서(관리자). 같은 모양으로 그림. p = 화면 id 앞글자 */
const DOCK={estimate:{p:"es",l:"견적서",t:"est"},drawing:{p:"dw",l:"도면",t:"dwg"}};
const docSt={drawing:{q:"",cat:"",err:""}};
const docFiles=(j,kind)=>filesOf(j.id,kind).sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||""));
const estFiles=j=>docFiles(j,"estimate");
const fileDay=f=>locDay(f.created_at)||(f.created_at||"").slice(0,10);
const fDate=d=>!d?"—":d.slice(0,4)===TODAY.slice(0,4)?fmt(d):d.slice(2).replace(/-/g,".");
function fType(f){const n=(f.name||"").toLowerCase(),m=(f.mime||"").toLowerCase();
  if(/\.pdf$/.test(n)||m.includes("pdf"))return["pdf","PDF"];
  if(/\.(xlsx?|xlsm|csv|numbers)$/.test(n)||/sheet|excel/.test(m))return["xls","엑셀"];
  if(/^image\//.test(m)||/\.(jpe?g|png|gif|webp|heic|heif)$/.test(n))return["img","사진"];
  if(/\.(hwpx?|docx?|pages)$/.test(n))return["doc","문서"];
  return["etc","파일"];}
/* 견적서 파일 한 줄 (del: 지우기 단추까지) */
const estFileLi=(f,del)=>{const [k,l]=fType(f);return`<li><span class="ftype ft-${k}">${l}</span><button type="button" class="fname" data-fid="${esc(f.id)}" title="${esc(f.name)}">${esc(f.name)}</button><span class="fmeta">${fDate(fileDay(f))} · ${fsize(+f.size||0)}</span>${del?`<button type="button" class="fdel" data-fdel="${esc(f.id)}" aria-label="${esc(f.name)} 삭제">삭제</button>`:""}</li>`;};
const docWaitLi=(j,kind)=>pending.filter(p=>p.kind===kind&&p.jid===j.id).map(p=>`<li><span class="fname" style="color:var(--muted)">${esc(p.file.name)}</span><span class="fmeta">올리는 중…</span></li>`).join("");
const estWaitLi=j=>docWaitLi(j,"estimate");
const docPick=(j,label,kind)=>`<label class="btn ghost sm">${label}<input type="file" multiple class="espick" data-kind="${kind}" data-jid="${esc(j.id)}"></label><label class="btn ghost sm">사진 찍기<input type="file" accept="image/*" capture="environment" class="espick" data-kind="${kind}" data-jid="${esc(j.id)}"></label>`;
const estPick=(j,label)=>docPick(j,label,"estimate");
function esHit(j,q,kind="estimate"){if(!q)return true;
  if([j.name,j.item,j.addr,j.i.tel,j.i.co].join(" ").toLowerCase().includes(q))return true;
  if(docFiles(j,kind).some(f=>(f.name||"").toLowerCase().includes(q)))return true;
  const d=q.replace(/[^\d]/g,"");return d.length>=3&&d.length===q.replace(/[\s-]/g,"").length&&String(j.i.tel||"").replace(/\D/g,"").includes(d);}
function esCard(j,kind="estimate"){const fs=docFiles(j,kind),w=docWaitLi(j,kind),L=DOCK[kind].l;
  return`<div class="wg-card es-card${fs.length?"":" none"}"><div class="wg-head"><button type="button" class="wg-job wg-name" data-j="${esc(j.id)}">${esc(j.name)}</button>${stageTag(j)}${fs.length?`<span class="hint es-n">${L} ${fs.length}개</span>`:""}</div>
    ${sub(j)?`<div class="wg-line">${sub(j)}</div>`:""}
    <ul class="flist es-files">${fs.map(f=>estFileLi(f,true)).join("")}${w}${!fs.length&&!w?`<li class="none">아직 올린 ${L}${kind==="drawing"?"이":"가"} 없어요.</li>`:""}</ul>
    <div class="es-up">${docPick(j,"파일 올리기",kind)}</div></div>`;}
/* 현장별 도면 · 견적서 목록. 찾기(현장·주소·전화·업체·파일 이름) · 분류(대기중·진행중·종료 · 없음) · 그 자리에서 올리기 */
function renderDocs(kind){const D=DOCK[kind],P=D.p,L=D.l,st=kind==="estimate"?{q:esQ,cat:esFcat,err:efErr}:docSt[kind];
  const q=st.q.trim().toLowerCase(),has=j=>docFiles(j,kind).length>0,stOf=k=>j=>jobStage(j)===k;
  const cats=[["","전체",has],...["wait","run","end"].map(k=>[k,JOB_STAGE[k],j=>has(j)&&stOf(k)(j)]),["none",`${L} 없음`,j=>!ended(j)&&!has(j)]];
  let cat=cats.some(c=>c[0]===st.cat)?st.cat:"";if(kind==="estimate")esFcat=cat;else st.cat=cat;
  const cur=cats.find(c=>c[0]===cat);
  $(P+"Cats").innerHTML=cats.map(([k,l,fn])=>`<button class="chip${k===cat?" on":""}" type="button" data-docf="${kind}:${k}" aria-pressed="${k===cat}">${l} <b>${jobs.filter(fn).length}</b></button>`).join("");
  /* 찾을 때는 안 올린 현장도 같이 보여 줌 (바로 올릴 수 있게). 분류를 골랐으면 그 안에서 */
  const inCat=!q?cur[2]:cat===""?()=>true:cat==="none"?cur[2]:stOf(cat),last=j=>(docFiles(j,kind)[0]||{}).created_at||"";
  const list=jobs.filter(j=>inCat(j)&&esHit(j,q,kind)).sort((a,b)=>last(b).localeCompare(last(a))||["run","wait","end"].indexOf(jobStage(a))-["run","wait","end"].indexOf(jobStage(b))||a.name.localeCompare(b.name,"ko"));
  $(P+"Files").innerHTML=list.map(j=>esCard(j,kind)).join("");
  $(P+"Note").innerHTML=q?`‘${esc(st.q.trim())}’ 찾은 현장 ${list.length}곳${cat?` (<b>${cur[1]}</b> 안에서)`:""}. <button class="linkish" type="button" data-docclr="${kind}">검색 지우기</button>`
    :cat==="none"&&list.length?`아직 ${L}${kind==="drawing"?"을":"를"} 안 올린 현장이에요 (종료 현장 빼고). <b>파일 올리기</b>를 누르면 그 현장에 바로 들어가요.`:"";
  $(P+"Note").hidden=!$(P+"Note").innerHTML;
  $(P+"Err").textContent=st.err;$(P+"Err").hidden=!st.err;
  $(P+"Empty").innerHTML=q?"찾는 현장이 없어요. 이름이나 주소를 다르게 넣어 보세요.":!jobs.length?"아직 등록된 현장이 없어요.":cat==="none"?`종료 전인 현장에는 모두 ${L}${kind==="drawing"?"이":"가"} 있어요.`
    :cat?`${cur[1]} 현장 중에 ${L}${kind==="drawing"?"을":"를"} 올린 곳이 없어요.`:`아직 올린 ${L}${kind==="drawing"?"이":"가"} 없어요. 위의 <b>${L} 없음</b>을 누르면 현장마다 바로 올릴 수 있어요.`;
  $(P+"Empty").hidden=list.length>0;}
function renderEst(){if(!isAdmin)return;renderDocs("estimate");renderOldEst();}
function renderDwg(){if(crewAs)return;renderDocs("drawing");}
/* 현장 보기 · 정산 보기의 견적서: 올린 파일(최근 것 위) + 바로 올리기. 예전에 앱에서 만든 견적서가 있으면 그 아래에 */
function jvEst(j){const fs=estFiles(j),w=estWaitLi(j),old=est10?estOfJob(j.id):[],err=qe.jid===j.id&&qe.esErr;
  return`<div class="dsec jv-est"><h3>견적서${fs.length?` <span class="hint">${fs.length}개</span>`:""}</h3>
    ${fs.length||w?`<ul class="flist es-files">${fs.map(f=>estFileLi(f,false)).join("")}${w}</ul>`:`<p class="hint" style="margin:0">아직 올린 견적서가 없어요.</p>`}
    ${old.length?`<p class="hint" style="margin:8px 0 2px">예전에 앱에서 만든 견적서</p><ul class="jv-list">${old.map(e=>`<li><button type="button" class="linkish" data-es="${esc(e.id)}"><span class="d">${fmtW(e.d.date)}</span>${e.d.ver>1?` ${e.d.ver}차`:""} · ${won(E.calc(e.d).total)}</button> ${estTag(e)}</li>`).join("")}</ul>`:""}
    ${err?`<p class="err">${esc(err)}</p>`:""}<div class="jv-btns">${estPick(j,"견적서 올리기")}</div></div>`;}
/* 예전에 앱에서 만든 견적서 목록 (있을 때만 접힌 칸으로) */
function renderOldEst(){$("esOldBox").hidden=!(est10&&ests.length);if(!est10)return;
  $("esOldSum").textContent=ests.length?`${ests.length}개`:"";
  const cats=[["","전체",()=>true],...Object.keys(EST_ST).map(k=>[k,EST_ST[k],e=>e.status===k])];
  if(!cats.some(c=>c[0]===estCat))estCat="";
  $("esChips").innerHTML=cats.map(([k,l,fn])=>`<button class="chip${k===estCat?" on":""}" type="button" data-escat="${k}" aria-pressed="${k===estCat}">${l} <b>${ests.filter(fn).length}</b></button>`).join("");
  const list=ests.filter(cats.find(c=>c[0]===estCat)[2]).sort((a,b)=>(b.d.date||"").localeCompare(a.d.date||"")||b.created.localeCompare(a.created));
  $("esList").innerHTML=list.length?list.map(e=>{const t=E.calc(e.d),j=e.job_id&&jobs.find(x=>x.id===e.job_id);
    return`<tr data-es="${esc(e.id)}" tabindex="0"><td class="job"><b>${esc(e.d.cust.name||e.d.title||"(업체명 없음)")}</b>${e.d.ver>1?` <span class="tag soon">${e.d.ver}차</span>`:""}<small>${[e.d.cust.name?esc(e.d.title):"",j?`현장 ${esc(j.name)}`:""].filter(Boolean).join(" · ")}</small></td>
      <td data-l="견적일"><span class="d">${fmtW(e.d.date)}</span></td><td class="num" data-l="합계">${won(t.total)}</td><td data-l="상태">${estTag(e)}</td>
      <td data-l="고객 확인">${e.views?`${e.views}번 열어 봄 <small class="hint">${seenTxt(e.seen)}</small>`:e.status==="sent"?`<span class="hint">아직 안 열어 봄</span>`:"—"}</td></tr>`;}).join("")
    :`<tr><td colspan="5" class="hint">${ests.length?"이 분류에 해당하는 견적서가 없어요.":"예전에 만든 견적서가 없어요."}</td></tr>`;
  const co=estConf.company;
  $("esCoSum").textContent=co.name||co.tel||co.bizNo?`${co.name||"상호 없음"} · ${co.stamp?"도장 있음":"도장 없음"}`:"아직 안 넣었어요. 견적서에 들어갈 회사 정보를 넣어 주세요.";
  $("esLibSum").textContent=estConf.items.length?`${estConf.items.length}개`:"아직 없어요";
  $("libList").innerHTML=estConf.items.length?estConf.items.map((x,k)=>`<tr data-lib="${k}" tabindex="0"><td class="job"><b>${esc(x.name)}</b>${x.mat||x.hw?`<small>${esc([x.mat,x.hw].filter(Boolean).join(" · "))}</small>`:""}</td><td data-l="규격">${esc(x.spec)||"—"}</td><td data-l="단위">${esc(x.unit)||"—"}</td><td class="num" data-l="단가">${won(x.price)}</td><td class="push"><button class="btn del sm" type="button" data-libdel="${k}">빼기</button></td></tr>`).join("")
    :`<tr><td colspan="5" class="hint">자주 쓰는 품목과 단가를 넣어 두면 견적서를 쓸 때 골라 쓸 수 있어요.</td></tr>`;
  $("es-libnames").innerHTML=estConf.items.map(x=>`<option value="${esc(x.name)}">${esc([x.spec,x.mat,x.unit,x.price?won(x.price):""].filter(Boolean).join(" · "))}</option>`).join("");
  if(!$("es-spaces").children.length)$("es-spaces").innerHTML=E.SPACES.map(([n,en,ds])=>`<option value="${esc(n)}">${esc(`${en} · ${ds}`)}</option>`).join("");}
/* 회사 정보 · 도장 */
function fillCompany(){const co=estConf.company;coFilled=true;
  [["co-name","name"],["co-en","en"],["co-tag","tag"],["co-ceo","ceo"],["co-biz","bizNo"],["co-tel","tel"],["co-email","email"],["co-addr","addr"],["co-web","web"],["co-bank","bank"],["co-prefix","prefix"],["co-memo","memo"]].forEach(([id,k])=>$(id).value=co[k]);
  $("co-valid").value=co.valid||"";coStamp=co.stamp;showStamp();fillTerms("co-terms",co.terms);
  if(!co.name&&!co.tel&&!co.bizNo&&!$("esCoBox").dataset.seen){$("esCoBox").open=true;$("esCoBox").dataset.seen="1";}}
function showStamp(){$("co-stampBox").innerHTML=coStamp?`<img src="${esc(coStamp)}" alt="도장">`:"도장 없음";$("co-stampDel").hidden=!coStamp;}
async function stampData(file){const url=URL.createObjectURL(file);
  try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url;});
    const s=Math.min(1,360/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);let d=c.toDataURL("image/png");if(d.length>350000)d=c.toDataURL("image/jpeg",.85);return d;}
  finally{URL.revokeObjectURL(url);}}
$("co-stamp").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{coStamp=await stampData(f);showStamp();$("co-err").hidden=true;}catch(err){$("co-err").textContent="이 사진은 열 수 없어요. 다른 사진(JPG·PNG)으로 올려 주세요.";$("co-err").hidden=false;}};
$("co-stampDel").onclick=()=>{coStamp="";showStamp();};
$("co-save").onclick=async()=>{const v=id=>$(id).value.trim();
  const co=E.normCompany({name:v("co-name"),en:v("co-en"),tag:v("co-tag"),ceo:v("co-ceo"),bizNo:v("co-biz"),tel:v("co-tel"),email:v("co-email"),addr:v("co-addr"),web:v("co-web"),bank:v("co-bank"),prefix:v("co-prefix"),stamp:coStamp,valid:v("co-valid")||0,terms:readTerms("co-terms"),memo:$("co-memo").value.trim(),fmt:2});
  const b=$("co-save");b.disabled=true;const {error}=await sb.from("est_conf").upsert({key:"company",data:co,updated_at:new Date().toISOString()});b.disabled=false;
  if(error){$("co-err").textContent="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";$("co-err").hidden=false;return;}
  $("co-err").hidden=true;estConf.company=co;fillCompany();renderEst();flash(b,"저장됨",true);};
/* 결제 조건 줄 (회사 기본값·견적서 공용) */
function termRow(box,t){const div=document.createElement("div");div.className="es-term";
  div.innerHTML=`<input class="t-l" value="${esc(t.label)}" placeholder="계약금" aria-label="결제 구분"><input class="t-p" inputmode="decimal" value="${t.pct?E.qtyTxt(t.pct):""}" placeholder="0" aria-label="비율(%)"><span class="t-pc">%</span><input class="t-w" value="${esc(t.when||"")}" placeholder="언제 (예: 계약 체결 시)" aria-label="언제 내는지"><span class="t-a hint"></span><button class="btn del sm" type="button" data-tdel>빼기</button>`;
  $(box).appendChild(div);}
function fillTerms(box,terms){$(box).innerHTML="";terms.forEach(t=>termRow(box,t));}
function readTerms(box){return E.normTerms([...$(box).children].map(r=>({label:r.querySelector(".t-l").value.trim(),pct:r.querySelector(".t-p").value,when:r.querySelector(".t-w").value.trim()})));}
document.addEventListener("click",e=>{const a=e.target.closest("[data-addterm]");if(a){const box=a.dataset.addterm,cur=readTerms(box),used=cur.map(t=>t.label);
    const label=["계약금","중도금","잔금","추가금"].find(l=>!used.includes(l))||"추가금";termRow(box,{label,pct:Math.max(0,100-cur.reduce((s,t)=>s+t.pct,0)),when:E.WHEN[label]||""});if(box==="es-terms")esSum();return;}
  const d=e.target.closest("[data-tdel]");if(d){const box=d.closest(".es-terms");d.closest(".es-term").remove();if(box.id==="es-terms")esSum();}});
/* 단가표 */
async function saveLib(list,btn){const {error}=await sb.from("est_conf").upsert({key:"items",data:{list},updated_at:new Date().toISOString()});
  if(error){if(btn)flash(btn,"저장 못 함",false);return false;}estConf.items=list;renderEst();return true;}
function libPut(x){const list=estConf.items.filter(o=>o.name!==x.name);list.push(x);list.sort((a,b)=>a.name.localeCompare(b.name,"ko"));return list;}
const LIB_IN=[["lib-name","name"],["lib-spec","spec"],["lib-mat","mat"],["lib-hw","hw"],["lib-unit","unit"]];
$("lib-add").onclick=async()=>{const x={price:toNum($("lib-price").value)};LIB_IN.forEach(([id,k])=>x[k]=$(id).value.trim());
  if(!x.name){$("lib-err").textContent="품목 이름을 넣어 주세요.";$("lib-err").hidden=false;return;}
  $("lib-err").hidden=true;const b=$("lib-add");b.disabled=true;const ok=await saveLib(libPut(x),b);b.disabled=false;
  if(ok){[...LIB_IN.map(([id])=>id),"lib-price"].forEach(id=>$(id).value="");flash(b,"넣었어요",true);}};
document.addEventListener("click",async e=>{const d=e.target.closest("[data-libdel]");if(d){e.stopPropagation();const k=+d.dataset.libdel;d.disabled=true;await saveLib(estConf.items.filter((_,i)=>i!==k),d);return;}
  const r=e.target.closest("[data-lib]");if(r){const x=estConf.items[+r.dataset.lib];if(!x)return;LIB_IN.forEach(([id,k])=>$(id).value=x[k]);$("lib-price").value=comma(x.price);$("lib-name").focus();}});
/* 견적서 작성 화면 */
function newEstData(j){const co=estConf.company;
  return E.norm({date:TODAY,valid:co.valid,terms:co.terms,memo:co.memo,vat:"add",rows:[{t:"h",name:""},{t:"i",qty:1}],cust:j?{name:j.name,addr:j.addr,phone:j.i.tel}:{},title:j?j.item:""});}
function jobOpts(sel){const list=jobs.filter(j=>!j.f.closed||j.id===sel).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
  return`<option value="">— 연결 안 함 (계약으로 확정할 때 현장을 새로 만들어요) —</option>`+list.map(j=>`<option value="${esc(j.id)}" ${j.id===sel?"selected":""}>${esc(j.name)}${j.item?` · ${esc(j.item)}`:""}</option>`).join("");}
function esRowEl(r){const div=document.createElement("div");
  const tools=`<span class="es-tools">${r.t==="i"?`<button type="button" data-rt="star" title="단가표에 넣기" aria-label="단가표에 넣기">☆</button>`:""}<button type="button" data-rt="up" title="위로" aria-label="위로">↑</button><button type="button" data-rt="down" title="아래로" aria-label="아래로">↓</button><button type="button" data-rt="del" title="빼기" aria-label="빼기">✕</button></span>`;
  if(r.t==="h"){div.className="es-row head";div.dataset.t="h";div.innerHTML=`<input class="es-nm" list="es-spaces" value="${esc(r.name)}" placeholder="공간 (예: 주방)" aria-label="공간"><input class="es-en" value="${esc(r.en)}" placeholder="영문 (KITCHEN)" aria-label="공간 영문 이름"><input class="es-ds" value="${esc(r.desc)}" placeholder="주요 구성 (예: 하부장 · 상부장 · 아일랜드)" aria-label="주요 구성">${tools}`;return div;}
  div.className="es-row";div.dataset.t="i";
  div.innerHTML=`<input class="es-nm" list="es-libnames" value="${esc(r.name)}" placeholder="품목" aria-label="품목"><input class="es-sp" value="${esc(r.spec)}" placeholder="규격 W×D×H (예: 2400×600×2300)" aria-label="규격"><input class="es-mt" value="${esc(r.mat)}" placeholder="소재 · 마감 (예: 도어 무광 도장)" aria-label="소재 · 마감"><input class="es-hw" value="${esc(r.hw)}" placeholder="하드웨어 (예: Blum 힌지)" aria-label="하드웨어"><input class="es-q" inputmode="decimal" value="${r.qty?E.qtyTxt(r.qty):""}" placeholder="수량" aria-label="수량"><input class="es-u" list="es-units" value="${esc(r.unit)}" placeholder="단위" aria-label="단위"><input class="es-p won" inputmode="numeric" value="${comma(r.price)}" placeholder="단가" aria-label="단가"><span class="es-amt"></span><input class="es-nt" value="${esc(r.note)}" placeholder="비고" aria-label="비고">${tools}`;
  return div;}
function readEstRow(el){const v=c=>(el.querySelector(c)||{}).value||"";
  return el.dataset.t==="h"?{t:"h",name:v(".es-nm").trim(),en:v(".es-en").trim(),desc:v(".es-ds").trim()}:{t:"i",name:v(".es-nm").trim(),spec:v(".es-sp").trim(),mat:v(".es-mt").trim(),hw:v(".es-hw").trim(),qty:v(".es-q"),unit:v(".es-u").trim(),price:toNum(v(".es-p")),note:v(".es-nt").trim()};}
function fillEst(d,jobId){
  $("es-job").innerHTML=jobOpts(jobId);$("es-job").value=jobId||"";if($("es-job").value!==(jobId||""))$("es-job").value="";
  $("es-cname").value=d.cust.name;$("es-cphone").value=d.cust.phone;$("es-caddr").value=d.cust.addr;$("es-cmgr").value=d.cust.mgr;$("es-title").value=d.title;
  $("es-date").value=d.date;$("es-valid").value=d.valid||"";$("es-disc").value=comma(d.disc);$("es-adjs").value=d.adj>0?"+":"-";$("es-adj").value=comma(Math.abs(d.adj));$("es-vat").value=d.vat;$("es-memo").value=d.memo;
  $("es-rows").innerHTML="";d.rows.forEach(r=>$("es-rows").appendChild(esRowEl(r)));fillTerms("es-terms",d.terms);esSum();}
function readEst(){const b=esCur?esCur.d:{};
  return E.norm({no:b.no,ver:b.ver,base:b.base,sentAt:b.sentAt,date:$("es-date").value,valid:$("es-valid").value,
    cust:{name:$("es-cname").value.trim(),phone:$("es-cphone").value.trim(),addr:$("es-caddr").value.trim(),mgr:$("es-cmgr").value.trim()},title:$("es-title").value.trim(),
    rows:[...$("es-rows").children].map(readEstRow),disc:toNum($("es-disc").value),adj:($("es-adjs").value==="+"?1:-1)*toNum($("es-adj").value),vat:$("es-vat").value,terms:readTerms("es-terms"),memo:$("es-memo").value.trim()});}
const esState=()=>JSON.stringify([readEst(),$("es-job").value]);
const esDirty=()=>!$("estSheet").hidden&&esState()!==esSnap;
function esSum(){const d=readEst(),t=E.calc(d);
  [...$("es-rows").children].forEach((el,k)=>{const a=el.querySelector(".es-amt");if(a){const x=E.lineAmt(d.rows[k]||{});a.textContent=x?won(x):"";}});
  const plan=E.payPlan(d.terms,t.total);let n=0;
  [...$("es-terms").children].forEach(el=>{const p=E.normTerms([{label:"x",pct:el.querySelector(".t-p").value}]).length?plan[n++]:null;el.querySelector(".t-a").textContent=p&&t.total?won(p.amount):"";});
  let h=`<span>${d.vat==="incl"?"품목 합계":"공급가 합계"} <b>${won(t.supply)}</b></span>${t.disc?`<span>특별 할인 <b>-${won(t.disc)}</b></span>`:""}${t.adj?`<span>단수 조정 <b>${t.adj<0?"-":"+"}${won(Math.abs(t.adj))}</b></span>`:""}${d.vat==="add"?`<span>공급가액 <b>${won(t.net)}</b></span><span>부가세 <b>${won(t.vat)}</b></span>`:d.vat==="incl"?`<span>공급가액 <b>${won(t.base)}</b> <small>부가세 ${won(t.vat)} 포함</small></span>`:""}<span>총 견적금액 <b>${won(t.total)}</b></span>`;
  if(t.total)h+=`<span class="hint" style="flex-basis:100%">일금 ${E.hangul(t.total)}원정</span>`;
  const sum=d.terms.reduce((a,x)=>a+x.pct,0);
  if(d.terms.length&&Math.abs(sum-100)>0.001)h+=`<span class="neg" style="flex-basis:100%">결제 조건을 합하면 ${E.qtyTxt(sum)}%예요. 100%가 되게 맞춰 주세요.</span>`;
  $("es-sum").innerHTML=h;
  if(esPreview)$("esDoc").innerHTML=E.doc(d,estConf.company);}
function renderEsMeta(){const e=esCur;
  $("esTitle").innerHTML=e?`견적서${e.d.no?` <span class="hint">No. ${esc(e.d.no)}</span>`:""}${e.d.ver>1?` <span class="tag soon">${e.d.ver}차</span>`:""} ${estTag(e)}`:"새 견적서";
  const m=e?[e.views?`고객이 ${e.views}번 열어 봤어요 (처음 ${seenTxt(e.first)}, 마지막 ${seenTxt(e.seen)})`:e.status==="sent"?"고객에게 보냈고 아직 안 열어 봤어요":"",e.status==="won"&&e.job_id?"계약으로 확정한 견적서예요":""].filter(Boolean).join(" · "):"";
  $("esMeta").textContent=m;$("esMeta").hidden=!m;
  ["esCopy","esLost","esOpen","esDel"].forEach(id=>$(id).hidden=!e);
  if(e){$("esOpen").href=estUrl(e.token)+"#me";$("esLost").textContent=e.status==="lost"?"다시 진행으로":"안 됨으로 표시";$("esLost").hidden=e.status==="won";}
  $("esWin").textContent=e&&e.status==="won"?"계약 금액 다시 반영":"계약으로 확정";
  $("esView").textContent=esPreview?"고치기":"미리보기";$("esEdit").hidden=esPreview;$("esPrev").hidden=!esPreview;$("esPrint").hidden=!esPreview;}
function esErr(t){$("es-err").textContent=t;$("es-err").hidden=!t;}
function esAsk(html,bad){$("esAsk").innerHTML=html;$("esAsk").classList.toggle("bad",!!bad);$("esAsk").hidden=!html;if(html)$("esAsk").scrollIntoView({block:"nearest"});}
function openEst(rec,init){
  esCur=rec?{...rec}:null;esPreview=false;esErr("");esAsk("");
  fillEst(rec?rec.d:init.d,rec?rec.job_id:init.job_id||"");esSnap=esState();renderEsMeta();
  if($("estSheet").hidden){esFrom=document.activeElement;$("estSheet").hidden=false;document.body.style.overflow="hidden";}
  $("estSheet").querySelector(".es-card").scrollTop=0;
  if(!rec&&matchMedia("(pointer:fine)").matches)(init.job_id?$("es-title"):$("es-cname")).focus({preventScroll:true});}
function closeEst(force){
  if(!force&&esDirty()){esAsk(`<span>저장하지 않은 내용이 있어요.</span><button class="btn sm" type="button" id="esAskSave">저장하고 닫기</button><button class="btn ghost sm" type="button" id="esAskDrop">저장 안 하고 닫기</button><button class="btn ghost sm" type="button" id="esAskNo">계속 쓰기</button>`);return false;}
  $("estSheet").hidden=true;esCur=null;esAsk("");$("printArea").innerHTML="";
  if($("jobSheet").hidden&&$("daySheet").hidden)document.body.style.overflow="";
  if(esFrom&&esFrom.isConnected&&esFrom.focus)esFrom.focus({preventScroll:true});esFrom=null;return true;}
/* 견적번호 = 앞글자-견적일 (엑셀과 같음, 예: NF-20261014). 같은 날 두 번째부터 -2, -3 */
function nextNo(date){const pre=estConf.company.prefix,p=`${pre?`${pre}-`:""}${date.replace(/-/g,"")}`;
  const n=ests.map(e=>e.d.no).filter(no=>no===p||no.startsWith(p+"-")).map(no=>no===p?1:+no.slice(p.length+1)||1);return n.length?`${p}-${Math.max(...n)+1}`:p;}
async function saveEst(){
  const d=readEst();d.rows=d.rows.filter(r=>r.t==="h"?r.name:(r.name||r.spec||r.price));
  if(!d.cust.name&&!d.title){esErr("업체나 프로젝트를 넣어 주세요.");return false;}
  if(!d.date)d.date=TODAY;if(!d.no)d.no=nextNo(d.date);
  const job_id=$("es-job").value||null,b=$("esSave");b.disabled=true;esErr("");
  const q=esCur?sb.from("estimates").update({data:d,job_id,updated_at:new Date().toISOString()}).eq("id",esCur.id).select()
    :sb.from("estimates").insert({data:d,job_id,token:b64uRand(18),status:"draft"}).select();
  const {data,error}=await q;b.disabled=false;
  if(error||!data||!data[0]){esErr("저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");return false;}
  const r=normEstRow(data[0]);ests=ests.filter(x=>x.id!==r.id);ests.push(r);esCur=r;
  fillEst(r.d,r.job_id);esSnap=esState();renderEsMeta();renderEst();if(viewing)renderView();flash(b,"저장됨",true);return true;}
const esReady=async()=>esCur&&!esDirty()?true:await saveEst();
async function setEstStatus(st,extra){const e=esCur;if(!e)return false;const d={...e.d,...(extra||{})};
  const {data,error}=await sb.from("estimates").update({status:st,data:d,updated_at:new Date().toISOString()}).eq("id",e.id).select();
  if(error||!data||!data[0]){esErr("바꾸지 못했어요. 다시 눌러 주세요.");return false;}
  const r=normEstRow(data[0]);ests=ests.filter(x=>x.id!==r.id);ests.push(r);esCur={...r};esSnap=esState();renderEsMeta();renderEst();if(viewing)renderView();return true;}
$("esSave").onclick=saveEst;
$("esNew").onclick=()=>openEst(null,{d:newEstData(null),job_id:""});
$("esClose").onclick=()=>closeEst();
$("esView").onclick=()=>{esPreview=!esPreview;if(esPreview)$("esDoc").innerHTML=E.doc(readEst(),estConf.company);renderEsMeta();$("estSheet").querySelector(".es-card").scrollTop=0;};
$("esPrint").onclick=()=>{$("printArea").innerHTML=E.doc(readEst(),estConf.company);document.body.classList.add("printing");window.print();};
window.addEventListener("afterprint",()=>{document.body.classList.remove("printing");});
$("esLink").onclick=async()=>{const b=$("esLink");if(!await esReady())return;const ok=await copyText(estMsg(esCur));flash(b,ok?"복사됨 · 문자나 카톡에 붙여넣기":"복사 안 됨",ok);
  if(ok&&esCur.status==="draft")await setEstStatus("sent",{sentAt:new Date().toISOString()});};
$("esLost").onclick=async()=>{if(!esCur)return;if(esDirty()&&!await saveEst())return;await setEstStatus(esCur.status==="lost"?(esCur.d.sentAt||esCur.views?"sent":"draft"):"lost");};
$("esCopy").onclick=async()=>{if(!await esReady())return;const e=esCur,base=e.d.base||e.id,grp=ests.filter(x=>x.id===base||x.d.base===base);
  const d={...e.d,ver:Math.max(e.d.ver,...grp.map(x=>x.d.ver))+1,base,date:TODAY,sentAt:""},b=$("esCopy");b.disabled=true;
  const {data,error}=await sb.from("estimates").insert({data:d,job_id:e.job_id||null,token:b64uRand(18),status:"draft"}).select();b.disabled=false;
  if(error||!data||!data[0]){esErr("복사하지 못했어요. 다시 눌러 주세요.");return;}
  const r=normEstRow(data[0]);ests.push(r);renderEst();openEst(r);flash($("esSave"),`${r.d.ver}차를 만들었어요`,true);};
$("esDel").onclick=()=>esAsk(`<span>이 견적서를 지울까요? 고객에게 보낸 링크도 더 이상 안 열려요. 되돌릴 수 없어요.</span><button class="btn del sm" type="button" id="esDelYes">삭제</button><button class="btn ghost sm" type="button" id="esAskNo">취소</button>`,true);
$("esWin").onclick=async()=>{if(!await esReady())return;const e=esCur,t=E.calc(e.d);
  if(!t.total){esErr("품목 금액을 넣은 뒤 확정해 주세요.");return;}
  const j=e.job_id&&jobs.find(x=>x.id===e.job_id),m=j?moneyOf(j.id):null,plan=E.payPlan(e.d.terms,t.total),keep=m&&m.pays.length;
  esAsk(`<span>합계 <b>${won(t.total)}</b>으로 계약을 확정할까요? ${j?`‘${esc(j.name)}’ 현장에`:`새 현장 ‘${esc(e.d.cust.name||e.d.title)}’을 만들고`} 계약금액 ${won(t.net)}${e.d.vat==="add"?"(부가세 별도)":""}을 넣${keep?"고, 이미 적힌 입금 일정은 그대로 둬요":plan.length?`고 입금 일정 ${plan.map(p=>`${esc(p.label)} ${won(p.amount)}`).join(", ")}을 만들어요`:"어요"}.${m&&m.contract.amount&&m.contract.amount!==t.net?` 지금 적힌 계약금액 ${won(m.contract.amount)}은 바뀌어요.`:""}</span><button class="btn sm" type="button" id="esWinYes">확정</button><button class="btn ghost sm" type="button" id="esAskNo">취소</button>`);};
async function doWin(btn){const e=esCur,t=E.calc(e.d),plan=E.payPlan(e.d.terms,t.total);btn.disabled=true;esErr("");
  try{let jid=e.job_id&&jobs.find(x=>x.id===e.job_id)?e.job_id:"";
    if(!jid){const {data,error}=await sb.from("jobs").insert({name:e.d.cust.name||e.d.title||"새 현장",item:e.d.title,addr:e.d.cust.addr,m:{date:"",done:false},i:{start:"",end:"",crew:[],tel:fmtTel(e.d.cust.phone)},f:{done:false,extra:[],as:[]},updated_at:new Date().toISOString()}).select();
      if(error||!data||!data[0])throw error||new Error("job");jobs.push(norm(data[0].id,data[0]));jid=data[0].id;}
    const m=normMoney(JSON.parse(JSON.stringify(moneyOf(jid))));
    m.contract={date:m.contract.date||TODAY,amount:t.net,vat:e.d.vat==="add"};
    if(!m.pays.length)m.pays=plan.map(p=>({label:p.label,amount:p.amount,due:"",paid:false,paidOn:""}));
    const fd=fillDues(jobs.find(x=>x.id===jid),m);if(fd)m.pays=fd.pays;
    const {error:me}=await sb.from("job_money").upsert({job_id:jid,data:m,updated_at:new Date().toISOString()});if(me)throw me;money[jid]=m;laborCache=null;
    const jj=jobs.find(x=>x.id===jid);if(jj&&jj.i.fl.ct!==m.contract.date)await qcWrite(jj,{col:"i",val:{...jj.i,fl:{...jj.i.fl,ct:m.contract.date}}});
    const {data:ed,error:ee}=await sb.from("estimates").update({status:"won",job_id:jid,updated_at:new Date().toISOString()}).eq("id",e.id).select();if(ee||!ed||!ed[0])throw ee||new Error("est");
    const r=normEstRow(ed[0]);ests=ests.filter(x=>x.id!==r.id);ests.push(r);esCur={...r};
    $("es-job").innerHTML=jobOpts(jid);$("es-job").value=jid;esSnap=esState();render();renderEsMeta();
    esAsk(`<span>계약으로 확정했어요. 계약금액과 입금 일정이 수금·결산에 들어갔어요. 받을 날은 계약금은 계약일, 중도금은 시공 시작일, 잔금은 시공 끝나는 날로 자동으로 들어가요(시공일을 정하면 채워져요).</span><button class="btn sm" type="button" data-jv="${esc(jid)}">현장 보기</button>`);
  }catch(err){esErr("확정하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");btn.disabled=false;}}
$("estSheet").addEventListener("click",async e=>{const t=e.target;
  if(t===$("estSheet")){closeEst();return;}
  if(t.closest("[data-jv]")){closeEst(true);return;}
  if(t.id==="esAskNo"){esAsk("");return;}
  if(t.id==="esAskDrop"){closeEst(true);return;}
  if(t.id==="esAskSave"){if(await saveEst())closeEst(true);return;}
  if(t.id==="esWinYes"){doWin(t);return;}
  if(t.id==="esDelYes"){t.disabled=true;const {error}=await sb.from("estimates").delete().eq("id",esCur.id);
    if(error){t.disabled=false;esErr("지우지 못했어요. 다시 눌러 주세요.");return;}
    ests=ests.filter(x=>x.id!==esCur.id);closeEst(true);renderEst();if(viewing)renderView();return;}
  const rt=t.closest("[data-rt]");if(!rt)return;const row=rt.closest(".es-row"),box=$("es-rows");
  if(rt.dataset.rt==="del"){row.remove();if(!box.children.length)box.appendChild(esRowEl({t:"i",qty:1}));}
  else if(rt.dataset.rt==="up"&&row.previousElementSibling)box.insertBefore(row,row.previousElementSibling);
  else if(rt.dataset.rt==="down"&&row.nextElementSibling)box.insertBefore(row.nextElementSibling,row);
  else if(rt.dataset.rt==="star"){const x=readEstRow(row);if(!x.name){flash(rt,"?",false);row.querySelector(".es-nm").focus();return;}
    rt.disabled=true;const ok=await saveLib(libPut({name:x.name,spec:x.spec,mat:x.mat,hw:x.hw,unit:x.unit,price:x.price}),rt);rt.disabled=false;if(ok)flash(rt,"★",true);return;}
  esSum();});
$("es-addItem").onclick=()=>{const el=esRowEl({t:"i",qty:1});$("es-rows").appendChild(el);esSum();el.querySelector(".es-nm").focus();};
$("es-addHead").onclick=()=>{const el=esRowEl({t:"h",name:""});$("es-rows").appendChild(el);$("es-rows").appendChild(esRowEl({t:"i",qty:1}));esSum();el.querySelector(".es-nm").focus();};
/* 공간 이름을 고르면 영문·주요 구성, 단가표 품목을 고르면 규격·소재·하드웨어·단위·단가를 빈 칸에만 채움 */
$("es-rows").addEventListener("change",e=>{const el=e.target;if(!el.classList.contains("es-nm"))return;const row=el.closest(".es-row");
  const set=(c,v)=>{const i=row.querySelector(c);if(i&&!i.value.trim()&&v)i.value=v;};
  if(row.dataset.t==="h"){const sp=E.SPACES.find(o=>o[0]===el.value.trim());if(sp){set(".es-en",sp[1]);set(".es-ds",sp[2]);esSum();}return;}
  const x=estConf.items.find(o=>o.name===el.value.trim());if(!x)return;
  set(".es-sp",x.spec);set(".es-mt",x.mat);set(".es-hw",x.hw);set(".es-u",x.unit);const p=row.querySelector(".es-p");if(!toNum(p.value)&&x.price)p.value=comma(x.price);set(".es-q","1");esSum();});
$("es-job").onchange=()=>{const j=jobs.find(x=>x.id===$("es-job").value);if(!j)return;
  if(!$("es-cname").value.trim())$("es-cname").value=j.name;if(!$("es-cphone").value.trim())$("es-cphone").value=j.i.tel;if(!$("es-caddr").value.trim())$("es-caddr").value=j.addr;if(!$("es-title").value.trim())$("es-title").value=j.item;};
$("esEdit").addEventListener("input",esSum);$("esEdit").addEventListener("change",esSum);
/* 현장별 견적서: 찾기 · 분류 · 올리기 */
const docSet=(kind,k,v)=>{if(kind==="estimate"){if(k==="q")esQ=v;else if(k==="cat")esFcat=v;else efErr=v;}else docSt[kind][k]=v;};
const docGet=(kind,k)=>kind==="estimate"?{q:esQ,cat:esFcat,err:efErr}[k]:docSt[kind][k];
const docRender=kind=>kind==="estimate"?renderEst():renderDwg();
Object.keys(DOCK).forEach(kind=>{const inp=$(DOCK[kind].p+"Q");
  inp.addEventListener("input",()=>{docSet(kind,"q",inp.value);docRender(kind);});
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();inp.blur();}if(e.key==="Escape"&&inp.value){inp.value="";docSet(kind,"q","");docRender(kind);}});});
document.addEventListener("click",e=>{const x=e.target.closest("[data-docclr]");if(x){const kind=x.dataset.docclr;$(DOCK[kind].p+"Q").value="";docSet(kind,"q","");docRender(kind);return;}
  const c=e.target.closest("[data-docf]");if(c){const [kind,k]=c.dataset.docf.split(":");docSet(kind,"cat",docGet(kind,"cat")===k?"":k);docRender(kind);}});
document.addEventListener("change",async e=>{const inp=e.target;if(!inp.classList||!inp.classList.contains("espick"))return;
  const kind=DOCK[inp.dataset.kind]?inp.dataset.kind:"estimate",jid=inp.dataset.jid,list=[...inp.files];inp.value="";docSet(kind,"err","");if(!jobs.some(j=>j.id===jid))return;
  const err=m=>{docSet(kind,"err",m);if(kind==="estimate"&&viewing===jid)qe={...qe,jid,esErr:m};};if(kind==="estimate"&&viewing===jid)qe={...qe,jid,esErr:""};
  for(const file of list){if(file.size>MAX_BYTES){err(`"${file.name}"은(는) 50MB가 넘어서 올릴 수 없어요.`);render();continue;}
    await uploadOne(jid,kind,file,"",err);}
  render();});
document.addEventListener("click",e=>{const c=e.target.closest("[data-escat]");if(c){estCat=estCat===c.dataset.escat?"":c.dataset.escat;renderEst();return;}
  const n=e.target.closest("[data-esnew]");if(n){const j=jobs.find(x=>x.id===n.dataset.esnew);if(!$("jobSheet").hidden)closeView();openEst(null,{d:newEstData(j),job_id:j?j.id:""});return;}
  const r=e.target.closest("[data-es]");if(r){const x=ests.find(o=>o.id===r.dataset.es);if(!x)return;if(!$("jobSheet").hidden)closeView();openEst(x);}});
document.addEventListener("keydown",e=>{if(e.key==="Enter"){const r=e.target.closest&&e.target.closest("tr[data-es],tr[data-lib]");if(r)r.click();}
  if(e.key==="Escape"&&!$("estSheet").hidden){e.stopImmediatePropagation();if(!$("esAsk").hidden&&$("esAskNo")){esAsk("");return;}closeEst();}},true);
window.addEventListener("beforeunload",e=>{if(esDirty()){e.preventDefault();e.returnValue="";}});

/* form */
function renderCrewPick(selected){
  $("f-crew").innerHTML=CREW.map((c,n)=>`<label><input type="checkbox" id="f-c${n}" value="${esc(c)}" ${selected.includes(c)?"checked":""}>${esc(c)}</label>`).join("");}
const pickedCrew=()=>[...$("f-crew").querySelectorAll("input:checked")].map(x=>x.value);
/* 날짜별 시공자: 기본 시공자와 다르게 들어가는 날(days), 작업이 없는 날(off) */
let dayPick={days:{},off:new Set()};
const formSpan=()=>{const s=$("f-istart").value;return s?spanDays({start:s,end:$("f-iend").value||s,sat:$("f-sat").checked,sun:$("f-sun").checked}):[]};
const formDays=()=>formSpan().filter(d=>!dayPick.off.has(d));
const formCrewOn=d=>Array.isArray(dayPick.days[d])?dayPick.days[d]:pickedCrew();
const sameSet=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
function renderDayPick(){const span=formSpan(),def=pickedCrew(),names=[...new Set([...CREW,...def,...Object.values(dayPick.days).flat()])];
  const own=Object.keys(dayPick.days).filter(d=>span.includes(d)).length,off=[...dayPick.off].filter(d=>span.includes(d)).length;
  $("f-daysSum").textContent=[own&&`${own}일 바꿈`,off&&`${off}일 쉼`].filter(Boolean).join(" · ");
  $("f-days").innerHTML=!span.length?`<p class="hint" style="margin:0">시공 시작일을 먼저 넣어 주세요.</p>`:span.map(d=>{const o=dayPick.off.has(d),mine=Array.isArray(dayPick.days[d]),list=mine?dayPick.days[d]:def;
    return`<div class="dp-row${o?" off":""}" data-dp="${d}"><div class="dp-date"><span class="d">${fmtW(d)}</span>${o?`<span class="tag wait">쉬는 날</span>`:mine?`<span class="tag soon">바꿈</span>`:`<span class="hint">기본</span>`}</div>
      ${o?"":`<div class="crewpick dp-crew">${names.map(n=>`<label><input type="checkbox" value="${esc(n)}"${list.includes(n)?" checked":""}>${esc(n)}</label>`).join("")||`<span class="hint">명단에 시공자가 없어요.</span>`}</div>`}
      <div class="dp-act"><label class="check"><input type="checkbox" class="dp-off"${o?" checked":""}>쉬는 날</label>${mine&&!o?`<button type="button" class="btn ghost sm dp-reset">기본으로</button>`:""}</div></div>`;}).join("");}
$("f-days").addEventListener("change",e=>{const row=e.target.closest("[data-dp]");if(!row)return;const d=row.dataset.dp;
  if(e.target.classList.contains("dp-off")){if(e.target.checked)dayPick.off.add(d);else dayPick.off.delete(d);}
  else{const picked=[...row.querySelectorAll(".dp-crew input:checked")].map(x=>x.value);if(sameSet(picked,pickedCrew()))delete dayPick.days[d];else dayPick.days[d]=picked;}
  renderDayPick();checkClash();updateMsg();});
$("f-days").addEventListener("click",e=>{const b=e.target.closest(".dp-reset");if(!b)return;delete dayPick.days[b.closest("[data-dp]").dataset.dp];renderDayPick();checkClash();});
/* 고른 시공자가 같은 날 다른 현장(시공·AS)에 잡혀 있으면 알려줌 (날짜별로 바꾼 날도 봄). 저장은 막지 않음 */
function checkClash(){
  const hits={};
  formDays().forEach(d=>formCrewOn(d).forEach(c=>jobs.forEach(o=>{if(editing&&o.id===editing.id)return;
    const busy=(crewOn(o,d).includes(c)&&workDays(o).includes(d))||o.f.as.some(a=>!a.done&&a.crew===c&&a.date===d);
    if(busy)(hits[c+"\u0000"+o.id]??={c,o,ds:[]}).ds.push(d);})));
  const lines=Object.values(hits).map(h=>`<li><b>${esc(h.c)}</b> · ${h.ds.sort().map(fmtW).join(", ")} · ${esc(h.o.name)}</li>`);
  $("f-clash").innerHTML=lines.length?`같은 날 다른 현장에도 잡혀 있어요. 그래도 저장은 돼요.<ul>${lines.join("")}</ul>`:"";
  $("f-clash").hidden=!lines.length;}
/* 시공 색: 새 현장은 날짜가 겹치는 다른 현장과 안 겹치는 색을 자동 선택 */
let colorTouched=false;
const getColor=()=>(document.querySelector('input[name="f-color"]:checked')||{}).value||"orange";
function setColor(c){document.querySelectorAll('input[name="f-color"]').forEach(r=>r.checked=r.value===c);}
function autoColor(){if(colorTouched)return;const mine=formDays();if(!mine.length)return;
  const used=jobs.filter(o=>o!==editing&&workDays(o).some(d=>mine.includes(d))).map(o=>o.i.color);
  setColor(COLORS.find(c=>!used.includes(c))||COLORS[used.length%COLORS.length]);}
["f-istart","f-iend","f-sat","f-sun"].forEach(id=>$(id).addEventListener("change",()=>{autoColor();renderDayPick();checkClash();}));
$("f-crew").addEventListener("change",()=>{renderDayPick();checkClash();});
document.querySelectorAll('input[name="f-color"]').forEach(r=>r.addEventListener("change",()=>{colorTouched=true;}));
let asSeq=0;
function asRow(a={date:"",crew:"",note:"",done:false}){const n=asSeq++;const div=document.createElement("div");div.className="as-row";
  const opts=["",...CREW,...(a.crew&&!CREW.includes(a.crew)?[a.crew]:[])].map(c=>`<option value="${esc(c)}" ${c===a.crew?"selected":""}>${c?esc(c):"담당 미정"}</option>`).join("");
  if(a.cid)div.dataset.cid=a.cid;div.innerHTML=`<label>AS 날짜<input type="date" id="a-d${n}" value="${esc(a.date)}"></label><label>담당<select id="a-c${n}">${opts}</select></label><label class="note">내용<input id="a-n${n}" value="${esc(a.note)}" placeholder="예: 도어 경첩 조정"></label><label class="check"><input type="checkbox" id="a-x${n}" ${a.done?"checked":""}>완료</label><button class="btn del sm" type="button">삭제</button>`;
  div.querySelector("button").onclick=()=>div.remove();$("f-as").appendChild(div);}
let extraSeq=0;
function extraRow(x={date:"",people:1,note:""}){const n=extraSeq++;const div=document.createElement("div");div.className="extra-row";
  div.innerHTML=`<label>날짜<input type="date" id="x-d${n}" value="${esc(x.date)}"></label><label>추가 인원<input type="number" min="1" id="x-p${n}" value="${+x.people||1}"></label><label class="note">사유<input id="x-n${n}" value="${esc(x.note)}" placeholder="예: 도어 재조정"></label><button class="btn del sm" type="button">삭제</button>`;
  div.querySelector("button").onclick=()=>div.remove();$("f-extras").appendChild(div);}

/* 수금 · 원가 입력칸 (관리자) */
let mSeq=0;
const opt=(list,v)=>list.concat(v&&!list.includes(v)?[v]:[]).map(x=>`<option ${x===v?"selected":""}>${esc(x)}</option>`).join("");
function payRow(p){const n=mSeq++;const div=document.createElement("div");div.className="pay-row";
  if(!p){const cur=readMoney(),used=$("mo-pays").children.length,left=planTotal(cur)-cur.pays.reduce((a,x)=>a+x.amount,0);
    p={label:used===0?"계약금":"잔금",amount:used>0&&left>0?left:0,due:"",paid:false,paidOn:""};}
  if(p.auto)div.dataset.auto=p.auto;
  div.innerHTML=`<label>구분<select id="p-l${n}">${opt(PAY_LABELS,p.label)}</select></label><label>금액(원)<input class="won" inputmode="numeric" id="p-a${n}" value="${comma(p.amount)}" placeholder="0"></label><label class="tax">부가세<select class="ptax" id="p-t${n}">${[["","미정"],["inv","계산서"],["cash","현금"]].map(([v,l])=>`<option value="${v}"${(p.tax||"")===v?" selected":""}>${l}</option>`).join("")}</select></label><label><span>받을 날 <small class="hint auto-h"${p.auto&&!p.paid?"":" hidden"}>자동 · ${AUTO_TXT[p.auto]||""}</small></span><input type="date" class="due" id="p-d${n}" value="${esc(p.due)}"></label><label class="check"><input type="checkbox" class="paid" id="p-x${n}" ${p.paid?"checked":""}>입금됨</label><label>입금일<input type="date" class="paidOn" id="p-o${n}" value="${esc(p.paidOn)}"></label><button class="btn del sm" type="button">삭제</button>`;
  div.querySelector("button").onclick=()=>{div.remove();moneySummary();};
  div.querySelector(".paid").onchange=e=>{if(e.target.checked&&!div.querySelector(".paidOn").value)div.querySelector(".paidOn").value=TODAY;moneySummary();};
  div.querySelector(".paidOn").onchange=e=>{if(e.target.value)div.querySelector(".paid").checked=true;moneySummary();};
  const manual=()=>{delete div.dataset.auto;div.querySelector(".auto-h").hidden=true;};
  div.querySelector(".due").addEventListener("change",manual);
  div.querySelector("select").addEventListener("change",()=>{if(div.dataset.auto){manual();div.querySelector(".due").value="";}});
  $("mo-pays").appendChild(div);}
function costRow(x={cat:COST_CATS[0],amount:0,note:"",d:TODAY}){const n=mSeq++;const div=document.createElement("div");div.className="cost-row";
  if(x.got)div.dataset.got=x.got;
  div.innerHTML=`<label>항목<select id="c-c${n}">${opt(COST_CATS,x.cat)}</select></label><label>거래처<input class="vend" id="c-v${n}" list="vendList" value="${esc(x.v||"")}" placeholder="예: OO목재"></label><label>금액(원)<input class="won" inputmode="numeric" id="c-a${n}" value="${comma(x.amount)}" placeholder="0"></label><label class="note">메모<input id="c-n${n}" value="${esc(x.note)}" placeholder="예: 도장 외주, 하드웨어"></label><button class="btn del sm" type="button">삭제</button>
    <div class="cost-more"><label>매입일<input type="date" class="cd" id="c-d${n}" value="${esc(x.d||"")}"></label><label>입고 예정일<input type="date" class="cdue" id="c-e${n}" value="${esc(x.due||"")}"></label><label class="check"><input type="checkbox" class="cgot" id="c-g${n}"${x.got?" checked":""}>입고됨</label><label class="check"><input type="checkbox" class="cpaid" id="c-p${n}"${x.paid?" checked":""}>거래처 지급함</label><label>지급일<input type="date" class="cpaidOn" id="c-o${n}" value="${esc(x.paidOn||"")}"></label></div>`;
  div.querySelector(".del").onclick=()=>{div.remove();moneySummary();};
  const lab=()=>div.classList.toggle("labor",LABOR_CATS.includes(div.querySelector("select").value));lab();div.querySelector("select").addEventListener("change",lab);
  div.querySelector(".cpaid").onchange=e=>{if(e.target.checked&&!div.querySelector(".cpaidOn").value)div.querySelector(".cpaidOn").value=TODAY;};
  div.querySelector(".cpaidOn").onchange=e=>{if(e.target.value)div.querySelector(".cpaid").checked=true;};
  $("mo-costs").appendChild(div);}
function readMoney(){
  return normMoney({contract:{date:$("mo-date").value,amount:toNum($("mo-amount").value),vat:$("mo-vat").checked},
    pays:[...$("mo-pays").children].map(r=>({label:r.querySelector("select").value,amount:toNum(r.querySelector(".won").value),due:r.querySelector(".due").value,paid:r.querySelector(".paid").checked,paidOn:r.querySelector(".paidOn").value,auto:r.dataset.auto||"",tax:r.querySelector(".ptax").value})).filter(p=>p.amount>0||p.due),
    costs:[...$("mo-costs").children].map(r=>{const q=c=>r.querySelector(c);
      return{cat:q("select").value,amount:toNum(q(".won").value),note:q(".note input").value.trim(),v:q(".vend").value,d:q(".cd").value,due:q(".cdue").value,
        got:q(".cgot").checked?(r.dataset.got||TODAY):"",paid:q(".cpaid").checked,paidOn:q(".cpaidOn").value};}).filter(x=>x.amount>0||x.note)});}
function moneySummary(){if(!isAdmin)return;const m=readMoney(),t=billTotal(m),r=received(m),c=costSum(m),p=m.contract.amount-c,old=m.contract.vat;
  const sched=m.pays.reduce((a,x)=>a+x.amount,0),plan=planTotal(m),und=old?0:m.pays.filter(x=>x.paid&&!x.tax).length;
  $("sec-money").classList.toggle("old",old);
  let h=`<span>받을 돈 <b>${won(t)}</b>${t>m.contract.amount?` <small>부가세 ${won(t-m.contract.amount)} 포함</small>`:""}</span><span>받은 돈 <b>${won(r)}</b></span><span>미수금 <b>${won(Math.max(0,t-r))}</b></span>${c?`<span>매입 <b>${won(c)}</b></span><span>이익 <b class="${p<0?"neg":""}">${won(p)}</b> <small>${pct(p,m.contract.amount)}</small></span>`:""}`;
  if(plan&&sched!==plan)h+=`<span class="hint" style="flex-basis:100%">입금 일정 합계가 ${old?"받을 돈":"계약금액"}보다 ${won(Math.abs(plan-sched))} ${sched<plan?"적어요":"많아요"}.${old?"":" (입금 금액은 부가세 뺀 금액으로 적어요)"}</span>`;
  if(und)h+=`<span class="hint" style="flex-basis:100%">받은 입금 ${und}건은 계산서·현금을 아직 안 골랐어요.</span>`;
  $("mo-sum").innerHTML=h;}
function fillMoney(j){if(!isAdmin)return;const m=j?moneyOf(j.id):normMoney();
  $("mo-date").value=m.contract.date;$("mo-amount").value=comma(m.contract.amount);$("mo-vat").checked=m.contract.vat;
  /* '부가세 별도' 칸은 예전에 체크해 둔 현장에서만 보임 (2026-12-30부터 계약금액은 늘 부가세 뺀 금액, 부가세는 입금마다) */
  $("mo-oldBox").hidden=!m.contract.vat;$("mo-oldBox").querySelector("label.check").hidden=false;$("mo-vsplit").hidden=false;$("mo-vsHint").textContent="";
  $("mo-pays").innerHTML="";m.pays.forEach(p=>payRow(p));$("mo-costs").innerHTML="";m.costs.forEach(x=>costRow(x));
  moneySummary();}
$("addPay").onclick=()=>{payRow();moneySummary();};
$("mo-vsplit").onclick=()=>{const cur=readMoney();if(!cur.contract.vat)return;const v=vatSplitVal(cur);
  $("mo-vat").checked=false;$("mo-pays").innerHTML="";v.pays.forEach(p=>payRow(p));
  $("mo-oldBox").querySelector("label.check").hidden=true;$("mo-vsplit").hidden=true;
  $("mo-vsHint").textContent="입금 금액을 부가세 뺀 금액으로 바꾸고 모두 계산서로 골라 뒀어요. 현금으로 받은 건 현금으로 바꾸고 저장을 눌러 주세요.";moneySummary();};
$("addCost").onclick=()=>costRow();
document.addEventListener("input",e=>{const el=e.target;if(el.classList&&el.classList.contains("won")){const n=toNum(el.value);el.value=comma(n);}
  if(el.classList&&el.classList.contains("swon")){const n=toNum(el.value);el.value=(el.value.trim().startsWith("-")?"-":"")+comma(n);}
  if(el.closest&&el.closest("#sec-money"))moneySummary();});
$("sec-money").addEventListener("change",moneySummary);

/* 현장 출입 정보 · 담당자 번호 · 시공자에게 보낼 문자 */
const fmtPhone=v=>v.replace(/\d{9,11}/g,d=>d.length===11?`${d.slice(0,3)}-${d.slice(3,7)}-${d.slice(7)}`:d.startsWith("02")?(d.length===10?`02-${d.slice(2,6)}-${d.slice(6)}`:`02-${d.slice(2,5)}-${d.slice(5)}`):d.length===10?`${d.slice(0,3)}-${d.slice(3,6)}-${d.slice(6)}`:d);
/* 한 번 입력한 담당자 번호는 다른 현장에서 체크만 하면 되게, 모든 현장에서 모아 목록으로 */
let MGRS=[];
function renderMgrPick(selected){
  MGRS=[...new Set([...[...jobs].sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).flatMap(j=>j.i.mgr),...selected,...MGRS])].filter(Boolean);
  $("f-mgr").innerHTML=MGRS.length?MGRS.map((c,n)=>`<label><input type="checkbox" id="f-m${n}" value="${esc(c)}" ${selected.includes(c)?"checked":""}>${esc(c)}</label>`).join("")
    :`<span class="hint">아직 입력한 번호가 없어요. 아래 칸에 넣고 추가를 누르세요.</span>`;}
const pickedMgr=()=>[...$("f-mgr").querySelectorAll("input:checked")].map(x=>x.value);
function addMgr(){const v=fmtPhone($("f-newmgr").value.trim());if(!v)return;
  const sel=pickedMgr();if(!sel.includes(v))sel.push(v);MGRS=[v,...MGRS.filter(x=>x!==v)];renderMgrPick(sel);$("f-newmgr").value="";updateMsg();}
$("addMgr").onclick=addMgr;
$("f-newmgr").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addMgr();}});
const dKo=d=>`${+d.slice(5,7)}월 ${+d.slice(8)}일(${WD[dow(d)]})`;
function workText(j){const wd=workDays(j);if(!wd.length)return"";if(wd.length===1)return dKo(wd[0]);
  const skip=new Set(),off=[];for(let d=wd[0];d<=wd[wd.length-1];d=addDays(d,1))if(!wd.includes(d)){if(dow(d)%6===0)skip.add(WD[dow(d)]);else off.push(d);}
  const notes=[skip.size&&`${[..."토일"].filter(x=>skip.has(x)).join("·")} 제외`,off.length&&`${off.map(d=>`${+d.slice(5,7)}/${+d.slice(8)}`).join("·")} 쉼`].filter(Boolean);
  return`${dKo(wd[0])} ~ ${dKo(wd[wd.length-1])}`+(notes.length?` (${notes.join(", ")}, 작업 ${wd.length}일)`:"");}
const msgText=o=>`[네스트퍼니처 현장 주소]\n\n시공일 : ${o.when}\n현장 주소 : ${o.addr}\n공동현관 비밀번호 : ${o.gate}\n세대현관 비밀번호 : ${o.door}\n현장 담당자 전화번호 : ${o.mgr}`;
const jobMsg=j=>msgText({when:workText(j),addr:j.addr,gate:j.i.gate,door:j.i.door,mgr:j.i.mgr.join(", ")});
const formMsg=()=>msgText({when:workText({i:{start:$("f-istart").value,end:$("f-iend").value||$("f-istart").value,sat:$("f-sat").checked,sun:$("f-sun").checked,off:[...dayPick.off]}}),
  addr:$("f-addr").value.trim(),gate:$("f-gate").value.trim(),door:$("f-door").value.trim(),mgr:pickedMgr().join(", ")});
function updateMsg(){$("f-msg").textContent=formMsg();}
["f-addr","f-gate","f-door","f-istart","f-iend","f-sat","f-sun"].forEach(id=>{$(id).addEventListener("input",updateMsg);$(id).addEventListener("change",updateMsg);});
$("f-mgr").addEventListener("change",updateMsg);
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true;}catch(e){}
  const ta=document.createElement("textarea");ta.value=t;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);let ok=false;try{ok=document.execCommand("copy");}catch(e){}ta.remove();return ok;}
function flash(btn,text,good){if(!btn.dataset.label)btn.dataset.label=btn.textContent;btn.textContent=text;btn.classList.toggle("copied",good);
  clearTimeout(btn._t);btn._t=setTimeout(()=>{btn.textContent=btn.dataset.label;btn.classList.remove("copied");},1600);}
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-cp],[data-cpt],[data-msg],[data-clmsg],#copyMsg");if(!b)return;
  let t="";
  if(b.id==="copyMsg")t=formMsg();
  else if(b.dataset.cpt!==undefined)t=b.dataset.cpt;
  else if(b.dataset.clmsg){const j=jobs.find(x=>x.id===b.dataset.clmsg),c=clOf(b.dataset.clmsg);if(j&&c)t=clMsg(j,c);}
  else if(b.dataset.msg){const j=jobs.find(x=>x.id===b.dataset.msg);if(j)t=jobMsg(j);}
  else t=b.dataset.cp==="f-mgr"?pickedMgr().join(", "):$(b.dataset.cp).value.trim();
  if(!t){flash(b,"비어 있어요",false);return;}
  flash(b,await copyText(t)?"복사됨":"복사 안 됨",true);});

function openForm(j){editing=j||null;dayPick={days:JSON.parse(JSON.stringify((j&&j.i.days)||{})),off:new Set((j&&j.i.off)||[])};$("formTitle").textContent=j?`${j.name} 수정`:"새 현장 등록";$("delBtn").hidden=!j;$("f-err").hidden=true;$("delConfirm").hidden=true;
  const v=j||norm("",{});
  $("f-name").value=v.name;$("f-co").value=v.i.co;$("f-tel").value=v.i.tel;$("f-item").value=v.item;$("f-addr").value=v.addr;
  $("f-gate").value=v.i.gate;$("f-door").value=v.i.door;$("f-newmgr").value="";renderMgrPick(v.i.mgr);
  $("f-mdate").value=v.m.date;$("f-mtime").value=v.m.time||"";$("f-mdone").checked=v.m.done;
  const fl=v.i.fl;$("f-dwby").value=fl.dw.by;$("f-dwdue").value=fl.dw.due;$("f-dwok").value=fl.dw.ok;$("f-prhow").value=fl.pr.how;$("f-prout").value=fl.pr.out;$("f-prdue").value=fl.pr.due;$("f-prok").value=fl.pr.ok;
  $("dwByList").innerHTML=[...new Set(jobs.map(x=>x.i.fl.dw.by).filter(Boolean))].map(n=>`<option value="${esc(n)}">`).join("");$("f-istart").value=v.i.start;$("f-iend").value=v.i.end;$("f-sat").checked=v.i.sat;$("f-sun").checked=v.i.sun;
  setColor(v.i.color||"orange");colorTouched=!!(j&&j.i.start);
  [...v.i.crew,...Object.values(v.i.days||{}).flat()].forEach(c=>{if(c&&!CREW.includes(c))CREW.push(c)});renderCrewPick(v.i.crew);$("f-newcrew").value="";
  renderDayPick();$("f-daysBox").open=dayCustom(v);checkClash();prForm();
  $("f-fdone").checked=v.f.done;$("f-extras").innerHTML="";v.f.extra.forEach(extraRow);
  $("f-as").innerHTML="";v.f.as.forEach(asRow);
  $("ph-stage").value=guessStage(v);
  $("f-apps").innerHTML="";v.i.apps.forEach(appRow);$("f-chk").value=v.i.chk.join("\n");
  pending=[];renderFiles();renderPhotos();renderCl();fillMoney(j);updateMsg();
  $("form").hidden=false;$("form").scrollIntoView({behavior:"smooth",block:"start"});
  // 새 현장을 PC에서 만들 때만 이름 칸에 커서 (휴대폰은 키패드가 화면을 가려서 안 함)
  if(!j&&matchMedia("(pointer:fine)").matches)$("f-name").focus({preventScroll:true});}
const showErr=m=>{$("f-err").textContent=m;$("f-err").hidden=false};
/* 수정 화면의 도면 · 생산: 외주일 때만 외주처, 납기가 시공 시작보다 늦으면 경고 */
function prForm(){const how=$("f-prhow").value,due=$("f-prdue").value,s=$("f-istart").value,late=!$("f-prok").value&&due&&s&&due>s;
  $("f-prout-l").hidden=!(how==="out"||how==="both");
  $("f-prwarn").hidden=!late;if(late)$("f-prwarn").textContent=`납기(${fmt(due)})가 시공 시작일(${fmt(s)})보다 늦어요. 납기나 시공일을 다시 확인해 주세요.`;}
["f-prhow","f-prdue","f-prok","f-istart"].forEach(id=>$(id).addEventListener("change",prForm));
$("addExtra").onclick=()=>extraRow();
$("addAs").onclick=()=>asRow();
$("addBtn").onclick=()=>openQuick();
/* 빠른 등록: 새 문의는 고객명·전화·주소·실측일만 받아 바로 저장. 나머지는 '자세히 입력'(전체 입력 화면)이나 나중에 수정에서 */
let quickFrom=null;
function openQuick(){["qa-name","qa-co","qa-tel","qa-addr","qa-mdate","qa-mtime"].forEach(id=>$(id).value="");$("qa-err").hidden=true;$("qa-dup").hidden=true;
  quickFrom=document.activeElement;$("quickSheet").hidden=false;document.body.style.overflow="hidden";$("qa-name").focus();}
function closeQuick(){$("quickSheet").hidden=true;if($("jobSheet").hidden)document.body.style.overflow="";if(quickFrom&&quickFrom.isConnected&&quickFrom.focus)quickFrom.focus({preventScroll:true});quickFrom=null;}
function quickDup(){const n=telNum($("qa-tel").value),same=n?jobs.filter(j=>telNum(j.i.tel)===n):[];
  $("qa-dup").innerHTML=same.length?`같은 전화번호로 등록된 현장이 있어요: ${same.map(j=>`<b>${esc(j.name)}</b>${j.item?` (${esc(j.item)})`:""}`).join(", ")}`:"";$("qa-dup").hidden=!same.length;}
$("quickClose").onclick=closeQuick;
$("quickSheet").addEventListener("click",e=>{if(e.target===$("quickSheet"))closeQuick();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("quickSheet").hidden)closeQuick();});
$("qa-tel").addEventListener("input",quickDup);
["qa-tel","f-tel"].forEach(id=>$(id).addEventListener("change",()=>{$(id).value=fmtTel($(id).value);if(id==="qa-tel")quickDup();}));
$("qa-more").onclick=()=>{const v={name:$("qa-name").value.trim(),co:$("qa-co").value.trim(),tel:fmtTel($("qa-tel").value),addr:$("qa-addr").value.trim(),mdate:$("qa-mdate").value,mtime:$("qa-mtime").value};
  closeQuick();tab("board");openForm(null);$("f-name").value=v.name;$("f-co").value=v.co;$("f-tel").value=v.tel;$("f-addr").value=v.addr;$("f-mdate").value=v.mdate;$("f-mtime").value=v.mtime;updateMsg();};
$("quickForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("qa-name").value.trim();
  if(!name){$("qa-err").textContent="고객명을 넣어 주세요.";$("qa-err").hidden=false;$("qa-name").focus();return;}
  const data={name,item:"",addr:$("qa-addr").value.trim(),m:{date:$("qa-mdate").value,time:$("qa-mdate").value?okTime($("qa-mtime").value):"",done:false},i:{start:"",end:"",crew:[],tel:fmtTel($("qa-tel").value),...($("qa-co").value.trim()?{co:$("qa-co").value.trim().slice(0,40)}:{})},f:{done:false,extra:[],as:[]},updated_at:new Date().toISOString()};
  $("qa-save").disabled=true;$("qa-err").hidden=true;
  const {data:rows,error}=await sb.from("jobs").insert(data).select();$("qa-save").disabled=false;
  if(error||!rows||!rows[0]){$("qa-err").textContent="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";$("qa-err").hidden=false;return;}
  const j=norm(rows[0].id,rows[0]);jobs=jobs.filter(x=>x.id!==j.id);jobs.push(j);closeQuick();tab("board");render();openView(j);});
$("cancelBtn").onclick=()=>{$("form").hidden=true};
$("addCrew").onclick=async()=>{const nm=$("f-newcrew").value.trim();if(!nm)return;
  const sel=pickedCrew();if(!CREW.includes(nm))CREW.push(nm);sel.push(nm);renderCrewPick(sel);$("f-newcrew").value="";renderDayPick();checkClash();
  try{await sb.from("crew").upsert({name:nm})}catch(e){}};
$("delBtn").onclick=()=>{$("delConfirm").hidden=false};
$("delNo").onclick=()=>{$("delConfirm").hidden=true};
$("delYes").onclick=async()=>{const j=editing;if(!j)return;
  try{const paths=filesOf(j.id).flatMap(f=>[f.path,f.thumb]).filter(Boolean);
    if(paths.length){const {error:se}=await sb.storage.from(BUCKET).remove(paths);if(se)throw se;}
    const {error}=await sb.from("jobs").delete().eq("id",j.id);if(error)throw error;
    files=files.filter(f=>f.job_id!==j.id);delete money[j.id];jobs=jobs.filter(x=>x!==j);render();$("form").hidden=true;}
  catch(e){showErr("삭제하지 못했어요. 잠시 후 다시 눌러 주세요.")}};
$("saveBtn").onclick=async()=>{const name=$("f-name").value.trim();
  if(!name)return showErr("고객명을 입력해 주세요.");
  const s=$("f-istart").value,e=$("f-iend").value;
  if(s&&e&&e<s)return showErr("시공 종료일이 시작일보다 빠릅니다.");
  const sat=$("f-sat").checked,sun=$("f-sun").checked;
  if($("f-newmgr").value.trim())addMgr();
  const span=s?spanDays({start:s,end:e||s,sat,sun}):[],crew=pickedCrew();
  if(s&&!span.length)return showErr("고른 기간이 모두 주말이에요. 토·일 작업을 체크하거나 날짜를 바꿔 주세요.");
  const days={};span.forEach(d=>{const x=dayPick.days[d];if(Array.isArray(x)&&!sameSet(x,crew))days[d]=x;});
  const off=span.filter(d=>dayPick.off.has(d));
  if(span.length&&off.length===span.length)return showErr("모든 날이 '쉬는 날'이에요. 작업하는 날을 하루 이상 남겨 주세요.");
  const extra=[...$("f-extras").children].map(r=>{const [d,p,n]=r.querySelectorAll("input");return{date:d.value,people:+p.value||0,note:n.value.trim()}}).filter(x=>x.date&&x.people>0);
  const as=[...$("f-as").children].map(r=>({date:r.querySelector("input[type=date]").value,crew:r.querySelector("select").value,note:r.querySelector(".note input").value.trim(),done:r.querySelector("input[type=checkbox]").checked,...(r.dataset.cid?{cid:r.dataset.cid}:{})})).filter(a=>a.date||a.note);
  const data={name,item:$("f-item").value.trim(),addr:$("f-addr").value.trim(),
    m:{date:$("f-mdate").value,time:$("f-mdate").value?okTime($("f-mtime").value):"",done:$("f-mdone").checked},i:{start:s,end:e||s,crew,days,off,sat,sun,color:getColor(),tel:fmtTel($("f-tel").value),co:$("f-co").value.trim().slice(0,40),gate:$("f-gate").value.trim(),door:$("f-door").value.trim(),mgr:pickedMgr(),
      apps:readApps(),chk:$("f-chk").value.split("\n").map(x=>x.trim()).filter(Boolean),
      fl:{ct:editing?editing.i.fl.ct:"",dw:{by:$("f-dwby").value.trim(),due:$("f-dwdue").value,ok:$("f-dwok").value},pr:{how:$("f-prhow").value,out:$("f-prout").value.trim(),due:$("f-prdue").value,ok:$("f-prok").value}}},
    f:{...(editing&&!(editing.f.done&&!$("f-fdone").checked)?{closed:editing.f.closed,closedBy:editing.f.closedBy}:{}),done:$("f-fdone").checked,extra,as,asc:editing?(jobs.find(x=>x.id===editing.id)||editing).f.asc:[]},updated_at:new Date().toISOString()};
  let mo=isAdmin?readMoney():null;
  if(mo&&billTotal(mo)>0)data.i.fl.ct=mo.contract.date||data.i.fl.ct||TODAY;
  $("saveBtn").disabled=true;$("f-err").hidden=true;
  try{
    const q=editing?sb.from("jobs").update(data).eq("id",editing.id).select():sb.from("jobs").insert(data).select();
    const {data:rows,error}=await q;if(error)throw error;
    const row=rows&&rows[0];
    if(row){jobs=jobs.filter(x=>x.id!==row.id);jobs.push(norm(row.id,row));editing=jobs.find(x=>x.id===row.id);$("formTitle").textContent=`${editing.name} 수정`;$("delBtn").hidden=false;}
    if(row&&mo){const fd=fillDues(editing,mo);if(fd)mo=fd;}
    if(row&&mo&&(hasMoney(mo)||money[row.id])){
      const {error:me}=await sb.from("job_money").upsert({job_id:row.id,data:mo,updated_at:new Date().toISOString()});
      if(me){render();showErr("현장은 저장됐는데 수금·매입을 저장하지 못했어요. 저장을 한 번 더 눌러 주세요.");return;}
      money[row.id]=mo;fillMoney(editing);}
    render();
    // 처음 보는 가전 모델과 '붙여서 설치' 묶음은 시방서 찾기 시작 (기다리지 않음)
    if(row&&editing.i.apps.some(a=>NEST_CL.modelKey(a.model).length>=3))findSpecs({job:row.id},[...new Set(editing.i.apps.map(a=>NEST_CL.modelKey(a.model)).filter(k=>k.length>=3&&!specLib[k]))]);
    if(row)await dropOrphanSpecs(editing);
    if(row&&pending.length){
      $("saveBtn").textContent="파일 올리는 중…";
      const queue=pending;pending=[];renderFiles();renderPhotos();
      const appIds=new Set(editing.i.apps.map(a=>a.id));
      for(const p of queue){if(p.kind==="photo")await uploadPhoto(row.id,p.file,p.stage);
        else if(p.kind!=="spec"||appIds.has(p.stage))await uploadOne(row.id,p.kind,p.file,p.stage);}
      if(!$("f-err").hidden)return;
    }
    $("form").hidden=true;
  }catch(err){showErr("저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.")}
  finally{$("saveBtn").disabled=false;$("saveBtn").textContent="저장"}};
document.addEventListener("click",e=>{const c=e.target.closest("[data-cat]");if(c){boardCat=boardCat===c.dataset.cat?"":c.dataset.cat;if(curTab!=="board")tab("board");render();return;}
  const t=e.target.closest("[data-tab]");if(t){tab(t.dataset.tab);return;}
  if(e.target.closest("[data-pq],[data-pqu],[data-tax],.pday"))return;
  const r=e.target.closest("[data-j]");if(r){const j=jobs.find(x=>x.id===r.dataset.j);if(j)openView(j,r.dataset.mode);}});
document.addEventListener("keydown",e=>{if(e.key==="Enter"){if(e.target.closest&&e.target.closest("button,input,label.pday"))return;const r=e.target.closest&&e.target.closest("tr[data-j],li[data-j]");if(r){const j=jobs.find(x=>x.id===r.dataset.j);if(j)openView(j);}}});
/* 오늘 할 일 (홈): 앱을 열면 먼저 보이는 화면. 오늘·내일·앞으로 7일 일정, 확인할 일 */
const locDay=ts=>{const d=new Date(ts);return isNaN(d)?"":`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
const jBtn=j=>`<button type="button" class="linkish" data-j="${esc(j.id)}">${esc(j.name)}</button>`;
const dayLabel=ds=>`${+ds.slice(5,7)}월 ${+ds.slice(8)}일 (${WD[dow(ds)]})`;
const homeOrder={i:0,m:1,a:2,x:3};
function homeItem(x,ds){const j=x.j;
  if(x.t==="i"){const wd=workDays(j),k=wd.indexOf(ds)+1,cr=crewOn(j,ds);
    return`<li><i class="dot k ${kc(j)}"></i><div><span class="hm-k">시공</span> ${jBtn(j)}<div class="dmeta">${cr.length?`<span>${esc(cr.join(", "))}</span>`:`<span class="tag late">시공자 미배정</span>`}<span class="hint">${wd.length>1?`${wd.length}일 중 ${k}일째`:"하루 작업"}</span></div></div></li>`;}
  if(x.t==="m")return`<li><i class="dot" style="background:var(--c-measure)"></i><div><span class="hm-k">실측${j.m.time?` <b class="d">${j.m.time}</b>`:""}</span> ${jBtn(j)}<div class="dmeta">${sub(j)?`<span class="hint">${sub(j)}</span>`:""}${j.m.done?`<span class="tag ok">완료</span>`:""}</div></div></li>`;
  if(x.t==="a")return`<li><i class="dot" style="background:var(--c-as)"></i><div><span class="hm-k">AS</span> ${jBtn(j)}<div class="dmeta"><span>담당 ${esc(x.a.crew||"미정")}</span>${x.a.note?`<span class="hint">${esc(x.a.note)}</span>`:""}${x.a.done?`<span class="tag ok">완료</span>`:""}</div></div></li>`;
  return`<li><i class="dot ring ${kc(j)}"></i><div><span class="hm-k">추가 투입</span> ${jBtn(j)}<div class="dmeta"><span>+${+x.x.people}명</span>${x.x.note?`<span class="hint">${esc(x.x.note)}</span>`:""}</div></div></li>`;}
const homeDay=ds=>dayItems(ds).sort((a,b)=>homeOrder[a.t]-homeOrder[b.t]);
function homeAlerts(){const A=[],live=jobs.filter(j=>!ended(j)),it=(j,more,mode)=>`<span>${mode?jBtn(j).replace("<button ",`<button data-mode="${mode}" `):jBtn(j)}${more?` <span class="hint">${more}</span>`:""}</span>`;
  const add=(tone,title,list,unit,go,done)=>{if(list.length||(done&&done.length))A.push({tone,title,list,unit,go,done});};
  const wk=addDays(TODAY,7);
  add("late","시공자 미배정 (7일 안)",live.filter(noCrewSoon).map(j=>it(j,noCrewDays(j).filter(d=>d>=TODAY&&d<=wk).map(fmt).join(", "))),"곳");
  add("late","시공자 겹침",clashList(TODAY,addDays(TODAY,60)).sort((a,b)=>a.d.localeCompare(b.d)).map(c=>`<span><button type="button" class="linkish" data-day="${c.d}">${esc(c.n)} ${fmt(c.d)}</button></span>`),"건",["crew","시공자별 보기"]);
  const fs=flowStage;
  add("late","납기 지남, 생산 완료 체크 안 함",live.filter(j=>fs(j)==="prd"&&j.i.fl.pr.due&&j.i.fl.pr.due<TODAY).map(j=>it(j,`납기 ${fmt(j.i.fl.pr.due)}`)),"곳");
  add("late","시공 7일 안, 생산 완료 전",live.filter(j=>["dwg","prd"].includes(fs(j))&&j.i.start&&j.i.start<=wk).map(j=>it(j,`시공 ${fmt(j.i.start)} · 지금 ${FLOW_NAME[fs(j)]}`)),"곳");
  add("late","납기가 시공 시작보다 늦음",live.filter(prLate).map(j=>it(j,`납기 ${fmt(j.i.fl.pr.due)} · 시공 ${fmt(j.i.start)}`)),"곳");
  if(isAdmin)add("late","입금 지연",jobs.flatMap(j=>{const m=moneyOf(j.id);return overdue(m).map(p=>({j,p,n:m.pays.indexOf(p)}));}).sort((a,b)=>a.p.due.localeCompare(b.p.due))
    .map(x=>`<span class="pq-al">${jBtn(x.j).replace("<button ",`<button data-mode="money" `)} <span class="hint">${esc(x.p.label)} ${won(payIn(moneyOf(x.j.id),x.p))} · ${dayDiff(x.p.due,TODAY)}일 지남</span><button type="button" class="btn ghost sm pq-btn" data-pq="one" data-jid="${esc(x.j.id)}" data-n="${x.n}">입금 확인</button></span>`),"건",["pay","고객 수금 보기"],
    pq.filter(q=>q.kind==="one"&&q.from==="home").map(q=>{const j=jobs.find(y=>y.id===q.jid);return j?`<span class="pq-al pq-row"><b>${esc(j.name)}</b> ${pqDone(q,`${esc(q.label)} ${won(pqAmt(q))} 입금 확인`)}</span>`:"";}));
  if(isAdmin){const cw=costList().filter(o=>gotWait(o.x)),lbl=o=>`${o.x.v?esc(o.x.v):esc(o.x.cat)}${o.x.note?` ${esc(o.x.note)}`:""}`;
    add("late","입고 예정일 지남 (입고 확인 안 함)",cw.filter(o=>o.x.due<TODAY).sort((a,b)=>a.x.due.localeCompare(b.x.due)).map(o=>it(o.j,`${lbl(o)} · 예정 ${fmt(o.x.due)}`,"money")),"건",["vend","거래처 정산 보기"]);
    add("late","입고 예정이 시공 시작보다 늦음",cw.filter(o=>o.x.due>=TODAY&&o.j.i.start&&o.j.i.start>=TODAY&&o.x.due>o.j.i.start).map(o=>it(o.j,`${lbl(o)} · 입고 ${fmt(o.x.due)} · 시공 ${fmt(o.j.i.start)}`,"money")),"건",["vend","거래처 정산 보기"]);}
  add("late","체크리스트 문제 (조치 전)",jobs.filter(j=>clNeeds(j)==="bad").map(j=>it(j,`문제 ${clSum(j).bad.length}개`)),"곳");
  asAlerts(add);
  add("late","AS 날짜 지남 (완료 체크 안 함)",jobs.flatMap(j=>asOpen(j).filter(a=>a.date&&a.date<TODAY).map(a=>it(j,`${fmt(a.date)}${a.crew?` · ${esc(a.crew)}`:""}`))),"건");
  add("soon","도면 확정 목표일 지남",live.filter(j=>fs(j)==="dwg"&&j.i.fl.dw.due&&j.i.fl.dw.due<TODAY).map(j=>it(j,`${fmt(j.i.fl.dw.due)}${j.i.fl.dw.by?` · ${esc(j.i.fl.dw.by)}`:""}`)),"곳");
  add("soon","체크리스트 미제출",jobs.filter(j=>clNeeds(j)==="late").map(j=>it(j,`시공 끝 ${fmt(lastWork(j))}`)),"곳");
  add("soon","실측 완료 체크 안 함",live.filter(j=>j.m.date&&j.m.date<TODAY&&!j.m.done).map(j=>it(j,fmt(j.m.date))),"곳");
  add("soon","시공 끝, 마감 완료 체크 안 함",live.filter(j=>!j.f.done&&lastWork(j)&&lastWork(j)<TODAY).map(j=>it(j,`시공 끝 ${fmt(lastWork(j))}`)),"곳");
  if(isAdmin&&pay08&&Object.keys(wage.rates.day).length){const pm=addDays(TODAY.slice(0,8)+"01",-1),m=+pm.slice(5,7),w=wageMonth(+pm.slice(0,4),m);
    add("soon",`${m}월 시공자 정산 지급 전`,w.people.filter(p=>!p.paid&&(p.days||p.as)).map(p=>`<span>${esc(p.n)} <span class="hint">${p.total==null?"일당 미입력":won(p.total)}</span></span>`),"명",[`wage:${pm.slice(0,7)}`,"시공자 정산 보기"]);}
  if(isAdmin){const m1=TODAY.slice(0,8)+"01",by={};costList().filter(o=>isVend(o.x)&&!o.x.paid&&o.x.d&&o.x.d<m1).forEach(o=>{by[o.x.v]=(by[o.x.v]||0)+o.x.amount;});
    add("soon","지난달까지 거래처 매입 지급 전",Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<span>${esc(n)} <span class="hint">${won(v)}</span></span>`),"곳",["vend","거래처 정산 보기"]);}
  if(isAdmin&&bank12){const nw=bankTx.filter(t=>t.status==="new");
    add("soon","통장 거래 분류 안 함",nw.map(t=>`<span>${fmt(t.day)} ${esc(txWho(t)||"내용 없음")} <span class="hint">${t.dir==="in"?"+":"−"}${won(t.amount)}</span></span>`),"건",["bank","통장 내역 보기"]);}
  add("wait","실측일·시공일 없는 현장",live.filter(j=>!j.m.date&&!j.i.start).map(j=>it(j)),"곳");
  if(isAdmin&&upd13)add("soon","새 로그인 계정 · 쓰임 정하기 (정하기 전엔 못 들어옴)",acctNew().map(a=>`<span><button type="button" class="linkish" data-acopen>${esc(a.name||a.email)}</button></span>`),"개");
  return A;}
/* 칸 숫자 글자 폭(글자 크기 배수): 휴대폰에서 10억 넘는 금액도 한 줄에 들어가게 칸 폭에 맞춰 글자를 줄임(index.html .hm-tiles .tile b) */
const tileEm=v=>([...String(v)].reduce((a,c)=>a+(/\d/.test(c)?.6:c===","?.3:1.05),0)+.4).toFixed(2);
function renderHome(){if(!loaded)return;
  const tmr=addDays(TODAY,1),none=t=>`<li class="none">${t}</li>`;
  $("hmDate").textContent=dayLabel(TODAY);
  const run=jobs.filter(j=>jobStage(j)==="run").length,wait=jobs.filter(j=>jobStage(j)==="wait").length,wk=jobs.filter(j=>!ended(j)&&thisWeek(j)).length;
  const tile=(go,label,v,more)=>`<button type="button" class="tile" data-go="${go}"><small>${label}</small><b style="--n:${tileEm(v)}">${v}</b>${more?`<small>${more}</small>`:""}</button>`;
  let tiles=tile("board:run","진행중인 현장",`${run}곳`)+tile("cal","7일 안 시공",`${wk}곳`);
  /* 한눈에 보기 (2026-12-29 사장님 요청 "진행중인현장 7일안 시공 현재 달 매출 현재 연 매출"): 매출 = 03 손익·매출 탭과 같은 계산(revTot: 직접 적은 매출 + 현장 계약금액, 시공 시작 달 기준, 부가세 뺀 금액). 돈 카드는 관리자만 */
  if(isAdmin){const ym=curYM(),y=ym.slice(0,4),D=revDir(),card=(go,label,yms)=>tile(`rev:${go}`,label,won(revTot(yms,jobs,D)),"부가세 뺀 금액");
    tiles+=card(ym,`${+ym.slice(5)}월 매출`,[ym])+card(y,`${y}년 매출`,yearMonths(+y));}
  else tiles+=tile("board:wait","대기중인 현장",`${wait}곳`);
  $("hmTiles").innerHTML=tiles;
  const t0=homeDay(TODAY),t1=homeDay(tmr);
  $("hmTodayH").innerHTML=`<button type="button" class="linkish" data-day="${TODAY}">오늘 일정</button> <span class="hint">${dayLabel(TODAY)} · ${t0.length}건</span>`;
  $("hmToday").innerHTML=t0.length?t0.map(x=>homeItem(x,TODAY)).join(""):none("오늘은 잡힌 일정이 없어요.");
  $("hmTmrH").innerHTML=`<button type="button" class="linkish" data-day="${tmr}">내일 일정</button> <span class="hint">${dayLabel(tmr)} · ${t1.length}건</span>`;
  $("hmTmr").innerHTML=t1.length?t1.map(x=>homeItem(x,tmr)).join(""):none("내일은 잡힌 일정이 없어요.");
  const week=[];for(let k=2;k<=7;k++){const ds=addDays(TODAY,k),its=homeDay(ds);if(!its.length)continue;
    const by=(t,l)=>{const n=[...new Set(its.filter(x=>x.t===t).map(x=>short(x.j)+(t==="m"?mT(x.j):"")))];return n.length?`<span class="hm-k">${l}</span> ${n.join(", ")}`:"";};
    week.push(`<li data-day="${ds}" role="button" tabindex="0"><span class="d">${fmtW(ds)}</span><span>${[by("i","시공"),by("m","실측"),by("a","AS"),by("x","추가 투입")].filter(Boolean).join(" · ")}</span></li>`);}
  $("hmWeek").innerHTML=week.join("")||none("모레부터 7일 동안 잡힌 일정이 없어요.");
  const al=homeAlerts(),red=al.filter(a=>a.tone==="late").reduce((n,a)=>n+a.list.length,0);
  $("hmSum").textContent=`오늘 일정 ${t0.length}건`+(red?` · 급한 일 ${red}건`:al.length?" · 급한 일 없음":" · 확인할 일 없음");
  $("hmAlerts").innerHTML=(pqErr&&curTab==="home"?`<p class="err">${pqErr}</p>`:"")+(al.length?al.map(a=>`<div class="hm-al ${a.tone}"><div class="hm-al-h"><b>${a.title}</b>${a.unit&&a.list.length?`<span class="n">${a.list.length}${a.unit}</span>`:""}${a.go?`<button type="button" class="btn ghost sm" data-go="${a.go[0]}">${a.go[1]}</button>`:""}</div><div class="hm-al-b">${a.list.slice(0,8).join("")}${a.list.length>8?`<span class="hint">외 ${a.list.length-8}${a.unit}</span>`:""}${(a.done||[]).join("")}</div></div>`).join("")
    :`<p class="hm-none">지금 확인할 일이 없어요.</p>`);
  renderTodo();
  $("homeBadge").textContent=red>99?"99+":String(red);$("homeBadge").hidden=!red;$("nav-home").setAttribute("aria-label",red?`경영 대시보드, 급한 일 ${red}건`:"경영 대시보드");if(curTab==="home")pgHead();}
document.addEventListener("click",e=>{const g=e.target.closest("[data-go]");if(!g)return;const [v,arg]=g.dataset.go.split(":");
  if(v==="wage"&&arg){wgY=+arg.slice(0,4);wgM=+arg.slice(5,7);}
  if(v==="board"){boardCat=arg||"";}
  if(v==="rev"&&arg){salesY=+arg.slice(0,4);salesM=arg.length>4?+arg.slice(5,7):0;if(isAdmin)renderSales();}
  tab(v);if(v==="board")render();if(v==="wage")renderWage();window.scrollTo({top:0});});

/* 메뉴 (2026-12 클린 앱): 큰 분류 = 01 경영 대시보드 · 02 현장 관리 · 03 매출 · 매입 · 04 수금 · 지급 · 05 자료 보관. 세부 화면은 화면 위 탭.
   03 매출 · 매입 = 매출 · 매입 · 시공비 · 회사 지출(고정비) · 잡비 · 손익 (2026-12-22 사장님 요청으로 여섯 개).
   분류마다 마지막에 본 탭을 기억함. 관리자가 아니면 01 · 02만. 진행 흐름 · 시공자별 탭은 2026-12-07에 뺌(단계는 현장 보기 · 오늘 할 일에 그대로) */
const GROUPS={home:["home"],site:["cal","board","as"],fin:["rev","buy","lab","exp","jap","sales"],money:["pay","wage","vend","bank"],docs:["dwg","est"]};
const GROUP_NAME={home:"01 경영 대시보드",site:"02 현장 관리",fin:"03 매출 · 매입",money:"04 수금 · 지급",docs:"05 자료 보관"};
const VIEW_TITLE={home:"오늘 할 일",board:"현장 목록",cal:"달력",as:"AS",dwg:"현장별 도면",est:"현장별 견적서",pay:"고객 수금",wage:"시공자 정산",vend:"거래처 정산",rev:"업체별 매출",buy:"매입",lab:"시공비",exp:"회사 지출 · 고정비",jap:"잡비",sales:"손익",bank:"통장 내역"};
const STAFF_VIEWS=["home","board","cal","as","dwg"];
const VIEWS=Object.values(GROUPS).flat(),ADMIN_VIEWS=VIEWS.filter(v=>!STAFF_VIEWS.includes(v));
const groupOf=v=>Object.keys(GROUPS).find(g=>GROUPS[g].includes(v));
let lastSub={};try{lastSub=JSON.parse(localStorage.getItem("nest-sub")||"{}")||{}}catch(e){}
function tab(which){if(crewAs||acctWait()){showMine();return;}$("view-mine").hidden=true;
  if(!VIEWS.includes(which)||(!isAdmin&&ADMIN_VIEWS.includes(which)))which="board";if(which!==curTab&&(pq.length||pqErr||pqTax.size)){pq=[];pqErr="";pqTax.clear();if(loaded)setTimeout(render,0);}curTab=which;
  const g=groupOf(which);lastSub[g]=which;
  VIEWS.forEach(v=>{$("tab-"+v).setAttribute("aria-selected",v===which);$("view-"+v).hidden=v!==which;});
  Object.keys(GROUPS).forEach(k=>{$("sub-"+k).hidden=k!==g;if(k===g)$("nav-"+k).setAttribute("aria-current","page");else $("nav-"+k).removeAttribute("aria-current");});
  $("app").dataset.g=g;$("app").dataset.v=which;$("gnav").hidden=false;document.body.classList.add("gnav-on");
  $("pgTitle").textContent=VIEW_TITLE[which]||"";pgHead();closeSide();
  if(which==="as")renderAs();
  if(which==="est"&&isAdmin)renderEst();
  if(which==="dwg")renderDwg();
  if(which==="bank"&&isAdmin){renderBank();bankStatus();}
  if(which==="home")renderHome();
  try{localStorage.setItem("nest-sub",JSON.stringify(lastSub));sessionStorage.setItem("nest-cur",which)}catch(e){}}
VIEWS.forEach(v=>$("tab-"+v).onclick=()=>tab(v));
/* 화면 제목 위 작은 분류 이름 · 휴대폰 위 막대의 분류 이름 */
function pgHead(){const g=$("app").dataset.g,n=GROUP_NAME[g]||"";
  $("pgCat").textContent=g==="home"&&typeof TODAY!=="undefined"?`${n} · ${dayLabel(TODAY)}`:n;$("hdrCat").textContent=n;}
/* 휴대폰: ☰ 누르면 왼쪽 메뉴가 서랍처럼 열림 */
let sideFrom=null;
function openSide(){sideFrom=document.activeElement;document.body.classList.add("side-open");$("menuBtn").setAttribute("aria-expanded","true");
  const b=$("side").querySelector('[aria-current="page"]')||$("nav-home");setTimeout(()=>b.focus({preventScroll:true}),30);}
function closeSide(){if(!document.body.classList.contains("side-open"))return;document.body.classList.remove("side-open");$("menuBtn").setAttribute("aria-expanded","false");
  if(sideFrom&&sideFrom.focus&&sideFrom===$("menuBtn"))sideFrom.focus({preventScroll:true});sideFrom=null;}
$("menuBtn").onclick=()=>document.body.classList.contains("side-open")?closeSide():openSide();
$("sideDim").onclick=closeSide;
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("side-open"))closeSide();});
Object.keys(GROUPS).forEach(g=>$("nav-"+g).onclick=()=>{const same=$("app").dataset.g===g,v=lastSub[g];
  if(!same)tab(GROUPS[g].includes(v)&&(isAdmin||!ADMIN_VIEWS.includes(v))?v:GROUPS[g][0]);closeSide();window.scrollTo({top:0,behavior:same?"smooth":"auto"});});
/* 휴대폰: 아래로 내리면 + 현장 추가 단추를 내려 두고(목록 오른쪽 날짜를 안 가리게), 위로 올리거나 맨 위·맨 아래에 오면 다시 보여 줌 */
let fabY=0;
window.addEventListener("scroll",()=>{const y=window.scrollY,dy=y-fabY,end=y+innerHeight>=document.documentElement.scrollHeight-40;
  if(Math.abs(dy)<6&&!end)return;fabY=y;
  document.body.classList.toggle("fab-away",dy>0&&y>120&&!end);},{passive:true});
/* 휴대폰에서 글자를 입력하는 동안은 아래 메뉴 막대를 숨김 (자판 위로 떠서 화면을 가리지 않게) */
const typingEl=t=>t&&t.matches&&t.matches("textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=tel],input[type=url],input[type=password],input[type=number]");
let typT;document.addEventListener("focusin",e=>{if(typingEl(e.target)){clearTimeout(typT);document.body.classList.add("typing");}});
document.addEventListener("focusout",()=>{clearTimeout(typT);typT=setTimeout(()=>{if(!typingEl(document.activeElement))document.body.classList.remove("typing");},250);});
$("prev").onclick=()=>{calM--;if(calM<0){calM=11;calY--}renderCal()};
$("next").onclick=()=>{calM++;if(calM>11){calM=0;calY++}renderCal()};


/* 도면 · 견적서 파일 */
let userEmail="",userName="";
function renderFiles(){
  for(const kind of Object.keys(KINDS)){
    const saved=editing?filesOf(editing.id,kind):[];
    const wait=pending.filter(p=>p.kind===kind&&(!p.jid||(editing&&p.jid===editing.id)));
    let h=saved.map(f=>`<li><button type="button" class="fname" data-fid="${esc(f.id)}" title="${esc(f.name)}">${esc(f.name)}</button><span class="fmeta">${fsize(+f.size||0)} · ${fmt((f.created_at||"").slice(0,10))}</span><button type="button" class="fdel" data-fdel="${esc(f.id)}">삭제</button></li>`).join("");
    h+=wait.map(p=>`<li><span class="fname" style="color:var(--muted)">${esc(p.file.name)}</span><span class="fmeta">${p.busy?"올리는 중…":"저장하면 올라가요"}</span>${p.busy?"":`<button type="button" class="fdel" data-pdel="${pending.indexOf(p)}">빼기</button>`}</li>`).join("");
    if(!h)h=`<li class="none">${kind==="drawing"?"아직 올린 도면이 없어요.":"아직 올린 견적서가 없어요."}</li>`;
    $("fl-"+kind).innerHTML=h;}
  renderSpecs();
}
function safeExt(name){const m=/\.([A-Za-z0-9]{1,8})$/.exec(name||"");return m?m[1].toLowerCase():"bin";}
const rid=()=>`${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
async function uploadOne(jobId,kind,file,stage="",onErr=showErr){
  const tmp={kind,file,stage,busy:true,jid:jobId};pending.push(tmp);renderFiles();if(kind==="estimate"){if(isAdmin)renderEst();if(viewing===jobId)renderView();}if(kind==="drawing")renderDwg();
  try{
    const path=`${jobId}/${kind}/${rid()}.${safeExt(file.name)}`;
    const {error:ue}=await sb.storage.from(BUCKET).upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
    if(ue)throw ue;
    const {data,error}=await sb.from("files").insert({job_id:jobId,kind,...(stage?{stage}:{}),name:file.name||"이름 없는 파일",path,size:file.size||0,mime:file.type||"",uploaded_by:userEmail}).select();
    if(error){await sb.storage.from(BUCKET).remove([path]);throw error;}
    if(data&&data[0]&&!files.find(f=>f.id===data[0].id))files.push(data[0]);
  }catch(e){onErr(kind==="spec"&&!cl04?"시방서를 올리려면 Supabase 업데이트 4가 먼저 필요해요. 시공 체크리스트 칸의 안내를 봐 주세요.":`"${file.name}" 파일을 올리지 못했어요. 인터넷 연결을 확인하고 다시 올려 주세요.`);}
  finally{pending=pending.filter(p=>p!==tmp);renderFiles();render();}
}
document.addEventListener("change",async e=>{const inp=e.target;if(!inp.classList||!inp.classList.contains("fpick"))return;
  const kind=inp.dataset.kind,list=[...inp.files];inp.value="";$("f-err").hidden=true;
  for(const file of list){
    if(file.size>MAX_BYTES){showErr(`"${file.name}"은(는) 50MB가 넘어서 올릴 수 없어요.`);continue;}
    if(editing)await uploadOne(editing.id,kind,file);else{pending.push({kind,file});renderFiles();}
  }});
document.addEventListener("click",async e=>{
  const open=e.target.closest("[data-fid]");
  if(open){const f=files.find(x=>x.id===open.dataset.fid);if(!f)return;
    const viewable=/^(image\/|application\/pdf)/.test(f.mime)||/\.(pdf|jpe?g|png|gif|webp|heic)$/i.test(f.name);
    const w=window.open("","_blank");
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(f.path,600,viewable?{}:{download:f.name});
    if(error||!data){if(w)w.close();showErr("파일을 열지 못했어요. 잠시 후 다시 눌러 주세요.");return;}
    if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl;return;}
  const pd=e.target.closest("[data-pdel]");
  if(pd){pending.splice(+pd.dataset.pdel,1);renderFiles();renderPhotos();return;}
  const del=e.target.closest("[data-fdel]");
  if(del){if(del.dataset.armed!=="1"){del.dataset.armed="1";del.textContent="정말 삭제";setTimeout(()=>{if(del.isConnected){del.dataset.armed="";del.textContent="삭제";}},4000);return;}
    const f=files.find(x=>x.id===del.dataset.fdel);if(!f)return;del.disabled=true;
    const ok=await removeFile(f);
    if(!ok){showErr("파일을 삭제하지 못했어요. 잠시 후 다시 눌러 주세요.");del.disabled=false;return;}
    renderFiles();render();}
});
async function removeFile(f){
  const {error:se}=await sb.storage.from(BUCKET).remove([f.path,f.thumb].filter(Boolean));
  const {error}=se?{error:se}:await sb.from("files").delete().eq("id",f.id);
  if(error)return false;files=files.filter(x=>x!==f);return true;}

/* 가전 · 시방서: 가전마다 종류·모델명(+ 이 현장만 다른 치수).
   모델명을 적고 저장하면 알림 서버(notify)가 시방서를 찾아 보관함(app_specs)에 모델별로 저장함. 제조사 공식 자료를 먼저 찾고,
   없으면 다른 출처에서라도 찾아 출처를 함께 보여 줌. 냉장고·김치냉장고·와인셀러는 기본으로 '붙여서 설치' 묶음이 되어 묶음 시방서도 찾음.
   한 번 찾은 것은 다시 찾지 않고 같은 모델(묶음)을 쓰는 모든 현장의 시공 체크리스트에 자동으로 붙음.
   그래도 없으면 이 현장에만 파일을 직접 올릴 수 있음 */
let specLib={},lib05=true,specAuto=null,specVer=0,specAt=0,specChan=null,specPoll=null,specAutoRan=false;
NEST_CL.useLib(k=>{const l=specLib[k];return l&&l.status==="found"?l:null;});
const libRow=model=>specLib[NEST_CL.modelKey(model)]||null;
const libOf=model=>{const l=libRow(model);return l&&l.status==="found"?l:null;};
const specStale=l=>l.status==="searching"&&Date.now()-new Date(l.searched_at||0).getTime()>15*60e3;
async function loadLib(){
  const {data,error}=await sb.from("app_specs").select("*");
  if(error){lib05=!/app_specs|42P01|PGRST20/i.test(`${error.code} ${error.message}`);return;}
  lib05=true;specLib={};(data||[]).forEach(r=>{specLib[r.model_key]=r});
  if(!specChan){specChan=sb.channel("nest-specs").on("postgres_changes",{event:"*",schema:"public",table:"app_specs"},()=>libChanged()).subscribe();}
  // 찾는 중인 것이 있으면 실시간 연결이 끊겨도 바뀌도록 15초마다 다시 확인
  clearTimeout(specPoll);if(Object.values(specLib).some(l=>l.status==="searching"&&!specStale(l)))specPoll=setTimeout(libChanged,15e3);}
async function libChanged(){await loadLib();if(loaded)render();if(!$("form").hidden)renderSpecs();shootSoon();}
// 자동 찾기가 켜져 있는지 (Anthropic 키를 Supabase Secrets에 넣었는지), 찾는 방식 버전은 몇인지 알림 서버에 물어봄
async function specStatus(){
  if(specAuto===true||Date.now()-specAt<300e3){autoSpecs();return;}specAt=Date.now();
  try{const {data,error}=await sb.functions.invoke("notify",{body:{action:"spec_status"}});specAuto=!error&&!!(data&&data.auto);specVer=+(data&&data.v)||1;}catch(e){specAuto=false;}
  if(!$("form").hidden)renderSpecs();
  autoSpecs();}
// 종류를 아직 찾는 중인 가전이 있는 현장 (묶음은 다 찾은 뒤에 정함)
// 묶음에 들어갈 수 있는 가전(종류 모름·냉장고류·체크한 가전)을 아직 찾는 중이면 묶음은 기다림 (알림 서버 comboWork와 같은 규칙)
const typePending=j=>j.i.apps.some(a=>(a.join===true||a.join!==false&&(!a.type||NEST_CL.joinable(a)))&&(specLib[NEST_CL.modelKey(a.model)]||{}).status==="searching");
// 새 방식(v2)이 켜진 뒤 한 번: 예전 방식으로 못 찾은 모델은 다시 찾고, 진행 중인 현장의 '붙여서 설치' 묶음 중 아직 안 찾은 것도 찾기 시작
async function autoSpecs(){
  if(specAutoRan||!specAuto||specVer<2||!lib05||!loaded)return;specAutoRan=true;
  const old=Object.values(specLib).filter(l=>"ver" in l&&(+l.ver||1)<2&&(l.status==="notfound"||l.status==="error")&&!String(l.model_key).includes("+"));
  if(old.length)await findSpecs({models:old.slice(0,10).map(l=>({model:l.model||l.model_key,type:l.type||""})),force:true},old.slice(0,10).map(l=>l.model_key));
  const combos=[];
  for(const j of jobs){const last=lastWork(j);if(last&&last<addDays(TODAY,-14)||typePending(j))continue;
    const c=NEST_CL.combo(j);if(c&&!specLib[c.key]&&!combos.some(x=>x.key===c.key))combos.push(c);}
  if(combos.length)await findSpecs({combos:combos.slice(0,3).map(c=>c.models)},combos.slice(0,3).map(c=>c.key));
  mediaWork();}
// 그림 정리 전(v3 전)에 찾은 시방서: 서버에 치수도 그림을 보관함으로 옮겨 달라고 한 번 (Claude로 다시 찾지는 않음)
let mediaRan=false;
async function mediaWork(){
  if(mediaRan||!specAuto||specVer<3||!lib05)return;mediaRan=true;
  const old=Object.values(specLib).filter(l=>l.status==="found"&&"ver" in l&&(+l.ver||1)<3).slice(0,5).map(l=>l.model_key);
  if(old.length)await specCall({action:"spec_store",keys:old});
  shootSoon();}
/* 설명서 PDF의 치수 쪽을 그림으로 캡처: 사무실 앱이 PDF를 열어 치수 쪽(찾을 때 알려 준 쪽 + 글자로 찾은 쪽)을 그림으로 만들어 서버에 보냄.
   서버가 그림을 보고 설치 치수도만 보관함에 남김. PDF마다 한 번만 (scanned) */
const PDFJS="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/";
let shooting=false,shootTimer=null;const shotTried=new Set();
const shootSoon=()=>{clearTimeout(shootTimer);shootTimer=setTimeout(shootPdfs,3000);};
async function shootPdfs(){
  if(shooting||!specAuto||specVer<3||!lib05)return;
  const todo=[];Object.values(specLib).filter(l=>l.status==="found").forEach(l=>(Array.isArray(l.files)?l.files:[]).forEach(f=>{
    if(f&&/^lib\/spec\/[\w-]+\.pdf$/.test(f.path||"")&&!f.scanned&&!shotTried.has(f.path))todo.push([l.model_key,f]);}));
  if(!todo.length)return;shooting=true;
  try{const pdfjs=await import(PDFJS+"build/pdf.min.mjs");pdfjs.GlobalWorkerOptions.workerSrc=PDFJS+"build/pdf.worker.min.mjs";
    for(const [key,f] of todo.slice(0,3)){shotTried.add(f.path);
      try{await shootOne(pdfjs,key,f);}catch(e){console.warn("pdf shot",f.path,e);}}}
  catch(e){console.warn("pdf.js",e);}finally{shooting=false;}}
async function shootOne(pdfjs,key,f){
  const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(f.path,600);if(error||!data)return;
  const doc=await pdfjs.getDocument({url:data.signedUrl,cMapUrl:PDFJS+"cmaps/",cMapPacked:true,standardFontDataUrl:PDFJS+"standard_fonts/"}).promise;
  const pages=await pdfPages(doc,Array.isArray(f.pages)?f.pages:[]);
  for(const p of pages){const jpg=await pageJpeg(doc,p);if(!jpg)continue;
    const r=await specCall({action:"spec_shot",key,file:f.path,page:p,data:jpg});if(r.error){doc.destroy();return;}} // 서버가 못 골랐으면 다음에 다시
  await specCall({action:"spec_shot",key,file:f.path,done:true});doc.destroy();}
// 치수 그림이 있을 만한 쪽: 찾을 때 알려 준 쪽 + 설치 공간·치수·걸레받이 같은 말이 많은 쪽 (최대 4쪽)
async function pdfPages(doc,hint){
  const score=new Map();hint.forEach(p=>{if(p>=1&&p<=doc.numPages)score.set(p,1000);});
  const RX=/설치 ?공간|설치 ?치수|제품 ?치수|외형 ?치수|설치 ?도면|타공|컷아웃|걸레받이|이격 ?거리|cut.?out|plinth|niche|installation dimension/gi;
  for(let p=1;p<=Math.min(doc.numPages,150);p++){let t="";
    try{t=(await (await doc.getPage(p)).getTextContent()).items.map(i=>i.str).join(" ");}catch(e){continue;}
    if(p<=4&&/목차|차례|contents/i.test(t))continue;
    const m=(t.match(RX)||[]).length;if(m)score.set(p,(score.get(p)||0)+m*10+Math.min((t.match(/\d{3,4}/g)||[]).length,20));}
  return[...score].sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]).sort((a,b)=>a-b);}
async function pageJpeg(doc,p){
  const pg=await doc.getPage(p),v1=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(3,1600/v1.width)});
  const c=document.createElement("canvas");c.width=Math.round(vp.width);c.height=Math.round(vp.height);
  const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:ctx,viewport:vp}).promise;
  for(const q of [0.82,0.65,0.5]){const d=c.toDataURL("image/jpeg",q).split(",")[1];if(d.length<4.5e6)return d;}
  return null;}
async function specCall(body){
  try{const {data,error}=await sb.functions.invoke("notify",{body});if(!error)return{data:data||{}};
    let msg="";try{msg=(await error.context.json()).error||"";}catch(e){}return{error:msg||"server",status:error.context&&error.context.status};}
  catch(e){return{error:"offline"};}}
function specErr(m){if(!$("form").hidden){showErr(m);return;}
  const st=$("status");st.textContent=m;st.hidden=false;setTimeout(()=>{if(st.textContent===m)st.hidden=true;},10e3);}
// 찾기 시작: body = {job} (저장한 현장의 새 모델·묶음) 또는 {models|combos, force} ('지금 찾기'·'다시 찾기'). keys = 화면에 바로 '찾는 중'으로 보일 것
// 답을 기다리지 않아도 됨: 다 찾으면 화면이 저절로 바뀜
async function findSpecs(body,keys){
  if(!lib05||!specAuto)return;
  const now=new Date().toISOString();
  keys.forEach(k=>{specLib[k]={...(specLib[k]||{model_key:k,model:k}),status:"searching",searched_at:now,note:""};});
  if(keys.length&&!$("form").hidden)renderSpecs();
  const r=await specCall({action:"spec_find",...body});
  if(r.error){
    if(r.error==="no key")specAuto=false;
    specErr(r.error==="limit"?"시방서는 하루에 정해 둔 개수까지만 찾아요. 내일 다시 찾아 주세요.":r.error==="no key"?"시방서 자동 찾기가 아직 꺼져 있어요. README의 \"업데이트 5\"를 봐 주세요.":
      r.error==="offline"?"인터넷 연결을 확인하고 다시 찾아 주세요.":"시방서를 찾기 시작하지 못했어요. 잠시 후 '다시 찾기'를 눌러 주세요.");}
  await libChanged();}
const appId=()=>Math.random().toString(36).slice(2,9);
function appRow(a){a=a||{id:appId(),type:"",model:"",spec:""};
  const r=document.createElement("div");r.className="app-row";r.dataset.app=a.id;r.dataset.join=a.join===true?"1":a.join===false?"0":"";
  r.innerHTML=`<div class="app-top"><select aria-label="가전 종류"><option value="" ${a.type?"":"selected"}>종류 자동</option>${NEST_CL.TYPES.map(([k,n])=>`<option value="${k}" ${k===a.type?"selected":""}>${n}</option>`).join("")}</select>
    <input class="app-model" placeholder="모델명 (예: DUE6BGH)" aria-label="모델명" value="${esc(a.model)}" autocapitalize="characters" spellcheck="false">
    <button class="btn ghost sm app-del" type="button">빼기</button></div>
    <div class="app-lib" data-lib="${esc(a.id)}"></div>
    <label class="check app-join" hidden><input type="checkbox">옆 냉장고·김치냉장고와 붙여서 설치</label>
    <input class="app-spec" aria-label="이 현장만 다른 확인 치수" value="${esc(a.spec)}">
    <div class="app-files"><ul class="flist" data-spec="${esc(a.id)}"></ul><span class="fg-btns"><label class="btn ghost sm">파일 직접 올리기<input type="file" multiple accept="image/*,application/pdf" class="specpick" data-app="${esc(a.id)}"></label></span></div>`;
  r.querySelector(".app-del").onclick=()=>{pending=pending.filter(p=>!(p.kind==="spec"&&p.stage===a.id));r.remove();renderSpecs();};
  r.querySelector(".app-model").addEventListener("input",()=>renderSpecs());
  r.querySelector("select").addEventListener("change",()=>renderSpecs());
  r.querySelector(".app-join input").addEventListener("change",e=>{r.dataset.join=e.target.checked?"1":"0";renderSpecs();});
  $("f-apps").appendChild(r);renderSpecs();}
$("addApp").onclick=()=>{appRow();const rows=$("f-apps").children;rows[rows.length-1].querySelector(".app-model").focus();};
const readApps=()=>[...$("f-apps").children].map(r=>({id:r.dataset.app,type:r.querySelector("select").value,model:r.querySelector(".app-model").value.trim(),spec:r.querySelector(".app-spec").value.trim(),
  ...(r.dataset.join?{join:r.dataset.join==="1"}:{})}));
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return""}};
const badImg=new Set();
const okHttps=u=>/^https:\/\/[^\s"'<>]+$/.test(u||"");
const againBtn=(k,label="다시 찾기")=>specAuto?`<button type="button" class="lib-again" data-again="${esc(k)}">${label}</button>`:"";
// 가전(또는 붙여서 설치 묶음) 아래: 찾는 중 / 찾은 종류·치수·치수도·설명서·링크·출처 / 못 찾음
function libHtml(k,combo){
  const what=combo?"이 묶음의 연결 설치 시방서":"시방서";
  if(!k)return specAuto&&lib05?`<div class="lib-msg">모델명을 적고 저장하면 시방서를 찾아 붙여요.</div>`:"";
  const l=specLib[k];
  if(!l||(l.status==="searching"&&specStale(l))||l.status==="error"||!l.status){
    if(!lib05||!specAuto)return`<div class="lib-msg">아직 ${what}를 찾지 않았어요.</div>`;
    if(!l||!l.status)return k.length<3?"":`<div class="lib-msg">저장하면 ${what}를 찾아요. ${againBtn(k,"지금 찾기")}</div>`;
    return`<div class="lib-msg warn">${what}를 찾다가 멈췄어요. ${againBtn(k)}${l.status==="error"&&l.note&&!/찾다가 멈췄/.test(l.note)?`<div class="hint">${esc(l.note)}</div>`:""}</div>`;}
  if(l.status==="searching")return`<div class="lib-msg"><span class="spin" aria-hidden="true"></span>${what}를 찾는 중이에요 (몇 분 걸려요). 다른 일을 하셔도 돼요.</div>`;
  if(l.status==="notfound")return`<div class="lib-msg warn">${combo?"이 묶음의 연결 설치 치수를":"이 모델의 치수를"} 어디에서도 찾지 못했어요. ${combo?"":"모델명이 맞는지 확인해 주세요. "}${againBtn(k)}${l.note?`<div class="hint">${esc(l.note)}</div>`:""}</div>`;
  const links=(Array.isArray(l.links)?l.links:[]).filter(x=>x&&okHttps(x.url)).slice(0,4);
  const pdfs=(Array.isArray(l.files)?l.files:[]).filter(f=>f&&/^lib\/spec\//.test(f.path||"")).slice(0,2);
  const head=[l.brand,combo?"":NEST_CL.TYPES.find(t=>t[0]===l.type)?.[1]].filter(Boolean).join(" · ");
  const off=l.official===false,figs=libFigs(l),wait=!figs.length&&"ver" in l&&(+l.ver||1)<3;
  const text=`${l.spec?`<div class="lib-spec">${esc(l.spec)}</div>`:""}
    ${pdfs.length||links.length?`<div class="lib-links">${pdfs.map(f=>`<button type="button" class="fname" data-lpath="${esc(f.path)}">${esc(f.name||"설명서 PDF")}</button><span class="fmeta">보관본</span>`).join("")}${
      links.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title||"자료")}</a><span class="fmeta">${esc(host(x.url))}</span>`).join("")}</div>`:""}
    ${l.note?`<div class="hint">${esc(l.note)}</div>`:""}`;
  return`<div class="lib-box${off?" unofficial":""}"><div class="lib-head">${head?esc(head):""} <span class="tag ${off?"soon":"ok"}">${off?"공식 자료 아님":"시방서 있음"}</span>${againBtn(k)}</div>
    ${l.source?`<div class="lib-src">출처: ${esc(l.source)}${off?" · 현장에서 실측으로 꼭 확인해 주세요":""}</div>`:""}
    ${figs.length?`${figHtml(figs)}<details class="lib-more"><summary>글자·원본 자료 보기</summary>${text}</details>`:`${wait?`<div class="hint"><span class="spin" aria-hidden="true"></span>치수도 그림을 정리하고 있어요.</div>`:""}${text}`}</div>`;}
// 시방서 그림: 보관함에 옮겨 둔 것(서명 주소로 열기), 아직이면 찾을 때 나온 원래 주소
const LIB_IMG=/^lib\/spec\/[\w.-]+\.(jpg|png|webp|gif)$/;
const libUrls=new Map();
function libFigs(l){const list=(Array.isArray(l.images)?l.images:[]).filter(Boolean);
  const kept=list.filter(x=>LIB_IMG.test(x.path||"")).slice(0,8).map(x=>({path:x.path,title:x.title||"치수도"}));
  return kept.length?kept:list.filter(x=>!x.skip&&!x.path&&okHttps(x.url)&&!badImg.has(x.url)).slice(0,4).map(x=>({url:x.url,title:x.title||"치수도"}));}
function figHtml(figs){
  return`<div class="lib-figs">${figs.map(f=>{const c=f.path&&libUrls.get(f.path),u=f.url||(c&&c.t>Date.now()?c.u:"");
    return`<figure><a ${u?`href="${esc(u)}"`:""} target="_blank" rel="noopener noreferrer"><img ${u?`src="${esc(u)}"`:""} ${f.path?`data-limg="${esc(f.path)}"`:`referrerpolicy="no-referrer"`} alt="${esc(f.title)}" loading="lazy"></a><figcaption>${esc(f.title)}</figcaption></figure>`;}).join("")}</div>`;}
async function fillLibImgs(){
  const els=[...document.querySelectorAll("img[data-limg]:not([src])")];if(!els.length)return;
  const need=[...new Set(els.map(e=>e.dataset.limg))].filter(p=>!(libUrls.get(p)&&libUrls.get(p).t>Date.now()));
  if(need.length){try{const {data}=await sb.storage.from(BUCKET).createSignedUrls(need,3600);(data||[]).forEach(x=>{if(x&&x.signedUrl)libUrls.set(x.path,{u:x.signedUrl,t:Date.now()+50*60e3});});}catch(e){}}
  els.forEach(e=>{const v=libUrls.get(e.dataset.limg);if(v&&e.isConnected){e.src=v.u;const a=e.closest("a");if(a)a.href=v.u;}});}
function renderSpecs(){
  const su=$("specSetup");
  su.innerHTML=!lib05?`시방서를 자동으로 찾으려면 Supabase 업데이트 5가 필요해요. <a href="https://github.com/nestfurniture/nest-schedule#업데이트-5-시방서-자동-찾기-적용" target="_blank" rel="noopener">설정 방법 보기</a>`:
    specAuto===false?`시방서 자동 찾기가 아직 꺼져 있어요. <a href="https://github.com/nestfurniture/nest-schedule#업데이트-5-시방서-자동-찾기-적용" target="_blank" rel="noopener">설정 방법 보기</a>`:"";
  su.hidden=!su.innerHTML;
  $("f-apps").querySelectorAll(".app-row").forEach(r=>{const id=r.dataset.app,model=r.querySelector(".app-model").value,l=libOf(model);
    r.querySelector("[data-lib]").innerHTML=libHtml(NEST_CL.modelKey(model),null);
    const jn=r.querySelector(".app-join"),can=NEST_CL.joinable({type:r.querySelector("select").value,model})&&NEST_CL.modelKey(model).length>=3;
    jn.hidden=!can&&r.dataset.join!=="1";jn.querySelector("input").checked=r.dataset.join?r.dataset.join==="1":can;
    r.querySelector(".app-spec").placeholder=l&&l.spec?"이 현장만 다른 치수 (비우면 위 치수)":"확인 치수 직접 적기 (예: 폭 600~602 · 높이 815~875)";
    const ul=r.querySelector("[data-spec]");
    const saved=editing?filesOf(editing.id,"spec").filter(f=>f.stage===id):[],wait=pending.filter(p=>p.kind==="spec"&&p.stage===id);
    ul.innerHTML=saved.map(f=>`<li><button type="button" class="fname" data-fid="${esc(f.id)}" title="${esc(f.name)}">${esc(f.name)}</button><span class="fmeta">${fsize(+f.size||0)}</span><button type="button" class="fdel" data-fdel="${esc(f.id)}">삭제</button></li>`).join("")+
      wait.map(p=>`<li><span class="fname" style="color:var(--muted)">${esc(p.file.name)}</span><span class="fmeta">${p.busy?"올리는 중…":"저장하면 올라가요"}</span>${p.busy?"":`<button type="button" class="fdel" data-pdel="${pending.indexOf(p)}">빼기</button>`}</li>`).join("");
    ul.hidden=!ul.innerHTML;});
  // 붙여서 설치하는 묶음 (2대 이상일 때)
  const c=NEST_CL.combo({i:{apps:readApps()}}),box=$("f-combo");
  box.hidden=!c;box.innerHTML=c?`<div class="combo-head">붙여서 설치 · ${esc(c.models.join(" + "))}</div>${libHtml(c.key,c.models)}`:"";
  fillLibImgs();}
// 제조사 주소가 바뀌어 안 열리는 치수도 그림은 숨김
document.addEventListener("error",e=>{const t=e.target;if(t&&t.tagName==="IMG"&&t.closest(".lib-figs")&&!t.dataset.limg){badImg.add(t.getAttribute("src"));t.closest("figure").remove();}},true);
document.addEventListener("click",async e=>{
  const ag=e.target.closest("[data-again]");
  if(ag){const k=ag.dataset.again,l=specLib[k],row=ag.closest(".app-row"),inCombo=ag.closest("#f-combo");if(!row&&!inCombo)return;
    if(l&&l.status==="found"&&ag.dataset.armed!=="1"){ag.dataset.armed="1";ag.textContent="한 번 더 누르면 다시 찾아요";setTimeout(()=>{if(ag.isConnected){ag.dataset.armed="";ag.textContent="다시 찾기";}},4000);return;}
    ag.disabled=true;$("f-err").hidden=true;const force=!!(l&&l.status);
    if(inCombo){const c=NEST_CL.combo({i:{apps:readApps()}});if(c)await findSpecs({combos:[c.models],force},[c.key]);return;}
    await findSpecs({models:[{model:row.querySelector(".app-model").value.trim(),type:row.querySelector("select").value}],force},[k]);return;}
  const lp=e.target.closest("[data-lpath]");
  if(lp){const w=window.open("","_blank");
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(lp.dataset.lpath,600);
    if(error||!data){if(w)w.close();showErr("설명서를 열지 못했어요. 잠시 후 다시 눌러 주세요.");return;}
    if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl;}});
document.addEventListener("change",async e=>{const inp=e.target;if(!inp.classList||!inp.classList.contains("specpick"))return;
  const app=inp.dataset.app,list=[...inp.files];inp.value="";$("f-err").hidden=true;
  const saved=editing&&editing.i.apps.some(a=>a.id===app);
  for(const file of list){
    if(file.size>MAX_BYTES){showErr(`"${file.name}"은(는) 50MB가 넘어서 올릴 수 없어요.`);continue;}
    if(saved)await uploadOne(editing.id,"spec",file,app);else{pending.push({kind:"spec",file,stage:app});renderSpecs();}}});
// 뺀 가전의 시방서 파일은 저장할 때 같이 지움
async function dropOrphanSpecs(j){const ids=new Set(j.i.apps.map(a=>a.id));
  for(const f of filesOf(j.id,"spec").filter(f=>!ids.has(f.stage)))await removeFile(f);}

/* 시공 체크리스트: 현장마다 링크 하나 (check.html?t=열쇠). 시공자는 로그인 없이 작성·제출 */
let checks={},cl04=true;
const clOf=id=>checks[id]||null;
const clUrl=t=>new URL(`check.html?t=${t}`,location.href.split(/[?#]/)[0]).href;
const clMsg=(j,c)=>`[네스트퍼니처 시공 체크리스트]\n\n현장 : ${j.name}\n시공이 끝나면 아래 링크를 열어 체크리스트를 작성해 주세요.\n${clUrl(c.token)}`;
const clSum=j=>{const c=clOf(j.id);return c?NEST_CL.summary(j,c.data):null;};
const lastWork=j=>{const wd=workDays(j);return wd[wd.length-1]||"";};
// bad = 제출됐는데 문제가 있고 아직 조치 안 함, late = 시공 끝난 지 14일 안인데 제출 안 됨
function clNeeds(j){const c=clOf(j.id);
  if(c&&c.status==="submitted")return clSum(j).bad.length&&!(c.data||{}).fixed?"bad":"";
  const last=lastWork(j);return last&&last<TODAY&&last>=addDays(TODAY,-14)?"late":"";}
function clTag(j){const c=clOf(j.id),need=clNeeds(j);
  if(c&&c.status==="submitted"){const n=clSum(j).bad.length;
    return need==="bad"?`<span class="tag late">체크 문제 ${n}</span>`:`<span class="tag ok">체크 완료${n?" · 조치함":""}</span>`;}
  return need==="late"?`<span class="tag soon">체크 미제출</span>`:"";}
const RES=NEST_CL.RESULT;
const whenKo=ts=>{if(!ts)return"";const d=new Date(ts);return`${d.getMonth()+1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;};
function clDetailHtml(j,c){const d=c.data||{},it=d.items||{},dims=d.dims||{},photos=d.photos||[];
  return NEST_CL.sections(j).map(s=>`<div class="cl-sec"><h4>${esc(s.title)}</h4>${s.dims&&NEST_CL.dimsText(dims[s.key])?`<div class="hint">잰 치수: ${esc(NEST_CL.dimsText(dims[s.key]))}</div>`:""}${
    s.items.map(x=>{const r=it[x.key]||{};return`<div class="cl-it"><span class="r tag ${r.v==="bad"?"late":r.v==="ok"?"ok":"wait"}">${RES[r.v]||"안 함"}</span><div>${esc(x.label)}${r.note?`<div class="note">${esc(r.note)}</div>`:""}</div></div>`;}).join("")}${
    s.photo?`<div class="hint">사진 ${photos.filter(p=>p.key===s.key).length}장</div>`:""}</div>`).join("")+
    (d.memo?`<div class="cl-sec"><h4>남은 작업 · 특이사항</h4><div class="note" style="white-space:pre-wrap">${esc(d.memo)}</div></div>`:"")+
    `<p class="hint">체크리스트 사진은 아래 현장 사진의 '시공 후'에 함께 들어 있어요.</p>`;}
function renderCl(){const box=$("cl-box");
  if(!cl04){box.innerHTML=`<div class="update">시공 체크리스트를 쓰려면 Supabase 업데이트 4가 필요해요. <a href="https://github.com/nestfurniture/nest-schedule/blob/main/supabase/update-04.sql" target="_blank" rel="noopener">업데이트 SQL 열기</a>에서 내용을 복사해 SQL Editor에서 Run 해 주세요.</div>`;return;}
  if(!editing){box.innerHTML=`<p class="hint" style="margin:0">현장을 저장하면 체크리스트 링크를 만들 수 있어요.</p>`;return;}
  const j=editing,c=clOf(j.id);
  if(!c){box.innerHTML=`<div class="cl-row"><span class="tag wait">링크 없음</span><button class="btn sm" type="button" id="clMake">체크리스트 링크 만들기</button></div>`;return;}
  const s=NEST_CL.summary(j,c.data);
  if(c.status!=="submitted"){
    box.innerHTML=`<div class="cl-row"><span class="tag wait">${s.done?`작성 중 ${s.done}/${s.total}`:"작성 전"}</span><button class="btn sm" type="button" data-clmsg="${esc(j.id)}">체크리스트 문자 복사</button><a class="btn ghost sm" href="${esc(clUrl(c.token))}" target="_blank" rel="noopener">열어 보기</a></div>
      <p class="hint" style="margin:6px 0 0">시공자에게 문자를 보내면, 시공이 끝난 뒤 링크에서 체크하고 제출해요. 제출되면 알림이 와요.</p>
      <p class="hint" style="margin:4px 0 0">링크가 다른 사람에게 잘못 갔다면 <button class="cl-renew" type="button" id="clRenew">링크 새로 만들기</button> (예전 링크는 바로 막혀요)</p>`;return;}
  const fixed=(c.data||{}).fixed;
  box.innerHTML=`<div class="cl-row"><span class="tag ${s.bad.length&&!fixed?"late":"ok"}">${s.bad.length?`문제 ${s.bad.length}건`:"문제 없음"}</span><span>${whenKo(c.submitted_at)} 제출${c.submitted_by?` · ${esc(c.submitted_by)}`:""}</span><button class="btn ghost sm" type="button" id="clReopen">다시 작성하게 열기</button></div>`+
    (s.bad.length?`<ul class="cl-bad">${s.bad.map(b=>`<li><b>${esc(b.sec)}</b> · ${esc(b.label)}${b.note?`<div class="note">${esc(b.note)}</div>`:""}</li>`).join("")}</ul>
      <label class="check cl-fixed"><input type="checkbox" id="clFixed" ${fixed?"checked":""}>문제 조치 완료${fixed?` <span class="hint">(${fmt(fixed)})</span>`:""}</label>`:"")+
    `<details class="cl-detail"><summary>전체 결과 보기</summary>${clDetailHtml(j,c)}</details>`;}
function b64uRand(n){const a=crypto.getRandomValues(new Uint8Array(n));return btoa(String.fromCharCode(...a)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
async function clUpdate(jobId,patch){const {data,error}=await sb.from("checklists").update(patch).eq("job_id",jobId).select();
  if(error||!data||!data[0])return false;checks[jobId]=data[0];renderCl();render();return true;}
document.addEventListener("click",async e=>{
  if(e.target.closest("#clMake")){const b=e.target.closest("#clMake"),j=editing;if(!j)return;b.disabled=true;
    const {data,error}=await sb.from("checklists").insert({job_id:j.id,token:b64uRand(18)}).select();b.disabled=false;
    if(error||!data||!data[0]){showErr("체크리스트 링크를 만들지 못했어요. 잠시 후 다시 눌러 주세요.");return;}
    checks[j.id]=data[0];renderCl();render();return;}
  const rn=e.target.closest("#clRenew");
  if(rn&&editing){if(rn.dataset.armed!=="1"){rn.dataset.armed="1";rn.textContent="한 번 더 누르면 바뀌어요";setTimeout(()=>{if(rn.isConnected){rn.dataset.armed="";rn.textContent="링크 새로 만들기";}},4000);return;}
    rn.disabled=true;if(!await clUpdate(editing.id,{token:b64uRand(18)}))showErr("링크를 바꾸지 못했어요. 잠시 후 다시 눌러 주세요.");return;}
  const ro=e.target.closest("#clReopen");
  if(ro&&editing){if(ro.dataset.armed!=="1"){ro.dataset.armed="1";ro.textContent="정말 다시 열기";setTimeout(()=>{if(ro.isConnected){ro.dataset.armed="";ro.textContent="다시 작성하게 열기";}},4000);return;}
    ro.disabled=true;const c=clOf(editing.id),d={...(c.data||{})};delete d.fixed;
    if(!await clUpdate(editing.id,{status:"open",submitted_at:null,data:d}))showErr("다시 열지 못했어요. 잠시 후 다시 눌러 주세요.");}});
document.addEventListener("change",async e=>{if(e.target.id!=="clFixed"||!editing)return;const c=clOf(editing.id);if(!c)return;
  const d={...(c.data||{})};if(e.target.checked)d.fixed=TODAY;else delete d.fixed;
  if(!await clUpdate(editing.id,{data:d})){e.target.checked=!e.target.checked;showErr("저장하지 못했어요. 다시 눌러 주세요.");}});

/* 현장 사진: 단계별로 묶어 보관. 휴대폰 사진은 줄여서(긴 변 2000px) 올리고 작은 미리보기도 함께 저장 */
const urlCache=new Map();
async function signed(paths){
  const need=[...new Set(paths.filter(p=>{const c=urlCache.get(p);return!c||c.exp<Date.now()}))];
  if(need.length){const {data}=await sb.storage.from(BUCKET).createSignedUrls(need,3600);
    (data||[]).forEach(d=>{if(d&&d.signedUrl)urlCache.set(d.path,{url:d.signedUrl,exp:Date.now()+3300e3})});}
  return paths.map(p=>urlCache.get(p)?.url||"");}
const stageOf=f=>STAGES.includes(f.stage)?f.stage:"기타";
const photosOf=jobId=>STAGES.flatMap(s=>filesOf(jobId,"photo").filter(f=>stageOf(f)===s).sort((a,b)=>(a.created_at||"").localeCompare(b.created_at||"")));
function guessStage(j){if(j.f.done)return"AS";if(!j.i.start||j.i.start>TODAY)return"실측";return"시공 후";}
const previews=new Map();
function renderPhotos(){
  const saved=editing?photosOf(editing.id):[];
  const wait=pending.filter(p=>p.kind==="photo"&&(!p.jid||(editing&&p.jid===editing.id)));
  previews.forEach((u,f)=>{if(!wait.some(p=>p.file===f)){URL.revokeObjectURL(u);previews.delete(f);}});
  const thumbUrl=f=>urlCache.get(f.thumb||f.path)?.url||"";
  const h=STAGES.map(s=>{const a=saved.filter(f=>stageOf(f)===s),b=wait.filter(p=>p.stage===s);if(!a.length&&!b.length)return"";
    return`<div class="ph-grp"><div class="ph-head"><b>${s}</b> <span class="hint">${a.length+b.length}장</span></div><div class="ph-grid">${
      a.map(f=>{const u=thumbUrl(f);return`<button type="button" class="ph" data-ph="${esc(f.id)}" aria-label="${s} 사진 ${fmt((f.created_at||"").slice(0,10))}"><img alt="" loading="lazy" data-path="${esc(f.thumb||f.path)}" ${u?`src="${esc(u)}"`:""}></button>`}).join("")+
      b.map(p=>{if(!previews.has(p.file))previews.set(p.file,URL.createObjectURL(p.file));return`<div class="ph wait"><img alt="" src="${previews.get(p.file)}"><span>${p.busy?"올리는 중…":"저장하면 올라가요"}</span>${p.busy?"":`<button type="button" class="ph-x" data-pdel="${pending.indexOf(p)}">빼기</button>`}</div>`}).join("")
    }</div></div>`}).join("");
  $("ph-list").innerHTML=h||`<div class="ph-none">아직 올린 사진이 없어요. 실측, 시공 전후, 마감 사진을 남겨 두면 AS 때 도움이 돼요.</div>`;
  const imgs=[...$("ph-list").querySelectorAll("img[data-path]:not([src])")];
  if(imgs.length)signed(imgs.map(i=>i.dataset.path)).then(us=>imgs.forEach((i,k)=>{if(us[k])i.src=us[k]}));
}
function loadImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);res(i)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("decode"))};i.src=u;});}
function toJpeg(img,max,q){const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  return new Promise(res=>c.toBlob(res,"image/jpeg",q));}
async function uploadPhoto(jobId,file,stage,onErr){
  const tmp={kind:"photo",file,stage,busy:true,jid:jobId};pending.push(tmp);renderPhotos();if(viewing===jobId)renderView();if(crewAs)renderMine();
  const up=(p,b)=>sb.storage.from(BUCKET).upload(p,b,{contentType:b.type||"image/jpeg",upsert:false});
  let path="",thumb="",stored=false;
  try{
    let big=null,small=null;
    try{const img=await loadImg(file);big=await toJpeg(img,2000,.82);small=await toJpeg(img,480,.72);}catch(e){}
    const body=big&&(big.size<file.size||!/jpe?g/i.test(file.type))?big:file;
    if(body.size>MAX_BYTES)throw new Error("too big");
    const base=`${jobId}/photo/${rid()}`;path=`${base}.${body===file?safeExt(file.name):"jpg"}`;
    const {error:ue}=await up(path,body);if(ue)throw ue;stored=true;
    if(small){const {error:te}=await up(`${base}-t.jpg`,small);if(!te)thumb=`${base}-t.jpg`;}
    const {data,error}=await sb.from("files").insert({job_id:jobId,kind:"photo",stage,thumb,name:file.name||"사진.jpg",path,size:body.size||0,mime:body.type||file.type||"image/jpeg",uploaded_by:userEmail}).select();
    if(error)throw error;
    if(data&&data[0]&&!files.find(f=>f.id===data[0].id))files.push(data[0]);
  }catch(e){
    if(stored)await sb.storage.from(BUCKET).remove([path,thumb].filter(Boolean));
    const msg=!migrated?"사진을 올리려면 Supabase 업데이트가 먼저 필요해요. 위쪽 안내를 봐 주세요.":`"${file.name||"사진"}"을 올리지 못했어요. 인터넷 연결을 확인하고 다시 올려 주세요.`;(onErr||showErr)(msg);}
  finally{pending=pending.filter(p=>p!==tmp);renderPhotos();render();}
}
document.addEventListener("change",async e=>{const inp=e.target;if(!inp.classList||!inp.classList.contains("phpick"))return;
  const list=[...inp.files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));inp.value="";$("f-err").hidden=true;
  const stage=$("ph-stage").value;
  if(editing){for(const f of list)await uploadPhoto(editing.id,f,stage);}
  else{list.forEach(file=>pending.push({kind:"photo",file,stage}));renderPhotos();}});
/* 사진 크게 보기 */
let vList=[],vIdx=0;
async function showV(){const f=vList[vIdx];if(!f){closeV();return;}
  $("v-cap").textContent=`${fmt((f.created_at||"").slice(0,10))} · ${vIdx+1}/${vList.length}${f.uploaded_by?` · ${f.uploaded_by.split("@")[0]}`:""}`;
  $("v-stage").value=stageOf(f);$("v-del").dataset.armed="";$("v-del").textContent="삭제";
  $("v-img").removeAttribute("src");$("v-open").removeAttribute("href");
  $("v-prev").disabled=vIdx===0;$("v-next").disabled=vIdx===vList.length-1;
  const [u]=await signed([f.path]);if(vList[vIdx]===f&&u){$("v-img").src=u;$("v-open").href=u;}}
function openV(id){const f=files.find(x=>x.id===id);if(!f)return;vList=photosOf(f.job_id);vIdx=Math.max(0,vList.indexOf(f));
  $("viewer").hidden=false;document.body.style.overflow="hidden";showV();$("v-close").focus();}
function closeV(){$("viewer").hidden=true;document.body.style.overflow="";}
const stepV=d=>{const n=vIdx+d;if(n>=0&&n<vList.length){vIdx=n;showV();}};
document.addEventListener("click",e=>{const t=e.target.closest("[data-ph]");if(t)openV(t.dataset.ph);});
$("v-close").onclick=closeV;$("v-prev").onclick=()=>stepV(-1);$("v-next").onclick=()=>stepV(1);
$("viewer").addEventListener("click",e=>{if(e.target===$("viewer")||e.target.classList.contains("v-img"))closeV();});
document.addEventListener("keydown",e=>{if($("viewer").hidden)return;if(e.key==="Escape")closeV();if(e.key==="ArrowLeft")stepV(-1);if(e.key==="ArrowRight")stepV(1);});
let tx=null;$("viewer").addEventListener("touchstart",e=>{tx=e.touches[0].clientX},{passive:true});
$("viewer").addEventListener("touchend",e=>{if(tx==null)return;const dx=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(dx)>50)stepV(dx<0?1:-1);});
$("v-stage").onchange=async e=>{const f=vList[vIdx];if(!f)return;const stage=e.target.value;
  const {error}=await sb.from("files").update({stage}).eq("id",f.id);
  if(error){e.target.value=stageOf(f);return;}f.stage=stage;vList=photosOf(f.job_id);vIdx=vList.indexOf(f);showV();renderPhotos();};
$("v-del").onclick=async()=>{const b=$("v-del");if(b.dataset.armed!=="1"){b.dataset.armed="1";b.textContent="정말 삭제";return;}
  const f=vList[vIdx];if(!f)return;b.disabled=true;const ok=await removeFile(f);b.disabled=false;
  if(!ok){b.textContent="삭제 실패";return;}
  vList=photosOf(f.job_id);if(vIdx>=vList.length)vIdx=vList.length-1;renderPhotos();render();vList.length?showV():closeV();};

/* 엑셀 백업: 지금 앱에 있는 기록을 .xlsx 파일 하나로 (관리자는 수금·원가 시트까지) */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
function zipStore(files){const enc=new TextEncoder(),head=[],cen=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),d=typeof f.data==="string"?enc.encode(f.data):f.data,crc=crc32(d);
    const h=new DataView(new ArrayBuffer(30));
    [[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[12,0x21,2],[14,crc,4],[18,d.length,4],[22,d.length,4],[26,nm.length,2]].forEach(([o,v,s])=>s===4?h.setUint32(o,v,true):h.setUint16(o,v,true));
    head.push(new Uint8Array(h.buffer),nm,d);
    const c=new DataView(new ArrayBuffer(46));
    [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[14,0x21,2],[16,crc,4],[20,d.length,4],[24,d.length,4],[28,nm.length,2],[42,off,4]].forEach(([o,v,s])=>s===4?c.setUint32(o,v,true):c.setUint16(o,v,true));
    cen.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+d.length;}
  const size=cen.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));
  [[0,0x06054b50,4],[8,files.length,2],[10,files.length,2],[12,size,4],[16,off,4]].forEach(([o,v,s])=>s===4?e.setUint32(o,v,true):e.setUint16(o,v,true));
  return new Blob([...head,...cen,new Uint8Array(e.buffer)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});}
const xesc=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const colName=i=>{let s="";i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26;}return s;};
const xlDate=ds=>{const [y,m,d]=ds.split("-").map(Number);return(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/864e5;};
/* 시트 하나: cols=[[제목,너비,종류]] 종류 s=글자 d=날짜 w=금액 n=숫자 */
function sheetXml(cols,rows){
  const cell=(v,t,r,c)=>{const ref=colName(c)+r;
    if(v===""||v==null)return"";
    if(t==="d"&&/^\d{4}-\d{2}-\d{2}$/.test(v))return`<c r="${ref}" s="2"><v>${xlDate(v)}</v></c>`;
    if((t==="w"||t==="n")&&typeof v==="number")return`<c r="${ref}"${t==="w"?' s="3"':""}><v>${v}</v></c>`;
    return`<c r="${ref}" t="inlineStr"${/\n/.test(v)?' s="4"':""}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;};
  const head=`<row r="1">${cols.map((c,i)=>`<c r="${colName(i)}1" t="inlineStr" s="1"><is><t>${xesc(c[0])}</t></is></c>`).join("")}</row>`;
  const body=rows.map((row,ri)=>`<row r="${ri+2}">${row.map((v,ci)=>cell(v,cols[ci][2],ri+2,ci)).join("")}</row>`).join("");
  const last=`${colName(cols.length-1)}${rows.length+1}`;
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16.5"/><cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c[1]}" customWidth="1"/>`).join("")}</cols><sheetData>${head}${body}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;}
function xlsxBlob(sheets){
  const ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',R="http://schemas.openxmlformats.org/officeDocument/2006/relationships",X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const files=[
    {name:"[Content_Types].xml",data:`${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`},
    {name:"_rels/.rels",data:`${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:"xl/workbook.xml",data:`${X}<workbook ${ns} xmlns:r="${R}"><sheets>${sheets.map((s,i)=>`<sheet name="${xesc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets><definedNames>${sheets.map((s,i)=>`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xesc(s.name)}'!$A$1:$${colName(s.cols.length-1)}$${s.rows.length+1}</definedName>`).join("")}</definedNames></workbook>`},
    {name:"xl/_rels/workbook.xml.rels",data:`${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`},
    {name:"xl/styles.xml",data:`${X}<styleSheet ${ns}><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1E3D8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`},
    ...sheets.map((s,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,data:sheetXml(s.cols,s.rows)}))];
  return zipStore(files);}
const OX=b=>b?"O":"";
function backupSheets(){
  const list=[...jobs].sort((a,b)=>(a.i.start||a.m.date||"9999").localeCompare(b.i.start||b.m.date||"9999")||a.name.localeCompare(b.name,"ko"));
  const sheets=[
    {name:"현장",cols:[["현장",18,"s"],["업체",14,"s"],["상태",8,"s"],["품목",14,"s"],["주소",30,"s"],["고객 전화",15,"s"],["실측일",12,"d"],["실측 시간",8,"s"],["실측 완료",9,"s"],["시공 시작",12,"d"],["시공 끝",12,"d"],["작업일",7,"n"],["시공자",16,"s"],["날짜별 시공자",30,"s"],["주말 작업",10,"s"],["공동현관 비밀번호",16,"s"],["세대현관 비밀번호",16,"s"],["현장 담당자",22,"s"],["마감 완료",9,"s"],["추가 투입",9,"n"],["AS",6,"n"],["사진·파일",9,"n"],["진행 단계",10,"s"],["계약일",12,"d"],["설계 담당",12,"s"],["도면 확정 목표",12,"d"],["도면 확정일",12,"d"],["생산",11,"s"],["외주처",14,"s"],["납기",12,"d"],["생산 완료일",12,"d"]],
      rows:list.map(j=>[j.name,j.i.co,JOB_STAGE[jobStage(j)],j.item,j.addr,j.i.tel,j.m.date,j.m.date?j.m.time:"",OX(j.m.done),j.i.start,j.i.end,j.i.start?workDays(j).length:"",crewAll(j).join(", "),dayCustom(j)?spanDays(j.i).map(d=>`${md(d)} ${(j.i.off||[]).includes(d)?"쉼":crewOn(j,d).join("·")||"미배정"}`).join(", "):"",[j.i.sat&&"토",j.i.sun&&"일"].filter(Boolean).join("·"),j.i.gate,j.i.door,j.i.mgr.join(", "),OX(j.f.done),j.f.extra.reduce((a,x)=>a+(+x.people||0),0)||"",j.f.as.length||"",files.filter(f=>f.job_id===j.id).length||"",FLOW_NAME[flowStage(j)],j.i.fl.ct,j.i.fl.dw.by,j.i.fl.dw.due,j.i.fl.dw.ok,PR_HOW[j.i.fl.pr.how]||"",j.i.fl.pr.out,j.i.fl.pr.due,j.i.fl.pr.ok])},
    {name:"마감 추가 투입",cols:[["현장",18,"s"],["날짜",12,"d"],["인원",7,"n"],["메모",36,"s"]],
      rows:list.flatMap(j=>j.f.extra.map(x=>[j.name,x.date||"",+x.people||"",x.note||""]))},
    {name:"AS",cols:[["현장",18,"s"],["접수일",12,"d"],["받은 곳",8,"s"],["증상",36,"s"],["상태",14,"s"],["방문",28,"s"],["부품",24,"s"],["끝난 날",12,"d"],["메모",40,"s"]],
      rows:list.flatMap(j=>j.f.asc.map(c=>[j.name,c.at,AS_SRC[c.src]||"",c.sym,asSt(j,c).l,asVis(j,c).map(a=>`${a.date?md(a.date):"날짜 미정"} ${a.crew||"담당 미정"}${a.done?" 다녀옴":""}`).join(", "),
        [c.parts.what,c.parts.got?`${md(c.parts.got)} 도착`:c.parts.eta?`${md(c.parts.eta)} 도착 예정`:""].filter(Boolean).join(" · "),c.done,c.note]))},
    {name:"AS 방문",cols:[["현장",18,"s"],["날짜",12,"d"],["담당",12,"s"],["내용",40,"s"],["완료",7,"s"]],
      rows:list.flatMap(j=>j.f.as.map(a=>[j.name,a.date||"",a.crew||"",a.note||"",OX(a.done)]))}];
  if(isAdmin){
    sheets.push({name:"수금",cols:[["현장",18,"s"],["계약일",12,"d"],["계약금액(부가세 뺀)",16,"w"],["부가세",12,"w"],["받을 돈",14,"w"],["받은 돈",14,"w"],["미수금",14,"w"],["예전 부가세 별도",10,"s"]],
      rows:list.filter(j=>hasMoney(moneyOf(j.id))).map(j=>{const m=moneyOf(j.id);return[j.name,m.contract.date,m.contract.amount,vatOf(m),billTotal(m),received(m),unpaidOf(m),m.contract.vat?"O":""];})});
    sheets.push({name:"입금 내역",cols:[["현장",18,"s"],["구분",9,"s"],["금액",14,"w"],["계산서·현금",12,"s"],["부가세",12,"w"],["받을 돈(부가세 포함)",16,"w"],["받을 날",12,"d"],["입금",7,"s"],["입금일",12,"d"]],
      rows:list.flatMap(j=>{const m=moneyOf(j.id);return m.pays.map(p=>[j.name,p.label,p.amount,m.contract.vat?"예전 부가세 포함":TAX_TXT[p.tax]||"미정",payVat(m,p),payIn(m,p),p.due,OX(p.paid),p.paidOn]);})});
    sheets.push({name:"매입",cols:[["현장",18,"s"],["항목",16,"s"],["거래처",16,"s"],["금액",14,"w"],["메모",36,"s"],["매입일",12,"d"],["입고 예정",12,"d"],["입고일",12,"d"],["거래처 지급",9,"s"],["지급일",12,"d"]],
      rows:list.flatMap(j=>jobCosts(j).map(x=>[j.name,x.cat,x.v||"",x.amount,x.note,x.d||"",x.due||"",x.got||"",isVend(x)?OX(x.paid):"",x.paidOn||""]))});
    if(pay08)sheets.push(...wageSheets());
    if(expenses.length)sheets.push({name:"지출",cols:[["날짜",12,"d"],["항목",14,"s"],["금액",14,"w"],["메모",30,"s"],["매달 반복",9,"s"],["반복 끝",9,"s"]],
      rows:expenses.filter(x=>!isVmark(x)&&!isLmark(x)&&x.cat!==REV_EXP).sort((a,b)=>a.day.localeCompare(b.day)).map(x=>[x.day,x.cat,x.amount,x.note,OX(x.repeat),x.until])});
    if(revEnt().length)sheets.push({name:"직접 적은 매출",cols:[["월",9,"s"],["업체",20,"s"],["매출",14,"w"]],
      rows:revEnt().filter(x=>x.amount).sort((a,b)=>a.day.localeCompare(b.day)||koSort(a.note,b.note)).map(x=>[x.day.slice(0,7),x.note,x.amount])});
    if(bankTx.length){const mb=bankMulti(),BZ=bizMap();sheets.push({name:"통장 내역",cols:[["날짜",12,"d"],["시각",7,"s"],...(mb?[["사업자",10,"s"]]:[]),["계좌",14,"s"],["입출금",7,"s"],["금액",14,"w"],["잔액",14,"w"],["내용",22,"s"],["내용 2",22,"s"],["처리",8,"s"],["어디로",34,"s"]],
      rows:[...bankTx].sort((a,b)=>(a.day+a.at).localeCompare(b.day+b.at)).map(t=>[t.day,t.at,...(mb?[BZ[txCorp(t)]||fmtCorp(txCorp(t))]:[]),acctLbl(t.acct),t.dir==="in"?"입금":"출금",t.amount,t.balance??"",txWho(t),[t.r2,t.r3,t.r4,t.memo].filter(x=>x&&x!==txWho(t)).join(" · "),{new:"확인 전",done:"처리함",skip:"건너뜀"}[t.status],(t.link&&t.link.l)||t.note||""])});}
    const ys=[...new Set([...jobs.map(j=>jobMonth(j).slice(0,4)),...expenses.map(x=>x.day.slice(0,4))].filter(Boolean))].sort(),fin=[];
    const RDx=revDir();ys.forEach(y=>yearMonths(y).forEach(ym=>{const js=jobs.filter(j=>jobMonth(j)===ym),r=revTot([ym],js,RDx),b=js.reduce((a,j)=>a+jobBuy(j),0)+expSum([ym],"buy"),l=labDirect(ym),e=expSum([ym],"etc"),jp=expSum([ym],"jap"),p=r-b-l-e-jp;
      const q=v=>r?pct(v,r):"";if(r||b||l||e||jp)fin.push([ym,js.length||"",r,b,l,e,jp,p,q(b),q(l),q(e),q(jp),q(p)]);}));
    if(ests.length){const list2=[...ests].sort((x,y)=>(x.d.date||"").localeCompare(y.d.date||"")||x.d.ver-y.d.ver),jn=id=>(jobs.find(j=>j.id===id)||{}).name||"";
      sheets.push({name:"견적",cols:[["견적번호",14,"s"],["차수",6,"n"],["견적일",12,"d"],["업체",16,"s"],["연락처",14,"s"],["담당",10,"s"],["프로젝트",24,"s"],["현장",20,"s"],["연결된 현장",16,"s"],["부가세",10,"s"],["공급가 합계",14,"w"],["특별 할인",12,"w"],["단수 조정",12,"w"],["부가세 금액",12,"w"],["총 견적금액",14,"w"],["상태",8,"s"],["고객이 연 횟수",8,"n"]],
        rows:list2.map(e=>{const t=E.calc(e.d);return[e.d.no,e.d.ver,e.d.date,e.d.cust.name,e.d.cust.phone,e.d.cust.mgr,e.d.title,e.d.cust.addr,jn(e.job_id),E.VAT[e.d.vat],t.supply,t.disc,t.adj,t.vat,t.total,EST_ST[e.status],e.views||""];})});
      sheets.push({name:"견적 품목",cols:[["견적번호",14,"s"],["차수",6,"n"],["업체",16,"s"],["공간",14,"s"],["품목",24,"s"],["규격",22,"s"],["소재 · 마감",26,"s"],["하드웨어",18,"s"],["수량",7,"n"],["단위",6,"s"],["단가",13,"w"],["금액",14,"w"],["비고",20,"s"]],
        rows:list2.flatMap(e=>{let sec="";return e.d.rows.flatMap(r=>{if(r.t==="h"){sec=r.name;return[];}return[[e.d.no,e.d.ver,e.d.cust.name,sec,r.name,r.spec,r.mat,r.hw,r.qty||"",r.unit,r.price,E.lineAmt(r),r.note]];});})});}
    if(fin.length)sheets.push({name:"월별 결산",cols:[["월",9,"s"],["현장",7,"n"],["매출",14,"w"],["매입",14,"w"],["시공비",14,"w"],["회사 지출",14,"w"],["잡비",14,"w"],["순이익",14,"w"],["매입 %",8,"s"],["시공비 %",8,"s"],["회사 지출 %",9,"s"],["잡비 %",8,"s"],["순이익 %",9,"s"]],rows:fin});}
  const clRows=[];
  list.forEach(j=>{const c=clOf(j.id);if(!c)return;const d=c.data||{},it=d.items||{},dims=d.dims||{},day=(c.submitted_at||"").slice(0,10),st=c.status==="submitted"?"제출":"작성 중";
    NEST_CL.sections(j).forEach(sec=>{
      if(sec.dims&&NEST_CL.dimsText(dims[sec.key]))clRows.push([j.name,st,sec.title,"잰 치수",NEST_CL.dimsText(dims[sec.key]),"",c.submitted_by||"",day]);
      sec.items.forEach(x=>{const r=it[x.key]||{};clRows.push([j.name,st,sec.title,x.label,NEST_CL.RESULT[r.v]||"",r.note||"",c.submitted_by||"",day]);});});
    if(d.memo)clRows.push([j.name,st,"남은 작업 · 특이사항","",d.memo,"",c.submitted_by||"",day]);});
  if(clRows.length)sheets.push({name:"체크리스트",cols:[["현장",18,"s"],["상태",8,"s"],["구분",22,"s"],["항목",36,"s"],["결과",10,"s"],["메모",30,"s"],["작성자",10,"s"],["제출일",12,"d"]],rows:clRows});
  const KIND={drawing:"도면",estimate:"견적서",photo:"사진",spec:"시방서"},nameOf=id=>(jobs.find(j=>j.id===id)||{}).name||"",
    appOf=f=>{const a=(((jobs.find(j=>j.id===f.job_id)||{}).i||{}).apps||[]).find(a=>a.id===f.stage);return a?NEST_CL.typeName(NEST_CL.appType(a))+(a.model?` ${a.model}`:""):"";};
  sheets.push({name:"사진·파일 목록",cols:[["현장",18,"s"],["종류",8,"s"],["단계·가전",14,"s"],["파일 이름",32,"s"],["올린 사람",22,"s"],["올린 날",12,"d"]],
    rows:files.map(f=>[nameOf(f.job_id),KIND[f.kind]||f.kind,f.kind==="photo"?(f.stage||""):f.kind==="spec"?appOf(f):"",f.name||"",f.uploaded_by||"",(f.created_at||"").slice(0,10)])});
  sheets.push({name:"시공자 명단",cols:[["시공자",16,"s"]],rows:CREW.map(c=>[c])});
  return sheets;}
/* 엑셀 백업: 일당 설정과 달마다 정산 (일정이나 기록이 있는 달, 최근 3년) */
function wageSheets(){const R=wage.rates,out=[];
  const rates=[...Object.entries(R.day).map(([n,v])=>[n,v]),...(R.extra?[["마감 추가 투입 1인",R.extra]]:[]),...(R.as?[["AS 하루",R.as]]:[])];
  if(rates.length)out.push({name:"시공자 일당",cols:[["시공자",22,"s"],["일당",14,"w"]],rows:rates});
  const ks=new Set(Object.keys(wage.months)),lo=ymKey(now.getFullYear()-3,1),hi=ymKey(now.getFullYear()+1,12);
  jobs.forEach(j=>{workDays(j).forEach(d=>{if(crewOn(j,d).length)ks.add(d.slice(0,7))});j.f.as.forEach(a=>{if(a.crew&&a.date)ks.add(a.date.slice(0,7))});j.f.extra.forEach(x=>{if(x.date)ks.add(x.date.slice(0,7))});});cdays.forEach(r=>ks.add(r.day.slice(0,7)));
  const rows=[];[...ks].filter(k=>/^\d{4}-\d{2}$/.test(k)&&k>=lo&&k<=hi).sort().forEach(k=>{const W=wageMonth(+k.slice(0,4),+k.slice(5)),x=W.extra;
    W.people.forEach(p=>rows.push([k,p.n,p.days||"",p.as||"",p.rate||"",p.xS||"",p.adj||"",p.note,shownPay(p)??"",p.paid]));
    if(x.people||x.paid)rows.push([k,"마감 추가 투입 (인원)",x.people||"","",x.rate||"","","","",(x.paid&&x.snap?+x.snap.total||0:x.total)??"",x.paid]);});
  if(rows.length)out.push({name:"시공자 정산",cols:[["월",9,"s"],["시공자",16,"s"],["시공일",8,"n"],["AS",6,"n"],["일당",12,"w"],["추가 수당",12,"w"],["조정",12,"w"],["메모",24,"s"],["합계",14,"w"],["지급일",12,"d"]],rows});
  if(cdays.length)out.push({name:"시공자 등록 일당",cols:[["날짜",12,"d"],["시공자",16,"s"],["일당",12,"w"],["추가 수당",12,"w"],["추가 수당 내역",30,"s"],["메모",24,"s"],["현장(일정에 없는 날)",20,"s"],["등록한 사람",14,"s"],["지급 완료",10,"s"]],
    rows:cdays.map(r=>[r.day,r.crew,r.amount,r.xs||"",xTxt(r.extras),r.note,r.job_id?((jobs.find(j=>j.id===r.job_id)||{}).name||""):"",r.by,r.locked?"예":""])});
  return out;}
const XLS_KEY="nest-backup-day";
function renderBackup(){let last="";try{last=localStorage.getItem(XLS_KEY)||""}catch(e){}
  const what=isAdmin?"현장·AS·수금·매입·지출·정산·견적":"현장·일정·AS";
  const old=!last||(new Date(TODAY)-new Date(last))/864e5>30;
  $("xlsNote").innerHTML=`${what} 기록을 엑셀 파일 하나로 받아 보관해요.`+(last?` 이 기기에서 마지막으로 받은 날: ${+last.slice(5,7)}월 ${+last.slice(8)}일`:"")+(jobs.length&&old?` <span class="tag soon">${last?"한 달 넘게 안 받았어요":"아직 한 번도 안 받았어요"}</span>`:"");}
function downloadBackup(){
  if(!loaded)return;
  const blob=xlsxBlob(backupSheets()),fname=`NEST_backup_${TODAY}.xlsx`;
  const done=()=>{try{localStorage.setItem(XLS_KEY,TODAY)}catch(e){}renderBackup();renderHome();const b=$("xlsBtn"),t=b.textContent;b.textContent="받았어요";setTimeout(()=>b.textContent=t,1600);};
  // 아이폰 홈 화면 앱은 바로 내려받기가 잘 안 돼서, 공유 창(파일에 저장·카톡 보내기)으로 엶
  if(IOS&&navigator.canShare){const file=new File([blob],fname,{type:blob.type});
    if(navigator.canShare({files:[file]})){navigator.share({files:[file],title:fname}).then(done).catch(()=>{});return;}}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=fname;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);done();}
$("xlsBtn").onclick=downloadBackup;

/* 휴대폰 알림: 기기마다 켜고 끔. 보내는 일은 Supabase의 notify 서버가 매일 아침·저녁에 함 */
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const standalone=()=>(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
const pushOk=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const b64uBytes=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");s+="===".slice((s.length+3)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0));};
const sameKey=(a,b)=>{if(!a)return true;a=new Uint8Array(a);return a.length===b.length&&a.every((x,i)=>x===b[i]);};
function deviceName(){const u=navigator.userAgent;
  return /iPhone/.test(u)?"iPhone":IOS?"iPad":/Android/.test(u)?"안드로이드":/Mac/.test(u)?"Mac":/Windows/.test(u)?"Windows PC":"기기";}
function pushErr(kind){const e=new Error(kind);e.kind=kind;return e;}
const PUSH_MSG={
  server:"알림 서버를 찾지 못했어요. Supabase → Edge Functions에 이름이 정확히 notify인 서버가 있는지 확인해 주세요.",
  sql:"Supabase 업데이트 3(SQL)이 아직 안 됐어요. README의 \"업데이트 3\" 2단계를 먼저 해 주세요.",
  offline:"인터넷 연결을 확인하고 다시 눌러 주세요.",
  sw:"앱을 새로고침한 뒤 다시 눌러 주세요.",
  fail:"알림을 켜지 못했어요. 잠시 후 다시 눌러 주세요."};
async function fnCall(body){
  if(!navigator.onLine)throw pushErr("offline");
  const {data,error}=await sb.functions.invoke("notify",{body});
  if(error){const res=error.context,st=res&&res.status;let msg="";
    try{msg=(await res.json()).error||"";}catch(e){}
    if(/push_keys|push_subs|push_log/.test(msg))throw pushErr("sql");
    throw pushErr(st===401?"fail":"server");}
  return data||{};}
async function swReg(){
  let r=await navigator.serviceWorker.getRegistration();
  if(!r)r=await navigator.serviceWorker.register("sw.js");
  if(r.active)return r;
  return Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(pushErr("sw")),8000))]);}
async function curSub(){if(!pushOk())return null;const r=await navigator.serviceWorker.getRegistration();return r?r.pushManager.getSubscription():null;}
const readPrefs=()=>{const p={};document.querySelectorAll("#pushPrefs [data-pref]").forEach(c=>p[c.dataset.pref]=c.checked);return p;};
function pushMsg(t){$("pushMsg").textContent=t||"";$("pushMsg").hidden=!t;}
function pushHelp(t){$("pushHelp").innerHTML=t||"";$("pushHelp").hidden=!t;}
let pushOn=false;
async function renderPush(){
  const st=$("pushState"),show=(id,v)=>$(id).hidden=!v;
  st.className="push-state";pushHelp("");
  ["pushOn","pushOff","pushTest","pushPrefs"].forEach(id=>show(id,false));
  if(IOS&&!standalone()){st.textContent="iPhone은 홈 화면 앱에서 켤 수 있어요.";
    pushHelp("Safari 아래쪽 <b>공유 버튼(네모 위 화살표)</b> → <b>홈 화면에 추가</b>를 누른 뒤, 홈 화면에 생긴 네스트 아이콘으로 앱을 열어서 여기서 알림을 켜 주세요.");return;}
  if(!pushOk()){st.textContent="이 화면에서는 알림을 켤 수 없어요.";
    pushHelp(IOS?"iPhone을 iOS 16.4 이상으로 업데이트해 주세요.":"안드로이드는 Chrome, 컴퓨터는 Chrome·Edge·Safari에서 열어 주세요.");return;}
  if(Notification.permission==="denied"){st.textContent="이 기기에서 알림이 차단돼 있어요.";
    pushHelp(IOS?"iPhone <b>설정 → 알림 → 네스트</b>에서 알림 허용을 켠 뒤 앱을 다시 열어 주세요.":"휴대폰 <b>설정 → 알림</b>(또는 주소창 왼쪽 자물쇠 → 권한)에서 이 사이트 알림을 허용한 뒤 다시 열어 주세요.");return;}
  let sub=null,row=null;
  try{sub=await curSub();
    if(sub){const {data,error}=await sb.from("push_subs").select("prefs").eq("endpoint",sub.endpoint);if(!error&&data&&data[0])row=data[0];}}catch(e){}
  pushOn=!!(sub&&row&&Notification.permission==="granted");
  if(pushOn){const p=row.prefs||{};document.querySelectorAll("#pushPrefs [data-pref]").forEach(c=>c.checked=p[c.dataset.pref]!==false);}
  st.textContent=pushOn?"이 기기에서 알림을 받고 있어요.":"이 기기는 알림이 꺼져 있어요.";
  if(pushOn)st.classList.add("on");
  show("pushOn",!pushOn);show("pushOff",pushOn);show("pushTest",pushOn);show("pushPrefs",true);}
async function openPush(){pushMsg("");$("pushState").textContent="확인하는 중…";
  if($("pushSheet").hidden){pushFrom=document.activeElement;$("pushSheet").hidden=false;document.body.style.overflow="hidden";$("pushClose").focus();}
  await renderPush();}
let pushFrom=null;
function closePush(){$("pushSheet").hidden=true;document.body.style.overflow="";if(pushFrom&&pushFrom.focus)pushFrom.focus({preventScroll:true});pushFrom=null;}
async function busy(id,label,fn){const b=$(id),t=b.textContent;b.disabled=true;b.textContent=label;try{await fn();}finally{b.disabled=false;b.textContent=t;}}
async function enablePush(){pushMsg("");
  // 허용 질문은 버튼을 누른 바로 그때 해야 iPhone에서도 떠요
  const perm=await Notification.requestPermission();
  if(perm!=="granted"){await renderPush();if(perm!=="denied")pushMsg("알림 허용을 눌러야 켜져요.");return;}
  try{
    const {publicKey}=await fnCall({action:"key"});if(!publicKey)throw pushErr("server");
    const key=b64uBytes(publicKey),reg=await swReg();
    let sub=await reg.pushManager.getSubscription();
    if(sub&&!sameKey(sub.options&&sub.options.applicationServerKey,key)){await sub.unsubscribe();sub=null;}
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    const j=sub.toJSON();
    const {error}=await sb.rpc("save_push_sub",{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_prefs:readPrefs(),p_device:deviceName()});
    if(error)throw pushErr(/save_push_sub|PGRST202|42883|push_subs/i.test(`${error.code} ${error.message}`)?"sql":"fail");
    await renderPush();pushMsg("알림을 켰어요. 테스트 알림으로 잘 오는지 확인해 보세요.");
  }catch(e){await renderPush();pushMsg(PUSH_MSG[e.kind]||PUSH_MSG.fail);}}
async function disablePush(){pushMsg("");
  try{const sub=await curSub();if(sub){await sb.from("push_subs").delete().eq("endpoint",sub.endpoint);await sub.unsubscribe();}}catch(e){}
  await renderPush();pushMsg("이 기기 알림을 껐어요.");}
async function testPush(){pushMsg("");
  try{const r=await fnCall({action:"test"});
    pushMsg(r.sent?"테스트 알림을 보냈어요. 잠시 뒤 이 기기에 알림이 와요.":"알림을 켠 기기를 찾지 못했어요. 알림을 껐다가 다시 켜 주세요.");}
  catch(e){pushMsg(PUSH_MSG[e.kind]||"테스트 알림을 보내지 못했어요. 잠시 후 다시 눌러 주세요.");}}
async function savePrefs(){if(!pushOn)return;pushMsg("");
  try{const sub=await curSub();if(!sub)return;
    const {error}=await sb.from("push_subs").update({prefs:readPrefs()}).eq("endpoint",sub.endpoint);
    pushMsg(error?"설정을 저장하지 못했어요. 다시 눌러 주세요.":"저장했어요.");}catch(e){}}
// 로그아웃하면 이 기기 알림도 끔 (다른 사람이 쓰는 기기에 일정이 뜨지 않게)
async function forgetPush(){try{const sub=await Promise.race([curSub(),new Promise(r=>setTimeout(()=>r(null),3000))]);
  if(sub){await sb.from("push_subs").delete().eq("endpoint",sub.endpoint);await sub.unsubscribe();}}catch(e){}}
/* 화면 위에는 계정(이메일) 대신 'ㅇㅇㅇ님'. 이름은 로그인 계정 정보(user_metadata)에 저장돼서 어느 기기에서든 같음 */
const metaName=u=>String((u&&u.user_metadata&&u.user_metadata.name)||"").trim();
function showWho(){const b=$("who");b.textContent=userName?`${userName}님`:"이름 넣기";b.classList.toggle("empty",!userName);
  b.setAttribute("aria-label",userName?`${userName}님, 이름 바꾸기`:"내 이름 넣기");}
let nameFrom=null;
function openName(){$("nm-in").value=userName;$("nm-err").hidden=true;
  $("nmAcct").textContent=`로그인 계정: ${userEmail} · ${isAdmin?"관리자 계정이라 돈 관련 내용(수금·매입·결산)이 보여요.":crewLocked()?`시공자 계정(${myCrewName})이라 내 일정만 보여요.`:acctWait()?"아직 사장님이 쓰임을 정하지 않은 계정이에요.":"직원 계정이라 돈 관련 내용은 안 보여요."}`;
  $("nmCrew").innerHTML=nmCrewHtml();if(isAdmin)loadAccts();
  nameFrom=document.activeElement;$("nameSheet").hidden=false;document.body.style.overflow="hidden";$("nm-in").focus();}
function closeName(){$("nameSheet").hidden=true;document.body.style.overflow="";if(nameFrom&&nameFrom.focus)nameFrom.focus({preventScroll:true});nameFrom=null;}
$("who").onclick=openName;$("nameClose").onclick=closeName;
$("nameSheet").addEventListener("click",e=>{if(e.target===$("nameSheet"))closeName();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("nameSheet").hidden)closeName();});
$("nameForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("nm-in").value.trim().replace(/님$/,"").slice(0,20);
  if(!name){$("nm-err").textContent="이름을 적어 주세요.";$("nm-err").hidden=false;$("nm-in").focus();return;}
  $("nm-save").disabled=true;$("nm-err").hidden=true;
  const {error}=await sb.auth.updateUser({data:{name}});$("nm-save").disabled=false;
  if(error){$("nm-err").textContent="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";$("nm-err").hidden=false;return;}
  userName=name;showWho();closeName();});
$("pushBtn").onclick=openPush;$("pushClose").onclick=closePush;
$("pushSheet").addEventListener("click",e=>{if(e.target===$("pushSheet"))closePush();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("pushSheet").hidden)closePush();});
/* 설정 (2026-12): 내 정보·직원 계정 / 휴대폰 알림 / 시공자 명단 / AS 자동 접수(관리자) / 엑셀 백업을 한곳에 */
let setFrom=null,crewArm="";
function setCrewHtml(){return CREW.length?CREW.map(n=>`<li><span>${esc(n)}</span>${isAdmin?`<button type="button" data-crewdel="${esc(n)}"${crewArm===n?` class="arm"`:""} aria-label="${esc(n)} 명단에서 빼기">${crewArm===n?"빼기 확인":"×"}</button>`:""}</li>`).join(""):`<li class="none">아직 명단에 시공자가 없어요.</li>`;}
function setCrewErr(t){$("setCrewErr").textContent=t;$("setCrewErr").hidden=!t;}
function renderSet(){$("setCrew").innerHTML=setCrewHtml();setCrewErr("");
  $("setNameHint").textContent=isAdmin?"화면 위 이름, 로그아웃, 직원 계정 쓰임 정하기, 시공자 화면 미리 보기":"화면 위 이름, 로그아웃";
  renderBackup();if(isAdmin&&typeof renderAs==="function")renderAs();}
function openSet(){closeSide();setFrom=document.activeElement;crewArm="";renderSet();$("setSheet").hidden=false;document.body.style.overflow="hidden";$("setClose").focus();}
function closeSet(){$("setSheet").hidden=true;document.body.style.overflow="";if(setFrom&&setFrom.focus)setFrom.focus({preventScroll:true});setFrom=null;}
$("setBtn").onclick=openSet;$("setClose").onclick=closeSet;
$("setSheet").addEventListener("click",e=>{if(e.target===$("setSheet"))closeSet();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("setSheet").hidden)closeSet();});
$("setName").onclick=()=>{closeSet();openName();};
$("setPush").onclick=()=>{closeSet();openPush();};
// 명단에서 빼기: 한 번 더 눌러야 빠짐. 이미 배정된 현장의 이름은 그대로 둠
$("setCrew").addEventListener("click",async e=>{const b=e.target.closest("[data-crewdel]");if(!b||!isAdmin)return;const n=b.dataset.crewdel;
  if(crewArm!==n){crewArm=n;$("setCrew").innerHTML=setCrewHtml();const nb=$("setCrew").querySelector(`[data-crewdel="${CSS.escape(n)}"]`);if(nb)nb.focus();return;}
  crewArm="";const {error}=await sb.from("crew").delete().eq("name",n);
  if(error){setCrewErr("명단에서 빼지 못했어요. 잠시 뒤 다시 해 주세요.");return;}
  CREW=CREW.filter(c=>c!==n);setCrewErr("");$("setCrew").innerHTML=setCrewHtml();});
$("setCrewAdd").addEventListener("submit",async e=>{e.preventDefault();const nm=$("setCrewIn").value.trim().replace(/\s+/g," ");if(!nm)return;
  if(!CREW.includes(nm)){const {error}=await sb.from("crew").upsert({name:nm});if(error){setCrewErr("저장하지 못했어요. 잠시 뒤 다시 해 주세요.");return;}CREW.push(nm);}
  $("setCrewIn").value="";setCrewErr("");$("setCrew").innerHTML=setCrewHtml();});
$("pushOn").onclick=()=>busy("pushOn","켜는 중…",enablePush);
$("pushOff").onclick=()=>busy("pushOff","끄는 중…",disablePush);
$("pushTest").onclick=()=>busy("pushTest","보내는 중…",testPush);
document.querySelectorAll("#pushPrefs [data-pref]").forEach(c=>c.onchange=savePrefs);

/* 알림을 눌러 열었을 때: ?day=날짜 → 달력에서 그날, ?tab=pay → 정산 › 고객 수금 */
let pendingLink=location.search;
function applyLink(q){
  if(crewAs||acctWait()){if(location.search)history.replaceState(null,"",location.pathname+location.hash);return;}
  const p=new URLSearchParams(q.includes("?")?q.slice(q.indexOf("?")):q),day=p.get("day"),t=p.get("tab"),jid=p.get("job");
  const jj=jid&&jobs.find(x=>x.id===jid);
  if(jj){if(!$("pushSheet").hidden)closePush();if(!$("daySheet").hidden)closeDay();tab("board");openForm(jj);setTimeout(()=>$("sec-cl").scrollIntoView({block:"start"}),400);}
  else if(day&&/^\d{4}-\d{2}-\d{2}$/.test(day)){if(!$("pushSheet").hidden)closePush();tab("cal");openDay(day);}
  else if(t&&VIEWS.includes(t)){if(!$("daySheet").hidden)closeDay();tab(t);}
  if(location.search)history.replaceState(null,"",location.pathname+location.hash);}
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{
  if(!e.data||e.data.type!=="open")return;if(loaded)applyLink(e.data.url||"");else pendingLink=e.data.url||"";});

/* 시공자 화면 (시공팀장·현장 소장): 자기 일정 · 주소·출입번호·현장 담당 · 도면 · 가전을 보고, 사진과 체크리스트를 올리는 화면.
   직원 계정은 내 정보에서 자기 이름을 고르면 로그인 계정(user_metadata.crew)에 저장돼, 어느 기기에서든 앱이 이 화면으로 열림.
   관리자는 같은 곳에서 미리 보기만 함(이 창에서만). 화면만 나누는 것이고 자료를 읽는 권한은 직원 계정과 같음(돈은 안 보임) */
let userCrew="",crewAs="",mineLast="";const mineSt={},mineErr={};
const metaCrew=u=>String((u&&u.user_metadata&&u.user_metadata.crew)||"").trim();
/* 업데이트 13 (staff_roles): 계정마다 사장님이 '사무실 직원' 또는 '시공자(이름)'를 정함. 시공자 계정은 이 화면에 고정되고
   서버에서도 자기 현장의 시공 정보만 읽음(crew_jobs). 아직 안 정한 새 계정은 아무것도 못 봄. 업데이트 전에는 예전처럼 내 정보에서 고름 */
let upd13=false,myRole="",myCrewName="",acctList=null,acctErr="",acctOk="",crewPoll=null,upd17=null;
/* 업데이트 18: 시공자 계정마다 일당 직접 입력(wage_self) · 달력 보기(cal_all, 자기 일정만 달력으로). 업데이트 전에는 예전처럼(일당 입력 됨, 달력 없음) */
let upd18=null,myWage=true,myCal=false,crewView="mine";
const missing18=e=>/wage_self|cal_all|set_account_perm|42703|PGRST202/i.test(`${e.code} ${e.message}`);
const pvRow=()=>(acctList||[]).find(a=>a.role==="crew"&&a.crew===crewAs);
const canWage=()=>isAdmin?(!upd18||!!(pvRow()&&pvRow().wage_self)):myWage;
const canCal=()=>!!crewAs&&(isAdmin?!!(upd18&&pvRow()&&pvRow().cal_all):myCal);
const acctWait=()=>upd13&&!isAdmin&&myRole!=="crew"&&myRole!=="office";
const crewLocked=()=>upd13&&!isAdmin&&myRole==="crew";
const missing13=e=>/staff_roles|list_accounts|PGRST20|42P01|42883|schema cache/i.test(`${e.code} ${e.message}`);
/* 업데이트 17: 관리자가 직원 계정마다 이름 적기 (set_account_name → 로그인 계정 정보의 name, 화면 위 ㅇㅇㅇ님) */
const missing17=e=>/set_account_name|PGRST202|42883|schema cache/i.test(`${e.code} ${e.message}`);
async function loadRole(){if(isAdmin){myRole="admin";return;}
  let {data,error}=await sb.from("staff_roles").select("role,crew,wage_self,cal_all").eq("user_id",uid);
  if(error&&missing18(error)){upd18=false;({data,error}=await sb.from("staff_roles").select("role,crew").eq("user_id",uid));}else if(!error)upd18=true;
  if(error){if(missing13(error))upd13=false;return;}
  const r=data&&data[0];upd13=true;myRole=r&&(r.role==="crew"||r.role==="office")?r.role:"none";myCrewName=r&&r.role==="crew"?String(r.crew||""):"";
  myWage=upd18?!!(r&&r.wage_self):true;myCal=!!(upd18&&r&&r.cal_all);}
async function loadAccts(){if(!isAdmin)return;
  const {data,error}=await sb.rpc("list_accounts");
  if(error){if(missing13(error)){upd13=false;acctList=null;}}else{upd13=true;acctList=(data||[]).filter(a=>a&&a.id);upd18=acctList.some(a=>"wage_self" in a);}
  if(upd13&&upd17===null){const r=await sb.rpc("set_account_name",{p_user:"00000000-0000-0000-0000-000000000000",p_name:""});
    upd17=r.error?(missing17(r.error)?false:null):true;}
  if(loaded&&curTab==="home"&&!crewAs)renderHome();
  if(!$("nameSheet").hidden)$("nmCrew").innerHTML=nmCrewHtml();}
function setCrewMode(){let pv="";try{pv=sessionStorage.getItem("nest-pv")||""}catch(e){}
  crewAs=isAdmin?pv:upd13?(myRole==="crew"?myCrewName:""):userCrew;
  document.body.classList.toggle("crew-on",!!crewAs||acctWait());document.body.classList.toggle("acct-wait",acctWait());}
function showMine(){
  VIEWS.forEach(v=>{$("view-"+v).hidden=true;});Object.keys(GROUPS).forEach(k=>{$("sub-"+k).hidden=true;$("nav-"+k).removeAttribute("aria-current");});
  $("gnav").hidden=true;document.body.classList.remove("gnav-on");$("app").dataset.g="";
  const tabs=canCal()&&!acctWait(),cal=tabs&&crewView==="cal";$("crewTabs").hidden=!tabs;
  ["mine","cal"].forEach(v=>$("ctab-"+v).setAttribute("aria-selected",String(v===(cal?"cal":"mine"))));
  $("app").dataset.v=cal?"cal":"mine";$("view-mine").hidden=cal;$("view-cal").hidden=!cal;
  $("pgTitle").textContent=acctWait()?"계정 확인":cal?"달력":"내 일정";$("pgCat").textContent="";$("hdrCat").textContent="";closeSide();
  if(cal)renderCal();else{mineLast="";renderMine();renderTodo();}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-cv]");if(!b)return;crewView=b.dataset.cv;showMine();window.scrollTo(0,0);});
const dayWord=d=>d===TODAY?"오늘":d===addDays(TODAY,1)?"내일":"";
const myDays=(j,n)=>workDays(j).filter(d=>crewOn(j,d).includes(n));
function mineItems(n){const out=[],from=addDays(TODAY,-14),to=addDays(TODAY,60);
  jobs.forEach(j=>{const ds=myDays(j,n).filter(d=>d>=from&&d<=to);if(ds.length)out.push({t:"i",j,ds,k:j.id});
    j.f.as.forEach((a,i)=>{if(a.crew===n&&!a.done&&(!a.date||(a.date>=from&&a.date<=to)))out.push({t:"a",j,a,k:`${j.id}:as${i}`});});});
  return out;}
function mineInfo(j){const kv=(k,v)=>v?`<dt>${k}</dt><dd>${v}</dd>`:"",dr=filesOf(j.id,"drawing"),apps=j.i.apps.filter(a=>a.model||a.type);
  return kv("주소",j.addr?`<span>${esc(j.addr)}</span><a class="btn ghost sm" href="https://map.naver.com/p/search/${encodeURIComponent(j.addr)}" target="_blank" rel="noopener">지도</a><button class="btn ghost sm" type="button" data-cpt="${esc(j.addr)}">복사</button>`:`<span class="hint">주소 없음 · 사무실에 물어보세요</span>`)
    +kv("공동현관",j.i.gate?`<b class="d">${esc(j.i.gate)}</b>`:"")+kv("세대현관",j.i.door?`<b class="d">${esc(j.i.door)}</b>`:"")
    +kv("현장 담당",j.i.mgr.map(m=>`<span class="mc-mgr">${esc(m)}${telBtns(m)}</span>`).join(""))
    +kv("도면",dr.map(f=>`<button type="button" class="linkish" data-fid="${esc(f.id)}">${esc(f.name)}</button>`).join(`<span class="hint"> · </span>`))
    +kv("가전",apps.map(a=>esc(`${NEST_CL.typeName(NEST_CL.appType(a))}${a.model?` ${a.model}`:""}`)).join(", "));}
function minePhotos(j,k,def){const all=photosOf(j.id),rec=[...all].sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||"")).slice(0,4),
    up=pending.filter(p=>p.kind==="photo"&&p.jid===j.id).length,st=mineSt[k]||def,tu=f=>urlCache.get(f.thumb||f.path)?.url||"";
  return`<div class="mc-ph"><div class="mc-phh">사진 <span class="hint">${all.length}장${up?` · ${up}장 올리는 중…`:""}</span></div>
    ${rec.length?`<div class="ph-grid mc-thumbs">${rec.map(f=>`<button type="button" class="ph" data-ph="${esc(f.id)}" aria-label="${esc(stageOf(f))} 사진"><img alt="" data-path="${esc(f.thumb||f.path)}"${tu(f)?` src="${esc(tu(f))}"`:""}><span class="ph-st">${esc(stageOf(f))}</span></button>`).join("")}</div>`:""}
    ${mineErr[k]?`<p class="err">${esc(mineErr[k])}</p>`:""}
    <div class="jv-btns jv-phbtns"><select data-mst="${esc(k)}" aria-label="사진 단계">${STAGES.map(x=>`<option${x===st?" selected":""}>${x}</option>`).join("")}</select><label class="btn ghost sm">사진 찍기<input type="file" accept="image/*" capture="environment" class="mpick" data-jid="${esc(j.id)}" data-mk="${esc(k)}" data-def="${esc(def)}"></label><label class="btn ghost sm">앨범에서<input type="file" accept="image/*" multiple class="mpick" data-jid="${esc(j.id)}" data-mk="${esc(k)}" data-def="${esc(def)}"></label></div></div>`;}
function mineJob(x,sec){const j=x.j,ds=x.ds,me=crewAs,others=[...new Set(ds.flatMap(d=>crewOn(j,d)))].filter(c=>c!==me);
  const dt=ds.length<=5?ds.map(d=>fmtW(d)).join(" · "):`${fmtW(ds[0])}~${fmtW(ds[ds.length-1])} 중 ${ds.length}일`,w=sec==="next"?dayWord(x.key):"";
  const nth=ds.includes(TODAY)&&ds.length>1?` <span class="hint">${ds.length}일 중 ${ds.indexOf(TODAY)+1}일째</span>`:"";
  const c=clOf(j.id),cl=cl04&&ds[0]<=TODAY?(c&&c.status==="submitted"?`<span class="tag ok">제출함</span> <span class="hint">${whenKo(c.submitted_at)}</span>`
    :`<button class="btn sm" type="button" data-mcl="${esc(j.id)}">체크리스트 ${c&&NEST_CL.summary(j,c.data).done?"이어 쓰기":"쓰기"}</button>`):"";
  const def=ds[0]>TODAY||(ds[0]===TODAY&&ds.length>1)?"시공 전":"시공 후";
  return`<article class="mc"><h3>${esc(j.name)}${j.item?` <small>${esc(j.item)}</small>`:""}</h3>
    <div class="mc-when">${w?`<b class="cs-today">${w}</b> `:""}<span class="d">${dt}</span>${nth}</div>
    ${others.length?`<div class="hint">함께: ${others.map(esc).join(", ")}</div>`:""}
    <dl class="kv">${mineInfo(j)}${cl?`<dt>체크리스트</dt><dd>${cl}</dd>`:""}</dl>${minePhotos(j,x.k,def)}</article>`;}
function mineAs(x){const j=x.j,a=x.a,late=a.date&&a.date<TODAY,w=a.date?dayWord(a.date):"";
  return`<article class="mc"><h3>${esc(j.name)} <span class="tag soon">AS</span>${late?` <span class="tag late">날짜 지남</span>`:""}</h3>
    <div class="mc-when">${a.date?`${w?`<b class="cs-today">${w}</b> `:""}<span class="d">${fmtW(a.date)}</span>`:`<span class="hint">날짜 미정</span>`}${a.note?` · ${esc(a.note)}`:""}</div>
    <dl class="kv">${mineInfo(j)}</dl>${minePhotos(j,x.k,"AS")}</article>`;}
function renderMine(){if((!crewAs&&!acctWait())||$("view-mine").hidden)return;
  if(acctWait()){const w=`<section class="mine-sec acct-wait-box"><h3>아직 쓸 수 없는 계정이에요</h3><p class="hint">사장님이 이 계정을 사무실 직원으로 쓸지, 시공자 계정으로 쓸지 아직 정하지 않았어요. 사장님께 이 계정(<b>${esc(userEmail)}</b>)을 말씀해 주세요. 정해지면 바로 열려요.</p><div><button class="btn ghost sm" type="button" id="acctRe">다시 확인</button></div></section>`;
    if(w!==mineLast){mineLast=w;$("mineBody").innerHTML=w;}return;}
  let h=isAdmin?`<div class="mine-pv"><span><b>${esc(crewAs)}</b> 화면 미리 보기예요. 이 계정의 자료는 그대로예요.</span><button class="btn ghost sm" type="button" id="pvEnd">미리 보기 끝내기</button></div>`:"";
  h+=`<p class="sub mine-sub">${esc(crewAs)} · 오늘 ${fmtW(TODAY)}. 일정은 사무실에서 정하고, 여기서는 현장 정보를 보고 사진·체크리스트와 내 일당·추가 수당을 올려요.</p>`;
  if(!loaded){$("mineBody").innerHTML=h+`<p class="hint">불러오는 중…</p>`;return;}
  const today=[],next=[],past=[];
  mineItems(crewAs).forEach(x=>{const d=x.t==="i"?null:x.a.date;
    if(x.t==="i"){if(x.ds.includes(TODAY))today.push(x);else if(x.ds.some(v=>v>TODAY)){x.key=x.ds.find(v=>v>TODAY);next.push(x);}else{x.key=x.ds[x.ds.length-1];past.push(x);}}
    else if(d===TODAY)today.push(x);else if(!d||d>TODAY){x.key=d||"9999";next.push(x);}else{x.key=d;past.push(x);}});
  next.sort((a,b)=>a.key.localeCompare(b.key));past.sort((a,b)=>b.key.localeCompare(a.key));
  const card=s=>x=>x.t==="i"?mineJob(x,s):mineAs(x),sec=(t,s,a,empty)=>`<section class="mine-sec"><h3>${t}${a.length?` <span class="hint">${a.length}곳</span>`:""}</h3>${a.length?a.map(card(s)).join(""):`<p class="hint mine-empty">${empty}</p>`}</section>`;
  h+=mineWage()+sec("오늘","today",today,"오늘은 잡힌 일정이 없어요.")+sec("다가오는 일정","next",next,"앞으로 60일 안에 잡힌 일정이 없어요. 사무실에서 현장에 이름을 넣으면 여기에 보여요.")+(past.length?sec("지난 2주","past",past,""):"");
  if(h===mineLast)return;mineLast=h;
  /* 적던 일당·메모는 화면이 새로 그려져도 그대로 (같은 날짜일 때만, 저장·날짜 바꿈 뒤에는 새 값) */
  const kp={},box=$("mineBody"),ae=document.activeElement,foc=ae&&box.contains(ae)?(ae.dataset.keep?`[data-keep="${ae.dataset.keep}"]`:ae.dataset.fk?`[data-fk="${ae.dataset.fk}"]`:""):"";
  if(!cdFresh&&box.dataset.cd===cdD())box.querySelectorAll("[data-keep][data-ed]").forEach(el=>{kp[el.dataset.keep]=el.value;});
  cdFresh=false;box.innerHTML=h;box.dataset.cd=cdD();
  box.querySelectorAll("[data-keep]").forEach(el=>{if(kp[el.dataset.keep]!==undefined&&!el.disabled){el.value=kp[el.dataset.keep];el.dataset.ed="1";}});
  if(foc){const el=box.querySelector(foc);if(el)el.focus({preventScroll:true});}
  $("mineBody").querySelectorAll(".mpick").forEach(i=>i.onchange=minePick);
  const imgs=[...$("mineBody").querySelectorAll("img[data-path]:not([src])")];if(imgs.length)signed(imgs.map(i=>i.dataset.path)).then(us=>imgs.forEach((i,k)=>{if(us[k])i.src=us[k]}));}
/* 사진 고르는 동안 화면이 새로 그려져도(다른 기기에서 고침) 올라가게, 단추마다 직접 연결 */
async function minePick(e){const t=e.target,jid=t.dataset.jid,k=t.dataset.mk,st=mineSt[k]||t.dataset.def||"기타";
  const list=[...t.files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));t.value="";if(!list.length)return;
  mineErr[k]="";for(const f of list)await uploadPhoto(jid,f,st,m=>{mineErr[k]=m;});}
document.addEventListener("change",e=>{const s=e.target;if(s.matches&&s.matches("select[data-mst]"))mineSt[s.dataset.mst]=s.value;});
/* 손으로 고친 칸만 다시 그릴 때 값을 지킴 (안 건드린 칸은 새 기본값을 받음) */
["input","change"].forEach(t=>document.addEventListener(t,e=>{const el=e.target;if(el.dataset&&el.dataset.keep&&el.closest&&el.closest("#mineBody"))el.dataset.ed="1";}));
document.addEventListener("click",async e=>{const b=e.target.closest("[data-mcl]");if(!b)return;const j=jobs.find(x=>x.id===b.dataset.mcl);if(!j)return;
  const c=clOf(j.id);if(c){window.open(clUrl(c.token),"_blank","noopener");return;}
  const w=window.open("","_blank");b.disabled=true;
  let {data,error}=await sb.from("checklists").insert({job_id:j.id,token:b64uRand(18)}).select();
  if(error||!data||!data[0])({data,error}=await sb.from("checklists").select("*").eq("job_id",j.id));
  b.disabled=false;
  if(error||!data||!data[0]){if(w)w.close();mineErr[j.id]="체크리스트를 열지 못했어요. 잠시 후 다시 눌러 주세요.";mineLast="";renderMine();return;}
  checks[j.id]=data[0];const u=clUrl(data[0].token);if(w)w.location.href=u;else location.href=u;render();});
/* 시공자 일당 등록 (업데이트 11, crew_days). 시공자 화면에서 그날 일당을 직접 적음(오늘까지, 하루 한 줄).
   관리자 시공자 정산·현장 시공비에서는 등록한 날은 그 금액, 나머지 날은 정해 둔 일당. 시공자는 자기가 적은 것만 보고(RLS), 지급 완료된 달은 잠김 */
let cdays=[],day11=true,cdChan=null,cdIdx=null,cdDay="",cdErr="",cdOk="",cdFresh=false;
/* 추가 수당 (업데이트 16, crew_days.extras): 그날 일당 줄에 [{kind,amount,note}] 여러 개. day16 = 칸 있음(true) · 없음(false) · 아직 모름(null) */
let day16=null,cdX=[],cdXDay=null,cdXFresh=false;
const X_KINDS=["연장·야간","주말·휴일","추가 작업","식대","교통·유류","주차","숙박","기타"],X_MAX=8;
const normX=a=>(Array.isArray(a)?a:[]).map(x=>({kind:String(x&&x.kind||"기타").slice(0,20),amount:Math.round(+(x&&x.amount)||0),note:String(x&&x.note||"").slice(0,60)})).filter(x=>x.amount>0);
const xTxt=xs=>(xs||[]).map(x=>`${x.kind} ${won(x.amount)}${x.note?`(${x.note})`:""}`).join(", ");
const cdTot=r=>r.amount+(r.xs||0);
const normCd=r=>{const extras=normX(r.extras);return{id:r.id,crew:String(r.crew||""),day:String(r.day||"").slice(0,10),amount:+r.amount||0,extras,xs:extras.reduce((a,x)=>a+x.amount,0),note:r.note||"",job_id:r.job_id||"",user_id:r.user_id||"",by:r.by_name||"",locked:!!r.locked};};
const cdGet=(n,d)=>{if(!cdIdx){cdIdx=new Map();cdays.forEach(r=>cdIdx.set(r.crew+"\u0000"+r.day,r));}return cdIdx.get(n+"\u0000"+d)||null;};
function cdPut(r){cdays=cdays.filter(x=>x.id!==r.id&&!(x.crew===r.crew&&x.day===r.day)).concat([r]).sort((a,b)=>a.day.localeCompare(b.day));cdIdx=null;laborCache=null;}
async function loadCdays(){const {data,error}=await sb.from("crew_days").select("*").order("day");
  day11=!(error&&/crew_days|42P01|PGRST20/i.test(`${error.code} ${error.message}`));
  if(!error){cdays=(data||[]).map(normCd).sort((a,b)=>a.day.localeCompare(b.day));cdIdx=null;laborCache=null;}
  if(day11&&!error&&day16!==true){if(data&&data.length)day16="extras" in data[0];
    else{const pr=await sb.from("crew_days").select("extras").limit(1);day16=!pr.error?true:/42703|PGRST204|extras/i.test(`${pr.error.code} ${pr.error.message}`)?false:null;}}
  if(day11&&!error&&!cdChan)cdChan=sb.channel("nest-cd").on("postgres_changes",{event:"*",schema:"public",table:"crew_days"},()=>loadCdays().then(render)).subscribe();}
const cdD=()=>cdDay&&cdDay<=TODAY?cdDay:TODAY;
/* 그날 내 일정(시공·AS) 현장 */
const myJobsOn=(n,d)=>jobs.filter(j=>(workDays(j).includes(d)&&crewOn(j,d).includes(n))||j.f.as.some(a=>a.crew===n&&a.date===d));
/* 일당 안 넣은 지난 작업일: 지난달 1일 ~ 어제 중 내 시공일·AS 날인데 등록이 없는 날 (지급 완료로 잠긴 달은 뺌). 최근 날짜 먼저 */
function cdMissed(n){const from=addDays(TODAY.slice(0,8)+"01",-1).slice(0,8)+"01",to=addDays(TODAY,-1),by=new Map(),put=(d,j)=>{if(d>=from&&d<=to){if(!by.has(d))by.set(d,new Set());by.get(d).add(j);}};
  jobs.forEach(j=>{myDays(j,n).forEach(d=>put(d,j));j.f.as.forEach(a=>{if(a.crew===n&&a.date)put(a.date,j);});});
  const paidM=new Set(cdays.filter(r=>r.crew===n&&r.locked).map(r=>r.day.slice(0,7)));
  return[...by.entries()].filter(([d])=>!cdGet(n,d)&&!paidM.has(d.slice(0,7))).sort((a,b)=>b[0].localeCompare(a[0])).map(([d,js])=>({d,js:[...js]}));}
function mineMissed(n,pv,def){const miss=cdMissed(n);if(!miss.length)return"";
  return`<div class="cd-miss"><h4>일당 안 넣은 날 <span class="tag late">${miss.length}일</span></h4>${pv?"":`<p class="hint">일한 날인데 아직 일당을 안 적었어요. 금액을 확인하고 <b>등록</b>을 눌러 주세요. ${day16?"추가 수당이나 메모":"메모"}를 남기려면 날짜를 누르세요.</p>`}
    <ul class="cd-mlist">${miss.map(x=>`<li><span class="cd-mwhen"><button type="button" class="linkish" data-cdday="${x.d}"><span class="d">${fmtW(x.d)}</span></button> <span class="hint">${x.js.map(j=>esc(j.name)).join(", ")}</span></span>${pv?"":`<span class="cd-mrow"><input class="won" inputmode="numeric" data-cdm="${x.d}" data-keep="cdm:${x.d}" value="${def}" placeholder="일당(원)" aria-label="${fmt(x.d)} 일당"><button class="btn sm" type="button" data-cdq="${x.d}">등록</button></span>`}</li>`).join("")}</ul>
    ${!pv&&miss.length>1?`<button class="btn ghost sm" type="button" id="cd-all">${miss.length}일 모두 등록</button>`:""}</div>`;}
function mineWage(){const n=crewAs,d=cdD(),pv=isAdmin;
  if(!canWage())return pv?`<section class="mine-sec mine-pay"><h3>일당</h3><p class="hint mine-empty">이 시공자는 일당을 직접 적지 않아요. 직원 계정에서 <b>일당 직접 입력</b>을 켜면 여기서 적을 수 있어요.</p></section>`:"";
  if(!day11)return pv?"":`<section class="mine-sec mine-pay"><h3>일당 등록</h3><p class="hint mine-empty">일당 등록은 사무실에서 앱 업데이트를 마치면 쓸 수 있어요.</p></section>`;
  const mine=cdays.filter(r=>r.crew===n),cur=mine.find(r=>r.day===d),last=[...mine].sort((a,b)=>b.day.localeCompare(a.day))[0],lock=!!(cur&&cur.locked),off=pv||lock;
  const on=myJobsOn(n,d),near=jobs.filter(j=>myDays(j,n).some(x=>x>=addDays(d,-30)&&x<=addDays(d,30))||j.f.as.some(a=>a.crew===n)),pick=(near.length?near:jobs.filter(j=>!ended(j))).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
  const ym=d.slice(0,7),mon=mine.filter(r=>r.day.slice(0,7)===ym),sum=mon.reduce((a,r)=>a+cdTot(r),0),xsum=mon.reduce((a,r)=>a+r.xs,0);
  const amt=cur?comma(cur.amount):last?comma(last.amount):"";
  return`<section class="mine-sec mine-pay"><h3>${d===TODAY?"오늘 일당":`${fmtW(d)} 일당`}${cur?` <span class="tag ${lock?"ok":"soon"}">${lock?"지급 완료":"등록함"}</span>`:""}</h3>
    <div class="cd-form"><label>날짜<input type="date" id="cd-day" max="${TODAY}" value="${d}"${pv?" disabled":""}></label>
      <label>일당(원)<input class="won" inputmode="numeric" id="cd-amt" data-keep="cd-amt" value="${amt}" placeholder="예: 250,000"${off?" disabled":""}></label>
      <label class="cd-note">메모<input id="cd-note" data-keep="cd-note" maxlength="100" value="${esc(cur?cur.note:"")}" placeholder="예: 반일, 야간, 추가 작업"${off?" disabled":""}></label>
      ${on.length?`<p class="hint cd-job">현장: ${on.map(j=>esc(j.name)).join(", ")}</p>`
        :`<label class="cd-note">현장 <span class="hint">(이날 일정이 없어요)</span><select id="cd-job" data-keep="cd-job"${off?" disabled":""}><option value="">현장 고르기</option>${pick.map(j=>`<option value="${esc(j.id)}"${cur&&cur.job_id===j.id?" selected":""}>${esc(j.name)}</option>`).join("")}</select></label>`}
      ${mineExtras(cur,d,off,pv)}
      <div class="cd-btns">${pv?`<span class="hint">미리 보기에서는 등록하지 않아요.</span>`:lock?`<span class="hint">지급 완료된 날이라 고칠 수 없어요.</span>`
        :`<button class="btn sm" type="button" id="cd-save">${cur?"고쳐서 저장":"등록"}</button>${cur?`<button class="btn ghost sm" type="button" id="cd-del">지우기</button>`:""}`}</div></div>
    ${cdErr?`<p class="err">${esc(cdErr)}</p>`:""}${cdOk?`<p class="cd-ok">${cdOk}</p>`:""}
    ${mineMissed(n,pv,last?comma(last.amount):"")}
    ${mon.length?`<details class="cd-mon"><summary>${+ym.slice(5)}월에 등록한 일당 ${mon.length}일 · 합계 ${won(sum)}${xsum?` <span class="hint">(추가 수당 ${won(xsum)} 포함)</span>`:""}</summary><ul class="cd-list">${mon.map(r=>`<li><button type="button" class="linkish" data-cdday="${r.day}"><span class="d">${fmtW(r.day)}</span></button> ${won(r.amount)}${r.xs?` <span class="cd-xs">+ 추가 ${won(r.xs)}</span>`:""}${r.note||r.extras.length?` <span class="hint">${esc([r.extras.map(x=>x.kind).join("·"),r.note].filter(Boolean).join(" · "))}</span>`:""}${r.locked?` <span class="tag ok">지급 완료</span>`:""}</li>`).join("")}</ul></details>`
      :`<p class="hint mine-empty">${pv?"이 시공자가 등록한 일당이 아직 없어요.":`그날 일한 일당${day16?"과 추가 수당":""}을 적어 두면 사무실 정산에 그대로 들어가요. 오늘까지의 날짜만 적을 수 있고, 지급 완료 전까지는 고칠 수 있어요.`}</p>`}</section>`;}
/* 추가 수당 칸: 고치는 동안은 cdX(적던 값)로 그리고, 날짜를 바꾸거나 저장하면 등록된 값으로 다시 채움. 잠긴 날·미리 보기는 읽기만 */
function mineExtras(cur,d,off,pv){
  if(day16===false)return`<p class="hint cd-x-wait">${pv?"추가 수당 칸은 업데이트 16 SQL을 실행하면 생겨요.":"추가 수당 칸은 사무실에서 앱 업데이트를 마치면 생겨요. 그 전에는 메모에 적어 주세요."}</p>`;
  if(!day16)return"";
  const xs=cur?cur.extras:[];
  if(off)return xs.length?`<div class="cd-x"><h4>추가 수당 <span class="hint">${won(cur.xs)}</span></h4><ul class="cd-xlist">${xs.map(x=>`<li>${esc(x.kind)} <b>${won(x.amount)}</b>${x.note?` <span class="hint">${esc(x.note)}</span>`:""}</li>`).join("")}</ul></div>`:"";
  if(cdXFresh||cdXDay!==d){cdX=xs.map(x=>({kind:x.kind,amount:comma(x.amount),note:x.note}));cdXDay=d;cdXFresh=false;}
  const opts=k=>[...new Set([...X_KINDS,k])].map(o=>`<option${o===k?" selected":""}>${esc(o)}</option>`).join("");
  return`<div class="cd-x"><h4>추가 수당 <span class="hint">있는 날만 · 일당과 따로 더해져요</span></h4>
    ${cdX.map((x,i)=>`<div class="cd-xrow"><select class="cd-xk" data-cdx="${i}" data-f="kind" data-fk="cdx:${i}:k" aria-label="추가 수당 ${i+1} 항목">${opts(x.kind)}</select><input class="won cd-xa" inputmode="numeric" data-cdx="${i}" data-f="amount" data-fk="cdx:${i}:a" value="${esc(x.amount)}" placeholder="금액(원)" aria-label="추가 수당 ${i+1} 금액"><input class="cd-xn" data-cdx="${i}" data-f="note" data-fk="cdx:${i}:n" maxlength="60" value="${esc(x.note)}" placeholder="메모 (선택)" aria-label="추가 수당 ${i+1} 메모"><button class="btn ghost sm cd-xdel" type="button" data-cdxdel="${i}" aria-label="추가 수당 ${i+1} 빼기">빼기</button></div>`).join("")}
    ${cdX.length<X_MAX?`<button class="btn ghost sm" type="button" id="cd-xadd">+ 추가 수당 넣기</button>`:""}</div>`;}
/* 저장할 추가 수당: 금액도 메모도 없는 줄은 뺌. 틀리면 {err} */
function cdXRead(){const out=[];
  for(const x of cdX){const a=toNum(x.amount),note=String(x.note||"").trim().slice(0,60);if(!a&&!note)continue;
    if(!a||a>5000000)return{err:`추가 수당(${x.kind}) 금액을 원 단위로 적어 주세요. (예: 50,000)`};
    out.push({kind:String(x.kind||"기타").slice(0,20),amount:a,...(note?{note}:{})});}
  return{list:out};}
async function cdSave(btn){const n=crewAs,d=$("cd-day").value,amt=toNum($("cd-amt").value),note=$("cd-note").value.trim().slice(0,100),js=$("cd-job");
  cdOk="";cdErr="";
  if(!isDate(d)||d>TODAY)cdErr="날짜를 확인해 주세요. 오늘까지만 등록할 수 있어요.";
  else if(!amt||amt>5000000)cdErr="일당을 원 단위로 적어 주세요. (예: 250,000)";
  const xr=day16&&!cdErr?cdXRead():{list:null};if(xr.err)cdErr=xr.err;
  if(cdErr){mineLast="";renderMine();return;}
  const cur=cdays.find(r=>r.crew===n&&r.day===d),row={crew:n,day:d,amount:amt,note,job_id:js&&js.value||null,by_name:(userName||n).slice(0,40),updated_at:new Date().toISOString(),...(xr.list?{extras:xr.list}:{})};
  btn.disabled=true;
  const res=cur?await sb.from("crew_days").update(row).eq("id",cur.id).select():await sb.from("crew_days").insert(row).select();
  btn.disabled=false;
  if(res.error||!res.data||!res.data[0]){const t=res.error?`${res.error.code} ${res.error.message}`:"";
    cdErr=/23505|duplicate/i.test(t)?"이 날짜는 다른 계정으로 이미 등록돼 있어요. 사무실에 말씀해 주세요.":/23514|extras/i.test(t)?"추가 수당 금액과 메모를 확인해 주세요. (한 날 8개까지, 메모 60자까지)":!res.error||/42501|row-level|policy/i.test(t)?"지급 완료된 날이라 고칠 수 없어요.":"저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";
    if(!res.error)loadCdays().then(render);mineLast="";renderMine();return;}
  const saved=normCd(res.data[0]);cdPut(saved);cdDay=d;cdFresh=cdXFresh=true;cdOk=`✓ ${fmtW(d)} 일당 ${won(amt)}${saved.xs?` + 추가 수당 ${won(saved.xs)}`:""}을 ${cur?"고쳤어요":"등록했어요"}.`;mineLast="";render();}
/* 일당 안 넣은 날: 줄마다 등록, 또는 모두 등록 (적던 다른 줄 금액은 그대로 둠) */
async function cdQuick(days,btn){const n=crewAs;if(!n||isAdmin)return;cdOk="";cdErr="";
  const items=days.map(d=>({d,amt:toNum((document.querySelector(`[data-cdm="${d}"]`)||{}).value||"")})),bad=items.filter(x=>!x.amt||x.amt>5000000);
  if(bad.length){cdErr=`${bad.map(x=>fmt(x.d)).join(", ")} 일당을 원 단위로 적어 주세요. (예: 250,000)`;mineLast="";renderMine();return;}
  if(btn)btn.disabled=true;let okN=0,sum=0;const fail=[];
  for(const x of items){const res=await sb.from("crew_days").insert({crew:n,day:x.d,amount:x.amt,note:"",job_id:null,by_name:(userName||n).slice(0,40),updated_at:new Date().toISOString()}).select();
    if(res.error||!res.data||!res.data[0])fail.push(x.d);else{cdPut(normCd(res.data[0]));okN++;sum+=x.amt;}}
  if(btn&&btn.isConnected)btn.disabled=false;
  if(fail.length){cdErr=`${fail.map(fmt).join(", ")} 일당은 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.`;loadCdays().then(render);}
  if(okN)cdOk=okN===1&&items.length===1?`✓ ${fmtW(items[0].d)} 일당 ${won(items[0].amt)}을 등록했어요.`:`✓ ${okN}일 일당 ${won(sum)}을 등록했어요.`;
  mineLast="";render();}
document.addEventListener("click",async e=>{
  if(e.target.id==="cd-save"){cdSave(e.target);return;}
  const q=e.target.closest("[data-cdq]");if(q){cdQuick([q.dataset.cdq],q);return;}
  if(e.target.id==="cd-all"){cdQuick([...document.querySelectorAll("#mineBody [data-cdm]")].map(i=>i.dataset.cdm),e.target);return;}
  const del=e.target.id==="cd-del"?e.target:null;
  if(del){const cur=cdGet(crewAs,cdD());if(!cur)return;
    if(del.dataset.armed!=="1"){del.dataset.armed="1";del.textContent="정말 지우기";setTimeout(()=>{if(del.isConnected){del.dataset.armed="";del.textContent="지우기";}},4000);return;}
    del.disabled=true;const {data,error}=await sb.from("crew_days").delete().eq("id",cur.id).select();
    if(error||!data||!data.length){cdErr=error?"지우지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.":"지급 완료된 날이라 지울 수 없어요.";cdOk="";mineLast="";renderMine();return;}
    cdays=cdays.filter(r=>r.id!==cur.id);cdIdx=null;laborCache=null;cdFresh=cdXFresh=true;cdErr="";cdOk=`${fmtW(cur.day)} 일당을 지웠어요.`;mineLast="";render();return;}
  const dd=e.target.closest("[data-cdday]");if(dd){cdDay=dd.dataset.cdday;cdErr="";cdOk="";cdFresh=cdXFresh=true;mineLast="";renderMine();
    const f=$("cd-amt");if(f)f.closest(".mine-pay").scrollIntoView({block:"start",behavior:"smooth"});return;}
  const ad=e.target.closest("[data-cddel]");if(ad){
    if(ad.dataset.armed!=="1"){ad.dataset.armed="1";ad.textContent="정말 지우기";setTimeout(()=>{if(ad.isConnected){ad.dataset.armed="";ad.textContent="지우기";}},4000);return;}
    ad.disabled=true;const id=ad.dataset.cddel,{data,error}=await sb.from("crew_days").delete().eq("id",id).select();
    if(error||!data||!data.length){ad.disabled=false;ad.textContent="지우지 못함";return;}
    cdays=cdays.filter(r=>r.id!==id);cdIdx=null;laborCache=null;render();}});
document.addEventListener("change",e=>{if(e.target.id!=="cd-day")return;const v=e.target.value;
  if(isDate(v)&&v<=TODAY){cdDay=v;cdErr="";cdOk="";}else{cdErr="오늘까지의 날짜만 고를 수 있어요.";cdOk="";}
  cdFresh=cdXFresh=true;mineLast="";renderMine();});
/* 추가 수당 줄: 넣기 · 빼기 · 적는 값은 cdX에 바로 (화면이 새로 그려져도 그대로) */
document.addEventListener("click",e=>{
  if(e.target.id==="cd-xadd"){if(cdX.length>=X_MAX)return;const used=new Set(cdX.map(x=>x.kind));cdX.push({kind:X_KINDS.find(k=>!used.has(k))||"기타",amount:"",note:""});
    cdErr="";mineLast="";renderMine();const f=document.querySelector(`#mineBody [data-fk="cdx:${cdX.length-1}:a"]`);if(f)f.focus();return;}
  const xd=e.target.closest("[data-cdxdel]");if(xd){cdX.splice(+xd.dataset.cdxdel,1);mineLast="";renderMine();}});
["input","change"].forEach(t=>document.addEventListener(t,e=>{const el=e.target;if(!el.dataset||el.dataset.cdx===undefined||!el.closest("#mineBody"))return;
  const x=cdX[+el.dataset.cdx];if(x)x[el.dataset.f]=el.value;}));
/* 관리자: 지급 완료를 체크하면 그 사람·그 달 등록 일당을 잠그고, 풀면 다시 열어 줌 */
function cdLock(list,on){const ids=list.filter(r=>r.locked!==on).map(r=>r.id);if(!day11||!ids.length)return;
  sb.from("crew_days").update({locked:on}).in("id",ids).then(({error})=>{if(!error){cdays=cdays.map(r=>ids.includes(r.id)?{...r,locked:on}:r);cdIdx=null;render();}});}

/* 내 정보: 직원 계정은 시공자 화면 켜기/끄기(계정에 저장), 관리자는 미리 보기 */
function nmCrewHtml(){const opts=n=>[...new Set([...CREW,...(n?[n]:[])])].map(c=>`<option${c===n?" selected":""}>${esc(c)}</option>`).join("");
  if(isAdmin)return`<h3>시공자 화면 미리 보기</h3><p class="hint">시공팀장·현장 소장 계정이 보는 화면이에요. ${upd13?`아래 <b>직원 계정</b>에서 시공자로 정한 계정은 앱이 이 화면으로만 열려요.`:`그 사람의 직원 계정으로 로그인한 뒤 여기 <b>내 정보</b>에서 이름을 고르면, 그 계정은 앱이 이 화면으로 열려요.`}</p>
    <div class="nm-crow"><select id="nmCrewSel" aria-label="시공자"><option value="">시공자 고르기</option>${opts(crewAs)}</select><button class="btn sm" type="button" id="nmCrewGo">미리 보기</button>${crewAs?`<button class="btn ghost sm" type="button" id="nmCrewOff">미리 보기 끝내기</button>`:""}</div><div class="err" id="nmCrewErr" hidden></div>${acctHtml()}`;
  if(upd13)return crewLocked()?`<h3>시공자 화면</h3><p class="hint">이 계정은 <b>${esc(myCrewName)}</b> 시공자 계정이에요. 이름과 화면은 사장님이 정해요. 바뀌어야 하면 사장님께 말씀해 주세요.</p>`:"";
  return`<h3>시공자 화면</h3><p class="hint">시공팀장·현장 소장 계정이면 자기 이름을 골라 두세요. 앱이 자기 일정·주소·출입번호·도면을 보고 사진·체크리스트를 올리는 화면으로 열려요. 이 계정으로 로그인한 모든 기기에 같이 적용돼요.</p>
    <div class="nm-crow"><select id="nmCrewSel" aria-label="시공자 이름"><option value="">안 씀 (사무실 화면)</option>${opts(userCrew)}</select><button class="btn sm" type="button" id="nmCrewGo">저장</button></div><div class="err" id="nmCrewErr" hidden></div>`;}
/* 관리자: 로그인 계정마다 쓰임 정하기 (업데이트 13). 계정 자체는 Supabase → Authentication → Users에서 만듦 */
const ymdOf=t=>{const d=new Date(t);return isNaN(d)?"":`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
const acctNew=()=>(acctList||[]).filter(a=>!a.admin&&!a.role);
function acctHtml(){
  if(!upd13)return`<h3>직원 계정</h3><p class="hint">시공자 계정을 내 일정 화면에만 묶어 두려면 Supabase 업데이트 13을 한 번 해야 해요. <a href="https://github.com/nestfurniture/nest-schedule/blob/main/supabase/update-13.sql" target="_blank" rel="noopener">업데이트 SQL 열기</a>에서 내용을 복사해 Supabase → SQL Editor에 붙여넣고 Run 하세요.</p>`;
  if(!acctList)return`<h3>직원 계정</h3><p class="hint">불러오는 중…</p>`;
  const opts=a=>{const cur=a.role==="crew"?"c:"+a.crew:a.role||"",names=[...new Set([...CREW,...(a.crew?[a.crew]:[])])];
    return`<option value=""${cur?"":" selected"}>정하지 않음 (못 들어옴)</option><option value="office"${cur==="office"?" selected":""}>사무실 직원</option>${names.map(n=>`<option value="c:${esc(n)}"${cur==="c:"+n?" selected":""}>시공자 · ${esc(n)}</option>`).join("")}`;};
  const perm=a=>upd18?`<div class="ac-perm"${a.role==="crew"?"":" hidden"}><label class="ac-chk"><input type="checkbox" data-acwage${a.wage_self?" checked":""}> 일당 직접 입력</label><label class="ac-chk"><input type="checkbox" data-accal${a.cal_all?" checked":""}> 달력 보기</label></div>`:"";
  const t19=acctList.some(a=>"title" in a),tOpts=[...new Set([...TD_POS_HINT,...acctList.map(a=>String(a.title||"").trim())].filter(Boolean))];
  const ttl=a=>t19?`<input class="ac-title" data-actitle value="${esc(a.title||"")}" maxlength="20" list="acTitleOpts" autocomplete="off" placeholder="직책 (${a.role==="crew"?"시공자":"사무실"})" aria-label="${esc(a.email)} 직책">`:"";
  const nm=a=>upd17?`<input class="ac-name" data-acname value="${esc(a.name||"")}" maxlength="20" autocomplete="off" placeholder="이름 (예: 홍길동)" aria-label="${esc(a.email)} 이름">`:"";
  const row=a=>`<li class="ac-row" data-uid="${esc(a.id)}"${a.admin?` data-admin="1"`:""}><div class="ac-who"><div class="ac-top"><b>${esc(a.name||a.email)}</b>${!a.admin&&!a.role?`<span class="tag late">새 계정</span>`:""}</div>${a.name?`<span class="hint">${esc(a.email)}</span>`:""}<span class="hint">${a.last_in?`마지막 로그인 ${fmt(ymdOf(a.last_in))}`:"아직 로그인 안 함"}</span></div>
    ${a.admin?(upd17?`<div class="ac-set ac-nm">${nm(a)}<span class="tag ok">관리자${t19?" · 대표":""}</span><button class="btn sm" type="button" data-acsave>저장</button></div>`:`<span class="tag ok">관리자${t19?" · 대표":""}</span>`)
      :`<div class="ac-set${upd17?" ac-nm":""}">${nm(a)}<select data-acsel aria-label="${esc(a.email)} 쓰임">${opts(a)}</select>${ttl(a)}<button class="btn sm" type="button" data-acsave>저장</button>${perm(a)}</div>`}
    ${acctOk===a.id?`<p class="cd-ok ac-msg">✓ 저장했어요.</p>`:""}</li>`;
  return`<h3>직원 계정</h3><p class="hint">로그인 계정마다 ${upd17?"이름과 ":""}쓰임을 정해요. ${upd17?"이름은 그 사람 화면 위에 'ㅇㅇㅇ님'으로 보여요. ":""}<b>사무실 직원</b>은 돈을 뺀 사무실 화면, <b>시공자</b>는 그 이름의 내 일정 화면만 열려요(다른 화면으로 못 넘어가요). 정하지 않은 새 계정은 로그인해도 아무것도 못 봐요. 계정은 Supabase → Authentication → Users에서 만들어요.</p>
    ${upd18===false?`<p class="hint ac-18">시공자마다 <b>일당 직접 입력</b> · <b>달력 보기</b>를 정하려면 Supabase 업데이트 18을 한 번 해야 해요. <a href="https://github.com/nestfurniture/nest-schedule/blob/main/supabase/update-18.sql" target="_blank" rel="noopener">업데이트 SQL 열기</a>에서 내용을 복사해 Supabase → SQL Editor에 붙여넣고 Run 한 뒤, 이 창을 닫았다 다시 여세요.</p>`:""}
    ${upd17===false?`<p class="hint ac-17">계정마다 이름을 적으려면 Supabase 업데이트 17을 한 번 해야 해요. <a href="https://github.com/nestfurniture/nest-schedule/blob/main/supabase/update-17.sql" target="_blank" rel="noopener">업데이트 SQL 열기</a>에서 내용을 복사해 Supabase → SQL Editor에 붙여넣고 Run 한 뒤, 이 창을 닫았다 다시 여세요.</p>`:""}
    ${t19?`<p class="hint ac-19">직책은 오늘 할 일 화면의 할 일 목록을 나눠요. 같은 직책인 사람은 같은 목록을 함께 봐요. 관리자는 언제나 <b>대표</b>예요.</p><datalist id="acTitleOpts">${tOpts.map(t=>`<option value="${esc(t)}">`).join("")}</datalist>`:""}
    <ul class="ac-list">${acctList.map(row).join("")}</ul>${acctErr?`<p class="err">${esc(acctErr)}</p>`:""}`;}
document.addEventListener("click",async e=>{
  const sv=e.target.closest("[data-acsave]");
  if(sv){const li=sv.closest("[data-uid]"),id=li.dataset.uid,a=(acctList||[]).find(x=>x.id===id)||{},sel=li.querySelector("[data-acsel]"),ni=li.querySelector("[data-acname]");
    sv.disabled=true;acctErr="";acctOk="";let bad="";
    if(ni){const name=ni.value.trim().replace(/님$/,"").slice(0,20);
      if(name!==(a.name||"")){const {data,error}=await sb.rpc("set_account_name",{p_user:id,p_name:name});
        if(error&&missing17(error)){upd17=false;bad="이름을 적으려면 Supabase 업데이트 17을 먼저 해 주세요.";}
        else if(error||!data||!data.ok)bad="이름을 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";
        else if(id===uid){userName=data.name||"";showWho();if(!$("nameSheet").hidden)$("nm-in").value=userName;}}}
    if(!bad&&sel){const v=sel.value,role=v.startsWith("c:")?"crew":v||"none",crew=v.startsWith("c:")?v.slice(2):"";
      const {data,error}=await sb.rpc("set_account",{p_user:id,p_role:role,p_crew:crew});
      if(error||!data||!data.ok)bad=data&&data.why==="admin"?"관리자 계정은 바꿀 수 없어요.":data&&data.why==="crew"?"시공자 이름을 확인해 주세요.":"저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";
      const wg=li.querySelector("[data-acwage]"),cl=li.querySelector("[data-accal]");
      if(!bad&&upd18&&role==="crew"&&wg&&cl&&(a.role!=="crew"||wg.checked!==!!a.wage_self||cl.checked!==!!a.cal_all)){
        const r=await sb.rpc("set_account_perm",{p_user:id,p_wage:wg.checked,p_cal:cl.checked});
        if(r.error&&missing18(r.error)){upd18=false;bad="일당 직접 입력 · 달력 보기는 Supabase 업데이트 18을 먼저 해 주세요.";}
        else if(r.error||!r.data||!r.data.ok)bad="일당 직접 입력 · 달력 보기를 저장하지 못했어요. 다시 눌러 주세요.";}
      const ti=li.querySelector("[data-actitle]"),tv=ti?ti.value.trim().replace(/\s+/g," ").slice(0,20):"";
      if(!bad&&ti&&role!=="none"&&tv!==String(a.title||"")){const r=await sb.rpc("set_account_title",{p_user:id,p_title:tv});
        if(r.error||!r.data||!r.data.ok)bad=r.data&&r.data.why==="boss"?"'대표'는 관리자 계정만 쓸 수 있어요. 다른 직책 이름을 적어 주세요.":"직책을 저장하지 못했어요. 다시 눌러 주세요.";
        else if(td19)loadTodos().then(tdRefresh);}}
    sv.disabled=false;if(bad)acctErr=bad;else acctOk=id;
    await loadAccts();return;}
  if(e.target.closest("[data-acopen]")){openName();setTimeout(()=>{const l=document.querySelector("#nmCrew .ac-list");if(l)l.scrollIntoView({block:"center"});},300);return;}
  if(e.target.id==="acctRe"){e.target.disabled=true;await loadAll();}});
document.addEventListener("change",e=>{const s=e.target;if(!s.matches||!s.matches("[data-acsel]"))return;const p=s.closest(".ac-row")&&s.closest(".ac-row").querySelector(".ac-perm");if(p)p.hidden=!s.value.startsWith("c:");});
function crewErr(t){$("nmCrewErr").textContent=t;$("nmCrewErr").hidden=false;}
document.addEventListener("click",async e=>{const id=e.target.id;
  if(id==="nmCrewGo"){const n=$("nmCrewSel").value;$("nmCrewErr").hidden=true;
    if(isAdmin){if(!n){crewErr("미리 볼 시공자를 골라 주세요.");return;}try{sessionStorage.setItem("nest-pv",n)}catch(er){}setCrewMode();closeName();tab("home");window.scrollTo(0,0);return;}
    if(upd13)return;const b=e.target;b.disabled=true;const {error}=await sb.auth.updateUser({data:{crew:n}});b.disabled=false;
    if(error){crewErr("저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");return;}
    userCrew=n;setCrewMode();closeName();tab("home");window.scrollTo(0,0);return;}
  if(id==="nmCrewOff"||id==="pvEnd"){try{sessionStorage.removeItem("nest-pv")}catch(er){}setCrewMode();if(!$("nameSheet").hidden)closeName();tab("cal");window.scrollTo(0,0);}});

/* Supabase: 로그인, 불러오기, 실시간 반영 */
async function checkAdmin(){
  const {data,error}=await sb.from("admins").select("user_id").eq("user_id",uid);
  migrated=!(error&&/admins|42P01|PGRST20/i.test(`${error.code} ${error.message}`));
  isAdmin=!error&&!!(data&&data.length);
  $("updNote").hidden=migrated;
  document.querySelectorAll(".admin-only").forEach(el=>el.hidden=!isAdmin);
  showWho();
}
async function loadAll(){
  if(!isAdmin&&adminChecked&&loaded){const was=`${upd13}|${myRole}|${myCrewName}|${myWage}|${myCal}`;await loadRole();
    if(`${upd13}|${myRole}|${myCrewName}|${myWage}|${myCal}`!==was){setCrewMode();tab(curTab||"home");}}
  if(acctWait()){jobs=[];files=[];checks={};cdays=[];cdIdx=null;CREW=[];loaded=true;$("status").hidden=true;render();return;}
  if(crewLocked())return loadCrew();
  if(isAdmin)loadAccts();
  const [{data:j,error:e1},{data:c},{data:fl},mo,ck]=await Promise.all([sb.from("jobs").select("*"),sb.from("crew").select("name").order("created_at"),sb.from("files").select("*").order("created_at"),
    isAdmin?sb.from("job_money").select("*"):Promise.resolve({data:[]}),sb.from("checklists").select("*"),loadLib(),loadWage(),loadExpenses(),loadEst(),loadCdays(),loadBank(),loadAs(),loadTodos()]);
  if(e1){$("status").textContent="현장을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.";$("status").hidden=false;return;}
  $("status").hidden=true;
  jobs=(j||[]).map(r=>norm(r.id,r));CREW=(c||[]).map(r=>r.name);files=fl||[];laborCache=null;
  if(!mo.error){money={};(mo.data||[]).forEach(r=>{money[r.job_id]=normMoney(r.data)});}
  cl04=!(ck.error&&/checklists|42P01|PGRST20/i.test(`${ck.error.code} ${ck.error.message}`));
  if(!ck.error){checks={};(ck.data||[]).forEach(r=>{checks[r.job_id]=r});}
  loaded=true;render();renderBackup();specStatus();autoDue();autoCt();if(isAdmin)bankAutoRun();
  if(!$("form").hidden&&editing){renderFiles();renderPhotos();renderCl();}
  if(pendingLink){const q=pendingLink;pendingLink="";applyLink(q);}
}
/* 시공자 계정 (업데이트 13): 현장은 crew_jobs()로 자기 현장의 시공 칸만, 파일·체크리스트는 서버가 자기 현장 것만 줌.
   돈·명단·시방서·알림·자동 계산은 안 부름. 현장 변경은 실시간으로 안 오니 3분마다, 그리고 앱으로 돌아올 때 다시 불러옴 */
async function loadCrew(){
  const [{data:j,error:e1},{data:fl},ck]=await Promise.all([sb.rpc("crew_jobs"),sb.from("files").select("*").order("created_at"),sb.from("checklists").select("*"),loadCdays(),loadTodos()]);
  if(e1){$("status").textContent="일정을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.";$("status").hidden=false;return;}
  $("status").hidden=true;
  jobs=(j||[]).filter(r=>r&&r.id).map(r=>norm(r.id,r));CREW=[];files=fl||[];money={};laborCache=null;
  cl04=!(ck.error&&/checklists|42P01|PGRST20/i.test(`${ck.error.code} ${ck.error.message}`));
  checks={};if(!ck.error)(ck.data||[]).forEach(r=>{checks[r.job_id]=r});
  loaded=true;if($("crewTabs").hidden===(canCal()&&!acctWait()))showMine();render();}
let channel=null;
/* 앱을 처음 켰을 때만 '오늘'부터. 로그인 확인은 앱으로 돌아올 때마다 다시 오므로(SIGNED_IN) 이미 켜져 있으면 화면을 그대로 둠.
   휴대폰이 앱을 잠깐 내렸다가 다시 띄우는(새로 읽는) 경우에도 같은 실행 중이면(sessionStorage) 보던 화면으로 돌아감 */
let startedFor="",adminChecked=false;
async function startApp(session){const id=session.user.id||"";
  if(startedFor===id&&!$("app").hidden)return;startedFor=id;
  $("login").hidden=true;$("app").hidden=false;userEmail=session.user.email||"";uid=id;userName=metaName(session.user);showWho();userCrew=metaCrew(session.user);
  sb.auth.getUser().then(({data})=>{if(data&&data.user&&uid===data.user.id){userName=metaName(data.user);showWho();
    const c=metaCrew(data.user);if(c!==userCrew&&adminChecked){userCrew=c;const was=crewAs;setCrewMode();if(was!==crewAs)tab(curTab);}else userCrew=c;}}).catch(()=>{});
  await checkAdmin();await loadRole();adminChecked=true;setCrewMode();
  let cur="";try{cur=sessionStorage.getItem("nest-cur")||""}catch(e){}
  tab(VIEWS.includes(cur)?cur:"home");
  loadAll();
  if(!channel){channel=sb.channel("nest");["jobs","crew","files","job_money","checklists"].forEach(tb=>channel.on("postgres_changes",{event:"*",schema:"public",table:tb},loadAll));channel.subscribe();}
  if(!crewPoll)crewPoll=setInterval(()=>{if(!document.hidden&&!$("app").hidden&&(crewLocked()||acctWait()))loadAll();},180e3);
}
function showLogin(){startedFor="";userName="";userCrew="";crewAs="";upd13=false;upd17=null;upd18=null;myWage=true;myCal=false;crewView="mine";myRole="";myCrewName="";acctList=null;acctErr="";acctOk="";clearInterval(crewPoll);crewPoll=null;document.body.classList.remove("acct-wait");adminChecked=false;mineLast="";cdays=[];day11=true;day16=null;cdX=[];cdXDay=null;cdXFresh=false;cdIdx=null;cdDay="";cdErr="";cdOk="";if(cdChan){sb.removeChannel(cdChan);cdChan=null;}document.body.classList.remove("crew-on");$("view-mine").hidden=true;try{sessionStorage.removeItem("nest-pv")}catch(e){}$("nameSheet").hidden=true;document.body.style.overflow="";try{sessionStorage.removeItem("nest-cur")}catch(e){}$("app").hidden=true;$("pushSheet").hidden=true;$("login").hidden=false;isAdmin=false;$("gnav").hidden=true;document.body.classList.remove("gnav-on");money={};wage={rates:normRates(),months:{}};pay08=true;laborCache=null;if(wageChan){sb.removeChannel(wageChan);wageChan=null;}expenses=[];pay09=true;if(expChan){sb.removeChannel(expChan);expChan=null;}ests=[];est10=true;coFilled=false;bankReset();asReset();tdReset();if(estChan){sb.removeChannel(estChan);estChan=null;}if(!$("estSheet").hidden)closeEst(true);if(channel){sb.removeChannel(channel);channel=null;}if(specChan){sb.removeChannel(specChan);specChan=null;}clearTimeout(specPoll);specLib={};specAuto=null;specAt=0;specAutoRan=false;mediaRan=false;}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("l-err").hidden=true;$("l-btn").disabled=true;
  const {error}=await sb.auth.signInWithPassword({email:$("l-email").value.trim(),password:$("l-pw").value});
  $("l-btn").disabled=false;
  if(error){$("l-err").textContent="이메일이나 비밀번호가 맞지 않아요.";$("l-err").hidden=false;}});
$("logoutBtn").onclick=async()=>{$("logoutBtn").disabled=true;await forgetPush();$("logoutBtn").disabled=false;sb.auth.signOut();};
/* 앱으로 돌아오면 새 내용을 불러옴. 날짜가 바뀌었으면(밤새 켜 둔 경우) 오늘 날짜만 바꾸고 보던 화면·입력하던 내용은 그대로 */
const dayNow=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
document.addEventListener("visibilitychange",()=>{if(document.hidden||$("app").hidden)return;
  const d=dayNow();if(d!==TODAY){TODAY=d;laborCache=null;}loadAll();if(curTab==="bank")bankStatus();});

bankInit();asInit();tdInit();
(function boot(){
  const cfg=window.NEST_CONFIG||{};
  if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY||!window.supabase){$("setup").hidden=false;return;}
  sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  sb.auth.getSession().then(({data})=>data.session?startApp(data.session):showLogin());
  sb.auth.onAuthStateChange((ev,session)=>{if(ev==="SIGNED_IN"&&session)startApp(session);if(ev==="SIGNED_OUT")showLogin();});
  if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
