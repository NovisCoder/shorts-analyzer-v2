// ============================================================
// init.js — 앱 초기화 (DOMContentLoaded 이후 실행)
// ============================================================
// 초기화
// ─────────────────────────────────────────
(function init(){
  var k=lsGet(LS.KEY); if(k){ document.getElementById('gKey').value=k; markSaved(true); }
  var sp=lsGet(LS.SPORT); if(sp&&SPORTS[sp]){ currentSport=sp; ['kbo','lol'].forEach(function(s){ document.getElementById('sp-'+s).classList.toggle('on',s===currentSport); }); }
  budget=parseInt(lsGet(LS.BUDGET)||'10000');
  renderCost();
  loadGhConfig();
  renderHistPanel();
})();