// ============================================================
// api.js — Gemini API 호출, 재시도 로직, 토큰 추적
// ============================================================
// Gemini API 호출 (토큰 추적 내장)
// ─────────────────────────────────────────
// 재시도 딜레이: 429/high-demand 에러 시 최대 3회 재시도
async function callGemini(key, body){
  var MAX_RETRY = 3;
  var RETRY_DELAYS = [8000, 20000, 40000]; // 8초, 20초, 40초
  for(var attempt=0; attempt<MAX_RETRY; attempt++){
    try{
      var r = await fetch(G_BASE+G_MODEL+':generateContent?key='+key, {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
      });
      if(!r.ok){
        var e = await r.json();
        var msg = (e.error&&e.error.message) ? e.error.message : 'HTTP '+r.status;
        var isOverload = r.status===429 || r.status===503 ||
          msg.indexOf('high demand')!==-1 || msg.indexOf('quota')!==-1 ||
          msg.indexOf('overloaded')!==-1 || msg.indexOf('temporarily')!==-1;
        if(isOverload && attempt < MAX_RETRY-1){
          var delay = RETRY_DELAYS[attempt];
          log('⏳ API 과부하 감지 — '+Math.round(delay/1000)+'초 후 재시도 ('+(attempt+2)+'/'+MAX_RETRY+')...','warn');
          await new Promise(function(res){ setTimeout(res, delay); });
          continue;
        }
        throw new Error(msg);
      }
      var d = await r.json();
      var tok = extractTok(d); addTok(tok.i, tok.o);
      return d;
    }catch(err){
      var isNet = err.message && (err.message.indexOf('fetch')!==-1 || err.message.indexOf('network')!==-1);
      if(isNet && attempt < MAX_RETRY-1){
        var delay = RETRY_DELAYS[attempt];
        log('⏳ 네트워크 오류 — '+Math.round(delay/1000)+'초 후 재시도 ('+(attempt+2)+'/'+MAX_RETRY+')...','warn');
        await new Promise(function(res){ setTimeout(res, delay); });
        continue;
      }
      throw err;
    }
  }
}
async function geminiJSON(key, prompt, videoUrl){
  var parts = [{text:prompt}];
  if(videoUrl) parts.push({file_data:{mime_type:'video/youtube',file_uri:videoUrl}});
  var d = await callGemini(key, {contents:[{parts:parts}], generationConfig:{temperature:0.4, responseMimeType:'application/json'}});
  var txt = (d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts&&d.candidates[0].content.parts[0]&&d.candidates[0].content.parts[0].text) || '{}';
  try{ return JSON.parse(txt.replace(/```json|```/g,'').trim()); }
  catch(e){ throw new Error('JSON 파싱 실패: '+txt.slice(0,100)); }
}
async function geminiSearch(key, prompt){
  var d = await callGemini(key, {contents:[{parts:[{text:prompt}]}], tools:[{google_search:{}}], generationConfig:{temperature:0.2}});
  var parts = (d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts) || [];
  var text=''; parts.forEach(function(p){ if(p.text) text+=p.text; });
  var chunks = (d.candidates&&d.candidates[0]&&d.candidates[0].groundingMetadata&&d.candidates[0].groundingMetadata.groundingChunks) || [];
  var sources = chunks.filter(function(c){ return c.web; }).map(function(c){ return {title:c.web.title||'링크', url:c.web.uri}; });
  return {text:text, sources:sources};
}

// ─────────────────────────────────────────