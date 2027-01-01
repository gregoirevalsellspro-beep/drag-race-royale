/* Drag Race Royale — multijoueur en ligne simultané (2 à 4 joueurs, peer-to-peer)
   - Chaque épisode : l'hôte fige le début de l'épisode (même défi, mêmes équipes, même catégorie)
     et l'envoie à tout le monde. Chacun joue sa queen EN MÊME TEMPS sur son téléphone.
   - Chaque écran attend que tous les joueurs aient fait leur choix (« En attente de… »).
   - Les choix des autres (tenue + phrase d'entrée…) apparaissent dans ta partie.
   - Quand tout le monde a fini son défi et son runway, les résultats sont fusionnés chez l'hôte,
     puis runway, jury, classement, lip sync et élimination se jouent sur un écran commun :
     chacun valide « Suite », et les décisions de lip sync se prennent chacune son tour. */
(function(){
'use strict';
const LIBS=['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js','https://cdn.jsdelivr.net/npm/morphdom@2.7.4/dist/morphdom-umd.min.js'];
const ICE={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'turn:openrelay.metered.ca:80',username:'openrelayproject',credential:'openrelayproject'},{urls:'turn:openrelay.metered.ca:443',username:'openrelayproject',credential:'openrelayproject'},{urls:'turn:openrelay.metered.ca:443?transport=tcp',username:'openrelayproject',credential:'openrelayproject'}]}};
const NOMERGE=['lala','smack','finale','ts2'];
const MP=window.MP={on:false,role:null,me:null,code:null,peer:null,conn:null,conns:{},players:{},fmt:'classique',mode:'lobby',out:{},gone:{},skip:{},epKey:null,P0:'h',seed:1,seen:{},seenOf:{},pf:{},lastSK:null,curK:null,curN:0,done:{},entries:{},pre:null,hit:false,merging:false,votes:{},dv:0,turnOv:null,started:false,view:'home'};
const $$=id=>document.getElementById(id);
const Qid=id=>Q.find(x=>x.id===id);
const qn=id=>{const x=Qid(id);return x?x.name:id};
const plist=()=>Object.keys(MP.players).sort((a,b)=>a==='h'?-1:b==='h'?1:a<b?-1:1);
const qOf=p=>(MP.players[p]||{}).q;
const pOf=qid=>plist().find(p=>qOf(p)===qid);
const pname=p=>(MP.players[p]||{}).name||(p==='h'?'Joueur 1':'Joueur');
const alive=()=>plist().filter(p=>qOf(p)&&!MP.out[qOf(p)]&&!MP.gone[p]);
const humanQs=()=>alive().map(qOf);
function loadLibs(){return Promise.all(LIBS.map(u=>new Promise((ok,ko)=>{if(document.querySelector('script[src="'+u+'"]'))return ok();const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>ko(new Error('lib'));document.head.appendChild(s)})))}
function say(m){try{toast(m)}catch(e){}}
function bcast(o){for(const p in MP.conns){try{const c=MP.conns[p];if(c&&c.open)c.send(o)}catch(e){}}}
function toHost(o){try{if(MP.conn&&MP.conn.open)MP.conn.send(o)}catch(e){}}
function sendAll(o){MP.role==='h'?bcast(o):toHost(o)}
let rev=null,revN=0;
function revMap(){const n=Object.keys(PK).length;if(!rev||n!==revN){rev={};for(const k in PK)rev[PK[k]]=k;revN=n}return rev}
function packOut(h){if(!h||h.indexOf('blob:')<0)return h;const r=revMap();return h.replace(/blob:[^"')\s&]+/g,u=>r[u]?'pk::'+r[u]:u)}
function packIn(h){return !h||h.indexOf('pk::')<0?h:h.replace(/pk::([^"')\s&]+)/g,(m,k)=>PK[k]||k)}

/* ================= Hasard partagé : même tirage sur tous les téléphones ================= */
function hsh(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function seeded(key){let a=hsh(MP.seed+'|'+key);return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function withR(r,fn){const o=Math.random;Math.random=r;try{return fn()}finally{Math.random=o}}
function skey(){return (typeof EPN==='function'?EPN():0)+'|'+W.step+'|'+(W.i||0)+'|'+(W.oi||0)+'|'+(W.hi||0)+'|'+(W.tsi||0)}
function sOrder(key){const r=seeded('ord|'+EPN()+'|'+key),a=CQ().map(x=>x.id);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
window.mpOrder=function(key){return sOrder(key).map(Qid)};
window.mpFact=function(qid){const p=pOf(qid);if(!p||p===engP()||!alive().includes(p))return null;return MP.pf[p]||null};
function myFacts(){const f={look:W.look,line:W.line,shootSc:W.shootSc,sync:MP.sync||{}};try{if(W.myTS){const r=Object.assign({},W.myTS);delete r.q;r.t=W.tal;r.look=W.tLook;f.ts=JSON.parse(JSON.stringify(r))}}catch(e){}return f}
/* mini challenge : classement calculé pareil partout, avec les vrais scores des joueurs */
function installShared(){if(window._mpSh)return;window._mpSh=1;
 const mc0=mcScores;mcScores=function(me){if(!MP.on||MP.mode!=='engine')return mc0.apply(this,arguments);
  return CQ().map(x=>{const r=seeded('mc|'+EPN()+'|'+x.id);const f=x.id===me.id?{shootSc:W.shootSc,look:W.look}:mpFact(x.id);let look,fit;
   if(f&&f.shootSc!=null){look=f.look||bestLook(x.id);fit=f.shootSc*.75}else{look=withR(r,()=>bestLook(x.id));fit=18+r()*16}
   return {q:x,look,s:x.st[7]*4+fit+r()*10}}).sort((a,b)=>b.s-a.s)};
}
/* talent show : même ordre partout, vrais numéros des joueurs, la gagnante du mini challenge passe en dernière */
window.mpTS=function(){const q=W.q,me=W.myTS;let ids=sOrder('ts');const mw=W.res&&W.res[0]&&W.res[0].q.id;if(mw&&ids.includes(mw)){ids=ids.filter(x=>x!==mw);ids.push(mw)}
 return ids.map(id=>{const o=Qid(id);if(id===q.id){const r=Object.assign({},me);return Object.assign(r,{q,t:W.tal,look:W.tLook})}
  const f=mpFact(id);if(f&&f.ts)return Object.assign({},f.ts,{q:o});
  const r=seeded('ts|'+EPN()+'|'+id);return withR(r,()=>{const ti=Math.floor(Math.random()*3),t=TAL[o.id][ti];const used=[bestLook(o.id)];const look=((TALLOOK[o.id]||[])[ti]||[]).find(n=>!used.includes(n))||bestFor(o.id,t[3],used);const fit=costumeFit(o.id,look,t[3]);const sc=talentScore(o,t,Math.random()<.5?'safe':'big',null,fit);return Object.assign({q:o,t,look},sc)})})};

/* ================= Valeurs partagées entre joueurs ================= */
window.mpAllQ=()=>plist().map(qOf).filter(Boolean);
window.mpShH=()=>(MP.on&&MP.role==='h'&&MP.mode==='shared')?alive().map(qOf).filter(Boolean):[];
window.mpOn=()=>!!(MP.on&&MP.mode==='engine');
function liveH(){return alive().filter(p=>!MP.skip[p])}
window.mpHumans=()=>liveH().map(qOf);
window.mpIsH=id=>mpOn()&&mpHumans().includes(id);
function getV(p,key){return p===engP()?(MP.sync||{})[key]:(((MP.pf[p]||{}).sync)||{})[key]}
window.mpPub=function(key,val){if(!mpOn())return;MP.sync=MP.sync||{};MP.sync[key]=val;sendWant()};
function waitOn(miss){MP.syncMiss=miss;MP.pending=true;paint();p0St();return false}
/* valeur d'une queen jouée par un joueur (false = on attend) */
window.mpFrom=function(key,qid){if(!mpOn())return null;const p=pOf(qid);if(!p||!liveH().includes(p))return null;const v=getV(p,key);if(v===undefined)return waitOn([p]);return v};
/* chaque joueur donne sa valeur : {queen: valeur} (false = on attend) */
window.mpSync=function(key,val){if(!mpOn())return null;MP.sync=MP.sync||{};if(val!==undefined&&!(key in MP.sync)){MP.sync[key]=val;sendWant()}const out={},miss=[];liveH().forEach(p=>{const v=getV(p,key);if(v===undefined)miss.push(p);else out[qOf(p)]=v});if(miss.length)return waitOn(miss);return out};
/* structure calculée par l'appareil de référence (même tirages pour tout le monde) + la part réelle de chaque joueur */
window.mpShare=function(key,local,own){if(!mpOn())return null;MP.sync=MP.sync||{};if(engP()===MP.P0&&!((key+'#h') in MP.sync)){MP.sync[key+'#h']=drrSer(local)}
 const o=mpSync(key+'#o',own===undefined?null:own);if(o===false)return false;const hp=MP.P0;let h=getV(hp,key+'#h');if(h===undefined){if(!liveH().includes(hp))h=drrSer(local);else return waitOn([hp])}
 MP.syncMiss=null;return {h:drrDes(h),o}};
window.mpWith=function(key,fn){return withR(seeded('w|'+EPN()+'|'+key),fn)};
window.mpR=function(key){return seeded('r|'+EPN()+'|'+key)()};
window.mpOnce=function(key){MP.done1=MP.done1||{};if(MP.done1[key])return false;MP.done1[key]=1;return true};
/* classement : mêmes notes pour l'ordinateur, vraies notes des joueurs */
window.mpRank=function(key,arr,field){if(!mpOn()||!arr)return null;const me=arr.find(x=>x.q.id===W.q.id);const r=mpShare(key,arr.map(x=>[x.q.id,x[field]]),me?me[field]:null);if(r===false)return false;const hm=Object.fromEntries(r.h);arr.forEach(x=>{const id=x.q.id;if(r.o[id]!=null)x[field]=r.o[id];else if(hm[id]!=null)x[field]=hm[id]});arr.sort((a,b)=>b[field]-a[field]||(a.q.id<b.q.id?-1:1));return true};

window.mpRankE=function(key,arr,field){if(!mpOn()||!arr)return null;const me=arr.find(x=>x.q.id===W.q.id);const r=mpShare(key,arr,me?drrSer(me):null);if(r===false)return false;if(!mpOnce(key))return true;
 const out=r.h.map(x=>{const v=r.o[x.q.id];return v?drrDes(v):x});out.sort((a,b)=>b[field]-a[field]||(a.q.id<b.q.id?-1:1));arr.length=0;out.forEach(x=>arr.push(x));return true};
window.mpResMap=function(key,map){if(!mpOn()||!map)return null;const r=mpShare(key,map,map[W.q.id]);if(r===false)return false;if(!mpOnce(key))return true;Object.assign(map,r.h);Object.entries(r.o).forEach(([id,v])=>{if(v!=null)map[id]=v});return true};
/* les autres passages : tous les joueurs + la meilleure et la moins bonne de l'ordinateur */
window.mpPick=function(list,sc){const ai=list.filter(z=>!mpIsH(z.x.id)).sort((a,b)=>sc(b)-sc(a)),keep=[ai[0],ai[ai.length-1]];return list.filter(z=>mpIsH(z.x.id)||keep.includes(z))};
window.mpPts=function(key,map){if(!mpOn()||!map)return null;const r=mpShare(key,map,map[W.q.id]);if(r===false)return false;if(!mpOnce(key))return true;Object.assign(map,r.h);Object.entries(r.o).forEach(([id,v])=>{if(v!=null)map[id]=v});return true};
/* pub : spots identiques, chaque équipe avec un joueur garde ses vrais choix */
window.mpPubSync=function(){const P=W.pb,q=W.q,pk=t=>({tone:t.tone,sl:t.sl,mus:t.mus,fig:t.fig,gag:t.gag,gagOk:t.gagOk,score:t.score,role:t.role,myst:t.myst,p:t.p&&t.p.n});
 const r=mpShare('pubtv',{teams:P.teams.map(pk),res:P.res},{ti:P.my,team:pk(P.teams[P.my]),res:P.res[q.id]});if(r===false)return false;if(!mpOnce('pubtv'))return true;
 const put=(t,d)=>{Object.assign(t,d);const p=PRODS.find(z=>z.n===d.p);if(p)t.p=p};
 r.h.teams.forEach((d,i)=>{if(P.teams[i])put(P.teams[i],d)});Object.assign(P.res,r.h.res);
 const order=plist().slice().reverse();order.forEach(p=>{const v=r.o[qOf(p)];if(!v)return;if(P.teams[v.ti])put(P.teams[v.ti],v.team);if(v.res)P.res[qOf(p)]=v.res});
 const rr=seeded('porder|'+EPN()),o=P.teams.map((t,i)=>i);for(let i=o.length-1;i>0;i--){const j=Math.floor(rr()*(i+1));[o[i],o[j]]=[o[j],o[i]]}P.order=o;P.ti=0;return true};
/* distribution des rôles : rôles de l'ordinateur identiques + vrai rôle de chaque joueur */
window.mpRoles=function(key,map,lookup){if(!mpOn()||!map)return null;const ids=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v&&v.id]));
 const r=mpShare(key,ids(map),map[W.q.id]?map[W.q.id].id:null);if(r===false)return false;if(!mpOnce(key))return true;
 const all={};Object.values(map).forEach(v=>{if(v)all[v.id]=v});(lookup||[]).forEach(v=>{if(v)all[v.id]=v});const m=r.h;
 plist().forEach(p=>{const qid=qOf(p),rid=r.o[qid];if(rid==null||!(qid in m))return;const prev=m[qid];if(prev===rid)return;const holder=Object.keys(m).find(k=>k!==qid&&m[k]===rid&&!mpIsH(k));if(holder)m[holder]=prev;m[qid]=rid});
 Object.keys(m).forEach(k=>{if(all[m[k]])map[k]=all[m[k]]});return true};
/* girl group : la capitaine jouée par un joueur choisit vraiment */
window.mpGGDraft=function(){const q=W.q;while(W.pool.length){const t=W.picks%2,cap=W.teams[t][0];if(cap.id===q.id)return true;let p;
 if(mpIsH(cap.id)){const v=mpFrom('gpick'+W.picks,cap.id);if(v===false)return false;p=W.pool.find(x=>x.id===v)||W.pool[0]}else p=W.pool.slice().sort((a,b)=>ggVal(b)-ggVal(a))[0];
 W.teams[t].push(p);W.pool=W.pool.filter(x=>x!==p);W.picks++}return true};

/* ================= Barrière : on attend que tout le monde arrive aux moments communs ================= */
const SHARED=/^(other|host|mcres|ts_ann|ts_stage|ts_others|rw_intro|shemail)$|_(title|back|night|host|stage|ann|rwintro|others)$/;
function engP(){return MP.role==='h'?MP.P0:MP.me}
function waitingFor(){if(MP.syncMiss&&MP.syncMiss.length)return MP.syncMiss.filter(p=>liveH().includes(p));if(!MP.curK||MP.force===MP.curK+'#'+MP.curN)return [];const me=engP();return alive().filter(p=>p!==me&&!MP.done[p]&&!MP.skip[p]&&((MP.seenOf[p]||{})[MP.curK]||0)<MP.curN)}
function sendWant(){const me=engP(),f=myFacts();if(MP.role==='h'){MP.seenOf[me]=MP.seen;MP.pf[me]=f;barCast()}else toHost({t:'want',p:me,seen:MP.seen,f})}
function barCast(){bcast({t:'bar',s:MP.seenOf,d:MP.done,f:MP.pf});refreshWait()}
function refreshWait(){p0St();if(MP.pending&&MP.mode==='engine'){MP.syncMiss=null}if(MP.pending&&MP.mode==='engine'&&!waitingFor().length){MP.pending=false;try{wdraw()}catch(e){console.warn(e)}}else paint()}
function stepTick(){if(W.step==='other_next'){if(W.i<W.others.length-1){W.i++;W.step='other'}else{W.step='host';W.hi=0}}
 if(W.step==='tso_next'&&W.oTS){if(W.oi<W.oTS.length-1){W.oi++;W.step='ts_others'}else W.step='rw_intro'}
 const sk=W.step+'|'+(W.i||0)+'|'+(W.oi||0);if(sk===MP.lastSK)return;MP.lastSK=sk;
 if(SHARED.test(W.step)){MP.seen[sk]=(MP.seen[sk]||0)+1;MP.curK=sk;MP.curN=MP.seen[sk];MP.waitT=Date.now()}else MP.curK=null;sendWant()}
setInterval(()=>{if(MP.on&&MP.mode==='engine'&&(MP.pending||waitingFor().length))paint()},2000);
/* écrans de spectacle : on reste sur le même écran que les autres (même numéro de passage) */
const SHOW=/^(other|ts_others|p_tv|g_perf|r_others|u_others|m_show|a_shoot|bb_perf|jt_seg|s_game|f_meet|f_lip|x_clip)$/;
function contentKey(){const wk=$$('wk');if(!wk)return '';return [...wk.querySelectorAll('.cnt,.wtop .k')].map(e=>e.textContent.replace(/\([^)]*\)/g,'').trim()).join('|')}
function showTick(){if(MP.pending||!SHOW.test(W.step||''))return;{const wk=$$('wk');if(wk&&wk.querySelector('.opt,.cell[data-n],.pt,#lgo')){if(MP.curK&&MP.curK.startsWith('S|'))MP.curK=null;return}}const IX={other:()=>W.i,ts_others:()=>W.oi,p_tv:()=>(W.pb||{}).ti,g_perf:()=>W.ti,r_others:()=>(W.ro||{}).oi,u_others:()=>(W.su||W.u||{}).oi,a_shoot:()=>W.si,jt_seg:()=>(W.jt||{}).si,s_game:()=>[(W.sn||{}).qi,(W.sn||{}).ph].join('.'),f_meet:()=>W.bi,f_lip:()=>W.bi,x_clip:()=>(W.x||{}).ci};const ck='S|'+W.step+'|'+contentKey()+'|'+(IX[W.step]?IX[W.step]():'');if(ck===MP.lastCK)return;MP.lastCK=ck;MP.seen[ck]=(MP.seen[ck]||0)+1;MP.curK=ck;MP.curN=MP.seen[ck];MP.waitT=Date.now();sendWant()}
let rOrig=null;function rRestore(){if(rOrig){Math.random=rOrig;rOrig=null}}
document.addEventListener('click',e=>{if(!MP.on||MP.mode!=='engine'||typeof W==='undefined'||!W)return;const wk=$$('wk');if(!wk||!wk.contains(e.target))return;rRestore();rOrig=Math.random;Math.random=seeded('c|'+skey());setTimeout(rRestore,0)},true);
window.addEventListener('click',()=>rRestore(),false);

/* ================= Bandeau ================= */
function decisionScreen(){const wk=$$('wk');return !!(wk&&wk.querySelector('.opt,.cell[data-n],.aslp,.lpb,#lgo'))}
function turnP(){if(MP.turnOv)return MP.turnOv;return (typeof W!=='undefined'&&W&&W.q)?pOf(W.q.id):null}
function paint(st){const bar=$$('mpbar'),wk=$$('wk');if(!bar||!wk||!MP.started)return;
 if(!st){if(MP.role==='h'&&MP.mode==='shared')st=sharedState();else if(MP.mode==='engine'){st=MP.role==='h'&&MP.P0!=='h'?{k:'watch'}:{k:(MP.pending||waitingFor().length)?'wait':'mine',wf:waitingFor()}}else st=MP.gst||{k:'watch'}}
 const meQ=qOf(MP.me),out=meQ&&MP.out[meQ];let html='',cls='on ',block=false;
 const names=a=>a.map(pname).join(', ');
 if(st.k==='mine'){html=`<b>✨ À toi</b> · ${qn(meQ)}`;cls+='mine'}
 else if(st.k==='wait'){html=`<b>⏳ En attente</b> de ${names(st.wf||[])}…`+(MP.role&&MP.mode==='engine'&&Date.now()-(MP.waitT||0)>25000?' <button class="mprc" id="mpskip">Continuer</button>':'');cls+='wait';block=true}
 else if(st.k==='gm'){const me=MP.me==='h';html=me?`<b>👉 Tu fais avancer</b> · pour tout le monde`:`<b>👀 ${pname('h')} fait avancer</b>`;cls+=me?'mine':'wait';block=!me}
 else if(st.k==='priv'){html=`<b>🤫 En coulisses</b> · tes choix restent secrets`;cls+='mine'}
 else if(st.k==='privw'){html=`<b>🤫 Choix faits</b> · en attente de ${names(st.wf||[])}…`;cls+='wait';block=true}
 else if(st.k==='entries'){html=`<b>✅ Semaine terminée</b> · en attente de ${names(st.wf||[])}…`;cls+='wait';block=true}
 else if(st.k==='turn'){const mine=st.p===MP.me;html=mine?`<b>✨ À toi de choisir</b> · ${qn(qOf(st.p))}`:`<b>⏳ Au tour de ${pname(st.p)}</b> · ${qn(qOf(st.p))}`;cls+=mine?'mine':'wait';block=!mine}
 else if(st.k==='vote'){const A=alive(),wf=st.wf||[],waitMe=wf.includes(MP.me);html=out||!A.includes(MP.me)?`<b>👀 Tu regardes la suite</b>`:waitMe?`<b>👉 À toi de valider</b> · ${A.length-wf.length}/${A.length} prêtes`:`<b>✅ Prête</b> · en attente de ${names(wf)}…`;cls+=waitMe&&!out?'mine':'wait';block=out||!waitMe}
 else {html=out?`<b>👀 Tu es éliminée</b> · tu regardes la saison`:`<b>👀 En direct</b>`;cls+='wait';block=true}
 bar.className=cls;bar.innerHTML=html;wk.classList.toggle('mpwait',block);const sk=$$('mpskip');if(sk)sk.onclick=()=>{MP.force=MP.curK+'#'+MP.curN;refreshWait()}}
function sharedState(){if(decisionScreen()||MP.turnOv){return {k:'turn',p:turnP()}}return {k:'gm'}}
function p0St(){if(MP.role!=='h'||MP.mode!=='engine'||MP.P0==='h')return;const c=MP.conns[MP.P0];if(c&&c.open)try{c.send({t:'st',st:{k:(MP.pending||waitingFor().length)?'wait':'mine',wf:waitingFor()},out:MP.out})}catch(e){}}
function hostPaintAll(){if(MP.role!=='h')return;const st=MP.mode==='shared'?sharedState():null;if(st)bcast({t:'st',st,out:MP.out});paint(st||undefined)}

/* ================= Hôte : écran commun (miroir) ================= */
let domT=null,lastDom='';
function pushDom(force){if(MP.role!=='h'||!MP.on||MP.mode==='priv')return;if(domT&&!force)return;clearTimeout(domT);domT=setTimeout(()=>{domT=null;if(!(MP.mode==='shared'||(MP.mode==='engine'&&MP.P0!=='h')||Object.keys(MP.out).length))return;const wk=$$('wk');if(!wk)return;const h=packOut(wk.innerHTML),st=wk.getAttribute('style')||'';const key=h+'|'+st;if(!force&&key===lastDom)return;lastDom=key;const he=$$('hud-ep'),vw=($$('v-werk')||{}).style;const sh=MP.mode==='shared'&&MP.wsPre;let ws;if(sh&&MP.wsPre!==MP.wsSent){ws=MP.wsPre;MP.wsSent=ws}bcast({t:'dom',dv:MP.dv,h,s:st,sh:!!sh,ws,pq:MP.wsQ,pst:W&&W.step,vb:packOut(vw?vw.backgroundImage||'':''),ep:he?he.textContent:''})},force?0:90)}
function pushW(){try{bcast({t:'w',s:drrSer(W)})}catch(e){}}
function observe(){const wk=$$('wk');if(!wk||wk._mpObs)return;wk._mpObs=new MutationObserver(()=>pushDom());wk._mpObs.observe(wk,{subtree:true,childList:true,attributes:true,characterData:true})}

/* ================= Fusion des résultats ================= */
window.mpMerge=function(F){try{if(!MP.on||!Array.isArray(F))return F;
 if(MP.merging){for(const qid in MP.entries){const old=F.find(x=>x&&x.q&&x.q.id===qid);if(!old)continue;const e=drrDes(MP.entries[qid].e);Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,e);const rv=MP.entries[qid].rv;if(rv){W.rvS=W.rvS||{};W.rvS[qid]=rv}}MP.merging=false;return F}
 if(MP.mode==='engine'&&!MP.hit&&W&&W.q){const e=F.find(x=>x&&x.q&&x.q.id===W.q.id);if(!e)return F;MP.hit=true;MP.hitKind=MP.inDraw?'draw':'click';const rec={e:drrSer(e),rv:(W.rvS||{})[W.q.id]||null};const me=engP();MP.done[me]=true;
  if(MP.role==='h'){MP.entries[W.q.id]=rec;barCast()}else{toHost({t:'entry',p:me,q:W.q.id,e:rec.e,rv:rec.rv})}}
}catch(err){console.warn(err)}return F};
function entryWait(){return alive().filter(p=>!MP.entries[qOf(p)]&&!MP.skip[p])}
function drawEntryWait(){const wk=$$('wk');if(!wk)return;const wf=MP.role==='h'?entryWait():(MP.gst&&MP.gst.wf)||[];const me=MP.role==='h'?qOf(MP.P0):qOf(MP.me);if(!me)return;
 wk.innerHTML=`<div class="scene"><div class="bubble"><small>RUPAUL</small>« Semaine terminée pour ${qn(me)} ! Défi relevé, tenue de runway choisie. On attend les autres queens avant le défilé. »</div><img class="q" src="${fullImg(me,(W&&W.rLook)||bestLook(me))}" alt=""></div><div class="react">En attente de ${wf.map(pname).join(', ')||'…'}</div>`;
 paint({k:'entries',wf})}
function hostCheckMerge(){if(MP.role!=='h'||MP.mode!=='wait')return;const need=entryWait();bcast({t:'st',st:{k:'entries',wf:need},out:MP.out});drawEntryWait();if(need.length)return;
 const ck=MP.hitKind==='click'&&MP.preClick;MP.mode='shared';MP.merging=true;MP.hit=false;try{W=drrDes(ck?MP.preClick:MP.pre);W.q=Qid(qOf(MP.P0))}catch(e){console.warn(e)}MP.votes={};bcast({t:'shared'});try{wdraw();if(ck)fire(resolve(MP.prePath))}catch(e){console.warn(e)}MP.merging=false}

/* ================= Lip sync entre joueuses : chacune son tour ================= */
function oppPick(other,me,cont){let D0;try{D0=lsDecs(W.q.id,W.song)}catch(e){return cont()}const st=D0.find(d=>!(d.k in (W.lsd||{})));if(!st)return cont();
 const sv=W.q;let D;W.q=other.q;try{D=lsDecs(other.q.id,W.song)}catch(e){D=D0}finally{W.q=sv}
 const so=D.find(d=>d.k===st.k)||st;MP.turnOv=pOf(other.q.id);
 const wk=$$('wk');wk.style.setProperty('--c',other.q.c);
 wk.innerHTML=`<div class="stage"><div class="wtop"><div class="k">LIP SYNC · AU TOUR DE ${other.q.name.toUpperCase()}</div><h3>${so.q}</h3></div>${so.hint?`<div class="react" style="animation:none;opacity:1;margin:0 16px 4px;font-style:italic">${so.hint}</div>`:''}
  <div class="duo"><img class="dim" src="${lsImg(me)}" alt="${me.q.name}" style="animation:none"><img src="${lsImg(other)}" alt="${other.q.name}" style="animation:none"></div>
  <div class="opts" style="padding-top:8px">${so.o.map((o,i)=>`<button class="opt" data-i="${i}">${o[0]}</button>`).join('')}</div></div>`;
 wk.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{const v=so.o[+b.dataset.i][1];try{const ai=W.aiD&&W.aiD.get(other);if(ai)ai[st.k]=v}catch(e){}MP.turnOv=null;cont()});
 MP.dv++;pushDom(true);hostPaintAll()}
function wrapLipsync(){if(W.step!=='ls_dec'||!W.t2||W.t2.length<2)return;const H=humanQs();const hs=W.t2.filter(x=>H.includes(x.q.id));if(hs.length<2)return;
 const me=W.t2.find(x=>x.q.id===W.q.id);if(!me)return;const other=hs.find(x=>x!==me);if(!other)return;
 document.querySelectorAll('#wk .opt').forEach(b=>{if(b.dataset.mpw)return;b.dataset.mpw=1;const h=b.onclick;if(!h)return;b.onclick=ev=>oppPick(other,me,()=>h.call(b,ev))})}

/* ================= Hôte : début d'épisode + crochets ================= */
function hostNewEp(){try{for(const id in MP.out)if(W.cast&&W.cast.some(x=>x.id===id)){delete MP.out[id];say(qn(id)+' revient dans la compétition !');bcast({t:'toast',m:qn(id)+' revient dans la compétition !'})}}catch(e){}const A=alive();MP.P0=A.includes('h')?'h':A[0];if(qOf(MP.P0)&&W.q.id!==qOf(MP.P0))W.q=Qid(qOf(MP.P0));
 MP.seed=Math.floor(Math.random()*1e9);MP.sync={};MP.done1={};MP.syncMiss=null;MP.seen={};MP.seenOf={};MP.pf={};MP.lastSK=null;MP.lastCK=null;MP.curK=null;MP.force=null;MP.done={};MP.entries={};MP.skip={};MP.hit=false;MP.merging=false;MP.pending=false;MP.votes={};MP.turnOv=null;MP.factSent=0;
 if(A.length<2||NOMERGE.includes(W.kind)){MP.mode='shared';bcast({t:'shared'});return}
 MP.mode='engine';let s0;try{s0=drrSer(W)}catch(e){MP.mode='shared';bcast({t:'shared'});return}bcast({t:'ep',s0,P0:MP.P0,out:MP.out,seed:MP.seed})}
function hostHooks(){const H=humanQs();
 if(/^z_(perf|iv)$/.test(W.step||'')&&W.z&&W.z.top3){const x=W.z.top3[W.z.pi||0];if(x&&H.includes(x.id)&&W.q.id!==x.id)W.q=x}
 if(/^lp_(pick|stage|box)$/.test(W.step||'')&&W.lp&&W.lp.ret){const L=W.lp,c=[L.ret[L.rnd],L.opp].filter(id=>id&&H.includes(id));if(c.length&&!c.includes(W.q.id))W.q=Qid(c[0])}
 if(W.step==='k_match'&&W.k&&W.k.m&&W.k.m.qs){const hs=W.k.m.qs.filter(x=>H.includes(x.q.id));if(hs.length&&!hs.some(x=>x.q.id===W.q.id))W.q=hs[0].q}
 if(/ls_intro|lsintro|ls_go|ls_dec|as_lip|as_lsprep|as_top2|as_bottom|as_delib|as_chat|as_rev|as_lsintro|as_lsres|f_lslook/.test(W.step||'')&&((W.as&&W.as.top&&/^as_/.test(W.step||''))||(W.t2&&W.t2.length))){const T2=(/^as_/.test(W.step||'')&&W.as&&W.as.top&&W.as.top.length)?W.as.top:W.t2;const hs=T2.filter(x=>H.includes(x.q.id));if(hs.length&&!hs.some(x=>x.q.id===W.q.id))W.q=hs[0].q}
 if(/(^|_)results$/.test(W.step||'')&&W.elim&&W.elim.q&&H.includes(W.elim.q.id)&&H.length>=2){const e=W.elim.q.id;MP.out[e]=1;if(W.q.id===e)W.q=Qid(humanQs()[0]);const m=qn(e)+' ('+pname(pOf(e))+') est éliminée. La saison continue !';say(m);bcast({t:'toast',m})}}

/* ================= Enveloppe du moteur (tous les appareils) ================= */
let inner0=null;
function install(){if(window._mpInst)return;window._mpInst=1;inner0=wdraw;installShared();
 wdraw=function(){if(!MP.on)return inner0.apply(this,arguments);
  if(MP.mode==='priv'){if(MP.privSent){privWaitDraw();return}if(W.step==='as_lsintro'||!/^(as_delib|as_chat|as_lsprep|as_lip|look|conf)$/.test(W.step||'')){privFinish();return}inner0.apply(this,arguments);paint({k:'priv'});return}
  if(MP.mode==='mirror'||MP.mode==='lobby')return;
  if(MP.mode==='wait'){drawEntryWait();return}
  if(MP.role==='h'){const k=EPN()+'|'+(W.epOff||0);if(k!==MP.epKey&&!MP.merging){MP.epKey=k;hostNewEp()}try{hostHooks()}catch(e){}}
  if(MP.role==='h'&&MP.mode==='shared'&&W.step==='as_delib'&&W.as&&!W.as.privDone&&privPlayers().length){startPriv();return}
  if(MP.mode==='engine'){
   if(MP.hit){MP.mode='wait';drawEntryWait();if(MP.role==='h')hostCheckMerge();return}
   stepTick();
   if(waitingFor().length){MP.pending=true;paint();p0St();return}
   MP.pending=false;
   if(MP.role==='h')try{MP.pre=drrSer(W)}catch(e){}
   MP.inDraw=true;const _r=Math.random;Math.random=seeded('d|'+skey());try{inner0.apply(this,arguments)}finally{MP.inDraw=false;Math.random=_r}
   if(MP.hit){MP.mode='wait';drawEntryWait();if(MP.role==='h')hostCheckMerge();return}
   try{showTick()}catch(e){}
   paint();if(MP.role==='h'){MP.dv++;observe();pushDom();p0St()}return}
  if(MP.role==='h'&&MP.mode==='shared'){try{MP.wsPre=drrSer(W);MP.wsQ=W.q&&W.q.id}catch(e){MP.wsPre=null}const _r=Math.random;Math.random=seeded('s|'+skey());try{inner0.apply(this,arguments)}finally{Math.random=_r}}else inner0.apply(this,arguments);
  if(MP.role==='h'){MP.dv++;MP.votes={};if(MP.mode==='shared'&&MP.lockK!==skey()){MP.lockK=skey();MP.lockT=Date.now()+3000;const wk=$$('wk');if(wk){wk.classList.add('mplock');clearTimeout(MP.lockTo);MP.lockTo=setTimeout(()=>{const w2=$$('wk');if(w2)w2.classList.remove('mplock')},3000)}}wrapLipsync();observe();pushDom();hostPaintAll();if(W.step!==MP.wStep){MP.wStep=W.step;pushW()}}};
 const am=applyMom;applyMom=function(F){window.mpMerge(F);return am.apply(this,arguments)};
 const ps=pickSeason2;pickSeason2=function(me,f){const r=ps.apply(this,arguments);try{if(MP.on){const fixed=['mauricette','dolly','dafal','nenustar'],hq=plist().map(qOf).filter(Boolean);hq.forEach(q=>{if(r.includes(q))return;let i=r.length-1;while(i>0&&(hq.includes(r[i])||fixed.includes(r[i])))i--;r[i]=q})}}catch(e){}return r};
}
function installHostFx(){if(window._mpFx)return;window._mpFx=1;
 const pm=playMusic;playMusic=function(id){if(MP.mode!=='engine'||MP.P0!=='h')bcast({t:'m',f:'p',id});return pm.apply(this,arguments)};
 const po=playOnce;playOnce=function(id,from){if(MP.mode!=='engine'||MP.P0!=='h')bcast({t:'m',f:'o',id,from});return po.apply(this,arguments)};
 const pw=popWord;popWord=function(t,c){if(MP.mode==='shared')bcast({t:'fx',f:'w',a:[t,c]});return pw.apply(this,arguments)};
 const sp=sparkles;sparkles=function(n){if(MP.mode==='shared')bcast({t:'fx',f:'s',a:[n]});return sp.apply(this,arguments)};
 document.addEventListener('click',e=>{if(!MP.on||MP.role!=='h'||MP.firing)return;const wk=$$('wk');if(!wk||!wk.contains(e.target))return;
  if(MP.mode==='engine'){if(MP.P0!=='h'){e.stopPropagation();e.preventDefault()}return}
  if(MP.mode==='shared'){const A=alive();if(A.length===1&&A[0]==='h')return;if((decisionScreen()||MP.turnOv)&&turnP()==='h')return;e.stopPropagation();e.preventDefault();sharedClick('h',pathOf(e.target))}},true);
}
document.addEventListener('click',e=>{if(!MP.on||MP.role!=='h'||MP.mode!=='engine'||MP.hit)return;const wk=$$('wk');if(!wk||!wk.contains(e.target))return;try{MP.preClick=drrSer(W);MP.prePath=pathOf(e.target)}catch(x){}},true);
function pathOf(t){const wk=$$('wk'),path=[];let el=t;while(el&&el!==wk){const p=el.parentElement;if(!p)return path;path.unshift([...p.children].indexOf(el));el=p}return path}
function resolve(path){let el=$$('wk');for(const i of path){if(!el||!el.children[i])return null;el=el.children[i]}return el}
function fire(el){if(!el)return;const b=el.closest('button,[data-i],[data-n],.opt,.cell,.aslp,.lpb,a')||el;MP.firing=true;try{if(typeof b.click==='function')b.click();else b.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))}finally{MP.firing=false}}
window.mpTestClick=function(p,el){sharedClick(p,pathOf(el))};
function sharedClick(p,path){if(!alive().includes(p)&&p!=='h')return;const el=resolve(path);if(!el)return;
 if(decisionScreen()||MP.turnOv){if(turnP()!==p){if(p==='h')say('C’est au tour de '+pname(turnP())+' !');return}setTimeout(()=>fire(el),0);return}
 if(!el.closest('button,.stage,[onclick],.dock'))return;
 if(p!=='h')return;if(Date.now()<(MP.lockT||0))return;MP.votes={};const dv=MP.dv;setTimeout(()=>{if(MP.dv===dv)fire(el)},0)}

/* ================= Coulisses All Stars : délibérations privées et simultanées ================= */
function pmRoute(m){if(MP.role==='h'){if(m.to==='h')return pmIn(m);const c=MP.conns[m.to];if(c&&c.open)try{c.send(m)}catch(e){}}else toHost(m)}
function pmIn(m){MP.pin=MP.pin||{};MP.prep=MP.prep||{};MP.pdn=MP.pdn||{};if(m.k==='plea')MP.pin[m.from]=m;else if(m.k==='rep')MP.prep[m.from]=m;else if(m.k==='done')MP.pdn[m.from]=1;
 if(MP.mode==='priv'&&!MP.privSent&&W&&W.step==='as_delib'){try{wdraw()}catch(e){}}}
window.mpPriv={hum:q=>!!(MP.on&&MP.mode==='priv'&&q&&q!==qOf(MP.me)&&humanQs().includes(q)),
 send:(toQ,k,data)=>{const to=pOf(toQ);if(!to)return;pmRoute(Object.assign({t:'pm',k,from:qOf(MP.me),to},data||{}))},
 pin:q=>(MP.pin||{})[q]||null,prep:q=>(MP.prep||{})[q]||null,pdone:q=>!!(MP.pdn||{})[q]||!humanQs().includes(q)};
function privPlayers(){return alive().filter(p=>{const q=qOf(p);return q&&!MP.out[q]&&((W.final||[]).some(x=>x&&x.q&&x.q.id===q)||(W.cast||[]).some(x=>x.id===q))})}
function startPriv(){const who=privPlayers();MP.pin={};MP.prep={};MP.pdn={};MP.privBase=drrSer(W);MP.privRes={};MP.privWho=who;MP.mode='priv';MP.privSent=false;bcast({t:'priv',s:MP.privBase,who});
 const myq=qOf('h');if(who.includes('h')){W=drrDes(MP.privBase);W.q=Qid(myq);wdraw()}else{MP.privSent=true;privWaitDraw()}}
function privData(){const A=W.as||{},me=W.q.id;return {q:me,pick:A.pick||null,look:(A.look||{})[me]||null,prom:W.prom||{},pact:W.pact||{},rel:W.rel||{},sway:A.sway||{}}}
function privFinish(){if(MP.privSent)return;MP.privSent=true;try{const me=qOf(MP.me);(MP.role==='h'?MP.privWho:(MP.privWhoG||[])).forEach(p=>{if(p!==MP.me)pmRoute({t:'pm',k:'done',from:me,to:p})})}catch(e){}const d=privData();privWaitDraw();if(MP.role==='h'){MP.privRes.h=d;privCheck()}else toHost({t:'privdone',d})}
function privWaitDraw(){const wk=$$('wk');if(!wk)return;const wf=MP.role==='h'?(MP.privWho||[]).filter(p=>!MP.privRes[p]):((MP.gst&&MP.gst.wf)||[]);
 wk.innerHTML=`<div class="scene"><div class="bubble"><small>RUPAUL</small>« Tes choix sont faits, et ils restent entre toi et moi… On attend que les autres queens terminent en coulisses. »</div><img class="q" src="${HV('host.webp')}" alt="RuPaul"></div><div class="react">${wf.length?'En attente de '+wf.map(pname).join(', '):'…'}</div>`;paint({k:'privw',wf})}
function privSpectDraw(){const wk=$$('wk');if(!wk)return;wk.innerHTML=`<div class="scene"><div class="bubble"><small>RUPAUL</small>« Les gagnantes délibèrent en coulisses… Tout se décide en secret. »</div><img class="q" src="${HV('host.webp')}" alt="RuPaul"></div>`;paint({k:'privw',wf:[]})}
function addDelta(t,b,r){if(!r||typeof r!=='object')return;for(const k in r){const rv=r[k],bv=b?b[k]:undefined;if(typeof rv==='number'){const d=rv-(typeof bv==='number'?bv:0);if(d)t[k]=(typeof t[k]==='number'?t[k]:0)+d}else if(rv&&typeof rv==='object'){if(!t[k]||typeof t[k]!=='object')t[k]={};addDelta(t[k],bv&&typeof bv==='object'?bv:{},rv)}}}
function privCheck(){if(MP.role!=='h'||MP.mode!=='priv')return;const wf=(MP.privWho||[]).filter(p=>!MP.privRes[p]&&alive().includes(p));bcast({t:'st',st:{k:'privw',wf},out:MP.out});if(MP.privSent)privWaitDraw();if(wf.length)return;
 const B=drrDes(MP.privBase),B0=drrDes(MP.privBase),A=B.as;B.prom=B.prom||{};B.pact=B.pact||{};A.ai=A.ai||{};A.look=A.look||{};
 Object.values(MP.privRes).forEach(r=>{if(!r)return;if(r.pick&&A.top.some(t=>t.q.id===r.q))A.ai[r.q]=r.pick;if(r.look)A.look[r.q]=r.look;Object.assign(B.prom,r.prom||{});Object.assign(B.pact,r.pact||{});B.rel=B.rel||{};addDelta(B.rel,B0.rel||{},r.rel);A.sway=A.sway||{};addDelta(A.sway,(B0.as||{}).sway||{},r.sway)});
 A.pick=null;A.privDone=1;A.ci=0;W=B;W.step='as_lsintro';MP.mode='shared';MP.privSent=false;bcast({t:'privend'});const p0=privPlayers()[0];try{hostHooks()}catch(e){}lastDom='';MP.wsSent=null;wdraw()}

/* ================= Messages ================= */
function hostMsg(p,d){
 if(d.t==='hello'){MP.players[p]=Object.assign(MP.players[p]||{},{name:(d.name||'').trim()||('Joueur '+plist().length)});lobbySync();lobbyDraw()}
 else if(d.t==='pick'){if(plist().some(x=>x!==p&&qOf(x)===d.id)){MP.conns[p].send({t:'err',m:'Cette queen est déjà prise !'});return}MP.players[p].q=d.id;lobbySync();lobbyDraw()}
 else if(d.t==='want'){MP.seenOf[d.p]=d.seen||{};if(d.f)MP.pf[d.p]=d.f;barCast()}
 else if(d.t==='pm'){pmRoute(d)}
 else if(d.t==='privdone'){if(MP.mode==='priv'){MP.privRes[p]=d.d;privCheck()}}
 else if(d.t==='entry'){MP.entries[d.q]={e:d.e,rv:d.rv};MP.done[d.p]=true;barCast();hostCheckMerge()}
 else if(d.t==='click'){if(d.dv!=null&&d.dv!==MP.dv)return;if(d.id){const b=$$(d.id);if(b&&$$('wk').contains(b))d.path=pathOf(b)}if(MP.mode==='shared')sharedClick(p,d.path||[]);else if(MP.mode==='engine'&&p===MP.P0)fire(resolve(d.path||[]))}
}
let gdv=0;
function guestMsg(d){
 if(d.t==='dom'){gdv=d.dv||0;if(MP.mode!=='mirror')return;const wk=$$('wk');if(!wk)return;
  if(d.ws)MP.gws=d.ws;const myq=qOf(MP.me);
  const LOCBAN=/^(ls_|k_|lp_|z_perf|zx_|f_lip|as_lip|x_clip|bb_perf|y_game|s_game)/;
  if(d.sh&&MP.gws&&myq&&!MP.out[myq]&&d.pq!==myq&&!LOCBAN.test(d.pst||'')){const vw0=$$('v-werk');if(vw0)vw0.style.backgroundImage=packIn(d.vb||'');const he0=$$('hud-ep');if(he0&&d.ep)he0.textContent=d.ep;if(!d.ws&&MP.loc)return;try{W=drrDes(MP.gws);W.q=Qid(myq);MP.loc=true;const _r=Math.random;Math.random=seeded('s|'+skey());try{inner0()}finally{Math.random=_r}if(!$$('rsgo'))return;throw new Error('rescue')}catch(e){console.warn('local render',e);MP.loc=false}}
  MP.loc=false;if(d.sh&&myq&&d.pq&&d.pq!==myq&&d.h)d.h=d.h.replace(/ \((toi|TOI)\)/g,'');const n=document.createElement('div');n.id='wk';n.className=wk.className;n.setAttribute('style',d.s||'');n.innerHTML=packIn(d.h);try{morphdom(wk,n)}catch(e){wk.innerHTML=n.innerHTML;wk.setAttribute('style',d.s||'')}const vw=$$('v-werk');if(vw)vw.style.backgroundImage=packIn(d.vb||'');const he=$$('hud-ep');if(he&&d.ep)he.textContent=d.ep}
 else if(d.t==='ep'){MP.out=d.out||{};MP.P0=d.P0;MP.seed=d.seed||1;MP.sync={};MP.done1={};MP.syncMiss=null;MP.seen={};MP.seenOf={};MP.pf={};MP.lastSK=null;MP.lastCK=null;MP.curK=null;MP.force=null;MP.done={};MP.hit=false;MP.pending=false;MP.gst=null;
  const myq=qOf(MP.me);if(!myq||MP.out[myq]||d.P0===MP.me){MP.mode='mirror';paint();return}
  try{W=drrDes(d.s0);W.q=Qid(myq);W.look=null;W.rLook=null}catch(e){console.warn(e);return}MP.mode='engine';try{stopMusic()}catch(e){}wdraw()}
 else if(d.t==='bar'){MP.seenOf=d.s||{};MP.done=d.d||{};MP.pf=d.f||{};refreshWait()}
 else if(d.t==='shared'){MP.mode='mirror';MP.gst=null;paint()}
 else if(d.t==='st'){MP.gst=d.st;MP.out=d.out||MP.out;if(MP.mode==='wait'&&d.st.k==='entries'){drawEntryWait();return}if(MP.mode==='priv'&&MP.privSent&&d.st.k==='privw'){privWaitDraw();return}if(MP.mode==='mirror'&&d.st.k==='privw'){privSpectDraw();return}if(MP.mode==='mirror')paint(d.st)}
 else if(d.t==='w'){if(MP.mode==='mirror')try{W=drrDes(d.s)}catch(e){}}
 else if(d.t==='m'){if(MP.mode!=='mirror'||MP.loc)return;try{if(d.f==='p')playMusic(d.id);else if(d.f==='o')playOnce(d.id,d.from)}catch(e){}setTimeout(()=>{try{const a=MUS&&MUS.cur;if(a&&a.paused)MP.tapMus=a}catch(e){}},400)}
 else if(d.t==='fx'){if(MP.mode==='mirror'&&!MP.loc)try{(d.f==='w'?popWord:sparkles).apply(null,d.a)}catch(e){}}
 else if(d.t==='pm'){pmIn(d)}
 else if(d.t==='priv'){MP.pin={};MP.prep={};MP.pdn={};MP.privWhoG=d.who||[];const myq=qOf(MP.me);MP.loc=false;if(!myq||MP.out[myq]||!(d.who||[]).includes(MP.me)){MP.mode='mirror';privSpectDraw();return}try{W=drrDes(d.s);W.q=Qid(myq)}catch(e){return}MP.mode='priv';MP.privSent=false;stopMusic&&0;wdraw()}
 else if(d.t==='privend'){if(MP.mode==='priv'){MP.mode='mirror';MP.privSent=false}}
 else if(d.t==='toast')say(d.m);
 else if(d.t==='lobby'){MP.players=d.players;MP.fmt=d.fmt;lobbyDraw()}
 else if(d.t==='start'){MP.players=d.players;guestEnter()}
 else if(d.t==='err')say(d.m);
}
function installGuest(){if(window._mpGuest)return;window._mpGuest=1;
 document.addEventListener('click',e=>{if(MP.role!=='g'||!MP.started)return;if(MP.tapMus){MP.tapMus.play().catch(()=>{});MP.tapMus=null}if(MP.mode!=='mirror')return;const wk=$$('wk');if(!wk||!wk.contains(e.target))return;
  e.preventDefault();e.stopPropagation();
  if(e.target.closest('.relbtn')){try{relOpen()}catch(x){}return}
  if(e.target.closest('.trbtn')){try{trOpen()}catch(x){}return}
  const bi=e.target.closest('button[id]');toHost({t:'click',path:pathOf(e.target),id:bi&&wk.contains(bi)?bi.id:null,dv:gdv})},true)}
function guestEnter(){if(MP.started)return;document.body.classList.add('mpon');MP.started=true;MP.on=true;MP.mode='mirror';install();closeModal();try{stopMusic()}catch(e){}['v-intro','v-grid','v-fiche','v-ep1'].forEach(i=>{const v=$$(i);if(v)v.classList.remove('on')});$$('v-werk').classList.add('on');try{localStorage.removeItem('drr_used')}catch(e){}paint();say('La saison commence !')}

/* ================= Connexion ================= */
function code4(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ';let c='';for(let i=0;i<4;i++)c+=A[Math.floor(Math.random()*A.length)];return c}
function myName(def){const v=(($$('mpname')||{}).value||'').trim()||def;try{localStorage.setItem('drr_mpname',v)}catch(e){}return v}
async function host(){MP.role='h';MP.me='h';MP.players={h:{name:myName('Joueur 1'),q:null}};MP.view='wait';lobbyDraw();
 try{await loadLibs()}catch(e){MP.view='home';lobbyDraw();return say('Connexion impossible : vérifie ta connexion internet.')}
 const tryOpen=n=>{MP.code=code4();const pr=new Peer('drr-royale-'+MP.code,ICE);MP.peer=pr;
  pr.on('open',()=>{if(MP.view==='wait'){MP.view='pick';lobbyDraw()}});pr.on('disconnected',()=>{setTimeout(()=>{try{if(!pr.destroyed&&pr.disconnected)pr.reconnect()}catch(e){}},800)});
  pr.on('error',err=>{if(err&&err.type==='unavailable-id'&&n<5){pr.destroy();tryOpen(n+1)}else if(err&&err.type!=='peer-unavailable')say('Erreur de connexion : '+(err.type||err))});
  pr.on('connection',c=>{c.on('open',()=>{const name=(c.metadata&&c.metadata.name)||'';let p=plist().find(x=>x!=='h'&&MP.players[x].name===name&&MP.gone[x]);
    if(!p){if(MP.started){c.send({t:'err',m:'La saison a déjà commencé.'});setTimeout(()=>c.close(),400);return}p=['g1','g2','g3'].find(x=>!MP.players[x]);if(!p){c.send({t:'err',m:'La partie est complète (4 joueurs max).'});setTimeout(()=>c.close(),400);return}MP.players[p]={name,q:null}}
    MP.conns[p]=c;delete MP.gone[p];c.on('data',d=>hostMsg(p,d));c.send({t:'you',p});
    c.on('close',()=>{delete MP.conns[p];if(MP.started){MP.gone[p]=1;MP.skip[p]=1;MP.done[p]=true;say(pname(p)+' s’est déconnecté·e. Sa queen est jouée par l’ordinateur en attendant son retour (même code).');barCast();hostCheckMerge();hostPaintAll()}else{delete MP.players[p];lobbySync();lobbyDraw()}});
    if(MP.started){MP.skip[p]=1;c.send({t:'start',players:MP.players});c.send({t:'shared'});lastDom='';pushDom(true);pushW();hostPaintAll();say(pname(p)+' est de retour ! Elle rejoue au prochain épisode.')}else{lobbySync();lobbyDraw()}})})};
 tryOpen(0)}
async function join(codeIn){const code=(codeIn||(($$('mpcode')||{}).value||'')).trim().toUpperCase();if(code.length!==4)return say('Le code fait 4 lettres.');MP.role='g';MP.code=code;const nm=MP.myName||myName('Joueur');MP.myName=nm;MP.view='joining';lobbyDraw();
 try{await loadLibs()}catch(e){MP.view='home';lobbyDraw();return say('Connexion impossible : vérifie ta connexion internet.')}
 installGuest();
 if(MP.peer&&(MP.peer.destroyed||MP.peer.disconnected)){try{MP.peer.destroy()}catch(e){}MP.peer=null}
 const pr=MP.peer||new Peer(undefined,ICE);MP.peer=pr;const t0=Date.now();let done=false,tries=0;
 const fail=m=>{if(done)return;done=true;try{MP.conn&&MP.conn.close()}catch(e){}MP.view='home';lobbyDraw();say(m)};
 const go=()=>{if(done)return;tries++;const c=pr.connect('drr-royale-'+code,{reliable:true,metadata:{name:nm}});MP.conn=c;
  const to=setTimeout(()=>{if(c.open||done)return;let ice='';try{ice=c.peerConnection&&c.peerConnection.iceConnectionState}catch(e){}if(ice==='failed'||ice==='disconnected')fail('Le réseau bloque la connexion entre vos deux téléphones. Mettez-vous sur le même wifi (ou l’un en partage de connexion de l’autre) et réessayez.');else if(Date.now()-t0<40000){try{c.close()}catch(e){}go()}else fail('Partie introuvable. Vérifie le code, et que l’hôte garde le jeu ouvert à l’écran.')},15000);
  c.on('open',()=>{clearTimeout(to);done=true;c.send({t:'hello',name:nm});if(!MP.started){MP.view='pick';lobbyDraw()}});
  c.on('data',d=>{if(d.t==='you'){MP.me=d.p;return}guestMsg(d)});
  c.on('close',()=>{if(!done)return;say('Connexion perdue avec l’hôte.');showReconnect()})};
 pr.on('error',err=>{const t=err&&err.type;if(done)return;if(t==='peer-unavailable'){if(Date.now()-t0<40000){say('Recherche de la partie '+code+'…');setTimeout(go,3000)}else fail('Partie introuvable. Vérifie le code, et que l’hôte garde le jeu ouvert à l’écran.')}else if(t==='network'||t==='server-error'||t==='socket-error'||t==='socket-closed'){fail('Connexion au serveur impossible. Vérifie ta connexion internet et réessaie.')}});
 if(pr.open)go();else pr.on('open',go)}
function showReconnect(){const b=$$('mpbar');if(!b)return;b.className='on wait';b.innerHTML='<b>Connexion perdue</b> <button id="mprc" class="mprc">Se reconnecter</button>';$$('mprc').onclick=()=>{try{MP.peer&&MP.peer.destroy()}catch(e){}MP.peer=null;MP.conn=null;MP.mode='mirror';join(MP.code)}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;try{const pr=MP.peer;if(pr&&!pr.destroyed&&pr.disconnected)pr.reconnect()}catch(e){}});
function lobbySync(){bcast({t:'lobby',players:MP.players,fmt:MP.fmt})}
function startSeason(){const P=plist();if(P.length<2||P.some(p=>!qOf(p)))return;document.body.classList.add('mpon');MP.on=true;MP.started=true;MP.out={};MP.epKey=null;MP.mode='engine';
 try{localStorage.setItem('drr_fmt',JSON.stringify({pre:MP.fmt}));localStorage.setItem('drr_queen',qOf('h'));localStorage.removeItem('drr_used')}catch(e){}
 install();installHostFx();closeModal();bcast({t:'start',players:MP.players});window._q=qOf('h');window._resume=0;
 if(location.hash==='#werk'){try{route()}catch(e){}}else location.hash='werk';
 setTimeout(()=>observe(),300)}

/* ================= Salon ================= */
function modal(){let m=$$('mpm');if(!m){m=document.createElement('div');m.id='mpm';document.body.appendChild(m)}return m}
function closeModal(){const m=$$('mpm');if(m)m.remove()}
function face(id){return `<img src="img/face/${id}.webp" onerror="this.onerror=null;this.src='${PKF('img/'+id+'.webp')}'" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`}
function tiles(mine,taken){return Q.filter(x=>x.st&&!x.soon).map(x=>{const t=taken.includes(x.id);return `<button class="mpt${x.id===mine?' on':''}${t?' off':''}" data-q="${x.id}" ${t?'disabled':''}><span class="mpf">${face(x.id)}</span><span>${x.name}</span></button>`}).join('')}
function lobbyDraw(){if(MP.started)return;const m=modal();const v=MP.view||'home';let nm='';try{nm=localStorage.getItem('drr_mpname')||''}catch(e){}
 const head=`<div class="mph"><b>👯 MULTIJOUEUR</b><button class="mpx" id="mpx">✕</button></div>`;
 if(v==='home')m.innerHTML=`<div class="mpc">${head}<p>De 2 à 4 joueurs, chacune sa queen, dans la même saison et en même temps. Chaque étape attend que tout le monde ait choisi.</p>
  <label>Ton prénom</label><input id="mpname" maxlength="16" value="${nm.replace(/"/g,'')}" placeholder="Ex. Grégoire">
  <button class="choose" id="mphost">Créer une partie</button><div class="mpor">ou</div>
  <label>Code de la partie</label><input id="mpcode" maxlength="4" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.3em;text-align:center">
  <button class="choose alt" id="mpjoin">Rejoindre</button></div>`;
 else if(v==='wait'||v==='joining')m.innerHTML=`<div class="mpc">${head}<div class="mpdots">${v==='wait'?'Création de la partie':'Connexion à la partie '+MP.code}<span>.</span><span>.</span><span>.</span></div></div>`;
 else if(v==='pick'){const P=plist(),mine=qOf(MP.me),taken=P.filter(p=>p!==MP.me).map(qOf).filter(Boolean),ready=P.length>=2&&P.every(p=>qOf(p));
  m.innerHTML=`<div class="mpc mpwide">${head}${MP.role==='h'?`<div class="mpcodebox"><span>Code à partager</span><div class="mpcode">${MP.code}</div><small style="display:block;opacity:.75;margin-top:6px">Garde cet écran ouvert pendant que ton amie rejoint.</small></div>`:''}
  <div class="mppl">${P.map(p=>`<div class="mpp${p===MP.me?' me':''}"><span class="mpf">${qOf(p)?face(qOf(p)):''}</span><b>${pname(p)}${p===MP.me?' (toi)':''}</b><small>${qOf(p)?qn(qOf(p)):'choisit sa queen…'}</small></div>`).join('')}${P.length<4?`<div class="mpp empty"><span class="mpf"></span><b>Place libre</b><small>${P.length<2?'en attente d’un joueur':'jusqu’à 4 joueurs'}</small></div>`:''}</div>
  <label>Choisis ta queen</label><div class="mpg">${tiles(mine,taken)}</div>
  ${MP.role==='h'?`<label>Format</label><div class="mpfm"><button class="mpb${MP.fmt==='classique'?' on':''}" data-f="classique">Classique · 14 queens</button><button class="mpb${MP.fmt==='allstars'?' on':''}" data-f="allstars">All Stars · 10 queens</button></div>
  <button class="choose" id="mpgo" ${ready?'':'disabled style="opacity:.45"'}>Lancer la saison (${P.length} joueurs)</button>`:`<p class="mpsm">${pname('h')} lance la saison quand tout le monde a choisi. Format : <b>${MP.fmt==='allstars'?'All Stars':'Classique'}</b></p>`}</div>`}
 const x=$$('mpx');if(x)x.onclick=()=>{try{MP.peer&&MP.peer.destroy()}catch(e){}Object.assign(MP,{peer:null,conn:null,conns:{},role:null,view:'home',players:{}});closeModal()};
 const h=$$('mphost');if(h)h.onclick=host;const j=$$('mpjoin');if(j)j.onclick=()=>join();
 m.querySelectorAll('.mpt').forEach(b=>b.onclick=()=>{const id=b.dataset.q;if(MP.role==='h'){MP.players.h.q=id;lobbySync();lobbyDraw()}else{MP.players[MP.me]=Object.assign(MP.players[MP.me]||{},{q:id});toHost({t:'pick',id});lobbyDraw()}});
 m.querySelectorAll('.mpb').forEach(b=>b.onclick=()=>{MP.fmt=b.dataset.f;lobbySync();lobbyDraw()});
 const g=$$('mpgo');if(g)g.onclick=startSeason}
window.mpOpen=function(){if(MP.started)return;if(!MP.peer)MP.view='home';lobbyDraw()};

/* ================= Styles + bouton d'accueil ================= */
function ui(){const st=document.createElement('style');st.textContent=`
#mpm{position:fixed;inset:0;z-index:9000;background:rgba(6,2,14,.86);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto}
.mpc{width:min(420px,100%);background:linear-gradient(160deg,#1a0830,#0b0414);border:1px solid #ff2d9566;box-shadow:0 0 40px #ff2d9533;padding:18px;color:#fff;font:500 14px/1.4 Inter,sans-serif;display:flex;flex-direction:column;gap:10px;max-height:94vh;overflow:auto}
.mpc.mpwide{width:min(760px,100%)}
.mph{display:flex;justify-content:space-between;align-items:center;font:800 15px Orbitron,Inter,sans-serif;letter-spacing:.1em;color:#ff7ac3}
.mpx{background:none;border:0;color:#fff;font-size:20px;cursor:pointer}
.mpc p{margin:0;opacity:.9}.mpc label{font:700 11px Orbitron,Inter,sans-serif;letter-spacing:.12em;color:#7ef0ff;margin-top:4px}
.mpc input{background:rgba(255,255,255,.06);border:1px solid #ffffff33;color:#fff;font:600 16px Inter,sans-serif;padding:10px 12px;outline:none}
.mpc .choose{margin:2px 0 0;width:100%}.mpor{text-align:center;opacity:.5;font-size:12px}
.mpcodebox{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid #ffd40055;padding:6px 12px}.mpcodebox span{font:700 11px Orbitron,Inter,sans-serif;letter-spacing:.1em;opacity:.8}
.mpcode{font:900 34px Orbitron,Inter,sans-serif;letter-spacing:.3em;color:#ffd400;text-shadow:0 0 18px #ffd40066}
.mpsm{font-size:12px;opacity:.7!important}
.mpdots{text-align:center;font-weight:700;opacity:.85}.mpdots span{animation:mpd 1.2s infinite}.mpdots span:nth-child(2){animation-delay:.2s}.mpdots span:nth-child(3){animation-delay:.4s}@keyframes mpd{50%{opacity:0}}
.mppl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.mpp{display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;border:1px solid #ffffff22;padding:6px 4px;background:#160a26}.mpp.me{border-color:#ff2d95}.mpp.empty{opacity:.45;border-style:dashed}
.mpp .mpf{width:52px;height:52px;border-radius:50%}.mpp b{font-size:12px}.mpp small{font-size:10px;opacity:.75}
.mpg{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}
.mpt{background:#160a26;border:1px solid #ffffff22;padding:0;color:#fff;font:700 10px Inter,sans-serif;cursor:pointer;display:flex;flex-direction:column;text-align:center}
.mpf{position:relative;display:block;aspect-ratio:1;overflow:hidden;background:#0b0414}.mpt>span:last-child{padding:4px 2px}
.mpt.on{border-color:#ff2d95;box-shadow:0 0 0 2px #ff2d95}.mpt.off{opacity:.3}
.mpfm{display:flex;gap:6px}.mpb{flex:1;background:rgba(255,255,255,.06);border:1px solid #ffffff33;color:#fff;font:700 12px Inter,sans-serif;padding:9px 6px;cursor:pointer}.mpb.on{background:rgba(255,45,149,.35);border-color:#ff2d95}
#mpbar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 6px);z-index:8000;display:none;font:600 12px Inter,sans-serif;color:#fff;padding:6px 12px;border:1px solid #ffffff33;background:rgba(11,4,20,.92);max-width:94vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:auto}
#mpbar.on{display:block}#mpbar.mine{border-color:#ffd400;box-shadow:0 0 14px #ffd40055}#mpbar.wait{border-color:#7ef0ff88}
#mpbar b{font-family:Orbitron,Inter,sans-serif;letter-spacing:.06em}
.mprc{margin-left:8px;background:#ff2d95;color:#fff;border:0;padding:4px 8px;font:700 11px Inter,sans-serif}
#wk.mplock .dock button,#wk.mplock #wgo{opacity:.45;pointer-events:none;transition:opacity .3s}#wk.mpwait{pointer-events:none}#wk.mpwait>*{filter:brightness(.75)}
body.mpon #wk{padding-top:34px;box-sizing:border-box}
#mpstart{margin-top:10px;font-size:15px;letter-spacing:.08em;padding:12px 26px;animation:fadein .6s 2.6s both}
`;document.head.appendChild(st);
 const bar=document.createElement('div');bar.id='mpbar';document.body.appendChild(bar);
 const vi=$$('v-intro');if(vi&&!$$('mpstart')){const b=document.createElement('button');b.className='start';b.id='mpstart';b.textContent='👯 MULTIJOUEUR';b.onclick=()=>{try{playMusic('intro')}catch(e){}window.mpOpen()};const r=$$('resume');(r||vi.lastChild).after(b)}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();
