// ============================================================
// config.js — 상수, 관점 정의, SPORTS 프롬프트 정의
// ============================================================
// 상수 / 관점 정의
// ─────────────────────────────────────────
const PERSPECTIVES = {
  viral:    { label:'바이럴 관점', emoji:'🔥' },
  tactical: { label:'전술 관점',   emoji:'📋' },
  stats:    { label:'스탯 관점',   emoji:'📊' },
};
const PERSP_STYLES = {
  viral:   '바이럴 관점으로 분석: SNS 화제·팬 열광·밈 가능성·유튜브 알고리즘 최적화 클립 중심으로 선별하세요.',
  tactical:'전술 관점으로 분석: 탁월한 전략 판단·팀워크·작전 성공/실패·경기 흐름을 바꾼 장면 중심으로 선별하세요.',
  stats:   '스탯 관점으로 분석: 역대 기록 경신·시즌 통계상 의미·역사적으로 드문 퍼포먼스 중심으로 선별하세요.',
};
const ACTIVE_PERSP = ['viral','tactical','stats'];

const LS = { KEY:'sa_key', SPORT:'sa_sport', COST:'sa_cost', BUDGET:'sa_budget', HISTORY:'sa_history', GH_TOKEN:'sa_gh_token', GH_REPO:'sa_gh_repo', GH_OWNER:'sa_gh_owner' };
const MAX_HISTORY = 10;
const G_BASE  = 'https://generativelanguage.googleapis.com/v1beta/models/';
const G_MODEL = 'gemini-2.5-flash';

// ─────────────────────────────────────────
// 종목 정의
// ─────────────────────────────────────────
const SPORTS = {
  kbo: {
    name: 'KBO 프로야구', emoji: '⚾',
    makeAnalysisPrompt: function(url, perspStyle, squad, reactions) {
      var p = '당신은 KBO 프로야구 전문가이자 유튜브 쇼츠 편집 전문가입니다.\n' + perspStyle + '\n';
      if (squad) p += '\n실제 출전 선수 명단:\n' + squad + '\n위 명단에 없는 선수 장면은 선택하지 마세요.\n';
      if (reactions) p += '\n=== 팬 반응 사전 조사 (매우 중요) ===\n팬들이 YouTube 댓글·뉴스·SNS에서 화제로 삼은 장면입니다. 이를 우선 고려하세요.\n' + reactions + '\n=== 사전 조사 종료 ===\n';
      p += '\n이 KBO 하이라이트 영상을 주의 깊게 시청하세요: ' + url + '\n';
      p += '영상을 직접 보고 쇼츠로 만들기 좋은 장면 5~6개를 찾아주세요.\n';
      p += '타임스탬프 기입 규칙 (매우 중요):\n';
      p += '- start_sec와 end_sec는 영상 플레이어에서 실제로 보이는 타임코드(초 단위)를 그대로 기입하세요.\n';
      p += '- 영상 전체 길이를 초과하는 타임스탬프는 절대 기입하지 마세요.\n';
      p += '- 장면을 정확히 확인한 후 시작과 끝 타임코드를 각각 측정해 기입하세요.\n';
      p += '- 불확실한 경우 보수적으로(더 짧게) 잡으세요. 추측으로 기입하지 마세요.\n';
      p += '팬 반응에서 많이 언급된 장면과 영상에서 실제 확인된 장면을 우선 선택하세요.\n';
      p += 'JSON으로만 반환(마크다운 없이):\n{"video_title":"영상 제목","game_info":{"teams":"홈팀 vs 원정팀","date":"YYYY-MM-DD","season":"시즌","final_score":"스코어"},"candidates":[{"rank":1,"title":"쇼츠 제목(한국어,20자이내)","start_sec":45,"end_sec":82,"players":["선수명"],"scene_description":"장면 설명(한국어)","engagement_reason":"조회수 이유(한국어, 팬 반응 데이터 반영)","sports_significance":"야구팬 의미(한국어)","fan_reaction_basis":"팬 반응 기반 선정 근거(한국어)","viral_potential":"high"}]}';
      return p;
    },
    makeSquadPrompt: function(date, home, away, season) {
      return '다음 KBO 경기의 실제 출전 선수 명단을 검색해주세요.\n경기: ' + home + ' vs ' + away + ' | 날짜: ' + date + ' | 시즌: ' + season + '\n1. 해당 경기 날짜의 실제 출전 선수 명단 및 선발 라인업\n2. 주요 투수 정보\n한국어로 요약하고 선수 이름 목록을 명확하게 작성해주세요.';
    },
    makeVerifyPrompt: function(c, gi, squad) {
      var yr = gi.date ? gi.date.slice(0,4) : new Date().getFullYear();
      var p = '다음 KBO 야구 장면 관련 뉴스·커뮤니티를 검색해주세요. 반드시 ' + yr + '년 자료만 사용하세요.\n';
      p += '경기: ' + (gi.teams||'KBO') + ' ' + (gi.date||'') + ' | 장면: "' + c.scene_description + '" | 선수: ' + (c.players||[]).join(', ') + '\n';
      if (squad) p += '출전 선수: ' + squad.slice(0,200) + '\n';
      p += '검색: 네이버스포츠·스포츠조선·엑스포츠뉴스, MLB파크·에펨코리아·네이버야구카페\n';
      p += '각 결과의 날짜(' + yr + '년)를 반드시 명시하고 관련 URL 포함해 한국어로 요약. 없으면 NO_VERIFICATION_FOUND로 시작.';
      return p;
    },
    makeReactionPrompt1: function(videoUrl, teams, date, year) {
      return 'YouTube 영상 댓글과 팬 반응을 검색해주세요.\n영상: ' + videoUrl + '\n경기: ' + teams + ' ' + date + '\n팬들이 가장 많이 언급한 장면·선수·플레이를 정리하고, ' + year + '년 자료만 한국어로 요약해주세요.';
    },
    makeReactionPrompt2: function(teams, date, year) {
      return '다음 KBO 경기 뉴스 기사와 기사 댓글을 검색해주세요. 반드시 ' + year + '년 자료만 사용하세요.\n검색: ' + teams + ' ' + date + ' ' + year + '년 KBO 경기 뉴스 하이라이트 반응 스포츠조선 네이버스포츠 엑스포츠뉴스\n1. 어떤 장면이 기사화됐는지\n2. 기사 댓글에서 화제가 된 장면·선수\n3. 팬들이 주목한 플레이\nURL 포함해 한국어로 요약해주세요.';
    },
    makeReactionPrompt3: function(teams, date, year) {
      return '다음 KBO 경기의 SNS·커뮤니티 팬 반응을 검색해주세요. 반드시 ' + year + '년 자료만 사용하세요.\n검색: ' + teams + ' ' + date + ' ' + year + '년 KBO 야구 MLB파크 에펨코리아 팬 반응 명장면 화제\n1. 커뮤니티에서 화제가 된 장면\n2. 쇼츠·클립으로 많이 공유된 플레이\n3. 트위터/X 화제 하이라이트\n가장 많이 언급된 장면을 한국어로 요약해주세요.';
    }
  },
  lol: {
    name: '리그오브레전드', emoji: '🎮',
    makeAnalysisPrompt: function(url, perspStyle, squad, reactions) {
      var p = '당신은 리그오브레전드 e스포츠 전문가이자 유튜브 쇼츠 편집 전문가입니다.\n' + perspStyle + '\n';
      if (squad) p += '\n실제 출전 선수 및 챔피언 정보:\n' + squad + '\n위 정보에 없는 선수·챔피언 장면은 선택하지 마세요.\n';
      if (reactions) p += '\n=== 팬 반응 사전 조사 (매우 중요) ===\n팬들이 YouTube 댓글·뉴스·SNS에서 화제로 삼은 장면입니다. 이를 우선 고려하세요.\n' + reactions + '\n=== 사전 조사 종료 ===\n';
      p += '\n이 LoL 하이라이트 영상을 주의 깊게 시청하세요: ' + url + '\n';
      p += '영상을 직접 보고 쇼츠로 만들기 좋은 장면 5~6개를 찾아주세요.\n';
      p += '타임스탬프 기입 규칙 (매우 중요):\n';
      p += '- start_sec와 end_sec는 영상 플레이어에서 실제로 보이는 타임코드(초 단위)를 그대로 기입하세요.\n';
      p += '- 영상 전체 길이를 초과하는 타임스탬프는 절대 기입하지 마세요.\n';
      p += '- 장면을 정확히 확인한 후 시작과 끝 타임코드를 각각 측정해 기입하세요.\n';
      p += '- 불확실한 경우 보수적으로(더 짧게) 잡으세요. 추측으로 기입하지 마세요.\n';
      p += '팬 반응에서 많이 언급된 장면과 영상에서 실제 확인된 장면을 우선 선택하세요.\n';
      p += 'JSON으로만 반환(마크다운 없이):\n{"video_title":"영상 제목","game_info":{"teams":"팀A vs 팀B","date":"YYYY-MM-DD","season":"시즌","final_score":"세트스코어"},"candidates":[{"rank":1,"title":"쇼츠 제목(한국어,20자이내)","start_sec":45,"end_sec":82,"players":["선수명(챔피언명)"],"scene_description":"장면 설명(한국어)","engagement_reason":"조회수 이유(한국어, 팬 반응 데이터 반영)","sports_significance":"LoL팬 의미(한국어)","fan_reaction_basis":"팬 반응 기반 선정 근거(한국어)","viral_potential":"high"}]}';
      return p;
    },
    makeSquadPrompt: function(date, home, away, season) {
      return '다음 LoL 경기의 실제 출전 선수 명단을 검색해주세요.\n경기: ' + home + ' vs ' + away + ' | 날짜: ' + date + ' | 시즌: ' + season + '\n1. 포지션별 출전 선수 5명\n2. 각 선수가 사용한 챔피언\n3. 픽밴 정보\n한국어로 요약하고 선수 이름 목록을 명확하게 작성해주세요.';
    },
    makeVerifyPrompt: function(c, gi, squad) {
      var yr = gi.date ? gi.date.slice(0,4) : new Date().getFullYear();
      var p = '다음 LoL 경기 장면 관련 뉴스·커뮤니티를 검색해주세요. 반드시 ' + yr + '년 자료만 사용하세요.\n';
      p += '경기: ' + (gi.teams||'LCK') + ' ' + (gi.date||'') + ' | 장면: "' + c.scene_description + '" | 선수: ' + (c.players||[]).join(', ') + '\n';
      if (squad) p += '출전 선수: ' + squad.slice(0,200) + '\n';
      p += '검색: 인벤·포모스·게임메카, 루리웹·에펨코리아·네이버롤카페\n';
      p += '각 결과의 날짜(' + yr + '년)를 반드시 명시하고 관련 URL 포함해 한국어로 요약. 없으면 NO_VERIFICATION_FOUND로 시작.';
      return p;
    },
    makeReactionPrompt1: function(videoUrl, teams, date, year) {
      return 'YouTube 영상 댓글과 팬 반응을 검색해주세요.\n영상: ' + videoUrl + '\n경기: ' + teams + ' ' + date + '\n팬들이 가장 많이 언급한 장면·선수·플레이를 정리하고, ' + year + '년 자료만 한국어로 요약해주세요.';
    },
    makeReactionPrompt2: function(teams, date, year) {
      return '다음 LoL 경기 뉴스 기사와 기사 댓글을 검색해주세요. 반드시 ' + year + '년 자료만 사용하세요.\n검색: ' + teams + ' ' + date + ' ' + year + '년 LCK 경기 뉴스 하이라이트 반응 인벤 포모스 게임메카\n1. 어떤 장면이 기사화됐는지\n2. 기사 댓글에서 화제가 된 장면·선수\n3. 팬들이 주목한 플레이\nURL 포함해 한국어로 요약해주세요.';
    },
    makeReactionPrompt3: function(teams, date, year) {
      return '다음 LoL 경기의 SNS·커뮤니티 팬 반응을 검색해주세요. 반드시 ' + year + '년 자료만 사용하세요.\n검색: ' + teams + ' ' + date + ' ' + year + '년 LCK LoL 루리웹 에펨코리아 인벤 팬 반응 명장면 화제\n1. 커뮤니티에서 화제가 된 장면\n2. 쇼츠·클립으로 많이 공유된 플레이\n3. 트위터/X 화제 하이라이트\n가장 많이 언급된 장면을 한국어로 요약해주세요.';
    }
  }
};

// ─────────────────────────────────────────