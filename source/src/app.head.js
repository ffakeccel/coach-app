(function(){
'use strict';
const VERSION='6.0';
const API='https://generativelanguage.googleapis.com/v1beta';
const CHAT_MODELS=['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-flash-lite-latest','gemini-2.5-flash-lite','gemini-3.5-flash','gemini-flash-latest','gemini-3.8-flash','gemini-2.5-flash'];
const MEM_MODELS=['gemini-3.1-flash-lite','gemini-3.5-flash-lite','gemini-flash-lite-latest','gemini-2.5-flash-lite','gemini-2.5-flash'];
const LS={key:'kocum.key',chats:'kocum.chats',cur:'kocum.cur',mem:'kocum.mem',profile:'kocum.profile',model:'kocum.model',avail:'kocum.models',coach:'kocum.coach',good:'kocum.good',cool:'kocum.cool',insSkip:'kocum.installSkip',picked:'kocum.picked'};
const SAFETY=['HARM_CATEGORY_DANGEROUS_CONTENT','HARM_CATEGORY_HARASSMENT','HARM_CATEGORY_HATE_SPEECH','HARM_CATEGORY_SEXUALLY_EXPLICIT','HARM_CATEGORY_CIVIC_INTEGRITY'].map(c=>({category:c,threshold:'BLOCK_NONE'}));
const MAX_HISTORY=60;
const MAX_HISTORY_CHARS=48000;
const MAX_MEM=500;
const $=s=>document.querySelector(s);
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
          set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast('Storage may be full!')}},
          del(k){localStorage.removeItem(k)}};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.remove('show'),2200)}
function haptic(ms){try{navigator.vibrate&&navigator.vibrate(ms||8)}catch(e){}}
const getKey=()=>ls.get(LS.key,'');
const UA=navigator.userAgent||'';
const IS_IOS=/iPhone|iPad|iPod/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1);
const IS_ANDROID=/Android/i.test(UA);
const IS_MOBILE=IS_IOS||IS_ANDROID||/Mobile|Opera Mini|IEMobile/i.test(UA);
const STANDALONE=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: fullscreen)').matches);
const PARAMS=new URLSearchParams(location.search);

// ---------- Coaches & likeness avatars ----------
/*__COACHES__*/
/*__AVATARS__*/
const coachById=id=>COACHES.find(c=>c.id===id)||COACHES[0];
const avatarHTML=c=>`<img alt="" src="${AVATARS[c.id]||AVATARS.coach}" draggable="false">`;
const defaultCoach=()=>coachById(ls.get(LS.coach,'coach'));

// ---------- Manifest fallback for the single-file build ----------
try{
  const ml=document.querySelector('link[rel=manifest]');
  if(ml&&!ml.getAttribute('href')&&location.protocol.startsWith('http')){
    const icon=document.querySelector('link[rel=apple-touch-icon]').href;const start=location.href.split('#')[0].split('?')[0];
    const man={name:'Coach',short_name:'Coach',start_url:start,scope:start.replace(/[^/]*$/,''),display:'standalone',background_color:'#312e2b',theme_color:'#312e2b',icons:[{src:icon,sizes:'180x180',type:'image/png'}]};
    ml.href=URL.createObjectURL(new Blob([JSON.stringify(man)],{type:'application/manifest+json'}));
  }
}catch(e){}
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
if('serviceWorker' in navigator&&location.protocol.startsWith('http')&&document.documentElement.dataset.sw==='1'){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{}));
}
