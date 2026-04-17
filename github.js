// ============================================================
// github.js — GitHub PAT 설정, 자동 저장
// ============================================================
// GitHub 자동 저장
// ─────────────────────────────────────────
var ghConfig = { owner:'', repo:'', token:'' };

function loadGhConfig(){
  ghConfig.owner = lsGet(LS.GH_OWNER)||'';
  ghConfig.repo  = lsGet(LS.GH_REPO)||'';
  ghConfig.token = lsGet(LS.GH_TOKEN)||'';
  if(ghConfig.owner) document.getElementById('ghOwner').value = ghConfig.owner;
  if(ghConfig.repo)  document.getElementById('ghRepo').value  = ghConfig.repo;
  if(ghConfig.token) document.getElementById('ghToken').value = ghConfig.token;
  updateGhStatus();
}

function saveGhConfig(){
  var owner = document.getElementById('ghOwner').value.trim();
  var repo  = document.getElementById('ghRepo').value.trim();
  var token = document.getElementById('ghToken').value.trim();
  if(!owner||!repo||!token){ toast('사용자명, 리포지토리명, 토큰을 모두 입력해주세요','warn'); return; }
  if(token.indexOf('ghp_')<0 && token.indexOf('github_pat_')<0){ toast('올바른 GitHub PAT 형식이 아닙니다','warn'); return; }
  lsSet(LS.GH_OWNER,owner); lsSet(LS.GH_REPO,repo); lsSet(LS.GH_TOKEN,token);
  ghConfig = {owner:owner, repo:repo, token:token};
  updateGhStatus('connected');
  toast('GitHub 설정 저장 완료 ✓ 분석 결과가 자동으로 GitHub에 저장됩니다','ok');
}

function clearGhConfig(){
  lsDel(LS.GH_OWNER); lsDel(LS.GH_REPO); lsDel(LS.GH_TOKEN);
  ghConfig = {owner:'',repo:'',token:''};
  document.getElementById('ghOwner').value='';
  document.getElementById('ghRepo').value='';
  document.getElementById('ghToken').value='';
  updateGhStatus();
  toast('GitHub 설정 삭제됨','warn');
}

function onGhInput(){ /* 입력 중 상태 변화 없음 */ }

function updateGhStatus(state){
  var el = document.getElementById('ghStatus');
  if(!el) return;
  var hasConfig = ghConfig.owner&&ghConfig.repo&&ghConfig.token;
  if(state==='connected'||(hasConfig&&!state)){
    el.className='gh-status connected';
    el.innerHTML='<span class="gh-dot"></span>'+ghConfig.owner+'/'+ghConfig.repo;
  }else if(state==='saving'){
    el.className='gh-status saving';
    el.innerHTML='<span class="gh-dot"></span>GitHub 저장 중...';
  }else if(state==='error'){
    el.className='gh-status error';
    el.innerHTML='<span class="gh-dot"></span>GitHub 저장 실패';
  }else{
    el.className='gh-status';
    el.innerHTML='<span class="gh-dot"></span>GitHub 미연결';
  }
}

function isGhConfigured(){
  return !!(ghConfig.owner&&ghConfig.repo&&ghConfig.token);
}

async function saveToGitHub(result, vid){
  if(!isGhConfigured()) return;
  var gi = result.gameInfo||{};
  var sport = SPORTS[currentSport];
  var date = gi.date||new Date().toISOString().slice(0,10);
  var teamsSafe = (gi.teams||'unknown').replace(/[^a-zA-Z0-9가-힣_-]/g,'_');
  var filename = '기록/'+date+'_'+teamsSafe+'_'+currentSport+'.json';
  var data = {
    savedAt: new Date().toISOString(),
    sport: sport.name,
    videoUrl: 'https://www.youtube.com/watch?v='+vid,
    videoTitle: result.videoTitle||'',
    gameInfo: gi,
    totalCandidatesBefore: result.totalBefore,
    verifiedCandidates: result.candidates
  };

  updateGhStatus('saving');
  log('[GitHub] 기록/ 폴더에 저장 중 → '+filename,'g');

  try{
    // 기존 파일 SHA 확인 (업데이트 시 필요)
    var sha = '';
    try{
      var chk = await fetch(
        'https://api.github.com/repos/'+ghConfig.owner+'/'+ghConfig.repo+'/contents/'+filename,
        {headers:{'Authorization':'token '+ghConfig.token,'Accept':'application/vnd.github.v3+json'}}
      );
      if(chk.ok){ var ex=await chk.json(); sha=ex.sha||''; }
    }catch(e){}

    var jsonStr = JSON.stringify(data,null,2);
    var encoded = btoa(unescape(encodeURIComponent(jsonStr)));
    var body = {
      message: 'analysis: '+(gi.teams||'game')+' '+date,
      content: encoded,
      branch: 'main'
    };
    if(sha) body.sha = sha;

    var res = await fetch(
      'https://api.github.com/repos/'+ghConfig.owner+'/'+ghConfig.repo+'/contents/'+filename,
      {method:'PUT',
       headers:{'Authorization':'token '+ghConfig.token,'Accept':'application/vnd.github.v3+json','Content-Type':'application/json'},
       body:JSON.stringify(body)}
    );

    if(!res.ok){ var err=await res.json(); throw new Error(err.message||'GitHub API 오류 '+res.status); }

    updateGhStatus('connected');
    var fileUrl='https://github.com/'+ghConfig.owner+'/'+ghConfig.repo+'/blob/main/'+filename;
    log('[GitHub] ✓ 저장 완료: <a href="'+fileUrl+'" target="_blank" style="color:var(--accent2)">'+filename+' ↗</a>','ok');
    toast('GitHub에 자동 저장됨 ✓','ok');
  }catch(e){
    updateGhStatus('error');
    log('[GitHub] 저장 실패: '+e.message,'err');
    toast('GitHub 저장 실패: '+e.message,'err');
    setTimeout(function(){ if(isGhConfigured()) updateGhStatus('connected'); },3000);
  }
}
// ─────────────────────────────────────────