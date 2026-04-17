// ============================================================
// render.js — 결과 카드, 오류 리포트 렌더링
// ============================================================
// 오류 리포트
// ─────────────────────────────────────────
function makeErrReport(candidates, gameInfo, squad){
  var sport=SPORTS[currentSport];
  var unver=candidates.filter(function(c){ return (c.sources||[]).length===0; }).length;
  var invTotal=candidates.reduce(function(s,c){ return s+(c.invalid_sources||[]).length; },0);
  var hasSquad=squad&&squad.length>50&&squad.indexOf('실패')===-1;
  var hasDate=!!gameInfo.date;
  var agreedCount=candidates.filter(function(c){ return (c.ai_sources||[]).length>1; }).length;
  var hasReaction=reactionContext.length>100;
  var items=[
    {icon:'⏱',label:'타임라인 정확도',lv:'low',desc:'Gemini가 영상을 직접 시청해 타임라인을 추출했지만 압축·편집된 영상은 최대 ±5~10초 오차가 있을 수 있습니다.',action:'결과 카드의 "해당 구간 바로가기" 링크로 실제 영상에서 구간을 직접 확인하고 편집 전 타임코드를 기록해두세요.'},
    {icon:'💬',label:'팬 반응 데이터 활용',lv:hasReaction?'low':'mid',desc:hasReaction?'YouTube 댓글·뉴스 기사·SNS 반응이 수집돼 AI 분석에 반영됐습니다.':'팬 반응 수집 데이터가 부족해 AI가 영상 자체 분석을 우선했습니다. 최근 경기일수록 반응 데이터가 풍부합니다.',action:hasReaction?'수집된 반응 근거가 실제 팬들의 의견과 일치하는지 커뮤니티에서 교차 확인하세요.':'다음 분석 시 경기 날짜를 정확히 입력하면 반응 데이터 수집 성공률이 높아집니다.'},
    {icon:'🗓',label:'레퍼런스 연도 일치',lv:hasDate?(invTotal>0?'mid':'low'):'high',desc:hasDate?(invTotal>0?'연도 불일치 소스 '+invTotal+'개가 자동 제외됐습니다.':'경기 날짜 기반 연도 필터링이 적용됐습니다.'):'경기 날짜 미입력으로 연도 필터링이 약하게 적용됐습니다.',action:hasDate?(invTotal>0?'"'+gameInfo.teams+' '+gameInfo.date+'" 키워드로 네이버 스포츠에서 교차 확인하세요.':'각 소스 날짜를 수동으로 한 번 더 확인하길 권장합니다.'):'다음 분석 시 경기 날짜(YYYY-MM-DD)를 반드시 입력해주세요.'},
    {icon:'👥',label:'선수 명단 검증',lv:hasSquad?'low':'mid',desc:hasSquad?'실제 출전 선수 명단을 반영했습니다. 교체 선수는 누락될 수 있습니다.':'선수 명단 조회 실패로 미출전 선수가 포함될 수 있습니다.',action:hasSquad?(sport.name==='KBO 프로야구'?'교체 선수 장면은 KBO 공식 사이트(kbo.or.kr)에서 박스스코어를 확인하세요.':'교체 선수 장면은 LoL e스포츠(lolesports.com)에서 박스스코어를 확인하세요.'):(sport.name==='KBO 프로야구'?'KBO 공식 사이트(kbo.or.kr)에서 해당 경기 선수 명단을 직접 확인하세요.':'LoL e스포츠(lolesports.com)에서 해당 경기 선수 명단을 직접 확인하세요.')},
    {icon:'🔍',label:'미검증 후보 포함',lv:unver===0?'low':unver<=2?'mid':'high',desc:unver>0?candidates.length+'개 중 '+unver+'개가 뉴스·커뮤니티 소스 미검증 상태입니다.':'모든 후보가 소스 검증됐습니다.',action:unver>0?'"미검증" 배지 후보는 커뮤니티에서 팬 반응을 직접 검색해 확인하세요.':'소스 링크를 클릭해 기사 내용이 장면과 일치하는지 한 번 더 확인하길 권장합니다.'},
    {icon:'🤖',label:'AI 영상 인식 한계',lv:'low',desc:'Gemini의 빠른 화면 전환·그래픽 오버레이 인식 오류 가능성이 있습니다.',action:'최종 편집 전 추천 구간을 영상에서 직접 확인하세요. 설명과 다를 경우 ±15초 인접 구간도 검토하세요.'},
    {icon:'📊',label:'3관점 합의도',lv:agreedCount>=candidates.length/2?'low':'mid',desc:agreedCount>0?candidates.length+'개 중 '+agreedCount+'개가 2개 이상 관점에서 동시에 선택됐습니다.':'3가지 관점이 동시에 추천한 후보가 적습니다.',action:'"✦ N개 관점 합의" 배지가 붙은 후보를 우선적으로 편집하세요.'},
  ];
  var html='<div class="err-report"><div class="err-title">⚠️ 결과 활용 전 확인하세요 — 오류 가능성 고지</div>';
  items.forEach(function(it){
    html+='<div class="err-item"><div class="err-head"><span>'+it.icon+'</span><strong style="font-size:.9rem">'+it.label+'</strong><span class="err-lv '+it.lv+'">'+(it.lv==='high'?'주의':it.lv==='mid'?'확인 권장':'양호')+'</span></div><div class="err-desc">'+it.desc+'</div><div class="err-action"><strong>👉 추천 행동:</strong> '+it.action+'</div></div>';
  });
  html+='</div>';
  return html;
}

// ─────────────────────────────────────────
// 결과 렌더링
// ─────────────────────────────────────────
function renderResults(r, vid){
  lastResult=r; window._lastVid=vid;
  var candidates=r.candidates, totalBefore=r.totalBefore, gameInfo=r.gameInfo, videoTitle=r.videoTitle;
  var sport=SPORTS[currentSport];
  var meta=candidates.length+'개 검증 통과 / 총 '+totalBefore+'개 후보 | '+sport.name;
  if(videoTitle) meta='"'+videoTitle+'" | '+meta;
  document.getElementById('resMeta').textContent=meta;
  document.getElementById('cards').innerHTML=candidates.length ? candidates.map(renderCard.bind(null,vid)).join('') : '<div class="empty"><div style="font-size:3rem;opacity:.2;margin-bottom:1rem">'+sport.emoji+'</div>검증된 후보를 찾지 못했습니다.</div>';
  document.getElementById('errReport').innerHTML=makeErrReport(candidates, gameInfo, squadInfo);
  document.getElementById('resEl').classList.add('on');
  document.getElementById('resEl').scrollIntoView({behavior:'smooth',block:'start'});
}

function renderCard(vid, c, i){
  var sport=SPORTS[currentSport];
  var ytUrl='https://www.youtube.com/watch?v='+vid+'&t='+c.start_sec+'s';
  var ais=c.ai_sources||[c.persp];
  var perspTags=ais.map(function(p){ return '<span class="tag t-persp">'+(PERSPECTIVES[p]&&PERSPECTIVES[p].emoji||'')+' '+(PERSPECTIVES[p]&&PERSPECTIVES[p].label||p)+'</span>'; }).join('');
  var agreeTag=(c.agreement||1)>1?'<span class="tag t-agree">✦ '+c.agreement+'개 관점 합의</span>':'';
  var verTag=(c.sources||[]).length>0?'<span class="tag t-ver">✓ 검증됨</span>':'<span class="tag t-unver">미검증</span>';
  var srcHtml=(c.sources||[]).length>0
    ?'<ul class="srclist">'+c.sources.slice(0,5).map(function(s){ return '<li class="srcitem"><span class="sdot"></span><div><a href="'+s.url+'" target="_blank">'+(s.title||'링크')+(s.yearNote?' <span style="color:var(--success);font-size:.63rem">['+s.yearNote+']</span>':'')+'</a><span class="srcub">'+s.url+'</span></div></li>'; }).join('')+'</ul>'
    :'<p class="ft" style="color:var(--muted)">검증 소스 없음</p>';
  var invWarn=(c.invalid_sources||[]).length>0?'<div style="margin-top:.4rem;font-size:.71rem;color:var(--warn);font-family:\'DM Mono\',monospace">⚠ 연도 불일치 소스 '+c.invalid_sources.length+'개 자동 제외</div>':'';
  var multiHtml='';
  if(c.multi_desc&&c.multi_desc.length){
    multiHtml='<div class="fl">🔍 관점별 해석 비교</div><div class="diff-grid">'+c.multi_desc.map(function(d){ return '<div class="diff-row"><span class="diff-lbl">'+(PERSPECTIVES[d.perspId]&&PERSPECTIVES[d.perspId].emoji||'')+' '+(PERSPECTIVES[d.perspId]&&PERSPECTIVES[d.perspId].label||d.perspId)+'</span><span class="ft">'+d.text+'</span></div>'; }).join('')+'</div>';
  }
  var vt=(c.verification_summary||'').slice(0,550);
  if((c.verification_summary||'').length>550) vt+='...';
  var verClass=vt&&!vt.trimStart().startsWith('NO_VERIFICATION')?' ok':'';
  var reactionHtml=c.fan_reaction_basis?'<div class="fl">💬 팬 반응 기반 선정 근거</div><div class="reaction-box">'+c.fan_reaction_basis+'</div>':'';

  return '<div class="card">'+
    '<div class="card-hd">'+
      '<div class="rank">'+String(i+1).padStart(2,'0')+'</div>'+
      '<div class="ctitle">'+(c.title||c.scene_description)+'</div>'+
      '<span class="tag t-time">'+fmtT(c.start_sec)+' – '+fmtT(c.end_sec)+'</span>'+
      verTag+perspTags+agreeTag+
    '</div>'+
    '<div class="card-body">'+
      '<div class="fl">📍 타임라인</div>'+
      '<p class="ft"><strong>'+fmtT(c.start_sec)+' ~ '+fmtT(c.end_sec)+'</strong> ('+(c.end_sec-c.start_sec)+'초) — <a href="'+ytUrl+'" target="_blank">▶ 해당 구간 바로가기 ↗</a></p>'+
      ((c.players&&c.players.length)?'<div class="fl">👤 등장 선수</div><p class="ft">'+c.players.join(', ')+'</p>':'')+
      '<div class="fl">🎬 장면 설명</div><p class="ft">'+(c.scene_description||'')+'</p>'+
      multiHtml+
      '<div class="fl">🔥 조회수에 좋은 이유</div><p class="ft">'+(c.engagement_reason||'')+'</p>'+
      '<div class="fl">🏆 팬에게 의미 있는 이유</div><p class="ft">'+(c.sports_significance||'')+'</p>'+
      reactionHtml+
      '<div class="fl">🔍 검증 결과'+(c.year_note?' — '+c.year_note:'')+'</div>'+
      srcHtml+invWarn+
      (vt?'<div class="ver-box'+verClass+'">'+vt+'</div>':'')+
    '</div>'+
  '</div>';
}



// ─────────────────────────────────────────