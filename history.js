// ============================================================
// history.js — 분석 이력 저장/조회/삭제, JSON/TXT 다운로드
// ============================================================
// 분석 결과 저장 이력
// ─────────────────────────────────────────
var lastResult = null; // 마지막 분석 결과 보관

function saveResult(result, vid){
  var savedVid=vid;
  try{
    var history = JSON.parse(lsGet(LS.HISTORY)||'[]');
    var sport = SPORTS[currentSport];
    var gi = result.gameInfo || {};
    var entry = {
      id: Date.now(),
      ts: new Date().toISOString(),
      sport: currentSport,
      sportName: sport.name,
      sportEmoji: sport.emoji,
      teams: gi.teams || '경기 정보 없음',
      date: gi.date || '',
      season: gi.season || '',
      videoTitle: result.videoTitle || '',
      videoId: vid,
      candidateCount: result.candidates.length,
      totalBefore: result.totalBefore,
      candidates: result.candidates,
      gameInfo: gi
    };
    history.unshift(entry); // 최신순
    if(history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
    lsSet(LS.HISTORY, JSON.stringify(history));
    renderHistPanel();
    log('💾 로컬 저장 완료 (이력 '+history.length+'개)','ok');
    if(isGhConfigured()) saveToGitHub(result, savedVid);
  }catch(e){ log('결과 저장 오류: '+e.message,'warn'); }
}

function loadHistory(){
  try{ return JSON.parse(lsGet(LS.HISTORY)||'[]'); }catch(e){ return []; }
}

function renderHistPanel(){
  var history = loadHistory();
  document.getElementById('histCount').textContent = history.length+' / '+MAX_HISTORY;
  var listEl = document.getElementById('histList');
  if(!history.length){
    listEl.innerHTML='<div class="hist-empty">저장된 분석 결과가 없습니다. 분석 완료 시 자동 저장됩니다.</div>';
    return;
  }
  listEl.innerHTML = history.map(function(e){
    var dt = new Date(e.ts);
    var dateStr = (dt.getMonth()+1)+'.'+dt.getDate()+' '+String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0');
    var title = e.videoTitle ? '"'+e.videoTitle.slice(0,30)+(e.videoTitle.length>30?'...':'')+'"' : e.teams;
    return '<div class="hist-row" onclick="loadResult('+e.id+')">'+
      '<div class="hist-sport">'+e.sportEmoji+'</div>'+
      '<div class="hist-info">'+
        '<div class="hist-game">'+title+'</div>'+
        '<div class="hist-sub">'+dateStr+' · '+(e.date||e.season||'날짜 미확인')+'</div>'+
      '</div>'+
      '<span class="hist-badge">'+e.candidateCount+'개 후보</span>'+
      '<button class="hist-del" onclick="deleteResult(event,'+e.id+')" title="삭제">✕</button>'+
    '</div>';
  }).join('');
}

function loadResult(id){
  var history = loadHistory();
  var entry = null;
  for(var i=0;i<history.length;i++){ if(history[i].id===id){ entry=history[i]; break; } }
  if(!entry){ toast('이력을 찾을 수 없습니다','warn'); return; }
  // 저장된 결과 복원해 렌더링
  currentSport = entry.sport;
  ['kbo','lol'].forEach(function(s){ document.getElementById('sp-'+s).classList.toggle('on',s===entry.sport); });
  var fakeResult = { candidates: entry.candidates, gameInfo: entry.gameInfo, totalBefore: entry.totalBefore, videoTitle: entry.videoTitle };
  lastResult = fakeResult;
  window._lastVid = entry.videoId;
  renderResults(fakeResult, entry.videoId);
  toast('"'+entry.teams+'" 이전 결과를 불러왔습니다','ok');
  document.getElementById('resEl').scrollIntoView({behavior:'smooth',block:'start'});
}

function deleteResult(e, id){
  e.stopPropagation();
  if(!confirm('이 이력을 삭제할까요?')) return;
  var history = loadHistory().filter(function(h){ return h.id!==id; });
  lsSet(LS.HISTORY, JSON.stringify(history));
  renderHistPanel();
  toast('이력 삭제됨','warn');
}

function downloadResult(){
  if(!lastResult){ toast('다운로드할 결과가 없습니다','warn'); return; }
  var gi = lastResult.gameInfo||{};
  var filename = 'shorts_analysis_'+(gi.teams||'result').replace(/\s/g,'_').replace(/[^\w가-힣]/g,'')+'_'+new Date().toISOString().slice(0,10)+'.json';
  var data = JSON.stringify({
    exportedAt: new Date().toISOString(),
    sport: SPORTS[currentSport].name,
    gameInfo: gi,
    videoTitle: lastResult.videoTitle,
    videoId: window._lastVid,
    totalCandidatesBefore: lastResult.totalBefore,
    verifiedCandidates: lastResult.candidates
  }, null, 2);
  var blob = new Blob([data], {type:'application/json'});
  var a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename; a.click();
  toast('JSON 다운로드 완료','ok');
}

function downloadResultTxt(){
  if(!lastResult){ toast('다운로드할 결과가 없습니다','warn'); return; }
  var gi = lastResult.gameInfo||{};
  var lines=[];
  lines.push('===== SHORTS ANALYZER 분석 결과 =====');
  lines.push('종목: '+SPORTS[currentSport].name);
  lines.push('영상: '+(lastResult.videoTitle||'제목 없음'));
  lines.push('경기: '+(gi.teams||'미확인')+' | '+(gi.date||'날짜 미확인')+' | '+(gi.season||''));
  lines.push('스코어: '+(gi.final_score||'미확인'));
  lines.push('내보낸 시각: '+new Date().toLocaleString('ko-KR'));
  lines.push('검증 후보: '+lastResult.candidates.length+'개 / 전체 '+lastResult.totalBefore+'개');
  lines.push('');
  lines.push('─────────────────────────────────────');
  lastResult.candidates.forEach(function(c,i){
    lines.push('');
    lines.push('[후보 '+(i+1)+'] '+c.title);
    lines.push('타임라인: '+fmtT(c.start_sec)+' ~ '+fmtT(c.end_sec)+' ('+( c.end_sec-c.start_sec)+'초)');
    if(c.players&&c.players.length) lines.push('등장 선수: '+c.players.join(', '));
    lines.push('장면 설명: '+c.scene_description);
    lines.push('조회수 이유: '+c.engagement_reason);
    lines.push('팬 의미: '+(c.sports_significance||''));
    if(c.fan_reaction_basis) lines.push('팬 반응 근거: '+c.fan_reaction_basis);
    lines.push('검증 여부: '+((c.sources&&c.sources.length>0)?'✓ 검증됨':'미검증'));
    if(c.sources&&c.sources.length>0){
      lines.push('참조 링크:');
      c.sources.slice(0,3).forEach(function(s){ lines.push('  - '+(s.title||'링크')+': '+s.url); });
    }
    lines.push('─────────────────────────────────────');
  });
  var filename = 'shorts_analysis_'+(gi.teams||'result').replace(/\s/g,'_').replace(/[^\w가-힣]/g,'')+'_'+new Date().toISOString().slice(0,10)+'.txt';
  var blob = new Blob([lines.join('\n')], {type:'text/plain;charset=utf-8'});
  var a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename; a.click();
  toast('텍스트 다운로드 완료','ok');
}
// ─────────────────────────────────────────