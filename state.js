// ============================================================
// state.js — 전역 상태 변수, localStorage 유틸
// ============================================================
// 전역 상태
// ─────────────────────────────────────────
var currentSport       = 'kbo';
var confirmedGameInfo  = null;
var squadInfo          = '';
var reactionContext    = '';
var budget             = 10000;
var viewMonth          = new Date();

// ─────────────────────────────────────────
// 스토리지
// ─────────────────────────────────────────
function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function lsDel(k){try{localStorage.removeItem(k);}catch(e){}}

// ─────────────────────────────────────────
// 토스트
// ─────────────────────────────────────────

// ─────────────────────────────────────────