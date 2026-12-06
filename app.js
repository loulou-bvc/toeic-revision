{
const T=window.THEMES,V=window.VOCAB,VB=window.VERBS,FAM=window.FAMILIES,FQ=window.FAMQ;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const slug=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[’`]/g,"'").replace(/-/g,' ').replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();
const INT=[0,1,1,2,4,7,12];
const LEVELS=['Nouveau','Raté la dernière fois','Vu','En cours','Acquis'];
const POSFR={n:'nom',v:'verbe',adj:'adjectif',adv:'adverbe',prep:'préposition','n/v':'nom / verbe','v/n':'verbe / nom'};

/* ---------- items ---------- */
const ITEMS={},ORDER=[],byTheme={};
T.forEach(t=>{byTheme[t.id]=[];(V[t.id]||[]).forEach(r=>{const k='v:'+t.id+':'+slug(r[0]);const m=r[3].match(/\[([^\]]+)\]/);ITEMS[k]={k,kind:'v',theme:t.id,en:r[0],fr:r[1],pos:r[2],ex:r[3],note:r[4],cloze:m?m[1]:r[0]};byTheme[t.id].push(k);ORDER.push(k)})});
const vMap={};VB.forEach(r=>vMap[r[0]]=r);
const VERBKEYS=[],byFam={};
FAM.forEach(f=>{byFam[f.id]=[];f.verbs.forEach(inf=>{const r=vMap[inf];const k='i:'+inf;ITEMS[k]={k,kind:'i',fam:f.id,inf,p:r[1],pp:r[2],fr:r[3],note:r[4]};VERBKEYS.push(k);byFam[f.id].push(k)})});
const FQKEYS=FQ.map((q,i)=>{const k='f:'+i;ITEMS[k]={k,kind:'f',q:q[0],o:q[1],a:q[2],e:q[3]};return k});
const TN=window.TENSES,GQ=window.GQ||[];
const GKEYS=GQ.map((q,i)=>{const k='g:'+i;ITEMS[k]=Object.assign({k,kind:'g'},q);return k});
const gname=it=>it.c?TN.cells[it.c].name:'Futur et expressions';
const EPN={past:'le passé',present:'le présent',future:'le futur'};
const famById=Object.fromEntries(FAM.map(f=>[f.id,f]));
const themeById=Object.fromEntries(T.map(t=>[t.id,t]));
const main=f=>f.split('|')[0].replace('/',' / ');
const altTxt=f=>{const a=f.split('|').slice(1);return a.length?'aussi '+a.join(', '):''};
const vVars=f=>f.split('|').flatMap(x=>{const p=x.split('/');return p.length>1?[...p,p.join(' ')]:[x]}).map(norm);
const enVars=s=>{const o=new Set();s.split(/\s*\/\s*|\s*,\s*/).forEach(p=>{[norm(p.replace(/[()]/g,'')),norm(p.replace(/\([^)]*\)/g,''))].forEach(x=>{if(!x)return;o.add(x);if(x.startsWith('be '))o.add(x.slice(3))})});o.add(norm(s.replace(/[()]/g,'')));return [...o]};
const enMain=s=>s.split(' / ')[0];
const label=k=>{const it=ITEMS[k];return it.kind==='v'?it.en:it.kind==='i'?it.inf:it.kind==='g'?it.s.replace('___','…'):'Famille de mots'};
const meaning=k=>{const it=ITEMS[k];return it.kind==='v'?it.fr:it.kind==='i'?main(it.p)+', '+main(it.pp)+' : '+it.fr:it.kind==='g'?it.o[it.a]+' ('+gname(it)+')':it.o[it.a]};

/* ---------- state ---------- */
const LS='toeic-loup-v1';
const blank=()=>({items:{},notes:[],days:{},settings:{noKb:false,audio:false,autoNext:true},st:0,updated:0});
let S=blank();
try{const raw=localStorage.getItem(LS);if(raw)S=Object.assign(blank(),JSON.parse(raw))}catch(e){}
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}};
const dayNum=(d=new Date())=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);
const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const rec=k=>S.items[k];
function level(k){const r=rec(k);if(!r||!r.s)return 0;if(r.last===0)return 1;if(r.b>=4)return 4;if(r.b>=2)return 3;return 2}
function touch(){S.updated=Date.now();save();schedulePush()}
function setSetting(k,v){S.settings[k]=v;S.st=Date.now();touch()}

function grade(k,res,noPromo){
  const r=S.items[k]||(S.items[k]={b:0,d:0,s:0,ok:0,ko:0});const today=dayNum();
  r.s++;r.t=Date.now();
  if(res==='ko'){r.ko++;r.last=0;r.b=1;r.d=today}
  else if(res==='mid'){r.ok++;r.last=1;r.b=Math.max(1,r.b);r.d=today+1}
  else{r.ok++;r.last=1;if(!noPromo&&r.p!==today){r.b=Math.min(6,r.b+1);r.p=today}r.b=Math.max(1,r.b);r.d=today+INT[r.b]}
  const d=S.days[dayKey()]||(S.days[dayKey()]={n:0,ok:0,ms:0});d.n++;if(res!=='ko')d.ok++;
  if(sess){const now=Date.now();d.ms+=Math.min(now-sess.lastT,60000);sess.lastT=now}
  touch();
}

/* ---------- sync (db par personne) ---------- */
let ref=null,writing=false,pending=false,pushT=null,sample=null;
const STANDALONE=!/claude|anthropic/i.test(location.hostname)&&location.protocol==='https:';
function setSync(s){const el=$('#sync');if(!el)return;el.dataset.s=s;el.textContent={local:STANDALONE?'Enregistré sur ce téléphone':'Sur cet appareil',sync:'Synchronisation…',ok:'Synchronisé',off:'Hors ligne, gardé ici'}[s]}
function schedulePush(){if(!ref)return;clearTimeout(pushT);pushT=setTimeout(push,2000)}
async function push(){
  if(!ref)return;if(writing){pending=true;return}
  writing=true;setSync('sync');
  try{await ref.set({state:JSON.stringify(S),v:1});setSync('ok')}
  catch(e){setSync('off');if(e&&e.code==='unavailable')setTimeout(schedulePush,4000+Math.random()*3000);if(e&&e.code==='quota_exceeded')toast('Synchronisation pleine : tes progrès restent sur cet appareil.')}
  writing=false;if(pending){pending=false;schedulePush()}
}
function merge(a,b){
  const o=blank();
  new Set([...Object.keys(a.items||{}),...Object.keys(b.items||{})]).forEach(k=>{const x=a.items?.[k],y=b.items?.[k];o.items[k]=!x?y:!y?x:((y.t||0)>(x.t||0)?y:x)});
  const nm=new Map();[...(a.notes||[]),...(b.notes||[])].forEach(n=>{const c=nm.get(n.id);if(!c||(n.u||0)>(c.u||0))nm.set(n.id,n)});
  o.notes=[...nm.values()].sort((p,q)=>(q.c||0)-(p.c||0));
  new Set([...Object.keys(a.days||{}),...Object.keys(b.days||{})]).forEach(d=>{const x=a.days?.[d]||{n:0,ok:0,ms:0},y=b.days?.[d]||{n:0,ok:0,ms:0};o.days[d]={n:Math.max(x.n,y.n),ok:Math.max(x.ok,y.ok),ms:Math.max(x.ms,y.ms)}});
  const bs=(b.st||0)>(a.st||0);o.settings=Object.assign(blank().settings,bs?b.settings:a.settings);o.st=Math.max(a.st||0,b.st||0);
  o.updated=Math.max(a.updated||0,b.updated||0);return o;
}
function sig(s){let n=0,t=0,u=0,d=0;for(const k in s.items){n++;t+=(s.items[k].t||0)%1e7}s.notes.forEach(x=>u+=(x.u||0)%1e7);for(const k in s.days)d+=s.days[k].n;return [n,t,s.notes.length,u,d,s.st].join('|')}
async function initSync(){
  try{
    const use=window.claude&&window.claude.use;if(!use){setSync('local');return}
    const [db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
    if(!db||!user){setSync('local');return}
    const id=await user.id();if(!id){setSync('local');return}
    ref=db.collection('data/users/'+id).doc('progress');setSync('sync');
    let timer=setTimeout(()=>setSync('off'),10000);
    ref.onSnapshot(snap=>{
      if(!snap.metadata.fromCache)clearTimeout(timer);
      const data=snap.exists?snap.data():null;
      if(data&&typeof data.state==='string'){
        let remote=null;try{remote=JSON.parse(data.state)}catch(e){}
        if(remote){const before=sig(S);S=merge(S,Object.assign(blank(),remote));save();if(sig(S)!==before&&!sess)render();if(sig(S)!==sig(Object.assign(blank(),remote)))schedulePush()}
      }else if(!snap.metadata.fromCache&&(Object.keys(S.items).length||S.notes.length))schedulePush();
      if(!snap.metadata.fromCache&&!writing)setSync('ok');
    },()=>{clearTimeout(timer);setSync('off')});
  }catch(e){setSync('local')}
}
(async()=>{try{sample=await window.claude?.use?.('sample')}catch(e){sample=null}if(sample)document.body.classList.add('has-ai')})();

/* ---------- helpers d'affichage ---------- */
const SPK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const spkBtn=t=>`<button class="ico" data-act="say" data-t="${esc(t)}" aria-label="Écouter « ${esc(t)} »">${SPK}</button>`;
function speak(t){try{const s=window.speechSynthesis;if(!s)return;s.cancel();const u=new SpeechSynthesisUtterance(String(t).replace(/\s\/\s/g,', ').replace(/\|/g,', '));u.lang='en-GB';const vs=s.getVoices();const v=vs.find(x=>/en[-_]GB/i.test(x.lang))||vs.find(x=>/^en/i.test(x.lang));if(v)u.voice=v;u.rate=.92;s.speak(u)}catch(e){}}
const hl=ex=>esc(ex).replace(/\[([^\]]+)\]/,'<mark>$1</mark>');
const gap=ex=>esc(ex).replace(/\[([^\]]+)\]/,'<span class="blank">&nbsp;?&nbsp;</span>');
let toastT=null;
function toast(msg,undo){const el=$('#toast');el.innerHTML=`<span>${esc(msg)}</span>${undo?'<button data-act="undo">Annuler</button>':''}`;el.classList.add('on');toastUndo=undo||null;clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),undo?6000:3200)}
let toastUndo=null;
function themeCounts(keys){const c=[0,0,0,0,0];keys.forEach(k=>c[level(k)]++);return c}
function barHtml(keys){const c=themeCounts(keys),n=keys.length||1;return `<div class="bar" aria-hidden="true">${[4,3,2,1].map(l=>c[l]?`<i class="b${l}" style="width:${(c[l]/n*100).toFixed(1)}%"></i>`:'').join('')}</div>`}
function weakKeys(){return Object.keys(S.items).filter(k=>ITEMS[k]&&k[0]!=='f').map(k=>{const r=S.items[k];return [k,r.ko*2-r.ok+(r.last===0?3:0)]}).filter(x=>x[1]>0&&S.items[x[0]].ko>0).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
function dueKeys(){const t=dayNum();return Object.keys(S.items).filter(k=>ITEMS[k]&&S.items[k].s&&S.items[k].d<=t)}
function unseen(keys){return keys.filter(k=>!(S.items[k]&&S.items[k].s))}
function streak(){let n=0;const d=new Date();if(!(S.days[dayKey(d)]?.n))d.setDate(d.getDate()-1);while(S.days[dayKey(d)]?.n){n++;d.setDate(d.getDate()-1)}return n}
const itemLine=k=>{const it=ITEMS[k];return it.kind==='v'?`${it.en} : ${it.fr}`:it.kind==='i'?`${it.inf}, ${main(it.p)}, ${main(it.pp)} : ${it.fr}`:it.kind==='g'?`${it.s.replace('___',it.o[it.a])} (${gname(it)})`:it.q}

/* ---------- construction des sessions ---------- */
function vocabMode(k,fresh){
  const b=fresh?0:(rec(k)?.b||0),nk=S.settings.noKb;
  if(b<=1)return pick(['mef','mef','mfe']);
  if(b===2)return pick(['mfe','cm']);
  if(b===3)return nk?pick(['cm','mfe']):pick(['cm','tfe','mfe']);
  return nk?pick(['cm','ffe']):pick(['tfe','ct','cm']);
}
function verbMode(k,fresh){const b=fresh?0:(rec(k)?.b||0);if(b<=1||S.settings.noKb)return b>=3&&S.settings.noKb?pick(['vflash','vp','vpp']):pick(['vp','vpp']);return 'vtype'}
function autoMode(k,fresh){const it=ITEMS[k];if(it.kind==='g')return it.c&&(fresh||(rec(k)?.b||0)<2)?'gstep':'gq';return it.kind==='f'?'fam':it.kind==='i'?verbMode(k,fresh):vocabMode(k,fresh)}
function withIntros(tasks){
  // insère une fiche de découverte avant la 1re question d'un élément jamais vu
  const out=[],shown=new Set();
  tasks.forEach(t=>{const it=ITEMS[t.k];if((it.kind==='v'||it.kind==='i')&&!rec(t.k)?.s&&!shown.has(t.k)&&t.m!=='intro'){out.push({k:t.k,m:'intro'});shown.add(t.k)}out.push(t)});
  // éloigne la question de sa fiche (2 cartes plus loin quand c'est possible)
  for(let i=0;i<out.length;i++){if(out[i].m==='intro'&&out[i+1]&&out[i+1].k===out[i].k&&out[i+2]&&out[i+3]){const q=out.splice(i+1,1)[0];out.splice(i+3,0,q)}}
  return out;
}
function nextNew(nv,ni){return [...unseen(ORDER).slice(0,nv),...unseen(VERBKEYS).slice(0,ni)]}
function buildDaily(){
  const t=dayNum();
  const due=dueKeys().sort((a,b)=>(S.items[a].d-S.items[b].d)||(S.items[a].b-S.items[b].b)).slice(0,40);
  const nv=due.length>=35?0:due.length>=20?3:6,ni=due.length>=35?0:due.length>=20?2:4;
  const fresh=nextNew(nv,ni);
  const famFresh=shuffle(unseen(FQKEYS)).slice(0,due.filter(k=>k[0]==='f').length>=2?0:2);
  const gFresh=unseen(GKEYS).slice(0,due.length>=35?0:3);
  let q=shuffle([...due,...famFresh,...gFresh]).map(k=>({k,m:autoMode(k)}));
  fresh.forEach((k,j)=>{const pos=Math.min(q.length,j*3);q.splice(pos,0,{k,m:'intro'});q.splice(Math.min(q.length,pos+3),0,{k,m:autoMode(k,true)})});
  return q;
}
function practiceTasks(keys,mode,dir,count){
  const t=dayNum();
  const pr=k=>{const r=rec(k);if(!r||!r.s)return 2;if(r.d<=t)return 0;return 1+r.b/10};
  const chosen=shuffle(keys).sort((a,b)=>pr(a)-pr(b)).slice(0,count);
  const tasks=shuffle(chosen).map(k=>{const it=ITEMS[k];let m;
    if(it.kind==='f')m='fam';
    else if(it.kind==='g')m=mode==='auto'?autoMode(k):mode==='method'&&it.c?'gstep':'gq';
    else if(it.kind==='i')m=mode==='flash'?'vflash':mode==='mcq'?pick(['vp','vpp']):(mode==='type'||mode==='cloze')?(S.settings.noKb?pick(['vp','vpp']):'vtype'):verbMode(k);
    else if(mode==='flash')m=dir==='fe'?'ffe':dir==='ef'?'fef':pick(['ffe','fef']);
    else if(mode==='mcq')m=dir==='fe'?'mfe':dir==='ef'?'mef':pick(['mfe','mef']);
    else if(mode==='type')m=S.settings.noKb||dir==='ef'?(dir==='ef'?'mef':'mfe'):'tfe';
    else if(mode==='cloze')m=S.settings.noKb?'cm':pick(['cm','ct']);
    else m=vocabMode(k);
    return {k,m}});
  return mode==='flash'?tasks:withIntros(tasks);
}
function learnTasks(keys){
  const intros=keys.map(k=>({k,m:'intro'}));
  const q1=shuffle(keys).map(k=>({k,m:ITEMS[k].kind==='i'?'vp':'mef'}));
  const q2=shuffle(keys).map(k=>({k,m:ITEMS[k].kind==='i'?(S.settings.noKb?'vpp':'vtype'):(S.settings.noKb?'mfe':'tfe')}));
  return [...intros,...q1,...q2];
}

/* ---------- session ---------- */
let sess=null;
function startSession(tasks,title){
  if(!tasks.length){toast("Rien à réviser ici pour l'instant.");return}
  sess={tasks,i:0,title,res:[],ok:0,ko:0,run:0,missed:new Set(),retry:new Set(),lastT:Date.now(),answered:false,start:Date.now()};
  $('#sess').classList.add('on');document.body.classList.add('lock');renderTask();
}
function endSession(){sess=null;$('#sess').classList.remove('on');document.body.classList.remove('lock');try{speechSynthesis.cancel()}catch(e){}render()}
function sessHead(){const n=sess.tasks.length,i=Math.min(sess.i,n);return `<div class="sbar"><button class="x" data-act="quit" aria-label="Quitter la session"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="pw"><div class="t">${esc(sess.title)}</div><div class="line${n>30?' dense':''}" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}">${sess.tasks.map((_,j)=>`<i class="${j===i?'cur':sess.res[j]||''}"></i>`).join('')}</div></div><div class="n"><b>${i}</b>/${n}${sess.run>=3?`<span class="run">série ${sess.run}</span>`:''}</div></div>`}
const KINDS={mef:'Anglais → français',mfe:'Français → anglais',tfe:'Écris en anglais',cm:'Phrase à trous',ct:'Phrase à trous : écris le mot',ffe:'Flashcard',fef:'Flashcard',vp:'Prétérit',vpp:'Participe passé',vtype:'Les 3 formes',vflash:'Verbe : flashcard',fam:'Famille de mots, style TOEIC'};
function optsVocab(it,field){
  const same=byTheme[it.theme].filter(k=>k!==it.k).map(k=>ITEMS[k]);
  const p0=it.pos[0];
  let pool=shuffle(same.filter(x=>x.pos[0]===p0)).concat(shuffle(same.filter(x=>x.pos[0]!==p0)));
  if(field==='cloze'){const extra=shuffle(ORDER.map(k=>ITEMS[k]).filter(x=>x.theme!==it.theme&&x.pos[0]===p0));pool=shuffle(same.filter(x=>x.pos[0]===p0)).concat(extra)}
  const val=x=>field==='fr'?x.fr:field==='en'?x.en:x.cloze;
  const out=[val(it)];for(const x of pool){const v=val(x);if(out.some(o=>norm(o)===norm(v)))continue;out.push(v);if(out.length===4)break}
  return {opts:shuffle(out),ans:val(it)};
}
function regular(w){if(/e$/.test(w))return w+'d';if(/[^aeiou]y$/.test(w))return w.slice(0,-1)+'ied';return w+'ed'}
function mutate(w){const subs=[['ee','e'],['ea','o'],['ow','ew'],['oo','u'],['ou','a'],['i','a'],['a','u'],['o','e'],['u','a'],['e','o']];const out=[];for(const [a,b] of subs){const i=w.indexOf(a);if(i>=0)out.push(w.slice(0,i)+b+w.slice(i+a.length))}return out}
function optsVerb(it,which){
  const corr=main(it[which]),acc=vVars(it[which]),other=main(which==='p'?it.pp:it.p);
  const pool=[regular(it.inf),other,it.inf,...mutate(corr.split(' / ')[0]),corr.split(' / ')[0]+'ed',it.inf+(it.inf.endsWith('e')?'n':'en'),...mutate(it.inf),it.inf+'t'];
  const ds=[];for(const x of pool){const n=norm(x);if(!n||acc.includes(n)||ds.some(d=>norm(d)===n))continue;ds.push(x);if(ds.length===3)break}
  return {opts:shuffle([corr,...ds]),ans:corr};
}
function check(input,vars){
  let n=norm(input);if(n.startsWith('to '))n=n.slice(3);if(!n)return 'ko';
  if(vars.includes(n))return 'ok';
  for(const v of vars){const lim=v.length>=10?2:v.length>=5?1:0;if(lim&&lev(n,v)<=lim)return 'near'}
  return 'ko';
}
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}

function renderTask(){
  const box=$('#sess');
  if(sess.i>=sess.tasks.length){renderEnd();return}
  const t=sess.tasks[sess.i],it=ITEMS[t.k];sess.answered=false;sess.cur={};
  let body='';
  if(t.m==='intro')body=introHtml(it);
  else if(it.kind==='f'){sess.cur={opts:it.o,ans:it.o[it.a]};body=`<div class="kind"><span>${KINDS.fam}</span></div><div class="sent">${esc(it.q).replace('___','<span class="blank">&nbsp;?&nbsp;</span>')}</div>${optsHtml(it.o)}`}
  else if(it.kind==='g'){
    const sent=`<div class="sent">${esc(it.s).replace('___','<span class="blank">&nbsp;?&nbsp;</span>')}</div>${it.v?`<div class="sub">Verbe : <b>${esc(it.v)}</b></div>`:''}`;
    if(t.m==='gstep'){sess.gs=0;sess.gerr=0;body=`<div class="kind"><span>Méthode en 3 questions</span><span>époque · aspect · forme</span></div>`+sent+`<div id="gst"></div>`}
    else{sess.cur={opts:it.o,ans:it.o[it.a]};body=`<div class="kind"><span>Temps : choisis la bonne forme</span></div>`+sent+optsHtml(it.o)}
  }
  else if(it.kind==='i'){
    const f=famById[it.fam];
    const head=`<div class="kind"><span>${KINDS[t.m]}</span><span>${esc(f.name)}</span></div><div class="prompt">${esc(it.inf)} ${spkBtn(it.inf)}</div><div class="sub">${esc(it.fr)}</div>`;
    if(t.m==='vp'||t.m==='vpp'){const o=optsVerb(it,t.m==='vp'?'p':'pp');sess.cur=o;body=head+`<div class="sub"><b>${t.m==='vp'?'Prétérit ?':'Participe passé ?'}</b></div>`+optsHtml(o.opts)}
    else if(t.m==='vtype')body=head+`<form class="typed" data-form="verb"><label class="lbl" for="ip">Prétérit</label><input id="ip" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="prétérit"><label class="lbl" for="ipp">Participe passé</label><input id="ipp" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="participe passé"><button class="btn pri" type="submit">Valider</button></form>`;
    else body=head+`<div class="acts"><button class="btn pri" data-act="reveal">Voir les formes</button></div>`;
  }else{
    const tag=`<span class="pos">${esc(POSFR[it.pos]||it.pos)}</span>`;
    if(t.m==='mef'){const o=optsVocab(it,'fr');sess.cur=o;body=`<div class="kind"><span>${KINDS.mef}</span><span>${esc(themeById[it.theme].name)}</span></div><div class="prompt">${esc(it.en)} ${spkBtn(it.en)}</div>${optsHtml(o.opts)}`}
    else if(t.m==='mfe'){const o=optsVocab(it,'en');sess.cur=o;body=`<div class="kind"><span>${KINDS.mfe}</span><span>${esc(themeById[it.theme].name)}</span></div><div class="prompt fr">${esc(it.fr)}</div><div class="sub">${tag}</div>${optsHtml(o.opts)}`}
    else if(t.m==='tfe'){body=`<div class="kind"><span>${KINDS.tfe}</span><span>${esc(themeById[it.theme].name)}</span></div><div class="prompt fr">${esc(it.fr)}</div><div class="sub">${tag}</div><form class="typed" data-form="word"><input id="iw" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="en anglais" aria-label="Réponse en anglais"><button class="btn pri" type="submit">Valider</button></form>`}
    else if(t.m==='cm'){const o=optsVocab(it,'cloze');sess.cur=o;body=`<div class="kind"><span>${KINDS.cm}</span><button class="btn ghost sm" data-act="hint">Indice</button></div><div class="sent">${gap(it.ex)}</div><div class="sub" id="hint" hidden>${esc(it.fr)}</div>${optsHtml(o.opts)}`}
    else if(t.m==='ct'){body=`<div class="kind"><span>${KINDS.ct}</span></div><div class="sent">${gap(it.ex)}</div><div class="sub">Sens : ${esc(it.fr)}</div><form class="typed" data-form="cloze"><input id="iw" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="mot manquant" aria-label="Mot manquant"><button class="btn pri" type="submit">Valider</button></form>`}
    else {const fe=t.m==='ffe';body=`<div class="kind"><span>${fe?'Flashcard : dis-le en anglais':'Flashcard : que veut dire ?'}</span><span>${esc(themeById[it.theme].name)}</span></div><div class="prompt${fe?' fr':''}">${esc(fe?it.fr:it.en)} ${fe?'':spkBtn(it.en)}</div><div class="acts"><button class="btn pri" data-act="reveal">Voir la réponse</button></div>`}
  }
  const flash=['ffe','fef','vflash'].includes(t.m);
  box.innerHTML=sessHead()+`<div class="stage"><div class="qcard${t.m==='intro'?' intro':''}${flash?' flash':''}">${body}${flash?'<p class="tap">Touche la carte pour la retourner</p>':''}</div><div id="fb"></div></div>`;
  if(t.m==='gstep')gStep();
  const inp=box.querySelector('input');if(inp)setTimeout(()=>inp.focus(),30);
  if(t.m==='intro'&&S.settings.audio)speak(it.kind==='i'?[it.inf,main(it.p),main(it.pp)].join(', '):enMain(it.en));
  box.scrollTop=0;
}
function introHtml(it){
  if(it.kind==='i'){const f=famById[it.fam];return `<div class="kind"><span>Nouveau verbe</span><span class="pat">${esc(f.pat)}</span></div><div class="prompt">${esc(it.inf)} ${spkBtn([it.inf,main(it.p),main(it.pp)].join(', '))}</div><div class="sub">${esc(it.fr)}</div>${threeHtml(it)}<div class="note"><b>${esc(f.name)}</b> : ${esc(f.rule)}${it.note?'<br>'+esc(it.note):''}</div><div class="acts"><button class="btn" data-act="note" data-k="${esc(it.k)}">Noter</button><button class="btn pri" data-act="next">Je retiens, suivant</button></div>`}
  return `<div class="kind"><span>Nouveau mot</span><span>${esc(themeById[it.theme].name)}</span></div><div class="prompt">${esc(it.en)} ${spkBtn(enMain(it.en))}</div><div class="sub"><span class="pos">${esc(POSFR[it.pos]||it.pos)}</span> ${esc(it.fr)}</div><p class="sent" style="margin:18px 0 0">${hl(it.ex)}</p>${it.note?`<div class="note">${esc(it.note)}</div>`:''}<div class="acts"><button class="btn" data-act="note" data-k="${esc(it.k)}">Noter</button><button class="btn pri" data-act="next">Je retiens, suivant</button></div>`;
}
const threeHtml=it=>`<div class="three"><div><small>Infinitif</small><b>${esc(it.inf)}</b></div><div><small>Prétérit</small><b>${esc(main(it.p))}</b>${altTxt(it.p)?`<small>${esc(altTxt(it.p))}</small>`:''}</div><div><small>Participe</small><b>${esc(main(it.pp))}</b>${altTxt(it.pp)?`<small>${esc(altTxt(it.pp))}</small>`:''}</div></div>`;
function gStep(){
  const t=sess.tasks[sess.i],it=ITEMS[t.k],g=$('#gst');const [ep,asp]=it.c.split('-');
  if(sess.gs===0)g.insertAdjacentHTML('beforeend',`<h4 class="gq">1. À quelle époque est-on ?</h4><div class="opts gsopts">${TN.epochs.map(([v,l],i)=>`<button class="opt" data-act="gs" data-v="${v}"><kbd>${i+1}</kbd><span>${l}</span></button>`).join('')}</div>`);
  else if(sess.gs===1)g.insertAdjacentHTML('beforeend',`<h4 class="gq">2. Quel aspect ?</h4><div class="opts gsopts">${Object.entries(TN.aspects).map(([v,a],i)=>`<button class="opt" data-act="gs" data-v="${v}"><kbd>${i+1}</kbd><span>${a.name}<small style="display:block;font-weight:400;color:var(--mute);font-size:13px">${esc(a.f)}</small></span></button>`).join('')}</div>`);
  else{const cell=TN.cells[it.c];sess.cur={opts:it.o,ans:it.o[it.a]};g.insertAdjacentHTML('beforeend',`<h4 class="gq">3. Applique la formule${sess.gerr?` : ${esc(cell.name)}, ${esc(cell.f)}`:''}</h4>`+optsHtml(it.o))}
  const last=g.lastElementChild;if(last&&last.scrollIntoView)setTimeout(()=>last.scrollIntoView({block:'nearest',behavior:'smooth'}),30);
}
function gsPick(btn){
  if(sess.answered)return;const t=sess.tasks[sess.i],it=ITEMS[t.k];const [ep,asp]=it.c.split('-');const right=sess.gs===0?ep:asp;const v=btn.dataset.v;
  const box=btn.closest('.opts');if(box.dataset.done)return;box.dataset.done='1';
  box.querySelectorAll('button').forEach(b=>{b.disabled=true;if(b.dataset.v===right)b.classList.add('good');else if(b===btn)b.classList.add('bad')});
  if(v!==right)sess.gerr++;
  const msg=sess.gs===0?`Indice : « ${it.i} » → on est dans ${EPN[ep]}.`:`${TN.aspects[asp].name} (${TN.aspects[asp].f}) : ${TN.aspects[asp].idea}`;
  box.insertAdjacentHTML('afterend',`<div class="gnote ${v===right?'ok':'ko'}">${v===right?'Oui. ':'Non. '}${esc(msg)}</div>`);
  sess.gs++;gStep();
}
const optsHtml=o=>`<div class="opts final" role="group" aria-label="Choix">${o.map((x,i)=>`<button class="opt" data-act="opt" data-i="${i}"><kbd>${i+1}</kbd><span>${esc(x)}</span></button>`).join('')}</div>`;

function answer(res,extra){
  if(sess.answered)return;sess.answered=true;
  const t=sess.tasks[sess.i],it=ITEMS[t.k];
  const retry=sess.retry.has(sess.i);
  grade(t.k,res==='near'?'ok':res,retry);
  if(res==='ko'){sess.ko++;sess.run=0;sess.missed.add(t.k);try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}
    const easier={gstep:'gstep',tfe:'mfe',ct:'cm',vtype:'vtype',ffe:'ffe',fef:'fef',vflash:'vflash'}[t.m]||t.m;
    const pos=Math.min(sess.tasks.length,sess.i+4);sess.tasks.splice(pos,0,{k:t.k,m:easier});
    sess.retry=new Set([...sess.retry].map(x=>x>=pos?x+1:x));sess.retry.add(pos);
  }else{sess.ok++;sess.run++}
  sess.res[sess.i]=res==='near'?'ok':res;paintLine();
  showFb(res,it,extra);
  if(S.settings.audio&&(it.kind==='v'||it.kind==='i'))speak(it.kind==='i'?[it.inf,main(it.p),main(it.pp)].join(', '):enMain(it.en));
}
function showFb(res,it,extra){
  const v={ok:'Juste',near:'Juste, attention à l’orthographe',ko:'Pas encore',mid:'Noté, il reviendra demain'}[res];
  let a='',more='';
  if(it.kind==='v'){a=esc(it.en)+' <span class="muted" style="font-family:inherit;font-size:16px;font-weight:400">: '+esc(it.fr)+'</span>';more=`<div class="sent" style="font-size:16px">${hl(it.ex)}</div>${it.note?`<div class="nt">${esc(it.note)}</div>`:''}`}
  else if(it.kind==='i'){a=`${esc(it.inf)}, ${esc(main(it.p))}, ${esc(main(it.pp))}`;const f=famById[it.fam];more=`<div>${esc(f.name)} : ${esc(f.rule)}</div>${it.note?`<div class="nt">${esc(it.note)}</div>`:''}`}
  else if(it.kind==='g'){const ans=it.o[it.a];a=esc(ans);const cell=it.c?TN.cells[it.c]:null;more=`<div class="sent" style="font-size:16px">${esc(it.s).replace('___','<mark>'+esc(ans)+'</mark>')}</div><div><b>${esc(gname(it))}</b>${cell?' : '+esc(cell.f):''}</div><div>Indice : « ${esc(it.i)} »</div><div>${esc(it.e)}</div>`}
  else{a=esc(it.o[it.a]);more=`<div>${esc(it.e)}</div>`}
  const fix=extra&&extra.typed&&res==='ko'?`<button class="btn sm" data-act="override">J'avais bon</button>`:'';
  $('#fb').innerHTML=`<div class="fb ${res==='near'?'ok':res}"><div class="v">${v}${extra&&extra.msg?' · '+esc(extra.msg):''}</div><div class="a">${a}</div>${more}</div><div class="acts">${fix}${it.kind!=='f'?`<button class="btn sm" data-act="note" data-k="${esc(it.k)}">Noter</button>`:''}<button class="btn sm ai-only" data-act="why" data-k="${esc(it.k)}">Pourquoi ? Demander à Claude</button><button class="btn pri" data-act="next" id="nextBtn">Continuer</button></div>`;
  setTimeout(()=>{const b=$('#nextBtn');if(b)b.focus({preventScroll:false})},30);
}
function chooseOpt(i){
  if(sess.answered)return;const btns=[...document.querySelectorAll('#sess .opts.final .opt')];if(!btns[i])return;
  const t=sess.tasks[sess.i],cur=sess.cur;const chosen=cur.opts[i];const ok=norm(chosen)===norm(cur.ans);
  btns.forEach((b,j)=>{b.disabled=true;if(norm(cur.opts[j])===norm(cur.ans))b.classList.add('good');else if(j===i)b.classList.add('bad')});
  if(t.m==='gstep'){answer(ok?(sess.gerr?'mid':'ok'):'ko',ok&&sess.gerr?{msg:'bonne forme, mais revois l’époque ou l’aspect'}:null);return}
  answer(ok?'ok':'ko');
  if(ok&&S.settings.autoNext!==false){const idx=sess.i;const fb=$('#fb .fb');if(fb)fb.insertAdjacentHTML('beforeend','<div class="auto"><i></i></div>');setTimeout(()=>{if(sess&&sess.answered&&sess.i===idx&&!modal)next()},1300)}
}
function submitForm(kind){
  if(sess.answered)return;const t=sess.tasks[sess.i],it=ITEMS[t.k];
  if(kind==='verb'){
    const a=$('#ip').value,b=$('#ipp').value;const r1=check(a,vVars(it.p)),r2=check(b,vVars(it.pp));
    const res=r1!=='ko'&&r2!=='ko'?(r1==='near'||r2==='near'?'near':'ok'):'ko';
    const msg=res==='ko'?[r1==='ko'?'prétérit':'',r2==='ko'?'participe':''].filter(Boolean).join(' et ')+' à revoir':'';
    sess.typedA=[a,b];answer(res,{typed:true,msg});
  }else{
    const val=$('#iw').value;const vars=kind==='cloze'?[norm(it.cloze),...enVars(it.en).filter(x=>x===norm(it.cloze))]:enVars(it.en);
    if(!norm(val)){$('#iw').focus();return}
    const res=check(val,vars);answer(res,{typed:true,msg:res==='near'?'tu as écrit « '+val+' »':res==='ko'?'tu as écrit « '+val+' »':''});
  }
  document.querySelectorAll('#sess input,#sess form button').forEach(x=>x.disabled=true);
}
function reveal(){
  const t=sess.tasks[sess.i],it=ITEMS[t.k];
  let a='';
  if(it.kind==='i')a=threeHtml(it)+(it.note?`<div class="sub">${esc(it.note)}</div>`:'');
  else a=`<div class="fb mid"><div class="a">${esc(t.m==='ffe'?it.en:it.fr)}</div><div class="sent" style="font-size:16px">${hl(it.ex)}</div>${it.note?`<div class="nt">${esc(it.note)}</div>`:''}</div>`;
  const acts=document.querySelector('#sess .qcard .acts');if(acts)acts.remove();
  document.querySelector('#sess .qcard').insertAdjacentHTML('beforeend',a+`<div class="grade"><button class="btn g-ko" data-act="g" data-g="ko">Raté<small>1</small></button><button class="btn" data-act="g" data-g="mid">Hésité<small>2</small></button><button class="btn g-ok" data-act="g" data-g="ok">Su<small>3</small></button></div>`);
  if(S.settings.audio||t.m==='ffe')speak(it.kind==='i'?[it.inf,main(it.p),main(it.pp)].join(', '):enMain(it.en));
  sess.revealed=true;const tp=document.querySelector('#sess .tap');if(tp)tp.remove();
}
function gradeFlash(g){
  if(sess.answered||!sess.revealed)return;sess.answered=true;sess.revealed=false;const t=sess.tasks[sess.i];
  grade(t.k,g,sess.retry.has(sess.i));sess.res[sess.i]=g;
  if(g==='ko'){sess.ko++;sess.missed.add(t.k);const pos=Math.min(sess.tasks.length,sess.i+4);sess.tasks.splice(pos,0,{k:t.k,m:t.m});sess.retry=new Set([...sess.retry].map(x=>x>=pos?x+1:x));sess.retry.add(pos)}else sess.ok++;
  next();
}
function next(){sess.i++;renderTask()}
function paintLine(){const l=document.querySelector('#sess .line');if(!l)return;const n=sess.tasks.length;l.className='line'+(n>30?' dense':'');l.innerHTML=sess.tasks.map((_,j)=>`<i class="${sess.res[j]||(j===sess.i?'cur':'')}"></i>`).join('')}
function renderEnd(){
  const n=sess.ok+sess.ko,pct=n?Math.round(sess.ok/n*100):0,min=Math.max(1,Math.round((Date.now()-sess.start)/60000));
  const missed=[...sess.missed];
  $('#sess').innerHTML=sessHead()+`<div class="stage end"><h2>Session terminée</h2><p class="muted">Ce que tu as raté revient en priorité dans ta prochaine session.</p><div class="endst"><div><b>${n}</b><span>réponses</span></div><div><b>${pct} %</b><span>justes du premier coup ou au rattrapage</span></div><div><b>${min} min</b><span>de pratique</span></div></div>${missed.length?`<h3 style="font-size:20px;margin-bottom:8px">À revoir (${missed.length})</h3><ul class="miss">${missed.map(k=>`<li><b>${esc(label(k))}</b><span class="muted">${esc(meaning(k))}</span></li>`).join('')}</ul>`:'<p>Aucune erreur, bravo.</p>'}<div class="acts">${missed.length?'<button class="btn" data-act="redo">Revoir mes erreurs</button>':''}<button class="btn pri" data-act="quit">Terminer</button></div></div>`;
  sess.lastMissed=missed;
}

/* ---------- vues ---------- */
let route='accueil';
function go(h){if(location.hash!=='#'+h)location.hash=h;else render()}
function render(){
  route=(location.hash||'#accueil').slice(1)||'accueil';
  const tab=route.startsWith('theme-')||route.startsWith('verbes')||route==='grammaire'?'apprendre':route;
  document.querySelectorAll('.tabs a').forEach(a=>{if(a.dataset.tab===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  const v=$('#view');
  if(route==='apprendre')v.innerHTML=vLearn();
  else if(route.startsWith('theme-')&&themeById[route.slice(6)])v.innerHTML=vTheme(route.slice(6));
  else if(route==='verbes')v.innerHTML=vVerbs();
  else if(route==='grammaire')v.innerHTML=vGrammar();
  else if(route==='pratiquer')v.innerHTML=vPractice();
  else if(route==='carnet')v.innerHTML=vNotes();
  else v.innerHTML=vHome();
}
const PRESETS=[['transport','5 min transport','15 cartes, sans clavier','5','y'],['verbs','Verbes : 3 formes','Prétérit et participe','V',''],['cloze','Phrases à trous','Le mot juste en contexte','_','g'],['fam','Familles de mots','agree, agreed, agreement…','F',''],['method','Les temps : méthode','Époque, aspect, forme','?','y'],['tenses','Les temps : QCM','type TOEIC','T','g'],['weak','Points faibles','Ce que tu rates le plus','!','r']];
const presetBtns=()=>PRESETS.map(([p,b,d,ic,c])=>`<button class="preset" data-act="preset" data-p="${p}"><i class="${c}" aria-hidden="true">${ic}</i><div><b>${b}</b><span>${p==='fam'?FQ.length+' questions : '+d:p==='tenses'?GKEYS.length+' phrases '+d:d}</span></div></button>`).join('');
function vHome(){
  const due=dueKeys().length,fresh=nextNew(6,4).length,daily=buildDaily().length;
  const all=[...ORDER,...VERBKEYS,...GKEYS];const c=themeCounts(all);
  const today=S.days[dayKey()]||{n:0,ok:0,ms:0};
  const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push([d,S.days[dayKey(d)]?.n||0])}
  const mx=Math.max(10,...days.map(x=>x[1]));
  const blocks=[...T.map(t=>({href:'#theme-'+t.id,name:t.name,keys:byTheme[t.id]})),{href:'#verbes',name:'Verbes irréguliers',keys:VERBKEYS},{href:'#grammaire',name:'Grammaire : les temps',keys:GKEYS}];
  const wk=weakKeys().slice(0,5);
  const st=streak(),dl=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  return `<div class="hero">
  <section class="today">
    <div class="ticket">
      <div class="tk-top"><span>${dl}</span>${st?`<span class="tk-streak">${st} jour${st>1?'s':''} d'affilée</span>`:''}</div>
      <h1>Session du jour</h1>
      <div class="tk-row"><div><b>${due}</b><span>à revoir</span></div><div><b>${fresh}</b><span>nouveaux</span></div><div><b>${daily}</b><span>cartes</span></div></div>
      <div class="tk-cut"></div>
      <button class="go" data-act="daily" ${daily?'':'disabled'}>${daily?`Commencer, environ ${Math.max(1,Math.round(daily*.25))} min <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`:'Tout est à jour'}</button>
    </div>
    <div class="rail-h"><h2>Sessions rapides</h2></div>
    <div class="rail">${presetBtns()}</div>
    <details class="settings"><summary>Réglages des sessions</summary>
      <label class="toggle">Sans clavier (transports)<input type="checkbox" data-set="noKb" ${S.settings.noKb?'checked':''}></label>
      <label class="toggle">Prononciation automatique<input type="checkbox" data-set="audio" ${S.settings.audio?'checked':''}></label>
      <label class="toggle">Suivant automatique quand c'est juste<input type="checkbox" data-set="autoNext" ${S.settings.autoNext!==false?'checked':''}></label>
    </details>
  </section>
  <section class="panel">
    <div class="head" style="margin-bottom:12px"><h2 style="font-size:24px">Ta carte de progression</h2><span class="muted" style="font-size:14px">${c[4]} acquis sur ${all.length}</span></div>
    <div class="mosaic">${blocks.map(b=>{const cc=themeCounts(b.keys);return `<a class="mblk" href="${b.href}"><div class="lab">${esc(b.name)}<span>${cc[4]} / ${b.keys.length} acquis</span></div><div class="cells">${b.keys.map(k=>`<i class="l${level(k)}" title="${esc(label(k))}"></i>`).join('')}</div></a>`}).join('')}</div>
    <div class="legend">${[0,1,2,3,4].map(l=>`<span><i style="background:${['var(--l0)','var(--bad)','var(--l2)','var(--l3)','var(--l4)'][l]}"></i>${LEVELS[l]}</span>`).join('')}</div>
  </section>
  </div>
  <section class="sec"><h2>Ton rythme</h2>
    <div class="grid2">
      <div class="stats">
        <div class="stat"><b>${today.n}</b><span>réponse${today.n>1?'s':''} aujourd'hui</span></div>
        <div class="stat"><b>${today.n?Math.round(today.ok/today.n*100):0} %</b><span>de bonnes réponses</span></div>
        <div class="stat"><b>${Math.round(today.ms/60000)} min</b><span>de pratique aujourd'hui</span></div>
        <div class="stat"><b>${streak()}</b><span>jour${streak()>1?'s':''} d'affilée</span></div>
      </div>
      <div class="zone"><div style="font-size:14px;font-weight:600">Réponses sur 14 jours</div><div class="days">${days.map(([d,n],i)=>`<div class="${i===13?'now':''}" title="${n} réponses"><i style="height:${(n/mx*100).toFixed(0)}%"></i>${'DLMMJVS'[d.getDay()]}</div>`).join('')}</div></div>
    </div>
  </section>
  <section class="sec"><div class="head" style="margin-bottom:8px"><h2 style="font-size:22px">Points faibles</h2>${wk.length?'<button class="btn sm" data-act="preset" data-p="weak">Réviser mes points faibles</button>':''}</div>
    ${wk.length?`<div class="words">${wk.map(k=>`<div class="word"><div class="w"><b>${esc(label(k))}</b></div><div class="fr">${esc(meaning(k))}</div><div class="meta"><span class="muted" style="font-size:13px">${S.items[k].ko} erreur${S.items[k].ko>1?'s':''}</span></div></div>`).join('')}</div>`:'<div class="empty">Tes mots les plus ratés apparaîtront ici.</div>'}
  </section>`;
}
function vLearn(){
  const q=(lastSearch||'').trim();
  return `<div class="head"><h1>Apprendre</h1><span class="muted">Fiches par thème, avec exemples et pièges. Les verbes sont rangés par familles de formes.</span></div>
  <input type="search" id="search" placeholder="Chercher un mot, un verbe (anglais ou français)" value="${esc(q)}" aria-label="Chercher" style="margin-bottom:18px">
  <div id="sres">${q?searchHtml(q):''}</div>
  <div class="cards" id="tcards" ${q?'hidden':''}>
    ${T.map(t=>{const c=themeCounts(byTheme[t.id]);return `<a class="tcard" href="#theme-${t.id}"><div><h3>${esc(t.name)}</h3><div class="en">${esc(t.en)} · ${byTheme[t.id].length} mots</div></div>${barHtml(byTheme[t.id])}<div class="muted" style="font-size:13px">${c[4]} acquis · ${byTheme[t.id].length-c[0]} vus</div></a>`}).join('')}
    <a class="tcard" href="#verbes" style="border-color:var(--l3)"><div><h3>Verbes irréguliers</h3><div class="en">146 verbes · 20 familles</div></div>${barHtml(VERBKEYS)}<div class="muted" style="font-size:13px">${themeCounts(VERBKEYS)[4]} acquis · ${146-themeCounts(VERBKEYS)[0]} vus</div></a>
    <a class="tcard" href="#grammaire" style="border-color:var(--l3)"><div><h3>Grammaire : les temps</h3><div class="en">12 temps · méthode en 3 questions · ${GKEYS.length} exercices</div></div>${barHtml(GKEYS)}<div class="muted" style="font-size:13px">${themeCounts(GKEYS)[4]} acquis · ${GKEYS.length-themeCounts(GKEYS)[0]} faits</div></a>
  </div>`;
}
let lastSearch='';
function searchHtml(q){
  const n=norm(q);if(!n)return '';
  const hits=[...ORDER,...VERBKEYS].filter(k=>{const it=ITEMS[k];return norm(it.kind==='v'?it.en+' '+it.fr:it.inf+' '+it.p+' '+it.pp+' '+it.fr).includes(n)}).slice(0,40);
  if(!hits.length)return '<div class="empty">Aucun résultat.</div>';
  return `<div class="words">${hits.map(wordRow).join('')}</div>`;
}
function wordRow(k){
  const it=ITEMS[k],nn=S.notes.filter(x=>!x.del&&x.ref===k).length;
  const meta=`<div class="meta"><span class="dot l${level(k)}" title="${LEVELS[level(k)]}"></span><button class="btn sm ghost" data-act="note" data-k="${esc(k)}">Noter${nn?' ('+nn+')':''}</button></div>`;
  if(it.kind==='i')return `<div class="word"><div class="w"><b>${esc(it.inf)}</b>${spkBtn([it.inf,main(it.p),main(it.pp)].join(', '))}</div><div class="fr">${esc(main(it.p))}, ${esc(main(it.pp))} <span class="muted">: ${esc(it.fr)}</span></div>${meta}${it.note?`<div class="nt">${esc(it.note)}</div>`:''}</div>`;
  return `<div class="word"><div class="w"><b>${esc(it.en)}</b>${spkBtn(enMain(it.en))}<span class="pos">${esc(it.pos)}</span></div><div class="fr">${esc(it.fr)}</div>${meta}<div class="ex">${hl(it.ex)}</div>${it.note?`<div class="nt">${esc(it.note)}</div>`:''}</div>`;
}
function vTheme(id){
  const t=themeById[id],keys=byTheme[id],un=unseen(keys).length;
  return `<a class="back" href="#apprendre">← Tous les thèmes</a>
  <div class="head"><div><h1>${esc(t.name)}</h1><div class="muted">${esc(t.en)} · ${keys.length} mots · ${themeCounts(keys)[4]} acquis</div></div>
  <div class="chips"><button class="btn pri" data-act="learn" data-th="${id}">${un?'Apprendre 5 nouveaux mots':'Revoir 5 mots fragiles'}</button><button class="btn" data-act="practheme" data-th="${id}">S'entraîner sur le thème</button></div></div>
  ${barHtml(keys)}
  <div class="zone" style="margin:18px 0 8px"><h2 style="font-size:18px;margin-bottom:10px">Pièges à connaître</h2><ul class="tips">${t.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
  <div class="words" style="margin-top:18px">${keys.map(wordRow).join('')}</div>`;
}
function vVerbs(){
  return `<a class="back" href="#apprendre">← Tous les thèmes</a>
  <div class="head"><div><h1>Verbes irréguliers</h1><div class="muted">146 verbes rangés en 20 familles : un motif retenu, c'est des dizaines de verbes acquis.</div></div><div class="chips"><button class="btn pri" data-act="learnverbs">Apprendre les suivants</button><button class="btn" data-act="preset" data-p="verbs">S'entraîner : 3 formes</button></div></div>
  ${barHtml(VERBKEYS)}
  <div style="margin-top:22px">${FAM.map(f=>`<section class="panel fam" id="fam-${f.id}"><div class="fh"><div><h3>${esc(f.name)}</h3><p class="muted" style="margin:6px 0 0;max-width:62ch">${esc(f.rule)}</p></div><div class="chips"><span class="pat">${esc(f.pat)}</span><button class="btn sm" data-act="learnfam" data-f="${f.id}">Apprendre</button><button class="btn sm" data-act="pracfam" data-f="${f.id}">S'entraîner</button></div></div>
  <div class="scroll"><table class="vt"><thead><tr><th>Infinitif</th><th>Prétérit</th><th>Participe</th><th>Sens</th><th></th></tr></thead><tbody>${byFam[f.id].map(k=>{const it=ITEMS[k];return `<tr><td class="f">${esc(it.inf)}<small class="sm-fr">${esc(it.fr)}</small></td><td class="f">${esc(main(it.p))}${altTxt(it.p)?`<small>${esc(altTxt(it.p))}</small>`:''}</td><td class="f">${esc(main(it.pp))}${altTxt(it.pp)?`<small>${esc(altTxt(it.pp))}</small>`:''}</td><td>${esc(it.fr)}${it.note?`<div class="n">${esc(it.note)}</div>`:''}</td><td style="white-space:nowrap"><span class="dot l${level(k)}" style="display:inline-block;margin-right:8px" title="${LEVELS[level(k)]}"></span>${spkBtn([it.inf,main(it.p),main(it.pp)].join(', '))}</td></tr>`}).join('')}</tbody></table></div></section>`).join('')}</div>`;
}
let gcell='present-p';
function vGrammar(){
  const A=TN.aspects,C=TN.cells,cur=C[gcell];
  const ex={s:{past:'he worked',present:'he works',future:'he will work'},c:{past:'he was working',present:'he is working',future:'he will be working'},p:{past:'he had worked',present:'he has worked',future:'he will have worked'},pc:{past:'he had been working',present:'he has been working',future:'he will have been working'}};
  const ks=GKEYS.filter(k=>ITEMS[k].c===gcell);
  return `<a class="back" href="#apprendre">← Tous les thèmes</a>
  <div class="head"><div><h1>Les temps</h1><div class="muted">Présent, passé, futur : trouve le temps grâce aux indices, puis applique la formule.</div></div><div class="chips"><button class="btn pri" data-act="preset" data-p="method">S'entraîner : méthode en 3 questions</button><button class="btn" data-act="preset" data-p="tenses">QCM type TOEIC</button></div></div>
  ${barHtml(GKEYS)}
  <section class="sec"><h2>La méthode en 3 questions</h2>
  <div class="steps3">
    <div class="zone"><b class="n3">1</b><h3>Quelle époque ?</h3><p>Passé, présent ou futur. Repère les indices : <i>ago, yesterday, last</i> → passé ; <i>now, at the moment, so far</i> → présent ; <i>tomorrow, next, by 2027</i> → futur.</p></div>
    <div class="zone"><b class="n3">2</b><h3>Quel aspect ?</h3><ul class="asp">${Object.values(A).map(a=>`<li><b>${a.name}</b> <span class="fx">${esc(a.f)}</span><br>${esc(a.idea)}</li>`).join('')}</ul></div>
    <div class="zone"><b class="n3">3</b><h3>Applique la formule</h3><p>Époque + aspect = une case du tableau, une seule formule. Le verbe porte le temps : <i>be</i> devient am / was / will be, <i>have</i> devient has / had / will have.</p><p style="margin-bottom:0">Exemple : <i>for 20 minutes when the plane was hit</i> → passé + durée jusqu'au repère → <b>had been flying</b>.</p></div>
  </div></section>
  <section class="sec"><h2>Le tableau des 12 temps</h2><p class="muted" style="margin-top:-4px">Touche une case pour voir quand l'employer.</p>
  <div class="tg">
    <div></div>${Object.values(A).map(a=>`<div class="th">${a.name}<small>${esc(a.f)}</small></div>`).join('')}
    ${TN.epochs.map(([ep,l])=>`<div class="rh">${l}</div>${Object.keys(A).map(asp=>{const id=ep+'-'+asp;return `<button class="tc a-${asp}" data-act="gcell" data-c="${id}" aria-pressed="${gcell===id}"><small class="ma">${A[asp].name}</small><b>${ex[asp][ep]}</b><span>${esc(C[id].name)}</span></button>`}).join('')}`).join('')}
  </div>
  <div class="panel gdet" id="gdet"><div class="head" style="margin-bottom:10px"><div><h3 style="font-size:26px">${esc(cur.name)}</h3><div class="fx" style="margin-top:6px;display:inline-block">${esc(cur.f)}</div></div>${ks.length?`<button class="btn" data-act="gcellprac" data-c="${gcell}">S'entraîner sur ce temps</button>`:''}</div>
    <div class="gd3">${cur.ex.map((x,i)=>`<div><small>${['Affirmation','Question','Négation'][i]}</small><b>${esc(x)}</b></div>`).join('')}</div>
    <dl class="gdl"><dt>Quand ?</dt><dd>${esc(cur.use)}</dd><dt>Indices</dt><dd>${esc(cur.ind)}</dd><dt>Piège</dt><dd>${esc(cur.trap)}</dd></dl>
  </div></section>
  <section class="sec"><h2>Indice dans la phrase → temps</h2><div class="sig">${TN.signals.map(([a,b])=>`<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div></section>
  <div class="grid2 sec">
    <section><h2 style="font-size:22px;margin-bottom:12px">Parler du futur : quelle forme ?</h2><div class="words">${TN.futures.map(([a,b])=>`<div class="word"><div class="w"><b style="font-size:17px">${esc(a)}</b></div><div class="fr" style="font-weight:400">${esc(b)}</div></div>`).join('')}</div><div class="chips" style="margin-top:12px"><button class="btn sm" data-act="gepprac" data-ep="future">S'entraîner sur le futur</button></div></section>
    <section><h2 style="font-size:22px;margin-bottom:12px">Pièges à connaître</h2><div class="words">${TN.traps.map(([a,b])=>`<div class="word"><div class="w"><b style="font-size:17px">${esc(a)}</b></div><div class="fr" style="font-weight:400">${esc(b)}</div></div>`).join('')}</div><div class="chips" style="margin-top:12px"><button class="btn sm" data-act="gepprac" data-ep="past">S'entraîner sur le passé</button><button class="btn sm" data-act="gepprac" data-ep="present">S'entraîner sur le présent</button></div></section>
  </div>`;
}
let P={scope:'all',mode:'auto',dir:'mix',count:20};
function vPractice(){
  const sc=[['all','Tout le vocabulaire'],...T.map(t=>['theme:'+t.id,t.name]),['verbs','Verbes irréguliers'],['grammar','Grammaire : les temps'],['fam','Familles de mots TOEIC'],['weak','Mes points faibles']];
  const md=[['auto','Auto (recommandé)'],['method','Méthode en 3 questions (temps)'],['flash','Flashcards'],['mcq','QCM'],['type','Écrire'],['cloze','Phrases à trous']];
  const dr=[['mix','Mélange'],['fe','Français → anglais'],['ef','Anglais → français']];
  const chip=(grp,v,l)=>`<button class="chip" data-act="pset" data-g="${grp}" data-v="${v}" aria-pressed="${String(P[grp])===String(v)}">${esc(l)}</button>`;
  return `<div class="head"><h1>Pratiquer</h1><span class="muted">Le mode Auto adapte l'exercice à ton niveau sur chaque mot : QCM d'abord, puis phrases à trous, puis écriture.</span></div>
  <div class="presets">${presetBtns()}
  </div>
  <section class="panel form sec">
    <h2 style="font-size:22px">Séance sur mesure</h2>
    <div><h3>Quoi</h3><div class="chips">${sc.map(([v,l])=>chip('scope',v,l)).join('')}</div></div>
    <div><h3>Comment</h3><div class="chips">${md.map(([v,l])=>chip('mode',v,l)).join('')}</div></div>
    <div><h3>Sens</h3><div class="chips">${dr.map(([v,l])=>chip('dir',v,l)).join('')}</div></div>
    <div><h3>Nombre de cartes</h3><div class="chips">${[10,20,40].map(n=>chip('count',n,String(n))).join('')}</div></div>
    <div><label class="toggle">Sans clavier (des choix au lieu d'écrire)<input type="checkbox" data-set="noKb" ${S.settings.noKb?'checked':''}></label><label class="toggle">Prononciation automatique<input type="checkbox" data-set="audio" ${S.settings.audio?'checked':''}></label><label class="toggle">Suivant automatique quand c'est juste<input type="checkbox" data-set="autoNext" ${S.settings.autoNext!==false?'checked':''}></label></div>
    <div><button class="btn pri" data-act="pstart" style="min-width:200px">Lancer</button></div>
  </section>`;
}
let NF={f:'all',q:''},noteType='note';
function vNotes(){
  const list=S.notes.filter(n=>!n.del).filter(n=>NF.f==='all'||(NF.f==='ref'?n.ref:n.type===NF.f)).filter(n=>!NF.q||norm(n.text+' '+(n.ref&&ITEMS[n.ref]?itemLine(n.ref):'')).includes(norm(NF.q)));
  const wk=weakKeys().slice(0,12);
  const TY={note:['Note',''],question:['Question','q'],astuce:['Astuce','a']};
  return `<div class="head"><h1>Carnet</h1><span class="muted">Tes notes, tes questions et tes astuces, au même endroit que tes révisions.</span></div>
  <div class="grid2">
  <div style="display:grid;gap:20px;align-content:start">
    <section class="panel ai-only"><h2 style="font-size:20px;margin-bottom:8px">Demander à Claude</h2><p class="muted" style="margin:0 0 10px;font-size:14px">Une nuance, une règle, un doute sur un mot : la réponse peut être gardée dans le carnet.</p>
      <textarea id="askq" placeholder="Ex. : quelle différence entre rebate et discount ?"></textarea>
      <div class="acts" style="margin-top:10px"><button class="btn pri" data-act="ask">Demander</button></div>
      <div class="ans" id="askout"></div><div id="asksave"></div></section>
    <section class="panel"><h2 style="font-size:20px;margin-bottom:10px">Nouvelle entrée</h2>
      <div class="chips" style="margin-bottom:10px">${Object.entries(TY).map(([k,v])=>`<button class="chip" data-act="ntype" data-v="${k}" aria-pressed="${noteType===k}">${v[0]}</button>`).join('')}</div>
      <textarea id="ntext" placeholder="Ce que tu veux retenir, ou ta question…"></textarea>
      <div class="acts" style="margin-top:10px"><button class="btn pri" data-act="nadd">Ajouter</button></div></section>
    <section class="panel"><h2 style="font-size:20px;margin-bottom:6px">Sauvegarde</h2><p class="muted" style="margin:0 0 10px;font-size:14px">Copie ta sauvegarde de temps en temps (dans Notes, par exemple). Pour la restaurer ou la transférer, colle-la ici : elle se fusionne avec ta progression actuelle.</p>
      <div class="acts" style="margin-top:0"><button class="btn" data-act="bkcopy">Copier ma sauvegarde</button></div>
      <textarea id="bkin" placeholder="Colle une sauvegarde ici" style="margin-top:10px;min-height:70px"></textarea>
      <div class="acts" style="margin-top:10px"><button class="btn" data-act="bkload">Restaurer</button></div></section>
    <section class="panel"><div class="head" style="margin-bottom:8px"><h2 style="font-size:20px">Points faibles</h2>${wk.length?'<button class="btn sm" data-act="preset" data-p="weak">Réviser</button>':''}</div>${wk.length?`<div class="words">${wk.map(k=>`<div class="word"><div class="w"><b>${esc(label(k))}</b></div><div class="fr muted" style="font-weight:400">${esc(meaning(k))} · ${S.items[k].ko} erreur${S.items[k].ko>1?'s':''}</div></div>`).join('')}</div>`:'<p class="muted" style="margin:0">Rien pour l’instant.</p>'}</section>
  </div>
  <section class="panel"><div class="head" style="margin-bottom:10px"><h2 style="font-size:22px">Mes entrées (${S.notes.filter(n=>!n.del).length})</h2><button class="btn sm" data-act="ncopy">Copier tout</button></div>
    <div class="chips" style="margin-bottom:10px">${[['all','Tout'],['question','Questions'],['note','Notes'],['astuce','Astuces'],['ref','Liées à un mot']].map(([v,l])=>`<button class="chip" data-act="nf" data-v="${v}" aria-pressed="${NF.f===v}">${l}</button>`).join('')}</div>
    <input type="search" id="nsearch" placeholder="Chercher dans le carnet" value="${esc(NF.q)}" aria-label="Chercher dans le carnet">
    <div style="margin-top:6px">${list.length?list.map(n=>{const ty=TY[n.type]||TY.note;return `<article class="note${n.done?' done':''}"><div class="nh"><span class="tag ${ty[1]}">${ty[0]}${n.type==='question'&&n.done?' résolue':''}</span><span>${new Date(n.c).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</span></div>${n.ref&&ITEMS[n.ref]?`<div class="ref">${esc(itemLine(n.ref))}</div>`:''}<div class="tx">${esc(n.text)}</div><div class="chips">${n.type==='question'?`<button class="btn sm" data-act="ndone" data-id="${esc(n.id)}">${n.done?'Rouvrir':'Résolue'}</button><button class="btn sm ai-only" data-act="nask" data-id="${esc(n.id)}">Demander à Claude</button>`:''}<button class="btn sm" data-act="nedit" data-id="${esc(n.id)}">Modifier</button><button class="btn sm ghost" data-act="ndel" data-id="${esc(n.id)}">Supprimer</button></div></article>`}).join(''):'<div class="empty" style="margin-top:12px">Ton carnet est vide. Ajoute une note ici, ou depuis n\'importe quel mot avec le bouton « Noter ».</div>'}</div>
  </section></div>`;
}

/* ---------- notes ---------- */
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function addNote(type,text,ref){const now=Date.now();S.notes.unshift({id:nid(),c:now,u:now,type,text,ref:ref||null,done:false});touch()}
function openNote(k,id){
  const n=id?S.notes.find(x=>x.id===id):null;const ref=n?n.ref:k;const it=ref?ITEMS[ref]:null;
  let ty=n?n.type:'note';
  const prev=ref&&!n?S.notes.filter(x=>!x.del&&x.ref===ref):[];
  $('#mbox').innerHTML=`<h2>${n?'Modifier':'Noter'}</h2>${it?`<p class="muted" style="margin:0 0 12px">${esc(itemLine(ref))}</p>`:''}
  <div class="chips" style="margin-bottom:10px" id="mty">${[['note','Note'],['question','Question'],['astuce','Astuce']].map(([v,l])=>`<button class="chip" data-act="mty" data-v="${v}" aria-pressed="${ty===v}">${l}</button>`).join('')}</div>
  <textarea id="mtext" placeholder="Ton astuce, ta question, un exemple à toi…">${esc(n?n.text:'')}</textarea>
  ${prev.length?`<div style="margin-top:12px"><b style="font-size:14px">Déjà noté</b>${prev.map(p=>`<div class="note"><div class="tx">${esc(p.text)}</div></div>`).join('')}</div>`:''}
  <div class="acts" style="margin-top:14px"><button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="msave">Enregistrer</button></div>`;
  modal={kind:'note',id:n?n.id:null,ref,ty};$('#modal').classList.add('on');setTimeout(()=>$('#mtext').focus(),40);
}
let modal=null;
function closeModal(){$('#modal').classList.remove('on');modal=null}
function ctxFor(k){const it=ITEMS[k];if(!it)return '';if(it.kind==='v')return `Mot étudié : "${enMain(it.en)}" (${it.fr}). Exemple : ${it.ex.replace(/[\[\]]/g,'')}`;if(it.kind==='i')return `Verbe irrégulier : ${it.inf}, ${main(it.p)}, ${main(it.pp)} (${it.fr}).`;if(it.kind==='g')return `Exercice sur les temps : "${it.s}" Options : ${it.o.join(', ')}. Bonne réponse : ${it.o[it.a]} (${gname(it)}). Indice : ${it.i}.`;return `Question à choix : "${it.q}" Options : ${it.o.join(', ')}. Bonne réponse : ${it.o[it.a]}.`}
async function askClaude(q,ctx,out){
  if(!sample){out.textContent="Claude n'est pas disponible dans cette vue.";return null}
  const prompt=`Tu es un professeur d'anglais qui prépare un étudiant français à un examen de type TOEIC (vocabulaire professionnel, verbes irréguliers, grammaire). Réponds en français, en texte brut sans markdown ni listes à puces, en 3 à 8 phrases courtes. Donne un ou deux exemples en anglais entre guillemets. N'utilise jamais le tiret cadratin.\n${ctx?'Contexte : '+ctx+'\n':''}Question de l'étudiant : ${q}`;
  out.textContent='Claude réfléchit…';
  try{const r=await sample(prompt,{onText:({text})=>{out.textContent=text}});out.textContent=r.text;return r.text}
  catch(e){out.textContent=e&&e.code==='rate_limited'?"Beaucoup de questions d'affilée : réessaie dans un moment.":e&&e.code==='not_granted'?"Claude n'est pas autorisé sur cette page.":"Impossible de joindre Claude pour l'instant.";return null}
}
function openWhy(k){
  const it=ITEMS[k];const q=it.kind==='g'?'Pourquoi ce temps-là et pas les autres options ?':it.kind==='f'?'Pourquoi cette réponse est-elle la bonne ?':it.kind==='i'?`Comment retenir les formes de ${it.inf} ?`:`Explique-moi « ${enMain(it.en)} » et comment ne plus me tromper.`;
  $('#mbox').innerHTML=`<h2>Demander à Claude</h2><p class="muted" style="margin:0 0 10px">${esc(it.kind==='f'?it.q:itemLine(k))}</p><textarea id="wq">${esc(q)}</textarea><div class="acts" style="margin-top:10px"><button class="btn" data-act="mclose">Fermer</button><button class="btn pri" data-act="wask">Demander</button></div><div class="ans" id="wout"></div><div id="wsave"></div>`;
  modal={kind:'why',k};$('#modal').classList.add('on');
}

/* ---------- événements ---------- */
function preset(p){
  const all=[...ORDER,...VERBKEYS];
  if(p==='transport'){const prev=S.settings.noKb;S.settings.noKb=true;const due=dueKeys().filter(k=>k[0]!=='f');let pool=due.length>=15?due:[...due,...shuffle(all.filter(k=>S.items[k]?.s&&!due.includes(k)))];if(pool.length<15)pool=[...pool,...unseen(all).slice(0,15-pool.length)];const t=practiceTasks(pool,'auto','mix',15);S.settings.noKb=prev;startSession(t,'5 min transport')}
  else if(p==='verbs'){const seen=VERBKEYS.filter(k=>S.items[k]?.s);const pool=seen.length>=12?seen:[...seen,...unseen(VERBKEYS).slice(0,20-seen.length)];startSession(practiceTasks(pool,'type','mix',20),'Verbes : 3 formes')}
  else if(p==='cloze'){const seen=ORDER.filter(k=>S.items[k]?.s);startSession(practiceTasks(seen.length>=10?seen:ORDER,'cloze','mix',20),'Phrases à trous')}
  else if(p==='method'){const ks=GKEYS.filter(k=>ITEMS[k].c);startSession(practiceTasks(ks,'method','mix',10),'Les temps : méthode')}
  else if(p==='tenses')startSession(practiceTasks(GKEYS,'mcq','mix',15),'Les temps : QCM TOEIC')
  else if(p==='fam')startSession(practiceTasks(FQKEYS,'auto','mix',15),'Familles de mots')
  else if(p==='weak'){const w=weakKeys();if(!w.length){toast('Pas encore de points faibles : continue !');return}startSession(practiceTasks(w,'auto','mix',20),'Points faibles')}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(!b){const fc=e.target.closest('#sess .qcard.flash');if(fc&&sess&&!sess.revealed&&!sess.answered)reveal();return}
  const a=b.dataset.act;
  if(a==='say'){e.preventDefault();e.stopPropagation();speak(b.dataset.t);return}
  if(a==='daily')startSession(buildDaily(),'Session du jour');
  else if(a==='preset')preset(b.dataset.p);
  else if(a==='learn'){const keys=byTheme[b.dataset.th];let pick5=unseen(keys).slice(0,5);if(!pick5.length)pick5=[...keys].sort((x,y)=>(rec(x)?.b||0)-(rec(y)?.b||0)).slice(0,5);startSession(learnTasks(pick5),themeById[b.dataset.th].name+' : 5 mots')}
  else if(a==='practheme')startSession(practiceTasks(byTheme[b.dataset.th],'auto','mix',20),themeById[b.dataset.th].name);
  else if(a==='learnverbs'){const k=unseen(VERBKEYS).slice(0,6);startSession(learnTasks(k.length?k:VERBKEYS.slice(0,6)),'Verbes : nouveaux')}
  else if(a==='learnfam'){const ks=byFam[b.dataset.f];let k=unseen(ks).slice(0,6);if(!k.length)k=shuffle(ks).slice(0,6);startSession(learnTasks(k),famById[b.dataset.f].name)}
  else if(a==='pracfam')startSession(practiceTasks(byFam[b.dataset.f],S.settings.noKb?'mcq':'type','mix',byFam[b.dataset.f].length),famById[b.dataset.f].name);
  else if(a==='pset'){const g=b.dataset.g;P[g]=g==='count'?+b.dataset.v:b.dataset.v;render()}
  else if(a==='pstart'){let keys=P.scope==='all'?ORDER:P.scope==='verbs'?VERBKEYS:P.scope==='grammar'?GKEYS:P.scope==='fam'?FQKEYS:P.scope==='weak'?weakKeys():byTheme[P.scope.slice(6)];if(!keys||!keys.length){toast('Rien à travailler ici pour le moment.');return}startSession(practiceTasks(keys,P.mode,P.dir,P.count),'Séance sur mesure')}
  else if(a==='quit')endSession();
  else if(a==='next')next();
  else if(a==='opt')chooseOpt(+b.dataset.i);
  else if(a==='gs')gsPick(b);
  else if(a==='gcell'){gcell=b.dataset.c;render();const d=$('#gdet');if(d)d.scrollIntoView({block:'nearest',behavior:'smooth'})}
  else if(a==='gcellprac'){let ks=GKEYS.filter(k=>ITEMS[k].c===b.dataset.c);if(ks.length<4)ks=GKEYS.filter(k=>(ITEMS[k].c||'').split('-')[0]===b.dataset.c.split('-')[0]);startSession(practiceTasks(ks,'method','mix',Math.min(10,ks.length)),TN.cells[b.dataset.c].name)}
  else if(a==='gepprac'){const ks=GKEYS.filter(k=>{const c=ITEMS[k].c;return b.dataset.ep==='future'?(!c||c.startsWith('future')):c&&c.startsWith(b.dataset.ep)});startSession(practiceTasks(ks,'auto','mix',15),'Les temps : '+EPN[b.dataset.ep])}
  else if(a==='reveal')reveal();
  else if(a==='g')gradeFlash(b.dataset.g);
  else if(a==='hint'){const h=$('#hint');if(h)h.hidden=false}
  else if(a==='override'){const t=sess.tasks[sess.i-0];const r=S.items[t.k];if(r){r.ko=Math.max(0,r.ko-1);r.ok++;r.last=1;r.b=Math.max(2,r.b);r.d=dayNum()+INT[r.b];r.t=Date.now();const d=S.days[dayKey()];if(d)d.ok++;touch()}sess.ko--;sess.ok++;sess.missed.delete(t.k);sess.res[sess.i]="ok";const idx=sess.tasks.findIndex((x,i)=>i>sess.i&&x.k===t.k&&sess.retry.has(i));if(idx>0){sess.tasks.splice(idx,1);sess.retry=new Set([...sess.retry].filter(x=>x!==idx).map(x=>x>idx?x-1:x))}next()}
  else if(a==='redo'){const m=sess.lastMissed||[];endSession();startSession(practiceTasks(m,'auto','mix',m.length),'Mes erreurs')}
  else if(a==='note')openNote(b.dataset.k);
  else if(a==='why')openWhy(b.dataset.k);
  else if(a==='mty'){modal.ty=b.dataset.v;document.querySelectorAll('#mty .chip').forEach(c=>c.setAttribute('aria-pressed',c.dataset.v===modal.ty))}
  else if(a==='mclose')closeModal();
  else if(a==='msave'){const tx=$('#mtext').value.trim();if(!tx){$('#mtext').focus();return}if(modal.id){const n=S.notes.find(x=>x.id===modal.id);n.text=tx;n.type=modal.ty;n.u=Date.now();touch()}else addNote(modal.ty,tx,modal.ref);closeModal();toast('Enregistré dans le carnet');if(!sess)render()}
  else if(a==='wask'){const out=$('#wout');const k=modal.k;askClaude($('#wq').value.trim(),ctxFor(k),out).then(txt=>{if(txt&&modal&&modal.k===k)$('#wsave').innerHTML='<div class="acts"><button class="btn" data-act="wkeep">Garder dans le carnet</button></div>';if(txt)modal.ans=txt})}
  else if(a==='wkeep'){addNote('astuce','Q : '+$('#wq').value.trim()+'\n\n'+modal.ans,modal.k);$('#wsave').innerHTML='<p class="muted">Gardé dans le carnet.</p>'}
  else if(a==='ask'){const q=$('#askq').value.trim();if(!q){$('#askq').focus();return}askClaude(q,'',$('#askout')).then(txt=>{if(txt){lastAsk={q,txt};$('#asksave').innerHTML='<div class="acts"><button class="btn" data-act="askkeep">Garder dans le carnet</button></div>'}})}
  else if(a==='askkeep'){addNote('question','Q : '+lastAsk.q+'\n\n'+lastAsk.txt);const n=S.notes[0];n.done=true;touch();render()}
  else if(a==='ntype'){noteType=b.dataset.v;document.querySelectorAll('[data-act=ntype]').forEach(c=>c.setAttribute('aria-pressed',c.dataset.v===noteType))}
  else if(a==='nadd'){const tx=$('#ntext').value.trim();if(!tx){$('#ntext').focus();return}addNote(noteType,tx);render()}
  else if(a==='nf'){NF.f=b.dataset.v;render()}
  else if(a==='ndone'){const n=S.notes.find(x=>x.id===b.dataset.id);n.done=!n.done;n.u=Date.now();touch();render()}
  else if(a==='nedit')openNote(null,b.dataset.id);
  else if(a==='ndel'){const n=S.notes.find(x=>x.id===b.dataset.id);n.del=true;n.u=Date.now();touch();render();toast('Entrée supprimée',()=>{n.del=false;n.u=Date.now();touch();render()})}
  else if(a==='nask'){const n=S.notes.find(x=>x.id===b.dataset.id);$('#mbox').innerHTML=`<h2>Demander à Claude</h2><p class="tx" style="white-space:pre-wrap">${esc(n.text)}</p><div class="ans" id="nout"></div><div class="acts" style="margin-top:12px"><button class="btn" data-act="mclose">Fermer</button></div>`;modal={kind:'nask'};$('#modal').classList.add('on');askClaude(n.text,n.ref?ctxFor(n.ref):'',$('#nout')).then(txt=>{if(txt){n.text+='\n\nRéponse de Claude : '+txt;n.done=true;n.u=Date.now();touch();if(!sess)render()}})}
  else if(a==='ncopy'){const txt=S.notes.filter(n=>!n.del).map(n=>`[${n.type}] ${n.ref&&ITEMS[n.ref]?itemLine(n.ref)+'\n':''}${n.text}`).join('\n\n');navigator.clipboard?.writeText(txt).then(()=>toast('Carnet copié')).catch(()=>toast('Copie impossible ici'))}
  else if(a==='bkcopy'){const code='TOEIC1:'+btoa(unescape(encodeURIComponent(JSON.stringify(S))));navigator.clipboard?.writeText(code).then(()=>toast('Sauvegarde copiée')).catch(()=>{$('#bkin').value=code;$('#bkin').select();toast('Copie bloquée : sélectionne le texte et copie-le')})}
  else if(a==='bkload'){const v=$('#bkin').value.trim();try{const o=JSON.parse(decodeURIComponent(escape(atob(v.replace(/^TOEIC1:/,'')))));S=merge(S,Object.assign(blank(),o));touch();render();toast('Progression restaurée')}catch(e){toast('Sauvegarde illisible : colle le texte en entier')}}
  else if(a==='undo'){if(toastUndo)toastUndo();$('#toast').classList.remove('on')}
});
let lastAsk=null;
document.addEventListener('change',e=>{const s=e.target.dataset?.set;if(s){setSetting(s,e.target.checked);if(route==='accueil'||route==='pratiquer')render()}});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){lastSearch=e.target.value;const r=$('#sres'),c=$('#tcards');r.innerHTML=lastSearch.trim()?searchHtml(lastSearch):'';c.hidden=!!lastSearch.trim()}
  if(e.target.id==='nsearch'){NF.q=e.target.value;const pos=e.target.selectionStart;render();const i=$('#nsearch');if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(x){}}}
});
document.addEventListener('submit',e=>{const f=e.target.closest('form[data-form]');if(!f)return;e.preventDefault();submitForm(f.dataset.form)});
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&modal){closeModal();return}
  if(!sess||modal)return;const inInput=e.target.matches('input,textarea');
  const t=sess.tasks[sess.i];if(!t)return;
  if(sess.answered&&e.key==='Enter'&&!e.target.matches('button')){e.preventDefault();next();return}
  if(inInput)return;
  if(!sess.answered&&t.m==='gstep'&&sess.gs<2&&/^[1-4]$/.test(e.key)){const bs=[...document.querySelectorAll('#gst .gsopts:not([data-done]) .opt')];if(bs[+e.key-1])gsPick(bs[+e.key-1]);return}
  if(!sess.answered&&/^[1-4]$/.test(e.key)&&document.querySelector('#sess .opts.final .opt')){chooseOpt(+e.key-1);return}
  if((e.key===' '||e.key==='Enter')&&!sess.answered&&document.querySelector('[data-act=reveal]')){e.preventDefault();reveal();return}
  if(sess.revealed&&/^[1-3]$/.test(e.key)){gradeFlash(['ko','mid','ok'][+e.key-1]);return}
  if(e.key==='Enter'&&t.m==='intro'&&!e.target.matches('button')){next()}
});
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
window.addEventListener('pagehide',()=>{save();if(ref&&pushT){clearTimeout(pushT);push()}});
render();
initSync();
if(STANDALONE&&'serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
