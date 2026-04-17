// ============================================================
// cost.js — API 비용 추적, 월별 통계, 예산 관리
// ============================================================
// 비용 추적
// ─────────────────────────────────────────
var PRICE = { inp: 0.30/1e6, out: 2.50/1e6, rate: 1380 };
function toKrw(usd){ return Math.round(usd * PRICE.rate); }
function fmtKrw(v){ return v >= 10000 ? '₩' + (v/10000).toFixed(1) + '만' : '₩' + v.toLocaleString(); }
function fmtSec(s){ if(s<0||isNaN(s)) return '--:--'; return Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0'); }
function monthKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function loadLog(){ try{ return JSON.parse(lsGet(LS.COST)||'{}'); }catch(e){ return {}; } }
function saveLog(l){ lsSet(LS.COST, JSON.stringify(l)); }

var sessIn=0, sessOut=0, sessLabel='';
function resetSess(label){ sessIn=0; sessOut=0; sessLabel=label; }
function addTok(i,o){ sessIn+=i; sessOut+=o; }
function finalizeSess(){
  if(sessIn+sessOut===0) return;
  var usd = sessIn*PRICE.inp + sessOut*PRICE.out;
  var krw = toKrw(usd);
  var now = new Date(); var key = monthKey(now);
  var log = loadLog();
  if(!log[key]) log[key]={sessions:[],totalKrw:0,totalIn:0,totalOut:0};
  log[key].sessions.push({ts:now.toISOString(),label:sessLabel,inp:sessIn,out:sessOut,krw:krw});
  log[key].totalKrw+=krw; log[key].totalIn+=sessIn; log[key].totalOut+=sessOut;
  saveLog(log); sessIn=0; sessOut=0; renderCost();
}
function extractTok(d){
  var u = d && d.usageMetadata;
  return u ? {i:u.promptTokenCount||0, o:u.candidatesTokenCount||0} : {i:0,o:0};
}
function changeMonth(delta){
  viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth()+delta, 1);
  renderCost();
}
function updateBudget(){
  budget = parseInt(document.getElementById('budgetInput').value)||10000;
  lsSet(LS.BUDGET, budget); renderCost();
}
function resetMonth(){
  if(!confirm('이번 달 기록을 초기화할까요?')) return;
  var log = loadLog(); delete log[monthKey(viewMonth)]; saveLog(log); renderCost();
  toast('기록 초기화됨','warn');
}
function renderCost(){
  var log = loadLog(); var now = new Date();
  var key = monthKey(viewMonth);
  var d = log[key] || {sessions:[],totalKrw:0,totalIn:0,totalOut:0};
  var isCur = key === monthKey(now);
  var y=viewMonth.getFullYear(), m=viewMonth.getMonth()+1;
  var last = new Date(y,m,0).getDate();
  document.getElementById('mLabel').textContent = y+'년 '+m+'월'+(isCur?' (이번 달)':'');
  document.getElementById('mRange').textContent = y+'.'+String(m).padStart(2,'0')+'.01 ~ '+y+'.'+String(m).padStart(2,'0')+'.'+last;
  document.getElementById('mTotal').innerHTML = fmtKrw(d.totalKrw)+'<small>합계</small>';
  document.getElementById('btnNext').disabled = new Date(y,m,1) > now;
  var pct = Math.min(100,(d.totalKrw/budget)*100);
  var fill = document.getElementById('barFill');
  fill.style.width = pct+'%';
  fill.style.background = pct>85?'linear-gradient(90deg,var(--danger),#ff8a80)':pct>60?'linear-gradient(90deg,var(--warn),#ffe082)':'linear-gradient(90deg,var(--gemini),#34a0ff)';
  document.getElementById('barLabel').textContent = '예산 '+pct.toFixed(0)+'% 사용';
  document.getElementById('barMax').textContent = fmtKrw(budget);
  var cnt = d.sessions.length;
  document.getElementById('stSess').textContent = cnt;
  document.getElementById('stIn').textContent = Math.round(d.totalIn/1000)+'K';
  document.getElementById('stOut').textContent = Math.round(d.totalOut/1000)+'K';
  document.getElementById('stAvg').textContent = cnt>0 ? fmtKrw(Math.round(d.totalKrw/cnt)) : '₩0';
  document.getElementById('budgetInput').value = budget;
  var listEl = document.getElementById('logList');
  if(!cnt){ listEl.innerHTML='<div style="font-family:\'DM Mono\',monospace;font-size:.71rem;color:var(--muted);padding:.4rem 0">이번 달 사용 내역이 없습니다.</div>'; return; }
  listEl.innerHTML = d.sessions.slice().reverse().map(function(s){
    var dt = new Date(s.ts);
    var label = String(dt.getMonth()+1).padStart(2,'0')+'.'+String(dt.getDate()).padStart(2,'0')+' '+String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0');
    return '<div class="log-item"><span class="li-time">'+label+'</span><span class="li-desc">'+s.label+'</span><span class="li-tok">'+Math.round((s.inp+s.out)/1000)+'K tok</span><span class="li-cost">'+fmtKrw(s.krw)+'</span></div>';
  }).join('');
}

// ─────────────────────────────────────────