(function(){
'use strict';
if(window.__ZF_V41_UPGRADE)return;window.__ZF_V41_UPGRADE=true;
const DAY=86400000;
const UKEY='zfoot-v41-upgrade:';
const TSDB='https://www.thesportsdb.com/api/v1/json/3';
const OPEN='https://api.openligadb.de';
const SM_BASE=String(window.ZFOOT_SPORTMONKS_BASE||'https://api.sportmonks.com/v3/football');
const SM_TOKEN=String(window.ZFOOT_SPORTMONKS_TOKEN||'').trim();
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(fc|cf|afc|sc|club|football club)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim()}
function esc(s){return typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function read(k,ttl){try{const x=JSON.parse(localStorage.getItem(UKEY+k)||'null');if(!x)return null;if(ttl&&Date.now()-x.t>ttl)return null;return x.v}catch(_){return null}}
function write(k,v){try{localStorage.setItem(UKEY+k,JSON.stringify({t:Date.now(),v}))}catch(_){}return v}
async function get(url,ttl=6*60*60*1000){const k=encodeURIComponent(url),hit=read('http:'+k,ttl);if(hit)return hit;const ctl=typeof AbortController==='function'?new AbortController():null;const timer=ctl?setTimeout(()=>ctl.abort(),8000):0;try{const r=await fetch(url,{headers:{Accept:'application/json'},signal:ctl?.signal});if(!r.ok)throw new Error('HTTP '+r.status);return write('http:'+k,await r.json())}finally{if(timer)clearTimeout(timer)}}
async function sm(path,params={}){if(!SM_TOKEN)throw new Error('Sportmonks token absent');const u=new URL(SM_BASE+path);u.searchParams.set('api_token',SM_TOKEN);Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!==null&&v!=='')u.searchParams.set(k,v)});return get(u.toString(),2*60*60*1000)}
function mapSMFixture(f){const ps=f.participants||[],h=ps.find(p=>p.meta?.location==='home')||ps[0],a=ps.find(p=>p.meta?.location==='away')||ps[1],sc=f.scores||[];const hs=Number(sc.find(x=>String(x.participant_id)===String(h?.id)&&String(x.description||'').toLowerCase().includes('current'))?.score?.goals??sc.find(x=>String(x.participant_id)===String(h?.id))?.score?.goals),as=Number(sc.find(x=>String(x.participant_id)===String(a?.id)&&String(x.description||'').toLowerCase().includes('current'))?.score?.goals??sc.find(x=>String(x.participant_id)===String(a?.id))?.score?.goals);return {fixture:{id:'sm-'+f.id,date:f.starting_at,status:{short:f.state?.state||'NS',long:f.state?.name||''}},league:{id:f.league?.id,name:f.league?.name||'Football',country:f.league?.country?.name||'',logo:f.league?.image_path||''},teams:{home:{id:h?.id,name:h?.name||'Équipe',logo:h?.image_path||''},away:{id:a?.id,name:a?.name||'Équipe',logo:a?.image_path||''}},goals:{home:Number.isFinite(hs)?hs:null,away:Number.isFinite(as)?as:null},__source:'Sportmonks'};}
async function liveSportmonks(){if(!SM_TOKEN)return[];try{const d=await sm('/livescores/inplay',{include:'participants;scores;league;state'});return (d.data||[]).map(mapSMFixture).filter(x=>x.teams.home.name&&x.teams.away.name)}catch(_){return[]}}
window.ZFootSources=window.ZFootSources||{};
window.ZFootSources.upgrade={get,sm,liveSportmonks};

function imageFallbacks(){document.querySelectorAll('img').forEach(img=>{if(img.dataset.zfFallback)return;img.dataset.zfFallback='1';img.addEventListener('error',()=>{img.style.visibility='hidden';img.parentElement?.classList.add('zf-img-missing')},{once:true})})}
const style=document.createElement('style');style.textContent=`
.zf-img-missing{display:grid!important;place-items:center;background:var(--panel-3,#17191f);border-radius:10px}.zf-img-missing:after{content:'⚽';font-size:16px;opacity:.35}.standing-actions{margin-left:auto!important;display:flex!important;justify-content:flex-end!important;align-items:center!important;gap:8px!important}.standings-shell .card-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important}.zf-search-field{position:relative;display:block;min-width:0}.zf-search-field>input{width:100%}.zf-suggestions{position:absolute;z-index:1200;left:0;right:0;top:calc(100% + 6px);background:var(--panel,#101217);border:1px solid var(--border,#2b2f38);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.35);overflow:hidden;max-height:310px;overflow-y:auto}.zf-suggestion{width:100%;border:0;background:transparent;color:inherit;text-align:left;display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer}.zf-suggestion:hover,.zf-suggestion:focus{background:var(--panel-3,#191c22);outline:none}.zf-suggestion img{width:32px;height:32px;object-fit:contain;flex:0 0 32px}.zf-suggestion-main{min-width:0;display:grid;gap:3px}.zf-suggestion-main b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.zf-suggestion-main small{font-size:10px;opacity:.55;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.zf-adn-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}.zf-adn-grid>div{padding:14px;border:1px solid var(--border);border-radius:14px;background:var(--panel-2);text-align:center}.zf-adn-grid b{font-size:22px}.zf-adn-grid small{display:block;font-size:10px;opacity:.58;margin-top:4px}.zf-adn-form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px}.news-card,.news-v18-grid,.news-row,.home-news-item{min-width:0}.news-row .news-body{min-width:0}.news-row .news-body b,.home-news-item b{display:block;overflow-wrap:anywhere}.news-thumb img,.home-news-thumb img{width:100%;height:100%;object-fit:cover;display:block}@media(max-width:700px){.zf-adn-grid{grid-template-columns:repeat(2,1fr)}.zf-adn-form{grid-template-columns:1fr}.zf-suggestions{max-height:260px}.standings-shell .card-head{align-items:flex-start!important}.standing-actions{width:auto!important;margin-left:auto!important}.news-row{align-items:flex-start!important}.news-row .news-body{flex:1}}
`;document.head.appendChild(style);

function addAutocomplete(input,kind,onPick){
 if(!input||input.dataset.zfSuggest)return;input.dataset.zfSuggest='1';const wrap=input.parentElement?.classList.contains('zf-search-field')?input.parentElement:input.parentElement; if(!wrap)return;
 if(!wrap.classList.contains('zf-search-field')){wrap.classList.add('zf-search-field');}
 const box=document.createElement('div');box.className='zf-suggestions';box.hidden=true;wrap.appendChild(box);let timer=0,token=0;
 async function search(q){const t=++token;clearTimeout(timer);if(q.trim().length<2){box.hidden=true;return}timer=setTimeout(async()=>{let rows=[];try{const [ts,smr]=await Promise.allSettled([get(`${TSDB}/searchteams.php?t=${encodeURIComponent(q)}`,7*DAY),SM_TOKEN?sm('/teams/search/'+encodeURIComponent(q),{}):Promise.reject()]);(ts.value?.teams||[]).slice(0,5).forEach(x=>rows.push({name:x.strTeam||q,sub:[x.strCountry,x.strLeague].filter(Boolean).join(' · '),logo:x.strBadge||x.strLogo||'',id:x.idTeam,type:'club'}));(smr.value?.data||[]).slice(0,5).forEach(x=>{if(!rows.some(r=>norm(r.name)===norm(x.name)))rows.push({name:x.name||q,sub:x.country?.name||'',logo:x.image_path||'',id:x.id,type:'club'})})}catch(_){}
 if(!rows.length&&window.ZFootAPI?.hasKey?.()){try{const d=await window.ZFootAPI.request('/teams',{search:q});(d.response||[]).slice(0,6).forEach(v=>{const x=v.team||v;rows.push({name:x.name||q,sub:x.country||'',logo:x.logo||'',id:x.id,type:'club'})})}catch(_){} }
 if(t!==token)return;box.innerHTML=rows.slice(0,8).map((r,i)=>`<button class="zf-suggestion" type="button" data-zf-suggest-index="${i}">${r.logo?`<img src="${esc(r.logo)}" alt="">`:''}<span class="zf-suggestion-main"><b>${esc(r.name)}</b><small>${esc(r.sub||'Club / équipe')}</small></span></button>`).join('');box.hidden=!rows.length;box._rows=rows;
 },120)}
 input.addEventListener('input',()=>search(input.value));input.addEventListener('focus',()=>{if(input.value.length>=2)search(input.value)});box.addEventListener('click',e=>{const b=e.target.closest('.zf-suggestion');if(!b)return;const r=box._rows?.[Number(b.dataset.zfSuggestIndex)];if(!r)return;input.value=r.name;box.hidden=true;onPick?.(r)});document.addEventListener('click',e=>{if(!wrap.contains(e.target))box.hidden=true});
}
function wirePredictionComparatorSearch(){
 const ids=['zf45-a','zf45-b','comp-a','comp-b','sim-a','sim-b'];ids.forEach(id=>addAutocomplete(document.getElementById(id),'club'));
}

function adnPage(){return `<div class="page-head"><div><h1>ADN des équipes</h1><p>Profil statistique réel construit à partir des matchs, forme, buts, tirs et données disponibles.</p></div></div><div class="card c-12"><div class="zf-adn-form"><div class="zf-search-field"><input id="zf-adn-search" autocomplete="off" placeholder="Rechercher un club ou une sélection…"></div><button class="primary-btn" id="zf-adn-run" type="button">Analyser</button></div><div id="zf-adn-result"><div class="empty-hint">Recherche une équipe pour construire son ADN.</div></div></div>`}
async function runAdn(){const root=document.getElementById('zf-adn-result'),q=document.getElementById('zf-adn-search')?.value.trim();if(!q){root.innerHTML='<div class="empty-hint">Entre une équipe.</div>';return}root.innerHTML='<div class="ai-loading"><span></span> Construction de l’ADN avec les sources disponibles…</div>';try{const team=await (window.ZF45?.resolveTeam?window.ZF45.resolveTeam(q,'club'):null);if(!team)throw new Error('Équipe introuvable.');const i=await window.ZF45.collect(team);const f=i.form||[];const wins=f.filter(x=>x.result==='W').length,draws=f.filter(x=>x.result==='D').length,losses=f.filter(x=>x.result==='L').length;root.innerHTML=`<div class="zf45-heroes"><div><img src="${esc(team.logo||'')}" loading="lazy"><b>${esc(team.name)}</b><small>${esc(team.country||'')}</small></div></div><div class="zf-adn-grid"><div><b>${wins}</b><small>Victoires</small></div><div><b>${draws}</b><small>Nuls</small></div><div><b>${losses}</b><small>Défaites</small></div><div><b>${Number(i.stats?.avgGF||0).toFixed(2)}</b><small>Buts / match</small></div><div><b>${Number(i.stats?.avgGA||0).toFixed(2)}</b><small>Buts encaissés</small></div><div><b>${Number(i.stats?.shots||0).toFixed(1)}</b><small>Tirs / match</small></div><div><b>${Number(i.stats?.shotsOn||0).toFixed(1)}</b><small>Tirs cadrés</small></div><div><b>${f.length}</b><small>Matchs analysés</small></div></div><div class="zf45-sources"><div><b>Sources utilisées</b><small>${Object.entries(i.dataSources||{}).map(([k,v])=>esc(k)+' × '+v).join(' · ')||'Cache local'}</small></div></div>`}catch(e){root.innerHTML=`<div class="ai-error">${esc(e.message||'Analyse impossible.')}</div>`}}

function installPages(){if(typeof PAGES!=='undefined'){PAGES['adn-equipes']=adnPage;PAGES['predictions']=()=>pagePred45();PAGES['comparateur']=()=>pageComparator45();try{delete PAGES.performances}catch(_){} }}
function removePerformance(){document.querySelectorAll('[data-page="performances"],a[href*="performances"]').forEach(x=>x.remove())}
function bindUpgradePage(){wirePredictionComparatorSearch();const a=document.getElementById('zf-adn-search');if(a)addAutocomplete(a,'club');document.getElementById('zf-adn-run')?.addEventListener('click',runAdn);a?.addEventListener('keydown',e=>{if(e.key==='Enter')runAdn()})}
const oldSet=window.setActivePage||setActivePage;
window.setActivePage=function(name){oldSet(name);setTimeout(()=>{bindUpgradePage();imageFallbacks()},0)};
try{installPages()}catch(_){}
setTimeout(()=>{bindUpgradePage();imageFallbacks();removePerformance()},0);
new MutationObserver(removePerformance).observe(document.body,{subtree:true,childList:true});
new MutationObserver(()=>{bindUpgradePage();imageFallbacks()}).observe(document.body,{subtree:true,childList:true});

async function refreshChallengeMulti(date){
 const sources=[];
 try{const d=await get(`${TSDB}/eventsday.php?d=${date}&s=Soccer`,2*60*60*1000);(d.events||[]).forEach(e=>sources.push({fixture:{id:`tsdb-${e.idEvent}`,date:`${e.dateEvent||date}T${e.strTime||'00:00:00'}Z`,status:{short:e.strStatus||'NS'}},league:{id:e.idLeague,name:e.strLeague||'Football',country:e.strCountry||''},teams:{home:{id:e.idHomeTeam,name:e.strHomeTeam,logo:e.strHomeTeamBadge||''},away:{id:e.idAwayTeam,name:e.strAwayTeam,logo:e.strAwayTeamBadge||''}},goals:{home:e.intHomeScore==null?null:Number(e.intHomeScore),away:e.intAwayScore==null?null:Number(e.intAwayScore)},__source:'TheSportsDB'}))}catch(_){ }
 if(!sources.length){
  try{
   const d=await get(`${OPEN}/getmatchdata/bl1/${new Date(date).getFullYear()}`,12*60*60*1000);
   const rows=(Array.isArray(d)?d:[]).filter(x=>String(x.matchDateTime||'').slice(0,10)===date);
   rows.forEach(x=>{
    const r=x.matchResults?.find(v=>v.resultTypeID===2)||x.matchResults?.[0]||{};
    sources.push({fixture:{id:`ol-${x.matchID}`,date:x.matchDateTime,status:{short:x.matchIsFinished?'FT':'NS'}},league:{name:x.leagueName||'Bundesliga'},teams:{home:{id:x.team1?.teamId,name:x.team1?.teamName,logo:x.team1?.teamIconUrl||''},away:{id:x.team2?.teamId,name:x.team2?.teamName,logo:x.team2?.teamIconUrl||''}},goals:{home:x.matchIsFinished?Number(r.pointsTeam1):null,away:x.matchIsFinished?Number(r.pointsTeam2):null},__source:'OpenLigaDB'});
   });
  }catch(_){}
 }
 if(!sources.length&&SM_TOKEN){try{const d=await sm('/fixtures/date/'+date,{include:'participants;scores;league;state'});(d.data||[]).forEach(f=>sources.push(mapSMFixture(f)))}catch(_){}}
 if(!sources.length&&window.ZFootAPI?.hasKey?.()){try{const d=await window.ZFootAPI.fixtures(date);sources.push(...(d.response||[]).map(x=>({...x,__source:'API-Football'})))}catch(_){}}
 const ded=[];const seen=new Set();sources.forEach(m=>{const k=norm(m.teams?.home?.name)+'|'+norm(m.teams?.away?.name)+'|'+String(m.fixture?.date||'').slice(0,10);if(!seen.has(k)&&m.teams?.home?.name&&m.teams?.away?.name){seen.add(k);ded.push(m)}});write('challenge:'+date,ded);try{cacheWrite(`zfoot-calendar-${date}`,ded)}catch(_){}return ded}
window.ZFootSources.challenge=refreshChallengeMulti;
window.ZFootSources.refreshStandingsFree=async function(){return[]};
const prevSet=window.setActivePage;
if(typeof prevSet==='function'&&!prevSet.__zfUpgrade){
  const wrapped=function(name){
    const r=prevSet(name);
    if(name==='challenge'){
      const date=new Date().toISOString().slice(0,10);
      refreshChallengeMulti(date).then(rows=>{try{ZF_CALENDAR_MATCHES=rows}catch(_){};if(document.getElementById('challenge-list')){prevSet('challenge');setTimeout(bindUpgradePage,0)}}).catch(()=>{});
    }
    return r;
  };
  wrapped.__zfUpgrade=true;window.setActivePage=wrapped;
}


window.addEventListener('load',()=>{imageFallbacks();});
})();
