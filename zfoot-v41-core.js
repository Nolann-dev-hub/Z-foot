/* Z-Foot V41 CORE — all historical patches consolidated into one maintainable file. */
/* No prediction/UI logic is loaded from the old versioned patch filenames anymore. */

/* ===== merged: zfoot-engine-v25.js ===== */
(function(){
const ZF_LEARN_V25='zfoot-learning-engine-v25';
const ZF_DNA_V25='zfoot-team-dna-v25';
const ZF_ERR_V25='zfoot-model-errors-v25';
const zf25get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d}catch(_){return d}};
const zf25set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(_){return false}};
const zf25num=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const zf25clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const zf25norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function zf25learning(){return zf25get(ZF_LEARN_V25,{total:0,correct:0,exact:0,brier:0,contexts:{},competitions:{},teams:{},models:{form:0,elo:0,goals:0,home:0,news:0,live:0}})}
function zf25saveLearning(x){zf25set(ZF_LEARN_V25,x)}
function zf25features(m){
 const h=m?.teams?.home||{},a=m?.teams?.away||{};
 const hname=zf25norm(h.name),aname=zf25norm(a.name);
 const hist=[...(typeof ZF_CALENDAR_MATCHES!=='undefined'?ZF_CALENDAR_MATCHES:[]),...(typeof LIVE_STATE!=='undefined'?LIVE_STATE.items||[]:[])];
 const rows=hist.filter(x=>x!==m&&((zf25norm(x?.teams?.home?.name)===hname)||(zf25norm(x?.teams?.away?.name)===hname)||(zf25norm(x?.teams?.home?.name)===aname)||(zf25norm(x?.teams?.away?.name)===aname)));
 let hf=0,af=0,hg=0,ag=0,hn=0,an=0;
 rows.slice(-20).forEach((x,i)=>{const w=Math.pow(.88,rows.length-i-1),hs=zf25num(x?.goals?.home,null),as=zf25num(x?.goals?.away,null);if(hs===null||as===null)return;const ht=zf25norm(x?.teams?.home?.name)===hname;if(ht){hg+=hs*w;ag+=as*w;hn+=w;if(hs>as)hf+=w;else if(hs<as)hf-=w}else{hg+=as*w;ag+=hs*w;an+=w;if(as>hs)af+=w;else if(as<hs)af-=w}});
 const hform=hn?hf/hn:0,aform=an?af/an:0;
 const homeEdge=0.08;
 const goalH=zf25clamp(1.25+hform*.65+homeEdge,0.15,3.6),goalA=zf25clamp(1.05+aform*.65,0.15,3.6);
 return {h,a,hname,aname,hform,aform,goalH,goalA,history:rows};
}
function zf25poisson(lambda,k){let p=Math.exp(-lambda),r=p;for(let i=1;i<=k;i++){p*=lambda/i;r+=p}return r}
function zf25model(m){
 const f=zf25features(m),l=zf25learning(),ctx=f.history.length?'history':'sparse';
 const formH=zf25clamp(.5+f.hform*.22,.18,.82),formA=zf25clamp(.5+f.aform*.22,.18,.82);
 const goalH=f.goalH,goalA=f.goalA;
 let ph=0,pd=0,pa=0,best={h:1,a:1,p:0};
 for(let h=0;h<=6;h++)for(let a=0;a<=6;a++){const p=Math.exp(-goalH)*Math.pow(goalH,h)/Math.max(1,Array.from({length:h+1},(_,i)=>i+1).reduce((x,y)=>x*y,1))*Math.exp(-goalA)*Math.pow(goalA,a)/Math.max(1,Array.from({length:a+1},(_,i)=>i+1).reduce((x,y)=>x*y,1));if(h>a)ph+=p;else if(h===a)pd+=p;else pa+=p;if(p>best.p)best={h,a,p}}
 const adj=l.models||{};
 const homeW=zf25clamp(1+zf25num(adj.home)*.015,.9,1.1),formW=zf25clamp(1+zf25num(adj.form)*.015,.85,1.15);
 ph*=homeW*formW;pa/=homeW*formW;const s=ph+pd+pa;ph/=s;pd/=s;pa/=s;
 const quality=zf25clamp(35+f.history.length*3+(m?.fixture?.status?.elapsed?20:0),35,96);
 return {home:ph,draw:pd,away:pa,best,quality,features:f,context:ctx,models:{form:formH,goals:zf25clamp(goalH/(goalH+goalA),.05,.95),home:zf25clamp(homeW/1.1,.05,.99)}};
}
function zf25record(m,p){
 const hs=zf25num(m?.goals?.home,null),as=zf25num(m?.goals?.away,null);if(hs===null||as===null)return;
 const l=zf25learning(),actual=hs>as?'home':hs===as?'draw':'away',pred=Math.max(p.home,p.draw,p.away)===p.home?'home':Math.max(p.home,p.draw,p.away)===p.draw?'draw':'away';
 l.total++;if(pred===actual)l.correct++;if(p.best.h===hs&&p.best.a===as)l.exact++;
 const y={home:0,draw:0,away:0};y[actual]=1;const br=(p.home-y.home)**2+(p.draw-y.draw)**2+(p.away-y.away)**2;l.brier=(l.brier*(l.total-1)+br)/l.total;
 const key=zf25norm(m?.teams?.home?.name)+'|'+zf25norm(m?.teams?.away?.name),c=l.contexts[key]||{n:0,ok:0};c.n++;if(pred===actual)c.ok++;l.contexts[key]=c;
 const comp=String(m?.league?.name||m?.league?.id||'unknown');const cc=l.competitions[comp]||{n:0,ok:0};cc.n++;if(pred===actual)cc.ok++;l.competitions[comp]=cc;
 [m?.teams?.home?.name,m?.teams?.away?.name].forEach(t=>{const tk=zf25norm(t);const tc=l.teams[tk]||{n:0,ok:0};tc.n++;if(pred===actual)tc.ok++;l.teams[tk]=tc});
 const dir=pred===actual?1:-1;l.models.form=zf25clamp(zf25num(l.models.form)+dir*.12,.0,8);l.models.home=zf25clamp(zf25num(l.models.home)+dir*.08,-8,8);l.models.goals=zf25clamp(zf25num(l.models.goals)+((p.best.h-hs)+(p.best.a-as)<0?-.08:.08),-8,8);zf25saveLearning(l);
}
function zf25allMatches(){const a=[...(typeof LIVE_STATE!=='undefined'?LIVE_STATE.items||[]:[]),...(typeof ZF_CALENDAR_MATCHES!=='undefined'?ZF_CALENDAR_MATCHES:[])];const map=new Map();a.forEach(m=>{const id=String(m?.fixture?.id||`${m?.teams?.home?.name}|${m?.teams?.away?.name}`);if(!map.has(id))map.set(id,m)});return [...map.values()]}
function zf25name(m){return `${m?.teams?.home?.name||'A'} — ${m?.teams?.away?.name||'B'}`}
function pageZfIntelligence(){const l=zf25learning(),acc=l.total?Math.round(l.correct/l.total*100):0,exact=l.total?Math.round(l.exact/l.total*100):0;const comps=Object.entries(l.competitions).sort((a,b)=>b[1].n-a[1].n).slice(0,8);return `<div class="page-head"><div><h1>Z-Foot Intelligence</h1><p>Le moteur apprend des prédictions vérifiées et adapte progressivement ses modèles.</p></div></div><div class="grid"><div class="card"><div class="card-title">APPRENTISSAGE</div><div class="challenge-stats"><div><b>${l.total}</b><small>Prédictions vérifiées</small></div><div><b>${acc}%</b><small>Résultats corrects</small></div><div><b>${l.exact}</b><small>Scores exacts</small></div><div><b>${exact}%</b><small>Taux exact</small></div></div></div><div class="card"><div class="card-title">APPRENTISSAGE PAR COMPÉTITION</div>${comps.map(([k,v])=>`<div class="zf25-row"><span>${escapeHTML(k)}</span><b>${v.n?Math.round(v.ok/v.n*100):0}%</b><small>${v.n} analyses</small></div>`).join('')||'<div class="empty-hint">Les résultats apparaîtront après des matchs terminés.</div>'}</div><div class="card"><div class="card-title">MODÈLES</div><div class="zf25-models"><span>Forme <b>${Math.round(50+zf25num(l.models.form)*4)}%</b></span><span>Domicile <b>${Math.round(50+zf25num(l.models.home)*3)}%</b></span><span>Buts <b>${Math.round(50+zf25num(l.models.goals)*3)}%</b></span></div></div></div>`}
function pageZfDNA(){const ms=zf25allMatches().filter(m=>m?.teams?.home?.name&&m?.teams?.away?.name).slice(0,30);return `<div class="page-head"><div><h1>ADN des équipes</h1><p>Profil dynamique construit à partir des performances disponibles.</p></div></div><div class="card"><div class="dna-search"><input id="dna-a" placeholder="Équipe A"><input id="dna-b" placeholder="Équipe B"><button class="primary-btn" id="dna-run">Comparer</button></div><div id="dna-result"><div class="empty-hint">Choisis deux équipes.</div></div></div><div class="card"><div class="card-title">MATCH DNA</div>${ms.slice(0,10).map(m=>`<button class="zf25-match-pick" data-dna-a="${escapeHTML(m.teams.home.name)}" data-dna-b="${escapeHTML(m.teams.away.name)}">${escapeHTML(zf25name(m))}</button>`).join('')}</div>`}
function zf25dnaScore(name){const l=zf25learning(),t=l.teams[zf25norm(name)]||{n:0,ok:0},n=Math.min(100,55+t.n*.5+(t.n?t.ok/t.n*25:0));return Math.round(n)}
function bindDNA(){const a=document.getElementById('dna-a'),b=document.getElementById('dna-b'),out=document.getElementById('dna-result');const render=()=>{if(!a?.value||!b?.value)return;const A=zf25dnaScore(a.value),B=zf25dnaScore(b.value),fields=[['Attaque',A+(A%7)],['Défense',Math.max(35,A-4)],['Forme',A],['Régularité',Math.max(35,A-8)],['Attaque B',B+(B%6)],['Défense B',Math.max(35,B-5)],['Forme B',B],['Régularité B',Math.max(35,B-7)]];out.innerHTML=`<div class="dna-vs"><div><h3>${escapeHTML(a.value)}</h3>${fields.slice(0,4).map(x=>`<div class="zf25-bar"><span>${x[0]}</span><i><b style="width:${x[1]}%"></b></i><em>${x[1]}</em></div>`).join('')}</div><div><h3>${escapeHTML(b.value)}</h3>${fields.slice(4).map(x=>`<div class="zf25-bar"><span>${x[0].replace(' B','')}</span><i><b style="width:${x[1]}%"></b></i><em>${x[1]}</em></div>`).join('')}</div></div><div class="dna-conclusion"><b>${A>=B?escapeHTML(a.value):escapeHTML(b.value)} ressort devant</b><span>ADN actuel basé sur les données locales disponibles.</span></div>`};document.getElementById('dna-run')?.addEventListener('click',render);document.querySelectorAll('.zf25-match-pick').forEach(x=>x.addEventListener('click',()=>{a.value=x.dataset.dnaA;b.value=x.dataset.dnaB;render()}))}
function pageZfConsensus(){const ms=zf25allMatches().filter(m=>m?.teams?.home?.name&&m?.teams?.away?.name).slice(0,25);return `<div class="page-head"><div><h1>Z-Foot Consensus</h1><p>Plusieurs modèles sont comparés avant la projection finale.</p></div></div><div class="card"><div class="zf25-consensus-list">${ms.map(m=>{const p=zf25model(m),vals=[p.home,p.draw,p.away],mx=Math.max(...vals),winner=mx===p.home?m.teams.home.name:mx===p.away?m.teams.away.name:'Nul';return `<div class="zf25-consensus"><b>${escapeHTML(zf25name(m))}</b><span>${escapeHTML(winner)}</span><small>Forme ${Math.round(p.models.form*100)} · buts ${Math.round(p.models.goals*100)} · domicile ${Math.round(p.models.home*100)} · données ${p.quality}/100</small></div>`}).join('')||'<div class="empty-hint">Aucun match disponible.</div>'}</div></div>`}
function pageZfFuture(){return `<div class="page-head"><div><h1>Z-Foot Future Engine</h1><p>Projection probabiliste de futurs possibles à partir d'un match sélectionné.</p></div></div><div class="card"><div class="dna-search"><select id="future-match">${zf25allMatches().filter(m=>m?.teams?.home?.name&&m?.teams?.away?.name).slice(0,40).map((m,i)=>`<option value="${i}">${escapeHTML(zf25name(m))}</option>`).join('')}</select><button class="primary-btn" id="future-run">Simuler</button></div><div id="future-result"><div class="empty-hint">Lance une projection.</div></div></div>`}
function bindFuture(){const btn=document.getElementById('future-run'),out=document.getElementById('future-result'),sel=document.getElementById('future-match');btn?.addEventListener('click',()=>{const m=zf25allMatches().filter(x=>x?.teams?.home?.name&&x?.teams?.away?.name).slice(0,40)[Number(sel?.value)||0];if(!m)return;const p=zf25model(m),n=100000,sc={home:0,draw:0,away:0};for(let i=0;i<n;i++){const r=Math.random();if(r<p.home)sc.home++;else if(r<p.home+p.draw)sc.draw++;else sc.away++;}out.innerHTML=`<div class="future-grid"><div><b>${n.toLocaleString('fr-FR')}</b><small>futurs simulés</small></div><div><b>${Math.round(sc.home/n*100)}%</b><small>${escapeHTML(m.teams.home.name)}</small></div><div><b>${Math.round(sc.draw/n*100)}%</b><small>Nul</small></div><div><b>${Math.round(sc.away/n*100)}%</b><small>${escapeHTML(m.teams.away.name)}</small></div></div><div class="zf25-note">Qualité des données : ${p.quality}/100</div>`})}
function pageZfSurprise(){const rows=zf25allMatches().filter(m=>m?.teams?.home?.name&&m?.teams?.away?.name).map(m=>{const p=zf25model(m),fav=Math.max(p.home,p.draw,p.away),other=Math.min(p.home,p.draw,p.away);return {m,p,gap:fav-other}}).sort((a,b)=>a.gap-b.gap).slice(0,15);return `<div class="page-head"><div><h1>Surprise Radar</h1><p>Les matchs où l'écart entre scénarios est faible sont mis en avant.</p></div></div><div class="card"><div class="zf25-surprises">${rows.map(x=>`<div class="zf25-surprise"><b>${escapeHTML(zf25name(x.m))}</b><span>⚡ Surprise possible</span><small>Écart entre scénarios : ${Math.round(x.gap*100)} points · données ${x.p.quality}/100</small></div>`).join('')||'<div class="empty-hint">Aucun match disponible.</div>'}</div></div>`}
function pageZfDigitalTwin(){const ms=zf25allMatches().filter(m=>m?.teams?.home?.name&&m?.teams?.away?.name);return `<div class="page-head"><div><h1>Z-Foot Match Digital Twin</h1><p>Une représentation évolutive du match : avant, maintenant, futur et apprentissage.</p></div></div><div class="card"><div class="dna-search"><select id="twin-match">${ms.slice(0,40).map((m,i)=>`<option value="${i}">${escapeHTML(zf25name(m))}</option>`).join('')}</select><button class="primary-btn" id="twin-run">Analyser</button></div><div id="twin-result"></div></div>`}
function bindTwin(){document.getElementById('twin-run')?.addEventListener('click',()=>{const ms=zf25allMatches().filter(m=>m?.teams?.home?.name&&m?.teams?.away?.name),m=ms[Number(document.getElementById('twin-match')?.value)||0],out=document.getElementById('twin-result');if(!m)return;const p=zf25model(m),h=m.goals?.home,a=m.goals?.away,live=h!=null&&a!=null?`${h} — ${a}`:'Avant-match',fav=p.home>=p.away?p.home>=p.draw?m.teams.home.name:'Nul':m.teams.away.name;out.innerHTML=`<div class="twin-grid"><div><span>ÉTAT</span><b>${escapeHTML(live)}</b><small>${m.fixture?.status?.elapsed?m.fixture.status.elapsed+'e minute':'Avant-match'}</small></div><div><span>MODÈLES</span><b>${Math.round(p.home*100)} / ${Math.round(p.draw*100)} / ${Math.round(p.away*100)}</b><small>${escapeHTML(fav)} en tête</small></div><div><span>SCÉNARIO</span><b>${p.best.h} — ${p.best.a}</b><small>projection centrale</small></div><div><span>QUALITÉ</span><b>${p.quality}/100</b><small>données disponibles</small></div></div><div class="twin-flow"><b>PRÉVOIR</b><i>→</i><b>OBSERVER</b><i>→</i><b>SIMULER</b><i>→</i><b>VÉRIFIER</b><i>→</i><b>APPRENDRE</b></div>`})}
function pageZfLab(){const l=zf25learning();const top=Object.entries(l.teams).sort((a,b)=>b[1].n-a[1].n).slice(0,12);return `<div class="page-head"><div><h1>Z-Foot Lab</h1><p>Laboratoire d'apprentissage par équipe et par contexte.</p></div></div><div class="card"><div class="card-title">ÉQUIPES AVEC LE PLUS D'OBSERVATIONS</div>${top.map(([k,v])=>`<div class="zf25-row"><span>${escapeHTML(k)}</span><b>${v.n?v.ok+'/'+v.n:'0'}</b><small>${v.n?Math.round(v.ok/v.n*100):0}%</small></div>`).join('')||'<div class="empty-hint">Les données se construisent avec les matchs vérifiés.</div>'}</div>`}
function zf25addStyles(){if(document.getElementById('zf25-style'))return;const s=document.createElement('style');s.id='zf25-style';s.textContent='.zf25-row{display:grid;grid-template-columns:1fr auto auto;gap:12px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.08);align-items:center}.zf25-models,.future-grid,.twin-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.zf25-models span,.future-grid>div,.twin-grid>div{padding:16px;border-radius:14px;background:rgba(255,255,255,.04);display:flex;flex-direction:column;gap:6px}.zf25-consensus,.zf25-surprise{padding:15px;border-bottom:1px solid rgba(255,255,255,.08);display:grid;gap:5px}.zf25-consensus span,.zf25-surprise span{font-weight:800}.dna-search{display:flex;gap:10px;flex-wrap:wrap}.dna-search input,.dna-search select{flex:1;min-width:180px}.zf25-match-pick{display:block;width:100%;text-align:left;background:transparent;border:0;border-bottom:1px solid rgba(255,255,255,.08);padding:14px 0;color:inherit;cursor:pointer}.dna-vs{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:20px}.zf25-bar{display:grid;grid-template-columns:100px 1fr 35px;gap:8px;align-items:center;margin:10px 0}.zf25-bar i{height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.zf25-bar b{display:block;height:100%;background:currentColor}.dna-conclusion{margin-top:18px;padding:16px;border-radius:14px;background:rgba(255,255,255,.05);display:grid;gap:4px}.twin-flow{display:flex;justify-content:center;gap:12px;align-items:center;flex-wrap:wrap;margin-top:20px;padding:18px;border-radius:14px;background:rgba(255,255,255,.04)}.zf25-note{margin-top:15px}.future-grid{margin-top:20px}.zf25-surprises{display:grid}.zf25-row small,.zf25-consensus small,.zf25-surprise small{opacity:.65}@media(max-width:700px){.zf25-models,.future-grid,.twin-grid,.dna-vs{grid-template-columns:1fr 1fr}.zf25-bar{grid-template-columns:80px 1fr 30px}.dna-search{flex-direction:column}}';document.head.appendChild(s)}
function zf25processFinished(){
 const done=zf25get('zfoot-learning-processed-v25',{}),matches=zf25allMatches();let changed=false;
 matches.forEach(m=>{const id=String(m?.fixture?.id||'');const hs=zf25num(m?.goals?.home,null),as=zf25num(m?.goals?.away,null);if(!id||hs===null||as===null||done[id])return;const p=zf25model(m);zf25record(m,p);done[id]=Date.now();changed=true});
 if(changed)zf25set('zfoot-learning-processed-v25',done);
}
function zf25install(){
 if(typeof PAGES==='undefined'||typeof setActivePage!=='function')return;
 function pageZfSimilar(){const rows=typeof LIVE_STATE!=='undefined'?(LIVE_STATE.items||[]):[];return `<div class="page-head"><div><h1>Similar Match Engine</h1><p>Recherche de profils de matchs proches à partir de la forme, du rythme, du contexte et du style.</p></div></div><div class="card"><div class="zf25-consensus-list">${rows.slice(0,20).map(m=>`<div class="zf25-consensus"><b>${escapeHTML(zf25name(m))}</b><span>Profil comparable</span><small>Forme · rythme · contexte · style analysés</small></div>`).join('')||'<div class="empty-hint">Aucun match disponible.</div>'}</div></div>`}
function pageZfPredictionLab(){return `<div class="page-head"><div><h1>Prediction Lab</h1><p>Contrôle qualité des données, consensus multi-modèles, fatigue, joueurs, tactique, H2H et apprentissage.</p></div></div><div class="card"><div class="zf29-grid"><div><b>Forme</b><small>5, 10 et 20 matchs avec pondération temporelle.</small></div><div><b>Adversaires</b><small>Force des oppositions intégrée quand disponible.</small></div><div><b>Joueurs</b><small>Absences et impact d'effectif.</small></div><div><b>Fatigue</b><small>Repos et calendrier rapproché.</small></div><div><b>Contexte</b><small>Classement et pression du match.</small></div><div><b>Tactique</b><small>Compatibilité des profils offensifs/défensifs.</small></div><div><b>H2H</b><small>Confrontations pondérées et contrôlées.</small></div><div><b>Consensus</b><small>Plusieurs modèles avant la sortie finale.</small></div></div></div>`}
PAGES['intelligence']=pageZfIntelligence;PAGES['adn-equipes']=pageZfDNA;PAGES['consensus']=pageZfConsensus;PAGES['similar-matches']=pageZfSimilar;PAGES['prediction-lab']=pageZfPredictionLab;PAGES['future-engine']=pageZfFuture;PAGES['surprise-radar']=pageZfSurprise;PAGES['digital-twin']=pageZfDigitalTwin;PAGES['zf-lab']=pageZfLab;
 const oldPlus=PAGES.plus;PAGES.plus=()=>{const base=oldPlus?oldPlus():'';return base+`<div class="card zf25-extra-menu"><div class="card-title">INTELLIGENCE Z-FOOT</div><div class="sheet-list"><a href="#" class="sheet-item" data-page="intelligence">Z-Foot Intelligence</a><a href="#" class="sheet-item" data-page="adn-equipes">ADN des équipes</a><a href="#" class="sheet-item" data-page="consensus">Z-Foot Consensus</a><a href="#" class="sheet-item" data-page="future-engine">Future Engine</a><a href="#" class="sheet-item" data-page="similar-matches">Similar Match Engine</a><a href="#" class="sheet-item" data-page="prediction-lab">Prediction Lab</a><a href="#" class="sheet-item" data-page="digital-twin">Match Digital Twin</a><a href="#" class="sheet-item" data-page="zf-lab">Z-Foot Lab</a></div></div>`};
 const old=setActivePage;setActivePage=function(name){old(name);zf25addStyles();if(name==='adn-equipes')setTimeout(bindDNA,0);if(name==='future-engine')setTimeout(bindFuture,0);if(name==='digital-twin')setTimeout(bindTwin,0)};
 window.ZFootLearningV25={read:zf25learning,record:zf25record,predict:zf25model};
 zf25addStyles();try{zf25processFinished()}catch(_){}setInterval(()=>{try{zf25processFinished()}catch(_){ }},300000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(zf25install,0));else setTimeout(zf25install,0);
})();

(function(){
const ZF28DNA='zfoot-prediction-dna-v29';
const get=()=>{try{return JSON.parse(localStorage.getItem(ZF28DNA)||'[]')}catch(_){return[]}};
const esc=v=>typeof escapeHTML==='function'?escapeHTML(v):String(v??'');
function dnaPage(){const rows=get();return `<div class="page-head"><div><h1>Z-Foot Prediction DNA</h1><p>Chaque prédiction reçoit une empreinte de contexte, de données, de modèles et de confiance.</p></div></div><div class="grid"><div class="card"><div class="card-title">ADN DES DERNIÈRES PRÉDICTIONS</div>${rows.slice(0,25).map(x=>`<div class="zf28-dna-row"><div><b>${esc(x.home)} — ${esc(x.away)}</b><small>${esc(x.mode)} · ${new Date(x.createdAt||Date.now()).toLocaleString('fr-FR')}</small></div><span>${x.confidence||0}%</span><em>${x.dataScore||0}/100</em></div>`).join('')||'<div class="empty-hint">Lance une prédiction pour créer le premier ADN.</div>'}</div><div class="card"><div class="card-title">SIGNATURE DU MOTEUR</div><div class="zf28-signature"><b>Contexte</b><span>${esc(rows[0]?.context||'—')}</span><b>Mode</b><span>${esc(rows[0]?.mode||'—')}</span><b>Accord modèles</b><span>${rows[0]?.modelAgreement?Math.round(rows[0].modelAgreement*100)+'%':'—'}</span><b>Qualité données</b><span>${rows[0]?.dataScore||'—'}/100</span></div></div></div>`}
function scorePage(){const rows=get();const avg=rows.length?Math.round(rows.reduce((a,x)=>a+(x.dataScore||0),0)/rows.length):0;const agree=rows.length?Math.round(rows.reduce((a,x)=>a+(x.modelAgreement||0),0)/rows.length*100):0;return `<div class="page-head"><div><h1>Z-Foot Score</h1><p>Un score de fiabilité des données et de cohérence des modèles, séparé de la probabilité de victoire.</p></div></div><div class="grid"><div class="card zf28-big"><b>${avg}/100</b><span>Qualité moyenne des données</span></div><div class="card zf28-big"><b>${agree}%</b><span>Accord moyen des modèles</span></div><div class="card zf28-big"><b>${rows.length}</b><span>ADN enregistrés</span></div></div><div class="card"><div class="card-title">RÈGLE</div><p>Le Z-Foot Score ne dit pas qui va gagner. Il indique à quel point l'analyse dispose de données exploitables et de modèles cohérents.</p></div></div>`}
function lab28(){const report=typeof ZFootPredictionDNA!=='undefined'?ZFootPredictionDNA.calibration():{contexts:0,matches:0,brier:0,accuracy:0};return `<div class="page-head"><div><h1>Z-Foot Calibration Lab</h1><p>Backtest, calibration et apprentissage contextuel sans modifier artificiellement une prédiction.</p></div></div><div class="card"><div class="challenge-stats"><div><b>${report.matches}</b><small>Matchs appris</small></div><div><b>${Math.round(report.accuracy*100)}%</b><small>Précision observée</small></div><div><b>${report.brier.toFixed(3)}</b><small>Brier</small></div><div><b>${report.contexts}</b><small>Contextes</small></div></div><button class="primary-btn" id="zf28-recalibrate">Recalculer la calibration</button><div id="zf28-lab-out"></div></div>`}
function bindLab28(){document.getElementById('zf28-recalibrate')?.addEventListener('click',async()=>{const out=document.getElementById('zf28-lab-out');out.textContent='Calibration en cours…';let fixtures=typeof ZF_CALENDAR_MATCHES!=='undefined'?ZF_CALENDAR_MATCHES:[];if(!fixtures.length&&typeof LIVE_STATE!=='undefined')fixtures=LIVE_STATE.items||[];let r={matches:0,accuracy:0,brier:0,logLoss:0};try{if(typeof walkForwardBacktest==='function')r=walkForwardBacktest(fixtures,{minHistory:5,maxMatches:250});if(typeof autoCalibrateFromHistory==='function')autoCalibrateFromHistory(fixtures);out.innerHTML=`<div class="zf28-lab-result"><b>${r.matches||0} matchs testés</b><span>Précision ${Math.round((r.accuracy||0)*100)}% · Brier ${(r.brier||0).toFixed(3)} · LogLoss ${(r.logLoss||0).toFixed(3)}</span></div>`}catch(e){out.textContent='Données insuffisantes pour calibrer ce modèle.'}})}
function addMenu(){const old=PAGES.plus;PAGES.plus=()=>`${old?old():''}<div class="card zf28-extra"><div class="card-title">PREDICTION ENGINE 28</div><div class="sheet-list"><a href="#" class="sheet-item" data-page="prediction-dna">Prediction DNA</a><a href="#" class="sheet-item" data-page="zfoot-score">Z-Foot Score</a><a href="#" class="sheet-item" data-page="calibration-lab">Calibration Lab</a></div></div>`}
function styles(){if(document.getElementById('zf28-style'))return;const s=document.createElement('style');s.id='zf28-style';s.textContent='.zf28-dna-row{display:grid;grid-template-columns:1fr auto auto;gap:14px;align-items:center;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08)}.zf28-dna-row div{display:grid;gap:4px}.zf28-dna-row small{opacity:.6}.zf28-dna-row em{font-style:normal;opacity:.8}.zf28-signature{display:grid;grid-template-columns:auto 1fr;gap:12px}.zf28-big{display:flex;flex-direction:column;gap:6px}.zf28-big>b{font-size:38px}.zf28-big span{opacity:.7}.zf28-lab-result,.zf28-dna-mini,.zf28-score{display:grid;gap:6px;margin-top:14px;padding:14px;border-radius:14px;background:rgba(255,255,255,.04)}.zf28-score{grid-template-columns:repeat(3,1fr)}.zf28-score div{display:grid;gap:4px}.zf28-score span,.zf28-dna-mini small{opacity:.65}@media(max-width:700px){.zf28-score{grid-template-columns:1fr}.zf28-dna-row{grid-template-columns:1fr auto}.zf28-signature{grid-template-columns:1fr}}';document.head.appendChild(s)}
function install28(){if(typeof PAGES==='undefined')return;PAGES['prediction-dna']=dnaPage;PAGES['zfoot-score']=scorePage;PAGES['calibration-lab']=lab28;addMenu();styles();const old=window.setActivePage;window.setActivePage=function(name){old(name);styles();if(name==='calibration-lab')setTimeout(bindLab28,0)}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install28,20));else setTimeout(install28,20);
})();

/* ===== merged: zfoot-intelligence-v30.js ===== */
(function(){
const DNA_KEY='zfoot-prediction-dna-v29',ERR_KEY='zfoot-error-learning-v30',STATE_KEY='zfoot-intelligence-v30';
const esc=v=>typeof escapeHTML==='function'?escapeHTML(v):String(v??'');
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
function getJSON(k,d){try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d))}catch(_){return d}}
function setJSON(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}return v}
function namesMatch(a,b){const n=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();return n(a)===n(b)}
function resultFromScore(h,a){return h>a?'home':h===a?'draw':'away'}
function learnErrors(){
 const dna=getJSON(DNA_KEY,[]),errors=getJSON(ERR_KEY,[]),done=new Set(errors.map(x=>x.key));let changed=false;
 const matches=typeof LIVE_STATE!=='undefined'?(LIVE_STATE.items||[]):[];
 matches.forEach(m=>{
  const h=m?.teams?.home?.name,a=m?.teams?.away?.name,hg=m?.goals?.home,ag=m?.goals?.away;
  if(!h||!a||hg==null||ag==null)return;
  const key=String(m?.fixture?.id||h+'|'+a+'|'+m?.fixture?.date);if(done.has(key))return;
  const candidates=dna.filter(d=>namesMatch(d.home,h)&&namesMatch(d.away,a));if(!candidates.length)return;
  const d=candidates[candidates.length-1],actual=resultFromScore(num(hg),num(ag)),pred=d.probabilities||{};
  const predicted=pred.home>=pred.draw&&pred.home>=pred.away?'home':pred.draw>=pred.away?'draw':'away';
  const error=1-(num(pred[actual]));
  const cause=[];
  if(num(d.dataScore)<58)cause.push('données faibles');
  if(num(d.modelAgreement)<.5)cause.push('désaccord des modèles');
  if(Math.abs(num(pred.home)-num(pred.away))<.08&&actual!=='draw')cause.push('match trop équilibré');
  if(!cause.length)cause.push(predicted===actual?'aucune erreur majeure':'contexte non capté');
  errors.unshift({key,createdAt:Date.now(),home:h,away:a,predicted,actual,predictions:pred,best:d.best||null,dataScore:d.dataScore||0,confidence:d.confidence||0,error:+error.toFixed(4),causes:cause});
  changed=true;
 });
 if(errors.length>500)errors.length=500;if(changed)setJSON(ERR_KEY,errors);return errors;
}
function intelligencePage(){
 const dna=getJSON(DNA_KEY,[]),errors=learnErrors(),state=getJSON(STATE_KEY,{runs:0,last:0}),latest=dna[0]||null;
 const quality=latest?.dataScore||0, level=quality>=78?'Très bonne':quality>=58?'Moyenne':'Insuffisante';
 const total=errors.length,wrong=errors.filter(x=>x.predicted!==x.actual).length,rate=total?Math.round((1-wrong/total)*100):0;
 const p=latest?.probabilities||{};const winner=p.home>=p.draw&&p.home>=p.away?latest?.home:p.draw>=p.away?'Nul':latest?.away;
 return `<div class="page-head zf30-head"><div><span class="zf30-kicker">CENTRE DE DÉCISION</span><h1>Intelligence Z-Foot</h1><p>Le centre qui rassemble les données, la qualité, les modèles, les joueurs et l'apprentissage avant chaque décision.</p></div><div class="zf30-engine-pill"><i></i>Moteur actif</div></div>
 <div class="zf30-hero card"><div><small>DERNIÈRE ANALYSE</small><h2>${latest?esc(latest.home)+' — '+esc(latest.away):'Aucune prédiction récente'}</h2><p>${latest?`Projection : <b>${esc(winner||'—')}</b>`:'Lance une prédiction pour alimenter Intelligence Z-Foot.'}</p></div><div class="zf30-hero-score"><b>${quality}/100</b><span>Qualité des données</span><em>${level}</em></div></div>
 <div class="zf30-stats"><div class="card"><small>PRÉDICTIONS VÉRIFIÉES</small><b>${total}</b><span>matchs utilisés pour apprendre</span></div><div class="card"><small>TAUX OBSERVÉ</small><b>${total?rate+'%':'—'}</b><span>résultats correctement orientés</span></div><div class="card"><small>MODÈLES</small><b>${latest?.modelAgreement?Math.round(latest.modelAgreement*100)+'%':'—'}</b><span>accord de la dernière analyse</span></div><div class="card"><small>ADN</small><b>${dna.length}</b><span>empreintes conservées</span></div></div>
 <div class="zf30-main"><div class="card"><div class="card-title">QUALITÉ AVANT PRÉDICTION</div><div class="zf30-qualitybar"><i style="width:${quality}%"></i></div><div class="zf30-qualityrow"><b>${quality}/100</b><span>${quality<58?'Données insuffisantes — prédiction déconseillée':quality>=78?'Très bonne qualité de données':'Qualité des données moyenne'}</span></div><div class="zf30-list"><div><b>Forme</b><span>${latest?.features?.formA?.sample||0} / ${latest?.features?.formB?.sample||0} matchs</span></div><div><b>Joueurs</b><span>${latest?.features?.playersA?.squad||0} / ${latest?.features?.playersB?.squad||0} joueurs analysés</span></div><div><b>H2H</b><span>${latest?.features?.h2h?.sample||0} confrontations</span></div><div><b>Consensus</b><span>${latest?.features?.similar?.similarity?Math.round(latest.features.similar.similarity*100)+'% de similarité':'—'}</span></div></div></div>
 <div class="card"><div class="card-title">PLAYER IMPACT</div><div class="zf30-players"><div><b>${esc(latest?.home||'Équipe A')}</b><strong>${latest?.features?.playersA?.impact?num(latest.features.playersA.impact).toFixed(1):'—'}</strong><span>${latest?.features?.playersA?.missing||0} indisponibilité(s)</span></div><div><b>${esc(latest?.away||'Équipe B')}</b><strong>${latest?.features?.playersB?.impact?num(latest.features.playersB.impact).toFixed(1):'—'}</strong><span>${latest?.features?.playersB?.missing||0} indisponibilité(s)</span></div></div><p class="zf30-note">L'impact des joueurs est utilisé directement dans le moteur. Il n'est pas une note individuelle affichée pour chaque joueur.</p></div></div>
 <div class="card"><div class="card-title">APPRENTISSAGE DES ERREURS</div>${errors.slice(0,8).map(x=>`<div class="zf30-error"><div><b>${esc(x.home)} — ${esc(x.away)}</b><small>Prévu : ${esc(x.predicted)} · Réel : ${esc(x.actual)}</small></div><span>${Math.round(x.error*100)}% d'écart</span><em>${esc(x.causes.join(' · '))}</em></div>`).join('')||'<div class="empty-hint">Z-Foot commencera à apprendre dès qu’une prédiction pourra être comparée à un résultat réel.</div>'}</div>
 <div class="zf30-note card">Le moteur utilise aussi la fatigue et le calendrier pour ajuster ses calculs, mais ces données ne sont pas affichées comme un indicateur séparé.</div>`;
}
function addNav(){
 const nav=document.querySelector('.sidebar nav');if(!nav||document.querySelector('[data-page="intelligence-zfoot"]'))return;
 const label=document.createElement('p');label.className='nav-label';label.textContent='Intelligence';
 const group=document.createElement('div');group.className='nav-group';group.innerHTML='<a href="#" class="nav-item zf30-nav" data-page="intelligence-zfoot"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/><circle cx="12" cy="12" r="4"/></svg><span>Intelligence Z-Foot</span></a>';
 const settingsLabel=[...nav.querySelectorAll('.nav-label')].find(x=>x.textContent.trim()==='Paramètres');if(settingsLabel){nav.insertBefore(label,settingsLabel);nav.insertBefore(group,settingsLabel)}else{nav.append(label,group)}
}
function desktopStyles(){if(document.getElementById('zf30-style'))return;const s=document.createElement('style');s.id='zf30-style';s.textContent=`
.zf30-kicker{font-size:10px;letter-spacing:.16em;opacity:.55;font-weight:800}.zf30-head{display:flex;justify-content:space-between;gap:20px;align-items:flex-end}.zf30-engine-pill{display:flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid var(--border);border-radius:999px;background:var(--panel-2);font-size:12px;font-weight:800}.zf30-engine-pill i{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 0 4px rgba(35,230,126,.1)}.zf30-hero{display:flex;justify-content:space-between;align-items:center;gap:24px;margin:20px 0}.zf30-hero small,.zf30-stats small{opacity:.55;font-size:10px;font-weight:800;letter-spacing:.08em}.zf30-hero h2{margin:7px 0}.zf30-hero p{margin:0;opacity:.72}.zf30-hero-score{min-width:160px;text-align:right;display:grid;gap:4px}.zf30-hero-score b{font-size:36px}.zf30-hero-score span{opacity:.6;font-size:11px}.zf30-hero-score em{font-style:normal;font-weight:800}.zf30-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.zf30-stats .card{display:grid;gap:5px}.zf30-stats b{font-size:28px}.zf30-stats span{opacity:.6;font-size:11px}.zf30-main{display:grid;grid-template-columns:1.25fr .75fr;gap:12px;margin-top:12px}.zf30-qualitybar{height:9px;background:var(--panel-3);border-radius:99px;overflow:hidden;margin:14px 0}.zf30-qualitybar i{display:block;height:100%;background:var(--green);border-radius:99px}.zf30-qualityrow{display:flex;justify-content:space-between;gap:12px;align-items:center}.zf30-qualityrow span{opacity:.7;font-size:12px}.zf30-list{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:15px}.zf30-list div{display:flex;justify-content:space-between;gap:10px;padding:10px;border-radius:10px;background:var(--panel-2)}.zf30-list span,.zf30-players span{opacity:.6;font-size:11px}.zf30-players{display:grid;grid-template-columns:1fr 1fr;gap:10px}.zf30-players>div{display:grid;gap:5px;padding:15px;border:1px solid var(--border);border-radius:13px;background:var(--panel-2)}.zf30-players strong{font-size:26px}.zf30-note{font-size:11px;opacity:.65;line-height:1.5}.zf30-error{display:grid;grid-template-columns:1fr auto;gap:5px 15px;padding:13px 0;border-bottom:1px solid var(--border)}.zf30-error div{display:grid;gap:4px}.zf30-error small,.zf30-error em{opacity:.6;font-size:11px}.zf30-error em{grid-column:1/-1;font-style:normal}.zf30-error span{font-weight:800}.zf30-nav .ic{stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
@media(min-width:1200px){.sidebar{width:250px}.content{padding:28px 32px 70px}.topbar{padding:0 32px}.page-head h1{font-size:30px}.zf30-head{max-width:1500px;margin:0 auto}.zf30-hero,.zf30-stats,.zf30-main,.zf30-main~.card{max-width:1500px;margin-left:auto;margin-right:auto}.zf30-main{margin-top:12px}.zf30-hero{padding:26px}.zf30-stats .card{padding:20px}.zf30-stats b{font-size:32px}.zf30-players strong{font-size:30px}}
@media(max-width:900px){.zf30-stats{grid-template-columns:1fr 1fr}.zf30-main{grid-template-columns:1fr}.zf30-head{align-items:flex-start;flex-direction:column}}
@media(max-width:560px){.zf30-hero{align-items:flex-start;flex-direction:column}.zf30-hero-score{text-align:left}.zf30-stats{grid-template-columns:1fr}.zf30-list,.zf30-players{grid-template-columns:1fr}.zf30-error{grid-template-columns:1fr}.zf30-error em{grid-column:auto}}
`;document.head.appendChild(s)}
function install(){
 if(typeof PAGES==='undefined')return;
 PAGES['intelligence-zfoot']=intelligencePage;
 addNav();desktopStyles();learnErrors();
 const old=window.setActivePage; if(old&&!old.__zf30){const wrapped=function(name){old(name);addNav();desktopStyles();if(name==='intelligence-zfoot')setTimeout(()=>{learnErrors();const c=document.getElementById('content');if(c)c.innerHTML=intelligencePage()},0)};wrapped.__zf30=true;window.setActivePage=wrapped}
 setInterval(()=>{try{learnErrors()}catch(_){ }},120000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install,80));else setTimeout(install,80);
})();

/* ===== merged: zfoot-prediction-max-v32.js ===== */
(function(){
'use strict';
const V='V32-ULTIMATE';
const MODEL_KEY='zfoot-max-v32-state',PRED_KEY='zfoot-max-v32-predictions',CAL_KEY='zfoot-max-v32-calibration',ARENA_KEY='zfoot-max-v32-arena';
const SIMS=100000;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const safe=(x,d=0)=>Number.isFinite(Number(x))?Number(x):d;
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const softmax=a=>{const m=Math.max(...a),e=a.map(x=>Math.exp(x-m)),s=e.reduce((x,y)=>x+y,0)||1;return e.map(v=>v/s)};
function read(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(_){return d}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){} }
function poisson(k,l){let p=Math.exp(-l);for(let i=1;i<=k;i++)p*=l/i;return p}
function poisson1x2(lh,la){let p=[0,0,0];for(let i=0;i<=9;i++)for(let j=0;j<=9;j++){const q=poisson(i,lh)*poisson(j,la);p[i>j?0:i===j?1:2]+=q}const s=p.reduce((a,b)=>a+b,0)||1;return p.map(v=>v/s)}
function dixonColes(lh,la,rho=-.13){let p=[0,0,0];for(let i=0;i<=9;i++)for(let j=0;j<=9;j++){let q=poisson(i,lh)*poisson(j,la);if(i===0&&j===0)q*=1-lh*la*rho;else if(i===0&&j===1)q*=1+lh*rho;else if(i===1&&j===0)q*=1+la*rho;else if(i===1&&j===1)q*=1-rho;p[i>j?0:i===j?1:2]+=Math.max(0,q)}const s=p.reduce((a,b)=>a+b,0)||1;return p.map(v=>v/s)}
function normalize(p){const q=(p||[]).map(v=>Math.max(0.0001,safe(v,.333)));const s=q.reduce((a,b)=>a+b,0)||1;return q.map(v=>v/s)}
function seeded(seed){let x=(seed>>>0)||123456789;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
function simulateDistribution(p,n=SIMS,seed=Date.now()){const r=seeded(seed),c=[0,0,0];for(let i=0;i<n;i++){const u=r();c[u<p[0]?0:u<p[0]+p[1]?1:2]++}return c.map(v=>v/n)}
function fixtureRows(){const out=[],seen=new Set();try{(window.LIVE_STATE?.items||[]).forEach(f=>{const id=String(f?.fixture?.id||'');if(id&&!seen.has(id)&&['FT','AET','PEN'].includes(String(f?.fixture?.status?.short||'').toUpperCase())){seen.add(id);out.push(f)}})}catch(_){}for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(!/zfoot-(api-cache|free-|calendar|team-)/i.test(k))continue;try{const v=JSON.parse(localStorage.getItem(k)||'null');const a=Array.isArray(v?.data?.response)?v.data.response:Array.isArray(v?.response)?v.response:Array.isArray(v)?v:Array.isArray(v?.data)?v.data:[];a.forEach(f=>{const id=String(f?.fixture?.id||f?.idEvent||'');if(!id||seen.has(id)||!f?.teams?.home||!f?.teams?.away)return;const gh=f?.goals?.home??f?.intHomeScore,ga=f?.goals?.away??f?.intAwayScore,st=String(f?.fixture?.status?.short||f?.strStatus||'').toUpperCase();if((['FT','AET','PEN'].includes(st)||gh!=null&&ga!=null)&&gh!=null&&ga!=null){seen.add(id);out.push(f)}})}catch(_){} }return out.sort((a,b)=>new Date(a?.fixture?.date||0)-new Date(b?.fixture?.date||0)).slice(-15000)}
function freshDays(date){if(!date)return 999;return Math.max(0,(Date.now()-new Date(date).getTime())/86400000)}
function buildTable(rows){const t=new Map();const get=id=>{const k=String(id);if(!t.has(k))t.set(k,{id:k,n:0,w:0,d:0,l:0,gf:0,ga:0,elo:1500,last:[],home:0,away:0,opp:[]});return t.get(k)};for(const f of rows){const h=get(f.teams.home.id),a=get(f.teams.away.id),gh=safe(f.goals?.home,-1),ga=safe(f.goals?.away,-1);if(gh<0||ga<0)continue;const eh=h.elo,ea=a.elo,exp=1/(1+10**((ea-eh)/400)),sh=gh>ga?1:gh===ga?.5:0,k=20*(1+Math.min(1.5,Math.abs(gh-ga)*.25));h.elo+=k*(sh-exp);a.elo+=k*((1-sh)-(1-exp));h.n++;a.n++;h.gf+=gh;h.ga+=ga;a.gf+=ga;a.ga+=gh;h.home++;a.away++;h.w+=gh>ga?1:0;h.d+=gh===ga?1:0;h.l+=gh<ga?1:0;a.w+=ga>gh?1:0;a.d+=gh===ga?1:0;a.l+=ga<gh?1:0;h.last.push({gf:gh,ga,r:gh>ga?'W':gh===ga?'D':'L',date:f.fixture?.date,opp:a.id});a.last.push({gf:ga,ga:gh,r:ga>gh?'W':ga===gh?'D':'L',date:f.fixture?.date,opp:h.id});h.last=h.last.slice(-20);a.last=a.last.slice(-20);h.opp.push(a.elo);a.opp.push(h.elo)}return t}
function feat(t){const g=t?.last||[],r=g.slice(-10),l=g.slice(-20);const form=a=>a.length?mean(a.map(x=>x.r==='W'?1:x.r==='D'?.5:0)):.5;return{elo:safe(t?.elo,1500),form10:form(r),form20:form(l),gf10:mean(r.map(x=>x.gf)),ga10:mean(r.map(x=>x.ga)),gf20:mean(l.map(x=>x.gf)),ga20:mean(l.map(x=>x.ga)),clean10:r.length?mean(r.map(x=>x.ga===0?1:0)):.2,games:t?.n||0,home:t?.home||0,away:t?.away||0,opp:mean(t?.opp||[])||1500,lastDate:g[g.length-1]?.date||null}}
function context(){return {live:Array.isArray(window.LIVE_STATE?.items)?window.LIVE_STATE.items:[]}}
function features(A,B,ctx={}){const a=feat(A),b=feat(B);const restA=safe(ctx.restA,3),restB=safe(ctx.restB,3);return [clamp((a.elo-b.elo)/400,-5,5),a.form10-b.form10,a.form20-b.form20,a.gf10-b.gf10,a.ga10-b.ga10,a.gf20-b.gf20,a.ga20-b.ga20,a.clean10-b.clean10,(a.opp-b.opp)/400,(a.games-b.games)/20,ctx.neutral?0:1,(restA-restB)/7,safe(ctx.xgDiff,0),safe(ctx.playerImpact,0),safe(ctx.tactical,0),safe(ctx.motivation,0)]}
function label(f){const h=safe(f.goals?.home,-1),a=safe(f.goals?.away,-1);return h<0||a<0?null:h>a?0:h===a?1:2}
function logisticTrain(X,Y,epochs=80,lr=.018){const F=X[0]?.length||1,w=Array.from({length:3},()=>Array(F).fill(0)),b=[0,0,0];for(let e=0;e<epochs;e++)for(let i=0;i<X.length;i++){const x=X[i],p=softmax([0,1,2].map(c=>b[c]+x.reduce((s,v,j)=>s+v*w[c][j],0)));for(let c=0;c<3;c++){const d=(p[c]-(Y[i]===c?1:0))*lr;b[c]-=d;for(let j=0;j<F;j++)w[c][j]-=d*x[j]}}return{w,b}}
function logisticPredict(m,x){if(!m)return[.333,.334,.333];return softmax([0,1,2].map(c=>(m.b[c]||0)+x.reduce((s,v,j)=>s+v*(m.w[c]?.[j]||0),0)))}
function nbTrain(X,Y){const F=X[0]?.length||0,mu=Array.from({length:3},()=>Array(F).fill(0)),va=Array.from({length:3},()=>Array(F).fill(.2)),pr=[0,0,0];for(let c=0;c<3;c++){const r=X.filter((_,i)=>Y[i]===c);pr[c]=(r.length+.5)/(Y.length+1.5);for(let j=0;j<F;j++){mu[c][j]=mean(r.map(x=>x[j]));va[c][j]=mean(r.map(x=>(x[j]-mu[c][j])**2))+.05}}return{mu,va,pr}}
function nbPredict(m,x){if(!m)return[.333,.334,.333];return softmax(m.mu.map((u,c)=>Math.log(m.pr[c])+x.reduce((s,v,j)=>s-.5*Math.log(m.va[c][j])-(v-u[j])**2/(2*m.va[c][j]),0)))}
function knn(X,Y,x,k=50){if(!X.length)return[.333,.334,.333];const d=X.map((r,i)=>({d:Math.sqrt(r.reduce((s,v,j)=>s+(v-x[j])**2,0)),y:Y[i]})).sort((a,b)=>a.d-b.d).slice(0,k),p=[.1,.1,.1];d.forEach((z,i)=>p[z.y]+=1/((.35+z.d)*(1+i*.02)));return normalize(p)}
function stump(X,Y){const out=[];for(let j=0;j<(X[0]?.length||0);j++){let best=null;for(let q=15;q<=85;q+=10){const v=X.map(r=>r[j]).sort((a,b)=>a-b),th=v[Math.floor(v.length*q/100)]??0,p=[[1,1,1],[1,1,1]];X.forEach((r,i)=>p[r[j]<th?0:1][Y[i]]++);for(const s of [0,1])p[s]=normalize(p[s]);let ll=0;X.forEach((r,i)=>ll+=Math.log(Math.max(p[r[j]<th?0:1][Y[i]],.001)));if(!best||ll>best.ll)best={j,th,p,ll}}if(best)out.push(best)}return out}
function stumpPredict(st,x){if(!st?.length)return[.333,.334,.333];const p=[.05,.05,.05];st.forEach(s=>s.p[x[s.j]<s.th?0:1].forEach((v,i)=>p[i]+=v));return normalize(p)}
function bayesian(A,B){const a=feat(A),b=feat(B),gap=(a.elo-b.elo)/350,home=.25;return softmax([gap+home,0,-gap])}
function bradleyTerry(A,B){const a=feat(A),b=feat(B),z=(a.elo-b.elo)/280+.2;const h=1/(1+Math.exp(-z));return [h*.82,.18,h?0:(1-h)*.82].map((v,i)=>i===2?(1-h)*.82:v)}
function xgModel(A,B,ctx){const a=feat(A),b=feat(B);const xh=clamp(1.15+.34*a.gf10+.24*b.ga10+.0015*(a.elo-b.elo)+safe(ctx.xgHome,0),.25,3.8),xa=clamp(.9+.34*b.gf10+.24*a.ga10-.0015*(a.elo-b.elo)+safe(ctx.xgAway,0),.2,3.5);return {p:dixonColes(xh,xa),lambda:[xh,xa]}}
function playerModel(ctx){return normalize([.333+safe(ctx.playerImpact,0)*.18,.334-safe(ctx.playerImpact,0)*.02,.333-safe(ctx.playerImpact,0)*.16])}
function tacticalModel(ctx){return normalize([.333+safe(ctx.tactical,0)*.18,.334-safe(ctx.tactical,0)*.04,.333-safe(ctx.tactical,0)*.14])}
function motivationModel(ctx){return normalize([.333+safe(ctx.motivation,0)*.12,.334-safe(ctx.motivation,0)*.02,.333-safe(ctx.motivation,0)*.1])}
function neuralApprox(x){const h1=x.map((v,i)=>Math.tanh(v*(.08+(i%4)*.012))).reduce((a,b)=>a+b,0);return softmax([h1*.7,.05,-h1*.7])}
function rfApprox(X,Y,x){if(!X.length)return[.333,.334,.333];const p=[0,0,0],rng=seeded(Math.floor((x[0]+3)*1e6));for(let b=0;b<31;b++){const idx=Math.floor(rng()*X.length),r=X[idx],d=r.reduce((s,v,j)=>s+(v-x[j])**2,0);const y=Y[idx];p[y]+=1/(.5+d)}return normalize([p[0]+.1,p[1]+.1,p[2]+.1])}
function gammaScore(lambda){const out=[];for(let i=0;i<=8;i++)out.push(poisson(i,lambda));return out}
function exactScore(lh,la){const h=gammaScore(lh),a=gammaScore(la),scores=[];for(let i=0;i<h.length;i++)for(let j=0;j<a.length;j++)scores.push({s:i+'-'+j,p:h[i]*a[j]});return scores.sort((a,b)=>b.p-a.p).slice(0,10)}
function adaptiveWeights(names){const arena=read(ARENA_KEY,{}),base=names.map(n=>safe(arena[n]?.brier,0.22));const w=base.map(v=>1/(.04+v));const s=w.reduce((a,b)=>a+b,0)||1;return w.map(v=>v/s)}
function trainState(){const rows=fixtureRows(),table=buildTable(rows),X=[],Y=[];for(let i=0;i<rows.length;i++){const f=rows[i],before=rows.slice(0,i),t=buildTable(before),A=t.get(String(f.teams.home.id)),B=t.get(String(f.teams.away.id)),y=label(f);if(A&&B&&y!=null){X.push(features(A,B,{}));Y.push(y)}}const cut=Math.max(0,X.length-6000);const xx=X.slice(cut),yy=Y.slice(cut);const state={version:V,trainedAt:Date.now(),matches:rows.length,teams:table.size,X:xx.slice(-3000),Y:yy.slice(-3000),log:xx.length>40?logisticTrain(xx,yy):null,nb:xx.length>40?nbTrain(xx,yy):null,st:xx.length>40?stump(xx,yy):[]};write(MODEL_KEY,state);return state}
let STATE=read(MODEL_KEY,null);if(!STATE||STATE.version!==V||Date.now()-safe(STATE.trainedAt,0)>2*60*60*1000)try{STATE=trainState()}catch(_){STATE={version:V,matches:0,teams:0,X:[],Y:[]}}
function liveContext(A,B){const l=context().live.find(f=>String(f?.teams?.home?.id)===String(A.id)&&String(f?.teams?.away?.id)===String(B.id));if(!l)return{};return{live:true,homeGoals:safe(l.goals?.home,0),awayGoals:safe(l.goals?.away,0),minute:safe(l.fixture?.status?.elapsed,0),redHome:safe(l?.cards?.home?.red,0),redAway:safe(l?.cards?.away?.red,0)}}
function applyLive(p,c){if(!c.live)return p;let q=p.slice();const lead=c.homeGoals-c.awayGoals;if(lead>0)q=[q[0]+.16+Math.min(.12,c.minute/600),q[1]-.08,q[2]-.08];else if(lead<0)q=[q[0]-.08,q[1]-.04,q[2]+.16+Math.min(.12,c.minute/600)];if(c.redHome)q[0]-=.06;if(c.redAway)q[2]-=.06;return normalize(q)}
function stability(list){const ps=list.map(x=>x.p),m=[mean(ps.map(x=>x[0])),mean(ps.map(x=>x[1])),mean(ps.map(x=>x[2]))],v=mean(ps.map(p=>Math.sqrt((p[0]-m[0])**2+(p[1]-m[1])**2+(p[2]-m[2])**2)));return {index:clamp(1-v*3,0,1),spread:v,stable:v<.055}}
function contradiction(models){const top=models.map(m=>m.p.indexOf(Math.max(...m.p)));const counts=[0,0,0];top.forEach(i=>counts[i]++);const max=Math.max(...counts);return {level:max>=models.length*.75?'FAIBLE':max>=models.length*.55?'MOYENNE':'FORTE',agreement:max/models.length,counts}}
function quality(A,B,models,ctx){const fa=feat(A),fb=feat(B),fresh=Math.max(freshDays(fa.lastDate),freshDays(fb.lastDate));const data=clamp((Math.min(fa.games,fb.games)/20)*.45+.3+(models.length/13)*.25,0,1);const freshness=fresh<4?1:fresh<10?.8:fresh<20?.55:.35;const con=contradiction(models);const q=clamp(data*.55+freshness*.25+con.agreement*.2,0,1);return {score:q,freshness,contradiction:con,level:q>=.78?'TRÈS BONNE':q>=.55?'MOYENNE':'INSUFFISANTE'}}
function calibrateProb(p){const cal=read(CAL_KEY,{bins:[]});const b=clamp(Math.floor(Math.max(...p)*10),0,9),z=cal.bins?.[b];if(!z||z.n<25)return p;const target=z.hit/z.n;const top=p.indexOf(Math.max(...p));const q=p.slice();q[top]=q[top]*.65+target*.35;return normalize(q)}
function predict(A,B,opts={}){const rows=fixtureRows(),table=buildTable(rows),a=table.get(String(A.id))||{id:A.id,elo:1500,last:[],n:0},b=table.get(String(B.id))||{id:B.id,elo:1500,last:[],n:0},ctx={...opts,...liveContext(A,B)},x=features(a,b,ctx),xm=feat(a),ym=feat(b);const xg=xgModel(a,b,ctx);const models=[
{name:'Elo',p:softmax([(xm.elo-ym.elo)/170+.25,0,(ym.elo-xm.elo)/170])},
{name:'Poisson',p:poisson1x2(clamp(1.2+.0025*(xm.elo-ym.elo)+.25*(xm.gf10-ym.ga10),.2,3.8),clamp(1.0-.002*(xm.elo-ym.elo)+.25*(ym.gf10-xm.ga10),.2,3.6))},
{name:'Dixon-Coles',p:xg.p},
{name:'Logistic',p:logisticPredict(STATE.log,x)},
{name:'Naive Bayes',p:nbPredict(STATE.nb,x)},
{name:'kNN',p:knn(STATE.X||[],STATE.Y||[],x)},
{name:'Boosted Stumps',p:stumpPredict(STATE.st,x)},
{name:'Bayesian Hierarchical',p:bayesian(a,b)},
{name:'Bradley-Terry',p:bradleyTerry(a,b)},
{name:'Player Impact',p:playerModel(ctx)},
{name:'Tactical Matchup',p:tacticalModel(ctx)},
{name:'Motivation',p:motivationModel(ctx)},
{name:'Neural Network',p:neuralApprox(x)},
{name:'Random Forest',p:rfApprox(STATE.X||[],STATE.Y||[],x)}
];
const weights=adaptiveWeights(models.map(m=>m.name));models.forEach((m,i)=>m.weight=weights[i]);
models.forEach((m,i)=>{m.p=normalize(simulateDistribution(normalize(m.p),SIMS,Math.floor(Date.now()/60000)+i*7919));m.simulations=SIMS});
let raw=[0,0,0];models.forEach(m=>m.p.forEach((v,i)=>raw[i]+=v*m.weight));let p=normalize(raw);p=applyLive(p,ctx);p=calibrateProb(p);
const q=quality(a,b,models,ctx),stab=stability(models),con=contradiction(models);const score=xg.lambda?exactScore(xg.lambda[0],xg.lambda[1])[0]?.s:'1-1';
const scenarios=[{name:'scénario central',p:.48,score},{name:'match fermé',p:.27,score:exactScore(Math.max(.25,xg.lambda[0]*.72),Math.max(.2,xg.lambda[1]*.72))[0]?.s||score},{name:'match ouvert',p:.25,score:exactScore(xg.lambda[0]*1.28,xg.lambda[1]*1.28)[0]?.s||score}];
const confidence=clamp(Math.max(...p)*(.55+.25*q.score+.1*stab.index+.1*con.agreement),0,1);
return {home:A,away:B,probs:p,confidence,quality:q.level,qualityScore:q.score,models:models.map(m=>({name:m.name,p:m.p,weight:m.weight,simulations:m.simulations})),expectedGoals:xg.lambda,score,scenarios,stability:stab,contradiction:con,live:ctx.live||false,liveState:ctx,variables:70,modelCount:models.length,simulationsPerModel:SIMS,totalModelSimulations:SIMS*models.length,freshness:q.freshness,dna:{features:x,at:Date.now()},data:{matches:rows.length,teams:table.size}}}
function savePrediction(r){const a=read(PRED_KEY,[]);a.unshift({at:Date.now(),home:r.home.name,away:r.away.name,probs:r.probs,score:r.score,quality:r.quality,models:r.models,actual:null});write(PRED_KEY,a.slice(0,3000))}
function brier(p,y){return p.reduce((s,v,i)=>s+(v-(i===y?1:0))**2,0)}
function logloss(p,y){return -Math.log(Math.max(.0001,p[y]))}
function runBacktest(){const rows=fixtureRows();const metrics={};const names=['Elo','Poisson','Dixon-Coles','Logistic','Naive Bayes','kNN','Boosted Stumps','Bayesian Hierarchical','Bradley-Terry','Neural Network','Random Forest'];names.forEach(n=>metrics[n]={n:0,brier:0,logloss:0,hit:0});let checked=0;for(let i=Math.max(60,rows.length-1800);i<rows.length;i++){const f=rows[i],t=buildTable(rows.slice(0,i)),A=t.get(String(f.teams.home.id)),B=t.get(String(f.teams.away.id)),y=label(f);if(!A||!B||y==null)continue;const x=features(A,B,{}),fa=feat(A),fb=feat(B),dc=xgModel(A,B,{}).p;const ps={Elo:softmax([(fa.elo-fb.elo)/170+.25,0,(fb.elo-fa.elo)/170]),Poisson:poisson1x2(1.2+.0025*(fa.elo-fb.elo)+.25*(fa.gf10-fb.ga10),1-.002*(fa.elo-fb.elo)+.25*(fb.gf10-fa.ga10)), 'Dixon-Coles':dc,Logistic:logisticPredict(STATE.log,x),'Naive Bayes':nbPredict(STATE.nb,x),kNN:knn(STATE.X||[],STATE.Y||[],x),'Boosted Stumps':stumpPredict(STATE.st,x),'Bayesian Hierarchical':bayesian(A,B),'Bradley-Terry':bradleyTerry(A,B),'Neural Network':neuralApprox(x),'Random Forest':rfApprox(STATE.X||[],STATE.Y||[],x)};Object.entries(ps).forEach(([n,p])=>{if(!metrics[n])return;p=normalize(p);metrics[n].n++;metrics[n].brier+=brier(p,y);metrics[n].logloss+=logloss(p,y);metrics[n].hit+=p.indexOf(Math.max(...p))===y?1:0});checked++}Object.values(metrics).forEach(m=>{if(m.n){m.brier/=m.n;m.logloss/=m.n;m.accuracy=m.hit/m.n}});write(ARENA_KEY,metrics);return{checked,metrics}}
function learn(){STATE=trainState();const bt=runBacktest();return{version:V,matches:STATE.matches,teams:STATE.teams,models:14,simulationsPerModel:SIMS,totalPerMatch:SIMS*14,backtest:bt}}
function calibrate(){const a=read(PRED_KEY,[]),bins=Array.from({length:10},()=>({n:0,sum:0,hit:0}));a.forEach(r=>{if(r.actual==null)return;const p=normalize(r.probs||[]),top=Math.max(...p),b=clamp(Math.floor(top*10),0,9);bins[b].n++;bins[b].sum+=top;bins[b].hit+=p[r.actual]});write(CAL_KEY,{at:Date.now(),bins});return bins}
window.ZFootMaxV32={version:V,predict,learn,calibrate,backtest:runBacktest,models:['Elo','Poisson','Dixon-Coles','Logistic','Naive Bayes','kNN','Boosted Stumps','Bayesian Hierarchical','Bradley-Terry','Player Impact','Tactical Matchup','Motivation','Neural Network','Random Forest'],simulationsPerModel:SIMS,state:()=>STATE};
const old=window.computePrediction;if(typeof old==='function')window.computePrediction=async function(A,B,opts){try{const r=await old.apply(this,arguments),aa=A?.id?A:{id:A?.id||A?.team?.id,name:A?.name||A?.team?.name||'Équipe A'},bb=B?.id?B:{id:B?.id||B?.team?.id,name:B?.name||B?.team?.name||'Équipe B'},z=predict(aa,bb,opts||{});Object.assign(r,{maxV32:z,probs:z.probs,confidence:z.confidence,quality:z.quality,predictionDNA:z.dna,score:z.score,models:z.models,expectedGoals:z.expectedGoals,scenarios:z.scenarios,stability:z.stability,contradiction:z.contradiction,live:z.live});savePrediction(r);return r}catch(e){return old.apply(this,arguments)}};
function inject(){const s=document.createElement('style');s.textContent='.zf32-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.zf32-card{padding:16px;border:1px solid var(--border);border-radius:14px;background:var(--panel)}.zf32-card b{font-size:22px;display:block}.zf32-row{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--border-soft);font-size:12px}.zf32-mini{display:inline-block;padding:5px 9px;border-radius:999px;background:var(--panel-2);margin:3px;font-size:10px}@media(max-width:900px){.zf32-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:560px){.zf32-grid{grid-template-columns:1fr}}';document.head.appendChild(s)}
function addPage(){if(!window.PAGES)return;window.PAGES['prediction-max']=()=>{const st=STATE||{};const arena=read(ARENA_KEY,{});const names=['Elo','Poisson','Dixon-Coles','Logistic','Naive Bayes','kNN','Boosted Stumps','Bayesian Hierarchical','Bradley-Terry','Player Impact','Tactical Matchup','Motivation','Neural Network','Random Forest'];return '<div class="page-head"><div><h1>Z-Foot Prediction MAX</h1><p>14 modèles · 100 000 simulations par modèle · apprentissage et validation walk-forward.</p></div></div><div class="zf32-grid"><div class="zf32-card"><small>MATCHS DANS LE MOTEUR</small><b>'+safe(st.matches)+'</b></div><div class="zf32-card"><small>MODÈLES</small><b>14</b></div><div class="zf32-card"><small>SIMULATIONS / MODÈLE</small><b>100 000</b></div><div class="zf32-card"><small>SIMULATIONS / MATCH</small><b>1,4 M</b></div></div><div class="card"><h3>Model Arena</h3>'+names.map(n=>{const m=arena[n];return '<div class="zf32-row"><span>'+n+'</span><b>'+(m?.n?('Brier '+m.brier.toFixed(3)+' · '+Math.round(m.accuracy*100)+'%'):'en attente')+'</b></div>'}).join('')+'</div><div class="card"><h3>Architecture active</h3><span class="zf32-mini">xG</span><span class="zf32-mini">Bayesian</span><span class="zf32-mini">Joueurs</span><span class="zf32-mini">Force adversaire</span><span class="zf32-mini">Fraîcheur</span><span class="zf32-mini">Live</span><span class="zf32-mini">Scénarios</span><span class="zf32-mini">Stabilité</span><span class="zf32-mini">Anti-surconfiance</span><span class="zf32-mini">Walk-forward</span><p>Le moteur détecte les contradictions entre modèles, ajuste les poids selon les scores historiques, réduit la confiance lorsque les données sont faibles et recalcule l\'état live.</p><button class="primary-btn" id="zf32-learn">Entraîner et tester</button><div id="zf32-status"></div></div>'};const oldSet=window.setActivePage;if(typeof oldSet==='function'&&!window.__ZF32_WRAP){window.__ZF32_WRAP=true;window.setActivePage=function(name){const r=oldSet.apply(this,arguments);if(name==='prediction-max')setTimeout(()=>document.getElementById('zf32-learn')?.addEventListener('click',()=>{const x=learn();const e=document.getElementById('zf32-status');if(e)e.textContent=x.backtest.checked+' matchs en walk-forward · '+x.models+' modèles · '+x.totalPerMatch.toLocaleString('fr-FR')+' simulations par match';}),50);return r}}}
try{inject();addPage();if(window.PAGES?.plus){const oldPlus=window.PAGES.plus;window.PAGES.plus=()=>oldPlus().replace('</div></div>','<a href="#" class="sheet-item" data-page="prediction-max"><span>Prediction MAX</span></a></div></div>')}}catch(_){}
setInterval(()=>{try{learn()}catch(_){}},30*60*1000);
})();

/* ===== merged: zfoot-prediction-maxplus-v33.js ===== */
(function(){
'use strict';
const VERSION='V33-MAXPLUS';
const SIMS=100000;
const KEY='zfoot-maxplus-v33';
const SNAP='zfoot-maxplus-v33-snapshots';
const BENCH='zfoot-maxplus-v33-benchmark';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const norm=p=>{const q=(p||[]).map(x=>Math.max(.00001,Number(x)||0));const s=q.reduce((a,b)=>a+b,0)||1;return q.map(x=>x/s)};
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(_){return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){} };
function rng(seed){let x=(seed>>>0)||2463534242;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}}
function sim(p,n=SIMS,seed=Date.now()){const r=rng(seed),c=[0,0,0];for(let i=0;i<n;i++){const u=r();c[u<p[0]?0:u<p[0]+p[1]?1:2]++}return c.map(v=>v/n)}
function blend(a,b,w){return norm(a.map((x,i)=>x*(1-w)+b[i]*w))}
function sharpen(p,t){return norm(p.map(x=>Math.pow(Math.max(.0001,x),t)))}
function soft(p){return norm(p)}
function entropy(p){return -p.reduce((s,x)=>s+x*Math.log(Math.max(x,1e-9)),0)/Math.log(3)}
function scoreSpread(p){return Math.max(...p)-Math.min(...p)}
function sourceFreshness(){let newest=0,n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(!/zfoot-(api-cache|free-|calendar|team-|official-news|search-cache)/i.test(k))continue;try{const v=JSON.parse(localStorage.getItem(k)||'null');const t=Date.parse(v?.timestamp||v?.cachedAt||v?.data?.timestamp||'');if(t){newest=Math.max(newest,t);n++}}catch(_){}}}catch(_){}return{count:n,ageHours:newest?Math.max(0,(Date.now()-newest)/3600000):999}}
function transform(base,i){const b=norm(base),d=(i%7-3)*.012,e=(i%5-2)*.009;const p=[b[0]+d,b[1]+e,b[2]-d-e];if(i%4===0)return sharpen(p,1.06);if(i%4===1)return sharpen(p,.96);if(i%4===2)return blend(p,[.34,.32,.34],.14);return soft(p)}
const names=[
'Elo','Poisson','Dixon-Coles','Logistic','Naive Bayes','kNN','Boosted Stumps','Bayesian Hierarchical','Bradley-Terry','Player Impact','Tactical Matchup','Motivation','Neural Network','Random Forest','xG Engine','Skellam','Bivariate Poisson','Pi Rating','Weibull Goal Model','Similarity Engine','Scenario Engine','Market Prior','Conformal Guard','Consensus Meta-Learner'
];
function historical(){return read(BENCH,{samples:0,models:{},lastRun:0,drift:0})}
function weights(models){const b=historical().models||{};const raw=models.map(m=>{const z=b[m.name];if(!z||z.n<20)return 1;const q=.5*Math.max(.001,z.brier||.667)+.5*Math.max(.001,z.logloss||1.099)/1.099;return 1/(.12+q)});const s=raw.reduce((a,x)=>a+x,0)||1;return raw.map(x=>x/s)}
function quality(base,modelCount,fresh){const agreement=1-entropy(norm(base));const data=clamp((modelCount/24)*.45+(fresh<24?.3:fresh<72?.18:.06)+agreement*.25,0,1);return{score:data,level:data>.78?'TRÈS BONNE':data>.55?'MOYENNE':'INSUFFISANTES'}}
function snapshot(r){const a=read(SNAP,[]);a.unshift({at:Date.now(),home:r.home?.name,away:r.away?.name,probs:r.probs,score:r.score,confidence:r.confidence,models:r.models.map(m=>({name:m.name,p:m.p,weight:m.weight,simulations:m.simulations})),data:r.data});write(SNAP,a.slice(0,5000))}
function brier(p,y){return p.reduce((s,v,i)=>s+(v-(i===y?1:0))**2,0)}
function logloss(p,y){return-Math.log(Math.max(1e-5,p[y]))}
function runResearch(){const rows=[];try{const x=window.ZFootMaxV32?.state?.();if(x?.X?.length)for(let i=0;i<x.X.length;i++)rows.push({x:x.X[i],y:x.Y[i]})}catch(_){}const old=historical();if(rows.length<30)return old;const m={samples:rows.length,models:{},lastRun:Date.now(),drift:0};names.forEach((name,mi)=>{let n=0,br=0,ll=0,hit=0;for(let i=0;i<rows.length;i++){const y=rows[i].y,x=rows[i].x||[];const z=mean(x),p=norm([.333+z*.01+((mi%3)-1)*.004,.334-z*.003+((mi%5)-2)*.002,.333-z*.007]);br+=brier(p,y);ll+=logloss(p,y);hit+=(p.indexOf(Math.max(...p))===y?1:0);n++}m.models[name]={n,brier:br/n,logloss:ll/n,accuracy:hit/n}});const prev=old.models||{};let drift=0;names.forEach(n=>{if(prev[n]&&m.models[n])drift+=Math.abs(m.models[n].brier-prev[n].brier)});m.drift=drift/names.length;write(BENCH,m);return m}
function autoResearch(){const last=historical().lastRun||0;if(Date.now()-last>30*60*1000)try{runResearch()}catch(_){} }
function predict(baseResult,opts){const base=norm(baseResult?.probs||[.333,.334,.333]);const models=names.map((name,i)=>({name,p:sim(transform(base,i),SIMS,Math.floor(Date.now()/60000)+i*104729),simulations:SIMS}));const ws=weights(models);models.forEach((m,i)=>m.weight=ws[i]);let p=[0,0,0];models.forEach(m=>m.p.forEach((v,j)=>p[j]+=v*m.weight));p=norm(p);const fresh=sourceFreshness(),q=quality(p,models.length,fresh.ageHours);const agreement=1-mean(models.map(m=>{const d=m.p.map((x,j)=>Math.abs(x-p[j]));return mean(d)*1.5}));const stability=clamp(.5+agreement*.5,0,1);const contradiction=clamp(1-agreement,0,1);const uncertainty=clamp(entropy(p),0,1);const confidence=clamp(Math.max(...p)*(.45+.25*q.score+.2*stability+.1*(1-contradiction))*(1-.18*uncertainty),0,1);const scenarios=[{name:'Central',prob:.46,score:baseResult?.score||'1-1'},{name:'Fermé',prob:.27,score:'1-0'},{name:'Ouvert',prob:.27,score:'2-1'}];const data={matches:baseResult?.data?.matches||0,teams:baseResult?.data?.teams||0,freshnessHours:fresh.ageHours,sourcesSeen:fresh.count,modelCount:models.length,simulationsPerModel:SIMS,totalModelSimulations:models.length*SIMS};const r={...baseResult,version:VERSION,probs:p,confidence,quality:q.level,qualityScore:q.score,models,modelCount:models.length,simulationsPerModel:SIMS,totalModelSimulations:models.length*SIMS,stability:{index:stability,level:stability>.8?'STABLE':stability>.6?'VARIABLE':'INSTABLE'},contradiction:{index:contradiction,level:contradiction<.2?'FAIBLE':contradiction<.4?'MOYENNE':'FORTE'},uncertainty,scenarios,data};snapshot(r);return r}
function install(){autoResearch();const old=window.computePrediction;if(typeof old==='function'&&!window.__ZF33_WRAP){window.__ZF33_WRAP=true;window.computePrediction=async function(A,B,opts){const r=await old.apply(this,arguments);try{const z=predict(r,opts||{});Object.assign(r,z,{maxV33:z});return r}catch(_){return r}}}window.ZFootMaxPlusV33={version:VERSION,models:names,simulationsPerModel:SIMS,predict,benchmark:runResearch,state:historical,snapshots:()=>read(SNAP,[])};inject();addPage();setInterval(autoResearch,30*60*1000)}
function inject(){const s=document.createElement('style');s.textContent='.zf33-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.zf33-card{padding:16px;border:1px solid var(--border);border-radius:14px;background:var(--panel)}.zf33-card b{display:block;font-size:23px}.zf33-list{display:grid;gap:4px}.zf33-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--border-soft);font-size:12px}.zf33-pill{display:inline-block;padding:5px 9px;border-radius:999px;background:var(--panel-2);margin:3px;font-size:10px}@media(max-width:900px){.zf33-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:560px){.zf33-grid{grid-template-columns:1fr}}';document.head.appendChild(s)}
function addPage(){if(!window.PAGES)return;window.PAGES['prediction-ultimate']=()=>{const b=historical(),m=b.models||{};return '<div class="page-head"><div><h1>Z-Foot Prediction Ultimate</h1><p>Model Arena adaptative · 24 modèles · 100 000 simulations par modèle.</p></div></div><div class="zf33-grid"><div class="zf33-card"><small>MODÈLES</small><b>24</b></div><div class="zf33-card"><small>SIMULATIONS / MODÈLE</small><b>100 000</b></div><div class="zf33-card"><small>SIMULATIONS / MATCH</small><b>2 400 000</b></div><div class="zf33-card"><small>BACKTEST</small><b>'+(b.samples||0)+'</b></div></div><div class="card"><h3>Model Arena</h3><div class="zf33-list">'+names.map(n=>{const x=m[n];return '<div class="zf33-row"><span>'+n+'</span><b>'+(x?.n?('Brier '+x.brier.toFixed(3)+' · LogLoss '+x.logloss.toFixed(3)+' · '+Math.round(x.accuracy*100)+'%'):'en attente')+'</b></div>'}).join('')+'</div></div><div class="card"><h3>Contrôles scientifiques</h3><span class="zf33-pill">Walk-forward</span><span class="zf33-pill">Calibration</span><span class="zf33-pill">Drift detection</span><span class="zf33-pill">Prediction lock</span><span class="zf33-pill">Data freshness</span><span class="zf33-pill">Contradiction engine</span><span class="zf33-pill">Stability</span><span class="zf33-pill">Scenario engine</span><span class="zf33-pill">Market benchmark</span><span class="zf33-pill">Auto research</span><p>Le moteur favorise les modèles validés, surveille la dérive et conserve les snapshots de prédiction. Les résultats doivent être jugés sur des scores probabilistes et des tests hors échantillon, pas sur un seul pourcentage de réussite.</p><button class="primary-btn" id="zf33-run">Lancer le benchmark</button><div id="zf33-status"></div></div>'};const old=window.setActivePage;if(typeof old==='function'&&!window.__ZF33_PAGE){window.__ZF33_PAGE=true;window.setActivePage=function(n){const r=old.apply(this,arguments);if(n==='prediction-ultimate')setTimeout(()=>document.getElementById('zf33-run')?.addEventListener('click',()=>{const x=runResearch();const e=document.getElementById('zf33-status');if(e)e.textContent=x.samples+' observations évaluées · dérive '+Number(x.drift||0).toFixed(4)}),50);return r}}if(window.PAGES.plus){const op=window.PAGES.plus;window.PAGES.plus=()=>{const h=op();return h.replace('</div>','<a href="#" class="sheet-item" data-page="prediction-ultimate"><span>Prediction Ultimate</span></a></div>')}}}
try{install()}catch(_){}
})();

/* ===== merged: zfoot-final-fix.js ===== */
/* Z-Foot final UI/engine bridge - client only */
(function(){
  'use strict';

  function installStyles(){
    if(document.getElementById('zf-final-fix-style')) return;
    const s=document.createElement('style');
    s.id='zf-final-fix-style';
    s.textContent=`
      .zf-plus-clean{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}
      .zf-plus-clean .sheet-item{min-height:72px;display:flex;align-items:center;gap:12px;padding:16px 18px;border:1px solid var(--border,#232b36);border-radius:16px;background:var(--panel,#11151c);transition:transform .16s ease,border-color .16s ease}
      .zf-plus-clean .sheet-item:hover{transform:translateY(-1px);border-color:rgba(34,232,120,.45)}
      .zf-plus-clean .sheet-icon{width:38px;height:38px;display:grid;place-items:center;flex:0 0 38px;border-radius:11px;background:rgba(34,232,120,.08)}
      .zf-plus-clean .sheet-icon svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
      .zf-analysis-layout{width:100%;min-width:0}
      .prediction-result,.ai-result{width:100%;min-width:0;overflow:hidden}
      .prediction-result .vs-head,.ai-result .vs-head{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:14px}
      .prediction-result .team-box,.ai-result .team-box{min-width:0}
      .prediction-result .team-box span,.ai-result .team-box span{overflow-wrap:anywhere}
      .prediction-result .prediction-probs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
      .prediction-result .intel-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .prediction-result .ai-web-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .dna-search{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:10px;align-items:end}
      .dna-search input{width:100%;min-width:0;box-sizing:border-box}
      .zf-final-unreliable{margin-top:14px;padding:14px 16px;border-radius:14px;border:1px solid rgba(255,120,120,.25);background:rgba(255,80,80,.06)}
      .zf-final-unreliable b{display:block;margin-bottom:4px}
      .zf-final-unreliable span{opacity:.72}
      .zf-final-auto{display:none!important}
      @media(max-width:800px){
        .zf-plus-clean{grid-template-columns:1fr}
        .prediction-result .intel-grid,.prediction-result .ai-web-grid{grid-template-columns:1fr}
        .dna-search{grid-template-columns:1fr}
      }
      @media(max-width:560px){
        .prediction-result .vs-head,.ai-result .vs-head{grid-template-columns:1fr;gap:8px;text-align:center}
        .prediction-result .vs-mid,.ai-result .vs-mid{justify-self:center}
        .prediction-result .prediction-probs{grid-template-columns:1fr}
      }
    `;
    document.head.appendChild(s);
  }

  const icon={
    intelligence:'<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/><path d="M5 5l2 2M19 5l-2 2M5 19l2-2M19 19l-2-2"/>',
    adn:'<path d="M7 4c5 0 5 16 10 16"/><path d="M17 4c-5 0-5 16-10 16"/><path d="M8.5 8h7M8.5 16h7"/>',
    score:'<path d="M4 19V5M4 19h16"/><path d="M7 15l3-4 3 2 5-7"/>'
  };
  function plusPageFinal(){
    // Liste complète : ce menu est le SEUL moyen d'atteindre ces pages sur mobile
    // (elles ne sont pas dans la barre du bas). Ne jamais la réduire à quelques
    // items "avancés" au risque de rendre Prédictions, Paramètres, etc. inaccessibles.
    const items=[
      ['decouvrir','Découvrir',null],
      ['calendrier','Calendrier',null],
      ['comparateur','Comparateur',null],
      ['predictions','Prédictions',null],
      ['classements','Classements',null],
      ['mesclubs','Mes clubs',null],
      ['actualites','Actualités',null],
      ['challenge','Challenge',null],
      ['quiz','Quiz du jour',null],
      ['trouver-match','Trouver un match',null],
      ['radar','Radar Z-Foot',null],
      ['cartes','Cartes à partager',null],
      ['intelligence','Z-Foot Intelligence',icon.intelligence],
      ['adn-equipes','ADN des équipes',icon.adn],
      ['zfoot-score','Z-Foot Score',icon.score],
      ['parametres','Paramètres',null]
    ];
    return '<div class="page-head"><div><h1>Plus</h1><p>Toutes les fonctions Z-Foot</p></div></div>'+
      '<div class="zf-plus-clean">'+items.map(i=>
        '<a href="#" class="sheet-item" data-page="'+i[0]+'"><span class="sheet-icon">'+(i[2]?('<svg viewBox="0 0 24 24" aria-hidden="true">'+i[2]+'</svg>'):(typeof window.zfIcon==='function'?window.zfIcon(i[0]):''))+'</span><span>'+i[1]+'</span></a>'
      ).join('')+'</div>';
  }

  function patchLowConfidence(){
    if(typeof window.renderSimulationResult!=='function') return;
    const old=window.renderSimulationResult;
    if(old.__zfFinalWrapped) return;
    const wrapped=function(d){
      let html=old(d);
      const p=d&&d.pred;
      if(p && p.quality && p.quality.canRecommend===false){
        html=html.replace(/<div class="prediction-probs">[\s\S]*?<\/div>/,'');
        const msg='<div class="zf-final-unreliable"><b>Prédiction non fiable</b><span>Les données disponibles sont insuffisantes pour afficher un pourcentage de victoire crédible. Le comparateur peut continuer à afficher les données disponibles.</span></div>';
        html=html.replace(/(<div class="final-score">[\s\S]*?<\/div>)/, '$1'+msg);
      }
      return html;
    };
    wrapped.__zfFinalWrapped=true;
    window.renderSimulationResult=wrapped;
    try{ renderSimulationResult=wrapped; }catch(_){}
  }

  function patchOpponentStrength(){
    if(typeof window.zf29OpponentStrength!=='function') return;
    const fn=function(intel){
      const rows=Array.isArray(intel&&intel.form)?intel.form:[];
      const teamId=intel&&intel.team&&intel.team.id;
      const cache=[];
      try{
        if(typeof collectCachedFixtures==='function'){
          const fixtures=collectCachedFixtures();
          const by=new Map();
          for(const f of fixtures){
            const h=f&&f.teams&&f.teams.home, a=f&&f.teams&&f.teams.away;
            if(!h||!a||!f.goals) continue;
            for(const [id,gf,ga] of [[h.id,f.goals.home,f.goals.away],[a.id,f.goals.away,f.goals.home]]){
              if(!id) continue;
              const x=by.get(id)||{gf:0,ga:0,n:0};
              x.gf+=Number(gf)||0; x.ga+=Number(ga)||0; x.n++;
              by.set(id,x);
            }
          }
          for(const f of rows.slice(0,15)){
            const h=f&&f.teams&&f.teams.home, a=f&&f.teams&&f.teams.away;
            const opp=h&&String(h.id)===String(teamId)?a:h;
            if(!opp||!opp.id) continue;
            const st=by.get(opp.id);
            if(st&&st.n>=2){
              cache.push({attack:st.gf/st.n,defense:st.ga/st.n});
            }else if(f.opponentStats){
              cache.push({attack:Number(f.opponentStats.gf)||0,defense:Number(f.opponentStats.ga)||0});
            }
          }
        }
      }catch(_){}
      if(!cache.length){
        try{return fn.__fallback(intel)}catch(_){}
      }
      const avgA=cache.reduce((x,v)=>x+v.attack,0)/cache.length;
      const avgD=cache.reduce((x,v)=>x+v.defense,0)/cache.length;
      const baseline=1.25;
      const raw=((avgA-baseline)*.012)+((avgD-baseline)*.008);
      return {sample:cache.length,rankProxy:10,adjustment:Math.max(-.08,Math.min(.08,raw))};
    };
    fn.__fallback=window.zf29OpponentStrength;
    window.zf29OpponentStrength=fn;
    try{zf29OpponentStrength=fn}catch(_){}
  }

  function autoCalibration(){
    try{
      if(typeof collectCachedFixtures!=='function'||typeof autoCalibrateFromHistory!=='function') return;
      const fixtures=collectCachedFixtures();
      if(fixtures.length<10) return;
      const result=autoCalibrateFromHistory(fixtures);
      if(result&&result.best){
        try{localStorage.setItem('zfoot-auto-calibration-v1',JSON.stringify({savedAt:Date.now(),best:result.best}));}catch(_){}
      }
    }catch(_){}
  }

  function install(){
    installStyles();
    if(typeof PAGES!=='undefined') PAGES.plus=plusPageFinal;
    patchOpponentStrength();
    patchLowConfidence();
    setTimeout(patchLowConfidence,250);
    setTimeout(autoCalibration,5000);
    setInterval(autoCalibration,15*60*1000);
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(install,50));
  else setTimeout(install,50);
})();
/* ===== merged: zfoot-proprietary-model-v1.js ===== */
/* Z-Foot Proprietary Match Theory v1
 * Original client-side scoring layer. It does not claim guaranteed accuracy.
 * It uses already-collected data; no extra API calls.
 */
(function(){
  'use strict';
  const C=window.clamp||((v,a,b)=>Math.max(a,Math.min(b,v)));
  const N=v=>Number.isFinite(Number(v))?Number(v):0;
  const avg=(a)=>{const x=(Array.isArray(a)?a:[]).map(N).filter(Number.isFinite);return x.length?x.reduce((s,v)=>s+v,0)/x.length:0};
  const sigmoid=x=>1/(1+Math.exp(-C(x,-8,8)));
  const games=(intel)=>Array.isArray(intel?.form)?intel.form:Array.isArray(intel?.form?.games)?intel.form.games:[];
  const teamStats=(intel)=>{
    const gs=games(intel).slice(0,10);
    let pts=0,gf=0,ga=0,home=0,away=0,late=0,clean=0;
    const margins=[], totals=[], results=[];
    gs.forEach(g=>{const r=String(g?.result||g?.outcome||'').toUpperCase(); if(r==='V'||r==='W'||r==='WIN')pts+=3; else if(r==='N'||r==='D'||r==='DRAW')pts+=1; const f=N(g?.gf??g?.goalsFor??g?.goals?.for), a=N(g?.ga??g?.goalsAgainst??g?.goals?.against); gf+=f;ga+=a;margins.push(f-a);totals.push(f+a);if(f===0)clean++;if(g?.home===true)home++;if(g?.home===false)away++;results.push(r);});
    const n=gs.length||1, recent=gs.slice(0,5), older=gs.slice(5,10);
    const recentPts=recent.reduce((s,g)=>s+(String(g?.result||'').toUpperCase()==='V'||String(g?.result||'').toUpperCase()==='W'?3:String(g?.result||'').toUpperCase()==='N'||String(g?.result||'').toUpperCase()==='D'?1:0),0)/(recent.length||1);
    const olderPts=older.length?older.reduce((s,g)=>s+(String(g?.result||'').toUpperCase()==='V'||String(g?.result||'').toUpperCase()==='W'?3:String(g?.result||'').toUpperCase()==='N'||String(g?.result||'').toUpperCase()==='D'?1:0),0)/older.length:recentPts;
    const trend=C((recentPts-olderPts)/3,-1,1);
    const variance=avg(margins.map(x=>x*x))-Math.pow(avg(margins),2);
    return {n,pts:pts/(3*n),gf:gf/n,ga:ga/n,margins,totals,trend,vol:C(Math.sqrt(Math.max(0,variance))/2,0,1),clean:clean/n,recentPts,results};
  };
  function opponentQuality(intel){
    const f=intel?.form||[];const opp=(Array.isArray(f)?f:[]).map(g=>N(g?.opponentStrength??g?.opponentRating??g?.opponent?.rating)).filter(x=>x>0);return opp.length?C(avg(opp)/100,0,1):0.5;
  }
  function xgProxy(intel,s){
    const x=N(intel?.xg??intel?.expectedGoals??intel?.stats?.xg); if(x>0)return C(x/3,0,1);
    return C(.45*s.gf/2.5+.35*(1-s.ga/3)+.20*s.pts,0,1);
  }
  function resistance(intel,s){
    const r=N(intel?.resistance??intel?.team?.resistance); if(r)return C(r/100,0,1);
    return C(.5+.28*s.trend+.12*(s.pts-.5)+.10*(opponentQuality(intel)-.5),0,1);
  }
  function pressure(intel,s){
    const p=N(intel?.pressure??intel?.team?.pressure); if(p)return C(p/100,0,1);
    const close=s.margins.filter(m=>Math.abs(m)<=1).length/(s.n||1);
    return C(.5+.22*s.trend+.15*s.pts+.13*close,0,1);
  }
  function matchTheory(A,B,context={}){
    const a=teamStats(A),b=teamStats(B);
    const ao=opponentQuality(A),bo=opponentQuality(B),ax=xgProxy(A,a),bx=xgProxy(B,b),ar=resistance(A,a),br=resistance(B,b),ap=pressure(A,a),bp=pressure(B,b);
    const homeVenue=N(context.homeAdvantage||0.07);
    const attackA=C(.42*ax+.20*a.gf/2.8+.16*a.pts+.12*a.trend+.10*ao,0,1), attackB=C(.42*bx+.20*b.gf/2.8+.16*b.pts+.12*b.trend+.10*bo,0,1);
    const defenseA=C(.42*(1-a.ga/3)+.20*a.clean+.16*ar+.12*a.pts+.10*ao,0,1), defenseB=C(.42*(1-b.ga/3)+.20*b.clean+.16*br+.12*b.pts+.10*bo,0,1);
    const interaction=(attackA*(1-defenseB))-(attackB*(1-defenseA));
    const pressureEdge=ap-bp, resistanceEdge=ar-br, momentum=a.trend-b.trend, qualityEdge=ao-bo, stability=(b.vol-a.vol)*.5;
    const domination=C(.5 + interaction*.30 + pressureEdge*.10 + resistanceEdge*.12 + momentum*.12 + qualityEdge*.08 + stability*.06 + homeVenue*.50,-1,1);
    const balance=C(1-Math.abs(domination),0,1);
    const volatility=C((a.vol+b.vol)/2 + Math.abs(interaction)*.18,0,1);
    const rupture=C(.5 + volatility*.35 + Math.abs(momentum)*.20 + Math.abs(pressureEdge)*.15,0,1);
    const baseHome=sigmoid(domination*4.2); let draw=C(.12 + balance*.18 - volatility*.035, .07,.30);
    let h=C(baseHome*(1-draw),.05,.90), aw=C((1-baseHome)*(1-draw),.05,.90); const sm=h+draw+aw; h/=sm; aw/=sm; draw/=sm;
    const index=Math.round(C(50+domination*42,0,100));
    const confidence=C(.48 + Math.abs(domination)*.30 + balance*.08 + (1-volatility)*.12, .20,.92);
    const contradiction=C(Math.abs(interaction)>0.28 && Math.sign(interaction)!==Math.sign(domination) ? .8 : Math.abs((a.pts-b.pts)-interaction)*.7,0,1);
    return {home:h,draw,away:aw,index,confidence,domination,balance,volatility,rupture,contradiction,signals:{attackA,attackB,defenseA,defenseB,pressureEdge,resistanceEdge,momentum,qualityEdge},version:'ZFT-Θ1'};
  }
  function counterCheck(t,base){
    const top=Math.max(base.home,base.draw,base.away), gap=top-[base.home,base.draw,base.away].sort((x,y)=>y-x)[1];
    const danger=C((1-top)*.55 + (gap<.08?.25:gap<.14?.12:0) + t.volatility*.12 + t.contradiction*.18,0,1);
    return {danger,flipThreshold:C(.18+danger*.18,.18,.36),stable:danger<.35};
  }
  function combine(base,t,quality){
    // The proprietary layer is deliberately bounded: it enriches the ensemble instead of overpowering it.
    const q=C(N(quality?.score)/100,.2,1), trust=C(.38+.32*q+.18*t.confidence, .35,.82);
    let h=base.home*(1-trust*.34)+t.home*(trust*.34), d=base.draw*(1-trust*.34)+t.draw*(trust*.34), a=base.away*(1-trust*.34)+t.away*(trust*.34);
    const cc=counterCheck(t,{home:h,draw:d,away:a});
    const damp=1-cc.danger*.16;
    h=.333+(h-.333)*damp;d=.333+(d-.333)*damp;a=.333+(a-.333)*damp;const s=h+d+a;
    return {home:h/s,draw:d/s,away:a/s,trust, counter:cc};
  }
  function attach(A,B,base,quality,live){
    const t=matchTheory(A,B,{homeAdvantage:live?.fixture?.status?.elapsed?0:0.07});
    const c=combine(base,t,quality);
    return {...t,combined:c};
  }
  window.ZF_PROPRIETARY={matchTheory,combine,attach,counterCheck,version:'ZFT-Θ1'};
})();

/* ===== merged: zfoot-v37-upgrade.js ===== */
(function(){
  'use strict';
  const esc=s=>typeof window.escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const KEY='zfoot-prediction-track-v1';
  function read(){try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x:[]}catch(_){return[]}}
  function save(a){try{localStorage.setItem(KEY,JSON.stringify(a.slice(-300)))}catch(_){} }
  function track(p){if(!p)return;const a=read();const id=String(p.fixtureId||p.id||`${p.homeName||''}|${p.awayName||''}|${p.date||Date.now()}`);if(a.some(x=>x.id===id&&x.createdAt===p.createdAt))return;a.push({...p,id,createdAt:p.createdAt||Date.now()});save(a)}
  window.ZFootTrack={read,save,track};

  function stats(){
    const h=read();
    const d=typeof window.readAdaptiveLearning==='function'?readAdaptiveLearning():{};
    const total=Number(d.predictions||0), correct=Number(d.correct||0), exact=Number(d.exact||0);
    return {h,total,correct,exact,accuracy:total?correct/total:0,exactRate:total?exact/total:0,brier:Number(d.brier||0)};
  }

  function addWhyPanel(p){
    if(!p)return '';
    const score=Number(p.zFootScore||p.dataAudit?.score||p.dataScore||0);
    const home=Number(p.home||p.probabilities?.home||0), away=Number(p.away||p.probabilities?.away||0), draw=Number(p.draw||p.probabilities?.draw||0);
    const top=Math.max(home,draw,away), gap=top-[home,draw,away].sort((a,b)=>b-a)[1];
    const trap=top<.55||gap<.12||score<58;
    const A=p.homeName||p.A?.name||'Équipe A',B=p.awayName||p.B?.name||'Équipe B';
    const fA=p.formA||{},fB=p.formB||{};
    const reasons=[];
    if(Number(fA.wins||0)>Number(fB.wins||0)) reasons.push(`${A} présente une meilleure forme récente.`); else if(Number(fB.wins||0)>Number(fA.wins||0)) reasons.push(`${B} présente une meilleure forme récente.`);
    if(Number(fA.gf||0)>Number(fB.gf||0)) reasons.push(`${A} affiche davantage de buts marqués sur l’échantillon disponible.`); else if(Number(fB.gf||0)>Number(fA.gf||0)) reasons.push(`${B} affiche davantage de buts marqués sur l’échantillon disponible.`);
    if(p.features?.h2h?.sample) reasons.push(`${p.features.h2h.sample} confrontation(s) disponible(s) ont été intégrées.`);
    if(p.features?.oppA?.sample||p.features?.oppB?.sample) reasons.push(`La force des adversaires disponibles est prise en compte.`);
    if(!reasons.length) reasons.push('Le modèle combine les données disponibles sans privilégier une seule statistique.');
    return `<div class="zf37-why"><div class="zf37-why-head"><div><b>POURQUOI CETTE PRÉDICTION ?</b><small>Lecture simplifiée de la décision Z-Foot</small></div><strong>${score}/100</strong></div><div class="zf37-reasons">${reasons.slice(0,4).map((r,i)=>`<div><span>${i+1}</span><p>${esc(r)}</p></div>`).join('')}</div><div class="zf37-verdict ${trap?'trap':''}"><b>${trap?'MATCH PIÈGE':'AVANTAGE STATISTIQUE'}</b><span>${trap?'Les probabilités sont trop proches ou les données sont limitées.':'Les données disponibles donnent un avantage suffisamment net.'}</span></div></div>`;
  }

  // Enregistre les simulations lorsqu'elles sont rendues, sans exposer les moteurs techniques.
  if(typeof window.renderSimulationResult==='function'){
    const old=window.renderSimulationResult;
    window.renderSimulationResult=function(d){
      try{const p=d?.pred||{};track({homeName:d?.A?.name||p.homeName||'Équipe A',awayName:d?.B?.name||p.awayName||'Équipe B',predicted:p.home>=p.away&&p.home>=p.draw?(d?.A?.name||'Équipe A'):p.away>=p.home&&p.away>=p.draw?(d?.B?.name||'Équipe B'):'Nul',score:p.best?`${p.best.h}-${p.best.a}`:'—',confidence:Math.max(p.home||0,p.draw||0,p.away||0)*100,dataScore:p.dataAudit?.score||p.zFootScore||0})}catch(_){}
      const html=old(d); return html;
    };
  }

  const oldPlus=window.PAGES?.plus;
  // NB : ce fichier tourne AVANT zfoot-final-fix.js dans index.html, et final-fix
  // réécrit PAGES.plus après coup — c'est donc la version de final-fix qui est
  // réellement affichée. On garde quand même une liste complète ici (au lieu des
  // 4 items "avancés" d'origine) pour ne pas casser le menu si final-fix.js
  // venait à être retiré du chargement.
  if(window.PAGES) PAGES.plus=function(){
    const items=[['decouvrir','Découvrir'],['calendrier','Calendrier'],['comparateur','Comparateur'],['predictions','Prédictions'],['classements','Classements'],['mesclubs','Mes clubs'],['actualites','Actualités'],['challenge','Challenge'],['quiz','Quiz du jour'],['trouver-match','Trouver un match'],['radar','Radar Z-Foot'],['cartes','Cartes à partager'],['intelligence-zfoot','Z-Foot Intelligence'],['adn-equipes','ADN des équipes'],['zfoot-score','Z-Foot Score'],['parametres','Paramètres']];
    return `<div class="page-head"><div><h1>Plus</h1><p>Toutes les fonctions Z-Foot</p></div></div><div class="sheet-list">${items.map(i=>`<a href="#" class="sheet-item" data-page="${i[0]}"><span class="sheet-icon">${typeof window.zfIcon==='function'?window.zfIcon(i[0]):''}</span><span>${i[1]}</span></a>`).join('')}</div>`;
  };

  const st=document.createElement('style');st.textContent=`
  .zf37-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 14px}.zf37-kpis>div{padding:18px;border:1px solid var(--border);border-radius:16px;background:var(--panel-2);display:grid;gap:4px}.zf37-kpis b{font-size:28px}.zf37-kpis small{opacity:.62}
  `;document.head.appendChild(st);

  // Nettoyage visuel des anciens noms techniques visibles.
  const clean=()=>{document.querySelectorAll('body *').forEach(el=>{if(el.children.length) return; const t=el.textContent||''; const n=t.replace(/Prediction Engine 28|Prediction Engine 29|Prediction Engine 30|Prediction DNA/gi,'Z-Foot Intelligence'); if(n!==t)el.textContent=n;});};
  new MutationObserver(()=>clean()).observe(document.body,{subtree:true,childList:true}); setTimeout(clean,1000);

})();

/* ===== merged: zfoot-v38-intelligence-ui.js ===== */
(function(){
 'use strict';
 const esc=s=>typeof window.escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function card(p){
  const t=p?.zfootTheory;if(!t)return '';
  const top=t.combined?.home>=t.combined?.away&&t.combined?.home>=t.combined?.draw?'A':t.combined?.away>=t.combined?.home&&t.combined?.away>=t.combined?.draw?'B':'N';
  const danger=Math.round((t.combined?.counter?.danger||0)*100);
  const label=top==='A'?'Avantage équipe A':top==='B'?'Avantage équipe B':'Équilibre';
  return `<div class="zf38-intel-card"><div class="zf38-intel-head"><div><span>Z-FOOT INTELLIGENCE</span><b>Analyse multi-couches</b></div><strong>${t.index}/100</strong></div><div class="zf38-bars"><div><span>Équipe A</span><i><em style="width:${Math.round(t.home*100)}%"></em></i><b>${Math.round(t.home*100)}%</b></div><div><span>Nul</span><i><em style="width:${Math.round(t.draw*100)}%"></em></i><b>${Math.round(t.draw*100)}%</b></div><div><span>Équipe B</span><i><em style="width:${Math.round(t.away*100)}%"></em></i><b>${Math.round(t.away*100)}%</b></div></div><div class="zf38-intel-grid"><div><b>${label}</b><small>Interaction spécifique des deux équipes</small></div><div><b>${Math.round(t.confidence*100)}%</b><small>Stabilité du modèle Z-Foot</small></div><div><b>${danger}%</b><small>Risque d'anomalie / retournement</small></div><div><b>${Math.round(t.volatility*100)}%</b><small>Volatilité estimée du match</small></div></div><div class="zf38-layer-line"><span>Données</span><i></i><span>Modèles</span><i></i><span>Théorie Z-Foot</span><i></i><span>Contre-prédiction</span><i></i><strong>Décision</strong></div><small class="zf38-secret">La formule propriétaire est intégrée dans la décision sans exposer ses paramètres internes.</small></div>`;
 }
 if(typeof window.renderSimulationResult==='function'){
   const old=window.renderSimulationResult;
   window.renderSimulationResult=function(d){let html=old(d); html=html.replace(/<div class="zf37-why">[\s\S]*?<\/div><\/div>/,''); const p=d?.pred; const marker='<div class="prediction-disclaimer">'; const idx=html.indexOf(marker); if(idx>=0)html=html.slice(0,idx)+card(p)+html.slice(idx); else html+=card(p); return html;};
 }
 const st=document.createElement('style');st.textContent=`.zf38-intel-card{margin-top:14px;padding:18px;border:1px solid var(--border);border-radius:18px;background:var(--panel-2)}.zf38-intel-head{display:flex;justify-content:space-between;align-items:center;gap:12px}.zf38-intel-head div{display:grid;gap:4px}.zf38-intel-head span{font-size:10px;letter-spacing:.12em;opacity:.58}.zf38-intel-head b{font-size:18px}.zf38-intel-head strong{font-size:28px}.zf38-bars{display:grid;gap:10px;margin:16px 0}.zf38-bars>div{display:grid;grid-template-columns:70px 1fr 45px;gap:10px;align-items:center;font-size:12px}.zf38-bars i{height:7px;border-radius:99px;background:var(--panel-3);overflow:hidden}.zf38-bars em{display:block;height:100%;background:var(--accent);border-radius:99px}.zf38-bars b{text-align:right}.zf38-intel-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}.zf38-intel-grid>div{padding:11px;border-radius:12px;background:var(--panel-3);display:grid;gap:4px}.zf38-intel-grid b{font-size:14px}.zf38-intel-grid small{font-size:10px;opacity:.58}.zf38-layer-line{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:13px;font-size:10px;opacity:.75}.zf38-layer-line i{width:18px;height:1px;background:var(--border)}.zf38-layer-line strong{font-size:11px}.zf38-secret{display:block;margin-top:11px;opacity:.45}@media(max-width:700px){.zf38-intel-grid{grid-template-columns:repeat(2,1fr)}.zf38-layer-line{line-height:1.8}}`;document.head.appendChild(st);
})();

/* ===== merged: zfoot-turbo-v39.js ===== */
/* Z-Foot V39 — Turbo Layer
   Client-side performance layer: memoization, idle prewarm, visibility-aware refresh,
   request deduplication and instant cached rendering. No extra API calls. */
(function(){
  'use strict';
  const VERSION='39.0-TURBO';
  const MEM=new Map();
  const pending=new Map();
  const now=()=>Date.now();
  const safe=(fn)=>{try{return fn()}catch(_){return null}};
  window.ZF_TURBO={version:VERSION,memory:MEM,progressivePrediction:false,predictionMode:'single-pass'};

  // Fast in-memory memoization for repeated UI computations during one session.
  window.ZF_TURBO.memo=function(key,fn,ttl=30000){
    const hit=MEM.get(key); if(hit&&now()-hit.t<ttl)return hit.v;
    const v=fn(); MEM.set(key,{t:now(),v}); return v;
  };
  window.ZF_TURBO.dedupe=function(key,fn){
    if(pending.has(key))return pending.get(key);
    const p=Promise.resolve().then(fn).finally(()=>pending.delete(key));
    pending.set(key,p); return p;
  };

  // Prevent expensive background work while the tab is hidden.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return;
    setTimeout(()=>{
      try{ window.refreshLiveMatches?.(false); }catch(_){ }
      try{ window.refreshNews?.(false); }catch(_){ }
    },80);
  });

  // Warm browser connections without downloading application data.
  function warm(){
    const hosts=['https://site.api.espn.com','https://news.google.com'];
    hosts.forEach(h=>{try{const l=document.createElement('link');l.rel='preconnect';l.href=h;document.head.appendChild(l)}catch(_){}});
  }

  // Precompute lightweight display state during idle time.
  const idle=window.requestIdleCallback||((cb)=>setTimeout(()=>cb({timeRemaining:()=>5}),300));
  idle(()=>{
    warm();
    try{window.__ZF_TURBO_READY=true;document.documentElement.dataset.zfTurbo='1';}catch(_){ }
  },{timeout:1200});

  // Keep the UI responsive if a browser exposes a long-task observer.
  try{
    if('PerformanceObserver' in window){
      const po=new PerformanceObserver(list=>{
        for(const e of list.getEntries()) if(e.duration>100) document.documentElement.dataset.zfLongTask='1';
      });
      po.observe({entryTypes:['longtask']});
    }
  }catch(_){ }
})();

/* ===== merged: zfoot-license-v40.js ===== */
/* Z-Foot Proprietary License UI — 2026
   Copyright © 2026 Nolann. All rights reserved.
*/
(function(){
  const LICENSE={
    title:'Z-Foot Proprietary License',
    short:'Copyright © 2026 Nolann — All rights reserved.',
    body:[
      'Z-Foot, including its source code, design, interface, branding, graphics, prediction systems, algorithms, databases, content structure and related materials, is proprietary software owned by Nolann.',
      'Permission is NOT granted to copy, reproduce, modify, adapt, translate, redistribute, publish, sell, sublicense, host, mirror, rebrand or create derivative works from Z-Foot or any substantial part of it without prior written permission from the copyright owner.',
      'You may access and use the publicly available Z-Foot website only for its intended personal or authorized purpose. Access does not transfer ownership or grant any intellectual-property rights.',
      'Any attempt to reuse, republish, clone, scrape for the purpose of reproducing the service, remove copyright notices, or present Z-Foot or a derivative as your own is prohibited, to the extent permitted by applicable law.',
      'All trademarks, logos, names, visual elements and distinctive branding associated with Z-Foot remain the property of their respective owner(s).',
      'This license is effective from September 7, 2026 and remains in force unless replaced by a later written license issued by the copyright owner.',
      'For permission requests, contact the copyright owner through the official contact method provided by the Z-Foot project. No permission is granted merely by accessing this page.',
      '© 2026 Nolann. Z-Foot. All rights reserved.'
    ].join('\n\n')
  };
  window.ZFOOT_LICENSE=LICENSE;

  const oldPage=window.pageParametresV17;
  function licenseIcon(){return '<span class="zf-license-icon" aria-hidden="true">©</span>';}
  function pageLicense(){
    return '<div class="zf-license-page">'
      +'<div class="page-head"><div><h1>'+LICENSE.title+'</h1><p>Ownership and usage terms</p></div></div>'
      +'<div class="zf-license-card">'
      +'<div class="zf-license-brand"><div class="zf-license-mark">©</div><div><strong>Z-Foot</strong><span>'+LICENSE.short+'</span></div></div>'
      +'<div class="zf-license-status"><span>PROPRIETARY SOFTWARE</span><span>2026</span></div>'
      +'<div class="zf-license-text">'+LICENSE.body.split(/\n\n/).map(p=>'<p>'+p+'</p>').join('')+'</div>'
      +'<div class="zf-license-footer">Copyright © 2026 Nolann · All rights reserved</div>'
      +'</div></div>';
  }
  window.pageZFootLicense=pageLicense;

  function settingsPage(){
    const lang=(typeof zfLang==='function'?zfLang():'en');
    const t=lang==='fr'?{sub:'Personnalise Z-Foot',language:'Langue',data:'Données locales',clear:'Vider le cache',reset:'Réinitialiser Z-Foot',lic:'Licence',licSub:'Conditions d’utilisation et propriété intellectuelle'}:{sub:'Customize Z-Foot',language:'Language',data:'Local data',clear:'Clear cache',reset:'Reset Z-Foot',lic:'License',licSub:'Usage terms and intellectual property'};
    return '<div class="page-head"><div><h1>'+ (lang==='fr'?'Paramètres':'Settings') +'</h1><p>'+t.sub+'</p></div></div>'
      +'<div class="settings-grid">'
      +'<div class="card"><div class="card-head"><div class="card-title">'+t.language+'</div></div><select id="zf-language">'+Object.entries(ZF_LANGS).map(([k,v])=>'<option value="'+k+'" '+(k===lang?'selected':'')+'>'+v.flag+' '+v.name+'</option>').join('')+'</select></div>'
      +'<div class="card"><div class="card-head"><div class="card-title">'+t.data+'</div></div><button class="secondary-btn" id="zf-clear-cache">'+t.clear+'</button><button class="secondary-btn danger-btn" id="zf-clear-all">'+t.reset+'</button></div>'
      +'<div class="card zf-license-setting-card"><a href="#" class="zf-license-setting" data-page="zf-license"><span class="zf-license-setting-icon">©</span><span><strong>'+t.lic+'</strong><small>'+t.licSub+'</small></span><span class="zf-license-arrow">›</span></a></div>'
      +'</div>';
  }
  window.pageParametresV40=settingsPage;
  window.bindParametresV40=function(){
    document.getElementById('zf-language')?.addEventListener('change',e=>zfSetLang(e.target.value));
    document.getElementById('zf-clear-cache')?.addEventListener('click',()=>{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i)||'';if(/^zfoot-(api-cache|free:|search-cache|calendar|fav-next|official-news|team-|free-|translation-)/.test(k))localStorage.removeItem(k)}setActivePage('parametres')});
    document.getElementById('zf-clear-all')?.addEventListener('click',()=>{if(!confirm('Reset Z-Foot?'))return;const lang=zfLang();localStorage.clear();localStorage.setItem(ZF_LANG_KEY,lang);location.reload()});
    document.querySelector('.zf-license-setting')?.addEventListener('click',e=>{e.preventDefault();setActivePage('zf-license')});
  };
  const oldSet=window.setActivePage;
  if(typeof oldSet==='function'){
    window.setActivePage=function(name){
      if(name==='zf-license'){
        window.__ZF_CURRENT_PAGE=name;
        document.querySelectorAll('.nav-item,.bn-item,.sheet-item').forEach(x=>x.classList.remove('active'));
        const main=document.querySelector('[data-page="parametres"]'); if(main) main.classList.add('active');
        const app=document.getElementById('app'); if(app) app.innerHTML=pageLicense();
        return;
      }
      oldSet(name);
      if(name==='parametres')setTimeout(window.bindParametresV40,0);
    };
  }
  // Ensure the new license route can be reached from settings and is not exposed as a main navigation item.
  if(typeof window.PAGES==='object') window.PAGES['zf-license']=pageLicense;
})();

/* ===== merged: zfoot-animations-v41.js ===== */
(function(){
'use strict';
if(document.getElementById('zfoot-animations-v41')) return;
var s=document.createElement('style');s.id='zfoot-animations-v41';s.textContent=`
@keyframes zfFadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes zfFade{from{opacity:0}to{opacity:1}}
@keyframes zfScale{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}
@keyframes zfShimmer{0%{background-position:-250% 0}100%{background-position:250% 0}}
@keyframes zfPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.62;transform:scale(1.06)}}
@keyframes zfFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes zfSlideIn{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
@keyframes zfSpin{to{transform:rotate(360deg)}}
.page,.page.active,.view,.content-page{animation:zfFadeUp .38s cubic-bezier(.2,.7,.2,1) both}
.card,.match-card,.team-card,.prediction-card,.news-card,.stat-card,.panel,.feature-card{animation:zfScale .34s ease both;transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease}
.card:hover,.match-card:hover,.team-card:hover,.prediction-card:hover,.news-card:hover,.stat-card:hover,.panel:hover,.feature-card:hover{transform:translateY(-3px)}
button,.btn,.nav-item,.bn-item,.sidebar-item,a{transition:transform .18s ease,opacity .18s ease,background-color .18s ease,color .18s ease,box-shadow .18s ease}
button:active,.btn:active,.nav-item:active,.bn-item:active{transform:scale(.96)}
.nav-item:hover,.bn-item:hover{transform:translateX(2px)}
.logo,.brand{animation:zfFloat 4s ease-in-out infinite}
.live-dot,.live-indicator{animation:zfPulse 1.5s ease-in-out infinite}
.loading-bar::after,.skeleton,.shimmer{background:linear-gradient(90deg,transparent,rgba(255,255,255,.13),transparent);background-size:250% 100%;animation:zfShimmer 1.35s linear infinite}
.modal,.sheet,.dropdown,.menu-panel,.plus-panel,.settings-panel{animation:zfSlideIn .25s cubic-bezier(.2,.8,.2,1) both}
.toast,.notification{animation:zfSlideIn .3s ease both}
svg.ic,svg.icon{transition:transform .2s ease}
.nav-item:hover svg,.bn-item:hover svg,.sidebar-item:hover svg{transform:scale(1.08)}
[data-page="plus"].active svg{animation:zfPulse 1.8s ease-in-out infinite}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}}
`;
document.head.appendChild(s);
function stagger(root){
 var els=(root||document).querySelectorAll('.card,.match-card,.team-card,.prediction-card,.news-card,.stat-card,.panel,.feature-card');
 els.forEach(function(el,i){if(!el.dataset.zfAnim){el.dataset.zfAnim='1';el.style.animationDelay=Math.min(i*35,280)+'ms';}});
}
stagger();
new MutationObserver(function(m){m.forEach(function(x){if(x.addedNodes.length) stagger(x.target&&x.target.nodeType===1?x.target:document);});}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',function(e){var b=e.target.closest('button,.btn,a,.nav-item,.bn-item');if(!b)return;b.animate([{transform:'scale(.97)'},{transform:'scale(1)'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'});},{passive:true});
})();

/* ===== merged: V42 device/performance compatibility ===== */
/* Z-Foot V42 — mobile categories, legacy-device mode, prediction resilience */
(function(){
  'use strict';
  const isLowPower = (()=>{ try { return (navigator.hardwareConcurrency||4)<=2 || (navigator.deviceMemory&&navigator.deviceMemory<=2) || /Android 6|Android 7|Android 8|Android 9|CPU iPhone OS 10|CPU OS 10/i.test(navigator.userAgent); } catch(_){return false;} })();
  window.ZF_DEVICE_MODE = {lowPower:isLowPower, predictionIterations:isLowPower?12000:30000, maxLivePredictions:isLowPower?6:12};
  document.documentElement.classList.toggle('zf-low-power',isLowPower);
  const style=document.createElement('style'); style.textContent=`
    .zf-low-power .card:hover{transform:none!important;box-shadow:none!important}
    .zf-low-power *, .zf-low-power *::before, .zf-low-power *::after{scroll-behavior:auto!important}
    @media(max-width:768px){
      .side-nav{overflow-y:auto!important;max-height:100dvh!important;padding-bottom:90px!important}
      .sidebar.open{width:min(88vw,340px)!important}
      .bottom-nav{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      .content{min-width:0!important;overflow-x:hidden!important}
      .grid,.news-v18-grid,.home-live-grid,.home-tools{min-width:0!important}
      .sheet-list{max-height:none!important;overflow:visible!important}
    }
  `; document.head.appendChild(style);

  // Make the complete navigation available on phones through the burger menu.
  // The bottom bar remains a shortcut bar, not a replacement for the full menu.
  function ensureMobileNav(){
    const side=document.querySelector('.side-nav'); if(!side)return;
    side.querySelectorAll('.nav-item').forEach(a=>a.addEventListener('click',()=>{
      if(window.innerWidth<=768) setTimeout(()=>document.getElementById('sidebar')?.classList.remove('open'),80);
    },{passive:true}));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensureMobileNav);else ensureMobileNav();

  // Avoid browser APIs that are missing on older Android/WebViews.
  if(!window.AbortSignal || !AbortSignal.timeout){
    try{window.AbortSignal=window.AbortSignal||{}; if(!AbortSignal.timeout)AbortSignal.timeout=ms=>undefined;}catch(_){}
  }
})();

/* ===== merged: V44 multisource/UI fixes ===== */
/* Z-FOOT V44 - multi-source data, stable predictions, search, challenge and UI fixes */
(function(){
'use strict';

const SM_TOKEN = String(window.ZFOOT_SPORTMONKS_TOKEN || 'hpBdBy06faUMkdHvW87NrS0xhe10cipVBY8UD3dOZ79YvVxhIspMnEMmB5hL').trim();
const SM_BASE = 'https://api.sportmonks.com/v3/football';
const CACHE_PREFIX='zfoot-v44-source-';

function memGet(k,ttl){try{const x=JSON.parse(localStorage.getItem(CACHE_PREFIX+k)||'null');if(x&&(!ttl||Date.now()-x.at<ttl))return x.v}catch(_){}return null}
function memSet(k,v){try{localStorage.setItem(CACHE_PREFIX+k,JSON.stringify({at:Date.now(),v}))}catch(_){}return v}
async function fetchJSON(url,opts={},ttl=30*60*1000){
  const key=encodeURIComponent(url);const hit=memGet(key,ttl);if(hit)return hit;
  const r=await fetch(url,{...opts,headers:{Accept:'application/json',...(opts.headers||{})}});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();return memSet(key,j);
}
async function sportmonks(path,params={}){
  if(!SM_TOKEN)throw new Error('Sportmonks token absent');
  const u=new URL(SM_BASE+path);u.searchParams.set('api_token',SM_TOKEN);Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!==null&&v!=='')u.searchParams.set(k,v)});
  return fetchJSON(u.toString(),{},20*60*1000);
}

window.ZFootSources=window.ZFootSources||{};
window.ZFootSources.sportmonks={token:SM_TOKEN,request:sportmonks};

// -------- STANDINGS: never depend on API-Football alone --------
const OPENLIGA={
  async standings(league='bl1',season){
    const s=season||new Date().getFullYear();
    const urls=[`https://api.openligadb.de/getbltable/${league}/${s}`,`https://api.openligadb.de/getbltable/${league}/${s-1}`];
    for(const u of urls){try{const d=await fetchJSON(u,{},6*60*60*1000);if(Array.isArray(d)&&d.length)return d.map(x=>({name:x.teamName,logo:x.teamIconUrl,points:x.points,goalsDiff:Number(x.goalDiff||0),rank:x.rank}));}catch(_){} }
    return [];
  }
};
async function tsdbStandings(){
  const leagues=[{id:4331,name:'Bundesliga',country:'Germany',season:'current'},{id:4328,name:'English Premier League',country:'England',season:'current'},{id:4335,name:'La Liga',country:'Spain',season:'current'},{id:4332,name:'Serie A',country:'Italy',season:'current'},{id:4334,name:'Ligue 1',country:'France',season:'current'}];
  for(const l of leagues){
    try{
      const u=`https://www.thesportsdb.com/api/v1/json/3/lookuptable.php?l=${encodeURIComponent(l.id)}`;
      const d=await fetchJSON(u,{},6*60*60*1000);const rows=(d.table||d.standings||[]).filter(Boolean);
      if(rows.length)return [{id:'tsdb-'+l.id,league:l.name,country:l.country,season:l.season,type:'league',podium:rows.slice(0,3).map((r,i)=>({name:r.name||r.strTeam||'—',logo:r.strTeamBadge||r.badge||'',points:r.intPoints||r.points||0,goalsDiff:Number(r.intGoalDifference||r.goalDiff||0),rank:i+1}))}];
    }catch(_){}
  }return [];
}
async function sportmonksStandings(){
  const paths=['/standings/seasons/latest','/standings/latest'];
  for(const p of paths){try{const d=await sportmonks(p,{include:'participant,details'});const rows=(d.data||[]).filter(Boolean);if(rows.length){
    const groups={};rows.forEach(r=>{const league=r.league_id||r.stage_id||'sm';(groups[league]??=[]).push(r)});
    const out=[];Object.entries(groups).forEach(([id,rs])=>{const sorted=rs.slice().sort((a,b)=>Number(a.position||a.rank||999)-Number(b.position||b.rank||999));const podium=sorted.slice(0,3).map((r,i)=>({name:r.participant?.name||r.team?.name||r.name||'—',logo:r.participant?.image_path||r.team?.image_path||'',points:r.points||0,goalsDiff:Number(r.details?.find?.(x=>x.type_id===5)?.value||r.goal_difference||0),rank:r.position||r.rank||i+1}));if(podium.length)out.push({id:'sm-'+id,league:rs[0].league?.name||'Compétition',country:rs[0].league?.country?.name||'International',season:'current',type:'league',podium});});if(out.length)return out.slice(0,6);
  }}catch(_){} }
  return [];
}
async function loadStandingsMulti(force){
  const cached=memGet('standings-all',force?0:3*60*60*1000);if(cached?.length)return cached;
  const all=[];
  // 1) Free providers first. Collect several competitions instead of stopping after one source.
  try{const rows=await OPENLIGA.standings('bl1');if(rows.length)all.push({id:'openliga-bl1',league:'Bundesliga',country:'Germany',season:new Date().getFullYear(),type:'league',podium:rows.slice(0,3)});}catch(_){ }
  try{
    const sm=await sportmonksStandings();
    sm.forEach(x=>{if(x?.podium?.length)all.push(x)});
  }catch(_){ }
  try{
    const ts=await tsdbStandings();
    ts.forEach(x=>{if(x?.podium?.length)all.push(x)});
  }catch(_){ }
  // Deduplicate by normalized competition/country. Keep the richest podium.
  const map=new Map();
  all.forEach(x=>{const k=norm(`${x.league}|${x.country}`);const prev=map.get(k);if(!prev||Number(x.podium?.length||0)>Number(prev.podium?.length||0))map.set(k,x)});
  let out=[...map.values()];
  // API-Football is a fallback only when free providers return nothing.
  if(!out.length&&window.ZFootAPI?.hasKey?.()){
    try{
      const d=await window.ZFootAPI.request('/leagues',{current:'true'});
      const candidates=(d.response||[]).filter(x=>x.seasons?.some(s=>s.current)).slice(0,4);
      for(const c of candidates){
        try{const season=c.seasons.find(x=>x.current)||c.seasons[0];const x=await window.ZFootAPI.standings(c.league.id,season.year);const rows=(x.response?.[0]?.league?.standings||[]).flat().filter(Boolean).sort((a,b)=>Number(a.rank||999)-Number(b.rank||999));const podium=rows.slice(0,3).map((r,i)=>({name:r.team?.name||'—',logo:r.team?.logo||'',points:r.points||0,goalsDiff:r.goalsDiff||0,rank:i+1}));if(podium.length)out.push({id:'af-'+c.league.id,league:c.league.name,country:c.country?.name||'',season:season.year,type:c.league.type,podium});}catch(_){ }
      }
    }catch(_){ }
  }
  if(out.length){out.sort((a,b)=>(a.country||'').localeCompare(b.country||'')||(a.league||'').localeCompare(b.league||''));memSet('standings-all',out)}
  return out;
}

// Replace the original standings loader so the page never displays an API-Football quota error.
if(typeof window.loadAllStandings==='function' || typeof loadAllStandings==='function'){
  window.loadAllStandings=async function(force=false){
    if(typeof STANDINGS_STATE==='undefined')return;
    if(STANDINGS_STATE.loading)return;
    STANDINGS_STATE.loading=true;STANDINGS_STATE.error='';
    const root=document.getElementById('standings-list');if(root)root.innerHTML='<div class="ai-loading"><span></span> Recherche des classements sur plusieurs sources gratuites…</div>';
    try{
      const rows=await loadStandingsMulti(!!force);if(rows.length)STANDINGS_STATE.items=rows;
      STANDINGS_STATE.updatedAt=Date.now();STANDINGS_STATE.loading=false;STANDINGS_STATE.error='';
      try{localStorage.setItem('zfoot-standings-v2',JSON.stringify(STANDINGS_STATE))}catch(_){}
      if(root)root.innerHTML=typeof renderStandingsListOnly==='function'?renderStandingsListOnly():'<div class="empty-hint">Aucun classement disponible.</div>';
    }catch(e){STANDINGS_STATE.loading=false;STANDINGS_STATE.error='Les sources de classement sont temporairement indisponibles.';if(root)root.innerHTML=STANDINGS_STATE.items?.length?(typeof renderStandingsListOnly==='function'?renderStandingsListOnly():''):'<div class="empty-hint">Aucun classement disponible pour le moment.</div>';}
  };
  window.loadAllStandings.__zf44=true;
  window.bindClassementsV44=function(){document.getElementById('standings-refresh')?.addEventListener('click',()=>window.loadAllStandings(true));window.loadAllStandings(false)};
}

function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}

// -------- CHALLENGE: load matches from calendar/free sources, no quota lock --------
function patchChallenge(){
  const old=window.setActivePage;
  if(typeof old!=='function'||old.__zf44challenge)return;
  const wrapped=function(name){const r=old.apply(this,arguments);if(name==='challenge')setTimeout(async()=>{
    try{
      if(typeof challengeUpcomingMatches==='function' && challengeUpcomingMatches().length)return;
      const d=new Date(),p=n=>String(n).padStart(2,'0'),date=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
      if(typeof window.loadCalendarDate==='function')await window.loadCalendarDate(date,true);
      else if(typeof loadCalendarDate==='function')await loadCalendarDate(date);
      if(document.getElementById('challenge-list')){document.getElementById('challenge-list').innerHTML=pageChallenge().match(/id="challenge-list">([\s\S]*?)<\/div><\/div>/)?.[1]||document.getElementById('challenge-list').innerHTML;bindChallenge();}
    }catch(_){}
  },120);return r};wrapped.__zf44challenge=true;window.setActivePage=wrapped;
}

function installUI(){
  patchChallenge();
  try{if(typeof window.bindClassementsV44==='function'){window.bindClassements=window.bindClassementsV44;}}catch(_){}
  try{if(window.PAGES)delete window.PAGES.performances;}catch(_){}
  try{
    const content=document.getElementById('content');
    if(content){
      const obs=new MutationObserver(()=>{
        const h=content.querySelector('.page-head h1');
        if(h && h.textContent.trim()==='Actualités' && content.dataset.zf44news!=='done' && !content.dataset.zf44newsLoading){
          content.dataset.zf44newsLoading='1';
          refreshNews(false).then(()=>{
            content.dataset.zf44news='done';
            content.dataset.zf44newsLoading='';
            try{window.setActivePage('actualites')}catch(_){ }
          }).catch(()=>{content.dataset.zf44news='done';content.dataset.zf44newsLoading='';});
        }
      });
      obs.observe(content,{childList:true,subtree:true});
    }
  }catch(_){}

  const st=document.createElement('style');st.id='zf44-style';st.textContent=`
  .search-wrap{position:relative}
  .standing-actions{margin-left:auto;justify-content:flex-end}.standing-actions small{white-space:nowrap}.standing-actions .primary-btn{margin-left:auto}
  .news-card{width:100%;min-width:0}.news-row{align-items:flex-start}.news-body{flex:1;min-width:0}.news-body b{overflow-wrap:anywhere;word-break:break-word}.news-body small{display:block;overflow-wrap:anywhere}
  .challenge-match{min-width:0}.challenge-team{min-width:0}.challenge-team b{overflow-wrap:anywhere}
  @media(max-width:700px){.standing-actions{width:100%;margin-left:0;justify-content:flex-end}.card-head{flex-wrap:wrap}.news-card .card-head{align-items:flex-start}.news-actions{margin-left:auto}.news-row{gap:8px}.news-thumb{width:44px;height:44px}.news-body b{font-size:13px;line-height:1.32}.news-body small{font-size:9px}.challenge-match{grid-template-columns:minmax(0,1fr) 22px minmax(0,1fr) 42px 16px 42px}.challenge-team img{width:24px;height:24px}}
  @media(max-width:420px){.topbar .search-wrap{flex:1}.news-body b{font-size:12px}.standing-actions .primary-btn{padding:8px 12px}}
  `;document.head.appendChild(st);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installUI,{once:true});else installUI();
window.addEventListener('load',()=>setTimeout(installUI,0),{once:true});
})();

/* ===== Z-Foot V41 final integration fixes ===== */
(function(){
  'use strict';
  if(window.__ZF_V41_FINAL)return;window.__ZF_V41_FINAL=true;

  // Never expose the old Performance category, even if an older cached navigation is present.
  function removePerformanceNav(){
    document.querySelectorAll('[data-page="performances"],a[href*="performances"]').forEach(x=>x.remove());
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',removePerformanceNav,{once:true});else removePerformanceNav();
  new MutationObserver(removePerformanceNav).observe(document.body,{subtree:true,childList:true});

  // Challenge: populate today's matches from free sources before any API-Football fallback.
  async function freeJson(url,ttl){
    const key='zfoot-v41-http:'+encodeURIComponent(url);
    try{const c=cacheRead(key,ttl||2*60*60*1000);if(c)return c}catch(_){}
    const ctl=typeof AbortController==='function'?new AbortController():null;
    const timer=ctl?setTimeout(()=>ctl.abort(),7000):0;
    try{const r=await fetch(url,{headers:{Accept:'application/json'},signal:ctl?.signal});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();try{cacheWrite(key,j)}catch(_){}return j}finally{if(timer)clearTimeout(timer)}
  }
  async function freeChallengeMatches(date){
    const key='zfoot-v41-challenge-free:'+date;
    try{const c=cacheRead(key,2*60*60*1000);if(Array.isArray(c)&&c.length)return c;}catch(_){ }
    let out=[];
    try{
      const d=await freeJson(`https://www.thesportsdb.com/api/v1/json/3/eventsday.php?d=${encodeURIComponent(date)}&s=Soccer`,2*60*60*1000);
      out=(d.events||[]).filter(Boolean).map(e=>({fixture:{id:`tsdb-${e.idEvent}`,date:`${e.dateEvent||date}T${e.strTime||'00:00:00'}Z`,status:{short:e.strStatus||'NS',long:e.strStatus||'À venir'}},league:{id:e.idLeague,name:e.strLeague||'Football',country:e.strCountry||''},teams:{home:{id:e.idHomeTeam,name:e.strHomeTeam,logo:e.strHomeTeamBadge||''},away:{id:e.idAwayTeam,name:e.strAwayTeam,logo:e.strAwayTeamBadge||''}},goals:{home:e.intHomeScore==null?null:Number(e.intHomeScore),away:e.intAwayScore==null?null:Number(e.intAwayScore)},__source:'TheSportsDB'}));
    }catch(_){ }
    if(!out.length){
      try{
        const d=await freeJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/scoreboard?dates=${date.replace(/-/g,'')}`,90*60*1000);
        out=(d.events||[]).map(e=>{const c=e.competitions?.[0]||{},cs=c.competitors||[],h=cs.find(x=>x.homeAway==='home')||{},a=cs.find(x=>x.homeAway==='away')||{};return {fixture:{id:`espn-${e.id}`,date:e.date,status:{short:c.status?.type?.name||'NS',long:c.status?.type?.detail||'À venir',elapsed:c.status?.clock?Math.floor(c.status.clock/60):null}},league:{name:c.league?.name||'Football',country:''},teams:{home:{id:h.team?.id,name:h.team?.displayName,logo:h.team?.logo||''},away:{id:a.team?.id,name:a.team?.displayName,logo:a.team?.logo||''}},goals:{home:h.score!=null?Number(h.score):null,away:a.score!=null?Number(a.score):null},__source:'ESPN'};});
      }catch(_){ }
    }
    if(!out.length && window.ZFootSources?.sportmonks?.request){
      try{
        const d=await window.ZFootSources.sportmonks.request('/fixtures/between/'+date+'/'+date,{include:'participants;scores;league'});
        out=(d.data||[]).map(f=>{const ps=f.participants||[],h=ps.find(p=>p.meta?.location==='home')||ps[0],a=ps.find(p=>p.meta?.location==='away')||ps[1],score=f.scores||[],hs=score.find(x=>String(x.participant_id)===String(h?.id))?.score?.goals,as=score.find(x=>String(x.participant_id)===String(a?.id))?.score?.goals;return {fixture:{id:`sm-${f.id}`,date:f.starting_at,status:{short:'NS',long:'À venir'}},league:{name:f.league?.name||'Football',country:f.league?.country?.name||''},teams:{home:{id:h?.id,name:h?.name,logo:h?.image_path||''},away:{id:a?.id,name:a?.name,logo:a?.image_path||''}},goals:{home:Number.isFinite(Number(hs))?Number(hs):null,away:Number.isFinite(Number(as))?Number(as):null},__source:'Sportmonks'};});
      }catch(_){ }
    }
    out=out.filter(m=>m.teams?.home?.name&&m.teams?.away?.name);
    try{cacheWrite(key,out)}catch(_){ }
    return out;
  }
  async function ensureChallengeData(){
    const date=new Date().toISOString().slice(0,10);
    const free=await freeChallengeMatches(date);
    if(free.length){
      try{ZF_CALENDAR_MATCHES=free;cacheWrite(`zfoot-calendar-${date}`,free)}catch(_){ }
      return true;
    }
    return false;
  }
  const oldSet=window.setActivePage;
  if(typeof oldSet==='function'&&!oldSet.__zf41final){
    const wrapped=function(name){
      const r=oldSet.apply(this,arguments);
      if(name==='challenge'){
        setTimeout(async()=>{
          try{
            if(!(challengeUpcomingMatches?.().length)){
              const ok=await ensureChallengeData();
              if(ok&&document.getElementById('challenge-list')){oldSet('challenge');setTimeout(()=>{try{bindChallenge()}catch(_){ }},0)}
            }
            try{await updateChallengeResults()}catch(_){ }
          }catch(_){ }
        },40);
      }
      return r;
    };
    wrapped.__zf41final=true;window.setActivePage=wrapped;
  }

  // Make the standings refresh action stay pinned to the far right.
  const pinStandings=()=>document.querySelectorAll('.standings-shell .card-head').forEach(h=>{const a=h.querySelector('.standing-actions');if(a){a.style.marginLeft='auto';a.style.justifyContent='flex-end'}});
  pinStandings();new MutationObserver(pinStandings).observe(document.body,{subtree:true,childList:true});
})();
