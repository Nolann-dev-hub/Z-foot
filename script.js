const API_FOOTBALL_BASE = 'https://v3.football.api-sports.io';


const API_FOOTBALL_KEY = (() => {

  const CODE_KEY = (typeof window !== 'undefined' && (window.ZFOOT_API_KEY || window.ZFootAPI_KEY)) ? String(window.ZFOOT_API_KEY || window.ZFootAPI_KEY).trim() : '';
  try { return CODE_KEY || localStorage.getItem('zfoot-api-key') || ''; } catch(_) { return CODE_KEY; }
})();

const COUNTRY_MAP = {
  "France": "France",
  "Espagne": "Spain",
  "Angleterre": "England",
  "Allemagne": "Germany",
  "Italie": "Italy",
  "Portugal": "Portugal",
  "Belgique": "Belgium",
  "Pays-Bas": "Netherlands",
  "Suisse": "Switzerland",
  "Autriche": "Austria",
  "Danemark": "Denmark",
  "Suède": "Sweden",
  "Norvège": "Norway",
  "Finlande": "Finland",
  "Pologne": "Poland",
  "Croatie": "Croatia",
  "Serbie": "Serbia",
  "Maroc": "Morocco",
  "Algérie": "Algeria",
  "Tunisie": "Tunisia",
  "Sénégal": "Senegal",
  "Cameroun": "Cameroon",
  "Nigeria": "Nigeria",
  "Brésil": "Brazil",
  "Argentine": "Argentina",
  "Uruguay": "Uruguay",
  "Colombie": "Colombia",
  "Mexique": "Mexico",
  "États-Unis": "USA",
  "Canada": "Canada",
  "Japon": "Japan",
  "Corée du Sud": "South Korea",
  "Australie": "Australia",
  "Chine": "China",
  "Turquie": "Turkey",
  "Ukraine": "Ukraine",
  "Grèce": "Greece",
  "République tchèque": "Czech Republic",
  "Hongrie": "Hungary",
  "Roumanie": "Romania"
};

const ZF_API_BUDGET_LIMIT = 999999;
const ZF_API_LIVE_TTL = 5 * 60 * 1000;
const ZF_API_DEFAULT_TTL = 30 * 60 * 1000;
const ZF_API_INFLIGHT = new Map();
const ZF_MEMORY_CACHE = new Map();
function zfTimeout(ms){ try{ if(window.AbortSignal?.timeout) return AbortSignal.timeout(ms); const c=new AbortController(); setTimeout(()=>c.abort(),ms); return c.signal; }catch(_){ return undefined; } }
function zfApiBudget(){
  const day=new Date().toISOString().slice(0,10), key='zfoot-api-budget:'+day;
  try{return {key,data:JSON.parse(localStorage.getItem(key)||'{"used":0}')};}catch(_){return {key,data:{used:0}};}
}
const API_FOOTBALL = {
  key: API_FOOTBALL_KEY,
  base: API_FOOTBALL_BASE,
  async request(endpoint, params = {}) {
    if (!this.key) throw new Error('Clé API-Football absente. Configure-la avec window.ZFootAPI.setKey("...") pour le test local.');
    const url = new URL(API_FOOTBALL_BASE + endpoint);
    Object.entries(params).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v); });
    const isLive=endpoint==='/fixtures' && params.live==='all';
    const cacheable=!['/fixtures/events','/fixtures/lineups','/fixtures/statistics'].includes(endpoint);
    const ttl=isLive?ZF_API_LIVE_TTL:ZF_API_DEFAULT_TTL;
    const cacheKey='zfoot-api-cache:'+url.toString();
    if(cacheable){
      const mem=ZF_MEMORY_CACHE.get(cacheKey);
      if(mem&&Date.now()-mem.savedAt<ttl)return mem.data;
      try{const c=JSON.parse(localStorage.getItem(cacheKey)||'null');if(c&&Date.now()-c.savedAt<ttl){ZF_MEMORY_CACHE.set(cacheKey,c);return c.data;}}catch(_){}
    }
    if(ZF_API_INFLIGHT.has(cacheKey)) return ZF_API_INFLIGHT.get(cacheKey);
    const promise=(async()=>{
      const budget=zfApiBudget();
      if(Number(budget.data.used||0)>=ZF_API_BUDGET_LIMIT) throw new Error('API-Football quota atteint — les sources de secours Z-Foot prennent le relais.');
      let response;
      try{
        response=await fetch(url,{headers:{'x-apisports-key':this.key,'Accept':'application/json'},signal:zfTimeout(12000)});
      }catch(err){
        try{const stale=JSON.parse(localStorage.getItem(cacheKey)||'null');if(stale?.data)return stale.data;}catch(_){}
        throw new Error('API-Football indisponible : '+(err?.message||'réseau'));
      }
      if(!response.ok){
        try{const stale=JSON.parse(localStorage.getItem(cacheKey)||'null');if(stale?.data)return stale.data;}catch(_){}
        throw new Error(`API-Football HTTP ${response.status}`);
      }
      const data=await response.json();
      if(data.errors&&Object.keys(data.errors).length) throw new Error(Object.values(data.errors).join(', '));
      budget.data.used=Number(budget.data.used||0)+1; try{localStorage.setItem(budget.key,JSON.stringify(budget.data));}catch(_){}
      if(cacheable){const entry={savedAt:Date.now(),data};ZF_MEMORY_CACHE.set(cacheKey,entry);try{localStorage.setItem(cacheKey,JSON.stringify(entry))}catch(_) {}}
      return data;
    })();
    ZF_API_INFLIGHT.set(cacheKey,promise);
    try{return await promise;}finally{ZF_API_INFLIGHT.delete(cacheKey);}
  },
  live() { return this.request('/fixtures', { live: 'all' }); },
  fixtures(date) { return this.request('/fixtures', { date }); },
  fixture(id) { return this.request('/fixtures', { id }); },
  events(fixtureId) { return this.request('/fixtures/events', { fixture: fixtureId }); },
  lineups(fixtureId) { return this.request('/fixtures/lineups', { fixture: fixtureId }); },
  statistics(fixtureId) { return this.request('/fixtures/statistics', { fixture: fixtureId }); },
  teams(search) { return this.request('/teams', { search }); },
  players(team, season) { return this.request('/players', { team, season }); },
  leagues() { return this.request('/leagues'); },
  standings(league, season) { return this.request('/standings', { league, season }); },
  injuries(team, season) { return this.request('/injuries', { team, season }); },
  squad(team) { return this.request('/players/squads', { team }); },
  headToHead(h2h) { return this.request('/fixtures/headtohead', { h2h }); },
};

window.ZFootAPI = API_FOOTBALL;
window.ZFootAPI.setKey = key => { try { localStorage.setItem('zfoot-api-key', String(key||'').trim()); location.reload(); } catch(_){} };
window.ZFootAPI.hasKey = () => Boolean(API_FOOTBALL.key);








let NEWS = [];
let NEWS_LOADING = false;
let NEWS_LAST_UPDATE = 0;
const NEWS_CACHE_KEY = 'zfoot-news-cache-v1';
const NEWS_REFRESH_MS = 30 * 60 * 1000;
const NEWS_PROXY = 'https://api.rss2json.com/v1/api.json';

const OFFICIAL_NEWS_SOURCES = [
  {club:'PSG', query:'site:psg.fr PSG', domain:'psg.fr'},
  {club:'Monaco', query:'site:asmonaco.com Monaco', domain:'asmonaco.com'},
  {club:'Lyon', query:'site:ol.fr Olympique Lyonnais', domain:'ol.fr'},
  {club:'Nice', query:'site:ogcnice.com OGC Nice', domain:'ogcnice.com'},
  {club:'Marseille', query:'site:om.fr Olympique Marseille', domain:'om.fr'},
  {club:'Real Madrid', query:'site:realmadrid.com Real Madrid', domain:'realmadrid.com'},
  {club:'Barcelona', query:'site:fcbarcelona.com Barcelona', domain:'fcbarcelona.com'},
  {club:'Sevilla', query:'site:sevillafc.es Sevilla FC', domain:'sevillafc.es'},
  {club:'Atlético', query:'site:atleticodemadrid.com Atletico Madrid', domain:'atleticodemadrid.com'},
  {club:'Liverpool', query:'site:liverpoolfc.com Liverpool FC', domain:'liverpoolfc.com'},
  {club:'Tottenham', query:'site:tottenhamhotspur.com Tottenham Hotspur', domain:'tottenhamhotspur.com'},
  {club:'Arsenal', query:'site:arsenal.com Arsenal FC', domain:'arsenal.com'},
  {club:'Chelsea', query:'site:chelseafc.com Chelsea FC', domain:'chelseafc.com'},
  {club:'Juventus', query:'site:juventus.com Juventus', domain:'juventus.com'},
  {club:'AC Milan', query:'site:acmilan.com AC Milan', domain:'acmilan.com'},
];

function escapeHTML(value=''){
  return String(value).replace(/[&<>\"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#039;'}[ch]));
}
// Global fallback used by several rendering helpers below that expect a short
// "esc" alias. Any block that declares its own local `esc` still takes
// priority (normal JS scoping) — this only fills in the gaps where no local
// one exists, which previously threw "esc is not defined" and silently broke
// live predictions, quizzes, search suggestions and news cards.
function esc(value){ return escapeHTML(String(value??'')); }


function safeNewsURL(value){
  try{
    const u = new URL(value);
    return u.protocol === 'https:' ? u.href : '';
  }catch(_){ return ''; }
}

function formatNewsTime(dateValue){
  const d = new Date(dateValue);
  if(Number.isNaN(d.getTime())) return 'Date inconnue';
  const diff = Math.max(0, Date.now() - d.getTime());
  const min = Math.floor(diff / 60000);
  if(min < 1) return 'À l’instant';
  if(min < 60) return `Il y a ${min} min`;
  const h = Math.floor(min / 60);
  if(h < 24) return `Il y a ${h} h`;
  const days = Math.floor(h / 24);
  if(days < 7) return `Il y a ${days} j`;
  return d.toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'});
}

function getFavoriteNames(){
  const raw = window.__ZF_STORAGE?.favorites;
  if(!Array.isArray(raw)) return [];
  return raw.map(v => typeof v === 'string' ? v.toLowerCase() : String(v?.name || v?.club || '').toLowerCase()).filter(Boolean);
}

function sourceMatchesFavorites(source){
  const favorites = getFavoriteNames();
  if(!favorites.length) return true;
  return favorites.some(f => f === source.club.toLowerCase() || f.includes(source.club.toLowerCase()) || source.club.toLowerCase().includes(f));
}

function buildGoogleNewsRSS(source){
  const q = encodeURIComponent(source.query);
  return `https://news.google.com/rss/search?q=${q}&hl=fr&gl=FR&ceid=FR:fr`;
}

async function fetchOfficialNewsSource(source){
  const rss = buildGoogleNewsRSS(source);
  const endpoint = `${NEWS_PROXY}?rss_url=${encodeURIComponent(rss)}`;
  const response = await fetch(endpoint,{headers:{Accept:'application/json'}});
  if(!response.ok) throw new Error(`News HTTP ${response.status}`);
  const data = await response.json();
  if(data.status !== 'ok' || !Array.isArray(data.items)) throw new Error(data.message || 'Flux indisponible');

  return data.items.map(item => {
    const url = safeNewsURL(item.link || '');
    if(!url) return null;
    const thumb = safeNewsURL(item.thumbnail || item.enclosure?.link || '');
    return {
      id: item.guid || item.link,
      club: source.club,
      icon: 'OFF',
      tag: 'Officiel',
      title: item.title || 'Actualité sans titre',
      time: formatNewsTime(item.pubDate),
      publishedAt: item.pubDate || '',
      url,
      image: thumb,
      source: source.domain,
      officialDomain: source.domain
    };
  }).filter(Boolean);
}

function dedupeNews(items){
  const seen = new Set();
  return items.filter(item => {
    const key = (item.url || item.title).toLowerCase().trim();
    if(seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a,b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)).slice(0,40);
}

function saveNewsCache(){
  try{
    localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify({savedAt:Date.now(),items:NEWS.slice(0,40)}));
  }catch(_){}
}

function loadNewsCache(){
  try{
    const cache = JSON.parse(localStorage.getItem(NEWS_CACHE_KEY) || 'null');
    if(cache?.items?.length){
      NEWS = cache.items;
      NEWS_LAST_UPDATE = Number(cache.savedAt || 0);
      return true;
    }
  }catch(_){}
  return false;
}

async function refreshNews(force=false){
  if(NEWS_LOADING) return NEWS;
  if(!force && NEWS.length && Date.now()-NEWS_LAST_UPDATE < NEWS_REFRESH_MS) return NEWS;

  NEWS_LOADING = true;
  if(!NEWS.length) loadNewsCache();
  updateNewsUI(true);

  try{
    const sources = OFFICIAL_NEWS_SOURCES.filter(sourceMatchesFavorites);
    const batches = [];
    for(let i=0;i<sources.length;i+=5){
      batches.push(sources.slice(i,i+5));
    }
    const all = [];
    for(const batch of batches){
      const results = await Promise.allSettled(batch.map(fetchOfficialNewsSource));
      results.forEach(r => { if(r.status === 'fulfilled') all.push(...r.value); });
    }

    const cleaned = dedupeNews(all);
    if(cleaned.length){
      const previousIds=new Set((NEWS||[]).slice(0,20).map(n=>String(n.url||n.title)));
      NEWS = cleaned;
      NEWS_LAST_UPDATE = Date.now();
      saveNewsCache();
      cleaned.slice(0,10).filter(n=>!previousIds.has(String(n.url||n.title))).forEach(n=>{
        zfPush('Z-Foot · Actualité',n.title,'news-'+String(n.url||n.title));
      });
    }
  }catch(error){
    console.warn('Z-Foot actualités:', error);
  }finally{
    NEWS_LOADING = false;
    updateNewsUI(false);
  }
  return NEWS;
}

function renderNewsThumb(n){
  if(n.image){
    return `<div class="news-thumb news-thumb-img"><img src="${escapeHTML(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
  }
  return `<div class="news-thumb news-thumb-official">${escapeHTML(n.icon || 'OFF')}</div>`;
}

function renderNewsCard(compact){
  const items = NEWS.slice(0, compact ? 6 : 40);
  return `
  <div class="card ${compact?'c-2':'c-12'} news-card">
    <div class="card-head">
      <div class="card-title">ACTUALITÉS <em class="news-live-status ${NEWS_LOADING?'loading':''}">${NEWS_LOADING?'MISE À JOUR…':'SOURCES OFFICIELLES'}</em></div>
      <div class="news-actions"><span class="news-updated">${NEWS_LAST_UPDATE ? `Mis à jour ${formatNewsTime(NEWS_LAST_UPDATE)}` : 'Chargement…'}</span><button class="news-refresh" type="button" data-news-refresh>Actualiser</button></div>
    </div>
    ${items.length ? items.map((n,i)=>{
      const url = escapeHTML(n.url);
      return `<a class="news-row news-link" href="${url}" target="_blank" rel="noopener noreferrer" data-news-index="${i}">
        ${renderNewsThumb(n)}
        <div class="news-body"><b><span class="news-tag">${escapeHTML(n.tag)} · ${escapeHTML(n.club)}</span> ${escapeHTML(n.title)}</b><small>${escapeHTML(n.source)} · ${escapeHTML(n.time)} <span class="news-open">Ouvrir la source ↗</span></small></div>
      </a>`;
    }).join('') : `<div class="empty-hint news-empty">${NEWS_LOADING ? 'Recherche des dernières informations officielles…' : 'Aucune actualité officielle disponible pour le moment.'}</div>`}
  </div>`;
}

function updateNewsUI(loading=false){
  const content = document.getElementById('content');
  if(!content) return;
  const pageTitle = content.querySelector('.page-head h1');
  if(pageTitle && pageTitle.textContent.trim() === 'Actualités'){
    content.querySelector('.grid').innerHTML = renderNewsCard(false);
  }
}

function bindNewsActions(){
  document.body.addEventListener('click', e=>{
    const refresh = e.target.closest('[data-news-refresh]');
    if(refresh){
      e.preventDefault();
      refreshNews(true);
    }
  });
}

loadNewsCache();


const crest = () => '🛡️';

function renderEnDirectCard(compact){
  const matches=LIVE_STATE.items||[];
  if(!matches.length) return `<div class="card ${compact?'c-2':'c-12'}"><div class="card-head"><div class="card-title">EN DIRECT</div></div><div class="empty-hint">Aucun match en direct actuellement. Les données réelles apparaîtront automatiquement.</div></div>`;
  const groups={}; matches.forEach(m=>{const key=m.league?.name||'Compétition';(groups[key]??=[]).push(m);});
  return `<div class="card ${compact?'c-2':'c-12'}"><div class="card-head"><div class="card-title">EN DIRECT <em class="badge-live">${matches.length}</em></div>${compact?'<div class="tabset"><button class="active">Tous</button><button>Live</button></div>':''}</div>${Object.entries(groups).map(([name,list])=>`<div class="league-block"><div class="league-name">${escapeHTML(name)}</div>${list.map(m=>{const st=m.fixture?.status||{},min=displayLiveMinute(m),h=m.teams?.home||{},a=m.teams?.away||{};return `<div class="match-row"><div class="club"><span class="badge"><img src="${escapeHTML(h.logo||'')}" alt=""></span><span>${escapeHTML(h.name||'—')}</span></div><div class="sc">${m.goals?.home??0} - ${m.goals?.away??0}</div><div class="club" style="justify-content:flex-end;text-align:right"><span>${escapeHTML(a.name||'—')}</span><span class="badge"><img src="${escapeHTML(a.logo||'')}" alt=""></span></div><div class="time">${escapeHTML(min)}</div></div>`}).join('')}</div>`).join('')}</div>`;
}

function countryFlagEmoji(codeOrName){
  const raw=String(codeOrName||'').trim();
  const aliases={
    'france':'FR','fr':'FR','french':'FR','espagne':'ES','spain':'ES','es':'ES','angleterre':'GB','england':'GB','royaume-uni':'GB','uk':'GB','gb':'GB',
    'allemagne':'DE','germany':'DE','de':'DE','italie':'IT','italy':'IT','it':'IT','portugal':'PT','pt':'PT','bresil':'BR','brésil':'BR','brazil':'BR','br':'BR',
    'argentine':'AR','argentina':'AR','ar':'AR','belgique':'BE','belgium':'BE','be':'BE','pays-bas':'NL','netherlands':'NL','nl':'NL','suisse':'CH','switzerland':'CH','ch':'CH',
    'autriche':'AT','austria':'AT','at':'AT','turquie':'TR','turkey':'TR','tr':'TR','maroc':'MA','morocco':'MA','ma':'MA','algerie':'DZ','algérie':'DZ','dz':'DZ',
    'senegal':'SN','sénégal':'SN','sn':'SN','cote d\'ivoire':'CI','côte d\'ivoire':'CI','ivory coast':'CI','ci':'CI','cameroun':'CM','cameroon':'CM','cm':'CM',
    'etats-unis':'US','états-unis':'US','usa':'US','us':'US','canada':'CA','ca':'CA','mexique':'MX','mexico':'MX','mx':'MX','japon':'JP','japan':'JP','jp':'JP',
    'coree du sud':'KR','corée du sud':'KR','south korea':'KR','kr':'KR','chine':'CN','china':'CN','cn':'CN','australie':'AU','australia':'AU','au':'AU',
    'croatie':'HR','croatia':'HR','hr':'HR','pologne':'PL','poland':'PL','pl':'PL','ukraine':'UA','ua':'UA','ecosse':'GB-SCT','scotland':'GB-SCT',
    'irlande':'IE','ireland':'IE','ie':'IE','grece':'GR','grèce':'GR','greece':'GR','gr':'GR','danemark':'DK','denmark':'DK','dk':'DK',
    'suede':'SE','suède':'SE','sweden':'SE','se':'SE','norvege':'NO','norvège':'NO','norway':'NO','no':'NO','roumanie':'RO','romania':'RO','ro':'RO',
    'serbie':'RS','serbia':'RS','rs':'RS','colombie':'CO','colombia':'CO','co':'CO','chili':'CL','cl':'CL','uruguay':'UY','uy':'UY','equateur':'EC','équateur':'EC','ecuador':'EC','ec':'EC',
    'egypte':'EG','égypte':'EG','egypt':'EG','eg':'EG','tunisie':'TN','tunisia':'TN','tn':'TN','albanie':'AL','albania':'AL','al':'AL'
  };
  let code=raw.toUpperCase().replace(/[^A-Z]/g,'');
  if(code.length!==2) code=aliases[raw.toLowerCase()]||'';
  if(code.includes('-')) code=code.split('-')[0];
  if(code.length!==2)return '🏳️';
  return String.fromCodePoint(...[...code].map(ch=>127397+ch.charCodeAt(0)));
}
function favoriteVisual(f){
  if(f.type==='country') return `<span class="favorite-country-flag" role="img" aria-label="Drapeau de ${escapeHTML(f.name)}">${countryFlagEmoji(f.code||f.name)}</span>`;
  const logo=f.logo||f.searchLogo||'';
  return logo?`<img src="${escapeHTML(logo)}" alt="" loading="lazy" decoding="async">`:'<span>★</span>';
}

const FAVORITES_KEY = 'zfoot-my-clubs-v2';
let MY_FAVORITES = [];
try { MY_FAVORITES = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); } catch(_) { MY_FAVORITES = []; }

function saveMyFavorites(){
  const value=JSON.stringify(MY_FAVORITES);
  localStorage.setItem(FAVORITES_KEY,value);
  try{window.__ZF_STORAGE=window.__ZF_STORAGE||{};window.__ZF_STORAGE.favorites=MY_FAVORITES;}catch(_){}
}
function hydrateFavoriteLogosFromSearch(){
  try{
    if(!window.ZFootSearch?.findCached)return;
    let changed=false;
    MY_FAVORITES=MY_FAVORITES.map(f=>{
      if(f.type==='team'&&!f.logo){const hit=window.ZFootSearch.findCached(f.name,'club');if(hit?.image){changed=true;return {...f,logo:hit.image,searchLogo:hit.image};}}
      return f;
    });
    if(changed)saveMyFavorites();
  }catch(_){ }
}
function updateFavoriteCount(){ document.querySelectorAll('.badge-count').forEach(el=>el.textContent=String(MY_FAVORITES.length)); }
function favoriteExists(type,id){ return MY_FAVORITES.some(x=>x.type===type && String(x.id)===String(id)); }

function renderMesClubsCard(){
  const favs = MY_FAVORITES;
  return `<div class="card c-12 myclubs-card">
    <div class="card-head"><div class="card-title">MES CLUBS</div><span class="live-source">CLUBS OU PAYS</span></div>
    <div class="fav-add-row">
      <select id="fav-type"><option value="team">Club / sélection</option><option value="country">Pays</option></select>
      <input id="fav-search" type="search" placeholder="Rechercher un club ou un pays…" autocomplete="off">
      <button id="fav-add" class="primary-btn">Ajouter</button>
    </div>
    <div id="fav-status" class="fav-status">Ajoute tes clubs ou tes pays favoris. Ils sont conservés sur cet appareil.</div>
    <div class="favorite-grid" id="favorite-grid">
      ${favs.length ? favs.map(renderFavoriteItem).join('') : '<div class="empty-hint">Aucun favori pour le moment.</div>'}
    </div>
  </div>`;
}

function renderFavoriteItem(f){
  return `<div class="favorite-item" data-fav-type="${escapeHTML(f.type)}" data-fav-id="${escapeHTML(f.id)}">
    <div class="favorite-logo">${favoriteVisual(f)}</div>
    <div class="favorite-info"><b>${escapeHTML(f.name)}</b><small>${f.type==='country'?'Pays':'Club / sélection'}${f.country ? ' · '+escapeHTML(f.country) : ''}</small></div>
    <button class="fav-remove" data-fav-remove="1" aria-label="Retirer">×</button>
  </div>`;
}


const ZF_FAVORITE_SOURCE={
  base:'https://www.thesportsdb.com/api/v1/json/3',
  async json(path){
    const r=await fetch(this.base+path,{headers:{Accept:'application/json'}});
    if(!r.ok) throw new Error(`Source favoris HTTP ${r.status}`);
    return r.json();
  },
  async resolve(q,type){
    const key=`zfoot-fav-resolve-${type}-${q.toLowerCase()}`;
    const cached=cacheRead(key,30*24*60*60*1000);
    if(cached)return cached;

    if(type==='country'){
      try{
        const d=await this.json(`/all_countries.php`);
        const list=(d.countries||d.country||[]).filter(Boolean);
        const nq=q.toLowerCase();
        const exact=list.find(x=>String(x.name||x.strCountry||'').toLowerCase()===nq) || list.find(x=>String(x.name||x.strCountry||'').toLowerCase().includes(nq));
        if(exact){
          const name=exact.name||exact.strCountry||q;
          const code=String(exact.code||exact.strCountryCode||exact.strCode||'').toUpperCase();
          const f={type:'country',id:code||name.toLowerCase(),name,logo:'',flag:'',country:name,code,source:'thesportsdb'};
          cacheWrite(key,f);return f;
        }
      }catch(_){ }

      const cachedSearch=window.ZFootSearch?.findCached?.(q,'country');
      if(cachedSearch){const f={type:'country',id:String(cachedSearch.id||cachedSearch.name),name:cachedSearch.name||q,logo:'',flag:'',country:cachedSearch.name||q,code:cachedSearch.code||'',source:'search'};cacheWrite(key,f);return f;}
      throw new Error(`Aucun pays trouvé : ${q}`);
    }

    const cachedSearch=window.ZFootSearch?.findCached?.(q,'club');
    if(cachedSearch?.name){
      const f={type:'team',id:String(cachedSearch.id||cachedSearch.name),name:cachedSearch.name||q,logo:cachedSearch.image||cachedSearch.logo||'',searchLogo:cachedSearch.image||cachedSearch.logo||'',flag:'',country:cachedSearch.country||'',code:'',source:'search'};
      if(f.logo){cacheWrite(key,f);return f;}
    }
    const d=await this.json(`/searchteams.php?t=${encodeURIComponent(q)}`);
    const teams=Array.isArray(d.teams)?d.teams.filter(Boolean):[];
    if(!teams.length) throw new Error(`Aucun club trouvé : ${q}`);
    const nq=q.toLowerCase();
    const exact=teams.find(t=>String(t.strTeam||'').toLowerCase()===nq)||teams[0];
    const f={type:'team',id:String(exact.idTeam||exact.strTeam),name:exact.strTeam||q,logo:exact.strTeamBadge||exact.strTeamLogo||'',searchLogo:exact.strTeamBadge||exact.strTeamLogo||'',flag:'',country:exact.strCountry||'',code:exact.strCountryCode||'',source:'thesportsdb'};
    cacheWrite(key,f); return f;
  },
  async next(f){
    const d=await this.json(`/eventsnext.php?id=${encodeURIComponent(f.id)}`);
    return (Array.isArray(d.events)?d.events:[]).map(e=>({
      fixture:{id:`tsdb-${e.idEvent}`,date:`${e.dateEvent||''}T${e.strTime||'00:00:00'}Z`,status:{short:'NS',long:'À venir'}},
      league:{name:e.strLeague||'Football',country:e.strCountry||f.country||''},
      teams:{
        home:{id:e.idHomeTeam,name:e.strHomeTeam,logo:e.strHomeTeamBadge||''},
        away:{id:e.idAwayTeam,name:e.strAwayTeam,logo:e.strAwayTeamBadge||''}
      },
      goals:{home:e.intHomeScore==null?null:Number(e.intHomeScore),away:e.intAwayScore==null?null:Number(e.intAwayScore)},
      __source:''
    }));
  }
};

async function searchFavorite(){
  const type=document.getElementById('fav-type')?.value || 'team';
  const q=(document.getElementById('fav-search')?.value || '').trim();
  const status=document.getElementById('fav-status');
  if(!q){ if(status) status.textContent='Entre le nom d’un club ou d’un pays.'; return; }
  if(status) status.textContent='Recherche sans API-Football…';
  try{
    const f=await ZF_FAVORITE_SOURCE.resolve(q,type);
    if(!f) throw new Error(`Élément introuvable : ${q}`);
    if(favoriteExists(f.type,f.id)){ if(status) status.textContent='Cet élément est déjà dans tes favoris.'; return; }
    MY_FAVORITES.push(f); saveMyFavorites(); updateFavoriteCount();
    if(status) status.textContent=`${f.name} a été ajouté à tes favoris.`;
    const grid=document.getElementById('favorite-grid');
    if(grid){ grid.innerHTML=MY_FAVORITES.map(renderFavoriteItem).join(''); }
    refreshHome();
  }catch(err){ if(status) status.textContent=err.message || 'Impossible d’ajouter ce favori.'; }
}


function bindMesClubs(){
  document.getElementById('fav-add')?.addEventListener('click',searchFavorite);
  document.getElementById('fav-search')?.addEventListener('keydown',e=>{if(e.key==='Enter')searchFavorite();});
  document.getElementById('favorite-grid')?.addEventListener('click',e=>{
    const btn=e.target.closest('[data-fav-remove]');
    if(!btn) return;
    const item=btn.closest('.favorite-item');
    const type=item?.dataset.favType, id=item?.dataset.favId;
    MY_FAVORITES=MY_FAVORITES.filter(x=>!(x.type===type && String(x.id)===String(id)));
    saveMyFavorites(); updateFavoriteCount();
    const grid=document.getElementById('favorite-grid');
    if(grid) grid.innerHTML=MY_FAVORITES.length ? MY_FAVORITES.map(renderFavoriteItem).join('') : '<div class="empty-hint">Aucun favori pour le moment.</div>';
  });
}





const STANDINGS_CACHE_KEY='zfoot-standings-v2';
const STANDINGS_REFRESH_MS=60*60*1000;
let STANDINGS_STATE={items:[],updatedAt:0,loading:false,error:'',cursor:0};
try{ const c=JSON.parse(localStorage.getItem(STANDINGS_CACHE_KEY)||'null'); if(c&&Array.isArray(c.items)) STANDINGS_STATE=c; }catch(_){ }

function standingsAge(){
  if(!STANDINGS_STATE.updatedAt) return 'Jamais mis à jour';
  const min=Math.max(0,Math.floor((Date.now()-STANDINGS_STATE.updatedAt)/60000));
  return min<1?'À l’instant':min<60?`Il y a ${min} min`:`Il y a ${Math.floor(min/60)} h`;
}
function renderStandings(){
  const groups=STANDINGS_STATE.items||[];
  const body=groups.length ? groups.map(g=>`<div class="standing-card">
    <div class="standing-head"><div><b>${escapeHTML(g.league)}</b><small>${escapeHTML(g.country||'International')} · ${escapeHTML(g.season)}</small></div><span>${escapeHTML(g.type||'')}</span></div>
    <div class="podium-row">${g.podium.map((t,i)=>`<div class="podium-team rank-${i+1}"><span class="rank">${i+1}</span><img src="${escapeHTML(t.logo||'')}" alt=""><div><b>${escapeHTML(t.name)}</b><small>${Number(t.points||0)} pts · ${Number(t.goalsDiff||0)>=0?'+':''}${Number(t.goalsDiff||0)}</small></div></div>`).join('')}</div>
  </div>`).join('') : '<div class="empty-hint">Aucun classement chargé. Appuie sur « Actualiser ».</div>';
  return `<div class="card c-12 standings-shell">
    <div class="card-head"><div class="card-title">CLASSEMENTS</div><div class="standing-actions"><small>Dernière mise à jour : ${standingsAge()}</small><button id="standings-refresh" class="primary-btn">Actualiser</button></div></div>
    <div class="standings-note">Podium des compétitions en cours pour lesquelles un classement est disponible.</div>
    <div id="standings-list" class="standings-list">${body}</div>
  </div>`;
}

async function loadAllStandings(force=false){
  if(STANDINGS_STATE.loading)return;
  if(!force&&STANDINGS_STATE.updatedAt&&Date.now()-STANDINGS_STATE.updatedAt<STANDINGS_REFRESH_MS)return;
  STANDINGS_STATE.loading=true;STANDINGS_STATE.error='';
  const root=document.getElementById('standings-list');if(root)root.innerHTML='<div class="ai-loading"><span></span> Récupération des classements gratuits…</div>';
  const featured=[
    {id:4328,name:'Premier League',country:'Angleterre'},
    {id:4335,name:'La Liga',country:'Espagne'},
    {id:4334,name:'Ligue 1',country:'France'},
    {id:4332,name:'Serie A',country:'Italie'},
    {id:4331,name:'Bundesliga',country:'Allemagne'}
  ];
  const out=[];
  try{
    const rows=await Promise.allSettled(featured.map(async c=>{
      const d=await ZF_FREE.json(`/lookuptable.php?l=${c.id}`,24*60*60*1000);
      const table=(d.table||d.standings||[]).filter(Boolean).sort((a,b)=>Number(a.intRank??a.rank??999)-Number(b.intRank??b.rank??999));
      const podium=table.slice(0,3).map(r=>({name:r.strTeam||r.team?.name||r.name||'—',logo:r.strTeamBadge||r.team?.logo||r.logo||'',points:Number(r.intPoints??r.points??0),goalsDiff:Number(r.intGoalDifference??r.goalsDiff??0)}));
      return podium.length?{id:c.id,league:c.name,country:c.country,season:new Date().getFullYear(),type:'Football',podium,source:'TheSportsDB'}:null;
    }));
    rows.forEach(x=>{if(x.status==='fulfilled'&&x.value)out.push(x.value)});
  }catch(_){}
  if(!out.length&&window.ZFOOT_SPORTMONKS_TOKEN){
    try{
      const u=new URL((window.ZFOOT_SPORTMONKS_BASE||'https://api.sportmonks.com/v3/football')+'/leagues');u.searchParams.set('api_token',window.ZFOOT_SPORTMONKS_TOKEN);u.searchParams.set('include','currentSeason');
      const d=await zfFetchJSON(u.toString(),24*60*60*1000);const leagues=(d.data||[]).filter(l=>featured.some(c=>norm(l.name)===norm(c.name)));
      for(const l of leagues.slice(0,5)){
        const season=l.currentseason||l.currentSeason;const sid=season?.id;if(!sid)continue;
        try{const st=await zfFetchJSON(`${window.ZFOOT_SPORTMONKS_BASE||'https://api.sportmonks.com/v3/football'}/standings/seasons/${sid}?api_token=${encodeURIComponent(window.ZFOOT_SPORTMONKS_TOKEN)}&include=participant`,24*60*60*1000);const table=(st.data||[]).filter(Boolean).sort((a,b)=>Number(a.position??a.rank??999)-Number(b.position??b.rank??999));const c=featured.find(x=>norm(x.name)===norm(l.name));const podium=table.slice(0,3).map(r=>({name:r.participant?.name||r.name||'—',logo:r.participant?.image_path||r.image_path||'',points:Number(r.points??0),goalsDiff:Number(r.details?.find?.(x=>String(x.type_id).includes('goals'))?.value??r.goals_difference??0)}));if(podium.length)out.push({id:l.id,league:l.name,country:c?.country||'',season:season?.name||new Date().getFullYear(),type:'Football',podium,source:'Sportmonks'})}catch(_){}}
    }catch(_){ }
  }
  if(!out.length&&window.ZFootAPI?.hasKey?.()){
    try{
      const current=await window.ZFootAPI.request('/leagues',{current:'true'});const cs=(current.response||[]).filter(x=>featured.some(c=>norm(c.name)===norm(x.league?.name||''))).slice(0,5);
      for(const x of cs){const season=(x.seasons||[]).find(s=>s.current)||x.seasons?.[0];if(!x.league?.id||!season?.year)continue;try{const d=await window.ZFootAPI.standings(x.league.id,season.year);const flat=(d.response?.[0]?.league?.standings||[]).flat().filter(Boolean).sort((a,b)=>Number(a.rank||999)-Number(b.rank||999));const podium=flat.slice(0,3).map(r=>({name:r.team?.name||'—',logo:r.team?.logo||'',points:Number(r.points||0),goalsDiff:Number(r.goalsDiff||0)}));if(podium.length)out.push({id:x.league.id,league:x.league.name,country:x.country?.name||'',season:season.year,type:x.league.type||'Football',podium,source:'API-Football'})}catch(_){}}
    }catch(_){ }
  }
  STANDINGS_STATE={items:out,updatedAt:Date.now(),loading:false,error:out.length?'':'Aucun classement gratuit disponible pour le moment.',cursor:0};try{localStorage.setItem(STANDINGS_CACHE_KEY,JSON.stringify(STANDINGS_STATE))}catch(_){ }
  const r=document.getElementById('standings-list');if(r)r.innerHTML=renderStandingsListOnly();
}
function renderStandingsListOnly(){
  const groups=STANDINGS_STATE.items||[];
  return groups.length ? groups.map(g=>`<div class="standing-card"><div class="standing-head"><div><b>${escapeHTML(g.league)}</b><small>${escapeHTML(g.country||'International')} · ${escapeHTML(g.season)}</small></div><span>${escapeHTML(g.type||'')}</span></div><div class="podium-row">${g.podium.map((t,i)=>`<div class="podium-team rank-${i+1}"><span class="rank">${i+1}</span>${t.logo?`<img src="${escapeHTML(t.logo)}" alt="">`:''}<div><b>${escapeHTML(t.name)}</b><small>${Number(t.points||0)} pts · ${Number(t.goalsDiff||0)>=0?'+':''}${Number(t.goalsDiff||0)}</small></div></div>`).join('')}</div></div>`).join('') : '<div class="empty-hint">Aucun classement disponible.</div>';
}
function bindClassements(){
  document.getElementById('standings-refresh')?.addEventListener('click',()=>{if(window.loadAllStandings)window.loadAllStandings(true);else loadAllStandings(true)});
  if(window.loadAllStandings && window.loadAllStandings.__zf44) window.loadAllStandings(false); else loadAllStandings(false);
}






const ENTITY_STATE={cache:new Map(),loading:false};
function countryFlag(code){const c=String(code||'').toUpperCase();return /^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0))):'🌍';}
function entityPage(){return `<div class="page-head"><div><h1 id="entity-title">Dossier</h1><p>Informations réelles disponibles, performances, actualités et sources.</p></div><button class="secondary-btn" data-page="accueil">Retour</button></div><div id="entity-root"><div class="ai-loading"><span></span> Vérification des données réelles…</div></div>`;}
async function entityWeb(name){
  const feeds=[`https://news.google.com/rss/search?q=${encodeURIComponent('"'+name+'" football')}&hl=fr&gl=FR&ceid=FR:fr`,`https://news.google.com/rss/search?q=${encodeURIComponent('"'+name+'" sport')}&hl=fr&gl=FR&ceid=FR:fr`];
  const items=[];
  for(const rss of feeds){try{const r=await fetch(`${NEWS_PROXY}?rss_url=${encodeURIComponent(rss)}`);const j=await r.json();(j.items||[]).slice(0,8).forEach(x=>{const link=safeNewsURL(x.link);if(link)items.push({title:x.title,link,date:x.pubDate,source:x.author||j.feed?.title||'Google News'});});}catch(_){} }
  const seen=new Set();return items.filter(x=>x.link&&!seen.has(x.link)&&seen.add(x.link)).slice(0,12);
}
async function loadEntityProfile(entity){
  const root=document.getElementById('entity-root'); if(!root)return;
  const key=`${entity.kind}|${entity.id||''}|${entity.name}`; if(ENTITY_STATE.cache.has(key)){root.innerHTML=ENTITY_STATE.cache.get(key);return;}
  root.innerHTML='<div class="ai-loading"><span></span> Recherche des données officielles et des informations publiques…</div>';
  try{
    let data={}, web=[];
    if(entity.kind==='player'){
      const d=await API_FOOTBALL.request('/players',{id:entity.id,season:new Date().getFullYear()});
      const first=(d.response||[])[0]||{};data=first.player||{};data.stats=first.statistics||[];web=await entityWeb(data.name||entity.name);
      root.innerHTML=renderEntityPlayer(data,web);
    }else if(entity.kind==='country'){
      let c={};try{const d=await API_FOOTBALL.request('/countries',{search:entity.name});c=(d.response||[]).find(x=>x.name===entity.name)||(d.response||[])[0]||{};}catch(_){}
      const td=await API_FOOTBALL.request('/teams',{search:entity.name});const t=(td.response||[]).map(x=>x.team||x).find(x=>x.national)||{};data={...c,...t,name:c.name||t.name||entity.name,code:c.code||t.code||'',logo:t.logo||c.flag||''};web=await entityWeb(data.name);root.innerHTML=renderEntityCountry(data,web);
    }else if(entity.kind==='competition'){
      const d=await API_FOOTBALL.request('/leagues',{search:entity.name});
      const l=(d.response||[]).map(x=>x.league||x).find(x=>String(x.id)===String(entity.id))||(d.response||[]).map(x=>x.league||x)[0];
      if(!l)throw new Error('Compétition introuvable.');
      data=l;web=await entityWeb(l.name);
      root.innerHTML=renderEntityCompetition(data,web);
    }else{
      const d=await API_FOOTBALL.request('/teams',{search:entity.name});const t=(d.response||[]).map(x=>x.team||x).find(x=>String(x.id)===String(entity.id))||(d.response||[]).map(x=>x.team||x)[0];if(!t)throw new Error('Club introuvable.');
      data=t;const form=await COMP.teamForm({id:t.id});data.form=form;web=await entityWeb(t.name);root.innerHTML=renderEntityClub(data,web);
    }
    ENTITY_STATE.cache.set(key,root.innerHTML);
  }catch(e){root.innerHTML=`<div class="ai-error">Impossible de charger le dossier : ${escapeHTML(e.message||'source indisponible')}<br><small>Les données sont affichées uniquement lorsqu’une source réelle répond.</small></div>`;}
}
function sourceList(web){return `<div class="entity-sources"><h3>Informations récentes</h3>${web.map(x=>`<a href="${escapeHTML(x.link)}" target="_blank" rel="noopener noreferrer"><b>${escapeHTML(x.title)}</b><small>${escapeHTML(x.source||'Source')} · ${escapeHTML(x.date||'')}</small>${x.description?`<p>${escapeHTML(x.description)}</p>`:''}</a>`).join('')||'<div class="empty-hint">Aucune information récente trouvée.</div>'}</div>`;}
function renderEntityClub(t,web){const f=t.form||{};return `<div class="entity-hero"><div class="entity-logo">${t.logo?`<img src="${escapeHTML(t.logo)}" alt="">`:'⚽'}</div><div><span class="entity-type">CLUB</span><h2>${escapeHTML(t.name)}</h2><p>${countryFlag(t.code)} ${escapeHTML(t.country||'Pays non renseigné')} ${t.founded?'· Fondé en '+escapeHTML(t.founded):''}</p></div></div><div class="entity-grid"><div class="card"><h3>Forme récente</h3><div class="entity-stats"><b>${f.wins||0}<small>Victoires</small></b><b>${f.draws||0}<small>Nuls</small></b><b>${f.losses||0}<small>Défaites</small></b><b>${f.gf||0}<small>Buts</small></b></div>${(f.games||[]).slice(0,8).map(g=>`<div class="entity-game"><span class="result-${g.result}">${g.result}</span><span>${escapeHTML(g.opponent)}</span><b>${g.gf}-${g.ga}</b><small>${escapeHTML(g.competition)}</small></div>`).join('')}</div>${sourceList(web)}</div>`;}
function renderEntityCountry(c,web){return `<div class="entity-hero"><div class="entity-logo country-big">${countryFlag(c.code)}</div><div><span class="entity-type">PAYS / SÉLECTION</span><h2>${escapeHTML(c.name)}</h2><p>${countryFlag(c.code)} ${escapeHTML(c.code||'')}</p></div></div><div class="entity-grid"><div class="card"><h3>Sélection nationale</h3>${c.logo?`<img class="entity-team-logo" src="${escapeHTML(c.logo)}" alt="">`:''}<p>Les informations de sélection disponibles sont affichées depuis les sources football connectées.</p><a class="primary-btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(c.name+' football actualités')}">Voir les résultats Google</a></div>${sourceList(web)}</div>`;}
function renderEntityCompetition(l,web){
  return `<div class="entity-hero"><div class="entity-logo competition-big">${l.logo?`<img src="${escapeHTML(l.logo)}" alt="">`:'🏆'}</div><div><span class="entity-type">COMPÉTITION</span><h2>${escapeHTML(l.name)}</h2><p>${escapeHTML(l.country||'International')} ${l.type?'· '+escapeHTML(l.type):''}</p></div></div><div class="entity-grid"><div class="card"><h3>Compétition</h3><p>Cette compétition est recherchée directement dans les données football connectées à Z-Foot.</p>${l.seasons?.length?`<p>Saisons disponibles : ${escapeHTML(String(l.seasons.length))}</p>`:''}</div>${sourceList(web)}</div>`;
}
function renderEntityPlayer(p,web){const st=(p.stats||[])[0]||{};return `<div class="entity-hero"><div class="entity-logo player-big">${p.photo?`<img src="${escapeHTML(p.photo)}" alt="">`:'👤'}</div><div><span class="entity-type">JOUEUR</span><h2>${escapeHTML(p.name)}</h2><p>${countryFlag(p.nationality==='France'?'FR':'')} ${escapeHTML(p.nationality||'Nationalité non renseignée')} ${p.position?'· '+escapeHTML(p.position):''} ${p.age?'· '+escapeHTML(p.age)+' ans':''}</p></div></div><div class="entity-grid"><div class="card"><h3>Saison disponible</h3><div class="entity-stats"><b>${st.games?.appearences||st.games?.appearances||0}<small>Matchs</small></b><b>${st.goals?.total||0}<small>Buts</small></b><b>${st.goals?.assists||0}<small>Passes</small></b><b>${st.games?.rating?Number(st.games.rating).toFixed(2):'—'}<small>Note</small></b></div><p>Équipe : ${escapeHTML(st.team?.name||'Non renseignée')}</p></div>${sourceList(web)}</div>`;}
window.openEntityProfile=({kind,id,name})=>{setActivePage('entity');setTimeout(()=>loadEntityProfile({kind,id,name}),30);};


const ZF_FREE_BASE='https://www.thesportsdb.com/api/v1/json/3';
const ZF_FREE_CACHE_TTL=12*60*60*1000;
const ZF_FREE_MEM=new Map();
async function zfFreeRequest(path, params={}){
  const u=new URL(ZF_FREE_BASE+'/'+path);
  Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!==null&&v!=='')u.searchParams.set(k,v)});
  const key='zfoot-free:'+u.toString();
  const mem=ZF_FREE_MEM.get(key); if(mem&&Date.now()-mem.at<ZF_FREE_CACHE_TTL)return mem.data;
  try{const c=JSON.parse(localStorage.getItem(key)||'null');if(c&&Date.now()-c.at<ZF_FREE_CACHE_TTL){ZF_FREE_MEM.set(key,c);return c.data}}catch(_){ }
  const r=await fetch(u,{headers:{Accept:'application/json'},cache:'no-store'});
  if(!r.ok)throw new Error('Données du match indisponibles ('+r.status+').');
  const data=await r.json(); const entry={at:Date.now(),data}; ZF_FREE_MEM.set(key,entry); try{localStorage.setItem(key,JSON.stringify(entry))}catch(_){ } return data;
}
const ZF_FREE={
  json:path=>zfFreeRequest(String(path||'').replace(/^\//,'')),
  teamSearch:q=>zfFreeRequest('searchteams.php',{t:q}),
  playerSearch:q=>zfFreeRequest('searchplayers.php',{p:q}),
  teamInfo:id=>zfFreeRequest('lookupteam.php',{id}),
  playerInfo:id=>zfFreeRequest('lookupplayer.php',{id}),
  teamLast:id=>zfFreeRequest('eventslast.php',{id}),
  teamNext:id=>zfFreeRequest('eventsnext.php',{id}),
  allCountries:()=>zfFreeRequest('all_countries.php'),
  allLeagues:()=>zfFreeRequest('all_leagues.php')
};
function zfFreeTeamPick(data,q){const xs=(data?.teams||[]).filter(Boolean);return xs.find(x=>String(x.strTeam||'').toLowerCase()===q.toLowerCase())||xs[0]||null}
function zfFreePlayerPick(data,q){const xs=(data?.player||data?.players||[]).filter(Boolean);return xs.find(x=>String(x.strPlayer||'').toLowerCase()===q.toLowerCase())||xs[0]||null}







const COMP = {
  loading:false,last:null,cache:new Map(),
  async resolve(query,type,gender){
    const q=(query||'').trim(); if(!q)throw new Error('Entre un nom à rechercher.');
    const key=`free|${type}|${gender}|${q.toLowerCase()}`;
    if(this.cache.has(key))return this.cache.get(key);
    const persisted=cacheRead('zfoot-free-comp-resolve-'+key,7*24*60*60*1000);if(persisted){this.cache.set(key,persisted);return persisted;}
    let result;
    if(type==='person'){
      const d=await ZF_FREE.playerSearch(q), p=zfFreePlayerPick(d,q); if(!p)throw new Error(`Aucun joueur trouvé pour « ${q} ».`);
      result={kind:'person',id:p.idPlayer,name:p.strPlayer||q,photo:p.strCutout||p.strThumb||'',nationality:p.strNationality||'',age:p.dateBorn?Math.max(0,new Date().getFullYear()-new Date(p.dateBorn).getFullYear()):'',position:p.strPosition||'',gender:gender,raw:p,candidates:d.player||d.players||[]};
    }else{
      const d=await ZF_FREE.teamSearch(q),t=zfFreeTeamPick(d,q);if(!t)throw new Error(`Aucune équipe trouvée pour « ${q} ».`);
      result={kind:type,id:t.idTeam,name:t.strTeam||q,logo:t.strBadge||t.strLogo||'',country:t.strCountry||'',code:'',founded:t.intFormedYear||'',national:!!t.strTeamBadge,raw:t,candidates:d.teams||[]};
    }
    this.cache.set(key,result);cacheWrite('zfoot-free-comp-resolve-'+key,result);return result;
  },
  async teamForm(entity){
    const ck=`zfoot-free-teamform-${entity.id}`,cached=cacheRead(ck,6*60*60*1000);if(cached)return cached;
    const d=await ZF_FREE.teamLast(entity.id);const ev=(d.events||[]).filter(Boolean).slice(0,10);
    const games=ev.map(e=>{const home=String(e.idHomeTeam)===String(entity.id),gf=Number(home?e.intHomeScore:e.intAwayScore),ga=Number(home?e.intAwayScore:e.intHomeScore);return {date:e.dateEvent,opponent:home?e.strAwayTeam:e.strHomeTeam,gf:Number.isFinite(gf)?gf:0,ga:Number.isFinite(ga)?ga:0,result:gf>ga?'V':gf===ga?'N':'D',competition:e.strLeague||''}});
    const result={games,wins:games.filter(x=>x.result==='V').length,draws:games.filter(x=>x.result==='N').length,losses:games.filter(x=>x.result==='D').length,gf:games.reduce((s,x)=>s+x.gf,0),ga:games.reduce((s,x)=>s+x.ga,0),clean:games.filter(x=>x.ga===0).length};cacheWrite(ck,result);return result;
  },
  async playerStats(entity){
    const ck=`zfoot-free-player-${entity.id}`,cached=cacheRead(ck,24*60*60*1000);if(cached)return cached;
    const d=await ZF_FREE.playerInfo(entity.id),p=(d.players||d.player||[])[0]||entity;
    const honours=Number(p.intLoved||0),weight=Number(p.intWeight||0),height=Number(p.intHeight||0);
    const result={games:0,goals:0,assists:0,shots:0,shotsOn:0,passes:0,rating:0,honours,weight,height,rows:[],bio:p};cacheWrite(ck,result);return result;
  },
  async webResearch(name){
    const feeds=[`https://news.google.com/rss/search?q=${encodeURIComponent('"'+name+'" football')}&hl=fr&gl=FR&ceid=FR:fr`,`https://news.google.com/rss/search?q=${encodeURIComponent('"'+name+'" sport')}&hl=fr&gl=FR&ceid=FR:fr`];
    const items=[];for(const rss of feeds){try{const r=await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rss)}`);const j=await r.json();(j.items||[]).slice(0,6).forEach(x=>items.push({title:x.title,link:safeNewsURL(x.link),date:x.pubDate,source:x.author||j.feed?.title||'Web'}))}catch(_){}}
    const seen=new Set();return items.filter(x=>x.link&&!seen.has(x.link)&&seen.add(x.link)).slice(0,12);
  },
  scoreTeam(f){const games=(f.games||[]).slice(0,10);let w=0,pts=0,diff=0,clean=0,ws=0;games.forEach((g,i)=>{const weight=Math.pow(.86,i);ws+=weight;pts+=(g.result==='V'?3:g.result==='N'?1:0)*weight;diff+=(Number(g.gf||0)-Number(g.ga||0))*weight;clean+=(Number(g.ga||0)===0?1:0)*weight});const n=Math.max(1,ws);return Math.max(0,Math.min(100,(pts/(3*n))*100+(diff/n)*6+(clean/n)*10));},
  scorePlayer(st){return Math.max(0,Math.min(100,50+(st.honours||0)*2+(st.height?1:0)));},
  async analyze(a,b){
    this.loading=true;const cacheKey=`zfoot-free-comparison-${a.type}-${a.gender}-${String(a.query).trim().toLowerCase()}-vs-${String(b.query).trim().toLowerCase()}`;const cached=cacheRead(cacheKey,6*60*60*1000);if(cached){this.last=cached;this.loading=false;return cached;}
    const[A,B]=await Promise.all([this.resolve(a.query,a.type,a.gender),this.resolve(b.query,b.type,b.gender)]);if(String(A.id)===String(B.id))throw new Error('Choisis deux entités différentes.');
    let metricsA,metricsB;if(A.kind==='person'||B.kind==='person'){if(A.kind!=='person'||B.kind!=='person')throw new Error('Pour comparer un joueur, compare un joueur avec un autre joueur.');[metricsA,metricsB]=await Promise.all([this.playerStats(A),this.playerStats(B)]);A.score=this.scorePlayer(metricsA);B.score=this.scorePlayer(metricsB)}else{[metricsA,metricsB]=await Promise.all([this.teamForm(A),this.teamForm(B)]);A.score=this.scoreTeam(metricsA);B.score=this.scoreTeam(metricsB)}
    const[webA,webB]=await Promise.all([this.webResearch(A.name),this.webResearch(B.name)]),total=A.score+B.score||1,pa=Math.round(A.score/total*100),pb=100-pa,winner=A.score>=B.score?A:B;
    this.last={A,B,metricsA,metricsB,webA,webB,pa,pb,winner,generatedAt:new Date().toISOString(),source:'données football'};cacheWrite(cacheKey,this.last);this.loading=false;return this.last;
  }
};

function pageAccueil(){
  return `
  <div class="home-hero">
    <div class="home-hero-copy">
      <div class="eyebrow"><span class="home-live-dot"></span> Z-FOOT · FOOTBALL EN TEMPS RÉEL</div>
      <h1>Tout le football.<br><span>Au même endroit.</span></h1>
      <p>Matchs en direct, prédictions, classements, calendrier, actualités et favoris. Les données se mettent à jour automatiquement.</p><div class="home-notify-note">Notifications personnalisées : buts, matchs à venir, actualités, débuts, fins de matchs et alertes importantes de tes clubs, joueurs et pays favoris.</div>
      <div class="home-actions">
        <button class="primary-btn" type="button" data-page="direct">Voir les matchs en direct</button>
        <button class="secondary-btn" type="button" data-page="predictions">Prédire un match</button>
      </div>
    </div>
    <div class="home-hero-mark">
      <div class="home-ball">Z</div>
      <div class="home-ring r1"></div><div class="home-ring r2"></div><div class="home-ring r3"></div>
    </div>
  </div>

  <div class="home-section-head"><div><h2>En direct maintenant</h2><p id="home-live-status">Recherche des matchs en cours…</p></div><button class="ghost-btn" type="button" data-home-refresh>Actualiser</button></div>
  <div id="home-live-root" class="home-live-grid"><div class="card home-loading"><div class="ai-loading"><span></span> Recherche des matchs en direct…</div></div></div>

  <div class="home-section-head"><div><h2>Accès rapide</h2><p>Les outils essentiels de Z-Foot</p></div></div>
  <div class="home-tools">
    <button class="home-tool" data-page="comparateur"><span class="tool-icon">VS</span><b>Comparateur</b><small>Compare deux équipes réelles</small></button>
    <button class="home-tool" data-page="predictions"><span class="tool-icon">PR</span><b>Prédictions</b><small>Analyse et score final probable</small></button>
    <button class="home-tool" data-page="calendrier"><span class="tool-icon">CAL</span><b>Calendrier</b><small>Tous les matchs par date</small></button>
    <button class="home-tool" data-page="classements"><span class="tool-icon">TOP</span><b>Classements</b><small>Podiums des compétitions en cours</small></button>
    <button class="home-tool" data-page="mesclubs"><span class="tool-icon">★</span><b>Mes clubs</b><small>Clubs, sélections et pays favoris</small></button>
    <button class="home-tool" data-page="actualites"><span class="tool-icon">NEWS</span><b>Actualités</b><small>Informations et sources originales</small></button>
    <button class="home-tool" data-page="decouvrir"><span class="tool-icon">DISC</span><b>Découvrir</b><small>Matchs, tendances et compétitions</small></button>
  </div>

  <div class="home-columns">
    <div class="home-column"><div class="home-section-head compact"><div><h2>Dernières actualités</h2><p>Sources récupérées automatiquement</p></div><button class="ghost-btn" data-page="actualites">Tout voir</button></div><div id="home-news-root"><div class="card home-loading"><div class="ai-loading"><span></span> Chargement des actualités…</div></div></div></div>
    <div class="home-column"><div class="home-section-head compact"><div><h2>Mes favoris</h2><p>Tes favoris football</p></div><button class="ghost-btn" data-page="mesclubs">Gérer</button></div><div id="home-favorites-root"></div></div>
  </div>`;
}

function renderHomeLive(){
  const root=document.getElementById('home-live-root'),status=document.getElementById('home-live-status');
  if(!root)return;
  const matches=LIVE_STATE.items||[];
  if(status)status.textContent=LIVE_STATE.updatedAt?`Mis à jour à ${new Date(LIVE_STATE.updatedAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`:'Aucun match en direct';
  if(!matches.length){root.innerHTML='<div class="card home-empty"><div class="home-empty-icon">—</div><b>Aucun match en direct</b><span>Les matchs seront affichés automatiquement dès qu’ils commencent.</span></div>';return;}
  root.innerHTML=matches.slice(0,6).map(m=>{
    const st=m.fixture?.status||{}, elapsed=st.elapsed!=null?`${st.elapsed}'${st.extra?`+${st.extra}`:''}`:'LIVE';
    return `<button class="home-live-card" data-page="direct" type="button"><div class="home-live-top"><span>${escapeHTML(m.league?.name||'Match')}</span><em>${escapeHTML(elapsed)}</em></div><div class="home-live-teams"><div><img src="${escapeHTML(m.teams?.home?.logo||'')}" alt=""><b>${escapeHTML(m.teams?.home?.name||'—')}</b></div><strong>${m.goals?.home??0} - ${m.goals?.away??0}</strong><div><img src="${escapeHTML(m.teams?.away?.logo||'')}" alt=""><b>${escapeHTML(m.teams?.away?.name||'—')}</b></div></div></button>`;
  }).join('');
}

function renderHomeNews(){
  const root=document.getElementById('home-news-root'); if(!root)return;
  const items=NEWS.slice(0,5);
  root.innerHTML=items.length?`<div class="card home-news-list">${items.map(n=>`<a class="home-news-item" href="${escapeHTML(n.url||'#')}" target="_blank" rel="noopener noreferrer"><div class="home-news-thumb">${n.image?`<img src="${escapeHTML(n.image)}" alt="">`:'<span>NEWS</span>'}</div><div><b>${escapeHTML(n.title)}</b><small>${escapeHTML(n.source||'Source')} · ${escapeHTML(n.time||'')}</small></div><span class="home-arrow">↗</span></a>`).join('')}</div>`:'<div class="card home-empty"><b>Aucune actualité disponible</b><span>Les sources seront réessayées automatiquement.</span></div>';
}

function renderHomeFavorites(){
  const root=document.getElementById('home-favorites-root');if(!root)return;
  const favs=MY_FAVORITES.slice(0,5);
  root.innerHTML=favs.length?`<div class="card home-fav-list">${favs.map(f=>{
    const nm=FAVORITE_MATCHES.find(x=>x.favorite?.id===f.id);
    const line=nm?`${nm.teams?.home?.name||'—'} · ${nm.teams?.away?.name||'—'}`:'Aucun prochain match trouvé';
    return `<button class="home-fav-item" data-page="mesclubs"><div class="home-fav-logo">${f.logo||f.flag?`<img src="${escapeHTML(f.logo||f.flag)}" alt="">`:'★'}</div><div><b>${escapeHTML(f.name)}</b><small>${escapeHTML(line)}</small></div></button>`;
  }).join('')}</div>`:'<div class="card home-empty"><b>Aucun favori</b><span>Ajoute tes clubs, sélections ou pays.</span><button class="secondary-btn" data-page="mesclubs">Ajouter un favori</button></div>';
}

let FAVORITE_MATCHES=[];
async function refreshFavoriteMatches(){
  if(!MY_FAVORITES.length){FAVORITE_MATCHES=[];return;}
  const list=MY_FAVORITES.slice(0,8);
  const results=await Promise.allSettled(list.map(async f=>{
    const key=`zfoot-fav-next-${f.id}`;
    const cached=cacheRead(key,10*60*1000);
    const events=cached||await ZF_FAVORITE_SOURCE.next(f);
    if(!cached)cacheWrite(key,events);
    return events[0] ? {...events[0],favorite:f} : null;
  }));
  FAVORITE_MATCHES=results.map(r=>r.status==='fulfilled'?r.value:null).filter(Boolean)
    .sort((a,b)=>new Date(a.fixture.date)-new Date(b.fixture.date));
  renderHomeFavorites();
}
function refreshHome(){
  renderHomeLive();renderHomeNews();renderHomeFavorites();
  refreshFavoriteMatches().catch(()=>{});
}



const LIVE_REFRESH_MS = 45 * 1000
const LOCAL_LIVE_TICK_MS = 15 * 1000;
const TEAM_CACHE_TTL = 6 * 60 * 60 * 1000;
const PRED_STATE = {updatedAt:0,loading:false,live:[],simulation:null};
const LIVE_STATE = {items:[],updatedAt:0,loading:false,error:''};
const ZF_ENGINE_VERSION = '4.1-ROBUST';

function cacheRead(key, ttl=TEAM_CACHE_TTL){
  try{ const x=JSON.parse(localStorage.getItem(key)||'null'); if(!x) return null; if(ttl && Date.now()-Number(x.savedAt||0)>ttl) return null; return x.value; }catch(_){ return null; }
}
function cacheWrite(key,value){ try{localStorage.setItem(key,JSON.stringify({savedAt:Date.now(),value}));}catch(_){} }
function currentSeasonGuess(){ const d=new Date(); return d.getMonth()>=6 ? d.getFullYear() : d.getFullYear()-1; }

async function resolveSimulationTeam(query,type='club'){
  const q=String(query||'').trim(); if(!q) throw new Error('Entre le nom de deux équipes.');
  const ck=`zfoot-team-resolve-${type}-${q.toLowerCase()}`; const cached=cacheRead(ck,30*24*60*60*1000); if(cached)return cached;
  // Try the free, key-less source first (works from any browser). API-Football
  // requires a paid plan to be reachable directly from client-side JS, so
  // relying on it alone made "Simuler un match" fail for every user with
  // "API-Football indisponible : Failed to fetch".
  try{
    const searchName=type==='country'?(COUNTRY_MAP[q]||q):q;
    const d=await ZF_FREE.teamSearch(searchName);
    const pick=zfFreeTeamPick(d,searchName);
    if(pick){
      const out={id:pick.idTeam,name:pick.strTeam||q,logo:pick.strBadge||pick.strLogo||'',country:pick.strCountry||searchName,national:type==='country',raw:pick,__freeSource:true};
      cacheWrite(ck,out); return out;
    }
  }catch(_){ }
  let candidates=[];
  if(type==='country'){
    const cd=await API_FOOTBALL.request('/countries',{search:q}); const countries=cd.response||[];
    const country=countries.find(c=>String(c.name||'').toLowerCase()===q.toLowerCase())||countries[0];
    if(!country) throw new Error(`Pays introuvable : ${q}`);
    const td=await API_FOOTBALL.request('/teams',{search:country.name}); candidates=(td.response||[]).map(x=>x.team||x).filter(Boolean);
    const national=candidates.filter(t=>t.national===true); candidates=national.length?national:candidates;
    if(!candidates.length) throw new Error(`Sélection nationale introuvable pour ${country.name}`);
    const exact=candidates.find(t=>String(t.name||'').toLowerCase()===String(country.name).toLowerCase())||candidates.find(t=>String(t.name||'').toLowerCase().includes(String(country.name).toLowerCase()))||candidates[0];
    const out={id:exact.id,name:exact.name,logo:exact.logo||country.flag||'',country:country.name,code:country.code||'',national:true,raw:exact}; cacheWrite(ck,out); return out;
  }
  const d=await API_FOOTBALL.request('/teams',{search:q}); candidates=(d.response||[]).map(x=>x.team||x).filter(Boolean);
  if(!candidates.length) throw new Error(`Club ou sélection introuvable : ${q}`);
  const exact=candidates.find(t=>String(t.name||'').toLowerCase()===q.toLowerCase())||candidates[0];
  const out={id:exact.id,name:exact.name,logo:exact.logo||'',country:exact.country||'',national:!!exact.national,raw:exact}; cacheWrite(ck,out); return out;
}

async function webIntelSearch(name){
  const ck=`zfoot-news-${name.toLowerCase()}`; const cached=cacheRead(ck,2*60*60*1000); if(cached)return cached;
  const queries=[`"${name}" football injuries`,`"${name}" football suspended suspension`,`"${name}" football lineup team news`,`"${name}" football form results`];
  const out=[];
  for(const q of queries){ try{ const rss=`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=fr&gl=FR&ceid=FR:fr`; const r=await fetch(`${NEWS_PROXY}?rss_url=${encodeURIComponent(rss)}`); const j=await r.json(); (j.items||[]).slice(0,4).forEach(x=>out.push({title:x.title,link:safeNewsURL(x.link),date:x.pubDate,source:x.author||j.feed?.title||'Web'})); }catch(_){} }
  const seen=new Set(), result=out.filter(x=>x.link&&!seen.has(x.link)&&seen.add(x.link)).slice(0,12); cacheWrite(ck,result); return result;
}

function normalizeFixture(f,teamId){
  const home=f.teams?.home?.id===teamId, gf=home?f.goals?.home:f.goals?.away, ga=home?f.goals?.away:f.goals?.home;
  return {gf:Number(gf||0),ga:Number(ga||0),result:gf>ga?'W':gf===ga?'D':'L',date:f.fixture?.date||'',home};
}
function formSummary(fixtures,teamId){
  const games=(fixtures||[]).map(f=>{
    if(f&&f.fixture&&f.teams)return normalizeFixture(f,teamId);
    const result=f?.result==='V'?'W':f?.result==='N'?'D':f?.result==='D'?'L':f?.result;
    return {gf:safeNum(f?.gf),ga:safeNum(f?.ga),result,date:f?.date||''};
  }).filter(g=>g.date||Number.isFinite(g.gf)||Number.isFinite(g.ga));
  return weightedForm(games);
}

async function collectTeamIntel(team,opponent=null,options={}){
  const season=currentSeasonGuess(), ck=`zfoot-intel-${team.id}-${season}`;
  const cached=cacheRead(ck,6*60*60*1000);
  if(cached){
    let changed=false;
    if(opponent && !cached.h2hByOpponent?.[opponent.id]){
      try{const h=await API_FOOTBALL.headToHead(`${team.id}-${opponent.id}`,10);cached.h2hByOpponent={...(cached.h2hByOpponent||{}),[opponent.id]:h.response||[]};cached.h2h=cached.h2hByOpponent[opponent.id];changed=true;}catch(_){}
    }
    if(options.includeSquad!==false && !Array.isArray(cached.squad)){
      try{const sq=await API_FOOTBALL.squad(team.id);cached.squad=sq.response?.[0]?.players||sq.response||[];changed=true;}catch(_){}
    }
    if(changed) cacheWrite(ck,cached);
    return cached;
  }
  const intel={team,season,form:[],h2h:[],h2hByOpponent:{},injuries:[],squad:[],standings:null,news:[]};



  try{
    const end=new Date();
    const start=new Date(end.getTime()-180*24*60*60*1000);
    const fmt=d=>d.toISOString().slice(0,10);
    const d=await API_FOOTBALL.request('/fixtures',{team:team.id,from:fmt(start),to:fmt(end)});
    intel.form=(d.response||[]).filter(f=>['FT','AET','PEN'].includes(f.fixture?.status?.short))
      .sort((a,b)=>new Date(b.fixture.date)-new Date(a.fixture.date)).slice(0,20);
  }catch(_){ }
  if(opponent){try{const h=await API_FOOTBALL.headToHead(`${team.id}-${opponent.id}`,10);intel.h2h=h.response||[];intel.h2hByOpponent[opponent.id]=intel.h2h;}catch(_){} }
  try{const inj=await API_FOOTBALL.injuries(team.id,season);intel.injuries=inj.response||[];}catch(_){}

  if(options.includeSquad!==false){try{const sq=await API_FOOTBALL.squad(team.id);intel.squad=sq.response?.[0]?.players||sq.response||[];}catch(_){} }
  const latest=intel.form[0];
  if(latest?.league?.id&&latest?.league?.season){try{const st=await API_FOOTBALL.standings(latest.league.id,latest.league.season);intel.standings=st.response?.[0]?.league?.standings?.flat()?.find(x=>x.team?.id===team.id)||null;}catch(_){} }
  try{intel.news=await webIntelSearch(team.name);}catch(_){}
  cacheWrite(ck,intel); return intel;
}

function poissonProb(lambda,k){ let fact=1; for(let i=2;i<=k;i++)fact*=i; return Math.exp(-lambda)*Math.pow(lambda,k)/fact; }
function poissonMatrix(lambda,max=7){ const p=[]; for(let k=0;k<=max;k++)p.push(poissonProb(lambda,k)); return p; }
function scoreProbability(homeXG,awayXG){
  const hp=poissonMatrix(homeXG), ap=poissonMatrix(awayXG); let homeWin=0,draw=0,awayWin=0,best={p:0,h:0,a:0};
  for(let h=0;h<hp.length;h++)for(let a=0;a<ap.length;a++){const p=hp[h]*ap[a]; if(h>a)homeWin+=p; else if(h===a)draw+=p; else awayWin+=p; if(p>best.p)best={p,h,a};}
  const total=homeWin+draw+awayWin||1; return {home:homeWin/total,draw:draw/total,away:awayWin/total,best};
}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function safeNum(v,f=0){const n=Number(v);return Number.isFinite(n)?n:f;}
function injuryPenalty(intel){
  const rows=Array.isArray(intel?.injuries)?intel.injuries:[];
  const seen=new Set(); let p=0;
  for(const x of rows){
    const id=x?.player?.id||x?.player?.name||JSON.stringify(x?.player||x); if(seen.has(id))continue; seen.add(id);
    const reason=String(x?.player?.reason||x?.reason||'').toLowerCase();
    const severe=/suspend|red card|injur|hamstring|knee|ankle|muscle|fracture|ligament/.test(reason);
    const player=x?.player||{};
    const impact=clamp(safeNum(player?.importance,0),0,1);
    p += (severe?.018:.010) * (impact ? .65+.7*impact : 1);
  }
  return clamp(p,0,.22);
}
function eloFromIntel(intel){
  const s=safeNum(intel?.standings?.points,0), rank=safeNum(intel?.standings?.rank,10);
  const form=formSummary(intel?.form||[],intel?.team?.id);

  return 1000 + s*2.8 - rank*5 + (form.wins-form.losses)*14 + (form.avgGF-form.avgGA)*18;
}
function weightedForm(games){
  const rows=Array.isArray(games)?games.slice().sort((a,b)=>new Date(b.date||0)-new Date(a.date||0)):[];
  if(!rows.length)return {avgGF:1.2,avgGA:1.2,recentRate:0,wins:0,draws:0,losses:0,gf:0,ga:0,clean:0,sample:0};
  let wsum=0,gf=0,ga=0,rate=0;
  rows.slice(0,10).forEach((g,i)=>{const w=Math.pow(.88,i);wsum+=w;gf+=safeNum(g.gf)*w;ga+=safeNum(g.ga)*w;rate+=(g.result==='W'?1:g.result==='D'?0:-1)*w;});
  const recent=rows.slice(0,10);
  return {avgGF:gf/wsum,avgGA:ga/wsum,recentRate:rate/wsum,wins:recent.filter(x=>x.result==='W').length,draws:recent.filter(x=>x.result==='D').length,losses:recent.filter(x=>x.result==='L').length,gf:recent.reduce((s,x)=>s+safeNum(x.gf),0),ga:recent.reduce((s,x)=>s+safeNum(x.ga),0),clean:recent.filter(x=>safeNum(x.ga)===0).length,sample:recent.length};
}
function zf29detailedForm(intel){
 const rows=(intel?.form||[]).slice().sort((a,b)=>new Date(b.fixture?.date||b.date||0)-new Date(a.fixture?.date||a.date||0));
 const games=rows.slice(0,20).map((g,i)=>{const n=g.fixture?normalizeFixture(g,intel?.team?.id):g;return {...n,weight:Math.pow(.91,i)}});
 let ws=0,gf=0,ga=0,pts=0,shots=0,shotsOn=0;
 games.forEach(g=>{const w=g.weight||1;ws+=w;gf+=safeNum(g.gf)*w;ga+=safeNum(g.ga)*w;pts+=(g.result==='W'?3:g.result==='D'?1:0)*w;shots+=safeNum(g.shots)*w;shotsOn+=safeNum(g.shotsOn)*w});
 const home=games.filter(g=>g.home),away=games.filter(g=>!g.home);
 const avg=a=>a.length?a.reduce((x,g)=>x+safeNum(g.gf),0)/a.length:0;
 return {sample:games.length,avgGF:ws?gf/ws:0,avgGA:ws?ga/ws:0,pointsRate:ws?pts/(3*ws):0,homeGF:avg(home),awayGF:avg(away),shots:ws?shots/ws:0,shotsOn:ws?shotsOn/ws:0,recent:games.slice(0,5)};
}
function zf29OpponentStrength(intel){
 const rows=intel?.form||[];let vals=[];
 rows.slice(0,15).forEach(f=>{const team=f.teams?.home?.id===intel?.team?.id?f.teams?.away:f.teams?.home;const pts=safeNum(f?.league?.standings?.[0]?.rank,0);if(team?.id)vals.push(pts)});
 const avg=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:10;
 return {sample:vals.length,rankProxy:avg,adjustment:vals.length?clamp((10-avg)*.006,-.05,.05):0};
}
function zf29PlayerImpact(intel){
 const squad=Array.isArray(intel?.squad)?intel.squad:[],inj=Array.isArray(intel?.injuries)?intel.injuries:[];let total=0,missing=0;
 squad.forEach(p=>{const g=p?.statistics?.[0]||p?.stats?.[0]||{};const games=safeNum(g.games?.appearences||g.games?.appearances),mins=safeNum(g.games?.minutes),goals=safeNum(g.goals?.total),ass=safeNum(g.goals?.assists);total+=clamp(mins/900+.5*(goals+ass)/10,0,2)});
 inj.forEach(x=>{const id=x?.player?.id||x?.player?.name;if(id)missing++});
 const availability=squad.length?clamp(1-missing/Math.max(11,squad.length),.45,1):null;
 return {squad:squad.length,missing,impact:total,availability};
}
function zf29Fatigue(intel){
 const rows=(intel?.form||[]).slice(0,8);let rest=0,count=0;for(let i=1;i<rows.length;i++){const a=new Date(rows[i-1].fixture?.date||rows[i-1].date||0),b=new Date(rows[i].fixture?.date||rows[i].date||0);const d=(a-b)/86400000;if(Number.isFinite(d)&&d>0){rest+=d;count++}}
 const avg=count?rest/count:7;return {sample:rows.length,avgRest:avg,score:clamp((avg-3.5)/7,-.5,.5),compressed:avg<4.2};
}
function zf29Importance(A,B){
 const sa=A?.standings||{},sb=B?.standings||{};const rankA=safeNum(sa.rank,0),rankB=safeNum(sb.rank,0),ptsA=safeNum(sa.points,0),ptsB=safeNum(sb.points,0);const known=rankA||rankB||ptsA||ptsB;return {known:!!known,rankGap:Math.abs(rankA-rankB),pointsGap:Math.abs(ptsA-ptsB),pressure:known?clamp((rankA&&rankA<=4?0.15:0)+(rankB&&rankB<=4?0.15:0),0,1):0};
}
function zf29Tactical(A,B){
 const fa=zf29detailedForm(A),fb=zf29detailedForm(B);const attackA=fa.avgGF+fa.shotsOn*.03,attackB=fb.avgGF+fb.shotsOn*.03,defA=fa.avgGA,defB=fb.avgGA;const edge=clamp((attackA-defB)-(attackB-defA),-1.5,1.5);return {homeEdge:edge,attackA,attackB,defA,defB,styleA:fa.shotsOn>fa.shots*.45?'efficacité tirs':'volume de tirs',styleB:fb.shotsOn>fb.shots*.45?'efficacité tirs':'volume de tirs'};
}
function zf29H2H(A,B){
 const rows=Array.isArray(A?.h2h)?A.h2h:[];if(!rows.length)return {sample:0,homeRate:0,drawRate:0,awayRate:0};let h=0,d=0,a=0;rows.forEach(f=>{const hg=safeNum(f.goals?.home),ag=safeNum(f.goals?.away);if(hg>ag)h++;else if(hg===ag)d++;else a++});const n=rows.length||1;return {sample:rows.length,homeRate:h/n,drawRate:d/n,awayRate:a/n};
}
function zf29Odds(intel){
 const o=Array.isArray(intel?.odds)?intel.odds[0]:intel?.odds;if(!o)return null;const vals=Array.isArray(o?.bookmakers)?o.bookmakers.flatMap(b=>b?.bets||[]).flatMap(b=>b?.values||[]):[];const find=k=>vals.find(v=>String(v?.value||'').toLowerCase().includes(k));const h=find('home'),d=find('draw'),a=find('away');const nums=[h,d,a].map(x=>safeNum(x?.odd,0));if(nums.some(x=>x<=0))return null;const inv=nums.map(x=>1/x),sum=inv.reduce((x,y)=>x+y,0);return {home:inv[0]/sum,draw:inv[1]/sum,away:inv[2]/sum};
}
function zf29Similar(A,B){
 const fa=zf29detailedForm(A),fb=zf29detailedForm(B),tA=zf29Tactical(A,B);const samples=[{name:'forme récente',v:clamp(1-Math.abs(fa.pointsRate-fb.pointsRate),0,1)},{name:'attaque',v:clamp(1-Math.abs(fa.avgGF-fb.avgGF)/2,0,1)},{name:'défense',v:clamp(1-Math.abs(fa.avgGA-fb.avgGA)/2,0,1)},{name:'style',v:clamp(1-Math.abs(tA.attackA-tA.attackB)/3,0,1)}];const similarity=samples.reduce((a,x)=>a+x.v,0)/samples.length;return {similarity,samples};
}
function zf29Consensus(models){
 const names=['principal','forme','elo','tactique','h2h'];const rows=names.map(n=>models[n]).filter(Boolean);if(!rows.length)return null;const out={home:0,draw:0,away:0};rows.forEach(r=>{out.home+=safeNum(r.home);out.draw+=safeNum(r.draw);out.away+=safeNum(r.away)});const s=out.home+out.draw+out.away||1;return {home:out.home/s,draw:out.draw/s,away:out.away/s,count:rows.length};
}
function zf29Quality(A,B,audit,features){
 let score=audit.score,plus=0;if(features.formA.sample>=10&&features.formB.sample>=10)plus+=8;if(features.formA.shotsOn||features.formB.shotsOn)plus+=5;if(features.playersA.squad&&features.playersB.squad)plus+=7;if(features.h2h.sample>=3)plus+=5;if(features.importance.known)plus+=3;if(features.fatigueA.sample>=4&&features.fatigueB.sample>=4)plus+=3;if(features.odds)plus+=4;score=clamp(Math.round(score+plus),0,100);let level=score>=78?'très bonne':score>=58?'moyenne':'insuffisante';return {score,level,canRecommend:score>=58};
}
function zf29Status(quality,consensus){
 const agreement=consensus?1-(Math.max(consensus.home,consensus.draw,consensus.away)-Math.min(consensus.home,consensus.draw,consensus.away)):.5;
 if(quality.score<58)return {label:'Données insuffisantes — prédiction déconseillée',kind:'bad'};
 if(quality.score>=78&&agreement>.35)return {label:'Très bonne qualité de données',kind:'good'};
 return {label:'Qualité des données moyenne',kind:'mid'};
}
function zf29featurePack(A,B,live,audit){
 const formA=zf29detailedForm(A),formB=zf29detailedForm(B),oppA=zf29OpponentStrength(A),oppB=zf29OpponentStrength(B),playersA=zf29PlayerImpact(A),playersB=zf29PlayerImpact(B),fatigueA=zf29Fatigue(A),fatigueB=zf29Fatigue(B),importance=zf29Importance(A,B),tactical=zf29Tactical(A,B),h2h=zf29H2H(A,B),similar=zf29Similar(A,B),odds=zf29Odds(A);return {formA,formB,oppA,oppB,playersA,playersB,fatigueA,fatigueB,importance,tactical,h2h,similar,odds,live:liveEventFeatures(live)};
}

function modelPoisson(A,B){
  const fa=formSummary(A.form), fb=formSummary(B.form);
  const homeAdv=.16;
  const momentum=(fa.recentRate-fb.recentRate)*.18;
  const h2h=Array.isArray(A.h2h)&&A.h2h.length ? formSummary(A.h2h,A.team?.id) : null;
  const h2hAdj=h2h ? clamp((h2h.avgGF-h2h.avgGA)*.025,-.10,.10) : 0;
  let hx=(.62*fa.avgGF+.38*fb.avgGA+homeAdv+momentum+h2hAdj)*(1-injuryPenalty(A));
  let ax=(.62*fb.avgGF+.38*fa.avgGA-momentum*.65-h2hAdj*.35)*(1-injuryPenalty(B));
  return {hx:clamp(hx,.20,3.8),ax:clamp(ax,.15,3.4)};
}
function modelElo(A,B){
  const ea=eloFromIntel(A),eb=eloFromIntel(B),diff=ea-eb+55;
  return clamp(1/(1+Math.pow(10,-diff/400)),.03,.97);
}
function seededRandom(seed){let t=(seed>>>0)||1;return()=>{t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296};}
function samplePoisson(lambda,rng){const L=Math.exp(-lambda);let k=0,p=1;do{k++;p*=rng();}while(p>L&&k<15);return k-1;}
function runMonteCarlo(hx,ax,eloHome,iterations=100000){
  iterations=Math.max(10000,Math.min(250000,Math.floor(iterations)));
  const rng=seededRandom(Math.round(hx*1e5)^Math.round(ax*1e5)^Math.round(eloHome*1e5));
  let hw=0,d=0,aw=0,totalH=0,totalA=0,bts=0,over25=0,best={},over15=0,under15=0;
  for(let i=0;i<iterations;i++){
    const h=samplePoisson(hx,rng),a=samplePoisson(ax,rng),key=`${h}-${a}`;
    totalH+=h;totalA+=a;if(h>a)hw++;else if(h===a)d++;else aw++;if(h>0&&a>0)bts++;if(h+a>2)over25++;if(h+a>1)over15++;else under15++;best[key]=(best[key]||0)+1;
  }
  let bestScore='0-0',bestCount=0;Object.entries(best).forEach(([k,v])=>{if(v>bestCount){bestCount=v;bestScore=k;}});
  return {iterations,home:hw/iterations,draw:d/iterations,away:aw/iterations,avgH:totalH/iterations,avgA:totalA/iterations,btts:bts/iterations,over25:over25/iterations,over15:over15/iterations,under15:under15/iterations,best:bestScore.split('-').map(Number),bestScoreProb:bestCount/iterations};
}
function calibrationPenalty(A,B){

  const n=Math.min(20,(A?.form?.length||0)+(B?.form?.length||0));
  return clamp(.10-(n*.0025),.035,.10);
}
function ensemblePrediction(mc,poi,elo,A,B){
  const uncertainty=calibrationPenalty(A,B);
  const cal=readCalibration()?.best;
  const learned=adaptiveWeights();
  const mcW=clamp(safeNum(learned.mc,cal?.mcWeight||.55),.35,.85);
  const poiW=clamp(safeNum(learned.poisson,cal?.poissonWeight||.25),.10,.50);
  const eloW=clamp(1-mcW-poiW,.05,.35);
  const rawH=mc.home*mcW+poi.home*poiW+elo*eloW;
  const rawA=mc.away*mcW+poi.away*poiW+(1-elo)*eloW;
  const rawD=mc.draw*mcW+poi.draw*poiW+(1-Math.max(elo,1-elo))*eloW;
  const h=rawH*(1-uncertainty)+1/3*uncertainty,a=rawA*(1-uncertainty)+1/3*uncertainty,d=rawD*(1-uncertainty)+1/3*uncertainty;
  const sum=h+a+d||1;return {home:h/sum,draw:d/sum,away:a/sum,uncertainty,weights:{mc:mcW,poisson:poiW,elo:eloW}};
}
function liveEventFeatures(live){
  const e=live?._liveStats||{};
  const shots=safeNum(e.shots), shotsOn=safeNum(e.shotsOn), corners=safeNum(e.corners), dangerous=safeNum(e.dangerous);
  const hs=safeNum(live?.goals?.home), as=safeNum(live?.goals?.away);
  const elapsed=clamp(safeNum(live?.fixture?.status?.elapsed),1,120);
  const intensity=clamp((shotsOn*.055+shots*.018+corners*.018+dangerous*.006),0,.55);
  const goalRate=clamp((hs+as)/elapsed*90,0,8);
  return {shots,shotsOn,corners,dangerous,elapsed,intensity,goalRate};
}
function empiricalGoalModel(A,B,live=null){
  const fa=formSummary(A.form),fb=formSummary(B.form);
  const recent=(fa.avgGF+fa.avgGA+fb.avgGF+fb.avgGA)/2;
  const base=Math.max(.35,recent);
  const lf=liveEventFeatures(live);
  const pace=live ? clamp(1+lf.intensity+Math.max(0,lf.goalRate-2)*.035, .72, 1.85) : 1;
  return {hx:clamp((.55*fa.avgGF+.45*fb.avgGA+.12)*pace,.15,5.2),ax:clamp((.55*fb.avgGF+.45*fa.avgGA)*pace,.12,4.8)};
}
function liveAdjustment(base,live){
  if(!live)return base;
  const hs=safeNum(live.goals?.home),as=safeNum(live.goals?.away),lf=liveEventFeatures(live);
  const remaining=clamp((95-lf.elapsed)/95,.02,1);


  const pressure=1+lf.intensity+Math.max(0,lf.goalRate-2)*.04;
  return {hx:clamp(hs+base.hx*remaining*pressure,.05,7),ax:clamp(as+base.ax*remaining*pressure,.05,7)};
}
function blendGoalModels(A,B,live=null){
  const m1=modelPoisson(A,B),m2=empiricalGoalModel(A,B,live);
  const hx=clamp(m1.hx*.58+m2.hx*.42,.12,6),ax=clamp(m1.ax*.58+m2.ax*.42,.10,5.5);
  return liveAdjustment({hx,ax},live);
}
const ZF_LEARNING_KEY='zfoot-adaptive-learning-v1';
function readAdaptiveLearning(){try{const d=JSON.parse(localStorage.getItem(ZF_LEARNING_KEY)||'null');return d&&typeof d==='object'?d:{predictions:0,correct:0,exact:0,brier:0,homeBias:0,mcWeight:.55,poissonWeight:.25};}catch(_){return {predictions:0,correct:0,exact:0,brier:0,homeBias:0,mcWeight:.55,poissonWeight:.25};}}
function saveAdaptiveLearning(d){try{localStorage.setItem(ZF_LEARNING_KEY,JSON.stringify(d));}catch(_){}return d;}
function adaptiveWeights(){const d=readAdaptiveLearning();const n=Math.max(0,Number(d.predictions||0));const learned=clamp(Math.min(.12,n*.0025),0,.12);const mc=clamp(Number(d.mcWeight||.55)+learned*(Number(d.correct||0)/Math.max(1,n)-.5),.35,.75);const poi=clamp(Number(d.poissonWeight||.25)+learned*(.5-Number(d.correct||0)/Math.max(1,n)),.15,.40);return {mc,poisson:poi};}
function recordAdaptiveResult(prediction,match){
  const hg=safeNum(match?.goals?.home),ag=safeNum(match?.goals?.away);if(match?.goals?.home==null||match?.goals?.away==null)return;
  const actual=hg>ag?'home':hg===ag?'draw':'away';const p={home:safeNum(prediction?.home),draw:safeNum(prediction?.draw),away:safeNum(prediction?.away)};const predicted=Math.max(p.home,p.draw,p.away)===p.home?'home':Math.max(p.home,p.draw,p.away)===p.draw?'draw':'away';
  const d=readAdaptiveLearning();if(d.lastFixtures&&d.lastFixtures[String(match.fixture?.id)])return;
  d.predictions=Number(d.predictions||0)+1;if(predicted===actual)d.correct=Number(d.correct||0)+1;if(Number(prediction?.best?.h)===hg&&Number(prediction?.best?.a)===ag)d.exact=Number(d.exact||0)+1;
  const y={home:0,draw:0,away:0};y[actual]=1;const br=((p.home-y.home)**2+(p.draw-y.draw)**2+(p.away-y.away)**2);d.brier=(Number(d.brier||0)*(d.predictions-1)+br)/d.predictions;
  const lr=clamp(.02/(1+Math.sqrt(d.predictions)/8),.004,.02);const direction=predicted===actual?1:-1;d.mcWeight=clamp(Number(d.mcWeight||.55)+direction*lr,.35,.75);d.poissonWeight=clamp(Number(d.poissonWeight||.25)-direction*lr*.45,.15,.40);
  d.lastFixtures=d.lastFixtures||{};d.lastFixtures[String(match.fixture?.id)]=Date.now();const keys=Object.keys(d.lastFixtures);if(keys.length>300)keys.sort((a,b)=>d.lastFixtures[a]-d.lastFixtures[b]).slice(0,keys.length-300).forEach(k=>delete d.lastFixtures[k]);saveAdaptiveLearning(d);
  try{localStorage.setItem('zfoot-model-calibration',JSON.stringify({savedAt:Date.now(),best:{mcWeight:d.mcWeight,poissonWeight:d.poissonWeight,accuracy:d.correct/d.predictions,brier:d.brier,logLoss:0,matches:d.predictions}}));}catch(_){}
}
function adaptiveLearningLabel(){const d=readAdaptiveLearning();return `${Number(d.predictions||0)} prédictions apprises · ${Number(d.correct||0)} correctes`}

const ZF_DNA_KEY='zfoot-prediction-dna-v29';
const ZF_CAL_KEY='zfoot-context-calibration-v29';
function zf28norm(v){return String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function zf28dataAudit(A,B,live){
 const af=A?.form?.length||0,bf=B?.form?.length||0,injA=A?.injuries?.length||0,injB=B?.injuries?.length||0,lf=liveEventFeatures(live);let score=35;
 score+=Math.min(25,(af+bf)*1.5);score+=injA+injB>0?8:0;score+=live?Math.min(22,(lf.shots+lf.shotsOn+lf.corners+lf.dangerous)*.18):0;
 const issues=[];if(af<5)issues.push('forme A limitée');if(bf<5)issues.push('forme B limitée');if(!A?.team?.id)issues.push('identifiant A absent');if(!B?.team?.id)issues.push('identifiant B absent');if(!live&&af+bf<10)issues.push('historique court');
 return {score:clamp(Math.round(score),20,98),issues,history:af+bf,live:!!live};
}
function zf28context(A,B,live){const comp=A?.team?.league||A?.league?.name||B?.team?.league||'global';return `${zf28norm(comp)}|${live?'live':'prematch'}|${A?.form?.length||0}-${B?.form?.length||0}`}
function zf28dna(A,B,p,live,audit){
 const dna={version:'29.0',createdAt:Date.now(),mode:live?'live':'pre-match',home:A?.team?.name||A?.name||'Équipe A',away:B?.team?.name||B?.name||'Équipe B',context:zf28context(A,B,live),dataScore:audit.score,issues:audit.issues,probabilities:{home:+p.home.toFixed(4),draw:+p.draw.toFixed(4),away:+p.away.toFixed(4)},xg:{home:+p.xgHome.toFixed(2),away:+p.xgAway.toFixed(2)},best:p.best,confidence:p.confidence,modelAgreement:+(1-Math.abs((p.mc?.home||0)-(p.poisson?.home||0))).toFixed(3),liveFeatures:p.liveFeatures||null};
 try{const old=JSON.parse(localStorage.getItem(ZF_DNA_KEY)||'[]');old.unshift(dna);localStorage.setItem(ZF_DNA_KEY,JSON.stringify(old.slice(0,500)))}catch(_){} return dna;
}
function zf28learningState(){try{return JSON.parse(localStorage.getItem(ZF_CAL_KEY)||'null')||{contexts:{},calibration:null,version:1}}catch(_){return {contexts:{},calibration:null,version:1}}}
function zf28saveLearning(x){try{localStorage.setItem(ZF_CAL_KEY,JSON.stringify(x))}catch(_){}return x}
function zf28learnResult(dna,actual){if(!dna||!actual)return;const st=zf28learningState(),k=dna.context||'global',c=st.contexts[k]||{n:0,correct:0,brier:0,exact:0};const pred=dna.probabilities||{};const y={home:0,draw:0,away:0};y[actual]=1;const b=(pred.home-y.home)**2+(pred.draw-y.draw)**2+(pred.away-y.away)**2;c.n++;c.correct+=Math.max(pred.home,pred.draw,pred.away)==pred[actual]?1:0;c.brier=(c.brier*(c.n-1)+b)/c.n;c.exact+=dna.best?.h===dna.result?.h&&dna.best?.a===dna.result?.a?1:0;st.contexts[k]=c;zf28saveLearning(st)}
function zf28calibrationReport(){const st=zf28learningState(),rows=Object.entries(st.contexts);const n=rows.reduce((s,[,v])=>s+v.n,0),b=n?rows.reduce((s,[,v])=>s+v.brier*v.n,0)/n:0;return {contexts:rows.length,matches:n,brier:b,accuracy:n?rows.reduce((s,[,v])=>s+v.correct,0)/n:0}}
function computePrediction(homeIntel,awayIntel,live=null){
 const A=homeIntel||{},B=awayIntel||{},audit=zf28dataAudit(A,B,live),features=zf29featurePack(A,B,live,audit);
 const goals=blendGoalModels(A,B,live),elo=modelElo(A,B),poi=scoreProbability(goals.hx,goals.ax),mc=runMonteCarlo(goals.hx,goals.ax,elo,30000);
 const formModel=(()=>{const fa=features.formA,fb=features.formB;let h=.5+(fa.pointsRate-fb.pointsRate)*.35+(fa.avgGF-fb.avgGF)*.06+(fb.avgGA-fa.avgGA)*.05+features.oppA.adjustment-features.oppB.adjustment;h=clamp(h,.05,.95);return {home:h,away:1-h,draw:clamp(.25-Math.abs(h-.5)*.2,.08,.30)}})();
 const tacticalModel=(()=>{const e=features.tactical.homeEdge;let h=clamp(.5+e*.12,.12,.88),a=1-h,d=clamp(.22-Math.abs(e)*.04,.08,.28);const s=h+a+d;return {home:h/s,draw:d/s,away:a/s}})();
 const h2hModel=features.h2h.sample>=3?{home:features.h2h.homeRate,draw:features.h2h.drawRate,away:features.h2h.awayRate}:null;
 const principal=ensemblePrediction(mc,poi,elo,A,B);const models={principal,forme:formModel,elo:{home:elo,draw:1-Math.max(elo,1-elo),away:1-elo},tactique:tacticalModel,h2h:h2hModel};
 const consensus=zf29Consensus(models); let p=consensus||principal;
 if(features.odds){p={home:p.home*.82+features.odds.home*.18,draw:p.draw*.82+features.odds.draw*.18,away:p.away*.82+features.odds.away*.18};const s=p.home+p.draw+p.away;p.home/=s;p.draw/=s;p.away/=s;}
 const quality=zf29Quality(A,B,audit,features);
 const proprietary=window.ZF_PROPRIETARY?.attach(A,B,p,quality,live)||null;
 if(proprietary){p={home:proprietary.combined.home,draw:proprietary.combined.draw,away:proprietary.combined.away};models.zfootTheory={home:proprietary.home,draw:proprietary.draw,away:proprietary.away};}
 const status=zf29Status(quality,p),zFootScore=clamp(Math.round(quality.score*.58+(Math.max(p.home,p.draw,p.away)*100)*.27+(proprietary?proprietary.confidence*100:50)*.15),0,100);
 const best=mc.best||[0,0],confidence=clamp(Math.max(p.home,p.draw,p.away)*(quality.canRecommend?1:.65)*(proprietary?.confidence||1),.20,.94);
 const out={...p,best:{h:best[0],a:best[1]},xgHome:goals.hx,xgAway:goals.ax,formA:formSummary(A.form,A.team?.id),formB:formSummary(B.form,B.team?.id),injuriesA:(A.injuries||[]).length,injuriesB:(B.injuries||[]).length,mc,poisson:poi,elo,engineVersion:typeof ZF_ENGINE_VERSION!=='undefined'?ZF_ENGINE_VERSION:'Z-Foot',confidence,models,liveFeatures:live?liveEventFeatures(live):null,dataAudit:audit,zFootScore,predictionDNA:null,features,consensus,quality,status,zfootTheory:proprietary};
 out.predictionDNA=zf28dna(A,B,out,live,audit);return out;
}

function backtestHistorical(fixtures){
  const rows=Array.isArray(fixtures)?fixtures.filter(f=>['FT','AET','PEN'].includes(f.fixture?.status?.short)):[];
  const byTeam=new Map();
  for(const f of rows){
    const h=f.teams?.home?.id,a=f.teams?.away?.id;if(!h||!a)continue;
    for(const [id,gf,ga] of [[h,f.goals?.home,f.goals?.away],[a,f.goals?.away,f.goals?.home]]){
      if(!byTeam.has(id))byTeam.set(id,[]);
      byTeam.get(id).push({date:f.fixture?.date,gf:safeNum(gf),ga:safeNum(ga),result:safeNum(gf)>safeNum(ga)?'W':safeNum(gf)===safeNum(ga)?'D':'L'});
    }
  }
  let total=0,correct=0,brier=0,logloss=0; const details=[];
  const ordered=rows.slice().sort((a,b)=>new Date(a.fixture?.date||0)-new Date(b.fixture?.date||0));
  for(const f of ordered){
    const h=f.teams?.home?.id,a=f.teams?.away?.id;if(!h||!a)continue;
    const hp=(byTeam.get(h)||[]).filter(g=>new Date(g.date)<new Date(f.fixture?.date||0)).slice(-20);
    const ap=(byTeam.get(a)||[]).filter(g=>new Date(g.date)<new Date(f.fixture?.date||0)).slice(-20);
    if(hp.length<5||ap.length<5)continue;
    const A={form:hp,team:{id:h}},B={form:ap,team:{id:a}};
    const base=modelPoisson(A,B),poi=scoreProbability(base.hx,base.ax),mc=runMonteCarlo(base.hx,base.ax,.5,20000);
    const probs=[mc.home*.7+poi.home*.3,mc.draw*.7+poi.draw*.3,mc.away*.7+poi.away*.3],sum=probs.reduce((x,y)=>x+y,0),p=probs.map(x=>x/sum);
    const actual=safeNum(f.goals?.home)>safeNum(f.goals?.away)?0:safeNum(f.goals?.home)===safeNum(f.goals?.away)?1:2;
    correct+=p.indexOf(Math.max(...p))===actual?1:0;brier+=brierScore(p,actual);logloss+=logLossScore(p,actual);total++;
    if(details.length<500)details.push({fixture:f.fixture?.id,predicted:p.indexOf(Math.max(...p)),actual,probabilities:p});
  }
  return {matches:total,accuracy:total?correct/total:0,brier:total?brier/total:0,logLoss:total?logloss/total:0,details};
}

function brierScore(probs,actual){const y=[0,0,0];y[actual]=1;return probs.reduce((s,p,i)=>s+(p-y[i])**2,0);}
function logLossScore(probs,actual){return -Math.log(Math.max(probs[actual],1e-12));}
function walkForwardBacktest(fixtures,{minHistory=5,maxMatches=100}={}){
  const rows=Array.isArray(fixtures)?fixtures.filter(f=>['FT','AET','PEN'].includes(f.fixture?.status?.short)).sort((a,b)=>new Date(a.fixture.date)-new Date(b.fixture.date)) : [];
  let correct=0,brier=0,logloss=0,total=0; const details=[];
  for(let i=minHistory;i<Math.min(rows.length,maxMatches+minHistory);i++){
    const past=rows.slice(0,i);
    const hGames=past.map(f=>({date:f.fixture?.date,gf:f.goals?.home,ga:f.goals?.away,result:safeNum(f.goals?.home)>safeNum(f.goals?.away)?'W':safeNum(f.goals?.home)===safeNum(f.goals?.away)?'D':'L'}));
    const aGames=past.map(f=>({date:f.fixture?.date,gf:f.goals?.away,ga:f.goals?.home,result:safeNum(f.goals?.away)>safeNum(f.goals?.home)?'W':safeNum(f.goals?.away)===safeNum(f.goals?.home)?'D':'L'}));
    const A={form:hGames},B={form:aGames};
    const base=modelPoisson(A,B), poi=scoreProbability(base.hx,base.ax), mc=runMonteCarlo(base.hx,base.ax,.5,20000);
    const probs=[mc.home*.7+poi.home*.3,mc.draw*.7+poi.draw*.3,mc.away*.7+poi.away*.3]; const sum=probs.reduce((a,b)=>a+b,0); const p=probs.map(x=>x/sum);
    const hg=safeNum(rows[i].goals?.home),ag=safeNum(rows[i].goals?.away),actual=hg>ag?0:hg===ag?1:2,pred=p.indexOf(Math.max(...p));
    correct+=pred===actual?1:0;brier+=brierScore(p,actual);logloss+=logLossScore(p,actual);total++;details.push({fixture:rows[i].fixture?.id,predicted:pred,actual,probabilities:p});
  }
  return {matches:total,accuracy:total?correct/total:0,brier:total?brier/total:0,logLoss:total?logloss/total:0,details};
}
function autoCalibrateFromHistory(fixtures){
  const rows=Array.isArray(fixtures)?fixtures.filter(f=>['FT','AET','PEN'].includes(f.fixture?.status?.short)).sort((a,b)=>new Date(a.fixture.date)-new Date(b.fixture.date)):[];
  const candidates=[.45,.55,.65,.75,.85,.95]; let best=null;
  for(const w of candidates){
    let brier=0,logloss=0,total=0,correct=0;
    for(let i=5;i<rows.length;i++){
      const past=rows.slice(0,i);
      const hg=past.map(f=>({date:f.fixture?.date,gf:f.goals?.home,ga:f.goals?.away,result:safeNum(f.goals?.home)>safeNum(f.goals?.away)?'W':safeNum(f.goals?.home)===safeNum(f.goals?.away)?'D':'L'}));
      const ag=past.map(f=>({date:f.fixture?.date,gf:f.goals?.away,ga:f.goals?.home,result:safeNum(f.goals?.away)>safeNum(f.goals?.home)?'W':safeNum(f.goals?.away)===safeNum(f.goals?.home)?'D':'L'}));
      const base=modelPoisson({form:hg},{form:ag}), poi=scoreProbability(base.hx,base.ax), mc=runMonteCarlo(base.hx,base.ax,.5,10000);
      const p=[mc.home*w+poi.home*(1-w),mc.draw*w+poi.draw*(1-w),mc.away*w+poi.away*(1-w)],sum=p.reduce((a,b)=>a+b,0),probs=p.map(x=>x/sum);
      const actual=safeNum(rows[i].goals?.home)>safeNum(rows[i].goals?.away)?0:safeNum(rows[i].goals?.home)===safeNum(rows[i].goals?.away)?1:2;
      correct+=probs.indexOf(Math.max(...probs))===actual?1:0;brier+=brierScore(probs,actual);logloss+=logLossScore(probs,actual);total++;
    }
    if(total){const score=brier/total; if(!best||score<best.score)best={score,mcWeight:w,poissonWeight:1-w,accuracy:correct/total,brier:score,logLoss:logloss/total,matches:total};}
  }
  const result=best||{score:0,mcWeight:.7,poissonWeight:.3,accuracy:0,brier:0,logLoss:0,matches:0};
  try{localStorage.setItem('zfoot-model-calibration',JSON.stringify({savedAt:Date.now(),best:result}));}catch(_){}
  return {best:result,metrics:result};
}
function readCalibration(){try{return JSON.parse(localStorage.getItem('zfoot-model-calibration')||'null');}catch(_){return null;}}
window.ZFootPredictionDNA={read:()=>{try{return JSON.parse(localStorage.getItem(ZF_DNA_KEY)||'[]')}catch(_){return[]}},calibration:zf28calibrationReport,learn:zf28learnResult};
window.ZFootEngine={version:ZF_ENGINE_VERSION,runMonteCarlo,computePrediction,backtestHistorical,walkForwardBacktest,autoCalibrateFromHistory,readCalibration};
function tempJsonFile(data){ const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),url=URL.createObjectURL(blob); return {async read(){return fetch(url).then(r=>r.json())},cleanup(){URL.revokeObjectURL(url)}}; }
async function simulateMatch(){
  const root=document.getElementById('simulation-root');if(!root)return; const type=document.getElementById('sim-type')?.value||'club',qa=document.getElementById('sim-a')?.value.trim(),qb=document.getElementById('sim-b')?.value.trim();
  if(!qa||!qb){root.innerHTML='<div class="ai-error">Entre deux clubs ou pays réels.</div>';return;}
  root.innerHTML='<div class="ai-loading"><span></span> Z-Foot collecte les données puis lance 100 000 simulations…</div>';
  try{const[A,B]=await Promise.all([resolveSimulationTeam(qa,type),resolveSimulationTeam(qb,type)]);if(A.id===B.id)throw new Error('Les deux recherches correspondent à la même équipe.');const[ia,ib]=await Promise.all([collectTeamIntel(A,B,{includeSquad:true}),collectTeamIntel(B,A,{includeSquad:true})]);const temp=tempJsonFile({generatedAt:new Date().toISOString(),home:ia,away:ib});let dataset;try{dataset=await temp.read();}finally{temp.cleanup();}const pred=await computePrediction(dataset.home,dataset.away);PRED_STATE.simulation={A,B,ia,ib,pred,updatedAt:Date.now()};root.innerHTML=renderSimulationResult(PRED_STATE.simulation);}catch(err){root.innerHTML=`<div class="ai-error">${escapeHTML(err.message||'Simulation impossible.')}</div>`;}
}
function renderSimulationResult(d){
  const{A,B,ia,ib,pred}=d,winner=pred.home>=pred.away?(pred.home>=pred.draw?A:B):(pred.away>=pred.draw?B:A),web=list=>list.slice(0,4).map(x=>`<a href="${escapeHTML(x.link)}" target="_blank" rel="noopener noreferrer"><b>${escapeHTML(x.title)}</b><small>${escapeHTML(x.source||'Web')} · ${escapeHTML(x.date||'')}</small></a>`).join('')||'<small>Aucune information récente trouvée.</small>';
  return `<div class="prediction-result"><div class="vs-head"><div class="team-box"><div class="crest"><img src="${escapeHTML(A.logo)}" alt=""></div><span>${escapeHTML(A.name)}</span></div><div class="vs-mid">VS</div><div class="team-box"><div class="crest"><img src="${escapeHTML(B.logo)}" alt=""></div><span>${escapeHTML(B.name)}</span></div></div><div class="final-score"><span>Score final le plus probable</span><b>${pred.best.h} - ${pred.best.a}</b><small>${escapeHTML(winner.name)} ressort devant · ${Math.round(Math.max(pred.home,pred.away,pred.draw)*100)}%</small></div><div class="prediction-probs"><div><b>${Math.round(pred.home*100)}%</b><span>Victoire ${escapeHTML(A.name)}</span></div><div><b>${Math.round(pred.draw*100)}%</b><span>Nul</span></div><div><b>${Math.round(pred.away*100)}%</b><span>Victoire ${escapeHTML(B.name)}</span></div></div><div class="intel-grid"><div><b>100 000 simulations</b><small>Monte-Carlo · ${escapeHTML(pred.engineVersion)}</small></div><div><b>Scénario moyen</b><small>${pred.mc.avgH.toFixed(2)} - ${pred.mc.avgA.toFixed(2)} buts</small></div><div><b>BTTS</b><small>${Math.round(pred.mc.btts*100)}%</small></div><div><b>Over 2,5</b><small>${Math.round(pred.mc.over25*100)}%</small></div></div><div class="intel-grid"><div><b>${escapeHTML(A.name)}</b><small>Forme ${pred.formA.wins}V · ${pred.formA.draws}N · ${pred.formA.losses}D · ${pred.formA.gf} buts · ${pred.formA.ga} encaissés</small><small>${pred.injuriesA} indisponibilité(s) signalée(s) · effectif chargé ${ia.squad?.length||0}</small></div><div><b>${escapeHTML(B.name)}</b><small>Forme ${pred.formB.wins}V · ${pred.formB.draws}N · ${pred.formB.losses}D · ${pred.formB.gf} buts · ${pred.formB.ga} encaissés</small><small>${pred.injuriesB} indisponibilité(s) signalée(s) · effectif chargé ${ib.squad?.length||0}</small></div></div><div class="ai-web-grid"><div class="ai-web"><div class="ai-sub">WEB · ${escapeHTML(A.name)}</div>${web(ia.news)}</div><div class="ai-web"><div class="ai-sub">WEB · ${escapeHTML(B.name)}</div>${web(ib.news)}</div></div><div class="zf28-score"><div><b>${pred.zFootScore||0}/100</b><span>Z-Foot Score · qualité + accord des modèles</span></div><div><b>${pred.dataAudit?.score||0}/100</b><span>Données disponibles</span></div><div><b>${pred.predictionDNA?.version||'29.0'}</b><span>Prediction DNA</span></div></div><div class="zf28-dna-mini"><b>Prediction DNA</b><small>${escapeHTML(pred.predictionDNA?.context||'contexte général')} · ${pred.predictionDNA?.issues?.length?escapeHTML(pred.predictionDNA.issues.join(', ')):'aucune anomalie détectée'}</small></div><div class="zf29-quality ${pred.status?.kind||'mid'}"><b>${escapeHTML(pred.status?.label||'Qualité des données moyenne')}</b><span>${pred.quality?.score||0}/100 · ${pred.consensus?.count||0} modèles · Similarité ${Math.round((pred.features?.similar?.similarity||0)*100)}%</span></div><div class="zf29-grid"><div><b>Forme détaillée</b><small>${pred.features?.formA?.sample||0} matchs · ${Math.round((pred.features?.formA?.pointsRate||0)*100)}% points</small></div><div><b>Force adversaires</b><small>${(pred.features?.oppA?.sample||0)+(pred.features?.oppB?.sample||0)} évaluations disponibles</small></div><div><b>Joueurs</b><small>${pred.features?.playersA?.missing||0} abs. · ${pred.features?.playersB?.missing||0} abs.</small></div><div><b>Tactique</b><small>${escapeHTML(pred.features?.tactical?.styleA||'—')} / ${escapeHTML(pred.features?.tactical?.styleB||'—')}</small></div><div><b>Contexte</b><small>${pred.features?.importance?.known?'Classement/contexte intégré':'Contexte limité'}</small></div><div><b>Confrontations</b><small>${pred.features?.h2h?.sample||0} H2H intégrés</small></div><div><b>Apprentissage</b><small>${adaptiveLearningLabel()}</small></div></div><small class="prediction-disclaimer">Analyse statistique basée sur les données accessibles au moment de la simulation. Une prédiction ne garantit jamais le résultat réel.</small></div>`;
}
function readLiveCache(){ try{const x=JSON.parse(localStorage.getItem('zfoot-live-cache-v2')||'null'); if(x&&Array.isArray(x.items)) return x; }catch(_){} return null; }
function writeLiveCache(){ try{localStorage.setItem('zfoot-live-cache-v2',JSON.stringify({savedAt:LIVE_STATE.updatedAt,items:LIVE_STATE.items}));}catch(_){} }
{ const cached=readLiveCache(); if(cached){ LIVE_STATE.items=cached.items; LIVE_STATE.updatedAt=Number(cached.savedAt||0); } }

const ZF_NOTIFY_KEY='zfoot-notified-v2';
function zfNotifyStore(){try{return JSON.parse(localStorage.getItem(ZF_NOTIFY_KEY)||'{}')}catch(_){return {}}}
function zfRememberNotification(id){
  const s=zfNotifyStore();s[id]=Date.now();
  const keys=Object.keys(s).sort((a,b)=>s[b]-s[a]).slice(0,300);
  const out={};keys.forEach(k=>out[k]=s[k]);try{localStorage.setItem(ZF_NOTIFY_KEY,JSON.stringify(out))}catch(_){}
}
async function enableNotifications(){
  if(!window.isSecureContext && location.hostname!=='localhost'){alert('Les notifications du téléphone nécessitent HTTPS. Ouvre Z-Foot avec une adresse HTTPS.');return false;}
  if(!('Notification' in window)){alert('Les notifications ne sont pas disponibles dans ce navigateur.');return false;}
  try{
    if('serviceWorker' in navigator){await navigator.serviceWorker.register('./sw.js',{scope:'./'});}
    const p=Notification.permission==='granted'?'granted':await Notification.requestPermission();
    if(p==='granted'){localStorage.setItem('zfoot-notifications-enabled','1');
      try{const reg=await navigator.serviceWorker.ready; if(reg.showNotification) await reg.showNotification('Z-Foot',{body:'Notifications activées.',icon:'image.png',badge:'logo.svg',tag:'zfoot-enabled'});}
      catch(_){try{new Notification('Z-Foot',{body:'Notifications activées.',icon:'image.png'});}catch(__){}}
      return true;
    }
  }catch(e){console.error(e)}
  return false;
}
function favoriteMatchesEntity(m){
  if(!MY_FAVORITES.length) return false;
  const hay=[m.teams?.home?.name,m.teams?.away?.name,m.teams?.home?.country,m.teams?.away?.country,m.league?.country].filter(Boolean).join(' ').toLowerCase();
  return MY_FAVORITES.some(f=>[f.name,f.country,f.nationality].filter(Boolean).some(v=>hay.includes(String(v).toLowerCase())));
}
function findFinishedFixtureLocally(id){
  const pools=[...(ZF_CALENDAR_MATCHES||[]),...(FAVORITE_MATCHES||[])];
  const hit=pools.find(x=>String(x.fixture?.id||'')===String(id)&&x.goals?.home!=null&&x.goals?.away!=null);if(hit)return hit;
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(!k.includes('/fixtures'))continue;const x=JSON.parse(localStorage.getItem(k)||'null')?.data?.response;if(Array.isArray(x)){const f=x.find(v=>String(v.fixture?.id||'')===String(id)&&v.goals?.home!=null&&v.goals?.away!=null);if(f)return f;}}}catch(_){}
  return null;
}
function learnFromFinishedMatch(id,match){
  const pred=(PRED_STATE.live||[]).find(x=>String(x.m?.fixture?.id||'')===String(id))?.pred;if(pred&&match)recordAdaptiveResult(pred,match);
}
function notifyLiveChanges(previous,current){
  const old=new Map((previous||[]).map(m=>[String(m.fixture?.id),m]));
  (previous||[]).forEach(m=>{const id=String(m.fixture?.id||'');const now=(current||[]).find(x=>String(x.fixture?.id||'')===id);if(!now){const finished=findFinishedFixtureLocally(id);if(finished)learnFromFinishedMatch(id,finished);}});
  (current||[]).forEach(m=>{const st=String(m.fixture?.status?.short||'').toUpperCase();if(['FT','AET','PEN'].includes(st))learnFromFinishedMatch(String(m.fixture?.id||''),m);});
  (current||[]).filter(favoriteMatchesEntity).forEach(m=>{
    const id=String(m.fixture?.id),before=old.get(id),h=m.teams?.home?.name||'Équipe',a=m.teams?.away?.name||'Équipe',name=`${h} - ${a}`;
    if(!before){
      zfPush('Z-Foot · Match en direct',`${name} · ${m.goals?.home??0}-${m.goals?.away??0}`,'live-start-'+id);
      zfPush('Z-Foot · Prédiction disponible',`Venez faire votre prédiction : ${name}`,'prediction-'+id);
      return;
    }
    const oldScore=`${before.goals?.home??0}-${before.goals?.away??0}`,newScore=`${m.goals?.home??0}-${m.goals?.away??0}`;
    if(oldScore!==newScore) zfPush('Z-Foot · BUT',`${name} · ${newScore}`,'goal-'+id+'-'+newScore);
    const os=before.fixture?.status?.short,ns=m.fixture?.status?.short;
    if(os!==ns&&ns==='HT')zfPush('Z-Foot · Mi-temps',name,'ht-'+id);
    if(os!==ns&&['FT','AET','PEN'].includes(ns))zfPush('Z-Foot · Fin du match',`${name} · ${newScore}`,'ft-'+id);
  });
}
function notifyUpcomingFavorites(){
  const now=Date.now();
  FAVORITE_MATCHES.filter(favoriteMatchesEntity).forEach(m=>{
    const ts=new Date(m.fixture?.date||'').getTime();if(!Number.isFinite(ts))return;
    const diff=ts-now;
    if(diff>0&&diff<24*60*60*1000){
      const h=m.teams?.home?.name||'Équipe',a=m.teams?.away?.name||'Équipe';
      zfPush('Z-Foot · Match à venir',`${h} - ${a} commence bientôt`,'upcoming-'+m.fixture.id);
      if(diff<60*60*1000) zfPush('Z-Foot · Faites votre prédiction',`Venez faire votre prédiction : ${h} - ${a}`,'prediction-upcoming-'+m.fixture.id);
    }
  });
}


const ZF_FREE_LIVE_LEAGUES=['eng.1','fra.1','esp.1','ger.1','ita.1','por.1','ned.1','bel.1','usa.1','uefa.champions'];
async function zfFetchJSON(url,ttl=60000){
  const key='zfoot-free-'+url;
  const cached=cacheRead(key,ttl); if(cached)return cached;
  const r=await fetch(url,{headers:{Accept:'application/json'},signal:zfTimeout(10000)});
  if(!r.ok)throw new Error('Source live gratuite HTTP '+r.status);
  const j=await r.json(); cacheWrite(key,j); return j;
}
function zfEspnMinute(status){
  const text=String(status?.displayClock||'');
  const m=text.match(/^(\d+):/); if(m)return Number(m[1]);
  if(status?.period===1)return 45;
  if(status?.period===2)return 90;
  return 0;
}
function normalizeEspnEvent(ev,leagueCode){
  const c=ev?.competitions?.[0]; if(!c)return null;
  const comps=c.competitors||[];
  const home=comps.find(x=>x.homeAway==='home')||comps[0]||{};
  const away=comps.find(x=>x.homeAway==='away')||comps[1]||{};
  const st=c.status||ev.status||{};
  const type=st.type||{};
  const live=type.state==='in';
  if(!live)return null;
  const team=(x)=>({id:x.id||x.team?.id,name:x.team?.displayName||x.team?.name||x.displayName||'Équipe',logo:x.team?.logo||x.team?.logos?.[0]?.href||x.logo||'',country:x.team?.location||''});
  return {fixture:{id:'espn-'+ev.id,date:ev.date,status:{short:'LIVE',long:type.detail||'En direct',elapsed:zfEspnMinute(st),extra:0}},league:{id:'espn-'+leagueCode,name:ev.league?.name||ev.league?.shortName||leagueCode,country:'',logo:ev.league?.logo||''},teams:{home:team(home),away:team(away)},goals:{home:Number(home.score||0),away:Number(away.score||0)},_source:'espn',_espnId:String(ev.id),_leagueCode:leagueCode};
}
async function refreshFreeLiveFallback(){
  const batches=await Promise.allSettled(ZF_FREE_LIVE_LEAGUES.map(async code=>{
    const j=await zfFetchJSON(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard`,55000);
    return (j.events||[]).map(e=>normalizeEspnEvent(e,code)).filter(Boolean);
  }));
  const all=batches.flatMap(x=>x.status==='fulfilled'?x.value:[]); const seen=new Set();
  return all.filter(m=>{const id=m.fixture.id;if(seen.has(id))return false;seen.add(id);return true;});
}

async function refreshLiveMatches(force=false){
  if(LIVE_STATE.loading)return LIVE_STATE.items;
  if(!force&&LIVE_STATE.updatedAt&&Date.now()-LIVE_STATE.updatedAt<LIVE_REFRESH_MS){updateLiveUI();return LIVE_STATE.items;}
  LIVE_STATE.loading=true;
  try{
    const previous=LIVE_STATE.items||[];let items=[];const errors=[];
    try{if(window.ZFootSources?.upgrade?.liveSportmonks)items=await window.ZFootSources.upgrade.liveSportmonks();}catch(e){errors.push(e?.message||'Sportmonks indisponible')}
    if(!items.length){try{items=await refreshFreeLiveFallback();}catch(e){errors.push(e?.message||'Source live gratuite indisponible')}}
    if(!items.length&&API_FOOTBALL.hasKey&&API_FOOTBALL.hasKey()){try{const d=await API_FOOTBALL.live();items=Array.isArray(d.response)?d.response:[];}catch(e){errors.push(e?.message||'API-Football indisponible')}}
    if(!items.length){const stale=readLiveCache();if(stale?.items?.length&&Date.now()-Number(stale.savedAt||0)<5*60*1000)items=stale.items;}
    LIVE_STATE.items=items.sort((a,b)=>String(a.league?.name||'').localeCompare(String(b.league?.name||'')));LIVE_STATE.updatedAt=Date.now();LIVE_STATE.error=LIVE_STATE.items.length?'':(errors[0]||'Aucun match en direct actuellement.');writeLiveCache();notifyLiveChanges(previous,LIVE_STATE.items);zfSmartAlerts(LIVE_STATE.items);refreshHome();
  }catch(err){LIVE_STATE.error=err.message||'Erreur de récupération des matchs en direct.'}
  finally{LIVE_STATE.loading=false}
  updateLiveUI();return LIVE_STATE.items;
}
function displayLiveMinute(m){
  const st=m?.fixture?.status||{};
  const base=safeNum(st.elapsed,0);
  if(!base || ['HT','FT','AET','PEN','PST','CANC','ABD'].includes(st.short)) return st.elapsed!=null?`${st.elapsed}'${st.extra?`+${st.extra}`:''}`:(st.short||'LIVE');
  const elapsedSince=Math.floor((Date.now()-Number(LIVE_STATE.updatedAt||Date.now()))/60000);
  const minute=clamp(base+elapsedSince,0,125);
  return `${minute}'`;
}
function renderLiveMatchRow(m){const st=m.fixture?.status||{},elapsed=displayLiveMinute(m),h=m.teams?.home||{},a=m.teams?.away||{};return `<div class="live-match-row" data-match-id="${escapeHTML(String(m.fixture?.id||''))}"><div class="live-league"><span>${escapeHTML(m.league?.name||'Compétition')}</span><small>${escapeHTML(m.league?.country||'')}</small></div><div class="live-teams"><div><img src="${escapeHTML(h.logo||'')}" alt=""><b>${escapeHTML(h.name||'—')}</b></div><strong>${m.goals?.home??0} - ${m.goals?.away??0}</strong><div><b>${escapeHTML(a.name||'—')}</b><img src="${escapeHTML(a.logo||'')}" alt=""></div></div><div class="live-minute"><i></i>${escapeHTML(elapsed)}</div></div>`;}
function updateLiveUI(){
  const root=document.getElementById('live-root');
  if(root)root.innerHTML=renderEnDirectCard(false);
  const homeRoot=document.getElementById('home-live-root');
  if(homeRoot)renderHomeLive();
  if(document.getElementById('prediction-live-root'))renderLivePredictions();

  document.querySelectorAll('[data-live-count]').forEach(el=>el.textContent=String((LIVE_STATE.items||[]).length));
}
async function getFreeHistoricalIntel(team){
  const key=`zfoot-live-historical-v3-${String(team.name||'').toLowerCase()}`;
  const cached=cacheRead(key,6*60*60*1000); if(cached)return cached;
  let form=[];
  try{
    const d=await ZF_FREE.teamSearch(team.name);
    const t=zfFreeTeamPick(d,team.name);
    if(t){
      const ev=(await ZF_FREE.teamLast(t.idTeam)).events||[];
      form=ev.filter(e=>e&&e.dateEvent).slice(0,15).map(e=>{
        const home=String(e.idHomeTeam)===String(t.idTeam);
        const gf=Number(home?e.intHomeScore:e.intAwayScore),ga=Number(home?e.intAwayScore:e.intHomeScore);
        return {date:e.dateEvent||'',gf:Number.isFinite(gf)?gf:0,ga:Number.isFinite(ga)?ga:0,result:gf>ga?'W':gf===ga?'D':'L',opponent:home?e.strAwayTeam:e.strHomeTeam,competition:e.strLeague||''};
      });
    }
  }catch(_){ }
  // Sportmonks : seconde source structurée avant de consommer API-Football.
  if(!form.length && window.ZFootSources?.sportmonks?.request){
    try{
      const sm=window.ZFootSources.sportmonks;
      const teamSearch=await sm.request('/teams/search/'+encodeURIComponent(team.name),{});
      const st=(teamSearch.data||[])[0];
      if(st?.id){
        const end=new Date(),start=new Date(end.getTime()-210*24*60*60*1000),fmt=d=>d.toISOString().slice(0,10);
        const fx=await sm.request('/fixtures/between/'+fmt(start)+'/'+fmt(end),{include:'participants;scores;league'});
        const rows=(fx.data||[]).filter(f=>(f.participants||[]).some(p=>String(p.id)===String(st.id)));
        form=rows.map(f=>{
          const ps=f.participants||[],home=ps[0],away=ps[1],score=(f.scores||[]).filter(Boolean);
          const hs=score.find(x=>String(x.participant_id)===String(home?.id)&&String(x.description||'').toLowerCase().includes('current'))?.score?.goals ?? score.find(x=>String(x.participant_id)===String(home?.id))?.score?.goals;
          const as=score.find(x=>String(x.participant_id)===String(away?.id)&&String(x.description||'').toLowerCase().includes('current'))?.score?.goals ?? score.find(x=>String(x.participant_id)===String(away?.id))?.score?.goals;
          const isHome=String(home?.id)===String(st.id),gf=Number(isHome?hs:as),ga=Number(isHome?as:hs);
          return {date:f.starting_at||'',gf:Number.isFinite(gf)?gf:0,ga:Number.isFinite(ga)?ga:0,result:gf>ga?'W':gf===ga?'D':'L',opponent:isHome?(away?.name||''): (home?.name||''),competition:f.league?.name||''};
        }).filter(x=>x.date).sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,15);
      }
    }catch(_){ }
  }
  if(!form.length&&team.id){
    try{
      const end=new Date(),start=new Date(end.getTime()-210*24*60*60*1000);
      const fmt=d=>d.toISOString().slice(0,10);
      const d=await API_FOOTBALL.request('/fixtures',{team:team.id,from:fmt(start),to:fmt(end)});
      form=(d.response||[]).filter(f=>['FT','AET','PEN'].includes(f.fixture?.status?.short)).sort((a,b)=>new Date(b.fixture.date)-new Date(a.fixture.date)).slice(0,15).map(f=>{
        const home=String(f.teams?.home?.id)===String(team.id);
        const gf=Number(home?f.goals?.home:f.goals?.away),ga=Number(home?f.goals?.away:f.goals?.home);
        return {date:f.fixture?.date||'',gf:Number.isFinite(gf)?gf:0,ga:Number.isFinite(ga)?ga:0,result:gf>ga?'W':gf===ga?'D':'L',opponent:home?f.teams?.away?.name:f.teams?.home?.name,competition:f.league?.name||''};
      });
    }catch(_){ }
  }
  const out={team,form,h2h:[],injuries:[],squad:[],standings:null,news:[]};
  cacheWrite(key,out);return out;
}
function livePredictionKey(m){
  const id=String(m?.fixture?.id||'');
  const minute=Number(m?.fixture?.status?.elapsed||0);
  return `zfoot-live-pred-${id}-minute-${minute}`;
}
function purgePreviousLivePredictionCache(currentMatches){
  const active=new Set((currentMatches||[]).map(m=>String(m.fixture?.id||'')));
  const currentMinutes=new Map((currentMatches||[]).map(m=>[String(m.fixture?.id||''),Number(m.fixture?.status?.elapsed||0)]));
  try{
    const remove=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';
      if(k.startsWith('zfoot-live-pred-')){
        const parts=k.split('-minute-');
        const id=parts[0].replace('zfoot-live-pred-','');
        const min=Number(parts[1]||-1);
        if(!active.has(id)||currentMinutes.get(id)!==min)remove.push(k);
      }
      if(k.startsWith('zfoot-free-https://site.api.espn.com/')) remove.push(k);
    }
    [...new Set(remove)].forEach(k=>localStorage.removeItem(k));
  }catch(_){ }
}
function purgeFinishedMatchData(){
  const active=new Set((LIVE_STATE.items||[]).map(m=>String(m.fixture?.id||'')));
  try{
    for(let i=localStorage.length-1;i>=0;i--){
      const k=localStorage.key(i)||'';
      if(k.startsWith('zfoot-live-pred-')){
        const id=k.split('-minute-')[0].replace('zfoot-live-pred-','');
        if(!active.has(id))localStorage.removeItem(k);
      }
    }
  }catch(_){ }
}
async function fetchFreeLiveStats(m){
  if(m?._source!=='espn' || !m._leagueCode || !m._espnId) return {};
  const url=`https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(m._leagueCode)}/summary?event=${encodeURIComponent(m._espnId)}`;
  try{
    const j=await zfFetchJSON(url,45000);
    const out={shots:0,shotsOn:0,corners:0,dangerous:0,events:0,homePossession:0,awayPossession:0};
    const rows=[];
    const walk=v=>{
      if(!v)return;
      if(Array.isArray(v)){v.forEach(walk);return;}
      if(typeof v!=='object')return;
      if(v.name&&v.value!=null)rows.push({name:String(v.name),value:v.value,team:v.team});
      Object.values(v).forEach(walk);
    };
    walk(j.boxscore?.teams||j.boxscore||j);
    const add=(needle,key)=>{const found=rows.filter(x=>needle.test(x.name)); if(found.length){out[key]=found.reduce((sum,x)=>sum+safeNum(String(x.value).replace('%','')),0);}};
    add(/total shots|shots/i,'shots'); add(/shots on target|shots on goal|on target/i,'shotsOn'); add(/corner/i,'corners'); add(/dangerous attack/i,'dangerous');
    const events=Array.isArray(j.keyEvents)?j.keyEvents:(Array.isArray(j.commentary?.plays)?j.commentary.plays:[]);
    out.events=events.length;


    return out;
  }catch(_){return {};}
}

async function renderLivePredictions(){
  const root=document.getElementById('prediction-live-root');if(!root)return;
  const matches=LIVE_STATE.items||[];
  purgePreviousLivePredictionCache(matches);
  if(!matches.length){purgeFinishedMatchData();root.innerHTML='<div class="empty-hint">Aucun match en direct actuellement.</div>';return;}
  root.innerHTML=matches.map((m,i)=>`<div class="live-pred-card live-pred-pending" data-live-pred="${i}"><div class="live-pred-head"><b>${escapeHTML(m.league?.name||'Match')}</b><span>${escapeHTML(m.fixture?.status?.elapsed!=null?m.fixture.status.elapsed+"'":'LIVE')}</span></div><div class="live-pred-teams"><div><img src="${escapeHTML(m.teams?.home?.logo||'')}" alt=""><b>${escapeHTML(m.teams?.home?.name||'—')}</b></div><strong>${m.goals?.home??0} - ${m.goals?.away??0}</strong><div><b>${escapeHTML(m.teams?.away?.name||'—')}</b><img src="${escapeHTML(m.teams?.away?.logo||'')}" alt=""></div></div><div class="ai-loading"><span></span> Analyse de ce match…</div></div>`).join('');
  const results=[];
  const max=matches.length;
  const lowPower=Boolean(window.ZF_DEVICE_MODE?.lowPower);
  const concurrency=lowPower?2:3;
  let cursor=0;
  async function worker(){
    while(true){
      const i=cursor++;if(i>=max)return;
      const m=matches[i];
      try{
        const A={id:m.teams?.home?.id,name:m.teams?.home?.name,logo:m.teams?.home?.logo||'',country:m.teams?.home?.country||''};
        const B={id:m.teams?.away?.id,name:m.teams?.away?.name,logo:m.teams?.away?.logo||'',country:m.teams?.away?.country||''};
        const [ia,ib]=await Promise.all([getFreeHistoricalIntel(A),getFreeHistoricalIntel(B)]);
        const pkey=livePredictionKey(m);
        const liveStats=await Promise.race([fetchFreeLiveStats(m),new Promise(r=>setTimeout(()=>r({}),lowPower?1800:3500))]);
        const liveWithStats={...m,_liveStats:liveStats};
        let pred=cacheRead(pkey,55*1000);
        if(!pred) { pred=await computePrediction(ia,ib,liveWithStats);cacheWrite(pkey,pred); }
        const result={m:liveWithStats,A,B,pred,cachedIntel:Boolean(ia.form?.length||ib.form?.length)};
        results.push(result);
        const card=root.querySelector(`[data-live-pred="${i}"]`);if(card)card.outerHTML=renderLivePrediction(result);
      }catch(err){
        // A failed external source must never become a fake "limit reached" state.
        try{
          const A={id:m.teams?.home?.id,name:m.teams?.home?.name,logo:m.teams?.home?.logo||'',country:m.teams?.home?.country||'',form:[]};
          const B={id:m.teams?.away?.id,name:m.teams?.away?.name,logo:m.teams?.away?.logo||'',country:m.teams?.away?.country||'',form:[]};
          const pred=await computePrediction(A,B,m);
          const result={m,A,B,pred,cachedIntel:false};results.push(result);
          const card=root.querySelector(`[data-live-pred="${i}"]`);if(card)card.outerHTML=renderLivePrediction(result);
        }catch(_){
          const card=root.querySelector(`[data-live-pred="${i}"]`);if(card)card.outerHTML='<div class="live-pred-card"><div class="empty-hint">Données externes indisponibles. Analyse locale affichée dès que possible.</div></div>';
        }
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(concurrency,max)},()=>worker()));
  PRED_STATE.live=results;PRED_STATE.updatedAt=Date.now();
  const meta=document.getElementById('prediction-updated');if(meta)meta.textContent=`Calcul local · ${results.length}/${max} matchs · ${new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`;
  const learn=document.getElementById('prediction-learning');if(learn)learn.textContent='Apprentissage local : '+adaptiveLearningLabel();
}
function renderLivePrediction(r){
  const m=r.m,p=r.pred,st=m.fixture?.status||{},elapsed=st.elapsed!=null?`${st.elapsed}'${st.extra?`+${st.extra}`:''}`:'LIVE';
  const lf=p.liveFeatures||{};
  const volatility=lf.goalRate>3||lf.intensity>.22?'Forte activité LIVE':'Activité LIVE normale';
  return `<div class="live-pred-card"><div class="live-pred-head"><b>${escapeHTML(m.league?.name||'Match')}</b><span>${escapeHTML(elapsed)}</span></div><div class="live-pred-teams"><div><img src="${escapeHTML(r.A.logo)}" alt=""><b>${escapeHTML(r.A.name)}</b></div><strong>${m.goals?.home??0} - ${m.goals?.away??0}</strong><div><b>${escapeHTML(r.B.name)}</b><img src="${escapeHTML(r.B.logo)}" alt=""></div></div><div class="live-pred-main"><span>Score final probable</span><b>${p.best.h}-${p.best.a}</b><small>${Math.round(p.home*100)}% · nul ${Math.round(p.draw*100)}% · ${Math.round(p.away*100)}%</small></div><div class="live-pred-extra"><b>Confiance ${p.confidence}%</b><span>${escapeHTML(volatility)}</span><span>+2,5 buts : ${Math.round(p.mc.over25*100)}%</span><span>${p.liveFeatures?.shots||0} tirs · ${p.liveFeatures?.shotsOn||0} cadrés · ${p.liveFeatures?.corners||0} corners</span></div><div class="live-pred-note">100 000 simulations · modèle multi-source · xG ${p.xgHome.toFixed(2)}-${p.xgAway.toFixed(2)} · recalcul à chaque nouvelle minute. Historique gratuit conservé séparément ; les données temporaires du match sont supprimées à la minute suivante et après le match.</div></div>`;
}
async function localLiveTick(){


  purgePreviousLivePredictionCache(LIVE_STATE.items||[]);
  try{await refreshLiveMatches(true);}catch(_){updateLiveUI();}
  if(document.getElementById('prediction-live-root')) await renderLivePredictions();
}
function collectCachedFixtures(){
  const out=[]; try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(!k.startsWith('zfoot-api-cache:')||!k.includes('/fixtures'))continue;const x=JSON.parse(localStorage.getItem(k)||'null');const arr=x?.data?.response;if(Array.isArray(arr))out.push(...arr);}}catch(_){}
  const seen=new Set();return out.filter(f=>{const id=f.fixture?.id;if(!id||seen.has(id))return false;seen.add(id);return true;}).sort((a,b)=>new Date(a.fixture?.date)-new Date(b.fixture?.date));
}
function renderEngineMetrics(){
  const root=document.getElementById('engine-metrics');if(!root)return;const c=readCalibration();
  root.innerHTML=c?`<div class="intel-grid"><div><b>${Math.round((c.best.accuracy||0)*100)}%</b><small>Exactitude · ${c.best.matches||0} matchs</small></div><div><b>${Number(c.best.brier||0).toFixed(3)}</b><small>Brier score</small></div><div><b>${Number(c.best.logLoss||0).toFixed(3)}</b><small>Log loss</small></div><div><b>${Math.round((c.best.mcWeight||.7)*100)}%</b><small>Poids Monte-Carlo optimisé</small></div></div>`:'Aucun test enregistré.';
}
function bindPredictionPage(){
  document.getElementById('sim-run')?.addEventListener('click',simulateMatch);
  ['sim-a','sim-b'].forEach(id=>document.getElementById(id)?.addEventListener('keydown',e=>{if(e.key==='Enter')simulateMatch();}));
  document.getElementById('engine-backtest')?.addEventListener('click',()=>{const root=document.getElementById('engine-metrics');if(root)root.innerHTML='<div class="ai-loading"><span></span> Test walk-forward des historiques en cache…</div>';setTimeout(()=>{const fixtures=collectCachedFixtures();const result=autoCalibrateFromHistory(fixtures);if(root)root.innerHTML=`<div class="intel-grid"><div><b>${Math.round(result.best.accuracy*100)}%</b><small>Exactitude · ${result.best.matches} matchs</small></div><div><b>${result.best.brier.toFixed(3)}</b><small>Brier score</small></div><div><b>${result.best.logLoss.toFixed(3)}</b><small>Log loss</small></div><div><b>${Math.round(result.best.mcWeight*100)}%</b><small>Poids Monte-Carlo</small></div></div>`;},50);});
  renderEngineMetrics();renderLivePredictions();
}

function pageDirect(){
  return `<div class="page-head"><div><h1>En direct</h1><p>Tous les matchs actuellement en cours, score et minute réels.</p></div><button class="primary-btn" id="live-refresh">Actualiser</button></div><div class="grid"><div id="live-root"><div class="card c-12"><div class="ai-loading"><span></span> Recherche des matchs en direct…</div></div></div></div>`;
}

function pageCalendrier(){
  const today=new Date().toISOString().slice(0,10);
  return `<div class="page-head"><div><h1>Calendrier</h1><p>Programme intelligent : LIVE, favoris et matchs de la date.</p></div></div><div class="grid"><div class="card c-12 calendar-real-shell"><div class="calendar-toolbar"><button class="primary-btn" id="cal-prev">‹</button><input id="cal-date" type="date" value="${today}"><button class="primary-btn" id="cal-next">›</button><button class="primary-btn" id="cal-today">Aujourd'hui</button></div><div class="calendar-filters"><button class="cal-filter active" data-cal-filter="all">Tous</button><button class="cal-filter" data-cal-filter="live">LIVE</button><button class="cal-filter" data-cal-filter="favorites">Mes favoris</button></div><div class="card-head"><div class="card-title">MATCHS DE LA DATE</div><small id="cal-status">Chargement…</small></div><div id="calendar-root"><div class="ai-loading"><span></span> Chargement des matchs…</div></div></div></div>`;
}

const ZF_CHALLENGE_KEY='zfoot-score-challenge-v1';
function zfChallenges(){try{return JSON.parse(localStorage.getItem(ZF_CHALLENGE_KEY)||'[]')}catch(_){return[]}}
function zfSaveChallenges(list){try{localStorage.setItem(ZF_CHALLENGE_KEY,JSON.stringify(list.slice(-150)))}catch(_){}
}
function zfChallengeStats(){
  const list=zfChallenges(), finished=list.filter(x=>x.status==='finished');
  const exact=finished.filter(x=>x.homeGuess===x.homeScore&&x.awayGuess===x.awayScore).length;
  const result=finished.filter(x=>x.homeScore!==null&&x.awayScore!==null&&((x.homeGuess>x.awayGuess&&x.homeScore>x.awayScore)||(x.homeGuess<x.awayGuess&&x.homeScore<x.awayScore)||(x.homeGuess===x.awayGuess&&x.homeScore===x.awayScore))).length;
  return {total:list.length,finished:finished.length,exact,result,accuracy:finished.length?Math.round(result/finished.length*100):0,points:finished.reduce((s,x)=>s+(x.points||0),0)};
}
function challengePoints(x){
  if(x.homeScore==null||x.awayScore==null)return 0;
  if(x.homeGuess===x.homeScore&&x.awayGuess===x.awayScore)return 5;
  const g=x.homeGuess-x.awayGuess,a=x.homeScore-x.awayScore;
  return (Math.sign(g)===Math.sign(a)?2:0);
}
function challengeUpcomingMatches(){
  const out=[];try{
    const today=new Date().toISOString().slice(0,10);
    const cached=cacheRead(`zfoot-calendar-${today}`,2*60*60*1000)||[];
    cached.forEach(m=>{const st=m.fixture?.status?.short||'';if(['NS','TBD','PST'].includes(st)||!st){out.push(m)}});
  }catch(_){}
  return out.slice(0,30);
}
function pageChallenge(){
  const st=zfChallengeStats();
  const rows=challengeUpcomingMatches().length?challengeUpcomingMatches():ZF_CALENDAR_MATCHES.length?ZF_CALENDAR_MATCHES.filter(m=>['NS','TBD','PST',''].includes(String(m.fixture?.status?.short||'').toUpperCase())).slice(0,30):(LIVE_STATE.items||[]);
  return `<div class="page-head"><div><h1>Challenge</h1><p>Pronostique les matchs, gagne des points et suis ton historique. 100 % gratuit.</p></div><div class="challenge-total"><b>${st.points}</b><small>points</small></div></div>
  <div class="challenge-stats"><div><b>${st.total}</b><small>Pronostics</small></div><div><b>${st.accuracy}%</b><small>Bon résultat</small></div><div><b>${st.exact}</b><small>Scores exacts</small></div><div><b>${st.finished}</b><small>Matchs terminés</small></div></div>
  <div class="grid"><div class="card c-12"><div class="card-head"><div class="card-title">PRONOSTIQUER</div><small>Choisis un match et fais ton pronostic.</small></div><div id="challenge-list">${rows.length?rows.map((m,i)=>{const h=m.teams?.home||{},a=m.teams?.away||{};const id=String(m.fixture?.id||'');return `<div class="challenge-match" data-challenge-id="${escapeHTML(id)}"><div class="challenge-team"><img src="${escapeHTML(h.logo||'')}" alt=""><b>${escapeHTML(h.name||'—')}</b></div><span>VS</span><div class="challenge-team"><img src="${escapeHTML(a.logo||'')}" alt=""><b>${escapeHTML(a.name||'—')}</b></div><input class="challenge-score" data-side="home" type="number" min="0" max="20" placeholder="0"><b>–</b><input class="challenge-score" data-side="away" type="number" min="0" max="20" placeholder="0"><button class="primary-btn challenge-submit" type="button">Valider</button></div>`}).join(''):'<div class="empty-hint">Aucun match à pronostiquer trouvé. Ouvre le Calendrier une fois pour charger gratuitement les matchs du jour, puis reviens ici.</div>'}</div></div>
  <div class="card c-12"><div class="card-head"><div class="card-title">MON HISTORIQUE</div><button class="secondary-btn" id="challenge-refresh" type="button">Actualiser</button></div><div id="challenge-history">${zfRenderChallengeHistory()}</div></div></div>`;
}
function zfRenderChallengeHistory(){const list=zfChallenges().slice().reverse().slice(0,30);return list.length?`<div class="challenge-history">${list.map(x=>`<div><span>${escapeHTML(x.home)} <b>${x.homeGuess}–${x.awayGuess}</b> ${escapeHTML(x.away)}</span><small>${x.status==='finished'?`${x.homeScore}–${x.awayScore} · +${x.points||0} pts`:'À venir'}</small></div>`).join('')}</div>`:'<div class="empty-hint">Aucun pronostic enregistré.</div>'}
function bindChallenge(){
  const root=document.getElementById('challenge-list');
  root?.addEventListener('click',e=>{const btn=e.target.closest('.challenge-submit');if(!btn)return;const row=btn.closest('.challenge-match');const m=[...challengeUpcomingMatches(),...(LIVE_STATE.items||[])].find(x=>String(x.fixture?.id)===row.dataset.challengeId);if(!m)return;const hv=Number(row.querySelector('[data-side="home"]')?.value),av=Number(row.querySelector('[data-side="away"]')?.value);if(!Number.isInteger(hv)||!Number.isInteger(av)||hv<0||av<0){btn.textContent='Score invalide';setTimeout(()=>btn.textContent='Valider',1200);return;}const list=zfChallenges();if(list.some(x=>x.fixtureId===row.dataset.challengeId)){btn.textContent='Déjà pronostiqué';return;}list.push({fixtureId:row.dataset.challengeId,date:(m.fixture?.date||'').slice(0,10),home:m.teams?.home?.name||'Équipe A',away:m.teams?.away?.name||'Équipe B',homeGuess:hv,awayGuess:av,status:'upcoming',createdAt:Date.now(),points:0,homeScore:null,awayScore:null});zfSaveChallenges(list);btn.textContent='Enregistré';const history=document.getElementById('challenge-history');if(history)history.innerHTML=zfRenderChallengeHistory();});
  document.getElementById('challenge-refresh')?.addEventListener('click',()=>setActivePage('challenge'));
}
async function updateChallengeResults(){
  const list=zfChallenges();if(!list.length)return;let changed=false;
  const dates=[...new Set(list.filter(x=>x.status!=='finished'&&x.date).map(x=>x.date))];
  for(const date of dates){
    let cached=cacheRead(`zfoot-calendar-${date}`,2*60*60*1000)||[];
    if(!cached.length && date===new Date().toISOString().slice(0,10)){

      try{const d=await ZF_FREE.json(`/eventsday.php?d=${encodeURIComponent(date)}&s=Soccer`);cached=(d.events||[]).filter(Boolean).map(e=>({fixture:{id:`tsdb-${e.idEvent}`,date:`${e.dateEvent||date}T${e.strTime||'00:00:00'}Z`,status:{short:e.strStatus||'NS'}},teams:{home:{id:e.idHomeTeam,name:e.strHomeTeam},away:{id:e.idAwayTeam,name:e.strAwayTeam}},goals:{home:e.intHomeScore==null?null:Number(e.intHomeScore),away:e.intAwayScore==null?null:Number(e.intAwayScore)}}));cacheWrite(`zfoot-calendar-${date}`,cached);}catch(_){ }
    }
    for(const x of list){if(x.status==='finished'||x.date!==date)continue;const m=cached.find(v=>String(v.fixture?.id)===String(x.fixtureId));if(!m)continue;const st=String(m.fixture?.status?.short||'').toUpperCase();const finished=['FT','AET','PEN','FINISHED','POST'].includes(st);if(finished&&m.goals?.home!=null&&m.goals?.away!=null){x.homeScore=Number(m.goals.home);x.awayScore=Number(m.goals.away);x.points=challengePoints(x);x.status='finished';changed=true;}}
  }
  if(changed){zfSaveChallenges(list);if(document.getElementById('challenge-history'))document.getElementById('challenge-history').innerHTML=zfRenderChallengeHistory();}
}

function pageActualites(){
  return `<div class="page-head"><div><h1>Actualités</h1><p>Toute l'info foot en un seul endroit</p></div></div>
  <div class="grid">${renderNewsCard(false)}</div>`;
}


function pagePredictions(){
  return `<div class="page-head"><div><h1>Prédictions</h1><p>Matchs en direct analysés automatiquement et simulation personnalisée.</p></div></div><div class="grid"><div class="card c-12 prediction-live-shell"><div class="card-head"><div class="card-title">MATCHS EN DIRECT · PRÉDICTIONS</div><div class="prediction-meta" id="prediction-updated">Chargement…</div></div><div class="prediction-learning" id="prediction-learning">Apprentissage local : ${adaptiveLearningLabel()}</div><div id="prediction-live-root"><div class="ai-loading"><span></span> Recherche des matchs en direct…</div></div></div><div class="card c-12"><div class="card-head"><div class="card-title">SIMULER UN MATCH</div></div><div class="simulation-form"><label>Type<select id="sim-type"><option value="club">Club / équipe</option><option value="country">Pays / sélection</option></select></label><label>Équipe A<input id="sim-a" placeholder="PSG, France, Real Madrid…" autocomplete="off"></label><div class="sim-vs">VS</div><label>Équipe B<input id="sim-b" placeholder="OM, Espagne, Barcelona…" autocomplete="off"></label><button class="primary-btn" id="sim-run">Simuler le match</button></div><div class="sim-hint">Le moteur collecte performances, confrontations, classement disponible, blessures disponibles et actualités Web. Un JSON temporaire en mémoire est créé pendant l'analyse puis supprimé.</div><div id="simulation-root"><div class="empty-hint">Entre deux équipes réelles pour lancer une simulation.</div></div></div></div>`;
}

function pageDecouvrir(){
  const now=new Date();
  return `<div class="page-head"><div><h1>Découvrir</h1><p>Les matchs, compétitions et tendances football à découvrir maintenant.</p></div><button class="ghost-btn" data-page="direct">Voir le LIVE</button></div>
  <div class="discover-grid">
    <button class="discover-card" data-page="direct"><span class="discover-kicker">LIVE</span><b>Matchs en direct</b><small>Scores et minutes en temps réel.</small></button>
    <button class="discover-card" data-page="calendrier"><span class="discover-kicker">AUJOURD'HUI</span><b>Programme du jour</b><small>Tous les matchs disponibles pour la date actuelle.</small></button>
    <button class="discover-card" data-page="classements"><span class="discover-kicker">CLASSEMENTS</span><b>Compétitions populaires</b><small>Retrouve les classements déjà disponibles dans le cache Z-Foot.</small></button>
    <button class="discover-card" data-page="actualites"><span class="discover-kicker">NEWS</span><b>Dernières actualités</b><small>Informations récupérées depuis les sources Web.</small></button>
    <button class="discover-card" data-page="challenge"><span class="discover-kicker">CHALLENGE</span><b>Pronostique et gagne des points</b><small>Ton historique est conservé uniquement sur cet appareil.</small></button>
    <button class="discover-card" data-page="radar"><span class="discover-kicker">RADAR</span><b>Matchs à surveiller</b><small>Messages, date/heure et équipes. Aucun score affiché.</small></button>
    <button class="discover-card" data-page="trouver-match"><span class="discover-kicker">RECHERCHE</span><b>Trouver un match</b><small>Décris le match que tu cherches et Z-Foot explore les données disponibles.</small></button>
  </div>
  <div class="card c-12 discover-feature"><div><span class="discover-kicker">Z-FOOT</span><h2>Recherche Z-Foot</h2><p>Clubs, joueurs, pays et compétitions avec cache local avant toute source distante.</p></div><button class="primary-btn" type="button" onclick="document.getElementById('global-search')?.focus()">Rechercher</button></div>`;
}

function pageGeneric(title, sub){
  return `<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div></div>
  <div class="grid"><div class="card c-12"><p class="empty-hint">Contenu à venir pour « ${title} ».</p></div></div>`;
}

function pageMesClubs(){
  return `<div class="page-head"><div><h1>Mes clubs</h1><p>Ajoute des clubs, sélections ou pays en favoris</p></div></div><div class="grid">${renderMesClubsCard()}</div>`;
}

function pageClassements(){
  return `<div class="page-head"><div><h1>Classements</h1><p>Podiums des compétitions actuellement en cours</p></div></div><div class="grid">${renderStandings()}</div>`;
}

function pageRadar(){
  const rows=[]; const all=[...(ZF_CALENDAR_MATCHES||[]),...(LIVE_STATE.items||[])]; const seen=new Set();
  all.forEach(m=>{const id=String(m.fixture?.id||'');if(!id||seen.has(id))return;seen.add(id);const h=m.teams?.home||{},a=m.teams?.away||{},d=m.fixture?.date?new Date(m.fixture.date):null;rows.push({m,h,a,d});});
  rows.sort((x,y)=>(x.d?.getTime()||0)-(y.d?.getTime()||0));
  return `<div class="page-head"><div><h1>Radar Z-Foot</h1><p>Les matchs à surveiller selon les données déjà disponibles. Aucun score affiché.</p></div><button class="ghost-btn" data-page="calendrier">Calendrier</button></div><div class="radar-grid">${rows.map((r,i)=>{const time=r.d&&!isNaN(r.d)?r.d.toLocaleString('fr-FR',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Date à confirmer';return `<button class="radar-card" data-match-id="${escapeHTML(String(r.m.fixture?.id||''))}"><span class="radar-kicker">${i<3?'À SURVEILLER':'MATCH'}</span><b>${escapeHTML(r.h.name||'Équipe A')} <span>vs</span> ${escapeHTML(r.a.name||'Équipe B')}</b><small>${escapeHTML(time)}</small></button>`}).join('')||'<div class="card"><div class="empty-hint">Charge le Calendrier pour alimenter le radar.</div></div>'}</div>`;
}
function pageTrouverMatch(){return `<div class="page-head"><div><h1>Trouver un match</h1><p>Décris ce que tu cherches. Z-Foot cherche d’abord dans le cache et les matchs déjà disponibles.</p></div></div><div class="card finder-card"><input id="finder-query" placeholder="Ex. un match de France demain, PSG ce soir…"><button class="primary-btn" id="finder-run">Rechercher</button><div id="finder-results" class="finder-results"><div class="empty-hint">Écris une équipe, un pays ou une date pour commencer.</div></div></div>`}
function bindFinder(){document.getElementById('finder-run')?.addEventListener('click',runFinder);document.getElementById('finder-query')?.addEventListener('keydown',e=>{if(e.key==='Enter')runFinder();});}
function runFinder(){const q=(document.getElementById('finder-query')?.value||'').toLowerCase().trim();const root=document.getElementById('finder-results');if(!root)return;const all=[...(ZF_CALENDAR_MATCHES||[]),...(LIVE_STATE.items||[])];const out=[];const seen=new Set();all.forEach(m=>{const h=m.teams?.home?.name||'',a=m.teams?.away?.name||'',d=m.fixture?.date||'';if((h+' '+a+' '+d).toLowerCase().includes(q)&&!seen.has(String(m.fixture?.id))){seen.add(String(m.fixture?.id));out.push(m)}});root.innerHTML=out.length?out.slice(0,30).map(m=>{const d=m.fixture?.date?new Date(m.fixture.date):null;return `<button class="finder-row" data-match-id="${escapeHTML(String(m.fixture?.id||''))}"><b>${escapeHTML(m.teams?.home?.name||'—')} <span>vs</span> ${escapeHTML(m.teams?.away?.name||'—')}</b><small>${d&&!isNaN(d)?d.toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'}):'Date à confirmer'}</small></button>`}).join(''):'<div class="empty-hint">Aucun match trouvé pour le moment.</div>';}

function pageShareCards(){return `<div class="page-head"><div><h1>Cartes à partager</h1><p>Crée une carte Z-Foot partageable à partir d’un match ou d’une prédiction.</p></div></div><div class="card share-builder"><label>Équipe / pays A<input id="share-a" placeholder="PSG"></label><label>Équipe / pays B<input id="share-b" placeholder="Marseille"></label><label>Message<input id="share-msg" placeholder="Mon analyse Z-Foot"></label><button class="primary-btn" id="share-build">Créer la carte</button><div id="share-card-preview" class="share-card-preview"><div class="share-card-brand">Z-FOOT</div><b id="share-preview-teams">Équipe A vs Équipe B</b><small id="share-preview-msg">Mon analyse Z-Foot</small></div><button class="secondary-btn" id="share-copy">Copier le texte</button></div>`}
function bindShareCards(){document.getElementById('share-build')?.addEventListener('click',()=>{const a=document.getElementById('share-a').value||'Équipe A',b=document.getElementById('share-b').value||'Équipe B',m=document.getElementById('share-msg').value||'Mon analyse Z-Foot';document.getElementById('share-preview-teams').textContent=a+' vs '+b;document.getElementById('share-preview-msg').textContent=m;});document.getElementById('share-copy')?.addEventListener('click',async()=>{const t='Z-FOOT · '+(document.getElementById('share-preview-teams')?.textContent||'')+' · '+(document.getElementById('share-preview-msg')?.textContent||'');try{await navigator.clipboard.writeText(t);document.getElementById('share-copy').textContent='Copié';setTimeout(()=>document.getElementById('share-copy').textContent='Copier le texte',1200)}catch(_){} });}


/* ===== Z-Foot V41 Data Fusion integrated into core script ===== */

'use strict';
const V='zfoot-v41-datafusion';
const DAY=86400000;
const SM_TOKEN=String(window.ZFOOT_SPORTMONKS_TOKEN||'').trim();
const SM_BASE=String(window.ZFOOT_SPORTMONKS_BASE||'https://api.sportmonks.com/v3/football');
const TSDB='https://www.thesportsdb.com/api/v1/json/3';
const OPEN='https://api.openligadb.de';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(fc|cf|afc|sc|club|football club)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
const esc45=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(k,ttl){try{const x=JSON.parse(localStorage.getItem(V+':'+k)||'null');if(!x)return null;if(ttl&&Date.now()-x.t>ttl)return null;return x.v}catch(_){return null}}
function write(k,v){try{localStorage.setItem(V+':'+k,JSON.stringify({t:Date.now(),v}))}catch(_){}return v}
async function get(url,opts={},ttl=6*60*60*1000){const k=encodeURIComponent(url),hit=read('http:'+k,ttl);if(hit)return hit;const ctl=typeof AbortController==='function'?new AbortController():null;const timer=ctl?setTimeout(()=>ctl.abort(),9000):0;try{const r=await fetch(url,{...opts,signal:ctl?.signal,headers:{Accept:'application/json',...(opts.headers||{})}});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();return write('http:'+k,j)}finally{if(timer)clearTimeout(timer)}}
async function sm45(path,params={}){if(!SM_TOKEN)throw new Error('no Sportmonks token');const u=new URL(SM_BASE+path);u.searchParams.set('api_token',SM_TOKEN);Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!==null&&v!=='')u.searchParams.set(k,v)});return get(u.toString(),{},2*60*60*1000)}
function dateOnly(d){return new Date(d).toISOString().slice(0,10)}
function daysAgo(n){return dateOnly(Date.now()-n*DAY)}
function eventToGame(e,teamId,source){
  const hid=String(e.idHomeTeam||e.home_team_id||e.home?.id||e.participants?.find?.(p=>p.meta?.location==='home')?.id||'');
  const aid=String(e.idAwayTeam||e.away_team_id||e.away?.id||e.participants?.find?.(p=>p.meta?.location==='away')?.id||'');
  const isHome=String(teamId)===hid || (!hid&&String(teamId)===String(e.home?.id));
  const hs=Number(e.intHomeScore??e.home_score??e.home?.score?.goals??e.scores?.find?.(x=>String(x.participant_id)===hid)?.score?.goals);
  const as=Number(e.intAwayScore??e.away_score??e.away?.score?.goals??e.scores?.find?.(x=>String(x.participant_id)===aid)?.score?.goals);
  if(!Number.isFinite(hs)||!Number.isFinite(as))return null;
  const gf=isHome?hs:as,ga=isHome?as:hs;
  return {date:e.dateEvent||e.starting_at||e.fixture?.date||e.date||'',gf,ga,result:gf>ga?'W':gf===ga?'D':'L',home:isHome,opponent:isHome?(e.strAwayTeam||e.away?.name||e.participants?.find?.(p=>String(p.id)===aid)?.name||''):(e.strHomeTeam||e.home?.name||e.participants?.find?.(p=>String(p.id)===hid)?.name||''),competition:e.strLeague||e.league?.name||e.league_name||'',source,fixtureId:e.idEvent||e.id||e.fixture?.id||''};
}
function toFixture(g,team){
 const home=!!g.home;const hid=home?team.id:g.opponentId||('opp-'+norm(g.opponent)),aid=home?(g.opponentId||('opp-'+norm(g.opponent))):team.id;
 return {fixture:{id:g.fixtureId||`${g.source||'src'}-${team.id}-${g.date}`,date:g.date,status:{short:'FT'}},teams:{home:{id:hid,name:home?team.name:g.opponent,logo:home?team.logo:''},away:{id:aid,name:home?g.opponent:team.name,logo:home?'':team.logo}},goals:{home:home?g.gf:g.ga,away:home?g.ga:g.gf},league:{name:g.competition||'Football',season:new Date(g.date||Date.now()).getFullYear()},__source:g.source};
}
function mergeGames(rows,team){const seen=new Set(),out=[];rows.filter(Boolean).sort((a,b)=>new Date(b.date||0)-new Date(a.date||0)).forEach(g=>{const k=norm(g.opponent)+'|'+String(g.date||'').slice(0,10)+'|'+g.gf+'-'+g.ga;if(!seen.has(k)){seen.add(k);out.push(g)}});return out.slice(0,30).map(g=>toFixture(g,team))}
function sourceCoverage(games){const s={};games.forEach(g=>s[g.__source]=(s[g.__source]||0)+1);return s}
async function resolveTeam45(query,type='club'){
 const q=String(query||'').trim();if(!q)throw new Error('Entre le nom de l’équipe.');
 const key='team:'+type+':'+norm(q),cached=read(key,30*DAY);if(cached)return cached;
 const searchName=type==='country'?(COUNTRY_MAP[q]||q):q;let ts=null,smTeam=null,af=null;
 try{const d=await get(`${TSDB}/searchteams.php?t=${encodeURIComponent(searchName)}`,{},7*DAY);ts=(d.teams||[]).find(x=>norm(x.strTeam)===norm(searchName))||(d.teams||[])[0]||null}catch(_){ }
 if(!ts&&SM_TOKEN){try{const d=await sm45('/teams/search/'+encodeURIComponent(searchName),{});smTeam=(d.data||[]).find(x=>norm(x.name)===norm(searchName))||(d.data||[])[0]||null}catch(_){ }}
 if(!ts&&!smTeam&&window.ZFootAPI?.hasKey?.()){
  try{if(type==='country'){const c=await window.ZFootAPI.request('/countries',{search:q});const cc=(c.response||[]).find(x=>norm(x.name)===norm(q))||(c.response||[])[0];if(cc){const t=await window.ZFootAPI.request('/teams',{search:cc.name});af=(t.response||[]).map(x=>x.team||x).find(x=>x.national===true)||(t.response||[]).map(x=>x.team||x)[0]||null}}else{const d=await window.ZFootAPI.request('/teams',{search:q});af=(d.response||[]).map(x=>x.team||x).find(x=>norm(x.name)===norm(q))||(d.response||[]).map(x=>x.team||x)[0]||null}}catch(_){ }
 }
 if(!ts&&!smTeam&&!af)throw new Error(`Équipe introuvable : ${q}`);
 const out={name:af?.name||smTeam?.name||ts?.strTeam||q,logo:af?.logo||smTeam?.image_path||ts?.strBadge||ts?.strLogo||'',country:af?.country||smTeam?.country?.name||ts?.strCountry||'',national:type==='country'||!!af?.national,id:af?.id||smTeam?.id||ts?.idTeam||('name-'+norm(q)),afId:af?.id||null,smId:smTeam?.id||null,tsId:ts?.idTeam||null,type,sourceIds:{af:af?.id,sm:smTeam?.id,ts:ts?.idTeam}};return write(key,out);
}
async function sourceGames(team){
 const all=[];
 if(team.tsId){try{const d=await get(`${TSDB}/eventslast.php?id=${encodeURIComponent(team.tsId)}`,{},6*60*60*1000);(d.results||d.events||[]).forEach(e=>{const g=eventToGame(e,team.tsId,'TheSportsDB');if(g)all.push(g)})}catch(_){ }}
 if(team.smId&&all.length<8){try{const d=await sm45('/fixtures/between/'+daysAgo(365)+'/'+dateOnly(Date.now()),{include:'participants;scores;league;statistics;xGFixture',per_page:100});(d.data||[]).filter(f=>(f.participants||[]).some(p=>String(p.id)===String(team.smId))).forEach(f=>{const ps=f.participants||[],home=ps.find(p=>p.meta?.location==='home')||ps[0],away=ps.find(p=>p.meta?.location==='away')||ps[1],scores=f.scores||[],hs=Number(scores.find(x=>String(x.participant_id)===String(home?.id))?.score?.goals),as=Number(scores.find(x=>String(x.participant_id)===String(away?.id))?.score?.goals);if(!Number.isFinite(hs)||!Number.isFinite(as))return;const isHome=String(home?.id)===String(team.smId);all.push({date:f.starting_at,gf:isHome?hs:as,ga:isHome?as:hs,result:isHome?(hs>as?'W':hs===as?'D':'L'):(as>hs?'W':as===hs?'D':'L'),home:isHome,opponent:isHome?away?.name:home?.name,opponentId:isHome?away?.id:home?.id,competition:f.league?.name||'',source:'Sportmonks',fixtureId:f.id,stats:(()=>{const xs=f.statistics||[];const pick=(pid,re)=>{const z=xs.find(q=>String(q.participant_id)===String(pid)&&re.test(String(q.type?.name||q.type?.code||q.type_id||'').toLowerCase()));return Number(z?.data?.value??z?.value)};const pid=String(team.smId);return {shots:pick(pid,/shots$/)||pick(pid,/shots/),shotsOn:pick(pid,/shots on target|shots on goal|on target/),xg:pick(pid,/expected goals|xg/),xga:pick(pid,/expected goals against|xga/)}})()} )})}catch(_){ }}
 if(all.length<8){try{const d=await get(`${OPEN}/getmatchesbyteam/${encodeURIComponent(team.name)}/30/0`,{},12*60*60*1000);(Array.isArray(d)?d:[]).forEach(x=>{const r=x.matchResults?.find(v=>v.resultTypeID===2)||x.matchResults?.[0]||{};const h=String(x.team1?.teamName||''),a=String(x.team2?.teamName||''),isHome=norm(h)===norm(team.name),hs=Number(r.pointsTeam1),as=Number(r.pointsTeam2);if(!Number.isFinite(hs)||!Number.isFinite(as))return;all.push({date:x.matchDateTime,gf:isHome?hs:as,ga:isHome?as:hs,result:isHome?(hs>as?'W':hs===as?'D':'L'):(as>hs?'W':as===hs?'D':'L'),home:isHome,opponent:isHome?a:h,opponentId:isHome?x.team2?.teamId:x.team1?.teamId,competition:x.leagueName||'',source:'OpenLigaDB',fixtureId:x.matchID})})}catch(_){ }}
 if(team.afId&&all.length<8&&window.ZFootAPI?.hasKey?.()){try{const d=await window.ZFootAPI.request('/fixtures',{team:team.afId,from:daysAgo(365),to:dateOnly(Date.now()),last:30});(d.response||[]).filter(f=>['FT','AET','PEN'].includes(f.fixture?.status?.short)).forEach(f=>{const isHome=String(f.teams?.home?.id)===String(team.afId),gf=Number(isHome?f.goals?.home:f.goals?.away),ga=Number(isHome?f.goals?.away:f.goals?.home);if(!Number.isFinite(gf)||!Number.isFinite(ga))return;all.push({date:f.fixture?.date,gf,ga,result:gf>ga?'W':gf===ga?'D':'L',home:isHome,opponent:isHome?f.teams?.away?.name:f.teams?.home?.name,opponentId:isHome?f.teams?.away?.id:f.teams?.home?.id,competition:f.league?.name||'',source:'API-Football',fixtureId:f.fixture?.id,stats:[]})})}catch(_){ }}
 return mergeGames(all,team);
}
function aggregateStats(games){let gf=0,ga=0,w=0,d=0,l=0,clean=0,shots=0,shotsOn=0,xg=0,xga=0,statN=0;games.forEach(g=>{gf+=g.goals?.home!=null?(g.teams.home.id===g.teamId?g.goals.home:g.goals.away):0;ga+=g.goals?.home!=null?(g.teams.home.id===g.teamId?g.goals.away:g.goals.home):0});return {gf,ga,w,d,l,clean,shots,shotsOn,xg,xga,statN}};
function intelFromGames(team,games){
 const rows=games.map(f=>{const home=String(f.teams.home.id)===String(team.id);const gf=Number(home?f.goals.home:f.goals.away),ga=Number(home?f.goals.away:f.goals.home);return {date:f.fixture.date,gf,ga,result:gf>ga?'W':gf===ga?'D':'L',home,opponent:home?f.teams.away.name:f.teams.home.name,competition:f.league?.name||'',fixtureId:f.fixture.id,shots:safeNum(f.stats?.shots),shotsOn:safeNum(f.stats?.shotsOn),xg:safeNum(f.stats?.xg),xga:safeNum(f.stats?.xga)}});
 const n=rows.slice(0,20),ws=n.reduce((s,_,i)=>s+Math.pow(.91,i),0)||1;const sum=(k)=>n.reduce((s,x,i)=>s+safeNum(x[k])*Math.pow(.91,i),0)/ws;const gf=sum('gf'),ga=sum('ga');return {form:games,team:{...team,id:team.id,name:team.name,logo:team.logo},games:n,wins:n.filter(x=>x.result==='W').length,draws:n.filter(x=>x.result==='D').length,losses:n.filter(x=>x.result==='L').length,gf:n.reduce((s,x)=>s+x.gf,0),ga:n.reduce((s,x)=>s+x.ga,0),stats:{avgGF:gf,avgGA:ga,shots:sum('shots'),shotsOn:sum('shotsOn'),xg:sum('xg'),xga:sum('xga'),sample:n.length},injuries:[],squad:[],standings:null,h2h:[],news:[],dataSources:sourceCoverage(games)};
}
async function collect45(team){
 const key='intel:'+team.id;const c=read(key,3*60*60*1000);if(c)return c;const games=await sourceGames(team);const i=intelFromGames(team,games);if(!i.form.length){i.form=[];i.stats={avgGF:1.25,avgGA:1.25,shots:0,shotsOn:0,xg:0,xga:0,sample:0}};
 if(team.afId&&window.ZFootAPI?.hasKey?.()){
  await Promise.allSettled([
   (async()=>{try{const s=currentSeasonGuess();const d=await window.ZFootAPI.request('/injuries',{team:team.afId,season:s});i.injuries=d.response||[]}catch(_){} })(),
   (async()=>{try{const d=await window.ZFootAPI.request('/players/squads',{team:team.afId});i.squad=d.response?.[0]?.players||d.response||[]}catch(_){} })()
  ]);
  // Statistiques avancées API-Football : seulement quelques derniers matchs et uniquement si nécessaires.
  try{
    const targets=i.form.slice(0,4).map(f=>f.fixture?.id).filter(Boolean);
    const statResults=await Promise.allSettled(targets.map(id=>window.ZFootAPI.statistics(id)));
    let n=0,shots=0,shotsOn=0,xg=0,xga=0;
    statResults.forEach((r,idx)=>{
      if(r.status!=='fulfilled')return;
      const rows=r.value?.response||[];
      const me=rows.find(x=>String(x.team?.id)===String(team.afId));
      const opp=rows.find(x=>String(x.team?.id)!==String(team.afId));
      const val=(arr,names)=>{const z=(arr||[]).find(x=>names.some(q=>norm(x?.type||x?.name)===norm(q)));return Number(String(z?.value??'').replace('%',''))||0};
      if(me){shots+=val(me.statistics,['Total Shots']);shotsOn+=val(me.statistics,['Shots on Goal']);xg+=val(me.statistics,['Expected Goals','xG']);}
      if(opp)xga+=val(opp.statistics,['Expected Goals','xG']);
      if(me)n++;
    });
    if(n){i.stats.shots=shots/n;i.stats.shotsOn=shotsOn/n;i.stats.xg=xg/n;i.stats.xga=xga/n;i.stats.statN=n;}
  }catch(_){}
 }
 i.dataScore=Math.min(100,Math.round(35+Math.min(30,i.form.length*1.7)+Object.keys(i.dataSources).length*8+(i.stats.xg||i.stats.xga?10:0)+(i.injuries.length?5:0)+(i.squad.length?5:0)));
 return write(key,i);
}
function h2hFromForms(A,B){const rows=[];const bNames=new Set((B.games||[]).map(g=>norm(g.opponent)));(A.games||[]).forEach(g=>{if(bNames.has(norm(g.opponent)))rows.push(g)});return rows.slice(0,10)}
function scoreTeam45(i){const n=i.games?.length||0;if(!n)return 50;const wr=i.wins/n,dr=i.draws/n,attack=Math.min(1,(i.stats?.avgGF||i.gf/n)/3),def=1-Math.min(1,(i.stats?.avgGA||i.ga/n)/3);return Math.round(Math.max(0,Math.min(100,wr*55+dr*18+attack*15+def*12)))}
function compare45(data){
 const {A,B}=data,mA=A.intel,mB=B.intel,sA=scoreTeam45(mA),sB=scoreTeam45(mB),tot=sA+sB||1;
 const rows=[['Victoires',mA.wins,mB.wins],['Nuls',mA.draws,mB.draws],['Défaites',mA.losses,mB.losses],['Buts marqués',mA.gf,mB.gf],['Buts encaissés',mA.ga,mB.ga],['Clean sheets',mA.games.filter(x=>safeNum(x.goals?.home===x.teamId?x.goals.away:x.goals.home)===0).length,mB.games.filter(x=>safeNum(x.goals?.home===x.teamId?x.goals.away:x.goals.home)===0).length],['Matchs analysés',mA.games.length,mB.games.length],['xG moyen',Number(mA.stats.xg||0).toFixed(2),Number(mB.stats.xg||0).toFixed(2)],['xGA moyen',Number(mA.stats.xga||0).toFixed(2),Number(mB.stats.xga||0).toFixed(2)],['Tirs/match',Number(mA.stats.shots||0).toFixed(1),Number(mB.stats.shots||0).toFixed(1)],['Tirs cadrés/match',Number(mA.stats.shotsOn||0).toFixed(1),Number(mB.stats.shotsOn||0).toFixed(1)]];
 const metric=rows.map(r=>{const av=Number(r[1])||0,bv=Number(r[2])||0,p=av+bv?Math.round(av/(av+bv)*100):50;return `<div class="zf45-metric"><span>${esc45(r[0])}</span><b>${esc45(r[1])}</b><div><i style="width:${Math.max(4,Math.min(96,p))}%"></i></div><b>${esc45(r[2])}</b></div>`}).join('');
 const src=(i)=>Object.entries(i.dataSources||{}).map(([k,v])=>`${esc45(k)} · ${v}`).join(' · ')||'Aucune';
 const winner=sA>=sB?A:B;return `<div class="zf45-compare"><div class="zf45-heroes"><div><img src="${esc45(A.logo)}" loading="lazy"><b>${esc45(A.name)}</b><small>${esc45(A.country||'')}</small></div><strong>VS</strong><div><img src="${esc45(B.logo)}" loading="lazy"><b>${esc45(B.name)}</b><small>${esc45(B.country||'')}</small></div></div><div class="zf45-score"><span>Score comparateur</span><b>${sA} — ${sB}</b><small>${esc45(winner.name)} ressort devant · qualité des données ${Math.min(mA.dataScore||0,mB.dataScore||0)}/100</small></div><div class="zf45-metrics">${metric}</div><div class="zf45-sources"><div><b>${esc45(A.name)}</b><small>${src(mA)}</small></div><div><b>${esc45(B.name)}</b><small>${src(mB)}</small></div></div><button class="primary-btn" type="button" data-zf45-predict="1">Prédire ${esc45(A.name)} – ${esc45(B.name)}</button></div>`;
}
async function analyze45(a,b){
 const A=await resolveTeam45(a.query,a.type||'club'),B=await resolveTeam45(b.query,b.type||'club');if(A.id===B.id)throw new Error('Choisis deux équipes différentes.');const [ia,ib]=await Promise.all([collect45(A),collect45(B)]);A.intel=ia;B.intel=ib;return {A,B,metricsA:ia,metricsB:ib,pa:Math.round(scoreTeam45(ia)/(scoreTeam45(ia)+scoreTeam45(ib)||1)*100),pb:Math.round(scoreTeam45(ib)/(scoreTeam45(ia)+scoreTeam45(ib)||1)*100),winner:scoreTeam45(ia)>=scoreTeam45(ib)?A:B,generatedAt:new Date().toISOString(),source:'Z-Foot Data Fusion',fusion:true};
}
function goalModel(A,B){const a=A.intel,b=B.intel;const ag=a.stats?.avgGF||1.2,aa=a.stats?.avgGA||1.2,bg=b.stats?.avgGF||1.2,ba=b.stats?.avgGA||1.2,ax=a.stats?.xg||0,bx=b.stats?.xg||0,axa=a.stats?.xga||0,bxa=b.stats?.xga||0;let hx=.32*ag+.22*ba+.24*(ax||ag)+.12*(bxa||ba)+.10;let gx=.32*bg+.22*aa+.24*(bx||bg)+.12*(axa||aa);const shotA=a.stats?.shotsOn||0,shotB=b.stats?.shotsOn||0;hx+=Math.min(.22,shotA*.012);gx+=Math.min(.22,shotB*.012);hx*=1.06;return {hx:Math.max(.25,Math.min(4.5,hx)),ax:Math.max(.18,Math.min(4.2,gx))}}
function pred45(A,B){const m=goalModel(A,B),poi=scoreProbability(m.hx,m.ax),elo=(scoreTeam45(A.intel)-scoreTeam45(B.intel))/400+.5;const mc=runMonteCarlo(m.hx,m.ax,elo,window.ZF_DEVICE_MODE?.predictionIterations||20000);let p={home:mc.home*.5+poi.home*.32+elo*.18,draw:mc.draw*.5+poi.draw*.32+(1-Math.max(elo,1-elo))*.18,away:mc.away*.5+poi.away*.32+(1-elo)*.18};const q=Math.min(A.intel.dataScore||0,B.intel.dataScore||0);const s=p.home+p.draw+p.away;p={home:p.home/s,draw:p.draw/s,away:p.away/s};const scores=[];for(let h=0;h<=6;h++)for(let a=0;a<=6;a++)scores.push({h,a,p:poissonProb(m.hx,h)*poissonProb(m.ax,a)});scores.sort((x,y)=>y.p-x.p);const best=scores[0]||{h:1,a:1,p:0};return {...p,best:{h:best.h,a:best.a},xgHome:m.hx,xgAway:m.ax,mc,poisson:poi,confidence:Math.max(.2,Math.min(.94,Math.max(p.home,p.draw,p.away)*(q>=65?1:.78))),quality:{score:q,level:q>=78?'très bonne':q>=58?'moyenne':'à renforcer',canRecommend:q>=50},dataAudit:{score:q,history:(A.intel.form.length+B.intel.form.length),issues:[]},dataSources:{home:A.intel.dataSources,away:B.intel.dataSources},scenarios:scores.slice(0,6)} }
function prediction45Render(A,B,p){const sc=p.scenarios||[],prob=(x)=>Math.round(x*100);return `<div class="zf45-pred"><div class="zf45-heroes"><div><img src="${esc45(A.logo)}"><b>${esc45(A.name)}</b></div><strong>VS</strong><div><img src="${esc45(B.logo)}"><b>${esc45(B.name)}</b></div></div><div class="zf45-main-score"><small>SCORE FINAL LE PLUS PROBABLE</small><b>${p.best.h} – ${p.best.a}</b><span>Confiance ${prob(p.confidence)}% · Qualité des données ${p.quality.score}/100</span></div><div class="zf45-probs"><div><b>${prob(p.home)}%</b><small>Victoire ${esc45(A.name)}</small></div><div><b>${prob(p.draw)}%</b><small>Nul</small></div><div><b>${prob(p.away)}%</b><small>Victoire ${esc45(B.name)}</small></div></div><div class="zf45-grid"><div><b>xG</b><span>${p.xgHome.toFixed(2)} – ${p.xgAway.toFixed(2)}</span></div><div><b>BTTS</b><span>${prob(p.mc.btts)}%</span></div><div><b>Over 2,5</b><span>${prob(p.mc.over25)}%</span></div><div><b>Simulations</b><span>${p.mc.iterations.toLocaleString('fr-FR')}</span></div></div><div class="zf45-scenarios"><b>Scénarios principaux</b>${sc.map(x=>`<span>${x.h} – ${x.a}<i>${prob(x.p)}%</i></span>`).join('')}</div><div class="zf45-sourcebox"><b>Données utilisées</b><small>${Object.entries(p.dataSources.home||{}).map(([k,v])=>k+' × '+v).concat(Object.entries(p.dataSources.away||{}).map(([k,v])=>k+' × '+v)).join(' · ')||'Cache local'}</small></div><p class="zf45-disclaimer">La confiance indique la stabilité des données et l'accord des modèles. Elle ne garantit pas le résultat réel.</p></div>`}

function pageComparator45(){return `<div class="page-head"><div><h1>Comparateur</h1><p>Compare deux équipes avec Z-Foot Data Fusion.</p></div></div><div class="grid"><div class="card c-12"><div class="comp-controls"><label>Type<select id="comp-type"><option value="club">Club / équipe</option><option value="country">Pays / sélection</option></select></label></div><div class="comp-inputs"><input id="comp-a" autocomplete="off" placeholder="PSG, France…"><div class="vs-mid">VS</div><input id="comp-b" autocomplete="off" placeholder="Real Madrid, Espagne…"></div><button id="compare-run" class="btn-primary" type="button">Comparer</button><div id="comparator-root" style="margin-top:24px"><div class="empty-hint">Entre deux équipes puis lance la comparaison.</div></div></div></div>`}

function pagePred45(){return `<div class="page-head"><div><h1>Prédictions</h1><p>Z-Foot fusionne plusieurs sources et modèles avant de donner un résultat.</p></div></div><div class="grid"><div class="card c-12"><div class="simulation-form"><label>Type<select id="zf45-type"><option value="club">Club / équipe</option><option value="country">Pays / sélection</option></select></label><label>Équipe A<input id="zf45-a" autocomplete="off" placeholder="France"></label><div class="sim-vs">VS</div><label>Équipe B<input id="zf45-b" autocomplete="off" placeholder="Espagne"></label><button class="primary-btn" id="zf45-run" type="button">Lancer la prédiction</button></div><div id="zf45-pred-root"><div class="empty-hint">Entre deux équipes réelles pour commencer.</div></div></div><div class="card c-12"><div class="card-title">QUALITÉ DES DONNÉES</div><p class="empty-hint">Z-Foot ne remplace pas une donnée absente par un faux 0 : une donnée inconnue reste affichée comme indisponible et les autres sources continuent d’être utilisées.</p></div></div>`}

async function runComp45(){const root=document.getElementById('comparator-root'),a=document.getElementById('comp-a')?.value,b=document.getElementById('comp-b')?.value,type=document.getElementById('comp-type')?.value||'club';if(!a||!b){root.innerHTML='<div class="empty-hint">Entre les deux équipes.</div>';return}root.innerHTML='<div class="ai-loading"><span></span> Fusion des sources et calcul du comparateur…</div>';try{const d=await analyze45({query:a,type},{query:b,type});root.innerHTML=compare45(d);root.dataset.zf45=JSON.stringify({A:d.A,B:d.B});}catch(e){root.innerHTML='<div class="ai-error">'+esc45(e.message||'Comparaison impossible.')+'</div>'}}
async function runPred45(){const root=document.getElementById('zf45-pred-root'),a=document.getElementById('zf45-a')?.value,b=document.getElementById('zf45-b')?.value,type=document.getElementById('zf45-type')?.value||'club';if(!a||!b){root.innerHTML='<div class="empty-hint">Entre les deux équipes.</div>';return}root.innerHTML='<div class="ai-loading"><span></span> Collecte de l’historique, statistiques et données d’effectif…</div>';try{const [A,B]=await Promise.all([resolveTeam45(a,type),resolveTeam45(b,type)]);const [ia,ib]=await Promise.all([collect45(A),collect45(B)]);A.intel=ia;B.intel=ib;const p=pred45(A,B);root.innerHTML=prediction45Render(A,B,p)}catch(e){root.innerHTML='<div class="ai-error">'+esc45(e.message||'Prédiction impossible.')+'</div>'}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-zf45-predict]');if(b){const root=b.closest('.zf45-compare'),names=root?.querySelectorAll('.zf45-heroes b');if(names?.length>=2){setActivePage('predictions');setTimeout(()=>{document.getElementById('zf45-a').value=names[0].textContent;document.getElementById('zf45-b').value=names[1].textContent;runPred45()},80)}}});
window.ZF45={resolveTeam:resolveTeam45,collect:collect45,predict:pred45,analyze:analyze45};


function bindPredictionPageV45(){
  document.getElementById('zf45-run')?.addEventListener('click',runPred45);
  ['zf45-a','zf45-b'].forEach(id=>document.getElementById(id)?.addEventListener('keydown',e=>{if(e.key==='Enter')runPred45();}));
  renderLivePredictions?.();
}
function bindComparatorV45(){
  document.getElementById('compare-run')?.addEventListener('click',runComp45);
  ['comp-a','comp-b'].forEach(id=>document.getElementById(id)?.addEventListener('keydown',e=>{if(e.key==='Enter')runComp45();}));
}
function pageComparatorV45(){return pageComparator45()}
function pagePredictionsV45(){return pagePred45()}
const st=document.createElement('style');st.textContent=`
.zf45-heroes{display:grid;grid-template-columns:1fr 60px 1fr;gap:12px;align-items:center;text-align:center;padding:14px}.zf45-heroes>div{display:grid;gap:7px;justify-items:center;min-width:0}.zf45-heroes img{width:64px;height:64px;object-fit:contain;border-radius:14px}.zf45-heroes b{font-size:16px;overflow-wrap:anywhere}.zf45-heroes small{opacity:.55}.zf45-heroes strong{opacity:.45;font-size:20px}.zf45-score,.zf45-main-score{margin:10px 0;padding:22px;border:1px solid var(--border);border-radius:16px;background:var(--panel-2);text-align:center;display:grid;gap:7px}.zf45-score b,.zf45-main-score>b{font-size:34px}.zf45-score span,.zf45-main-score small{font-size:11px;opacity:.55}.zf45-score small,.zf45-main-score span{opacity:.65}.zf45-metrics{display:grid;gap:8px;margin-top:12px}.zf45-metric{display:grid;grid-template-columns:minmax(95px,1fr) 42px minmax(80px,2fr) 42px;gap:8px;align-items:center}.zf45-metric span{font-size:11px}.zf45-metric b{text-align:center;font-size:12px}.zf45-metric div{height:6px;border-radius:99px;background:var(--panel-3);overflow:hidden}.zf45-metric i{display:block;height:100%;background:var(--green);border-radius:99px}.zf45-sources,.zf45-sourcebox{margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:14px;display:grid;gap:9px}.zf45-sources div{display:grid;gap:3px}.zf45-sources small,.zf45-sourcebox small{font-size:10px;opacity:.6;overflow-wrap:anywhere}.zf45-probs,.zf45-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}.zf45-grid{grid-template-columns:repeat(4,1fr);margin-top:9px}.zf45-probs div,.zf45-grid div{padding:14px;border:1px solid var(--border);border-radius:14px;text-align:center;display:grid;gap:5px}.zf45-probs b{font-size:25px}.zf45-probs small,.zf45-grid b,.zf45-grid span{font-size:10px;opacity:.65}.zf45-scenarios{margin-top:12px;padding:14px;border:1px solid var(--border);border-radius:14px;display:grid;gap:8px}.zf45-scenarios>b{font-size:12px}.zf45-scenarios span{display:flex;justify-content:space-between;padding:8px;background:var(--panel-3);border-radius:9px}.zf45-scenarios i{font-style:normal;opacity:.65}.zf45-disclaimer{font-size:10px;opacity:.5;text-align:center;margin:14px 0 0}.zf45-pred{padding-top:6px}.zf45-compare .primary-btn{margin-top:12px;width:100%}@media(max-width:650px){.zf45-heroes{grid-template-columns:1fr 30px 1fr}.zf45-heroes img{width:52px;height:52px}.zf45-heroes b{font-size:13px}.zf45-metric{grid-template-columns:minmax(80px,1fr) 32px minmax(50px,1.5fr) 32px}.zf45-probs{grid-template-columns:1fr}.zf45-grid{grid-template-columns:repeat(2,1fr)}.zf45-score b,.zf45-main-score>b{font-size:30px}}
`;document.head.appendChild(st);
const PAGES = {
  accueil: pageAccueil,
  direct: pageDirect,
  calendrier: pageCalendrier,
  comparateur: pageComparatorV45,
  actualites: pageActualites,
  predictions: pagePredictionsV45,
  favoris: pageMesClubs,
  classements: pageClassements,
  mesclubs: pageMesClubs,
  plus: pagePlusV17,
  decouvrir: pageDecouvrir,
  'trouver-match': pageTrouverMatch,
  cartes: pageShareCards,
  challenge: pageChallenge,
  radar: pageRadar,
  matchcenter: ()=>zfMatchCenter(window.__ZF_MATCH_CENTER_ID),
  entity: entityPage,
};

function drawFormation(container){ if(container){ container.innerHTML=''; } }

let ZF_CALENDAR_MATCHES=[];
async function loadCalendarDate(dateStr){
  const root=document.getElementById('calendar-root'),status=document.getElementById('cal-status');
  if(!dateStr)return;
  const ck=`zfoot-calendar-${dateStr}`;
  const cached=cacheRead(ck,2*60*60*1000);
  if(cached){ ZF_CALENDAR_MATCHES=cached; if(root)renderCalendarFixtures(cached,root,status,dateStr,true); return; }
  if(root){root.innerHTML='<div class="ai-loading"><span></span> Chargement du calendrier…</div>';if(status)status.textContent='';}
  try{
    let matches=[];

    try{
      const d=await ZF_FREE.json(`/eventsday.php?d=${encodeURIComponent(dateStr)}&s=Soccer`);
      matches=(d.events||[]).filter(Boolean).map(e=>({
        fixture:{id:`tsdb-${e.idEvent}`,date:`${e.dateEvent||dateStr}T${e.strTime||'00:00:00'}${String(e.strTime||'').includes('Z')?'':'Z'}`,status:{short:e.strStatus||'NS',long:e.strStatus||'À venir'}},
        league:{id:e.idLeague,name:e.strLeague||'Football',country:e.strCountry||''},
        teams:{home:{id:e.idHomeTeam,name:e.strHomeTeam,logo:e.strHomeTeamBadge||''},away:{id:e.idAwayTeam,name:e.strAwayTeam,logo:e.strAwayTeamBadge||''}},
        goals:{home:e.intHomeScore==null?null:Number(e.intHomeScore),away:e.intAwayScore==null?null:Number(e.intAwayScore)},
        __source:''
      }));
    }catch(_){ }

    if(!matches.length){
      try{
        const d=await zfFetchJSON(`https://site.api.espn.com/apis/site/v2/sports/soccer/scoreboard?dates=${dateStr.replace(/-/g,'')}`,90*60*1000);
        matches=(d.events||[]).map(e=>{const c=e.competitions?.[0]||{},cs=c.competitors||[];const h=cs.find(x=>x.homeAway==='home')||{},a=cs.find(x=>x.homeAway==='away')||{};return {fixture:{id:`espn-${e.id}`,date:e.date,status:{short:c.status?.type?.shortDetail||c.status?.type?.name||'NS',long:c.status?.type?.detail||'À venir',elapsed:c.status?.clock?Math.floor(c.status.clock/60):null}},league:{name:c.league?.name||e.season?.slug||'Football',country:''},teams:{home:{id:h.team?.id,name:h.team?.displayName,logo:h.team?.logo||''},away:{id:a.team?.id,name:a.team?.displayName,logo:a.team?.logo||''}},goals:{home:h.score!=null?Number(h.score):null,away:a.score!=null?Number(a.score):null},__source:''};});
      }catch(_){ }
    }

    if(!matches.length){
      const d=await API_FOOTBALL.fixtures(dateStr);
      matches=d.response||[];
    }
    matches.sort((a,b)=>new Date(a.fixture?.date)-new Date(b.fixture?.date));
    ZF_CALENDAR_MATCHES=matches;
    cacheWrite(ck,matches);
    if(root)renderCalendarFixtures(matches,root,status,dateStr,false);
  }catch(err){
    if(status)status.textContent='Impossible de joindre une source calendrier';
    if(root)root.innerHTML=`<div class="ai-error">${escapeHTML(err.message||'Impossible de charger les matchs.')}</div>`;
  }
}
function renderCalendarFixtures(matches,root,status,dateStr,cached){
  root.dataset.matches=JSON.stringify(matches||[]);
  root.dataset.cached=cached?'1':'0';
  if(status)status.textContent=`${matches.length} match${matches.length>1?'s':''}`;
  if(!matches.length){root.innerHTML='<div class="empty-hint">Aucun match trouvé pour cette date.</div>';return;}
  root.innerHTML=`<div class="calendar-match-list">${matches.map(m=>{
    const h=m.teams?.home||{},a=m.teams?.away||{},st=m.fixture?.status||{},live=['1H','2H','ET','LIVE','HT'].includes(st.short),finished=['FT','AET','PEN'].includes(st.short),score=live||finished?`${m.goals?.home??0} - ${m.goals?.away??0}`:'—';
    const dt=m.fixture?.date?new Date(m.fixture.date).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'—';
    return `<div class="calendar-match" data-match-id="${escapeHTML(String(m.fixture?.id||''))}"><div class="calendar-match-comp"><b>${escapeHTML(m.league?.name||'Compétition')}</b><small>${escapeHTML(m.league?.country||'')} · ${escapeHTML(dt)}</small></div><div class="calendar-match-team"><img src="${escapeHTML(h.logo||'')}" alt=""><span>${escapeHTML(h.name||'—')}</span></div><div class="calendar-score"><b>${escapeHTML(score)}</b><small>${escapeHTML(st.long||st.short||'Prévu')}</small></div><div class="calendar-match-team away"><span>${escapeHTML(a.name||'—')}</span><img src="${escapeHTML(a.logo||'')}" alt=""></div></div>`;
  }).join('')}</div>`;
}

function bindRealCalendar(){
  const input=document.getElementById('cal-date');if(!input)return;
  const load=()=>loadCalendarDate(input.value);
  input.addEventListener('change',load);
  document.getElementById('cal-today')?.addEventListener('click',()=>{input.value=new Date().toISOString().slice(0,10);load();});
  document.getElementById('cal-prev')?.addEventListener('click',()=>{const d=new Date(input.value+'T12:00:00');d.setDate(d.getDate()-1);input.value=d.toISOString().slice(0,10);load();});
  document.getElementById('cal-next')?.addEventListener('click',()=>{const d=new Date(input.value+'T12:00:00');d.setDate(d.getDate()+1);input.value=d.toISOString().slice(0,10);load();});
  document.querySelectorAll('[data-cal-filter]').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('[data-cal-filter]').forEach(x=>x.classList.toggle('active',x===btn));
    const root=document.getElementById('calendar-root');if(!root)return;
    let matches=[];try{matches=JSON.parse(root.dataset.matches||'[]')}catch(_){return;}
    const mode=btn.dataset.calFilter;
    if(mode==='live')matches=matches.filter(m=>{const st=String(m.fixture?.status?.short||'').toUpperCase();return ['1H','2H','ET','LIVE','HT'].includes(st)||st.includes('LIVE');});
    if(mode==='favorites'){
      const names=MY_FAVORITES.map(f=>String(f.name||'').toLowerCase()).filter(Boolean);
      matches=matches.filter(m=>names.some(n=>String(m.teams?.home?.name||'').toLowerCase().includes(n)||String(m.teams?.away?.name||'').toLowerCase().includes(n)));
    }
    renderCalendarFixtures(matches,root,document.getElementById('cal-status'),input.value,root.dataset.cached==='1');
  }));
  load();
}

function bindHomeActions(){
  if(window.__ZF_HOME_BOUND)return;
  window.__ZF_HOME_BOUND=true;
  document.body.addEventListener('click',e=>{
    if(e.target.closest('[data-home-refresh]')){e.preventDefault();refreshLiveMatches(true);refreshNews(true);} 
  });
}

let setActivePage = function(name){
  const target = PAGES[name] ? name : '404';
  document.getElementById('content').innerHTML = PAGES[target]();

  document.querySelectorAll('.nav-item[data-page]').forEach(n=>{
    n.classList.toggle('active', n.dataset.page===target);
  });
  document.querySelectorAll('.bn-item[data-page]').forEach(n=>{
    n.classList.toggle('active', n.dataset.page===target || (target==='favoris'&&n.dataset.page==='favoris'));
  });

  drawFormation(document.getElementById('pitch'));

  closeSidebar();
  if(target==='accueil') refreshHome();
  if(target==='comparateur') bindComparatorV45();
  if(target==='mesclubs' || target==='favoris') bindMesClubs();
  if(target==='classements') bindClassements();
  if(target==='direct'){document.getElementById('live-refresh')?.addEventListener('click',()=>refreshLiveMatches(true));refreshLiveMatches(false);}
  if(target==='predictions'){bindPredictionPageV45();refreshLiveMatches(false);}
  if(target==='calendrier')bindRealCalendar();
  if(target==='challenge'){bindChallenge();updateChallengeResults();const zfChallengeToday=new Date().toISOString().slice(0,10);if(!challengeUpcomingMatches().length&&typeof loadCalendarDate==='function'&&window.__ZF_CHALLENGE_AUTOLOAD_DATE!==zfChallengeToday){window.__ZF_CHALLENGE_AUTOLOAD_DATE=zfChallengeToday;loadCalendarDate(zfChallengeToday).then(()=>{if(document.getElementById('challenge-list'))setActivePage('challenge')}).catch(()=>{});}}
  if(target==='trouver-match')bindFinder();
  if(target==='cartes')bindShareCards();
  if(target==='radar'){}
  window.scrollTo({top:0, behavior:'instant'});
}




function pagePlusV17(){const items=[['calendrier','Calendrier','CAL'],['comparateur','Comparateur','VS'],['predictions','Prédictions','PR'],['classements','Classements','TOP'],['mesclubs','Mes clubs','★'],['actualites','Actualités','NEWS'],['decouvrir','Découvrir','DISC'],['challenge','Challenge','★'],['quiz','Quiz du jour','QUIZ'],['trouver-match','Trouver un match','SEARCH'],['radar','Radar Z-Foot','RADAR'],['cartes','Cartes à partager','CARD'],['parametres','Paramètres','SET']];return `<div class="page-head"><div><h1>Plus</h1><p>Toutes les fonctions Z-Foot</p></div></div><div class="sheet-list">${items.map(i=>`<a href="#" class="sheet-item" data-page="${i[0]}"><span class="ic">${i[2]}</span>${i[1]}</a>`).join('')}</div>`}

const ZF_NOTIFICATION_FEED_KEY='zfoot-notification-feed-v2';
function zfNotificationFeed(){try{return JSON.parse(localStorage.getItem(ZF_NOTIFICATION_FEED_KEY)||'[]')}catch(_){return []}}
function zfSaveNotificationFeed(list){try{localStorage.setItem(ZF_NOTIFICATION_FEED_KEY,JSON.stringify(list.slice(0,60)))}catch(_){} }
function zfAddNotification(title,body,type='info',id=''){
  const key=id||`${type}|${title}|${body}`;const list=zfNotificationFeed();if(list.some(x=>x.id===key))return;
  list.unshift({id:key,title,body,type,at:Date.now(),read:false});zfSaveNotificationFeed(list);updateNotificationUI();
}
function zfPush(title,body,id){
  zfAddNotification(title,body,'live',id);
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  const store=zfNotifyStore();if(store[id])return;
  try{navigator.serviceWorker?.ready.then(reg=>reg.showNotification(title,{body,icon:'image.png',badge:'logo.svg',tag:id,data:{url:'./'}})).catch(()=>new Notification(title,{body,icon:'image.png',tag:id}));}catch(_){try{new Notification(title,{body,icon:'image.png',tag:id});}catch(__){ }}
  zfRememberNotification(id);
}
function updateNotificationUI(){
  const list=zfNotificationFeed(),unread=list.filter(x=>!x.read).length;
  const bell=document.getElementById('notification-bell');if(bell){let badge=bell.querySelector('.notify-count');if(!badge){badge=document.createElement('span');badge.className='notify-count';bell.appendChild(badge);}badge.textContent=unread>99?'99+':String(unread);badge.hidden=unread===0;}
  const panel=document.getElementById('notification-panel');if(!panel)return;
  panel.querySelector('.notification-list').innerHTML=list.length?list.slice(0,30).map(x=>`<button class="notification-item ${x.read?'read':''}" data-notification-id="${escapeHTML(x.id)}"><span class="notification-type ${escapeHTML(x.type)}"></span><span><b>${escapeHTML(x.title)}</b><small>${escapeHTML(x.body)}</small><em>${new Date(x.at).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</em></span></button>`).join(''):'<div class="notification-empty">Aucune notification.</div>';
}
function openNotificationCenter(){
  let panel=document.getElementById('notification-panel');
  if(!panel){panel=document.createElement('aside');panel.id='notification-panel';panel.className='notification-panel';panel.innerHTML='<div class="notification-head"><div><b>Notifications</b><small>Uniquement pour tes clubs, joueurs et pays favoris</small></div><button type="button" data-notify-close>×</button></div><div class="notification-actions"><button type="button" data-notify-enable>Activer les notifications</button><button type="button" data-notify-readall>Tout lire</button></div><div class="notification-list"></div>';document.body.appendChild(panel);panel.addEventListener('click',e=>{if(e.target.closest('[data-notify-close]'))panel.classList.remove('open');if(e.target.closest('[data-notify-enable]'))enableNotifications().then(ok=>{if(ok)zfAddNotification('Notifications activées','Z-Foot peut maintenant vous prévenir des événements importants.','system','notify-enabled');});if(e.target.closest('[data-notify-readall]')){const list=zfNotificationFeed().map(x=>({...x,read:true}));zfSaveNotificationFeed(list);updateNotificationUI();}const item=e.target.closest('[data-notification-id]');if(item){const id=item.dataset.notificationId;const list=zfNotificationFeed().map(x=>x.id===id?{...x,read:true}:x);zfSaveNotificationFeed(list);updateNotificationUI();if(id.startsWith('prediction-')){const fid=id.startsWith('prediction-upcoming-')?id.slice(19):id.slice(11);const m=LIVE_STATE.items.find(x=>String(x.fixture?.id)===fid);setActivePage('predictions');setTimeout(()=>{const a=document.getElementById('sim-a'),b=document.getElementById('sim-b');if(m&&a&&b){a.value=m.teams?.home?.name||'';b.value=m.teams?.away?.name||'';a.dispatchEvent(new Event('input'));b.dispatchEvent(new Event('input'));}},100);}}});}
  panel.classList.add('open');updateNotificationUI();
}

function bindNavClicks(){
  document.body.addEventListener('click', (e)=>{
    const bell=e.target.closest('.icon-btn[title="Notifications"]');
    if(bell){ e.preventDefault(); openNotificationCenter(); return; }
    const star=e.target.closest('.icon-btn[title="Favoris"]');
    if(star){ e.preventDefault(); setActivePage('mesclubs'); return; }
    const matchRow=e.target.closest('[data-match-id]');
    if(matchRow && !e.target.closest('button,a,input')){ e.preventDefault(); window.__ZF_MATCH_CENTER_ID=matchRow.dataset.matchId; setActivePage('matchcenter'); setTimeout(()=>bindMatchCenter(window.__ZF_MATCH_CENTER_ID),30); return; }
    const item = e.target.closest('[data-page]');
    if(item){
      e.preventDefault();
      setActivePage(item.dataset.page);
    }
  });
}

function closeSidebar(){
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('scrim').classList.remove('show');
}

function bindSidebarToggle(){
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('scrim');
  document.getElementById('burger').addEventListener('click', ()=>{
    sidebar.classList.add('open');
    scrim.classList.add('show');
  });
  scrim.addEventListener('click', closeSidebar);
}

const ZF_STARTUP={tasks:{dom:false,storage:false,fonts:false,data:false,render:false},weights:{dom:18,storage:14,fonts:16,data:22,render:30},startedAt:performance.now(),minDuration:900};
function zfLoaderEls(){return{root:document.getElementById('zf-loader'),bar:document.getElementById('zf-loader-bar'),status:document.getElementById('zf-loader-status')}}
function zfProgress(){const total=Object.values(ZF_STARTUP.weights).reduce((a,b)=>a+b,0);const done=Object.entries(ZF_STARTUP.tasks).reduce((s,[k,v])=>s+(v?ZF_STARTUP.weights[k]:0),0);const value=Math.round(done/total*100);const e=zfLoaderEls();if(e.bar){e.bar.style.animation='none';e.bar.style.width=Math.max(8,value)+'%';}return value}
function zfStatus(t){const e=zfLoaderEls();if(e.status)e.status.textContent=t}
function zfFrame(){return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}
async function zfBoot(){
  const loader=zfLoaderEls();
  try{
    zfStatus('Initialisation…');ZF_STARTUP.tasks.dom=true;zfProgress();
    try{window.__ZF_STORAGE={favorites:JSON.parse(localStorage.getItem(FAVORITES_KEY)||localStorage.getItem('zfoot-favorites')||'[]'),settings:JSON.parse(localStorage.getItem('zfoot-settings')||'{}')};updateFavoriteCount()}catch(_){window.__ZF_STORAGE={favorites:[],settings:{}}}
    ZF_STARTUP.tasks.storage=true;zfStatus('Préférences locales chargées');zfProgress();
    try{if(document.fonts&&document.fonts.ready)await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,250))]);}catch(_){ }
    ZF_STARTUP.tasks.fonts=true;zfStatus('Interface prête');zfProgress();
    await zfFrame();window.__ZF_DATA_READY=true;ZF_STARTUP.tasks.data=true;zfStatus('Données prêtes');zfProgress();
    try{bindNavClicks();bindSidebarToggle();bindNewsActions();bindHomeActions();hydrateFavoriteLogosFromSearch();updateNotificationUI();setActivePage('accueil')}catch(error){console.warn('Z-Foot interface:',error);try{document.getElementById('content').innerHTML=PAGES.accueil()}catch(_){}}
    ZF_STARTUP.tasks.render=true;zfStatus('Chargement des données…');zfProgress();
    // Affichage immédiat depuis le cache, puis rafraîchissement réseau en arrière-plan.
    refreshNews(false).then(()=>{if(document.querySelector('[data-page="accueil"]'))renderHomeNews();}).catch(()=>{});
    refreshLiveMatches(false).then(()=>{if(document.querySelector('[data-page="accueil"]'))renderHomeLive();}).catch(()=>{});
    setTimeout(()=>{refreshNews(true).catch(()=>{});refreshLiveMatches(true).catch(()=>{});},120);
    setInterval(()=>refreshNews(true).catch(()=>{}),NEWS_REFRESH_MS);
    setInterval(()=>refreshLiveMatches(false).catch(()=>{}),LIVE_REFRESH_MS);
    setInterval(()=>{refreshFavoriteMatches().then(()=>{notifyUpcomingFavorites();zfSmartAlerts(LIVE_STATE.items||[])}).catch(()=>{});},10*60*1000);
    setInterval(()=>localLiveTick(),LOCAL_LIVE_TICK_MS);
    setInterval(()=>{if(document.getElementById('standings-list'))loadAllStandings(true).catch(()=>{});},STANDINGS_REFRESH_MS);
    setInterval(()=>{updateChallengeResults().catch?.(()=>{});},5*60*1000);
    await zfFrame();
    const elapsed=performance.now()-ZF_STARTUP.startedAt;if(elapsed<ZF_STARTUP.minDuration)await new Promise(r=>setTimeout(r,ZF_STARTUP.minDuration-elapsed));
    const e=zfLoaderEls();
    document.body.classList.add('zf-ready');
    if(e.root){e.root.classList.add('done');e.root.setAttribute('aria-hidden','true');setTimeout(()=>e.root.remove(),700)}
    window.__ZF_BOOT_COMPLETED=true;
  }catch(error){
    try{const content=document.getElementById('content');if(content&&!content.innerHTML.trim())content.innerHTML=PAGES.accueil()}catch(_){ }
    ZF_STARTUP.tasks.render=true;zfProgress();
    document.body.classList.add('zf-ready');
    if(loader?.root){loader.root.classList.add('done');loader.root.setAttribute('aria-hidden','true');setTimeout(()=>loader.root.remove(),700)}
    window.__ZF_BOOT_COMPLETED=true;
  }
}
if(!window.__ZF_BOOT_STARTED){
  window.__ZF_BOOT_STARTED=true;
  const __zfStartBoot=()=>zfBoot().catch(err=>{console.error('Z-Foot boot fatal:',err);if(window.__ZF_SHOW_FATAL)window.__ZF_SHOW_FATAL(err&&err.message?err.message:'fatal');});
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',__zfStartBoot,{once:true});
  else __zfStartBoot();
}


function zfRead(k,fb){try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(fb));}catch(_){return fb;}}
function zfWrite(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){} }
function zfMaskMessage(text){
  const t=String(text||'').trim();
  if(!t)return {ok:false,text:''};
  const suspicious=[/\b(?:n[i1]que|pute|putain|fdp|fils\s+de\s+pute|encul|salope|connard|connasse)\b/i,/\b(?:porn|porno|sexcam|nudes?|onlyfans)\b/i,/\b(?:kill|tue|tuer|meurt|suicide)\b/i,/https?:\/\//i];
  const bad=suspicious.some(r=>r.test(t));
  return bad?{ok:false,text:'#'.repeat(Math.min(Math.max(t.length,5),180)),reason:'message non autorisé'}:{ok:true,text:t};
}
async function zfAIModerateMessage(text){
  const local=zfMaskMessage(text); if(!local.ok)return local;
  const url=window.ZF_AI_MODERATION_URL||window.ZF_CONFIG?.aiModerationUrl||'';
  if(!url)return local;
  try{
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
    if(!r.ok)return local;
    const d=await r.json();
    if(d&&d.ok===false)return {ok:false,text:'#'.repeat(Math.min(Math.max(String(text).length,5),180)),reason:'modération IA'};
  }catch(_){ }
  return local;
}
const ZF_LANG_KEY='zfoot-language-v1';const ZF_LANGS={fr:{name:'Français',code:'fr',flag:'🇫🇷'},en:{name:'English',code:'en',flag:'🇬🇧'},zh:{name:'中文',code:'zh',flag:'🇨🇳'},ar:{name:'العربية',code:'ar',flag:'🇸🇦'},ru:{name:'Русский',code:'ru',flag:'🇷🇺'},ko:{name:'한국어',code:'ko',flag:'🇰🇷'}};const ZF_T={fr:{settings:'Paramètres',settingsSub:'Personnalise Z-Foot',language:'Langue',data:'Données locales',clearCache:'Vider le cache',clearAll:'Réinitialiser Z-Foot',search:'Rechercher un joueur, club, match, compétition...'},en:{settings:'Settings',settingsSub:'Customize Z-Foot',language:'Language',data:'Local data',clearCache:'Clear cache',clearAll:'Reset Z-Foot',search:'Search a player, club, match, competition...'},zh:{settings:'设置',settingsSub:'自定义 Z-Foot',language:'语言',data:'本地数据',clearCache:'清除缓存',clearAll:'重置 Z-Foot',search:'搜索球员、俱乐部、比赛、赛事...'},ar:{settings:'الإعدادات',settingsSub:'تخصيص Z-Foot',language:'اللغة',data:'البيانات المحلية',clearCache:'مسح التخزين المؤقت',clearAll:'إعادة ضبط Z-Foot',search:'ابحث عن لاعب أو نادٍ أو مباراة أو بطولة...'},ru:{settings:'Настройки',settingsSub:'Настройка Z-Foot',language:'Язык',data:'Локальные данные',clearCache:'Очистить кэш',clearAll:'Сбросить Z-Foot',search:'Поиск игрока, клуба, матча, турнира...'},ko:{settings:'설정',settingsSub:'Z-Foot 설정',language:'언어',data:'로컬 데이터',clearCache:'캐시 지우기',clearAll:'Z-Foot 초기화',search:'선수, 클럽, 경기, 대회 검색...'}};function zfLang(){try{return localStorage.getItem(ZF_LANG_KEY)||'en'}catch(_){return'en'}}function zfSetLang(v){if(!ZF_LANGS[v])v='en';try{localStorage.setItem(ZF_LANG_KEY,v)}catch(_){}document.documentElement.lang=v;document.documentElement.dir=v==='ar'?'rtl':'ltr';if(typeof applyLanguage==='function')applyLanguage();if(window.__ZF_CURRENT_PAGE)try{setActivePage(window.__ZF_CURRENT_PAGE)}catch(_){}if(typeof refreshNews==='function')refreshNews(true).catch(()=>{})}function zfText(k){return(ZF_T[zfLang()]||ZF_T.en)[k]||ZF_T.en[k]||k}function applyLanguage(){const v=zfLang();document.documentElement.lang=v;document.documentElement.dir=v==='ar'?'rtl':'ltr';const map={Accueil:'home','Découvrir':'discover','En direct':'live','Calendrier':'calendar','Prédictions':'pred','Comparateur':'compare','Mes clubs':'clubs','Challenge':'challenge','Quiz du jour':'quiz','Trouver un match':'find','Radar Z-Foot':'radar','Cartes à partager':'cards','Paramètres':'settings','Actualités':'news'};document.querySelectorAll('.nav-item span,.bn-item span,.sheet-item').forEach(el=>{const key=map[el.textContent.trim()];if(key&&ZF_T[v]?.[key])el.textContent=ZF_T[v][key]});const input=document.getElementById('global-search');if(input)input.placeholder=zfText('search')}window.zfLang=zfLang;window.zfSetLang=zfSetLang;window.zfText=zfText;window.applyLanguage=applyLanguage;
function pageParametresV17(){return `<div class="page-head"><div><h1>${zfText('settings')}</h1><p>${zfText('settingsSub')}</p></div></div><div class="settings-grid"><div class="card"><div class="card-head"><div class="card-title">${zfText('language')}</div></div><select id="zf-language">${Object.entries(ZF_LANGS).map(([k,v])=>`<option value="${k}" ${k===zfLang()?'selected':''}>${v.flag} ${v.name}</option>`).join('')}</select></div><div class="card"><div class="card-head"><div class="card-title">${zfText('data')}</div></div><button class="secondary-btn" id="zf-clear-cache">${zfText('clearCache')}</button><button class="secondary-btn danger-btn" id="zf-clear-all">${zfText('clearAll')}</button></div></div>`}function bindParametresV17(){document.getElementById('zf-language')?.addEventListener('change',e=>zfSetLang(e.target.value));document.getElementById('zf-clear-cache')?.addEventListener('click',()=>{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i)||'';if(/^zfoot-(api-cache|free:|search-cache|calendar|fav-next|official-news|team-|free-|translation-)/.test(k))localStorage.removeItem(k)}setActivePage('parametres')});document.getElementById('zf-clear-all')?.addEventListener('click',()=>{if(!confirm('Réinitialiser Z-Foot ?'))return;const lang=zfLang();localStorage.clear();localStorage.setItem(ZF_LANG_KEY,lang);location.reload()})}

function dynamicReliability(p){
  const fa=p?.formA||{},fb=p?.formB||{},lf=p?.liveFeatures||{};
  const sample=(fa.sample||0)+(fb.sample||0);
  const live=(lf.shots||0)+(lf.shotsOn||0)+(lf.corners||0)+(lf.dangerous||0);
  const uncertainty=Number(p?.uncertainty||0);
  const balance=Math.abs(Number(p?.home||0)-Number(p?.away||0));
  let v=48+Math.min(18,sample*1.1)+Math.min(14,live*.16)+balance*16-uncertainty*28;
  if(lf.elapsed>75)v+=4;
  if(lf.intensity>.3)v-=5;
  return Math.round(clamp(v,46,88));
}
function probableFinal(r){
  const m=r?.m||{},p=r?.pred||{},ch=Number(m.goals?.home??0),ca=Number(m.goals?.away??0),elapsed=Number(m.fixture?.status?.elapsed||0),xgH=Number(p.xgHome||0),xgA=Number(p.xgAway||0);
  if(elapsed>=88)return {h:ch,a:ca};
  const rem=clamp((90-elapsed)/90,.03,1);
  const eh=Math.max(0,xgH*rem),ea=Math.max(0,xgA*rem);
  let h=ch+(eh>.72?Math.max(1,Math.round(eh)):eh>.25?1:0);
  let a=ca+(ea>.72?Math.max(1,Math.round(ea)):ea>.25?1:0);
  if(h===ch&&a===ca){if(eh>=ea)h++;else a++;}
  if(h===ch&&a===ca){if(ch===ca)h++;else if(ch>ca)a++;}
  return {h,a};
}
function renderLivePredictionV14(r){
  const m=r?.m||{},p=r?.pred||{},st=m.fixture?.status||{},ch=Number(m.goals?.home??0),ca=Number(m.goals?.away??0),minute=st.elapsed!=null?String(st.elapsed)+"'":'LIVE';
  const pf=probableFinal(r),conf=dynamicReliability(p),activity=(p.liveFeatures?.intensity||0)>.24?'Forte activité':'Activité normale';
  const logoA=r?.A?.logo||m.teams?.home?.logo||'',logoB=r?.B?.logo||m.teams?.away?.logo||'';
  return '<div class="live-pred-card"><div class="live-pred-head"><b>'+esc(m.league?.name||'Match')+'</b><span>'+esc(minute)+'</span></div><div class="live-pred-teams"><div><span class="zf-live-logo"><img src="'+esc(logoA)+'" alt=""></span><b>'+esc(r?.A?.name||m.teams?.home?.name||'—')+'</b></div><strong>'+ch+' - '+ca+'</strong><div><b>'+esc(r?.B?.name||m.teams?.away?.name||'—')+'</b><span class="zf-live-logo"><img src="'+esc(logoB)+'" alt=""></span></div></div><div class="live-pred-main"><span>Score final probable</span><b>'+pf.h+'-'+pf.a+'</b><small>Projection après '+esc(minute)+'</small></div><div class="live-pred-extra"><b>Fiabilité '+conf+'%</b><span>'+activity+'</span></div></div>';
}
const QUIZ_BANK=[
['Quel pays a remporté la Coupe du monde 2018 ?',['France','Croatie','Brésil','Allemagne'],0,1],['Combien de joueurs une équipe aligne-t-elle normalement sur le terrain ?',['9','10','11','12'],2,1],['Combien de minutes dure le temps réglementaire ?',['80','90','100','120'],1,1],['Quel carton entraîne normalement une expulsion ?',['Jaune','Rouge','Bleu','Vert'],1,1],['Combien de points rapporte normalement une victoire en championnat ?',['1','2','3','4'],2,1],['Quel club joue au Parc des Princes ?',['PSG','Lyon','Lille','Nantes'],0,1],['Quel pays a remporté la Coupe du monde 2022 ?',['France','Argentine','Brésil','Espagne'],1,1],['Quel poste porte généralement le numéro 1 ?',['Gardien','Défenseur','Milieu','Attaquant'],0,1],['Quelle compétition oppose les sélections européennes ?',['Euro','Copa América','CAN','Gold Cup'],0,1],['Combien de mi-temps compte un match ?',['1','2','3','4'],1,1],['Combien de joueurs compte une équipe complète sur une feuille de match ?',['11','14','18','23'],3,1],['Que signifie VAR ?',['Video Assistant Referee','Virtual Attack Replay','Verified Action Report','Video Attack Review'],0,2],['Quel pays a remporté le premier Mondial en 1930 ?',['Brésil','Uruguay','Italie','Argentine'],1,2],['Quel club a remporté la Ligue des champions 2024 ?',['Real Madrid','Dortmund','Manchester City','Inter'],0,2],['Dans quel pays joue le FC Barcelona ?',['Italie','Espagne','Portugal','France'],1,2],['Quel joueur peut toucher le ballon avec les mains dans sa surface ?',['Attaquant','Gardien','Milieu','Arbitre'],1,2],['Combien vaut un but au score ?',['1','2','3','5'],0,2],['Quel pays a gagné lEuro 2024 ?',['Angleterre','Espagne','France','Allemagne'],1,2],['Combien de minutes dure une prolongation complète ?',['15','20','30','45'],2,2],['Quel club joue à Anfield ?',['Liverpool','Chelsea','Arsenal','Everton'],0,2],['Quel pays a remporté la CAN 2023 jouée en 2024 ?',['Nigeria','Côte dIvoire','Sénégal','Maroc'],1,2],['Quel club joue au Santiago Bernabéu ?',['Atlético','Real Madrid','Séville','Valence'],1,2],['Quel est le poste de Sergio Ramos ?',['Gardien','Défenseur','Milieu','Attaquant'],1,2],['Quel club est surnommé les Gunners ?',['Arsenal','Chelsea','Tottenham','West Ham'],0,2],['Quel pays a remporté le Mondial 2014 ?',['Allemagne','Argentine','Brésil','Espagne'],0,2],['Combien de points donne un nul ?',['0','1','2','3'],1,2],['Quel club joue au Vélodrome ?',['Nice','Marseille','Monaco','Lyon'],1,2],['Quelle sélection est surnommée la Seleção ?',['Brésil','Portugal','Espagne','Mexique'],0,2],['Qui a remporté le Ballon dOr 2022 ?',['Benzema','Messi','Modric','Haaland'],0,3],['Quel club a gagné la Ligue des champions 2023 ?',['Manchester City','Inter','Real Madrid','Bayern'],0,3],['Quel pays a remporté lEuro 2016 ?',['France','Portugal','Allemagne','Italie'],1,3],['Quel club a remporté la Ligue des champions 2012 ?',['Chelsea','Bayern','Barcelone','Inter'],0,3],['Quel pays a remporté le Mondial 2006 ?',['France','Italie','Brésil','Allemagne'],1,3],['Quel joueur détient le record de buts en Coupe du monde ?',['Miroslav Klose','Ronaldo','Messi','Pelé'],0,3],['Quel club a remporté le triplé en 2020 sous Flick ?',['PSG','Bayern Munich','Liverpool','Inter'],1,3],['Quel pays a gagné lEuro 2020, joué en 2021 ?',['Italie','Angleterre','France','Espagne'],0,3],['Quel club a gagné la Ligue des champions 2019 ?',['Liverpool','Tottenham','Ajax','Real Madrid'],0,3],['Qui a marqué le but de la finale du Mondial 2010 ?',['Iniesta','Villa','Xavi','Torres'],0,3],['Quel club a remporté la Ligue des champions 2005 ?',['Liverpool','Milan','Porto','Barcelone'],0,3],['Quel joueur a marqué le plus de buts en Ligue des champions selon les records historiques ?',['Cristiano Ronaldo','Messi','Lewandowski','Benzema'],0,4],['Quel pays a remporté la première Coupe du monde féminine en 1991 ?',['États-Unis','Norvège','Allemagne','Suède'],0,4],['Quel club a remporté la première Ligue des champions sous son nom moderne en 1993 ?',['Marseille','Milan','Ajax','Barcelone'],0,4],['Quel pays a gagné trois Coupes du monde avant 1970 ?',['Brésil','Italie','Allemagne','Argentine'],0,4],['Quel club possède le plus de titres de Ligue des champions dans lhistoire ?',['Real Madrid','Milan','Liverpool','Bayern'],0,4],['Quel pays a remporté la Coupe du monde 1954 ?',['Hongrie','Allemagne de lOuest','Brésil','Uruguay'],1,4],['Quel club a remporté la Coupe des clubs champions 1991 ?',['Étoile rouge de Belgrade','Marseille','Barcelone','Ajax'],0,4],['Quel pays a remporté lEuro 1992 après avoir été repêché ?',['Danemark','Suède','Pays-Bas','Allemagne'],0,4],['Quel club a gagné la Ligue des champions 1986 ?',['Steaua Bucarest','Porto','PSV','Juventus'],0,5],['Quel pays a remporté le Mondial 1978 ?',['Argentine','Pays-Bas','Brésil','Italie'],0,5],['Quel club a remporté la C1 1985 ?',['Juventus','Liverpool','Everton','Milan'],0,5],['Quel pays a remporté le Mondial 1966 ?',['Angleterre','Allemagne','Brésil','Portugal'],0,5],['Quel club a remporté la C1 1979 ?',['Nottingham Forest','Liverpool','Ajax','Hambourg'],0,5],['Quel pays a remporté le Mondial 1958 ?',['Brésil','Suède','France','Hongrie'],0,5],['Quel club a gagné la C1 1967 ?',['Celtic','Inter','Real Madrid','Benfica'],0,5],['Quel pays a remporté le Mondial 1950 ?',['Uruguay','Brésil','Italie','Argentine'],0,5],['Quel club a gagné la C1 1963 ?',['Milan','Benfica','Inter','Real Madrid'],0,5],['Quel pays a remporté le Mondial 1938 ?',['Italie','Hongrie','Brésil','France'],0,5],['Quel club a remporté la C1 1960 ?',['Real Madrid','Eintracht Francfort','Benfica','Milan'],0,5],['Quel pays a remporté le Mondial 1934 ?',['Italie','Tchécoslovaquie','Allemagne','Autriche'],0,5],['Quel club a remporté la C1 1959 ?',['Real Madrid','Reims','Milan','Barcelone'],0,5],['Quel pays a remporté le Mondial 1930 ?',['Uruguay','Argentine','Italie','Brésil'],0,5],['Quel club a remporté la C1 1956 ?',['Real Madrid','Reims','Milan','Benfica'],0,5],['Quel pays a remporté lEuro 1968 ?',['Italie','Yougoslavie','URSS','Angleterre'],0,5],['Quel pays a remporté lEuro 1964 ?',['Espagne','URSS','Hongrie','Danemark'],0,5],['Quel pays a remporté lEuro 1960 ?',['URSS','Yougoslavie','Espagne','France'],0,5],['Quel club a remporté la C1 1970 ?',['Feyenoord','Celtic','Ajax','Inter'],0,5],['Quel club a remporté la C1 1971 ?',['Ajax','Panathinaïkos','Inter','Bayern'],0,5],['Quel club a remporté la C1 1972 ?',['Ajax','Inter','Bayern','Liverpool'],0,5],['Quel club a remporté la C1 1973 ?',['Ajax','Juventus','Liverpool','Bayern'],0,5],['Quel club a remporté la C1 1974 ?',['Bayern Munich','Atlético','Ajax','Liverpool'],0,5],['Quel club a remporté la C1 1975 ?',['Bayern Munich','Leeds','Ajax','Liverpool'],0,5],['Quel club a remporté la C1 1976 ?',['Bayern Munich','Saint-Étienne','Ajax','Liverpool'],0,5],['Quel club a remporté la C1 1977 ?',['Liverpool','Borussia Mönchengladbach','Juventus','Bayern'],0,5],['Quel club a remporté la C1 1978 ?',['Liverpool','Bruges','Nottingham Forest','Real Madrid'],0,5]
];
function seeded(seed){let t=seed>>>0;return()=>{t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296}}
function dailyQuiz(){const day=Math.floor(Date.now()/86400000);const pool=QUIZ_BANK.slice();const rng=seeded(day);for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}return pool.slice(0,50).sort((a,b)=>a[3]-b[3])}
function pageQuizV14(){return '<div class="page-head"><div><h1>Quiz du jour</h1><p>50 questions, de la plus facile à la plus difficile.</p></div></div><div class="card quiz-shell" id="quiz-shell"></div>'}
function renderQuiz(){const root=document.getElementById('quiz-shell');if(!root)return;if(!quizSession){quizSession={items:dailyQuiz(),index:0,score:0,answered:0,skipped:0,hint:false,usedHint:false}}const q=quizSession.items[quizSession.index];if(!q){root.innerHTML='<div class="quiz-final"><span class="discover-kicker">RÉSULTAT</span><h2>'+quizSession.score+' / 50</h2><p>'+quizSession.answered+' bonne(s) réponse(s) · '+quizSession.skipped+' question(s) passée(s)</p><button class="primary-btn" id="quiz-restart">Recommencer</button></div>';document.getElementById('quiz-restart')?.addEventListener('click',()=>{quizSession=null;renderQuiz()});return}const difficulty=['Facile','Facile','Moyen','Difficile','Très difficile','Expert'][q[3]]||'Facile';root.innerHTML='<div class="quiz-top"><span>Question '+(quizSession.index+1)+' / 50</span><b>'+difficulty+'</b></div><div class="quiz-progress"><i style="width:'+((quizSession.index)/50*100)+'%"></i></div><h2>'+esc(q[0])+'</h2><div class="quiz-options">'+q[1].map((o,i)=>'<button class="quiz-option" data-q-answer="'+i+'">'+esc(o)+'</button>').join('')+'</div><div id="quiz-hint" class="quiz-hint" '+(quizSession.hint?'':'hidden')+'>Indice : '+esc(q[1].filter((_,i)=>i!==q[2])[Math.floor(q[1].filter((_,i)=>i!==q[2]).length/2)]||'Élimine une réponse manifestement fausse.')+'</div><div class="quiz-actions"><button class="secondary-btn" id="quiz-hint-btn">Indice</button><button class="ghost-btn" id="quiz-skip">Passer</button><button class="primary-btn" id="quiz-next" disabled>Suivant</button></div><div id="quiz-feedback" class="quiz-feedback"></div>';
  let answered=false;const options=[...root.querySelectorAll('.quiz-option')];options.forEach(b=>b.addEventListener('click',()=>{if(answered)return;answered=true;const ok=Number(b.dataset.qAnswer)===q[2];if(ok)quizSession.score++;quizSession.answered++;options.forEach(x=>x.disabled=true);b.classList.add(ok?'correct':'wrong');if(!ok)options[q[2]]?.classList.add('correct');root.querySelector('#quiz-feedback').textContent=ok?'Bonne réponse.':'La bonne réponse était : '+q[1][q[2]];root.querySelector('#quiz-next').disabled=false}));root.querySelector('#quiz-hint-btn')?.addEventListener('click',()=>{quizSession.hint=true;quizSession.usedHint=true;root.querySelector('#quiz-hint').hidden=false});root.querySelector('#quiz-skip')?.addEventListener('click',()=>{quizSession.skipped++;quizSession.index++;renderQuiz()});root.querySelector('#quiz-next')?.addEventListener('click',()=>{if(!answered)return;quizSession.index++;renderQuiz()});}
function bindQuizV14(){quizSession=null;renderQuiz()}
function shareCanvasData(){const a=document.getElementById('share-a')?.value.trim()||'Équipe A',b=document.getElementById('share-b')?.value.trim()||'Équipe B',m=document.getElementById('share-msg')?.value.trim()||'Z-Foot';return {a,b,m}}
function pageShareCardsV14(){return '<div class="page-head"><div><h1>Cartes à partager</h1><p>Crée, dessine et partage une vraie image.</p></div></div><div class="card share-editor"><div class="share-toolbar"><label>Fond <input id="share-bg" type="color" value="#0a0d12"></label><label>Texte <input id="share-color" type="color" value="#f3f6f5"></label><label>Taille <input id="share-size" type="range" min="18" max="72" value="34"></label><label>Police <select id="share-font"><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Verdana">Verdana</option><option value="Courier New">Courier New</option></select></label><label>Alignement <select id="share-align"><option value="center">Centre</option><option value="left">Gauche</option><option value="right">Droite</option></select></label><button class="secondary-btn" id="share-bold">Gras</button><button class="secondary-btn" id="share-italic">Italique</button><button class="secondary-btn" id="share-underline">Souligner</button><button class="secondary-btn" id="share-highlight">Surligner</button><button class="secondary-btn" id="share-rotate">Rotation</button><button class="secondary-btn" id="share-draw">Dessiner</button><button class="secondary-btn" id="share-erase">Gomme</button><button class="secondary-btn" id="share-clear">Effacer dessin</button></div><div class="share-fields"><input id="share-a" placeholder="Équipe ou pays A"><input id="share-b" placeholder="Équipe ou pays B"><textarea id="share-msg" rows="3" placeholder="Ton texte"></textarea></div><div class="share-canvas-wrap"><canvas id="share-canvas" width="1080" height="1350"></canvas></div><div class="share-actions"><button class="primary-btn" id="share-build">Actualiser l’image</button><button class="primary-btn" id="share-share">Partager l’image</button><button class="secondary-btn" id="share-save">Enregistrer l’image</button></div></div>'}
function bindShareCardsV14(){const c=document.getElementById('share-canvas');if(!c)return;const ctx=c.getContext('2d');const state={bg:'#0a0d12',color:'#f3f6f5',size:34,font:'Arial',align:'center',bold:false,italic:false,underline:false,highlight:false,rotation:0,drawing:false,erasing:false,points:[]};function drawBase(){ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle=state.bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#22e878';ctx.fillRect(70,70,150,10);ctx.fillStyle=state.color;ctx.font='900 72px Arial';ctx.fillText('Z-FOOT',70,155);const d=shareCanvasData();ctx.save();ctx.translate(c.width/2,410);ctx.rotate(state.rotation*Math.PI/180);ctx.textAlign=state.align;ctx.font=(state.italic?'italic ':'')+(state.bold?'900 ':'700 ')+state.size+'px '+state.font;if(state.highlight){ctx.fillStyle='rgba(34,232,120,.25)';ctx.fillRect(-c.width*.4,-state.size, c.width*.8,state.size*1.35)}ctx.fillStyle=state.color;ctx.fillText(d.a+'  vs  '+d.b,0,0);if(state.underline){ctx.fillRect(-Math.min(c.width*.4,ctx.measureText(d.a+'  vs  '+d.b).width/2),12,Math.min(c.width*.8,ctx.measureText(d.a+'  vs  '+d.b).width),3)}ctx.font=(state.italic?'italic ':'')+(state.bold?'700 ':'500 ')+'30px '+state.font;ctx.fillStyle=state.color;wrapText(ctx,d.m,0,100,c.width*.72,44);ctx.restore();ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=2;ctx.strokeRect(35,35,c.width-70,c.height-70);state.points.forEach(p=>{ctx.save();ctx.globalCompositeOperation=state.erasing?'destination-out':'source-over';ctx.strokeStyle=state.erasing?state.bg:state.color;ctx.lineWidth=state.erasing?28:6;ctx.lineCap='round';ctx.beginPath();p.forEach((pt,i)=>i?ctx.lineTo(pt.x,pt.y):ctx.moveTo(pt.x,pt.y));ctx.stroke();ctx.restore()})}function wrapText(ctx,text,x,y,maxWidth,lineHeight){const words=String(text).split(/\s+/),lines=[];let line='';words.forEach(w=>{const test=line?line+' '+w:w;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=w}else line=test});if(line)lines.push(line);lines.slice(0,6).forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight))}function bindInput(id,key,fn){document.getElementById(id)?.addEventListener('input',e=>{state[key]=fn?fn(e.target.value):e.target.value;drawBase()})}bindInput('share-bg','bg');bindInput('share-color','color');bindInput('share-size','size',Number);bindInput('share-font','font');bindInput('share-align','align');['share-a','share-b','share-msg'].forEach(id=>document.getElementById(id)?.addEventListener('input',drawBase));document.getElementById('share-bold')?.addEventListener('click',()=>{state.bold=!state.bold;drawBase()});document.getElementById('share-italic')?.addEventListener('click',()=>{state.italic=!state.italic;drawBase()});document.getElementById('share-underline')?.addEventListener('click',()=>{state.underline=!state.underline;drawBase()});document.getElementById('share-highlight')?.addEventListener('click',()=>{state.highlight=!state.highlight;drawBase()});document.getElementById('share-rotate')?.addEventListener('click',()=>{state.rotation=(state.rotation+15)%360;drawBase()});document.getElementById('share-draw')?.addEventListener('click',()=>{state.drawing=!state.drawing;state.erasing=false});document.getElementById('share-erase')?.addEventListener('click',()=>{state.erasing=!state.erasing;state.drawing=true});document.getElementById('share-clear')?.addEventListener('click',()=>{state.points=[];drawBase()});let active=null;c.addEventListener('pointerdown',e=>{if(!state.drawing)return;c.setPointerCapture(e.pointerId);const r=c.getBoundingClientRect();active=[{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}];state.points.push(active);drawBase()});c.addEventListener('pointermove',e=>{if(!active)return;const r=c.getBoundingClientRect();active.push({x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height});drawBase()});c.addEventListener('pointerup',()=>{active=null});document.getElementById('share-build')?.addEventListener('click',drawBase);document.getElementById('share-save')?.addEventListener('click',()=>c.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='z-foot-carte.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png'));document.getElementById('share-share')?.addEventListener('click',async()=>{c.toBlob(async blob=>{if(!blob)return;const file=new File([blob],'z-foot-carte.png',{type:'image/png'});try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Z-Foot'});return}if(navigator.share){await navigator.share({title:'Z-Foot',text:'Carte Z-Foot'});return}alert('Le partage d’image n’est pas disponible sur cet appareil. Utilise Enregistrer l’image.')}catch(_){}},'image/png')});drawBase()}
function reliability15(r){
  const p=r?.pred||{},m=r?.m||{},lf=p.liveFeatures||m._liveStats||{};
  const fa=p.formA||{},fb=p.formB||{};
  const sample=Number(fa.sample||0)+Number(fb.sample||0);
  const elapsed=Number(m.fixture?.status?.elapsed||0);
  const events=Number(lf.events||0);
  const stats=(Number(lf.shots||0)>0?1:0)+(Number(lf.shotsOn||0)>0?1:0)+(Number(lf.corners||0)>0?1:0)+(Number(lf.dangerous||0)>0?1:0);
  const uncertainty=Number.isFinite(Number(p.uncertainty))?Number(p.uncertainty):.35;
  let value=52+Math.min(22,sample*1.25)+Math.min(10,events*.8)+stats*2+Math.min(8,elapsed*.045)-uncertainty*18;
  if(elapsed>=80)value+=2;
  if(sample<4)value-=7;
  if(!events)value-=4;
  return Math.round(clamp15(value,48,94));
}
function finalProjection15(r){
  const m=r?.m||{},p=r?.pred||{};
  const currentH=Number(m.goals?.home||0),currentA=Number(m.goals?.away||0);
  const elapsed=Number(m.fixture?.status?.elapsed||0);
  const xh=Math.max(0,Number(p.xgHome||0)),xa=Math.max(0,Number(p.xgAway||0));
  if(elapsed>=88)return {h:currentH,a:currentA};
  const remaining=Math.max(0,(90-Math.min(elapsed,90))/90);
  const addH=xh*remaining,addA=xa*remaining;
  let h=currentH+(addH>=.65?Math.max(1,Math.round(addH)):addH>=.22?1:0);
  let a=currentA+(addA>=.65?Math.max(1,Math.round(addA)):addA>=.22?1:0);
  if(h===currentH&&a===currentA){
    if(addH>addA)h++;else if(addA>addH)a++;else if(currentH===currentA)h++;else if(currentH>currentA)a++;
  }
  return {h,a};
}
function renderLivePredictionV15(r){
  const m=r?.m||{},p=r?.pred||{},st=m.fixture?.status||{};
  const ch=Number(m.goals?.home??0),ca=Number(m.goals?.away??0);
  const minute=st.elapsed!=null?String(st.elapsed)+"'":'LIVE';
  const pf=finalProjection15(r),conf=reliability15(r);
  const activity=Number(p.liveFeatures?.intensity||0)>.24?'Forte activité':'Activité normale';
  const logoA=r?.A?.logo||m.teams?.home?.logo||'',logoB=r?.B?.logo||m.teams?.away?.logo||'';
  return '<div class="live-pred-card"><div class="live-pred-head"><b>'+escapeHTML(m.league?.name||'Match')+'</b><span>'+escapeHTML(minute)+'</span></div><div class="live-pred-teams"><div><span class="zf-live-logo"><img src="'+escapeHTML(logoA)+'" alt=""></span><b>'+escapeHTML(r?.A?.name||m.teams?.home?.name||'—')+'</b></div><strong>'+ch+' - '+ca+'</strong><div><b>'+escapeHTML(r?.B?.name||m.teams?.away?.name||'—')+'</b><span class="zf-live-logo"><img src="'+escapeHTML(logoB)+'" alt=""></span></div></div><div class="live-pred-main"><span>Score final probable</span><b>'+pf.h+'-'+pf.a+'</b><small>Projection à partir des données LIVE disponibles</small></div><div class="live-pred-extra"><b>Fiabilité '+conf+'%</b><span>'+activity+'</span></div></div>';
}
const HINTS={
'Quel pays a remporté la Coupe du monde 2018 ?':'La finale a opposé deux sélections européennes et s’est jouée en Russie.',
'Combien de joueurs une équipe aligne-t-elle normalement sur le terrain ?':'Compte le gardien et les joueurs de champ : le total est un nombre impair.',
'Combien de minutes dure le temps réglementaire ?':'Le match se joue en deux périodes de même durée, sans compter les arrêts de jeu.',
'Quel carton entraîne normalement une expulsion ?':'C’est la couleur la plus sévère du système disciplinaire.',
'Combien de points rapporte normalement une victoire en championnat ?':'Dans le barème classique, gagner rapporte trois fois plus qu’un match nul.',
'Quel club joue au Parc des Princes ?':'Le club parisien qui joue habituellement dans ce stade est concerné.',
'Quel pays a remporté la Coupe du monde 2022 ?':'La finale s’est jouée au Qatar et s’est décidée aux tirs au but.',
'Quel poste porte généralement le numéro 1 ?':'C’est le joueur qui protège directement les cages.',
'Quelle compétition oppose les sélections européennes ?':'C’est le grand championnat continental des équipes nationales d’Europe.',
'Combien de mi-temps compte un match ?':'Un match classique est séparé par la pause à la moitié du temps réglementaire.',
'Combien de joueurs compte une équipe complète sur une feuille de match ?':'Ce nombre comprend les titulaires et les remplaçants inscrits, pas seulement les joueurs sur le terrain.',
'Que signifie VAR ?':'Les trois premiers mots anglais commencent par Video, Assistant et Referee.',
'Quel pays a remporté le premier Mondial en 1930 ?':'Le premier tournoi mondial a été organisé en Uruguay.',
'Quel club a remporté la Ligue des champions 2024 ?':'La finale 2024 s’est jouée à Wembley et le vainqueur est un club espagnol.',
'Dans quel pays joue le FC Barcelona ?':'Le club se trouve en Catalogne.',
'Quel joueur peut toucher le ballon avec les mains dans sa surface ?':'C’est le seul joueur de l’équipe autorisé à utiliser ses mains dans sa propre surface.',
'Combien vaut un but au score ?':'Chaque but ajoute une unité au total de son équipe.',
'Quel pays a gagné lEuro 2024 ?':'La finale s’est jouée à Berlin et le vainqueur est une sélection ibérique.',
'Combien de minutes dure une prolongation complète ?':'Elle ajoute deux périodes de quinze minutes.',
'Quel club joue à Anfield ?':'Anfield est un stade anglais associé aux Reds.',
'Quel pays a remporté la CAN 2023 jouée en 2024 ?':'Le tournoi s’est déroulé en Côte d’Ivoire et le pays hôte a remporté la finale.',
'Quel club joue au Santiago Bernabéu ?':'Ce stade madrilène est la maison historique d’un géant espagnol en blanc.',
'Quel est le poste de Sergio Ramos ?':'C’est un défenseur central réputé pour son jeu aérien et ses buts sur coups de pied arrêtés.',
'Quel club est surnommé les Gunners ?':'Ce surnom appartient à un grand club du nord de Londres.',
'Quel pays a remporté le Mondial 2014 ?':'La finale s’est jouée au Maracanã et le vainqueur a gagné en prolongation.',
'Combien de points donne un nul ?':'Une égalité rapporte moins qu’une victoire mais plus qu’une défaite.',
'Quel club joue au Vélodrome ?':'Le stade se trouve à Marseille.',
'Quelle sélection est surnommée la Seleção ?':'C’est le surnom historique de la sélection brésilienne.',
'Qui a remporté le Ballon dOr 2022 ?':'Le vainqueur a remporté la Ligue des champions 2022 avec le Real Madrid.',
'Quel club a gagné la Ligue des champions 2023 ?':'La finale s’est jouée à Istanbul et le vainqueur est anglais.',
'Quel pays a remporté lEuro 2016 ?':'La finale a eu lieu en France et le vainqueur a battu le pays hôte en prolongation.',
'Quel club a remporté la Ligue des champions 2012 ?':'La finale s’est jouée à Munich et le vainqueur anglais a gagné aux tirs au but.',
'Quel pays a remporté le Mondial 2006 ?':'La finale s’est jouée à Berlin et s’est terminée aux tirs au but.',
'Quel joueur détient le record de buts en Coupe du monde ?':'Le détenteur du record a marqué seize buts pour l’Allemagne.',
'Quel club a remporté le triplé en 2020 sous Flick ?':'Le club allemand a remporté championnat, coupe nationale et Ligue des champions.',
'Quel pays a gagné lEuro 2020, joué en 2021 ?':'La finale s’est jouée à Wembley et le vainqueur a battu l’Angleterre aux tirs au but.',
'Quel club a gagné la Ligue des champions 2019 ?':'Le vainqueur anglais a affronté Tottenham en finale à Madrid.',
'Qui a marqué le but de la finale du Mondial 2010 ?':'Le but décisif a été marqué en prolongation par un milieu espagnol.',
'Quel club a remporté la Ligue des champions 2005 ?':'La finale d’Istanbul est célèbre pour une remontée après trois buts de retard.',
'Quel joueur a marqué le plus de buts en Ligue des champions selon les records historiques ?':'Le recordman est un Portugais dont le total dépasse largement celui des autres candidats.',
'Quel pays a remporté la première Coupe du monde féminine en 1991 ?':'Le premier tournoi féminin mondial a eu lieu en Chine et a été gagné par une sélection nord-américaine.',
'Quel club a remporté la première Ligue des champions sous son nom moderne en 1993 ?':'Le vainqueur français a battu Milan en finale à Munich.',
'Quel pays a gagné trois Coupes du monde avant 1970 ?':'Cette sélection sud-américaine avait déjà gagné en 1958 et 1962 avant son troisième titre en 1970.',
'Quel club possède le plus de titres de Ligue des champions dans lhistoire ?':'Le record appartient au club espagnol le plus titré de la compétition.',
'Quel pays a remporté la Coupe du monde 1954 ?':'La finale est connue comme le « Miracle de Berne ».',
'Quel club a remporté la Coupe des clubs champions 1991 ?':'Le vainqueur venait de Yougoslavie et a gagné la finale aux tirs au but.',
'Quel pays a remporté lEuro 1992 après avoir été repêché ?':'Cette équipe a remplacé la Yougoslavie dans le tournoi et a créé la surprise.',
'Quel club a gagné la Ligue des champions 1986 ?':'Le vainqueur roumain a gagné la finale aux tirs au but.',
'Quel pays a remporté le Mondial 1978 ?':'Le tournoi s’est joué en Argentine et le pays hôte a gagné la finale en prolongation.',
'Quel club a remporté la C1 1985 ?':'La finale de Bruxelles a opposé deux clubs anglais et italiens dans un contexte dramatique.',
'Quel pays a remporté le Mondial 1966 ?':'Le tournoi s’est joué en Angleterre et la finale s’est terminée après prolongation.',
'Quel club a remporté la C1 1979 ?':'Le club anglais a remporté deux titres consécutifs à la fin des années 1970.',
'Quel pays a remporté le Mondial 1958 ?':'C’est le premier Mondial remporté par une légende brésilienne de 17 ans.',
'Quel club a gagné la C1 1967 ?':'Le club écossais a gagné la finale à Lisbonne.',
'Quel pays a remporté le Mondial 1950 ?':'La finale décisive s’est jouée au Maracanã devant une foule immense.',
'Quel club a gagné la C1 1963 ?':'Le club italien a battu Benfica en finale à Wembley.',
'Quel pays a remporté le Mondial 1938 ?':'La sélection championne avait déjà remporté l’édition précédente.',
'Quel club a remporté la C1 1960 ?':'Le cinquième titre consécutif du club espagnol a été remporté contre Francfort.',
'Quel pays a remporté le Mondial 1934 ?':'Le tournoi a été organisé en Italie et le pays hôte a remporté la finale.',
'Quel club a remporté la C1 1959 ?':'Le vainqueur espagnol a battu Reims en finale.',
'Quel pays a remporté le Mondial 1930 ?':'Le premier Mondial a été organisé et gagné par le pays hôte.',
'Quel club a remporté la C1 1956 ?':'Le premier vainqueur de la compétition a battu Reims en finale à Paris.',
'Quel pays a remporté lEuro 1968 ?':'La finale originale s’est terminée par un nul et a dû être rejouée.',
'Quel pays a remporté lEuro 1964 ?':'La finale s’est jouée à Madrid et le pays hôte a gagné contre l’URSS.',
'Quel pays a remporté lEuro 1960 ?':'La première édition de l’Euro a été gagnée par une sélection de l’Est européen.',
'Quel club a remporté la C1 1970 ?':'Le club néerlandais a battu le Celtic en finale à Milan.',
'Quel club a remporté la C1 1971 ?':'Le club néerlandais a remporté son deuxième titre consécutif.',
'Quel club a remporté la C1 1972 ?':'Le club néerlandais a remporté trois titres consécutifs au début des années 1970.',
'Quel club a remporté la C1 1973 ?':'Le club néerlandais a remporté une troisième finale consécutive.',
'Quel club a remporté la C1 1974 ?':'Le club allemand a remporté la finale après une première rencontre nulle.',
'Quel club a remporté la C1 1975 ?':'Le même club allemand a conservé son titre une deuxième année de suite.',
'Quel club a remporté la C1 1976 ?':'Le club allemand a réalisé un troisième titre consécutif.',
'Quel club a remporté la C1 1977 ?':'Le vainqueur anglais a battu Mönchengladbach en finale à Rome.',
'Quel club a remporté la C1 1978 ?':'Le même club anglais a conservé son titre contre Bruges.'
};
function quizHint15(q){return HINTS[q?.[0]]||'Relis attentivement les éléments précis de la question : la période, la compétition, le pays ou le stade donnent la piste principale.';}
function renderQuiz15(){
  const root=document.getElementById('quiz-shell');
  if(!root)return;
  if(!quizSession)quizSession={items:dailyQuiz(),index:0,score:0,answered:0,skipped:0,hint:false,usedHint:false};
  const q=quizSession.items[quizSession.index];
  if(!q){root.innerHTML='<div class="quiz-final"><span class="discover-kicker">RÉSULTAT</span><h2>'+quizSession.score+' / 50</h2><p>'+quizSession.answered+' bonne(s) réponse(s) · '+quizSession.skipped+' question(s) passée(s)</p><button class="primary-btn" id="quiz-restart">Recommencer</button></div>';document.getElementById('quiz-restart')?.addEventListener('click',()=>{quizSession=null;renderQuiz15()});return;}
  const difficulty=['Facile','Facile','Moyen','Difficile','Très difficile','Expert'][q[3]]||'Facile';
  root.innerHTML='<div class="quiz-top"><span>Question '+(quizSession.index+1)+' / 50</span><b>'+difficulty+'</b></div><div class="quiz-progress"><i style="width:'+((quizSession.index)/50*100)+'%"></i></div><h2>'+escapeHTML(q[0])+'</h2><div class="quiz-options">'+q[1].map((o,i)=>'<button class="quiz-option" data-q-answer="'+i+'">'+escapeHTML(o)+'</button>').join('')+'</div><div id="quiz-hint" class="quiz-hint" '+(quizSession.hint?'':'hidden')+'>Indice : '+escapeHTML(quizHint15(q))+'</div><div class="quiz-actions"><button class="secondary-btn" id="quiz-hint-btn">Indice</button><button class="ghost-btn" id="quiz-skip">Passer</button><button class="primary-btn" id="quiz-next" disabled>Suivant</button></div><div id="quiz-feedback" class="quiz-feedback"></div>';
  let answered=false;
  const options=[...root.querySelectorAll('.quiz-option')];
  options.forEach(b=>b.addEventListener('click',()=>{if(answered)return;answered=true;const ok=Number(b.dataset.qAnswer)===q[2];if(ok)quizSession.score++;quizSession.answered++;options.forEach(x=>x.disabled=true);b.classList.add(ok?'correct':'wrong');if(!ok)options[q[2]]?.classList.add('correct');root.querySelector('#quiz-feedback').textContent=ok?'Bonne réponse.':'La bonne réponse était : '+q[1][q[2]];root.querySelector('#quiz-next').disabled=false;}));
  root.querySelector('#quiz-hint-btn')?.addEventListener('click',()=>{quizSession.hint=true;quizSession.usedHint=true;root.querySelector('#quiz-hint').hidden=false;});
  root.querySelector('#quiz-skip')?.addEventListener('click',()=>{quizSession.skipped++;quizSession.index++;quizSession.hint=false;renderQuiz15();});
  root.querySelector('#quiz-next')?.addEventListener('click',()=>{if(!answered)return;quizSession.index++;quizSession.hint=false;renderQuiz15();});
}

PAGES.plus=pagePlusV17;PAGES.quiz=pageQuizV14;PAGES.cartes=pageShareCardsV14;PAGES.parametres=pageParametresV17;window.renderLivePrediction=renderLivePredictionV15;renderLivePrediction=renderLivePredictionV15;const zfOldSetActivePage=setActivePage;setActivePage=function(name){window.__ZF_CURRENT_PAGE=name;if(name==='universel'||name==='fiabilite'||name==='communaute'||name==='badges'||name==='ligues'||name==='defis')name='accueil';zfOldSetActivePage(name);if(name==='quiz')setTimeout(()=>{quizSession=null;renderQuiz15()},0);if(name==='cartes')setTimeout(bindShareCardsV14,0);if(name==='parametres')setTimeout(bindParametresV17,0);applyLanguage()};setActivePage.__zfV17=true;

const ZF_V18=(()=>{
  const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function confidence(r){
    const p=r?.pred||{},m=r?.m||{},f=p.formA||{},g=p.formB||{},lf=p.liveFeatures||{};
    const sample=Number(f.sample||0)+Number(g.sample||0), elapsed=Number(m.fixture?.status?.elapsed||0);
    const shots=Number(lf.shots||0), on=Number(lf.shotsOn||0), events=Number(lf.events||0), intensity=Number(lf.intensity||0);
    const data=clamp(42+Math.min(18,sample*1.8)+Math.min(10,shots*1.1)+Math.min(8,on*1.5)+Math.min(8,events*.7)+Math.min(7,intensity*20)+Math.min(7,elapsed*.06),35,94);
    return Math.round(data);
  }
  function renderPrediction(r){
    const m=r?.m||{},p=r?.pred||{},st=m.fixture?.status||{};const h=Number(m.goals?.home??0),a=Number(m.goals?.away??0),elapsed=Number(st.elapsed||0);
    const xh=Math.max(0,Number(p.xgHome||0)),xa=Math.max(0,Number(p.xgAway||0)),rem=Math.max(0,(90-Math.min(90,elapsed))/90);
    let fh=h+(xh*rem>.55?1:0),fa=a+(xa*rem>.55?1:0);if(fh===h&&fa===a){if(xh>xa)fh++;else if(xa>xh)fa++;}
    const logoA=r?.A?.logo||m.teams?.home?.logo||'',logoB=r?.B?.logo||m.teams?.away?.logo||'';
    return `<div class="live-pred-card"><div class="live-pred-head"><b>${esc(m.league?.name||'Match')}</b><span>${esc(st.elapsed!=null?st.elapsed+"'":'LIVE')}</span></div><div class="live-pred-teams"><div><span class="zf-live-logo"><img src="${esc(logoA)}" alt=""></span><b>${esc(r?.A?.name||m.teams?.home?.name||'—')}</b></div><strong>${h} - ${a}</strong><div><b>${esc(r?.B?.name||m.teams?.away?.name||'—')}</b><span class="zf-live-logo"><img src="${esc(logoB)}" alt=""></span></div></div><div class="live-pred-main"><span>Projection finale</span><b>${fh}-${fa}</b></div><div class="live-pred-extra"><b>Confiance ${confidence(r)}%</b></div></div>`;
  }
  function pageBattle(){return `<div class="page-head"><div><h1>Prediction Battle</h1><p>Compare ton pronostic à celui des autres visiteurs.</p></div></div><div class="card battle-card"><div class="battle-form"><label>Équipe A<input id="battle-a" placeholder="PSG"></label><label>Équipe B<input id="battle-b" placeholder="Marseille"></label><div class="battle-picks"><button class="battle-pick" data-battle="home">Victoire A</button><button class="battle-pick" data-battle="draw">Match nul</button><button class="battle-pick" data-battle="away">Victoire B</button></div><button class="primary-btn" id="battle-submit">Valider mon choix</button></div><div id="battle-result"></div></div>`}
  function bindBattle(){document.querySelectorAll('.battle-pick').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.battle-pick').forEach(x=>x.classList.remove('active'));b.classList.add('active')}));document.getElementById('battle-submit')?.addEventListener('click',()=>{const pick=document.querySelector('.battle-pick.active')?.dataset.battle;if(!pick){document.getElementById('battle-result').textContent='Choisis un résultat.';return;}const key='zfoot-battle-v1';let d={home:0,draw:0,away:0};try{d=JSON.parse(localStorage.getItem(key)||JSON.stringify(d))}catch(_){}d[pick]++;try{localStorage.setItem(key,JSON.stringify(d))}catch(_){}const total=d.home+d.draw+d.away;document.getElementById('battle-result').innerHTML=`<div class="battle-bars"><b>Communauté locale</b><span>A ${Math.round(d.home/total*100)}%</span><span>N ${Math.round(d.draw/total*100)}%</span><span>B ${Math.round(d.away/total*100)}%</span></div>`})}
  const devineQuestions=[
    ['Quel joueur est surnommé CR7 ?',['Cristiano Ronaldo','Lionel Messi','Neymar','Kylian Mbappé'],0,'Son surnom reprend ses initiales et son numéro emblématique.'],
    ['Quel club joue habituellement au Camp Nou ?',['FC Barcelona','Real Madrid','Atlético de Madrid','Valencia'],0,'Le stade est associé au club catalan.'],
    ['Quelle sélection porte souvent le surnom La Seleção ?',['Brésil','Argentine','Portugal','Colombie'],0,'Le pays est célèbre pour son maillot jaune.'],
    ['Quel club est surnommé les Reds et joue à Anfield ?',['Liverpool','Arsenal','Chelsea','Everton'],0,'Son stade mythique se trouve dans le nord-ouest de l’Angleterre.'],
    ['Quel joueur français a remporté le Ballon d’Or 2022 ?',['Karim Benzema','Antoine Griezmann','Paul Pogba','N’Golo Kanté'],0,'Il a remporté la Ligue des champions 2022 avec le Real Madrid.'],
    ['Quel pays a gagné le Mondial 2022 ?',['Argentine','France','Brésil','Croatie'],0,'La finale au Qatar s’est décidée aux tirs au but.'],
    ['Quel club est surnommé les Gunners ?',['Arsenal','Tottenham','West Ham','Chelsea'],0,'Le club londonien joue à l’Emirates Stadium.'],
    ['Quel pays a remporté l’Euro 2016 ?',['Portugal','France','Espagne','Allemagne'],0,'La finale s’est jouée en France et a été décidée en prolongation.'],
    ['Quel club français joue au Vélodrome ?',['Marseille','Lyon','Monaco','Lille'],0,'Le stade porte le nom d’un grand boulevard marseillais.'],
    ['Quel pays a remporté le Mondial 2014 ?',['Allemagne','Argentine','Brésil','Espagne'],0,'La finale s’est jouée au Maracanã et le but décisif est arrivé en prolongation.']
  ];
  function pageDevine(){return `<div class="page-head"><div><h1>Devine...</h1><p>Teste tes connaissances sur les joueurs, clubs et pays.</p></div></div><div class="card devine-shell" id="devine-shell"></div>`}
  function bindDevine(){const root=document.getElementById('devine-shell');if(!root)return;let idx=0,score=0;function render(){const q=devineQuestions[idx%devineQuestions.length];root.innerHTML=`<div class="devine-top"><span>Question ${idx+1}</span><b>${idx<devineQuestions.length?'':'Terminé'}</b></div><h2>${esc(q[0])}</h2><div class="quiz-options">${q[1].map((x,i)=>`<button class="quiz-option" data-d="${i}">${esc(x)}</button>`).join('')}</div><div class="quiz-hint" id="devine-hint" hidden>Indice : ${esc(q[3])}</div><div class="quiz-actions"><button class="secondary-btn" id="devine-hint-btn">Indice</button><button class="primary-btn" id="devine-next" disabled>Suivant</button></div><div id="devine-feedback"></div>`;let answered=false;root.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('click',()=>{if(answered)return;answered=true;const ok=Number(b.dataset.d)===q[2];if(ok)score++;b.classList.add(ok?'correct':'wrong');if(!ok)root.querySelector(`[data-d="${q[2]}"]`)?.classList.add('correct');root.querySelector('#devine-feedback').textContent=ok?'Bonne réponse.':'Bonne réponse : '+q[1][q[2]];root.querySelector('#devine-next').disabled=false}));root.querySelector('#devine-hint-btn').addEventListener('click',()=>root.querySelector('#devine-hint').hidden=false);root.querySelector('#devine-next').addEventListener('click',()=>{idx++;if(idx>=devineQuestions.length){root.innerHTML=`<div class="quiz-final"><span class="discover-kicker">RÉSULTAT</span><h2>${score} / ${devineQuestions.length}</h2><button class="primary-btn" id="devine-restart">Rejouer</button></div>`;root.querySelector('#devine-restart').addEventListener('click',()=>{idx=0;score=0;render()})}else render()})}render()}
  function pageFindMatchV18(){return `<div class="page-head"><div><h1>Trouver un match</h1><p>Décris ce que tu recherches.</p></div></div><div class="card finder-ai-card"><textarea id="finder-query" rows="5" placeholder="Je cherche un match ce soir avec une équipe française qui joue à domicile..."></textarea><button class="primary-btn" id="finder-send">Rechercher</button><div id="finder-answer"></div></div>`}
  async function bindFinderV18(){const btn=document.getElementById('finder-send');if(!btn)return;btn.addEventListener('click',async()=>{const q=document.getElementById('finder-query').value.trim(),out=document.getElementById('finder-answer');if(!q){out.textContent='Écris ce que tu recherches.';return;}out.innerHTML='<div class="ai-loading"><span></span> Recherche…</div>';try{if(window.ZFOOT_AI_ENDPOINT){const r=await fetch(window.ZFOOT_AI_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({task:'find_match',query:q,language:zfLang?.()||'fr'})});const d=await r.json();out.innerHTML=`<div class="finder-answer">${esc(d.answer||d.message||'Aucun match trouvé.')}</div>`;return;}const matches=[...(ZF_CALENDAR_MATCHES||[]),...(LIVE_STATE.items||[])];const norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');const nq=norm(q);const stop=new Set(['je','un','une','des','les','le','la','de','du','et','avec','qui','joue','jouer','match','matches','trouve','cherche','pour','dans','ce','cette','demain','aujourd','soir','matin','apres','après','domicile']);const words=nq.split(/\s+/).filter(x=>x.length>2&&!stop.has(x));const scored=matches.map(m=>{const text=norm(`${m.teams?.home?.name||''} ${m.teams?.away?.name||''} ${m.league?.name||''} ${m.league?.country||''}`);let score=words.reduce((n,w)=>n+(text.includes(w)?1:0),0);const tomorrow=nq.includes('demain');const d=m.fixture?.date?new Date(m.fixture.date):null;if(tomorrow&&d){const t=new Date();t.setDate(t.getDate()+1);if(d.toDateString()===t.toDateString())score+=3;}if(nq.includes('ce soir')&&d&&d.getHours()>=17)score+=2;if(nq.includes('domicile')&&m.teams?.home)score+=1;return {m,score}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);const found=scored[0]?.m;if(found){const h=found.teams?.home?.name||'Équipe A',a=found.teams?.away?.name||'Équipe B',d=found.fixture?.date?new Date(found.fixture.date):null;out.innerHTML=`<div class="finder-answer">Tenez, ce match : <b>${esc(h)}</b> et <b>${esc(a)}</b>${d?' à '+esc(d.toLocaleTimeString(zfLang?.()||'fr-FR',{hour:'2-digit',minute:'2-digit'}))+' le '+esc(d.toLocaleDateString(zfLang?.()||'fr-FR')):''}. Faites vos prédictions !</div>`;}else out.innerHTML='<div class="finder-answer">Je n’ai pas trouvé de match correspondant dans les données disponibles. Essaie avec une équipe, un pays, une compétition ou une date.</div>'}catch(_){out.textContent='Impossible de rechercher pour le moment.'}})}
  function groupedNews(){const seen=new Map();(NEWS||[]).forEach(n=>{const title=String(n.title||'').replace(/\s+/g,' ').trim();const key=title.toLowerCase().replace(/[^a-z0-9à-ÿ ]/gi,'').split(' ').slice(0,8).join(' ');if(!key)return;if(!seen.has(key))seen.set(key,{...n,count:1});else seen.get(key).count++});return [...seen.values()]}
  function pageNewsV18(){const items=groupedNews();return `<div class="page-head"><div><h1>Actualités</h1><p>Les informations importantes regroupées au même endroit.</p></div><button class="ghost-btn" id="news-refresh-v18">Actualiser</button></div><div class="news-v18-grid">${items.map(n=>`<a class="news-v18-card" href="${esc(n.url||'#')}" target="_blank" rel="noopener noreferrer">${n.image?`<img src="${esc(n.image)}" alt="">`:''}<div><b>${esc(n.title)}</b><small>${esc(n.source||'')} ${n.count>1?'· '+n.count+' sources':''}</small></div></a>`).join('')||'<div class="empty-hint">Aucune actualité disponible.</div>'}</div>`}
  function bindNewsV18(){document.getElementById('news-refresh-v18')?.addEventListener('click',()=>refreshNews(true))}
  function pageShareV18(){return `<div class="page-head"><div><h1>Cartes à partager</h1><p>Crée une image Z-Foot prête à partager.</p></div></div><div class="card share-builder"><div class="share-fields"><input id="share18-a" placeholder="Équipe ou pays A"><input id="share18-b" placeholder="Équipe ou pays B"><textarea id="share18-msg" rows="3" placeholder="Mon pronostic Z-Foot"></textarea></div><div class="share-tools"><label>Fond <input id="share18-bg" type="color" value="#0a0d12"></label><label>Texte <input id="share18-color" type="color" value="#f3f6f5"></label><label>Taille <input id="share18-size" type="range" min="20" max="90" value="42"></label><select id="share18-font"><option>Arial</option><option>Inter</option><option>Georgia</option><option>Courier New</option></select><button class="secondary-btn" id="share18-bold">Gras</button><button class="secondary-btn" id="share18-italic">Italique</button><button class="secondary-btn" id="share18-under">Souligner</button><button class="secondary-btn" id="share18-high">Surligner</button><button class="secondary-btn" id="share18-rot">Rotation</button><button class="secondary-btn" id="share18-draw">Dessiner</button><button class="secondary-btn" id="share18-erase">Gomme</button><button class="secondary-btn" id="share18-clear">Effacer</button></div><div class="share-canvas-wrap"><canvas id="share18-canvas" width="1080" height="1350"></canvas></div><div class="share-actions"><button class="primary-btn" id="share18-build">Actualiser</button><button class="primary-btn" id="share18-share">Partager</button><button class="secondary-btn" id="share18-save">Enregistrer</button></div></div>`}
  function bindShareV18(){const c=document.getElementById('share18-canvas');if(!c)return;const ctx=c.getContext('2d'),s={bg:'#0a0d12',color:'#f3f6f5',size:42,font:'Arial',bold:false,italic:false,under:false,high:false,rot:0,draw:false,erase:false,paths:[]};function render(){ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle=s.bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#23e67e';ctx.fillRect(70,70,170,10);ctx.fillStyle=s.color;ctx.font='900 74px Arial';ctx.fillText('Z-FOOT',70,160);const a=document.getElementById('share18-a')?.value||'Équipe A',b=document.getElementById('share18-b')?.value||'Équipe B',m=document.getElementById('share18-msg')?.value||'Mon pronostic Z-Foot';ctx.save();ctx.translate(c.width/2,480);ctx.rotate(s.rot*Math.PI/180);ctx.textAlign='center';ctx.font=`${s.italic?'italic ':''}${s.bold?'900 ':'700 '}${s.size}px ${s.font}`;if(s.high){ctx.fillStyle='rgba(35,230,126,.28)';ctx.fillRect(-400,-s.size,800,s.size*1.4)}ctx.fillStyle=s.color;ctx.fillText(`${a}  vs  ${b}`,0,0);if(s.under){ctx.fillRect(-Math.min(400,ctx.measureText(`${a}  vs  ${b}`).width/2),15,Math.min(800,ctx.measureText(`${a}  vs  ${b}`).width),4)}ctx.font=`${s.italic?'italic ':''}${s.bold?'700 ':'500 '}32px ${s.font}`;wrap(m);ctx.restore();ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=2;ctx.strokeRect(35,35,c.width-70,c.height-70);s.paths.forEach(path=>{ctx.save();ctx.globalCompositeOperation=s.erase?'destination-out':'source-over';ctx.strokeStyle=s.erase?s.bg:s.color;ctx.lineWidth=s.erase?28:6;ctx.lineCap='round';ctx.beginPath();path.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore()})}function wrap(t){const words=String(t).split(/\s+/),lines=[];let line='';for(const w of words){const test=line?line+' '+w:w;if(ctx.measureText(test).width>800&&line){lines.push(line);line=w}else line=test}if(line)lines.push(line);lines.slice(0,6).forEach((x,i)=>ctx.fillText(x,0,90+i*45))}['share18-a','share18-b','share18-msg'].forEach(id=>document.getElementById(id)?.addEventListener('input',render));[['share18-bg','bg'],['share18-color','color'],['share18-size','size'],['share18-font','font']].forEach(([id,k])=>document.getElementById(id)?.addEventListener('input',e=>{s[k]=k==='size'?Number(e.target.value):e.target.value;render()}));[['share18-bold','bold'],['share18-italic','italic'],['share18-under','under'],['share18-high','high']].forEach(([id,k])=>document.getElementById(id)?.addEventListener('click',()=>{s[k]=!s[k];render()}));document.getElementById('share18-rot')?.addEventListener('click',()=>{s.rot=(s.rot+15)%360;render()});document.getElementById('share18-draw')?.addEventListener('click',()=>{s.draw=!s.draw;s.erase=false});document.getElementById('share18-erase')?.addEventListener('click',()=>{s.erase=!s.erase;s.draw=true});document.getElementById('share18-clear')?.addEventListener('click',()=>{s.paths=[];render()});let active=null;c.addEventListener('pointerdown',e=>{if(!s.draw)return;const r=c.getBoundingClientRect();c.setPointerCapture(e.pointerId);active=[{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}];s.paths.push(active);render()});c.addEventListener('pointermove',e=>{if(!active)return;const r=c.getBoundingClientRect();active.push({x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height});render()});c.addEventListener('pointerup',()=>active=null);document.getElementById('share18-build')?.addEventListener('click',render);document.getElementById('share18-save')?.addEventListener('click',()=>c.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='z-foot.png';a.click()}));document.getElementById('share18-share')?.addEventListener('click',()=>c.toBlob(async blob=>{if(!blob)return;const f=new File([blob],'z-foot.png',{type:'image/png'});try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f],title:'Z-Foot'});return}if(navigator.share){await navigator.share({title:'Z-Foot',text:'Ma carte Z-Foot'});return}alert('Le partage d’image n’est pas disponible ici. Enregistre l’image pour la partager.')}catch(_){}}));render()}
  function stripWiki(){const old=entityWeb;entityWeb=async function(name){const feeds=[`https://news.google.com/rss/search?q=${encodeURIComponent('"'+name+'" football')}&hl=fr&gl=FR&ceid=FR:fr`];const items=[];for(const rss of feeds){try{const r=await fetch(`${NEWS_PROXY}?rss_url=${encodeURIComponent(rss)}`);const j=await r.json();(j.items||[]).slice(0,8).forEach(x=>{const link=safeNewsURL(x.link);if(link)items.push({title:x.title,link,date:x.pubDate,source:x.author||j.feed?.title||''})})}catch(_){}}const seen=new Set();return items.filter(x=>x.link&&!seen.has(x.link)&&seen.add(x.link)).slice(0,12)}};
  function install(){PAGES.battle=pageBattle;PAGES.devine=pageDevine;PAGES['trouver-match']=pageFindMatchV18;PAGES.cartes=pageShareV18;PAGES.actualites=pageNewsV18;window.renderLivePrediction=renderPrediction;renderLivePrediction=renderPrediction;const plus=pagePlusV17;PAGES.plus=()=>{const base=[['calendrier','Calendrier','CAL'],['comparateur','Comparateur','VS'],['predictions','Prédictions','PR'],['classements','Classements','TOP'],['mesclubs','Mes clubs','★'],['actualites','Actualités','NEWS'],['challenge','Challenge','★'],['quiz','Quiz du jour','QUIZ'],['trouver-match','Trouver un match','SEARCH'],['devine','Devine...','?'],['radar','Radar Z-Foot','RADAR'],['cartes','Cartes à partager','CARD'],['battle','Prediction Battle','BATTLE'],['parametres','Paramètres','SET']];return `<div class="page-head"><div><h1>Plus</h1><p>Toutes les fonctions Z-Foot</p></div></div><div class="sheet-list">${base.map(i=>`<a href="#" class="sheet-item" data-page="${i[0]}"><span class="ic">${i[2]}</span>${i[1]}</a>`).join('')}</div>`};const old=setActivePage;setActivePage=function(name){old(name);if(name==='battle')setTimeout(bindBattle,0);if(name==='devine')setTimeout(bindDevine,0);if(name==='trouver-match')setTimeout(bindFinderV18,0);if(name==='cartes')setTimeout(bindShareV18,0);if(name==='actualites')setTimeout(bindNewsV18,0);if(name==='comparateur'){};};stripWiki();}
  return {install};
})();
ZF_V18.install();
(function(){
function zfIcon(kind){const p={calendrier:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M8 3v4M16 3v4"/>',comparateur:'<path d="M6 4v16M18 4v16M6 8h5M6 12h7M6 16h4M18 8h-5M18 12h-7M18 16h-4"/>',predictions:'<path d="M4 19V5M4 19h16"/><path d="M7 15l4-5 3 2 5-7"/>',classements:'<path d="M5 20V10M12 20V4M19 20v-7"/>',mesclubs:'<path d="m12 3 2.8 5.6 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.5l6.2-.9z"/>',actualites:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',challenge:'<path d="M8 4h8M9 4v4a3 3 0 0 0 6 0V4M6 5H4v3a4 4 0 0 0 4 4M18 5h2v3a4 4 0 0 1-4 4M12 11v6M8 20h8"/>',quiz:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.2.8-1.5 1.2-1.5 2.2M12 17h.01"/>',"trouver-match":'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6M11 8v6"/>',devine:'<path d="M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3z"/><path d="M9 22h6"/>',radar:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v4M20 12h-4"/>',cartes:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M7 9h10M7 13h6"/>',parametres:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>'};return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(p[kind]||p.predictions)+'</svg>'}
window.zfIcon=zfIcon;
function plusPageClean(){const items=[['calendrier','Calendrier'],['comparateur','Comparateur'],['predictions','Prédictions'],['classements','Classements'],['mesclubs','Mes clubs'],['actualites','Actualités'],['challenge','Challenge'],['quiz','Quiz du jour'],['trouver-match','Trouver un match'],['devine','Devine...'],['radar','Radar Z-Foot'],['cartes','Cartes à partager'],['parametres','Paramètres']];return '<div class="page-head"><div><h1>Plus</h1><p>Toutes les fonctions Z-Foot</p></div></div><div class="sheet-list">'+items.map(i=>'<a href="#" class="sheet-item" data-page="'+i[0]+'"><span class="sheet-icon">'+zfIcon(i[0])+'</span><span>'+i[1]+'</span></a>').join('')+'</div>'}
PAGES.plus=plusPageClean;
function zfCleanAccountUI(){}
function zfNewsForNames(names){const n=names.map(x=>String(x||'').toLowerCase()).filter(Boolean);return (window.NEWS||[]).filter(x=>{const t=(String(x.title||'')+' '+String(x.club||'')+' '+String(x.team||'')).toLowerCase();return n.some(v=>t.includes(v))}).slice(0,8)}
function zfEntityCandidates(q){const n=String(q||'').trim().toLowerCase();if(n.length<1)return[];const out=[],seen=new Set();const add=x=>{const k=String(x.type)+'|'+String(x.id);if(seen.has(k))return;seen.add(k);out.push(x)};const pools=[window.ZFootSearch?.search?.(q),window.ZFootSearch?.find?.(q),window.ZFootSearch?.query?.(q)];pools.forEach(arr=>{if(Array.isArray(arr))arr.forEach(x=>add({type:x.type||'club',id:x.id||x.name,title:x.name||x.title,sub:x.country||x.nationality||x.type||'',image:x.image||x.logo||x.photo||''}))});(LIVE_STATE.items||[]).forEach(m=>{const h=m.teams?.home||{},a=m.teams?.away||{};[h,a].forEach(t=>{if(String(t.name||'').toLowerCase().includes(n))add({type:'club',id:t.id||t.name,title:t.name,sub:'Club',image:t.logo||''})})});return out}
function zfSuggestionBox(input){let box=input.parentElement?.querySelector('.zf-input-suggestions');if(!box){box=document.createElement('div');box.className='zf-input-suggestions';input.parentElement?.appendChild(box)}return box}
const ZF_SUGGEST_CACHE=new Map();
async function zfPopulateSuggestions(input,query){
  const box=zfSuggestionBox(input);if(!box)return;
  const q=query.trim();
  // Sous 2 caractères la recherche locale/API n'a aucun sens et ne fait que
  // gaspiller le quota d'appels API (25/jour) : on attend une requête plus précise.
  if(q.length<2){box.hidden=true;return}
  let items=zfEntityCandidates(q);
  const seen0=new Set();items=items.filter(x=>{const k=x.type+'|'+x.id;if(seen0.has(k))return false;seen0.add(k);return true});
  // Ne jamais interroger l'API distante si la recherche locale suffit déjà :
  // c'est cet appel systématique à chaque frappe (4 requêtes/lettre) qui vidait
  // le quota et faisait échouer les prédictions avec "limite atteinte".
  if(items.length<5){
    const key=q.toLowerCase();
    const cached=ZF_SUGGEST_CACHE.get(key);
    if(cached && Date.now()-cached.savedAt<10*60*1000){
      items=items.concat(cached.items);
    } else {
      try{
        const [t,p,c,l]=await Promise.allSettled([API_FOOTBALL.request('/teams',{search:q}),API_FOOTBALL.request('/players',{search:q}),API_FOOTBALL.request('/countries',{search:q}),API_FOOTBALL.request('/leagues',{search:q})]);
        const remote=[];
        if(t.status==='fulfilled')(t.value.response||[]).forEach(x=>{const z=x.team||x;remote.push({type:'club',id:z.id,title:z.name,sub:z.country||'Club',image:z.logo||''})});
        if(p.status==='fulfilled')(p.value.response||[]).forEach(x=>{const z=x.player||x;remote.push({type:'player',id:z.id,title:z.name,sub:z.nationality||'Joueur',image:z.photo||''})});
        if(c.status==='fulfilled')(c.value.response||[]).forEach(z=>remote.push({type:'country',id:z.code||z.name,title:z.name,sub:'Pays',image:z.flag||''}));
        if(l.status==='fulfilled')(l.value.response||[]).forEach(x=>{const z=x.league||x;remote.push({type:'competition',id:z.id,title:z.name,sub:z.country||'Compétition',image:z.logo||''})});
        ZF_SUGGEST_CACHE.set(key,{savedAt:Date.now(),items:remote});
        items=items.concat(remote);
      }catch(_){}
    }
  }
  const seen=new Set();
  items=items.filter(x=>x.title&&x.title.toLowerCase().includes(q.toLowerCase())).filter(x=>{const k=x.type+'|'+x.id;if(seen.has(k))return false;seen.add(k);return true}).slice(0,12);
  box.innerHTML=items.map((x,i)=>'<button type="button" class="zf-suggestion" data-index="'+i+'">'+(x.image?'<img src="'+esc(x.image)+'" alt="">':'<span class="zf-suggestion-placeholder"></span>')+'<span><b>'+esc(x.title)+'</b><small>'+esc(x.sub||x.type)+'</small></span></button>').join('');
  box.__items=items;box.hidden=!items.length;
}
function bindAnalysisSuggestions(){document.querySelectorAll('#comparator-form input[id^="comp-"],#simulation-root input[id^="sim-"]').forEach(input=>{if(input.dataset.suggestBound)return;input.dataset.suggestBound='1';let timer;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>zfPopulateSuggestions(input,input.value),220)});input.addEventListener('focus',()=>{if(input.value.trim())zfPopulateSuggestions(input,input.value)});input.addEventListener('keydown',e=>{if(e.key==='Escape'){const b=input.parentElement?.querySelector('.zf-input-suggestions');if(b)b.hidden=true}})});if(!document.body.dataset.suggestClicks){document.body.dataset.suggestClicks='1';document.addEventListener('click',e=>{const b=e.target.closest('.zf-suggestion');if(!b)return;const box=b.closest('.zf-input-suggestions');const input=box?.parentElement?.querySelector('input');const x=box?.__items?.[Number(b.dataset.index)];if(!input||!x)return;input.value=x.title;box.hidden=true;input.dispatchEvent(new Event('input',{bubbles:true}))})}}
const oldSetActive=window.setActivePage||setActivePage;
setActivePage=function(name){oldSetActive(name);zfCleanAccountUI();setTimeout(()=>{bindAnalysisSuggestions();if(name==='plus')zfCleanAccountUI()},20)};
function renderLiveIQ(r){const m=r?.m||{},p=r?.pred||{},lf=p.liveFeatures||{};const minute=Number(m.fixture?.status?.elapsed||0);const shots=Number(lf.shots||0),shotsOn=Number(lf.shotsOn||0),danger=Number(lf.dangerous||0);let text='Rythme équilibré';if(shotsOn>=5||danger>=12)text='Forte pression offensive';else if(shots>=8||danger>=7)text='Match très actif';else if(minute>70&&shots<=2)text='Rythme en baisse';return '<div class="live-iq"><b>Lecture du match</b><span>'+esc(text)+'</span><small>'+esc(minute?minute+"'":'LIVE')+' · évolution basée sur les informations disponibles</small></div>'}
const oldLivePred=window.renderLivePrediction||renderLivePrediction;
window.renderLivePrediction=function(r){const html=oldLivePred(r);const names=[r?.m?.teams?.home?.name,r?.m?.teams?.away?.name].map(x=>String(x||'').toLowerCase());const news=(window.NEWS||[]).filter(x=>{const t=String(x.title||'').toLowerCase();return names.some(n=>n&&t.includes(n))}).slice(0,2);const impact=news.length?'<div class="prediction-news-impact"><b>Actualité récente</b><span>'+esc(news[0].title||'Information récente')+'</span><small>Cette information est présentée à côté de l’analyse pour être prise en compte dans le contexte du match.</small></div>':'';return html+renderLiveIQ(r)+impact};
const oldRadar=pageRadar;
pageRadar=function(){const html=oldRadar();return html};PAGES.radar=pageRadar;
if(typeof window.__ZF_CURRENT_PAGE!=='undefined')setTimeout(()=>{bindAnalysisSuggestions();zfCleanAccountUI()},100);
})();
(function(){
  const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const flag=code=>{const x=String(code||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,2);return x.length===2?String.fromCodePoint(...[...x].map(c=>127397+c.charCodeAt(0))):'🏳️'};
  const logoFallback=(img,name,country)=>{img.addEventListener('error',()=>{img.style.display='none';const p=img.parentElement;if(!p)return;if(!p.querySelector('.zf-logo-fallback')){const s=document.createElement('span');s.className='zf-logo-fallback';s.textContent=country?flag(country):'⚽';p.appendChild(s)}},{once:true});};
  function fixImages(root=document){root.querySelectorAll('img').forEach(img=>{if(img.dataset.zfLogoFixed)return;img.dataset.zfLogoFixed='1';if(img.complete&&img.naturalWidth===0&&img.src)img.dispatchEvent(new Event('error'));else logoFallback(img,img.alt,img.dataset.country||'')})}
  function bindImageFix(){fixImages();new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.nodeType===1)fixImages(n)}))).observe(document.body,{childList:true,subtree:true})}

  const exploreItems=[
    ['Pays','Parcours les sélections nationales et leurs compétitions.','🌍','classements'],
    ['Clubs','Retrouve les clubs disponibles et leurs prochains matchs.','⚽','mesclubs'],
    ['Joueurs','Recherche un joueur et compare ses performances.','◉','comparateur'],
    ['Compétitions','Découvre les championnats et coupes suivis par Z-Foot.','▦','classements'],
    ['Matchs','Accède rapidement aux rencontres disponibles aujourd’hui.','VS','calendrier'],
    ['Actualités','Les informations récentes qui peuvent influencer un match.','NEWS','actualites']
  ];
  function pageExploreV20(){return '<div class="page-head"><div><h1>Explorer le football</h1><p>Explore les pays, clubs, joueurs, compétitions et matchs.</p></div></div><div class="explore-v20-grid">'+exploreItems.map(x=>'<button class="explore-v20-card" data-page="'+x[3]+'"><span class="explore-v20-icon">'+x[2]+'</span><b>'+x[0]+'</b><small>'+x[1]+'</small><span class="explore-v20-arrow">›</span></button>').join('')+'</div><div class="card explore-v20-search"><div><b>Recherche instantanée</b><small>Commence à écrire dans la barre de recherche pour trouver clubs, pays, joueurs, compétitions et matchs.</small></div><button class="primary-btn" type="button" id="explore-focus-search">Rechercher</button></div>'}

  const oldSearchLocal=window.__zfSearchLocal;
  function localEntities(q){
    const n=String(q||'').trim().toLowerCase(),out=[],seen=new Set();
    const add=x=>{if(!x?.title)return;const k=(x.type||'')+'|'+(x.id||x.title);if(seen.has(k))return;seen.add(k);out.push(x)};
    (LIVE_STATE.items||[]).forEach(m=>{const h=m.teams?.home||{},a=m.teams?.away||{};if((h.name+' '+a.name+' '+(m.league?.name||'')).toLowerCase().includes(n)){add({type:'match',id:m.fixture?.id,title:(h.name||'—')+' - '+(a.name||'—'),sub:m.league?.name||'Match',image:h.logo||'',action:'direct'})}});
    (NEWS||[]).forEach(x=>{if((x.title+' '+(x.club||'')).toLowerCase().includes(n))add({type:'news',id:x.url,title:x.title,sub:x.source||'Actualité',image:x.image||'',action:'news'})});
    try{const pools=[window.ZFootSearch?.search?.(q),window.ZFootSearch?.find?.(q),window.ZFootSearch?.query?.(q)];pools.forEach(arr=>Array.isArray(arr)&&arr.forEach(x=>{const title=x.name||x.title;if(title&&title.toLowerCase().includes(n))add({type:x.type||'club',id:x.id||title,title,sub:x.country||x.nationality||x.type||'',image:x.image||x.logo||x.photo||'',action:'compare'})}))}catch(_){ }
    return out;
  }
  async function runGlobalSearchV20(q,box){
    q=String(q||'').trim();if(q.length<1){box.hidden=true;return}
    let items=localEntities(q);
    if(items.length<12){
      try{
        // Seuls club et pays sont exploitables ensuite (le Comparateur/Prédictions ne gèrent
        // que ces deux types) : on ne perd plus de quota API sur joueurs/compétitions qui
        // menaient de toute façon à "Équipe introuvable".
        const [t,c]=await Promise.allSettled([
          API_FOOTBALL.request('/teams',{search:q}),API_FOOTBALL.request('/countries',{search:q})
        ]);
        if(t.status==='fulfilled')(t.value.response||[]).forEach(x=>{const z=x.team||x;items.push({type:'club',id:z.id,title:z.name,sub:z.country||'Club',image:z.logo||'',action:'compare'})});
        if(c.status==='fulfilled')(c.value.response||[]).forEach(z=>items.push({type:'country',id:z.code||z.name,title:z.name,sub:'Pays',image:z.flag||'',action:'compare'}));
      }catch(_){ }
    }
    const seen=new Set();items=items.filter(x=>x.title&&x.title.toLowerCase().includes(q.toLowerCase())).filter(x=>{const k=x.type+'|'+x.id;if(seen.has(k))return false;seen.add(k);return true}).slice(0,12);
    box.__items=items;box.innerHTML=items.length?items.map((x,i)=>'<button type="button" class="global-search-result" data-search-index="'+i+'">'+(x.image?'<img class="search-result-image" src="'+esc(x.image)+'" alt="">':'<span class="search-result-image search-result-placeholder">'+(x.type==='country'?'🌍':'⚽')+'</span>')+'<span class="search-result-kind">'+esc(x.type)+'</span><span class="search-result-main"><b>'+esc(x.title)+'</b><small>'+esc(x.sub||'')+'</small></span></button>').join(''):'<div class="search-result-empty">Aucun résultat.</div>';
    box.hidden=false;fixImages(box);
  }
  function bindSearchV20(){const input=document.getElementById('global-search');if(!input||input.dataset.v20)return;input.dataset.v20='1';const wrap=input.closest('.search-wrap');let box=document.getElementById('global-search-results');if(!box){box=document.createElement('div');box.id='global-search-results';box.className='global-search-results';box.hidden=true;wrap?.appendChild(box)}let timer=0;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>runGlobalSearchV20(input.value,box),220)});input.addEventListener('focus',()=>{if(input.value.trim())runGlobalSearchV20(input.value,box)});document.addEventListener('click',e=>{const r=e.target.closest('.global-search-result');if(!r)return;const items=r.closest('.global-search-results')?.__items||[],x=items[Number(r.dataset.searchIndex)];if(!x)return;r.closest('.global-search-results').hidden=true;if(x.action==='direct'){setActivePage('direct');return}if(x.action==='news'){window.open(x.id,'_blank','noopener,noreferrer');return}setActivePage('comparateur');setTimeout(()=>{const a=document.getElementById('comp-a');if(a){a.value=x.title;a.dispatchEvent(new Event('input',{bubbles:true}));a.focus()}},60)});document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))box.hidden=true});}

  const devineV20=[
    ['Quel club joue à Anfield ?',['Liverpool','Arsenal','Chelsea','Everton'],0,'Le stade mythique est situé à Liverpool.'],
    ['Quelle sélection a remporté la Coupe du monde 2022 ?',['Argentine','France','Brésil','Croatie'],0,'La finale s’est jouée au Qatar.'],
    ['Quel club est surnommé les Gunners ?',['Arsenal','Tottenham','West Ham','Chelsea'],0,'Son stade actuel est l’Emirates Stadium.'],
    ['Quel joueur est associé au numéro 10 de l’Argentine ?',['Lionel Messi','Lautaro Martínez','Ángel Di María','Julián Álvarez'],0,'Il est capitaine de la sélection.'],
    ['Quel pays a gagné l’Euro 2016 ?',['Portugal','France','Espagne','Allemagne'],0,'La finale s’est jouée au Stade de France.'],
    ['Quel club joue au Santiago Bernabéu ?',['Real Madrid','Atlético de Madrid','Valencia','Sevilla'],0,'Le stade se trouve à Madrid.'],
    ['Quel pays est surnommé la Seleção ?',['Brésil','Portugal','Colombie','Chili'],0,'Son maillot traditionnel est jaune.'],
    ['Quel club français joue au Vélodrome ?',['Marseille','Lyon','Lille','Monaco'],0,'Le stade se trouve à Marseille.'],
    ['Quel club est surnommé les Reds ?',['Liverpool','Manchester City','Chelsea','Arsenal'],0,'Ils jouent à Anfield.'],
    ['Quel pays a gagné la Coupe du monde 2014 ?',['Allemagne','Argentine','Brésil','Espagne'],0,'Le but décisif de la finale a été marqué en prolongation.'],
    ['Quel club italien joue à San Siro ?',['AC Milan','Napoli','Roma','Lazio'],0,'Le stade est partagé avec son grand rival milanais.'],
    ['Quel pays a remporté la Coupe du monde 2018 ?',['France','Croatie','Allemagne','Espagne'],0,'La finale a été remportée 4-2.'],
    ['Quel club joue au Camp Nou ?',['FC Barcelona','Real Madrid','Valencia','Athletic Club'],0,'Le stade est associé au club catalan.'],
    ['Quel joueur est surnommé CR7 ?',['Cristiano Ronaldo','Neymar','Kylian Mbappé','Karim Benzema'],0,'Ses initiales sont CR et son numéro emblématique est 7.'],
    ['Quelle sélection joue traditionnellement en orange ?',['Pays-Bas','Belgique','Danemark','Autriche'],0,'La couleur vient de la maison royale néerlandaise.'],
    ['Quel club est surnommé les Citizens ?',['Manchester City','Manchester United','Liverpool','Leeds'],0,'Le club joue à l’Etihad Stadium.'],
    ['Quel pays a remporté l’Euro 2020, joué en 2021 ?',['Italie','Angleterre','Espagne','Portugal'],0,'La finale s’est décidée aux tirs au but à Wembley.'],
    ['Quel club allemand joue à l’Allianz Arena ?',['Bayern Munich','Borussia Dortmund','RB Leipzig','Leverkusen'],0,'Le stade est à Munich.'],
    ['Quel pays a remporté la Copa América 2021 ?',['Argentine','Brésil','Uruguay','Colombie'],0,'La finale s’est jouée au Maracanã.'],
    ['Quel club espagnol joue au Metropolitano ?',['Atlético de Madrid','Real Madrid','Valencia','Séville'],0,'Le club porte des couleurs rouge et blanc.']
  ];
  function pageDevineV20(){return '<div class="page-head"><div><h1>Devine...</h1><p>Teste tes connaissances football avec des indices précis.</p></div></div><div class="card devine-shell" id="devine-shell"></div>'}
  function bindDevineV20(){const root=document.getElementById('devine-shell');if(!root)return;let pool=[...devineV20].sort(()=>Math.random()-.5),idx=0,score=0;function render(){if(idx>=pool.length){root.innerHTML='<div class="quiz-final"><span class="discover-kicker">RÉSULTAT</span><h2>'+score+' / '+pool.length+'</h2><p>Session terminée.</p><button class="primary-btn" id="devine-restart">Rejouer</button></div>';root.querySelector('#devine-restart').onclick=()=>{pool=[...devineV20].sort(()=>Math.random()-.5);idx=0;score=0;render()};return}const q=pool[idx];root.innerHTML='<div class="devine-top"><span>Question '+(idx+1)+' / '+pool.length+'</span><b>Football</b></div><div class="quiz-progress"><i style="width:'+idx/pool.length*100+'%"></i></div><h2>'+esc(q[0])+'</h2><div class="quiz-options">'+q[1].map((x,i)=>'<button class="quiz-option" data-d="'+i+'">'+esc(x)+'</button>').join('')+'</div><div class="quiz-hint" id="devine-hint" hidden>Indice : '+esc(q[3])+'</div><div class="quiz-actions"><button class="secondary-btn" id="devine-hint-btn">Indice</button><button class="ghost-btn" id="devine-skip">Passer</button><button class="primary-btn" id="devine-next" disabled>Suivant</button></div><div id="devine-feedback" class="quiz-feedback"></div>';let answered=false;root.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{if(answered)return;answered=true;const ok=Number(b.dataset.d)===q[2];if(ok)score++;b.classList.add(ok?'correct':'wrong');if(!ok)root.querySelector('[data-d="'+q[2]+'"]')?.classList.add('correct');root.querySelector('#devine-feedback').textContent=ok?'Bonne réponse.':'Bonne réponse : '+q[1][q[2]];root.querySelector('#devine-next').disabled=false});root.querySelector('#devine-hint-btn').onclick=()=>root.querySelector('#devine-hint').hidden=false;root.querySelector('#devine-skip').onclick=()=>{idx++;render()};root.querySelector('#devine-next').onclick=()=>{if(answered){idx++;render()}}}render()}

  function pageShareV20(){return '<div class="page-head"><div><h1>Cartes à partager</h1><p>Crée une image prête à envoyer sur tes réseaux.</p></div></div><div class="card share-builder share-v20"><div class="share-fields"><input id="share20-a" placeholder="Équipe ou pays A"><input id="share20-b" placeholder="Équipe ou pays B"><textarea id="share20-msg" rows="3" placeholder="Mon analyse Z-Foot"></textarea></div><div class="share-tools"><label>Fond <input id="share20-bg" type="color" value="#0a0d12"></label><label>Texte <input id="share20-color" type="color" value="#f3f6f5"></label><label>Taille <input id="share20-size" type="range" min="20" max="90" value="42"></label><select id="share20-font"><option>Arial</option><option>Inter</option><option>Georgia</option><option>Courier New</option></select><button class="secondary-btn" id="share20-bold">Gras</button><button class="secondary-btn" id="share20-italic">Italique</button><button class="secondary-btn" id="share20-under">Souligner</button><button class="secondary-btn" id="share20-high">Surligner</button><button class="secondary-btn" id="share20-rot">Rotation</button><button class="secondary-btn" id="share20-draw">Dessiner</button><button class="secondary-btn" id="share20-erase">Gomme</button><button class="secondary-btn" id="share20-clear">Effacer</button></div><div class="share-canvas-wrap"><canvas id="share20-canvas" width="1080" height="1350"></canvas></div><div class="share-actions"><button class="primary-btn" id="share20-build">Créer l’image</button><button class="primary-btn" id="share20-share">Partager l’image</button><button class="secondary-btn" id="share20-save">Enregistrer</button></div></div>'}
  function bindShareV20(){const c=document.getElementById('share20-canvas');if(!c)return;const ctx=c.getContext('2d');const s={bg:'#0a0d12',color:'#f3f6f5',size:42,font:'Arial',bold:false,italic:false,under:false,high:false,rot:0,drawing:false,erase:false,lines:[]};const val=id=>document.getElementById(id)?.value||'';function wrap(t,x,y,w,lh){const words=String(t).split(/\s+/),lines=[];let line='';words.forEach(word=>{const test=line?line+' '+word:word;if(ctx.measureText(test).width>w&&line){lines.push(line);line=word}else line=test});if(line)lines.push(line);lines.slice(0,6).forEach((l,i)=>ctx.fillText(l,x,y+i*lh))}function draw(){ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle=s.bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#22e878';ctx.fillRect(70,70,170,10);ctx.fillStyle=s.color;ctx.font='900 72px Arial';ctx.fillText('Z-FOOT',70,155);ctx.save();ctx.translate(c.width/2,450);ctx.rotate(s.rot*Math.PI/180);ctx.textAlign='center';ctx.font=(s.italic?'italic ':'')+(s.bold?'900 ':'700 ')+s.size+'px '+s.font;const ab=val('share20-a')+'  vs  '+val('share20-b');if(s.high){ctx.fillStyle='rgba(34,232,120,.28)';ctx.fillRect(-430,-s.size,860,s.size*1.45)}ctx.fillStyle=s.color;ctx.fillText(ab,0,0);if(s.under){ctx.fillRect(-Math.min(430,ctx.measureText(ab).width/2),12,Math.min(860,ctx.measureText(ab).width),3)}ctx.font=(s.italic?'italic ':'')+(s.bold?'700 ':'500 ')+'30px '+s.font;wrap(val('share20-msg'),0,100,760,44);ctx.restore();ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=2;ctx.strokeRect(35,35,c.width-70,c.height-70);s.lines.forEach(line=>{ctx.save();ctx.globalCompositeOperation=s.erase?'destination-out':'source-over';ctx.strokeStyle=s.erase?s.bg:s.color;ctx.lineWidth=s.erase?30:7;ctx.lineCap='round';ctx.beginPath();line.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore()})}['share20-bg','share20-color','share20-size','share20-font','share20-a','share20-b','share20-msg'].forEach(id=>document.getElementById(id)?.addEventListener('input',()=>{if(id==='share20-bg')s.bg=val(id);if(id==='share20-color')s.color=val(id);if(id==='share20-size')s.size=Number(val(id));if(id==='share20-font')s.font=val(id);draw()}));[['share20-bold','bold'],['share20-italic','italic'],['share20-under','under'],['share20-high','high']].forEach(([id,k])=>document.getElementById(id)?.addEventListener('click',()=>{s[k]=!s[k];draw()}));document.getElementById('share20-rot')?.addEventListener('click',()=>{s.rot=(s.rot+15)%360;draw()});document.getElementById('share20-draw')?.addEventListener('click',()=>{s.drawing=!s.drawing;s.erase=false});document.getElementById('share20-erase')?.addEventListener('click',()=>{s.erase=!s.erase;s.drawing=true});document.getElementById('share20-clear')?.addEventListener('click',()=>{s.lines=[];draw()});let active=null;c.addEventListener('pointerdown',e=>{if(!s.drawing)return;c.setPointerCapture(e.pointerId);const r=c.getBoundingClientRect();active=[{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}];s.lines.push(active);draw()});c.addEventListener('pointermove',e=>{if(!active)return;const r=c.getBoundingClientRect();active.push({x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height});draw()});c.addEventListener('pointerup',()=>active=null);document.getElementById('share20-build')?.addEventListener('click',draw);document.getElementById('share20-save')?.addEventListener('click',()=>c.toBlob(b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='z-foot-carte.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png'));document.getElementById('share20-share')?.addEventListener('click',()=>c.toBlob(async b=>{if(!b)return;const f=new File([b],'z-foot-carte.png',{type:'image/png'});try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f],title:'Z-Foot'});return}if(navigator.share)await navigator.share({title:'Z-Foot',text:'Carte Z-Foot'});else alert('Le partage d’image n’est pas disponible.');}catch(_){}} ,'image/png'));draw()}

  const previousRender=window.renderLivePrediction;
  const impactHistory=new Map();
  window.renderLivePrediction=function(r){
    let html=previousRender?previousRender(r):'';const m=r?.m||{},p=r?.pred||{},lf=p.liveFeatures||{},id=String(m.fixture?.id||'');const h=String(m.teams?.home?.name||r?.A?.name||''),a=String(m.teams?.away?.name||r?.B?.name||'');const names=[h,a].filter(Boolean).map(x=>x.toLowerCase());const news=(NEWS||[]).filter(n=>names.some(x=>String(n.title||'').toLowerCase().includes(x))).slice(0,3);const hp=Number(p.home||0),ap=Number(p.away||0),dp=Number(p.draw||0);const fav=hp>=ap&&hp>=dp?h:a;const old=impactHistory.get(id);impactHistory.set(id,{fav,prob:fav===h?hp:ap});let reversal='';if(old&&old.fav!==fav){reversal='<div class="zf-reversal"><b>Retournement détecté</b><span>'+esc(old.fav)+' → '+esc(fav)+'</span><small>La dynamique actuelle du match a changé.</small></div>'}const impact=news.length?'<div class="prediction-news-impact zf-news-impact"><b>Impact actualité</b>'+news.map(n=>'<span>'+esc(n.title)+'</span>').join('')+'<small>Actualité récente liée à une équipe du match.</small></div>':'';const momentum=(Number(lf.shotsOn||0)>=5||Number(lf.dangerous||0)>=12)?'Pression forte':(Number(lf.shots||0)>=8?'Match très actif':'Rythme équilibré');const iq='<div class="live-iq"><b>Lecture LIVE</b><span>'+esc(momentum)+'</span><small>'+esc(String(m.fixture?.status?.elapsed??'LIVE'))+"' · tirs "+esc(lf.shots||0)+' · cadrés '+esc(lf.shotsOn||0)+'</small></div>';return html+impact+reversal+iq;
  };

  const oldSet=window.setActivePage||setActivePage;
  window.setActivePage=setActivePage=function(name){oldSet(name);if(name==='decouvrir')setTimeout(()=>{document.getElementById('explore-focus-search')?.addEventListener('click',()=>document.getElementById('global-search')?.focus())},0);if(name==='devine')setTimeout(bindDevineV20,0);if(name==='cartes')setTimeout(bindShareV20,0);if(name==='plus')setTimeout(()=>fixImages(),0);setTimeout(()=>{bindSearchV20();fixImages()},30)};
  PAGES.decouvrir=pageExploreV20;PAGES.devine=pageDevineV20;PAGES.cartes=pageShareV20;
  bindSearchV20();bindImageFix();
})();

/* Z-FOOT V35 UX/INTELLIGENCE PATCH */
(function(){
  'use strict';
  const DAY_CACHE_PREFIX='zfoot-calendar-day-v2-';
  const localDay=()=>{const d=new Date();const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
  const maxCalendarDay=()=>{const d=new Date();d.setDate(d.getDate()+2);const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
  const clampCalendarDay=date=>{const today=localDay(),max=maxCalendarDay();return date>max?max:date;};
  const readDay=(date)=>cacheRead(DAY_CACHE_PREFIX+date,0);
  const writeDay=(date,value,source='initial')=>{try{localStorage.setItem(DAY_CACHE_PREFIX+date,JSON.stringify({savedAt:Date.now(),date,source,value}))}catch(_){} };
  const getDay=()=>document.getElementById('cal-date')?.value||localDay();

  async function fetchCalendarFromApi(dateStr){
    const d=await API_FOOTBALL.fixtures(dateStr);
    return Array.isArray(d?.response)?d.response:[];
  }
  async function loadCalendarDateV35(dateStr,force=false){
    dateStr=clampCalendarDay(dateStr);
    const root=document.getElementById('calendar-root'),status=document.getElementById('cal-status');
    if(!dateStr)return;
    if(!force){
      const saved=readDay(dateStr);
      if(saved && Array.isArray(saved.value)){
        ZF_CALENDAR_MATCHES=saved.value;
        if(root)renderCalendarFixtures(saved.value,root,status,dateStr,true);
        if(status)status.textContent=`${saved.value.length} match${saved.value.length>1?'s':''} · enregistré localement`;
        return;
      }
    }
    if(root)root.innerHTML='<div class="ai-loading"><span></span> Recherche du calendrier…</div>';
    if(status)status.textContent=force?'Actualisation depuis l’API…':'Première recherche de cette date…';
    try{
      let matches=[];

      // 1) API-Football : source principale, y compris pour les dates futures.
      try{
        const d=await fetchCalendarFromApi(dateStr);
        if(Array.isArray(d))matches=d;
      }catch(_){ }

      // 2) ESPN : secours gratuit, utile notamment pour les journées à J+1/J+2.
      if(!matches.length){
        try{
          const d=await zfFetchJSON(`https://site.api.espn.com/apis/site/v2/sports/soccer/scoreboard?dates=${dateStr.replace(/-/g,'')}`,0);
          matches=(d.events||[]).map(e=>{
            const c=e.competitions?.[0]||{},cs=c.competitors||[];
            const h=cs.find(x=>x.homeAway==='home')||{},a=cs.find(x=>x.homeAway==='away')||{};
            return {fixture:{id:`espn-${e.id}`,date:e.date,status:{short:c.status?.type?.name||'NS',long:c.status?.type?.detail||'À venir',elapsed:c.status?.clock?Math.floor(c.status.clock/60):null}},league:{id:e.league?.id||'',name:e.league?.name||e.season?.slug||'Football',country:''},teams:{home:{id:h.team?.id,name:h.team?.displayName,logo:h.team?.logo||''},away:{id:a.team?.id,name:a.team?.displayName,logo:a.team?.logo||''}},goals:{home:h.score!=null?Number(h.score):null,away:a.score!=null?Number(a.score):null},__source:'espn'};
          });
        }catch(_){ }
      }

      // 3) TheSportsDB : dernier secours gratuit.
      if(!matches.length){
        try{
          const d=await ZF_FREE.json(`/eventsday.php?d=${encodeURIComponent(dateStr)}&s=Soccer`);
          matches=(d.events||[]).filter(Boolean).map(e=>({fixture:{id:`tsdb-${e.idEvent}`,date:`${e.dateEvent||dateStr}T${e.strTime||'00:00:00'}${String(e.strTime||'').includes('Z')?'':'Z'}`,status:{short:e.strStatus||'NS',long:e.strStatus||'À venir'}},league:{id:e.idLeague,name:e.strLeague||'Football',country:e.strCountry||''},teams:{home:{id:e.idHomeTeam,name:e.strHomeTeam,logo:e.strHomeTeamBadge||''},away:{id:e.idAwayTeam,name:e.strAwayTeam,logo:e.strAwayTeamBadge||''}},goals:{home:e.intHomeScore==null?null:Number(e.intHomeScore),away:e.intAwayScore==null?null:Number(e.intAwayScore)},__source:'thesportsdb'}));
        }catch(_){ }
      }

      matches=Array.isArray(matches)?matches.filter(Boolean):[];
      matches.sort((a,b)=>new Date(a.fixture?.date)-new Date(b.fixture?.date));
      ZF_CALENDAR_MATCHES=matches;
      // Une entrée distincte par date : aujourd'hui, demain, J+2, etc.
      writeDay(dateStr,matches,force?'api-refresh':'initial');
      if(root)renderCalendarFixtures(matches,root,status,dateStr,false);
      if(status)status.textContent=`${matches.length} match${matches.length>1?'s':''} · ${force?'API actualisée':'enregistré localement pour cette date'}`;
    }catch(err){
      const old=readDay(dateStr);
      if(old?.value){ZF_CALENDAR_MATCHES=old.value;if(root)renderCalendarFixtures(old.value,root,status,dateStr,true);if(status)status.textContent='Dernières données locales';}
      else {if(status)status.textContent='Impossible de joindre le calendrier';if(root)root.innerHTML=`<div class="ai-error">${escapeHTML(err.message||'Impossible de charger les matchs.')}</div>`;}
    }
  }
  window.loadCalendarDate=loadCalendarDateV35;

  function bindRealCalendarV35(){
    const input=document.getElementById('cal-date');if(!input)return;
    input.max=maxCalendarDay();
    input.min='';
    if(input.value>input.max)input.value=input.max;
    const load=(force=false)=>{const safe=clampCalendarDay(input.value);if(input.value!==safe)input.value=safe;return loadCalendarDateV35(safe,force);};
    input.addEventListener('change',()=>load(false));
    document.getElementById('cal-today')?.addEventListener('click',()=>{input.value=localDay();load(false);});
    document.getElementById('cal-prev')?.addEventListener('click',()=>{const d=new Date(input.value+'T12:00:00');d.setDate(d.getDate()-1);const p=n=>String(n).padStart(2,'0');input.value=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;load(false);});
    document.getElementById('cal-next')?.addEventListener('click',()=>{const d=new Date(input.value+'T12:00:00');d.setDate(d.getDate()+1);const p=n=>String(n).padStart(2,'0');const next=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;if(next>input.max){input.value=input.max;return;}input.value=next;load(false);});
    document.getElementById('cal-refresh')?.addEventListener('click',()=>load(true));
    document.querySelectorAll('[data-cal-filter]').forEach(btn=>btn.addEventListener('click',()=>{
      document.querySelectorAll('[data-cal-filter]').forEach(x=>x.classList.toggle('active',x===btn));
      const root=document.getElementById('calendar-root');if(!root)return;let matches=[];try{matches=JSON.parse(root.dataset.matches||'[]')}catch(_){return;}
      const mode=btn.dataset.calFilter;
      if(mode==='live')matches=matches.filter(m=>{const s=String(m.fixture?.status?.short||'').toUpperCase();return ['1H','2H','ET','LIVE','HT'].includes(s)||s.includes('LIVE');});
      if(mode==='favorites'){const names=(MY_FAVORITES||[]).map(f=>String(f.name||'').toLowerCase()).filter(Boolean);matches=matches.filter(m=>names.some(n=>String(m.teams?.home?.name||'').toLowerCase().includes(n)||String(m.teams?.away?.name||'').toLowerCase().includes(n)));}
      renderCalendarFixtures(matches,root,document.getElementById('cal-status'),input.value,root.dataset.cached==='1');
    }));
    load(false);
  }
  window.bindRealCalendar=bindRealCalendarV35;

  const oldPageCal=pageCalendrier;
  window.pageCalendrier=function(){
    let html=oldPageCal();
    html=html.replace('<button class="primary-btn" id="cal-today">Aujourd\'hui</button>','<button class="primary-btn" id="cal-today">Aujourd\'hui</button><button class="secondary-btn" id="cal-refresh" type="button">Actualiser</button>');
    html=html.replace('Programme intelligent : LIVE, favoris et matchs de la date.','Chaque journée est enregistrée localement au premier chargement. Le calendrier est disponible jusqu’à J+2 maximum. Actualiser force une nouvelle recherche API.');
    return html;
  };
  PAGES.calendrier=window.pageCalendrier;

  function scoreScenarios(pred){
    const hx=Number(pred?.xgHome||pred?.mc?.avgH||1),ax=Number(pred?.xgAway||pred?.mc?.avgA||1),out=[];
    const fact=n=>{let r=1;for(let i=2;i<=n;i++)r*=i;return r;};
    const pp=(l,k)=>Math.exp(-l)*Math.pow(l,k)/fact(k);
    for(let h=0;h<=6;h++)for(let a=0;a<=6;a++)out.push({h,a,p:pp(hx,h)*pp(ax,a)});
    return out.sort((a,b)=>b.p-a.p).slice(0,5);
  }
  function trapInfo(pred){
    const probs=[Number(pred?.home||0),Number(pred?.draw||0),Number(pred?.away||0)].sort((a,b)=>b-a);
    const top=probs[0]||0,gap=(probs[0]||0)-(probs[1]||0),q=Number(pred?.quality?.score||pred?.dataAudit?.score||0);
    const trap=top<.55||gap<.12||q<58;
    return {trap,top,gap,q,label:trap?'Match piège détecté':'Écart statistique suffisamment net'};
  }
  function extraPredictionUI(pred){
    const scenarios=scoreScenarios(pred),trap=trapInfo(pred);
    return `<div class="zf35-intel-panel"><div class="zf35-panel-head"><div><b>SCÉNARIOS LES PLUS PROBABLES</b><small>Projection statistique des scores possibles</small></div><span>${scenarios.length} scénarios</span></div><div class="zf35-scenarios">${scenarios.map(x=>`<div><b>${x.h} – ${x.a}</b><span>${Math.round(x.p*100)}%</span></div>`).join('')}</div></div><div class="zf35-trap ${trap.trap?'is-trap':'is-safe'}"><div><b>${trap.label}</b><small>${trap.trap?'Le favori n’a pas un avantage assez net ou les données restent limitées.':'Le modèle observe un écart statistique plus clair entre les issues.'}</small></div><strong>${Math.round(trap.top*100)}%</strong></div>`;
  }
  const oldSimRender=window.renderSimulationResult||renderSimulationResult;
  window.renderSimulationResult=function(d){
    const html=oldSimRender(d), p=d?.pred||{};
    const insert=extraPredictionUI(p);
    return html.replace('<small class="prediction-disclaimer">',insert+'<small class="prediction-disclaimer">');
  };

  const oldIntel=PAGES['intelligence-zfoot'];
  if(oldIntel){
    PAGES['intelligence-zfoot']=function(){
      const base=oldIntel();
      let latest=null;try{latest=window.ZFootPredictionDNA?.read?.()?.[0]||null}catch(_){}
      const panel=latest?extraPredictionUI({home:latest.probabilities?.home,draw:latest.probabilities?.draw,away:latest.probabilities?.away,xgHome:latest.xg?.home,xgAway:latest.xg?.away,best:latest.best,dataAudit:{score:latest.dataScore},quality:{score:latest.dataScore}}):'<div class="zf35-intel-panel"><b>Intelligence Z-Foot</b><small>Lance une prédiction ou un comparateur pour alimenter automatiquement cette analyse.</small></div>';
      return base+panel;
    };
  }

  const oldPlus=PAGES.plus;
  PAGES.plus=function(){
    const items=[['calendrier','Calendrier'],['comparateur','Comparateur'],['predictions','Prédictions'],['classements','Classements'],['mesclubs','Mes clubs'],['actualites','Actualités'],['challenge','Challenge'],['quiz','Quiz du jour'],['trouver-match','Trouver un match'],['devine','Devine...'],['radar','Radar Z-Foot'],['cartes','Cartes à partager'],['intelligence-zfoot','Z-Foot Intelligence'],['adn-equipes','ADN des équipes'],['zfoot-score','Z-Foot Score'],['parametres','Paramètres']];
    return '<div class="page-head"><div><h1>Plus</h1><p>Toutes les fonctions Z-Foot</p></div></div><div class="sheet-list">'+items.map(i=>`<a href="#" class="sheet-item" data-page="${i[0]}"><span class="sheet-icon">${typeof zfIcon==='function'?zfIcon(i[0]):''}</span><span>${i[1]}</span></a>`).join('')+'</div>';
  };
  function simpleIntelPage(title,sub){return `<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div></div><div class="card zf35-intel-panel"><b>${title}</b><small>Cette section utilise les analyses locales de Z-Foot. Les détails techniques du moteur restent masqués et servent uniquement aux prédictions et au comparateur.</small></div>`}
  PAGES['adn-equipes']=()=>simpleIntelPage('ADN des équipes','Profil statistique construit à partir des données disponibles.');
  PAGES['zfoot-score']=()=>simpleIntelPage('Z-Foot Score','Indice synthétique de qualité et de solidité de l’analyse.');

  const st=document.createElement('style');st.textContent=`
  .zf35-intel-panel{margin-top:12px;padding:18px;border:1px solid var(--border);border-radius:16px;background:var(--panel-2)}
  .zf35-panel-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.zf35-panel-head div{display:grid;gap:4px}.zf35-panel-head small,.zf35-trap small,.zf35-intel-panel>small{display:block;opacity:.62;font-size:11px}.zf35-panel-head>span{font-size:11px;opacity:.55}
  .zf35-scenarios{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:13px}.zf35-scenarios div{padding:12px;border-radius:12px;background:var(--panel-3);display:grid;gap:5px;text-align:center}.zf35-scenarios b{font-size:20px}.zf35-scenarios span{font-size:11px;opacity:.65}
  .zf35-trap{margin-top:10px;padding:14px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px solid var(--border)}.zf35-trap>div{display:grid;gap:4px}.zf35-trap strong{font-size:24px}.zf35-trap.is-trap{background:rgba(255,180,0,.08)}.zf35-trap.is-safe{background:rgba(35,230,126,.06)}
  #cal-refresh{white-space:nowrap}.calendar-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.calendar-toolbar input{min-width:150px;flex:1}
  @media(max-width:650px){.zf35-scenarios{grid-template-columns:repeat(2,1fr)}.zf35-scenarios div:last-child{grid-column:1/-1}.zf35-trap{align-items:flex-start}.calendar-toolbar input{min-width:130px}}
  `;document.head.appendChild(st);

  const oldSet=window.setActivePage||setActivePage;
  window.setActivePage=function(name){oldSet(name);if(name==='calendrier')setTimeout(bindRealCalendarV35,0);};
  if(typeof window.setActivePage==='function')window.setActivePage.__zf35=true;
})();
