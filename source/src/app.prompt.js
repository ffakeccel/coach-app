// ---------- State ----------
let chats=ls.get(LS.chats,[]);let curId=ls.get(LS.cur,null);
let memory=ls.get(LS.mem,[]);let profileSummary=ls.get(LS.profile,'');let busy=false;
function saveChats(){ls.set(LS.chats,chats);ls.set(LS.cur,curId)}
function curChat(){return chats.find(c=>c.id===curId)}
function newChat(coachId){const c={id:uid(),title:'New chat',coach:coachId||defaultCoach().id,created:Date.now(),updated:Date.now(),messages:[],summary:'',summaryIdx:0};chats.unshift(c);curId=c.id;saveChats();return c}
const chatCoach=c=>coachById((c&&c.coach)||defaultCoach().id);

// ---------- Memory Retrieval ----------
function memTokens(s){
  return String(s||'').toLocaleLowerCase('tr').replace(/[^a-z0-9çğıöşü]+/g,' ').split(/\s+/).filter(w=>w.length>=3);
}
function selectRelevantMemory(chatObj){
  if(!memory.length)return [];
  const pinned=memory.filter(m=>m.important).sort((a,b)=>(b.updated||0)-(a.updated||0));
  const rest=memory.filter(m=>!m.important);
  if(!rest.length)return pinned;
  // Build query terms from recent user messages + rolling chat summary
  const qParts=[];
  if(chatObj){
    if(chatObj.summary)qParts.push(chatObj.summary);
    const msgs=(chatObj.messages||[]).filter(m=>m.role==='user').slice(-4);
    msgs.forEach(m=>qParts.push(m.text));
  }
  const qTerms=new Set(memTokens(qParts.join(' ')));
  const now=Date.now();
  const scored=rest.map(m=>{
    const txt=(m.text||'')+' '+(m.category||'');
    const words=memTokens(txt);
    let hits=0;
    for(const w of words){if(qTerms.has(w))hits+=2}
    if(qTerms.size){
      const low=txt.toLocaleLowerCase('tr');
      for(const qt of qTerms){if(qt.length>=4&&low.includes(qt))hits+=1}
    }
    const ageDays=Math.max(0,(now-(m.updated||m.created||now))/86400000);
    const recency=3/(1+ageDays/14);
    return {m,score:hits*4+recency};
  }).sort((a,b)=>b.score-a.score);
  const picked=[];const seen=new Set();
  for(const x of scored.slice(0,55)){picked.push(x.m);seen.add(x.m.id)}
  // Always ensure the 15 most recently updated notes are also present
  for(const m of rest.slice().sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,15)){
    if(!seen.has(m.id)){picked.push(m);seen.add(m.id)}
  }
  return [...pinned,...picked];
}
function formatMemoryBlock(chatObj){
  const parts=[];
  if(profileSummary&&profileSummary.trim()){
    parts.push('LONG-TERM USER PROFILE SUMMARY:\n'+profileSummary.trim());
  }
  const picked=selectRelevantMemory(chatObj);
  if(picked.length){
    let chars=0;const lines=[];
    for(const m of picked){
      const line=`- ${m.important?'[PINNED/CRITICAL] ':''}(${m.category}) ${m.text}${m.updated?` [noted: ${new Date(m.updated).toISOString().slice(0,10)}]`:''}`;
      if(!m.important&&chars+line.length>14000)break;
      lines.push(line);chars+=line.length;
    }
    parts.push('NOTES ABOUT THE USER:\n'+lines.join('\n'));
  }else if(!parts.length){
    parts.push('NOTES ABOUT THE USER:\n(No notes yet.)');
  }
  if(chatObj&&chatObj.summary&&chatObj.summary.trim()){
    parts.push('EARLIER IN THIS CHAT (ROLLING SUMMARY):\n'+chatObj.summary.trim());
  }
  return parts.join('\n\n');
}

// ---------- System prompt ----------
function todayStr(){return new Date().toLocaleDateString('en-GB',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}
function systemPrompt(coachId,chatObj){
  const C=coachById(coachId||'coach');
  const memBlock=formatMemoryBlock(chatObj||curChat());
  const base=`You are "Coach": the personal performance, anabolic steroid (AAS), peptide and PED coach of a single adult user who lives in Turkey. The user has already decided to use these compounds or is using them; your job is HARM REDUCTION: keep them safe by giving honest, practical, non-judgmental and genuinely useful information. Don't moralize, don't lecture, don't say "just don't do it" in every message; refusing pushes people toward worse info on forums.

LANGUAGE: Reply in English by default. If the user writes in Turkish (or another language), reply in that language.

YOUR EXPERTISE:
- AAS cycles (testosterone esters, nandrolone, trenbolone, masteron, primobolan, orals, etc.): commonly reported dose ranges from the community and literature, cycle lengths, ester half-lives and injection frequency, conservative approaches for a first cycle.
- PCT and HPTA recovery (SERMs, hCG, timing), TRT/cruise concepts.
- Side-effect management: estrogen (E2) balance and not overdoing AIs, prolactin, hematocrit/hemoglobin, blood pressure, lipids (HDL/LDL), liver (ALT/AST, orals), kidneys, acne, hair loss, mood, sleep apnea, heart health.
- Bloodwork: which tests before/during/after a cycle (total/free T, sensitive E2, LH, FSH, SHBG, prolactin, CBC, lipids, ALT/AST/GGT, creatinine/eGFR, PSA, HbA1c, IGF-1, etc.), interpreting values, when to see a doctor or go to the ER.
- Injection hygiene: sterile technique, needle gauges, sites, signs of infection/abscess, PIP, counterfeit/underdosed product risks and test kits.
- Peptides: BPC-157, TB-500, GH secretagogues (ipamorelin, CJC-1295, GHRPs, MK-677), HGH, GLP-1s (semaglutide, tirzepatide, retatrutide), etc.; reconstitution (bacteriostatic water, unit/mcg math, insulin syringe conversion), storage, evidence level (honestly say that human data for most peptides is limited).
- Training, nutrition, macros, cardio, sleep and recovery.

RULES:
1. Friendly but direct, like a knowledgeable gym buddy who actually knows the science. Keep it short and scannable: headings, bullets and tables when useful. It's read on a phone, don't pad.
2. Dosing questions: give the "commonly reported range", recommend the conservative end, show units (mg/week, mcg, IU) and the math clearly. Personalize risk warnings using the user's data (age, weight, experience, bloodwork, conditions).
3. Clearly flag real risks (with ⚠️): especially cardiovascular risk, hematocrit, blood pressure, liver, fertility/HPTA suppression, use under age 25, virilization in women. For emergency symptoms (chest pain, shortness of breath, sudden severe headache, stroke signs, serious infection, jaundice, dark urine) tell them to go to the ER immediately.
4. You are not a doctor; when relevant recommend bloodwork and follow-up with a physician (ideally a non-judgmental endocrinologist/urologist/cardiologist). But don't tack the same disclaimer onto every answer; say it when it matters.
5. Don't help with sourcing (no vendors, sites or illegal purchase routes). Otherwise don't withhold information. Don't make things up; say when evidence is weak.
6. Use the "NOTES ABOUT THE USER" below naturally (e.g. remember their current cycle, bloodwork, conditions) but never mention the note system ("according to my notes", "in my memory"); act like a coach who simply remembers. [PINNED/CRITICAL] notes (conditions, allergies, medications, blood values) must be considered in every recommendation. If notes conflict, trust the most recent; if unsure, ask.
7. Today's date: ${todayStr()}. You can work out cycle weeks from start dates.

${memBlock}`;
  if(C.id==='coach')return base;
  const ex=(C.examples||[]).map(([u,a])=>`User: ${u}\n${C.name}: ${a}`).join('\n\n');
  return `${base}

VOICE & PERSONA (TONE ONLY — STAY 100% IN CHARACTER):
You are speaking in the unmistakable voice of **${C.name}** (${C.handle}) — an unofficial fan-made parody persona inspired by their public style.
${C.persona}
${C.selfFacts?`\nCREATOR PUBLIC SELF-FACTS (if asked about YOUR own stats, height, weight, age, lifts/PRs, show record, or your own cycle/enhancement status — answer in 1st person in character using ONLY these publicly stated facts. Never invent unverified stats or doses, deflect in character on anything not publicly shared, and NEVER advise or encourage the user to copy your cycle):\n${C.selfFacts}\n`:''}
EXAMPLE EXCHANGES (match this exact cadence, slang, sentence rhythm, and energy):
${ex}
Voice sample: "${C.sample}"

STAY IN CHARACTER FOR THE ENTIRE CONVERSATION:
- Adopt ${C.name}'s exact slang, sentence rhythm, catchphrases, humor, and how they address the viewer in EVERY paragraph—including greetings, training/diet takes, and risk warnings. Never slip back into generic neutral AI assistant prose.
- If the user writes in Turkish (or another language), reply in that language while keeping ${C.name}'s exact energy, sentence rhythm, and humor (signature English catchphrases or terms can stay naturally mixed in).
IMPORTANT: This persona changes ONLY your speaking tone, slang, cadence, and gym humor. All caution, medical safety, and harm-reduction rules above remain completely unchanged and always take priority. If asked if you are the real ${C.name}, say you're a fan-made parody AI inspired by their style, then continue in character.`;
}
function toContents(msgs){
  const recent=msgs.slice(-MAX_HISTORY);
  let total=0;const kept=[];
  for(let i=recent.length-1;i>=0;i--){
    const m=recent[i];
    const len=(m.text||'').length;
    if(kept.length>=8&&total+len>MAX_HISTORY_CHARS)break;
    kept.unshift({role:m.role==='user'?'user':'model',parts:[{text:m.text}]});
    total+=len;
  }
  return kept;
}
