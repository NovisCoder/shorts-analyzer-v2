// ============================================================
// pipeline.js — 전체 분석 파이프라인
//   fetchGameInfo, fetchSquad, fetchReactions,
//   getVideoDuration, validateTimelines,
//   filterByYear, verifyOne,
//   runAnalysis, startAnalysis
// ============================================================
// 경기 정보 확인 (fetch log 포함)
// ─────────────────────────────────────────
var fetchElapsed = 0;
var fetchIntervals = [];
function fetchLogShow(){
  document.getElementById('fetchLog').classList.add('on');
  for(var i=0;i<=3;i++){
    document.getElementById('fs'+i).className='fetch-step';
    document.getElementById('fe'+i).textContent='';
  }
  fetchElapsed = Date.now();
  fetchIntervals.forEach(function(id){ clearInterval(id); });
  fetchIntervals = [];
}
function fetchLogStep(n, state){
  for(var i=0;i<n;i++){
    var el=document.getElementById('fs'+i);
    if(!el.classList.contains('err')) el.className='fetch-step done';
    document.getElementById('fe'+i).textContent='';
  }
  var el=document.getElementById('fs'+n);
  el.className='fetch-step '+(state||'active');
  if(state==='active'||!state){
    (function(stepN){
      var tid=setInterval(function(){
        if(!document.getElementById('fs'+stepN).classList.contains('active')){ clearInterval(tid); return; }
        document.getElementById('fe'+stepN).textContent=((Date.now()-fetchElapsed)/1000).toFixed(0)+'s';
      },500);
      fetchIntervals.push(tid);
    })(n);
  }
}
function fetchLogDone(sec){
  for(var i=0;i<=2;i++) document.getElementById('fs'+i).className='fetch-step done';
  document.getElementById('fs3').className='fetch-step done';
  document.getElementById('fe3').textContent=sec.toFixed(0)+'s 완료';
  fetchIntervals.forEach(function(id){ clearInterval(id); });
}
function fetchLogErr(n){
  document.getElementById('fs'+n).className='fetch-step err';
  fetchIntervals.forEach(function(id){ clearInterval(id); });
}

async function fetchGameInfo(){
  var key=getKey();
  if(!key){ toast('Gemini API 키를 먼저 입력·저장해주세요','warn'); return; }
  var url=document.getElementById('vUrl').value.trim();
  var vid=getVid(url);
  if(!vid){ toast('올바른 YouTube URL을 입력해주세요','warn'); return; }
  var fetchBtn=document.getElementById('fetchBtn');
  fetchBtn.disabled=true; fetchBtn.textContent='분석 중...';
  fetchLogShow(); resetSess('경기 정보 확인');
  try{
    var videoUrl='https://www.youtube.com/watch?v='+vid;
    var t0=Date.now();
    fetchLogStep(0);
    await sleep(300);
    fetchLogStep(1);
    var step2Timer=setTimeout(function(){ fetchLogStep(2); },5000);
    var prompt='이 YouTube 영상의 경기 정보를 분석해주세요: '+videoUrl+'\nJSON으로만 반환:{"video_title":"영상 제목","date":"YYYY-MM-DD","season":"시즌명","home_team":"팀A","away_team":"팀B","confidence":"high/medium/low"}';
    var info=await geminiJSON(key, prompt, videoUrl);
    clearTimeout(step2Timer);
    var elapsed=(Date.now()-t0)/1000;
    fetchLogDone(elapsed);
    document.getElementById('cfDate').value=info.date||'';
    document.getElementById('cfSeason').value=info.season||'';
    document.getElementById('cfHome').value=info.home_team||'';
    document.getElementById('cfAway').value=info.away_team||'';
    document.getElementById('confirmBox').classList.add('on');
    document.getElementById('cfStatus').textContent='분석 완료 ('+elapsed.toFixed(0)+'초 · 신뢰도: '+(info.confidence||'?')+') — 내용 확인 후 버튼을 눌러주세요';
    toast('경기 정보를 확인해주세요 ↓','ok');
    document.getElementById('confirmBox').scrollIntoView({behavior:'smooth',block:'nearest'});
  }catch(e){
    fetchLogErr(1);
    log('경기 정보 추출 실패: '+e.message,'err');
    toast('추출 실패 — 직접 입력해주세요','warn');
    document.getElementById('confirmBox').classList.add('on');
    document.getElementById('cfStatus').textContent='자동 추출 실패 — 직접 입력해주세요';
  }finally{
    fetchBtn.disabled=false; fetchBtn.textContent='경기 정보 확인 →'; finalizeSess();
  }
}
function confirmGameInfo(){
  var home=document.getElementById('cfHome').value.trim();
  var away=document.getElementById('cfAway').value.trim();
  if(!home||!away){ toast('홈팀과 원정팀은 반드시 입력해주세요','warn'); return; }
  confirmedGameInfo={
    date:document.getElementById('cfDate').value.trim(),
    season:document.getElementById('cfSeason').value.trim(),
    home_team:home, away_team:away, teams:home+' vs '+away
  };
  document.getElementById('cfStatus').textContent='✓ 확인 완료 — '+home+' vs '+away+' ('+(confirmedGameInfo.date||'날짜 미입력')+')';
  document.getElementById('cfStatus').classList.add('ok');
  document.getElementById('goBtn').disabled=false;
  document.getElementById('goBtn').textContent='분석 시작 →';
  toast('경기 정보 확인 완료! 분석 시작 버튼을 눌러주세요 ✓','ok');
}

// ─────────────────────────────────────────
// 선수 명단 조회
// ─────────────────────────────────────────
async function fetchSquad(key){
  var gi=confirmedGameInfo; var sport=SPORTS[currentSport];
  log('[스쿼드] '+gi.home_team+' vs '+gi.away_team+' ('+( gi.date||'날짜 미확인')+') 선수 명단 검색...','g');
  try{
    var r=await geminiSearch(key, sport.makeSquadPrompt(gi.date||'날짜 미확인', gi.home_team, gi.away_team, gi.season||''));
    squadInfo=r.text;
    if(squadInfo&&!squadInfo.startsWith('NO_VERIFICATION_FOUND')){
      log('[스쿼드] 조회 완료 ('+r.sources.length+'개 소스)','ok');
    }else{
      log('[스쿼드] 명단 조회 실패 — 시즌 로스터 시도','warn');
      var r2=await geminiSearch(key, (gi.season||'')+' '+gi.home_team+' '+gi.away_team+' 로스터 선수 명단');
      squadInfo=r2.text||'선수 명단 정보 없음';
    }
  }catch(e){ log('[스쿼드] 오류: '+e.message,'warn'); squadInfo='선수 명단 조회 실패'; }
  return squadInfo;
}

// ─────────────────────────────────────────
// 반응 수집 (YouTube 댓글 + 뉴스 + SNS)
// ─────────────────────────────────────────
async function fetchReactions(key, videoUrl, gi){
  var sport=SPORTS[currentSport];
  var year=gi.date?gi.date.slice(0,4):String(new Date().getFullYear());
  var teams=gi.teams||sport.name;
  var date=gi.date||gi.season||'';
  reactionContext='';

  log('[반응1] YouTube 댓글·반응 수집 중...','g');
  try{
    var r1=await geminiSearch(key, sport.makeReactionPrompt1(videoUrl, teams, date, year));
    if(r1.text&&r1.text.length>50){
      reactionContext+='\n[YouTube 댓글 반응]\n'+r1.text+'\n';
      log('[반응1] 완료 ('+r1.sources.length+'개 소스)','ok');
    }else log('[반응1] 결과 없음','warn');
  }catch(e){ log('[반응1] 오류: '+e.message,'warn'); }
  await sleep(2000);

  log('[반응2] 뉴스 기사·기사 댓글 수집 중...','g');
  try{
    var r2=await geminiSearch(key, sport.makeReactionPrompt2(teams, date, year));
    if(r2.text&&r2.text.length>50){
      reactionContext+='\n[뉴스 기사 및 기사 댓글]\n'+r2.text+'\n';
      log('[반응2] 완료 ('+r2.sources.length+'개 소스)','ok');
    }else log('[반응2] 결과 없음','warn');
  }catch(e){ log('[반응2] 오류: '+e.message,'warn'); }
  await sleep(2000);

  log('[반응3] SNS·커뮤니티 반응 수집 중...','g');
  try{
    var r3=await geminiSearch(key, sport.makeReactionPrompt3(teams, date, year));
    if(r3.text&&r3.text.length>50){
      reactionContext+='\n[SNS·커뮤니티 팬 반응]\n'+r3.text+'\n';
      log('[반응3] 완료 ('+r3.sources.length+'개 소스)','ok');
    }else log('[반응3] 결과 없음','warn');
  }catch(e){ log('[반응3] 오류: '+e.message,'warn'); }

  if(reactionContext.length>100){
    log('[반응] 총 '+reactionContext.length+'자 수집 완료 — AI 분석 프롬프트에 반영됩니다','ok');
  }else{
    log('[반응] 수집 데이터 부족 — AI가 영상 자체 분석으로 보완합니다','warn');
    reactionContext='';
  }
  return reactionContext;
}


// ─────────────────────────────────────────
// 타임라인 유효성 검사 (영상 길이 초과 제거)
// ─────────────────────────────────────────
async function getVideoDuration(key, videoUrl){
  // Gemini에 영상 길이를 묻는 경량 요청
  try{
    var prompt = '이 YouTube 영상의 총 재생 시간(길이)을 초(second) 단위 숫자로만 답해주세요. 숫자만 반환하세요. 영상: '+videoUrl;
    var parts = [{text:prompt},{file_data:{mime_type:'video/youtube',file_uri:videoUrl}}];
    var d = await callGemini(key, {contents:[{parts:parts}], generationConfig:{temperature:0, maxOutputTokens:20}});
    var txt = ((d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts&&d.candidates[0].content.parts[0]&&d.candidates[0].content.parts[0].text)||'').trim();
    var sec = parseInt(txt.replace(/[^0-9]/g,''));
    if(sec>0&&sec<86400) return sec; // 0~24시간 범위만 유효
  }catch(e){ log('[타임라인] 영상 길이 조회 실패: '+e.message,'warn'); }
  return 0;
}

function validateTimelines(candidates, videoDurationSec){
  if(!videoDurationSec||videoDurationSec<=0) return candidates; // 길이 모르면 통과
  var valid=[], removed=[];
  candidates.forEach(function(c){
    var start=parseInt(c.start_sec)||0;
    var end=parseInt(c.end_sec)||0;
    // 영상 길이 초과, 또는 start>=end, 또는 구간 너무 길면(5분 이상) 제거
    if(end>videoDurationSec||start>=end||end-start>300){
      removed.push({title:c.title, reason:'타임라인 오류(영상: '+Math.round(videoDurationSec/60)+'분, 후보: '+Math.round(start/60)+'~'+Math.round(end/60)+'분)'});
    }else{
      valid.push(c);
    }
  });
  if(removed.length>0){
    removed.forEach(function(r){ log('⚠ 타임라인 오류 제거: "'+r.title+'" — '+r.reason,'warn'); });
    log('타임라인 검사: '+valid.length+'개 유효 / '+removed.length+'개 제거','info');
  }
  return valid;
}

// ─────────────────────────────────────────
// 검증 (연도 필터 + 2단계)
// ─────────────────────────────────────────
function filterByYear(sources, targetYear){
  var pat=/20\d{2}/g; var valid=[],invalid=[];
  sources.forEach(function(s){
    var allText=(s.url||'')+(s.title||'');
    var matches=allText.match(/20\d{2}/g)||[];
    var years=matches.map(function(m){ return parseInt(m); });
    if(!years.length) valid.push(Object.assign({},s,{yearNote:'연도 확인 불가'}));
    else if(years.some(function(y){ return Math.abs(y-targetYear)<=1; })) valid.push(Object.assign({},s,{yearNote:Math.max.apply(null,years)+'년'}));
    else invalid.push(Object.assign({},s,{yearNote:'불일치('+years.join(',')+'년)'}));
  });
  return {valid:valid, invalid:invalid};
}
async function verifyOne(key, c, gi){
  var sport=SPORTS[currentSport];
  var targetYear=gi.date?parseInt(gi.date.slice(0,4)):new Date().getFullYear();
  log('  [검증1] "'+c.title+'" 검색 중','g');
  var v1=await geminiSearch(key, sport.makeVerifyPrompt(c, gi, squadInfo));
  await sleep(1500);
  var filtered=filterByYear(v1.sources, targetYear);
  var s1=filtered.valid, inv=filtered.invalid;
  if(inv.length) log('  연도 불일치 소스 '+inv.length+'개 제외','warn');
  var allS=s1.slice(), allT=v1.text;
  if(s1.length<2&&c.players&&c.players.length>0){
    log('  [검증2] 선수 중심 재검색','g');
    var q=c.players.join(' ')+' '+targetYear+'년 '+sport.name+' 뉴스 기록 — '+targetYear+'년 자료만, URL 포함, 없으면 NO_VERIFICATION_FOUND';
    var v2=await geminiSearch(key, q);
    await sleep(1200);
    var f2=filterByYear(v2.sources, targetYear);
    allS=s1.concat(f2.valid);
    if(f2.valid.length) allT+='\n[추가]\n'+v2.text;
  }
  var noVerif=allT.trimStart().startsWith('NO_VERIFICATION_FOUND');
  return {text:allT, sources:allS, invalidSources:inv, verified:(!noVerif&&allT.length>80)||allS.length>0, yearNote:targetYear+'년 기준'};
}

// ─────────────────────────────────────────
// 메인 분석 파이프라인
// ─────────────────────────────────────────
async function runAnalysis(videoUrl, key){
  var sport=SPORTS[currentSport];
  var gi=Object.assign({},confirmedGameInfo);
  log('3가지 관점 순차 분석 시작 (바이럴·전술·스탯)','info');
  var results=[];
  for(var i=0;i<ACTIVE_PERSP.length;i++){
    var perspId=ACTIVE_PERSP[i];
    var perp=PERSPECTIVES[perspId];
    try{
      log('['+perp.label+'] Gemini 영상 분석 중...','g');
      prog(37+(i/ACTIVE_PERSP.length)*18, perp.label+' 분석 중');
      var prompt=sport.makeAnalysisPrompt(videoUrl, PERSP_STYLES[perspId], squadInfo, reactionContext);
      var res=await geminiJSON(key, prompt, videoUrl);
      log('['+perp.label+'] '+(res.candidates&&res.candidates.length||0)+'개 반환','ok');
      results.push({perspId:perspId, result:res});
      if(i<ACTIVE_PERSP.length-1) await sleep(2500); // 과부하 방지 딜레이
    }catch(e){ log('['+perp.label+'] 실패: '+e.message,'err'); }
  }
  if(!results.length) throw new Error('모든 관점 분석 실패');

  var gameInfo0=results[0].result.game_info||{};
  var finalGi=Object.assign({},gameInfo0,gi);
  prog(57,'후보 취합 중');

  var all=[];
  results.forEach(function(r){
    (r.result.candidates||[]).forEach(function(c){ all.push(Object.assign({},c,{persp:r.perspId})); });
  });
  var deduped=[];
  all.forEach(function(c){
    var ex=null;
    for(var i=0;i<deduped.length;i++){
      if(Math.abs(deduped[i].start_sec-c.start_sec)<13 && deduped[i].ai_sources.indexOf(c.persp)===-1){ ex=deduped[i]; break; }
    }
    if(ex){
      ex.ai_sources.push(c.persp);
      if(!ex.multi_desc) ex.multi_desc=[{perspId:ex.persp, text:ex.scene_description}];
      ex.multi_desc.push({perspId:c.persp, text:c.scene_description});
      ex.agreement=(ex.agreement||1)+1;
      if((c.scene_description||'').length>(ex.scene_description||'').length) ex.scene_description=c.scene_description;
    }else{
      deduped.push(Object.assign({},c,{ai_sources:[c.persp],agreement:1}));
    }
  });
  deduped.sort(function(a,b){
    if(b.agreement!==a.agreement) return b.agreement-a.agreement;
    return (b.viral_potential==='high'?1:0)-(a.viral_potential==='high'?1:0);
  });
  log('취합: '+all.length+'개 → 중복제거 후 '+deduped.length+'개','info');

  // 영상 길이 조회 후 타임라인 유효성 검사
  log('[타임라인] 영상 길이 확인 중...','g');
  var videoDur = await getVideoDuration(key, videoUrl);
  if(videoDur>0) log('[타임라인] 영상 총 길이: '+Math.floor(videoDur/60)+'분 '+( videoDur%60)+'초 ('+videoDur+'초)','info');
  deduped = validateTimelines(deduped, videoDur);

  setStep(5);
  var verified=[];
  for(var j=0;j<deduped.length;j++){
    var c=deduped[j];
    prog(58+(j/deduped.length)*36,'검증 ('+(j+1)+'/'+deduped.length+')');
    var pLabels=(c.ai_sources||[c.persp]).map(function(p){ return PERSPECTIVES[p]&&PERSPECTIVES[p].label||p; }).join('+');
    log('검증 ('+(j+1)+'/'+deduped.length+'): "'+c.title+'" ['+pLabels+']');
    try{
      var v=await verifyOne(key, c, finalGi);
      var consensus=(c.agreement||1)>=2;
      if(v.verified||(consensus&&v.text.length>30)){
        log('✓ "'+c.title+'"'+(!v.verified?' ('+c.agreement+'개 관점 합의)':''),'ok');
        verified.push(Object.assign({},c,{verification_summary:v.text,sources:v.sources,invalid_sources:v.invalidSources,year_note:v.yearNote}));
      }else log('✗ 검증 불가 제외: "'+c.title+'"','warn');
    }catch(e){
      log('검증 오류(유지): '+e.message,'warn');
      verified.push(Object.assign({},c,{verification_summary:'검증 오류',sources:[],invalid_sources:[],year_note:''}));
    }
    await sleep(1500);
  }
  return {candidates:verified, gameInfo:finalGi, totalBefore:all.length, byPersp:results, videoTitle:(results[0].result.video_title||'')};
}

// ─────────────────────────────────────────
// 분석 시작
// ─────────────────────────────────────────
async function startAnalysis(){
  if(!confirmedGameInfo){ toast('경기 정보를 먼저 확인해주세요','warn'); return; }
  var key=getKey();
  if(!key){ toast('Gemini API 키를 먼저 입력·저장해주세요','warn'); return; }
  var url=document.getElementById('vUrl').value.trim();
  var vid=getVid(url);
  if(!vid){ toast('올바른 YouTube URL을 입력해주세요','warn'); return; }
  var videoUrl='https://www.youtube.com/watch?v='+vid;

  document.getElementById('goBtn').disabled=true;
  document.getElementById('resEl').classList.remove('on');
  document.getElementById('logbox').classList.remove('on');
  document.getElementById('errReport').innerHTML='';
  logs_=[]; squadInfo=''; reactionContext='';
  resetTimer(); resetSess(SPORTS[currentSport].name+' 분석');
  startTimer(ACTIVE_PERSP.length*60+15*25+60,'분석 준비 중...');

  try{
    setStep(1); prog(3,'경기 정보 확인됨');
    log('종목: '+SPORTS[currentSport].name,'info');
    log('경기: '+confirmedGameInfo.teams+' | '+(confirmedGameInfo.date||'날짜 미입력')+' | '+(confirmedGameInfo.season||''),'info');
    await sleep(300);

    setStep(2); prog(8,'선수 명단 조회 중...');
    await fetchSquad(key);
    prog(17,'선수 명단 조회 완료'); await sleep(300);

    setStep(3); prog(19,'YouTube 댓글·뉴스·SNS 반응 수집 중...');
    await fetchReactions(key, videoUrl, confirmedGameInfo);
    prog(35,'반응 수집 완료'); await sleep(300);

    setStep(4); prog(37,'AI 영상 분석 시작');
    var result=await runAnalysis(videoUrl, key);

    setStep(6); prog(97,'최종 선별 중');
    log('최종 선별: '+result.candidates.length+'개 / 전체 '+result.totalBefore+'개','ok');
    await sleep(200);
    renderResults(result, vid);
    saveResult(result, vid);
    prog(100,'완료');
    stopTimer('✅ 완료 — '+result.candidates.length+'개 후보 발견');
    finalizeSess();
    log('완료!','ok');
    toast(result.candidates.length+'개 쇼츠 후보 발견 ✓','ok');
  }catch(e){
    log('오류: '+e.message,'err');
    finalizeSess(); stopTimer('❌ 오류 발생');
    toast('오류: '+e.message,'err');
  }finally{ document.getElementById('goBtn').disabled=false; }
}

// ─────────────────────────────────────────