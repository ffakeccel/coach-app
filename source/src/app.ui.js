// ---------- Gemini ----------
let cooldowns=ls.get(LS.cool,{});
let bgPausedUntil=0;
function setCooldown(m,ms){
  const until=Date.now()+Math.max(6000,Math.min(ms||35000,180000));
  cooldowns[m]=Math.max(cooldowns[m]||0,until);
  ls.set(LS.cool,cooldowns);
}
function clearCooldown(m){if(cooldowns[m]){delete cooldowns[m];ls.set(LS.cool,cooldowns)}}
function parseRetryMs(errObj,msg,retryHdr){
  if(retryHdr){const s=parseFloat(retryHdr);if(isFinite(s)&&s>0)return Math.round(s*1000)}
  const details=(errObj&&errObj.details)||[];
  for(const d of details){
    if(d&&typeof d.retryDelay==='string'){
      const m=d.retryDelay.match(/([\d.]+)s/i);
      if(m)return Math.round(parseFloat(m[1])*1000);
    }
  }
  const mm=String(msg||'').match(/retry(?:\s+again)?\s+in\s+([\d.]+)\s*(ms|s)/i);
  if(mm)return Math.round(parseFloat(mm[1])*(mm[2].toLowerCase()==='ms'?1:1000));
  return 0;
}
function availableModels(){return ls.get(LS.avail,null)}
function modelChain(list){
  const avail=availableModels();const chosen=ls.get(LS.model,'auto');
  let chain=list.slice();
  if(avail&&avail.length){chain=chain.filter(m=>avail.includes(m));if(!chain.length)chain=avail.filter(m=>/flash/.test(m)&&!/(image|tts|live|audio|transcribe|robotics|computer)/.test(m)).slice(0,4)}
  if(!chain.length)chain=list.slice(0,4);
  if(chosen==='auto'&&list===CHAT_MODELS){const good=ls.get(LS.good,'');if(good&&chain.includes(good))chain=[good,...chain.filter(m=>m!==good)]}
  else if(chosen&&chosen!=='auto'&&list===CHAT_MODELS)chain=[chosen,...chain.filter(m=>m!==chosen)];
  const now=Date.now();
  const fresh=chain.filter(m=>(cooldowns[m]||0)<=now);
  const cooling=chain.filter(m=>(cooldowns[m]||0)>now).sort((a,b)=>(cooldowns[a]||0)-(cooldowns[b]||0));
  return [...fresh,...cooling];
}
async function fetchModels(key){
  const r=await fetch(`${API}/models?pageSize=200`,{headers:{'x-goog-api-key':key}});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));
  return (j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name.replace('models/',''));
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class ApiErr extends Error{constructor(msg,status,retryMs){super(msg);this.status=status;this.retryMs=retryMs||0}}
async function callModel(model,body,{stream=false,onText}={}){
  const key=getKey();
  const url=`${API}/models/${model}:${stream?'streamGenerateContent?alt=sse':'generateContent'}`;
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)});
  if(!r.ok){
    let j={};try{j=await r.json()}catch(e){
    clearTimeout(slowTimer);}
    const e=j.error||(Array.isArray(j)&&j[0]&&j[0].error)||{};
    const msg=e.message||('HTTP '+r.status);
    throw new ApiErr(msg,r.status,parseRetryMs(e,msg,r.headers.get('retry-after')));
  }
  let text='',finish='',blocked='';
  const take=d=>{
    if(d.error){const e=new ApiErr(d.error.message||'Stream error',d.error.code||503,parseRetryMs(d.error,d.error.message));e.partial=text;throw e}
    if(d.promptFeedback&&d.promptFeedback.blockReason)blocked=d.promptFeedback.blockReason;
    const c=(d.candidates||[])[0];if(!c)return;
    if(c.finishReason)finish=c.finishReason;
    const parts=(c.content&&c.content.parts)||[];
    for(const p of parts){if(p.text&&!p.thought){text+=p.text;onText&&onText(text)}}
  };
  if(stream&&r.body&&r.body.getReader){
    const rd=r.body.getReader();const dec=new TextDecoder();let buf='';
    for(;;){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});
      let idx;while((idx=buf.search(/\r?\n\r?\n/))>=0){const chunk=buf.slice(0,idx);buf=buf.slice(idx).replace(/^\r?\n\r?\n/,'');
        for(const line of chunk.split(/\r?\n/))if(line.startsWith('data:')){const s=line.slice(5).trim();if(s&&s!=='[DONE]')try{take(JSON.parse(s))}catch(e){if(e instanceof ApiErr)throw e}}}}
  }else{const j=await r.json();take(j)}
  if(!text.trim()){
    if(blocked==='SAFETY'||finish==='SAFETY')throw new ApiErr('SAFETY',400);
    throw new ApiErr('Empty response ('+(finish||'unknown')+')',503);
  }
  return {text,model,finish};
}
async function robust(models,body,opts,onWait){
  const maxPasses=(opts&&opts.maxPasses)||3;
  const noSleep=!!(opts&&opts.noSleep);
  let lastErr;
  for(let pass=0;pass<maxPasses;pass++){
    const now=Date.now();
    const ordered=pass===0?models:models.slice().sort((a,b)=>(cooldowns[a]||0)-(cooldowns[b]||0));
    if(pass>0&&!noSleep){
      const earliest=Math.max(0,(cooldowns[ordered[0]]||0)-now);
      const exp=Math.min(8500,Math.round(900*Math.pow(1.9,pass-1)+Math.random()*600));
      const waitMs=earliest>0?Math.min(earliest+200,12000):exp;
      onWait&&onWait(waitMs);
      await sleep(waitMs);
    }
    for(let i=0;i<ordered.length;i++){
      const m=ordered[i];
      try{
        const res=await callModel(m,body,opts);
        clearCooldown(m);
        if(models.includes(m))ls.set(LS.good,m);
        return res;
      }catch(e){
        lastErr=e;
        if(e.partial&&e.partial.length>120)return {text:e.partial+'\n\n_(Stream interrupted. Type "continue".)_',model:m,finish:'PARTIAL'};
        if(e.status===400&&e.message==='SAFETY')throw e;
        if(e.status===401||e.status===403)throw e;
        if(e.status===404||e.status===400)continue;
        if(e.status===429){
          setCooldown(m,e.retryMs||35000);
          bgPausedUntil=Math.max(bgPausedUntil,Date.now()+45000);
          if(noSleep)continue;
          if(i<ordered.length-1){onWait&&onWait(250);await sleep(160+Math.floor(Math.random()*220))}
        }else{
          setCooldown(m,12000);
          if(noSleep)continue;
          if(i<ordered.length-1){onWait&&onWait(250);await sleep(200+Math.floor(Math.random()*250))}
        }
      }
    }
  }
  throw lastErr||new Error('Could not reach Gemini');
}

// ---------- Header & Chat UI ----------
const msgsEl=$('#msgs');
function updateHeader(){
  const C=chatCoach(curChat());
  $('#hAv').innerHTML=avatarHTML(C);
  $('#hAv').style.background=C.color;
  $('#hName').textContent=C.name;
  const sub=$('#hSub');
  sub.classList.toggle('typing',busy);
  $('#hSubT').textContent=busy?'typing…':(C.id==='coach'?'online':C.handle);
}
function render(){
  const c=curChat();const C=chatCoach(c);
  updateHeader();
  msgsEl.innerHTML='';
  if(!c||!c.messages.length){
    const h=document.createElement('div');h.className='hero';
    h.innerHTML=`<div class="av" style="background:${C.color}">${avatarHTML(C)}</div><h2>${esc(C.name)}</h2><div class="hd">${esc(C.handle)} · ${esc(C.tags.join(' • '))}</div><div class="say">${esc(C.greeting)}</div>`;
    const g=document.createElement('div');g.className='chips';
    C.chips.forEach(([em,t])=>{const b=document.createElement('button');b.className='chip tap';b.innerHTML=`<span class="em">${em}</span><b>${esc(t)}</b>`;b.onclick=()=>{haptic(6);$('#input').value=t;send()};g.appendChild(b)});
    msgsEl.append(h,g);return;
  }
  c.messages.forEach(m=>addBubble(m.role,m.text,m.err,C));
  scrollDown(true);
}
function addBubble(role,text,err,C){
  const coach=C||chatCoach(curChat());
  const w=document.createElement('div');w.className='msg '+(role==='user'?'user':'bot');
  if(role!=='user'){
    const av=document.createElement('div');av.className='av';av.style.background=coach.color;av.innerHTML=avatarHTML(coach);
    w.appendChild(av);
  }
  const b=document.createElement('div');b.className='bubble'+(err?' err':'');
  if(role==='user')b.textContent=text;else b.innerHTML=md(text);
  // Long-press to copy
  let timer=0;
  b.addEventListener('pointerdown',()=>{timer=setTimeout(()=>{b.classList.add('held');haptic(12);const raw=role==='user'?text:b.innerText;navigator.clipboard&&navigator.clipboard.writeText(raw).then(()=>toast('Copied')).catch(()=>{});setTimeout(()=>b.classList.remove('held'),220)},450)});
  const cancel=()=>{clearTimeout(timer);b.classList.remove('held')};
  b.addEventListener('pointerup',cancel);b.addEventListener('pointercancel',cancel);b.addEventListener('pointermove',cancel);
  w.appendChild(b);msgsEl.appendChild(w);return b;
}
function scrollDown(force){const near=msgsEl.scrollHeight-msgsEl.scrollTop-msgsEl.clientHeight<160;if(force||near)msgsEl.scrollTop=msgsEl.scrollHeight}
async function send(){
  const inp=$('#input');const text=inp.value.trim();if(!text||busy)return;
  if(!getKey()){showOnboard();return}
  busy=true;$('#sendBtn').disabled=true;inp.value='';autosize();
  let c=curChat();if(!c)c=newChat();
  const C=chatCoach(c);
  if(!c.messages.length)msgsEl.innerHTML='';
  c.messages.push({role:'user',text,ts:Date.now()});
  if(c.title==='New chat')c.title=text.slice(0,48);
  c.updated=Date.now();saveChats();
  updateHeader();
  addBubble('user',text,false,C);
  const b=addBubble('model','',false,C);b.innerHTML='<span class="typing"><i></i><i></i><i></i></span>';
  const st=document.createElement('div');st.className='status';
  let gotToken=false,waiting=false;
  const slowTimer=setTimeout(()=>{if(!gotToken&&waiting){st.textContent='Still working, hang on…';if(!st.parentNode)b.appendChild(st)}},8000);
  scrollDown(true);
  const body={systemInstruction:{parts:[{text:systemPrompt(c.coach,c)}]},contents:toContents(c.messages.filter(m=>!m.err)),safetySettings:SAFETY,generationConfig:{temperature:0.75,maxOutputTokens:4096}};
  let raf=0;
  try{
    const streamOpts={stream:true,onText:t=>{gotToken=true;clearTimeout(slowTimer);cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{b.innerHTML=md(t);scrollDown()})}};
    const onWait=()=>{waiting=true};
    const res=await robust(modelChain(CHAT_MODELS),body,streamOpts,onWait);
    clearTimeout(slowTimer);
    cancelAnimationFrame(raf);
    let t=res.text;if(res.finish==='MAX_TOKENS')t+='\n\n_(Answer was cut off for length. Type "continue".)_';
    b.innerHTML=md(t);
    c.messages.push({role:'model',text:t,ts:Date.now(),model:res.model});c.updated=Date.now();saveChats();
    queueMemory(text,t);maybeSummarizeChat(c);
  }catch(e){
    let msg=e.message==='SAFETY'?'Google\'s safety filter blocked this answer. Try rephrasing.':
      e.status===429?'You hit the free usage limit. Wait a minute and try again (or tomorrow if daily limit).':
      e.status>=500?'Google\'s servers are very busy right now. Try again shortly.':
      (e.message||'Connection error. Check your internet.');
    b.classList.add('err');b.innerHTML=md('⚠️ '+msg);
    c.messages.push({role:'model',text:'⚠️ '+msg,ts:Date.now(),err:true});saveChats();
  }finally{busy=false;$('#sendBtn').disabled=false;updateHeader();scrollDown()}
}
function autosize(){const t=$('#input');t.style.height='auto';t.style.height=Math.min(t.scrollHeight,140)+'px'}
$('#input').addEventListener('input',autosize);
$('#input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!('ontouchstart' in window)){e.preventDefault();send()}});
$('#sendBtn').onclick=()=>{haptic(8);send()};
function startFreshChat(){const c=curChat();if(c&&!c.messages.length){tab('chatView');return}newChat(defaultCoach().id);render();tab('chatView');if(!IS_MOBILE)$('#input').focus()}
$('#newChatBtn').onclick=()=>{haptic(6);startFreshChat()};
$('#newChatBtn2').onclick=()=>{haptic(6);startFreshChat()};

// ---------- Coach Picker (featured bust + grid) ----------
let sheetCoach=null;
let previewId=null;
const quipBag={};
function nextQuip(C){
  const list=(C.quips&&C.quips.length)?C.quips:[C.greeting||C.sample||''];
  if(list.length<=1)return (list[0]||'').replace(/\*\*/g,'');
  let bag=quipBag[C.id];
  const lastIdx=quipBag[C.id+'_last'];
  if(!bag||!bag.length){
    bag=list.map((_,i)=>i);
    for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
    if(bag[bag.length-1]===lastIdx&&bag.length>1){[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]]}
    quipBag[C.id]=bag;
  }
  const idx=bag.pop();
  quipBag[C.id+'_last']=idx;
  return (list[idx]||'').replace(/\*\*/g,'');
}
function previewCoach(id,rotate=true){
  const C=coachById(id);
  previewId=C.id;
  const big=$('#cycBig');big.innerHTML=avatarHTML(C);big.classList.toggle('is-photo',C.id!=='coach');
  if(rotate||!$('#cycQuote').textContent)$('#cycQuote').textContent=nextQuip(C);
  $('#cycBio').textContent=C.bio||'';
  document.querySelectorAll('.cyc-tile').forEach(t=>t.classList.toggle('sel',t.dataset.coach===C.id));
}
function renderCoaches(){
  const grid=$('#cgrid');grid.innerHTML='';
  if(!previewId)previewId=chatCoach(curChat()).id;
  COACHES.forEach(c=>{
    const tile=document.createElement('button');
    tile.type='button';
    tile.className='cyc-tile tap'+(c.id===previewId?' sel':'');
    tile.dataset.coach=c.id;
    tile.setAttribute('aria-label',c.name);
    tile.innerHTML=`<div class="pic">${avatarHTML(c)}</div><div class="n">${esc(c.name)}</div>`;
    tile.onclick=()=>{haptic(6);previewCoach(c.id,true)};
    grid.appendChild(tile);
  });
  previewCoach(previewId,true);
}
function openSheet(c){
  sheetCoach=c;
  $('#shAv').innerHTML=avatarHTML(c);$('#shAv').style.background=c.color;
  $('#shName').textContent=c.name;
  $('#shHandle').textContent=c.handle;
  $('#shTags').innerHTML=c.tags.map(t=>`<span class="tagc">${esc(t)}</span>`).join('');
  $('#shBio').textContent=c.bio;
  $('#shQuote').innerHTML=inline(`"${c.sample}"`);
  const cur=curChat();
  $('#shGo').textContent=(cur&&!cur.messages.length&&cur.coach===c.id)?`Chat with ${c.name}`:`Select ${c.name}`;
  $('#backdrop').classList.add('show');
  $('#sheet').classList.add('show');
}
function closeSheet(){
  $('#backdrop').classList.remove('show');
  $('#sheet').classList.remove('show');
  $('#sheet').style.transform='';
}
$('#backdrop').onclick=closeSheet;
$('#shClose').onclick=()=>{haptic(4);closeSheet()};
function selectCoach(id){
  const C=coachById(id);
  ls.set(LS.coach,C.id);
  const firstPick=!ls.get(LS.picked,false);
  ls.set(LS.picked,true);
  let c=curChat();
  if(!c||!c.messages.length){
    if(!c)c=newChat(C.id);
    else{c.coach=C.id;saveChats()}
  }else if(c.coach!==C.id){
    c=newChat(C.id);
  }
  closeSheet();
  document.body.classList.remove('picking');
  previewId=C.id;
  render();
  renderCoaches();
  tab('chatView');
  toast(`Coach: ${C.name}`);
  if(firstPick&&IS_MOBILE&&!STANDALONE&&!ls.get(LS.insSkip,false)){
    setTimeout(showInstall,450);
  }
}
$('#shGo').onclick=()=>{haptic(10);if(sheetCoach)selectCoach(sheetCoach.id)};
$('#cycChoose').onclick=()=>{haptic(10);selectCoach(previewId||defaultCoach().id)};
// Sheet drag-to-dismiss
(()=>{
  const sh=$('#sheet');let sy=0,dy=0,drag=false;
  sh.addEventListener('touchstart',e=>{if(sh.scrollTop>0)return;sy=e.touches[0].clientY;dy=0;drag=true;sh.classList.add('drag')},{passive:true});
  sh.addEventListener('touchmove',e=>{if(!drag)return;dy=Math.max(0,e.touches[0].clientY-sy);if(dy>0)sh.style.transform=`translateY(${dy}px)`},{passive:true});
  sh.addEventListener('touchend',()=>{if(!drag)return;drag=false;sh.classList.remove('drag');if(dy>95)closeSheet();else sh.style.transform=''});
})();

// ---------- Top bar & Tabs ----------
$('#hCoach').onclick=()=>{haptic(6);tab('coachView',true)};
$('#setCoach').onclick=()=>{haptic(6);tab('coachView',true)};
function tab(id,slide){
  document.querySelectorAll('.view').forEach(v=>{
    v.classList.remove('slide');
    const on=v.id===id;
    v.classList.toggle('active',on);
    if(on&&slide)v.classList.add('slide');
  });
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===id));
  if(id==='coachView'){previewId=chatCoach(curChat()).id;renderCoaches()}
  if(id==='histView')renderHist();
  if(id==='setView')renderSettings();
  if(id==='chatView')scrollDown(true);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{haptic(5);tab(b.dataset.tab)});

// ---------- History ----------
function renderHist(){
  const el=$('#histList');el.innerHTML='';
  const list=chats.filter(c=>c.messages.length).sort((a,b)=>b.updated-a.updated);
  $('#histHint').style.display=list.length?'block':'none';
  if(!list.length){el.innerHTML='<div class="empty">No chats yet.</div>';return}
  list.forEach(c=>{
    const C=chatCoach(c);
    const wrap=document.createElement('div');wrap.className='hwrap';
    const del=document.createElement('div');del.className='hdel';del.textContent='Delete';
    const row=document.createElement('button');row.className='hist tap'+(c.id===curId?' cur':'');
    const dt=new Date(c.updated).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
    row.innerHTML=`<div class="av" style="background:${C.color}">${avatarHTML(C)}</div><div class="grow"><div class="t">${esc(c.title||'Chat')}</div><div class="d">${esc(C.name)} · ${dt} · ${c.messages.length} msgs</div></div>`;
    let sx=0,sy=0,dx=0,swiping=false,moved=false;
    row.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;dx=0;swiping=false;moved=false;row.classList.add('drag')},{passive:true});
    row.addEventListener('touchmove',e=>{
      const cx=e.touches[0].clientX-sx,cy=e.touches[0].clientY-sy;
      if(!swiping&&Math.abs(cx)>10&&Math.abs(cx)>Math.abs(cy))swiping=true;
      if(swiping){dx=Math.min(0,Math.max(-130,cx));moved=true;row.style.transform=`translateX(${dx}px)`}
    },{passive:true});
    row.addEventListener('touchend',()=>{
      row.classList.remove('drag');
      if(dx<-75){
        haptic(12);row.style.transform='translateX(-100%)';
        setTimeout(()=>{chats=chats.filter(x=>x.id!==c.id);if(curId===c.id){const nxt=chats[0];if(nxt)curId=nxt.id;else newChat()}saveChats();render();renderHist();toast('Chat deleted')},180);
      }else row.style.transform='';
    });
    row.onclick=()=>{if(moved)return;haptic(5);curId=c.id;saveChats();render();tab('chatView')};
    wrap.append(del,row);el.appendChild(wrap);
  });
}

// ---------- Settings ----------
async function saveKey(val,statusEl){
  const k=val.trim();
  if(!k){statusEl.className='note bad';statusEl.textContent='Paste a valid API key.';return false}
  statusEl.className='note';statusEl.textContent='Checking key…';
  try{
    const mods=await fetchModels(k);
    ls.set(LS.key,k);ls.set(LS.avail,mods);
    statusEl.className='note ok';statusEl.textContent=`Connected (${mods.length} models available)`;
    setTimeout(processMemQueue,800);
    return true;
  }catch(e){
    statusEl.className='note bad';statusEl.textContent='Key rejected: '+(e.message||'Invalid key');
    return false;
  }
}
function renderSettings(){
  const C=defaultCoach();
  $('#setAv').innerHTML=avatarHTML(C);$('#setAv').style.background=C.color;
  $('#setCoachName').textContent=C.name;
  $('#keyField').value=getKey();
  $('#keyStatus').className='note '+(getKey()?'ok':'');
  $('#keyStatus').textContent=getKey()?'Key saved on this device.':'No key saved yet.';
  const sel=$('#modelSel');const avail=availableModels()||CHAT_MODELS;
  const opts=['auto',...CHAT_MODELS.filter(m=>avail.includes(m))];
  avail.forEach(m=>{if(/flash/.test(m)&&!/(image|tts|live|audio|transcribe|robotics|computer)/.test(m)&&!opts.includes(m))opts.push(m)});
  sel.innerHTML=opts.map(m=>`<option value="${m}">${m==='auto'?'Auto (fastest free)':m}</option>`).join('');
  sel.value=ls.get(LS.model,'auto');
  const good=ls.get(LS.good,'');
  $('#modelNote').textContent=good?`Last fastest working model: ${good}`:'';
  $('#installCard').style.display=STANDALONE?'none':'block';
  const ml=$('#memList');ml.innerHTML='';
  if(!memory.length)ml.innerHTML='<div class="note">No notes saved yet.</div>';
  else{const pinN=memory.filter(x=>x.important).length;const info=document.createElement('div');info.className='note';info.style.margin='0 0 8px';info.textContent=`${memory.length} saved (${pinN} pinned · non-pinned cap ${MAX_MEM})`;ml.appendChild(info);}
  memory.forEach(m=>{
    const d=document.createElement('div');d.className='mem'+(m.important?' imp':'');
    d.innerHTML=`<div><div class="tag">${esc(m.category)}</div><div>${esc(m.text)}</div></div><button class="x" aria-label="Delete">×</button>`;
    d.querySelector('.x').onclick=()=>{haptic(6);memory=memory.filter(x=>x.id!==m.id);ls.set(LS.mem,memory);renderSettings();toast('Note removed')};
    ml.appendChild(d);
  });
  $('#verNote').textContent=`Coach v${VERSION} · Stored locally on this phone`;
}
$('#keyEye').onclick=()=>{const f=$('#keyField');f.type=f.type==='password'?'text':'password'};
$('#keySave').onclick=async()=>{const b=$('#keySave');b.disabled=true;await saveKey($('#keyField').value,$('#keyStatus'));renderSettings();b.disabled=false};
$('#keyDel').onclick=()=>{ls.del(LS.key);$('#keyField').value='';renderSettings();toast('Key removed')};
$('#modelSel').onchange=e=>{ls.set(LS.model,e.target.value);toast('Model updated')};
$('#memClear').onclick=()=>{if(!confirm('Delete all coach notes?'))return;memory=[];profileSummary='';ls.set(LS.mem,memory);ls.del(LS.profile);ls.del(MEMQ);renderSettings();toast('Notes cleared')};
$('#wipeBtn').onclick=()=>{if(!confirm('Delete all chats and notes? Your API key stays.'))return;chats=[];memory=[];profileSummary='';ls.set(LS.mem,memory);ls.del(LS.profile);ls.del(MEMQ);newChat(defaultCoach().id);render();renderSettings();toast('All chats & notes deleted')};
$('#exportBtn').onclick=()=>{
  const blob=new Blob([JSON.stringify({version:VERSION,exportedAt:new Date().toISOString(),coach:defaultCoach().id,chats,memory,profileSummary},null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`coach-backup-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Backup exported');
};
$('#importBtn').onclick=()=>$('#importFile').click();
$('#importFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const j=JSON.parse(await f.text());if(!Array.isArray(j.chats)||!Array.isArray(j.memory))throw new Error('format');
    if(!confirm(`Import ${j.chats.length} chats and ${j.memory.length} notes?`))return;
    const ids=new Set(chats.map(c=>c.id));j.chats.forEach(c=>{if(!ids.has(c.id))chats.push(c)});
    const mids=new Set(memory.map(m=>m.id));j.memory.forEach(m=>{if(!mids.has(m.id))memory.push(m)});
    if(typeof j.profileSummary==='string'&&j.profileSummary.trim()){profileSummary=j.profileSummary.trim();ls.set(LS.profile,profileSummary)}ls.set(LS.mem,memory);saveChats();render();renderSettings();toast('Backup imported');
  }catch(err){toast('Invalid backup file')}finally{e.target.value=''}
};

// ---------- Onboarding, Install Guide & Desktop QR Gate ----------
function showOnboard(){$('#onboard').classList.add('show')}
function hideOnboard(){$('#onboard').classList.remove('show')}
$('#obSave').onclick=async()=>{
  const btn=$('#obSave');btn.disabled=true;
  if(await saveKey($('#obKey').value,$('#obStatus'))){
    setTimeout(()=>{
      hideOnboard();
      if(!ls.get(LS.picked,false)){document.body.classList.add('picking');previewId=defaultCoach().id;renderCoaches();tab('coachView')}
      else render();
    },350);
  }
  btn.disabled=false;
};
$('#obKey').addEventListener('keydown',e=>{if(e.key==='Enter')$('#obSave').click()});

let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();deferredPrompt=e;
  if($('#install').classList.contains('show'))renderInstall();
});
function renderInstall(){
  $('#insIcon').innerHTML=avatarHTML(COACHES[0]);
  const steps=$('#insSteps'),btn=$('#insBtn'),arrow=$('#insArrow');
  btn.style.display='none';arrow.style.display='none';
  if(IS_IOS){
    $('#insLead').textContent='Add Coach to your iPhone Home Screen so it opens full-screen without Safari bars.';
    steps.innerHTML=`<li><span class="num">1</span><span>Tap the <span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></span> <b>Share</b> button in Safari</span></li><li><span class="num">2</span><span>Scroll down and tap <b>Add to Home Screen</b></span></li><li><span class="num">3</span><span>Tap <b>Add</b>, then open <b>Coach</b> from your Home Screen</span></li>`;
    arrow.style.display='block';
  }else{
    $('#insLead').textContent='Install Coach on your phone for a full-screen, offline-ready app.';
    if(deferredPrompt){
      steps.innerHTML='';btn.style.display='flex';
      btn.onclick=async()=>{deferredPrompt.prompt();const r=await deferredPrompt.userChoice;if(r&&r.outcome==='accepted')ls.set(LS.insSkip,true);deferredPrompt=null;hideInstall()};
    }else{
      steps.innerHTML=`<li><span class="num">1</span><span>Tap your browser's <b>⋮ menu</b> in the top corner</span></li><li><span class="num">2</span><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li><li><span class="num">3</span><span>Open <b>Coach</b> from your app drawer</span></li>`;
    }
  }
}
function showInstall(){renderInstall();$('#install').classList.add('show')}
function hideInstall(){$('#install').classList.remove('show')}
$('#insSkip').onclick=()=>{ls.set(LS.insSkip,true);hideInstall()};
$('#installShow').onclick=()=>{haptic(6);showInstall()};

// Desktop gate
if(!IS_MOBILE&&!PARAMS.has('preview')){
  const u=(location.hostname==='ffakeccel.github.io')?(location.origin+location.pathname.replace(/index\.html$/,'')):'https://ffakeccel.github.io/coach-app/';
  $('#qr').innerHTML=makeQR(u);
  $('#deskUrl').textContent=u;
  $('#desk').classList.add('show');
}
$('#deskSkip').onclick=()=>$('#desk').classList.remove('show');

// Mobile viewport & soft-keyboard handling
function syncVH(){
  const vv=window.visualViewport;
  const h=vv?vv.height:window.innerHeight;
  document.documentElement.style.setProperty('--vh',h+'px');
  document.body.classList.toggle('kb',IS_MOBILE&&vv&&(window.innerHeight-vv.height>140));
}
if(window.visualViewport){window.visualViewport.addEventListener('resize',syncVH);window.visualViewport.addEventListener('scroll',syncVH)}
window.addEventListener('resize',syncVH);syncVH();

// ---------- Init ----------
if(!curChat()){const empty=chats.find(c=>!c.messages.length);if(empty)curId=empty.id;else newChat(defaultCoach().id)}
render();
if(!getKey())showOnboard();
else{
  fetchModels(getKey()).then(m=>ls.set(LS.avail,m)).catch(()=>{});
  setTimeout(processMemQueue,1500);
  if(!ls.get(LS.picked,false)){document.body.classList.add('picking');previewId=defaultCoach().id;renderCoaches();tab('coachView')}
}
window.__kocum={COACHES,AVATARS,coachById,selectCoach,tab,processMemQueue,md,mergeMemory,makeQR,get memory(){return memory},get profileSummary(){return profileSummary},get chats(){return chats},get cooldowns(){return cooldowns},systemPrompt,selectRelevantMemory,refreshProfileSummary,maybeSummarizeChat,nextQuip,robust,modelChain};
})();
