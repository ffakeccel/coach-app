// ---------- Memory extraction, profile synthesis & rolling chat summary ----------
const MEM_SCHEMA={type:'OBJECT',properties:{
  changed:{type:'BOOLEAN'},
  upserts:{type:'ARRAY',items:{type:'OBJECT',properties:{
    id:{type:'STRING',description:'id of an existing note being updated; leave empty for a brand new note'},
    text:{type:'STRING'},
    category:{type:'STRING',enum:['body','goal','cycle','peptide','medication','bloodwork','side effect','health','allergy','training','nutrition','preference','other']},
    important:{type:'BOOLEAN'},
    supersedes:{type:'ARRAY',items:{type:'STRING'},description:'ids of older notes this note replaces or updates'}
  },required:['text','category','important']}}
},required:['changed','upserts']};

const MEMQ='kocum.memq';let memRunning=false;let memChangesSinceProfile=0;let memTurnsQueued=0;
const MEM_SIGNAL_RE=/\b(mg|iu|mcg|ml|test|tren|deca|primo|anavar|var|mast|eq|peptide|bpc|tb|hgh|semaglutide|tirzepatide|retatrutide|bp|blood|pressure|tansiyon|estradiol|e2|hematocrit|alt|ast|liver|kidney|allergy|med|ramipril|lisinopril|telmisartan|kg|lbs|cm|age|yaş|kilo|boy|cycle|kür|pct)\b/i;
function scheduleMem(delayMs){
  clearTimeout(processMemQueue._t);
  processMemQueue._t=setTimeout(()=>{processMemQueue._t=0;processMemQueue()},delayMs);
}
function queueMemory(u,b){
  const q=ls.get(MEMQ,[]);
  q.push({u,b:b.slice(0,2000),ts:Date.now()});
  ls.set(MEMQ,q.slice(-16));
  memTurnsQueued++;
  const urgent=MEM_SIGNAL_RE.test(u);
  if(urgent||memTurnsQueued>=3||q.length>=3){
    memTurnsQueued=0;
    scheduleMem(2800);
  }else{
    scheduleMem(18000);
  }
}
async function processMemQueue(){
  if(memRunning)return;
  if(typeof bgPausedUntil!=='undefined'&&Date.now()<bgPausedUntil){scheduleMem(Math.max(5000,bgPausedUntil-Date.now()+500));return}
  const q=ls.get(MEMQ,[]);if(!q.length||!getKey())return;memRunning=true;
  try{
    const conv=q.map(x=>`User: ${x.u}\nCoach: ${x.b}`).join('\n---\n');
    const changed=await updateMemory(conv);
    const q2=ls.get(MEMQ,[]);ls.set(MEMQ,q2.filter(x=>!q.some(y=>y.ts===x.ts)));
    if(changed){
      memChangesSinceProfile++;
      if((!profileSummary&&memory.length>=4)||memChangesSinceProfile>=6){
        memChangesSinceProfile=0;
        setTimeout(()=>{if(typeof bgPausedUntil==='undefined'||Date.now()>=bgPausedUntil)refreshProfileSummary().catch(()=>{})},4000);
      }
    }
  }
  catch(e){console.warn('memory later',e&&e.message)}
  finally{memRunning=false;if(ls.get(MEMQ,[]).length&&!processMemQueue._t)scheduleMem(60000)}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&ls.get(MEMQ,[]).length>=2)processMemQueue()});
function existingNotesForExtractor(conv){
  const pinned=memory.filter(m=>m.important);
  const pinnedIds=new Set(pinned.map(m=>m.id));
  const tokens=new Set(memTokens(conv));
  const rest=memory.filter(m=>!pinnedIds.has(m.id)).map(m=>{
    const hits=memTokens(m.text).filter(w=>tokens.has(w)).length;
    return {m,score:hits*10+((m.updated||0)/1e12)};
  }).sort((a,b)=>b.score-a.score).slice(0,110).map(x=>x.m);
  return [...pinned,...rest].map(m=>({id:m.id,text:m.text,category:m.category,important:!!m.important}));
}
async function updateMemory(conv){
  const existing=existingNotesForExtractor(conv);
  const prompt=`Your task: update the hidden long-term memory of a coaching app. From the latest conversation below, extract ONLY NEW or UPDATED durable facts about the USER. Write every note in ENGLISH, even if the conversation is in another language.

Save: age, height, weight, body fat, sex; goals; current/past cycles (compound, dose, frequency, start/end dates - convert relative dates to absolute dates using today: ${new Date().toISOString().slice(0,10)}); peptides; medications; bloodwork values (with date and units); side effects; medical conditions, allergies, heart/blood pressure/liver/kidney issues; training split, PRs, injuries, diet routine, calorie/macro targets; communication preferences (e.g. preferred language, coach style).
The coach speaks in a parody persona voice. Ignore the coach's jokes, persona stories, catchphrases, and self-references entirely; only save facts about the USER.
Don't save: general questions, general info the coach gave, transient chat filler, guesses. Only things the user stated or explicitly confirmed about themselves.

Rules:
- Return ONLY new or modified notes in "upserts" (do NOT repeat unchanged existing notes).
- If an existing note changed (e.g. new weight, dose change, new lab result), set id to that existing note's id (or list replaced ids in supersedes).
- important=true: medical conditions, allergies, medications, bloodwork values, serious side effects, current cycle/doses, age/baseline health risks. These are PINNED and never evicted.
- Notes: concise, one clear sentence, English, include dates and units when relevant.
- If there is nothing new or changed, set changed=false and upserts=[].

RELEVANT EXISTING NOTES (JSON):
${JSON.stringify(existing)}

LATEST CONVERSATION(S):
${conv}`;
  const body={contents:[{role:'user',parts:[{text:prompt}]}],safetySettings:SAFETY,
    generationConfig:{temperature:0.1,responseMimeType:'application/json',responseSchema:MEM_SCHEMA}};
  const res=await robust(modelChain(MEM_MODELS),body,{maxPasses:1,noSleep:true});
  let j;try{j=JSON.parse(res.text)}catch(e){const m=res.text.match(/\{[\s\S]*\}/);j=m?JSON.parse(m[0]):null}
  if(!j||!Array.isArray(j.upserts))return false;
  if(j.changed===false&&!j.upserts.length)return false;
  if(!j.upserts.length)return false;
  mergeMemory(j.upserts);return true;
}
function mergeMemory(upserts){
  const byId=new Map(memory.map(m=>[m.id,m]));const now=Date.now();
  const superseded=new Set();
  upserts.forEach(n=>(n.supersedes||[]).forEach(id=>superseded.add(id)));
  for(const n of upserts){
    const t=String(n.text||'').trim();if(!t)continue;
    const prev=n.id&&byId.get(n.id);
    if(prev){
      byId.set(prev.id,{...prev,text:t,category:n.category||prev.category,important:!!(n.important||prev.important),updated:prev.text===t?prev.updated:now});
    }else{
      const key=t.toLocaleLowerCase('tr');
      const dup=[...byId.values()].find(m=>m.text.toLocaleLowerCase('tr')===key);
      if(dup){
        byId.set(dup.id,{...dup,important:!!(n.important||dup.important),category:n.category||dup.category,updated:now});
      }else{
        const id=uid();
        byId.set(id,{id,text:t,category:n.category||'other',important:!!n.important,created:now,updated:now});
      }
    }
  }
  // Remove explicitly superseded notes unless marked important without replacement? No, supersedes means replaced by newer note
  for(const sid of superseded){byId.delete(sid)}
  const all=[...byId.values()];
  const pinned=all.filter(m=>m.important).sort((a,b)=>(b.updated||0)-(a.updated||0));
  const rest=all.filter(m=>!m.important).sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,MAX_MEM);
  memory=[...pinned,...rest];
  ls.set(LS.mem,memory);
}
async function refreshProfileSummary(){
  if(!memory.length||!getKey())return;
  const pinned=memory.filter(m=>m.important);
  const recent=memory.filter(m=>!m.important).sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,60);
  const lines=[...pinned,...recent].map(m=>`- ${m.important?'[CRITICAL] ':''}(${m.category}) ${m.text}`).join('\n');
  const prompt=`Synthesize a tight, factual long-term coaching profile of the user from these notes (max 180 words, plain English bullet points or compact prose). Include demographics, health conditions/meds/labs, current compounds/peptides, goals, training/diet habits, and language/style preferences. Include only confirmed user facts.\n\n${lines}`;
  const body={contents:[{role:'user',parts:[{text:prompt}]}],safetySettings:SAFETY,generationConfig:{temperature:0.1,maxOutputTokens:350}};
  const res=await robust(modelChain(MEM_MODELS),body,{maxPasses:1,noSleep:true});
  if(res&&res.text&&res.text.trim()){
    profileSummary=res.text.trim();
    ls.set(LS.profile,profileSummary);
  }
}
async function maybeSummarizeChat(c){
  if(!c||!c.messages||!getKey())return;
  const clean=c.messages.filter(m=>!m.err);
  const idx=c.summaryIdx||0;
  if(clean.length<20||clean.length-idx<12)return;
  if(typeof bgPausedUntil!=='undefined'&&Date.now()<bgPausedUntil)return;
  clearTimeout(maybeSummarizeChat._t);maybeSummarizeChat._t=setTimeout(()=>_runChatSummary(c),5500);}
async function _runChatSummary(c){if(!c||!c.messages||!getKey())return;if(typeof bgPausedUntil!=='undefined'&&Date.now()<bgPausedUntil)return;const clean=c.messages.filter(m=>!m.err);const idx=c.summaryIdx||0;if(clean.length<20||clean.length-idx<12)return;
  const cut=clean.length-8;
  const slice=clean.slice(idx,cut);
  if(!slice.length)return;
  const transcript=slice.map(m=>`${m.role==='user'?'User':'Coach'}: ${m.text.slice(0,800)}`).join('\n');
  const prompt=`Update the rolling summary of this coaching chat so earlier context is preserved when old turns drop out of the window. Keep concrete numbers, user questions, decisions, and what was covered. Max 160 words, plain English.\n\nPREVIOUS SUMMARY:\n${c.summary||'(none)'}\n\nNEW TURNS TO FOLD IN:\n${transcript}`;
  try{
    const body={contents:[{role:'user',parts:[{text:prompt}]}],safetySettings:SAFETY,generationConfig:{temperature:0.1,maxOutputTokens:320}};
    const res=await robust(modelChain(MEM_MODELS),body,{maxPasses:1,noSleep:true});
    if(res&&res.text&&res.text.trim()){
      c.summary=res.text.trim();
      c.summaryIdx=cut;
      saveChats();
    }
  }catch(e){console.warn('chat summary later',e&&e.message)}
}
