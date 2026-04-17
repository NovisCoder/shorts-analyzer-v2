// ============================================================
// ui.js — 토스트, 로그박스, 진행바, setStep, 타이머
//         API 키 UI, 종목 선택 UI, 유틸(sleep, fmtT, getVid)
// ============================================================
// API KEY
// ─────────────────────────────────────────
// 토스트
// ─────────────────────────────────────────
var toastTimer;
function toast(msg, type) {
  type = type || 'ok';
  var el = document.getElementById('toast');
  el.className = 'toast ' + type;
  document.getElementById('toastMsg').textContent = msg;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 3200);
}

// ─────────────────────────────────────────
function saveKey(){
  var v = document.getElementById('gKey').value.trim();
  if(!v){ toast('키를 입력해주세요','warn'); return; }
  if(!v.startsWith('AIza')){ toast('올바른 Gemini 키 형식이 아닙니다 (AIza...)','warn'); return; }
  lsSet(LS.KEY, v); markSaved(true); toast('Gemini API 키 저장 완료 ✓','ok');
}
function clearKey(){ lsDel(LS.KEY); document.getElementById('gKey').value=''; markSaved(false); toast('키 삭제됨','warn'); }
function onKeyInput(){
  document.getElementById('kinfo').textContent='미저장 — 저장 버튼을 눌러주세요';
  document.getElementById('gKey').classList.remove('saved');
  document.getElementById('kdot').classList.remove('on');
  document.getElementById('hStatus').textContent='키 미저장';
  document.getElementById('hStatus').classList.remove('ready');
}
function markSaved(ok){
  var inp=document.getElementById('gKey'), dot=document.getElementById('kdot'), inf=document.getElementById('kinfo'), hs=document.getElementById('hStatus');
  if(ok){ inp.classList.add('saved'); dot.classList.add('on'); inf.textContent='✓ 저장됨 — 자동 로드'; hs.textContent='Gemini 연결됨'; hs.classList.add('ready'); }
  else { inp.classList.remove('saved'); dot.classList.remove('on'); inf.textContent='키를 입력 후 저장하면 이 브라우저에 보관됩니다'; hs.textContent='키 미입력'; hs.classList.remove('ready'); }
}
function getKey(){ return document.getElementById('gKey').value.trim() || lsGet(LS.KEY) || ''; }

// ─────────────────────────────────────────
// 종목 선택
// ─────────────────────────────────────────
function setSport(id){
  currentSport = id; lsSet(LS.SPORT, id);
  ['kbo','lol'].forEach(function(s){ document.getElementById('sp-'+s).classList.toggle('on', s===id); });
  document.getElementById('urlLabel').textContent = '③ '+SPORTS[id].name+' 하이라이트 YouTube URL — 경기 정보 먼저 확인';
  confirmedGameInfo=null; squadInfo=''; reactionContext='';
  document.getElementById('confirmBox').classList.remove('on');
  document.getElementById('fetchLog').classList.remove('on');
  document.getElementById('goBtn').disabled=true;
  document.getElementById('cfStatus').textContent='확인 대기 중...';
  document.getElementById('cfStatus').classList.remove('ok');
}

// ─────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────
function sleep(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }
function fmtT(s){ return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
function getVid(url){
  var pats = [/[?&]v=([^&]+)/, /youtu\.be\/([^?&]+)/, /embed\/([^?&]+)/];
  for(var i=0;i<pats.length;i++){ var m=url.match(pats[i]); if(m) return m[1].split('?')[0]; }
  return null;
}
var logs_ = [];
function log(msg, type){
  type = type || '';
  var box = document.getElementById('logbox'); box.classList.add('on');
  var t = new Date().toTimeString().slice(0,8); logs_.push({t:t,msg:msg,type:type});
  box.innerHTML = logs_.map(function(l){ return '<div class="ll"><span class="lt">'+l.t+'</span><span class="lm '+l.type+'">'+l.msg+'</span></div>'; }).join('');
  box.scrollTop = box.scrollHeight;
}
var curPct = 0;
function prog(p, label){
  curPct = p;
  document.getElementById('pbar').classList.add('on');
  document.getElementById('pfill').style.width = p+'%';
  updateTimer(p, label);
}
function setStep(n){
  var labels=['경기 정보 확인 중','선수 명단 조회 중','댓글·뉴스·SNS 반응 수집 중','AI 영상 분석 중','뉴스·커뮤니티 검증 중','후보 선별·오류 고지'];
  for(var i=1;i<=6;i++) document.getElementById('s'+i).className='step'+(i<n?' done':i===n?' active':'');
  if(n>=1&&n<=6) updateTimer(curPct, labels[n-1]);
}

// ─────────────────────────────────────────
// 타이머
// ─────────────────────────────────────────
var tStart=0, tInterval=null;
function startTimer(total, label){
  tStart=Date.now(); curPct=0;
  document.getElementById('timerBox').classList.add('on');
  document.getElementById('timerPct').textContent='0%';
  document.getElementById('timerFill').style.width='0%';
  document.getElementById('timerPhase').textContent=label;
  document.getElementById('timerTask').textContent=label;
  document.getElementById('tTot').textContent=fmtSec(total);
  document.getElementById('tRem').textContent=fmtSec(total);
  document.getElementById('tEl').textContent='0:00';
  var p=document.getElementById('pulseEl'); p.style.background='var(--gemini)'; p.style.animation='';
  if(tInterval) clearInterval(tInterval);
  tInterval=setInterval(function(){
    var el=(Date.now()-tStart)/1000;
    document.getElementById('tEl').textContent=fmtSec(el);
    if(curPct>2){ var est=el/(curPct/100); document.getElementById('tTot').textContent=fmtSec(est); document.getElementById('tRem').textContent=fmtSec(Math.max(0,est-el)); }
  },500);
}
function updateTimer(pct, label){
  curPct=pct;
  document.getElementById('timerPct').textContent=Math.round(pct)+'%';
  document.getElementById('timerFill').style.width=pct+'%';
  if(label){ document.getElementById('timerPhase').textContent=label; document.getElementById('timerTask').textContent=label; }
}
function stopTimer(label){
  if(tInterval) clearInterval(tInterval);
  var el=(Date.now()-tStart)/1000;
  document.getElementById('timerPct').textContent='100%';
  document.getElementById('timerFill').style.width='100%';
  document.getElementById('tRem').textContent='0:00';
  document.getElementById('tEl').textContent=fmtSec(el);
  document.getElementById('tTot').textContent=fmtSec(el);
  document.getElementById('timerPhase').textContent=label;
  document.getElementById('timerTask').textContent=label;
  var p=document.getElementById('pulseEl'); p.style.background='var(--success)'; p.style.animation='none';
}
function resetTimer(){ if(tInterval) clearInterval(tInterval); document.getElementById('timerBox').classList.remove('on'); }

// ─────────────────────────────────────────