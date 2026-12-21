/* 직책별 할 일 — 오늘 할 일 화면 안 '할 일' 칸 (업데이트 19). 따로 화면은 없음 (사장님 요청 2026-12-21)
   todos 표: {id, pos 직책, body 할 일, note 메모, due 언제까지, job_id·job_name 현장, done, done_at, done_by, created_by, created_name, created_pos, created_at}
   대표(관리자) = 모든 직책 목록을 보고 적고 고침. 직원·시공자 = 자기 직책 목록 + 다른 직책에 부탁한 일.
   직책은 직원 계정에서 계정마다 정함(staff_roles.title, 비면 사무실 직원 = 사무실, 시공자 = 시공자). 관리자는 언제나 대표.
   누가 적었고 누가 끝냈는지는 서버(todo_stamp)가 채움. 지우기는 대표와 적은 사람만.
   app.js보다 먼저 읽고, app.js가 loadTodos · renderTodo · tdReset · tdInit 을 부름 */
let todos=[],td19=null,tdChan=null,tdMyPos="",tdRoles=[],tdSel="",tdOpenDone={},tdDraft={},tdUndo=null,tdErr="",tdRT=null,tdEd=null,tdFromEl=null;
const tdBusy=new Set();
const TD_POS_HINT=["사무실","실장","디자이너","시공팀장","시공자"];
const tdMissing=e=>/todos|my_pos|todo_roles|42P01|PGRST20|42883|schema cache/i.test(`${e&&e.code} ${e&&e.message}`);
const tdStr=(v,n)=>typeof v==="string"?v.slice(0,n):"";
function tdNorm(r){return{id:String(r.id),pos:tdStr(r.pos,20),body:tdStr(r.body,200),note:tdStr(r.note,2000),due:isDate(r.due)?r.due:"",
  job_id:r.job_id?String(r.job_id):"",job_name:tdStr(r.job_name,100),done:!!r.done,done_at:r.done_at||"",done_by:tdStr(r.done_by,40),
  created_by:r.created_by?String(r.created_by):"",created_name:tdStr(r.created_name,40),created_pos:tdStr(r.created_pos,20),created_at:r.created_at||""};}

/* 지금 화면의 내 직책 · 내 계정 (관리자가 시공자 화면 미리 보기 중이면 그 시공자) */
function tdPos(){if(isAdmin&&crewAs){const r=pvRow();return(r&&String(r.title||"").trim())||"시공자";}
  return isAdmin?"대표":tdMyPos;}
const tdWho=()=>isAdmin&&crewAs?((pvRow()||{}).id||""):uid;
const tdOn=()=>td19===true&&!!tdPos();
/* 직책 순서: 대표 → 계정에 정한 직책(사무실 쪽 → 시공 쪽, 흔한 직책은 위 순서대로) → 할 일에만 있는 직책 */
const TD_ORDER=["대표","실장","사무실","디자이너","시공팀장","시공자"];
function tdPosList(){const s=["대표",...tdRoles.map(r=>r.pos)];todos.forEach(t=>s.push(t.pos));const u=[...new Set(s.filter(Boolean))];
  const rk=p=>{const i=TD_ORDER.indexOf(p);return i<0?100+u.indexOf(p):i;};return u.sort((a,b)=>rk(a)-rk(b));}
function tdPeople(pos){if(!isAdmin||!acctList)return"";
  const ef=a=>a.admin?"대표":(String(a.title||"").trim()||(a.role==="office"?"사무실":a.role==="crew"?"시공자":""));
  return acctList.filter(a=>ef(a)===pos).map(a=>a.name||(a.role==="crew"?a.crew:"")||String(a.email||"").split("@")[0]).filter(Boolean).join(" · ");}

async function loadTodos(){if(!sb)return;
  const since=addDays(TODAY,-30);
  const [t,r,p]=await Promise.all([
    sb.from("todos").select("*").or(`done.eq.false,done_at.gte.${since}`).order("created_at"),
    sb.rpc("todo_roles"),
    isAdmin?Promise.resolve({data:"대표"}):sb.rpc("my_pos")]);
  if(t.error){if(tdMissing(t.error)){td19=false;todos=[];}return;}
  td19=true;todos=(t.data||[]).map(tdNorm);
  if(!r.error)tdRoles=(r.data||[]).map(x=>({pos:tdStr(x&&x.pos,20),n:+(x&&x.n)||0})).filter(x=>x.pos);
  if(!p.error)tdMyPos=tdStr(p.data,20);
  if(!tdChan)tdChan=sb.channel("nest-todo").on("postgres_changes",{event:"*",schema:"public",table:"todos"},tdReload).subscribe();}
function tdReload(){clearTimeout(tdRT);tdRT=setTimeout(()=>loadTodos().then(tdRefresh),400);}
const tdRefresh=()=>renderTodo();
function tdReset(){todos=[];td19=null;tdMyPos="";tdRoles=[];tdSel="";tdOpenDone={};tdDraft={};tdUndo=null;tdErr="";tdBusy.clear();clearTimeout(tdRT);
  if(tdChan){sb.removeChannel(tdChan);tdChan=null;}if(!$("tdSheet").hidden)closeTd();}

/* 한 줄 */
const tdLate=t=>!t.done&&!!t.due&&t.due<TODAY;
const tdSort=(a,b)=>(a.due?0:1)-(b.due?0:1)||(a.due||"").localeCompare(b.due||"")||(a.created_at||"").localeCompare(b.created_at||"");
const tdDoneSort=(a,b)=>(b.done_at||"").localeCompare(a.done_at||"");
function tdDue(t){if(!t.due)return"";const d=dayDiff(TODAY,t.due);
  if(t.done)return`<span class="td-due">${fmtW(t.due)}까지</span>`;
  return d<0?`<span class="td-due late">${fmtW(t.due)}까지 · ${-d}일 지남</span>`:d===0?`<span class="td-due soon">오늘까지</span>`:d===1?`<span class="td-due soon">내일까지</span>`:`<span class="td-due">${fmtW(t.due)}까지</span>`;}
function tdJob(t){if(!t.job_name&&!t.job_id)return"";const j=t.job_id&&jobs.find(x=>x.id===t.job_id);
  return j&&!crewAs?`<button type="button" class="linkish td-job" data-jv="${esc(j.id)}">${esc(j.name)}</button>`:`<span class="td-job">${esc(j?j.name:t.job_name)}</span>`;}
function tdItem(t,o={}){const from=t.created_pos&&t.created_pos!==t.pos&&!o.ask&&t.created_by!==tdWho();
  const meta=[tdDue(t),o.ask?`<span class="tag td-to">${esc(t.pos)}</span>`:"",tdJob(t),
    from?`<span class="td-from">적은 사람 ${esc(t.created_name||t.created_pos)}${t.created_name&&t.created_pos?`(${esc(t.created_pos)})`:""}</span>`:"",
    t.note?`<span class="td-note" title="${esc(t.note)}">메모</span>`:"",
    t.done?`<span class="td-by">✓ ${esc(t.done_by||"")}${t.done_at?` ${whenKo(t.done_at)}`:""}</span>`:o.ask?`<span class="td-by wait">아직 안 함</span>`:""].filter(Boolean);
  return`<li class="td-it${t.done?" done":""}${tdLate(t)?" late":""}"><label class="td-ck"><input type="checkbox" data-tdck="${esc(t.id)}"${t.done?" checked":""}${tdBusy.has(t.id)?" disabled":""} aria-label="${esc(t.body)} · 다 했으면 체크"></label>
    <div class="td-main"><button type="button" class="td-txt" data-tded="${esc(t.id)}">${esc(t.body)}</button>${meta.length?`<div class="td-meta">${meta.join("")}</div>`:""}</div></li>`;}
/* 적는 칸: 글자 한 줄 + Enter. key = 직책 이름 또는 "__ask"(다른 직책에 부탁). 날짜·현장·메모는 적은 뒤 할 일을 눌러서 */
function tdAddForm(key){const ask=key==="__ask",d=tdDraft[key]||{},me=tdPos();
  const others=ask?tdPosList().filter(p=>p!==me):[],pv=ask?(others.includes(d.pos)?d.pos:others[0]):"";
  const ph=ask?"부탁할 일 적고 Enter":key===me?"할 일 적고 Enter":`${key} 할 일 적고 Enter`;
  return`<form class="td-add${ask?" ask":""}" data-tdadd="${esc(key)}" novalidate>
    ${ask?`<select name="pos" aria-label="부탁할 직책">${others.map(p=>`<option${p===pv?" selected":""}>${esc(p)}</option>`).join("")}</select>`:""}
    <input name="body" maxlength="200" autocomplete="off" enterkeyhint="done" value="${esc(d.body||"")}" placeholder="${esc(ph)}" aria-label="${esc(ph)}">
    <button class="btn sm">${ask?"부탁":"추가"}</button></form>`;}

/* 할 일 칸: 사무실·대표는 오늘 할 일 화면(#hmTodo), 시공자는 내 일정 맨 위(#mineTodo).
   대표 = 직책 단추로 목록 고르기(적으면 고른 직책 목록에 들어감). 직원·시공자 = 내 직책 · 부탁한 일 */
function tdKeys(){const me=tdPos();if(isAdmin&&!crewAs)return tdPosList();return tdPosList().some(p=>p!==me)?[me,"__ask"]:[me];}
function tdBoxHtml(){
  if(td19===false)return isAdmin&&!crewAs?`<h3>할 일</h3><div class="update">직책별 할 일을 쓰려면 Supabase 업데이트 19를 한 번 해야 해요. <a href="https://github.com/nestfurniture/nest-schedule#업데이트-19-직책별-할-일-적용" target="_blank" rel="noopener">README 업데이트 19</a>에 있는 SQL을 Supabase → SQL Editor에 붙여넣고 Run 한 뒤 새로고침하세요.</div>`:"";
  if(!tdOn())return"";
  const me=tdPos(),who=tdWho(),keys=tdKeys(),sel=keys.includes(tdSel)?tdSel:keys[0],ask=sel==="__ask",boss=isAdmin&&!crewAs;
  const listOf=k=>k==="__ask"?todos.filter(t=>t.pos!==me&&t.created_by===who):todos.filter(t=>t.pos===k);
  const list=listOf(sel),open=list.filter(t=>!t.done).sort(tdSort),done=list.filter(t=>t.done).sort(tdDoneSort),sd=!!tdOpenDone[sel];
  const chips=keys.length>1?`<div class="summary td-chips" role="group" aria-label="목록 고르기">${keys.map(k=>{const l=listOf(k),n=l.filter(t=>!t.done).length,lt=l.filter(tdLate).length;
    return`<button type="button" class="chip${k===sel?" on":""}${lt&&k!==sel?" late":""}" data-tdsel="${esc(k)}" aria-pressed="${k===sel}">${esc(k==="__ask"?"부탁한 일":k)} <b>${n}</b></button>`;}).join("")}</div>`:"";
  const late=open.filter(tdLate).length,ppl=boss&&!ask?tdPeople(sel):"";
  const un=tdUndo&&list.find(t=>t.id===tdUndo.id&&t.done);
  return`<h3>할 일 <span class="hint">${keys.length>1?"":`${esc(me)} · `}남은 일 ${open.length}개${late?` · <b class="td-late">마감 지남 ${late}개</b>`:""}</span></h3>
    ${chips}${ppl?`<p class="hint td-ppl">${esc(sel)} · ${esc(ppl)}</p>`:""}${tdErr?`<p class="err">${esc(tdErr)}</p>`:""}
    ${tdAddForm(sel)}
    ${un?`<p class="td-undo">‘${esc(un.body)}’ 다 했어요 <button type="button" class="linkish" data-tdundo="${esc(un.id)}">되돌리기</button></p>`:""}
    <ul class="td-list">${open.map(t=>tdItem(t,{ask})).join("")||`<li class="td-empty">${ask?"부탁한 일 중 남은 게 없어요.":"남은 할 일이 없어요."}</li>`}</ul>
    ${done.length?`<button type="button" class="linkish td-dtog" data-tdtog="${esc(sel)}" aria-expanded="${sd}">${sd?"완료한 일 접기":`완료한 일 ${done.length}개 보기`} <span class="hint">· 최근 30일</span></button>${sd?`<ul class="td-list td-dl">${done.map(t=>tdItem(t,{ask})).join("")}</ul>`:""}`:""}`;}
const tdLast={};
function renderTodo(){const crew=!!crewAs||acctWait(),box=$(crew?"mineTodo":"hmTodo"),other=$(crew?"hmTodo":"mineTodo");if(!box)return;
  if(other&&(other.innerHTML||!other.hidden)){other.hidden=true;other.innerHTML="";tdLast[other.id]="";}
  const h=acctWait()||!loaded?"":tdBoxHtml();if(h===tdLast[box.id]&&box.hidden===!h)return;
  const k=tdKeepFocus();tdLast[box.id]=h;box.innerHTML=h;box.hidden=!h;tdRestoreFocus(k);}
/* 다시 그려도 적던 칸에 그대로 (실시간으로 다른 사람이 체크해도 입력이 안 날아가게) */
function tdKeepFocus(){const a=document.activeElement,f=a&&a.closest&&a.closest("[data-tdadd]");
  return f&&a.name?{key:f.dataset.tdadd,name:a.name,s:a.selectionStart}:null;}
function tdRestoreFocus(k){if(!k)return;const f=document.querySelector(`#${crewAs||acctWait()?"mineTodo":"hmTodo"} [data-tdadd="${CSS.escape(k.key)}"]`),el=f&&f.elements[k.name];
  if(!el)return;el.focus({preventScroll:true});try{if(k.s!=null&&el.setSelectionRange)el.setSelectionRange(k.s,k.s);}catch(e){}}

/* 적기 · 체크 · 되돌리기 */
async function tdAdd(form){const key=form.dataset.tdadd,ask=key==="__ask",body=form.elements.body.value.trim().replace(/\s+/g," ").slice(0,200);
  if(!body){form.elements.body.focus();return;}
  const pos=ask?form.elements.pos.value:key;if(!pos)return;
  const btn=form.querySelector("button");if(btn.disabled)return;btn.disabled=true;
  const {data,error}=await sb.from("todos").insert({pos,body}).select().single();
  btn.disabled=false;
  if(error||!data){tdErr=error&&tdMissing(error)?"업데이트 19를 먼저 해야 해요.":"저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";if(error&&tdMissing(error))td19=false;}
  else{tdErr="";const r=tdNorm(data);todos=todos.filter(t=>t.id!==r.id).concat([r]);tdDraft[key]={pos:ask?pos:"",body:""};tdUndo=null;}
  tdRefresh();
  const f=document.querySelector(`#${crewAs?"mineTodo":"hmTodo"} [data-tdadd="${CSS.escape(key)}"]`);if(f&&!error)f.elements.body.focus({preventScroll:true});}
async function tdToggle(id,on){const t=todos.find(x=>x.id===id);if(!t||tdBusy.has(id))return;
  const prev={...t};tdBusy.add(id);Object.assign(t,{done:on,done_at:on?new Date().toISOString():"",done_by:on?String(userName||userEmail.split("@")[0]||""):""});
  tdUndo=on?{id}:null;tdRefresh();
  const {data,error}=await sb.from("todos").update({done:on}).eq("id",id).select().maybeSingle();
  tdBusy.delete(id);
  const cur=todos.find(x=>x.id===id);
  if(error||!data){if(cur)Object.assign(cur,prev);if(tdUndo&&tdUndo.id===id)tdUndo=null;tdErr="저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";}
  else{tdErr="";if(cur)Object.assign(cur,tdNorm(data));}
  tdRefresh();}
document.addEventListener("submit",e=>{const f=e.target.closest&&e.target.closest("[data-tdadd]");if(!f)return;e.preventDefault();tdAdd(f);});
["input","change"].forEach(ev=>document.addEventListener(ev,e=>{const el=e.target,f=el.closest&&el.closest("[data-tdadd]");if(!f||!el.name)return;
  const k=f.dataset.tdadd;tdDraft[k]={...(tdDraft[k]||{}),[el.name]:el.value};}));
document.addEventListener("change",e=>{const c=e.target.closest&&e.target.closest("[data-tdck]");if(!c)return;tdToggle(c.dataset.tdck,c.checked);});
document.addEventListener("click",e=>{const t=e.target;
  const s=t.closest("[data-tdsel]");if(s){tdSel=s.dataset.tdsel;tdUndo=null;renderTodo();return;}
  const tg=t.closest("[data-tdtog]");if(tg){const k=tg.dataset.tdtog;tdOpenDone[k]=!tdOpenDone[k];renderTodo();return;}
  const u=t.closest("[data-tdundo]");if(u){const id=u.dataset.tdundo;tdUndo=null;tdToggle(id,false);return;}
  const ed=t.closest("[data-tded]");if(ed){openTd(ed.dataset.tded);return;}});

/* 할 일 고치기 창 */
const tdCanMove=t=>isAdmin||t.created_by===uid;
function openTd(id){const t=todos.find(x=>x.id===id);if(!t)return;
  tdEd={id,del:false,busy:false};
  $("td-body").value=t.body;$("td-due").value=t.due;$("td-note").value=t.note;$("td-done").checked=t.done;
  const P=[...new Set([t.pos,...tdPosList()])];
  $("td-posbox").innerHTML=isAdmin&&!crewAs
    ?`<input id="td-pos" list="tdPosOpts" maxlength="20" autocomplete="off" value="${esc(t.pos)}"><datalist id="tdPosOpts">${[...new Set([...P,...TD_POS_HINT])].map(p=>`<option value="${esc(p)}">`).join("")}</datalist>`
    :`<select id="td-pos"${tdCanMove(t)?"":" disabled"}>${P.map(p=>`<option${p===t.pos?" selected":""}>${esc(p)}</option>`).join("")}</select>`;
  const live=jobs.filter(j=>!ended(j)||j.id===t.job_id).sort((a,b)=>String(b.i.start||b.createdAt||"").localeCompare(String(a.i.start||a.createdAt||"")));
  $("td-job").innerHTML=`<option value="">없음</option>${t.job_id&&!jobs.some(j=>j.id===t.job_id)?`<option value="${esc(t.job_id)}" selected>${esc(t.job_name||"지난 현장")}</option>`:""}`
    +live.map(j=>`<option value="${esc(j.id)}"${j.id===t.job_id?" selected":""}>${esc(j.name)}${j.item?` · ${esc(j.item)}`:""}</option>`).join("");
  const info=[t.created_name||t.created_pos?`적은 사람 ${esc(t.created_name||"")}${t.created_pos?` (${esc(t.created_pos)})`:""}${t.created_at?` · ${whenKo(t.created_at)}`:""}`:"",
    t.done&&t.done_by?`다 한 사람 ${esc(t.done_by)}${t.done_at?` · ${whenKo(t.done_at)}`:""}`:""].filter(Boolean);
  $("td-info").innerHTML=info.join("<br>");$("td-info").hidden=!info.length;
  $("td-err").hidden=true;$("td-save").disabled=false;
  const canDel=isAdmin||t.created_by===uid;$("td-del").hidden=!canDel;$("td-del").disabled=false;$("td-del").textContent="이 할 일 지우기";
  tdFromEl=document.activeElement;$("tdSheet").hidden=false;document.body.style.overflow="hidden";}
function closeTd(){$("tdSheet").hidden=true;tdEd=null;if(["jobSheet","daySheet","asSheet"].every(s=>!$(s)||$(s).hidden))document.body.style.overflow="";
  if(tdFromEl&&tdFromEl.isConnected&&tdFromEl.focus)tdFromEl.focus({preventScroll:true});tdFromEl=null;}
const tdErrShow=m=>{$("td-err").textContent=m;$("td-err").hidden=!m;};
async function tdSave(){const e=tdEd;if(!e||e.busy)return;const t=todos.find(x=>x.id===e.id);if(!t){closeTd();return;}
  const body=$("td-body").value.trim().replace(/\s+/g," ").slice(0,200),pos=$("td-pos").value.trim().replace(/\s+/g," ").slice(0,20),due=$("td-due").value,jid=$("td-job").value;
  if(!body){tdErrShow("할 일을 적어 주세요.");$("td-body").focus();return;}
  if(!pos){tdErrShow("직책을 적어 주세요.");$("td-pos").focus();return;}
  const j=jid&&jobs.find(x=>x.id===jid);
  const patch={body,pos,due:isDate(due)?due:null,note:$("td-note").value.slice(0,2000),done:$("td-done").checked,job_id:jid||null,job_name:jid?(j?j.name:t.job_name).slice(0,100):""};
  e.busy=true;$("td-save").disabled=true;tdErrShow("");
  const {data,error}=await sb.from("todos").update(patch).eq("id",e.id).select().maybeSingle();
  e.busy=false;$("td-save").disabled=false;
  if(error||!data){tdErrShow(error&&/42501|row-level/i.test(`${error.code} ${error.message}`)?"이 할 일은 다른 직책으로 옮길 수 없어요.":"저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");return;}
  const r=tdNorm(data);todos=todos.map(x=>x.id===r.id?r:x);if(!isAdmin&&r.pos!==tdPos()&&r.created_by!==uid)todos=todos.filter(x=>x.id!==r.id);
  tdErr="";if(tdEd===e)closeTd();tdRefresh();}
async function tdDelete(){const e=tdEd;if(!e||e.busy)return;
  if(!e.del){e.del=true;$("td-del").textContent="정말 지울까요? 한 번 더 누르면 지워져요";return;}
  e.busy=true;$("td-del").disabled=true;
  const {data,error}=await sb.from("todos").delete().eq("id",e.id).select("id");
  e.busy=false;$("td-del").disabled=false;
  if(error||!data||!data.length){tdErrShow("지우지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");return;}
  todos=todos.filter(x=>x.id!==e.id);if(tdUndo&&tdUndo.id===e.id)tdUndo=null;if(tdEd===e)closeTd();tdRefresh();}
function tdInit(){$("tdClose").onclick=closeTd;$("tdSheet").addEventListener("click",e=>{if(e.target===$("tdSheet"))closeTd();});
  $("tdForm").addEventListener("submit",e=>{e.preventDefault();tdSave();});$("td-del").onclick=tdDelete;
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("tdSheet").hidden)closeTd();});}
