/* Drag Race Royale — mode à deux (multijoueur en ligne, peer-to-peer)
   L'hôte fait tourner le jeu ; l'invité reçoit l'écran en direct et envoie ses clics.
   Chaque épisode se joue en deux passages : la queen A fait sa semaine (défi + runway),
   puis on revient au début de l'épisode et la queen B fait la sienne. Les résultats
   fusionnent les deux, puis jury, lip sync et élimination se jouent une seule fois. */
(function(){
'use strict';
const LIBS=['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js','https://cdn.jsdelivr.net/npm/morphdom@2.7.4/dist/morphdom-umd.min.js'];
const ICE={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'turn:openrelay.metered.ca:80',username:'openrelayproject',credential:'openrelayproject'},{urls:'turn:openrelay.metered.ca:443',username:'openrelayproject',credential:'openrelayproject'},{urls:'turn:openrelay.metered.ca:443?transport=tcp',username:'openrelayproject',credential:'openrelayproject'}]}};
const MP=window.MP={on:false,role:null,code:null,peer:null,conn:null,hq:null,gq:null,names:{h:'Joueur 1',g:'Joueur 2'},fmt:'classique',phase:'S',A:null,B:null,S0:null,S0step:null,rec:null,recRv:null,swap:false,out:{},lastEp:null,first:null,turnOv:null,solo:false,started:false};
const $$=id=>document.getElementById(id);
const Qid=id=>Q.find(x=>x.id===id);
const qn=id=>{const x=Qid(id);return x?x.name:id};
const humans=()=>[MP.hq,MP.gq].filter(id=>id&&!MP.out[id]);
const owner=id=>id===MP.hq?'h':'g';
const pname=r=>MP.names[r]||(r==='h'?'Joueur 1':'Joueur 2');
function loadLibs(){return Promise.all(LIBS.map(u=>new Promise((ok,ko)=>{if(document.querySelector('script[src="'+u+'"]'))return ok();const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>ko(new Error('lib'));document.head.appendChild(s)})))}
function send(o){try{if(MP.conn&&MP.conn.open)MP.conn.send(o)}catch(e){}}
function say(m){try{toast(m)}catch(e){}}

/* ---------- Pack URLs (blob:) → clés, pour que l'invité recharge ses propres images ---------- */
let rev=null,revN=0;
function revMap(){const n=Object.keys(PK).length;if(!rev||n!==revN){rev={};for(const k in PK)rev[PK[k]]=k;revN=n}return rev}
function packOut(h){if(h.indexOf('blob:')<0)return h;const r=revMap();return h.replace(/blob:[^"')\s&]+/g,u=>r[u]?'pk::'+r[u]:u)}
function packIn(h){return h.indexOf('pk::')<0?h:h.replace(/pk::([^"')\s&]+)/g,(m,k)=>PK[k]||k)}

/* ---------- Tour de jeu ---------- */
function turn(){if(MP.solo)return 'h';if(MP.turnOv)return MP.turnOv;const H=humans();if(H.length===1)return owner(H[0]);return (typeof W!=='undefined'&&W&&W.q)?owner(W.q.id):'h'}
function curQ(){return MP.turnOv?(MP.turnOv==='h'?MP.hq:MP.gq):(W&&W.q?W.q.id:MP.hq)}
function paintTurn(who,qid){const mine=who===MP.role;const bar=$$('mpbar');const wk=$$('wk');if(!bar||!wk)return;
 const meOut=MP.out[MP.role==='h'?MP.hq:MP.gq];
 bar.className='on '+(mine?'mine':'wait');
 bar.innerHTML=meOut&&!mine?`<b>👀 Tu es éliminée</b> · tu regardes la saison de ${pname(who)}`:mine?`<b>✨ À toi</b> · ${qn(qid)}`:`<b>⏳ Au tour de ${pname(who)}</b> · ${qn(qid)}`;
 wk.classList.toggle('mpwait',!mine)}
function mpTurn(){if(MP.role!=='h')return;const w=turn(),qid=curQ();send({t:'turn',w,q:qid,out:MP.out});paintTurn(w,qid)}

/* ---------- Hôte : miroir de l'écran ---------- */
let domT=null,lastDom='';
function pushDom(force){if(MP.role!=='h'||!MP.on)return;clearTimeout(domT);domT=setTimeout(()=>{const wk=$$('wk');if(!wk)return;const h=packOut(wk.innerHTML),st=wk.getAttribute('style')||'',vw=($$('v-werk')||{}).style;const key=h+'|'+st;if(!force&&key===lastDom)return;lastDom=key;const he=$$('hud-ep');send({t:'dom',dv:MP.dv||0,h,s:st,vb:packOut(vw?vw.backgroundImage||'':''),ep:he?he.textContent:''})},force?0:90)}
let lastStep=null;
function pushW(){try{send({t:'w',s:drrSer(W)})}catch(e){}}
function observe(){const wk=$$('wk');if(!wk||wk._mpObs)return;wk._mpObs=new MutationObserver(()=>pushDom());wk._mpObs.observe(wk,{subtree:true,childList:true,attributes:true,characterData:true})}

/* ---------- Hôte : fusion des deux passages ---------- */
window.mpMerge=function(F){try{if(!MP.on||MP.role!=='h'||!Array.isArray(F))return F;
 if(MP.phase==='A'){const e=F.find(x=>x&&x.q&&x.q.id===MP.A);if(e){MP.rec=drrSer(e);MP.recRv=(W.rvS||{})[MP.A]||null;MP.swap=true}return F}
 if(MP.phase==='B'&&MP.rec){const old=F.find(x=>x&&x.q&&x.q.id===MP.A),e=drrDes(MP.rec);if(old){Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,e)}MP.phase='S';MP.rec=null}
}catch(err){}return F};
function doSwap(){try{const B=MP.B,A=MP.A,rv=MP.recRv,rec=MP.rec;W=drrDes(MP.S0);W.q=Qid(B);W.look=null;if(rv){W.rvS=W.rvS||{};W.rvS[A]=rv}MP.rec=rec;MP.phase='B';MP.S0step=W.step;W.step='mp_swap';wdraw()}catch(e){console.warn(e);MP.phase='S'}}
function drawSwap(){const wk=$$('wk'),A=MP.A,B=MP.B;wk.style.setProperty('--c',Qid(B).c);
 wk.innerHTML=`<div class="scene"><div class="bubble"><small>RUPAUL</small>« ${qn(A)} a terminé sa semaine : défi relevé et tenue de runway choisie ! Maintenant, c’est au tour de ${qn(B)}. »</div><img class="q" src="${fullImg(B,bestLook(B))}" alt="${qn(B)}"></div>
 <div class="react">${pname(owner(B))} joue maintenant sa semaine depuis le début de l’épisode. Les résultats des deux queens seront annoncés ensemble.</div>
 <div class="dock" style="position:relative;background:none"><button class="choose" id="wgo">À ${pname(owner(B))} de jouer !</button></div>`;
 $$('wgo').onclick=()=>{W.step=MP.S0step;wdraw()}}

/* ---------- Hôte : lip sync entre les deux joueuses (chacune son tour) ---------- */
function oppPick(other,me,cont){let D0;try{D0=lsDecs(W.q.id,W.song)}catch(e){return cont()}const st=D0.find(d=>!(d.k in (W.lsd||{})));if(!st)return cont();
 const sv=W.q;let D;W.q=other.q;try{D=lsDecs(other.q.id,W.song)}catch(e){D=D0}finally{W.q=sv}
 const so=D.find(d=>d.k===st.k)||st;MP.turnOv=owner(other.q.id);
 const wk=$$('wk');wk.style.setProperty('--c',other.q.c);
 wk.innerHTML=`<div class="stage"><div class="wtop"><div class="k">LIP SYNC · AU TOUR DE ${other.q.name.toUpperCase()}</div><h3>${so.q}</h3></div>${so.hint?`<div class="react" style="animation:none;opacity:1;margin:0 16px 4px;font-style:italic">${so.hint}</div>`:''}
  <div class="duo"><img class="dim" src="${lsImg(me)}" alt="${me.q.name}" style="animation:none"><img src="${lsImg(other)}" alt="${other.q.name}" style="animation:none"></div>
  <div class="opts" style="padding-top:8px">${so.o.map((o,i)=>`<button class="opt" data-i="${i}">${o[0]}</button>`).join('')}</div></div>`;
 wk.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{const v=so.o[+b.dataset.i][1];try{const ai=W.aiD&&W.aiD.get(other);if(ai)ai[st.k]=v}catch(e){}MP.turnOv=null;mpTurn();cont()});
 MP.dv=(MP.dv||0)+1;pushDom(true);mpTurn()}
function wrapLipsync(){if(W.step!=='ls_dec'||!W.t2||W.t2.length!==2)return;const H=humans();if(!W.t2.every(x=>H.includes(x.q.id)))return;
 const me=W.t2.find(x=>x.q.id===W.q.id),other=W.t2.find(x=>x!==me);if(!me||!other)return;
 document.querySelectorAll('#wk .opt').forEach(b=>{if(b.dataset.mpw)return;b.dataset.mpw=1;const h=b.onclick;if(!h)return;b.onclick=ev=>oppPick(other,me,()=>h.call(b,ev))})}

/* ---------- Hôte : crochets autour du moteur ---------- */
function pre(){
 const H=humans();
 const ep=EPN()+'|'+(W.epOff||0);
 if(ep!==MP.lastEp&&W.step!=='mp_swap'){MP.lastEp=ep;MP.turnOv=null;
  if(H.length===2){if(!H.includes(W.q.id))W.q=Qid(H[0]);MP.A=W.q.id;MP.B=H.find(i=>i!==MP.A);MP.phase='A';MP.rec=null;MP.swap=false;MP.S0=drrSer(W)}
  else{if(H.length&&!H.includes(W.q.id))W.q=Qid(H[0]);MP.phase='S'}}
 if(/ls_intro|lsintro|ls_go|ls_dec/.test(W.step||'')&&W.t2&&W.t2.length){const hs=W.t2.filter(x=>H.includes(x.q.id));if(hs.length&&!hs.some(x=>x.q.id===W.q.id))W.q=hs[0].q}
 if(/(^|_)results$/.test(W.step||'')&&W.elim&&W.elim.q&&H.includes(W.elim.q.id)&&H.length===2){const e=W.elim.q.id,o=H.find(i=>i!==e);MP.out[e]=1;W.q=Qid(o);say(qn(e)+' est éliminée. '+pname(owner(o))+' continue la saison !');send({t:'toast',m:qn(e)+' est éliminée. '+pname(owner(o))+' continue la saison !'})}
}
function post(){MP.dv=(MP.dv||0)+1;wrapLipsync();mpTurn();observe();pushDom();if(W.step!==lastStep){lastStep=W.step;pushW()}}
function installHost(){
 if(window._mpHost)return;window._mpHost=1;
 const inner=wdraw;wdraw=function(){if(!MP.on||MP.role!=='h')return inner.apply(this,arguments);
  try{pre()}catch(e){console.warn(e)}
  if(W.step==='mp_swap'){drawSwap();post();return}
  inner.apply(this,arguments);
  if(MP.swap){MP.swap=false;doSwap();return}
  try{post()}catch(e){}};
 const am=applyMom;applyMom=function(F){window.mpMerge(F);return am.apply(this,arguments)};
 const ne=nextEp;nextEp=function(){try{if(MP.on){const H=humans();if(H.length===2){MP.first=MP.first===MP.hq?MP.gq:MP.hq;W.q=Qid(MP.first)}else if(H.length)W.q=Qid(H[0])}}catch(e){}return ne.apply(this,arguments)};
 const ps=pickSeason2;pickSeason2=function(me,f){const r=ps.apply(this,arguments);try{if(MP.on&&MP.gq&&!r.includes(MP.gq)){const fixed=['mauricette','dolly','dafal','nenustar'];let i=r.length-1;while(i>0&&(r[i]===me||fixed.includes(r[i])))i--;if(r[i]===me)i=r.length-1;r[i]=MP.gq}}catch(e){}return r};
 const pm=playMusic;playMusic=function(id){send({t:'m',f:'p',id});return pm.apply(this,arguments)};
 const po=playOnce;playOnce=function(id,from){send({t:'m',f:'o',id,from});return po.apply(this,arguments)};
 const sm=stopMusic;stopMusic=function(){send({t:'m',f:'s'});return sm.apply(this,arguments)};
 const pw=popWord;popWord=function(t,c){send({t:'fx',f:'w',a:[t,c]});return pw.apply(this,arguments)};
 const sp=sparkles;sparkles=function(n){send({t:'fx',f:'s',a:[n]});return sp.apply(this,arguments)};
 document.addEventListener('click',e=>{if(!MP.on||MP.role!=='h')return;const wk=$$('wk');if(!wk||!wk.contains(e.target)||e.isTrusted===false)return;if(turn()!=='h'){e.stopPropagation();e.preventDefault();say('C’est au tour de '+pname(turn())+' !')}},true);
}
function hostClick(path){const wk=$$('wk');let el=wk;for(const i of path){if(!el||!el.children[i])return;el=el.children[i]}if(turn()!=='g'||!el)return;const b=el.closest('button,[data-i],[data-n],.opt,.cell,a')||el;b.click()}

/* ---------- Invité ---------- */
let gMus={id:null,f:null,from:0,pend:false};
function gPlay(){try{if(gMus.f==='p')MPorig.playMusic(gMus.id);else if(gMus.f==='o')MPorig.playOnce(gMus.id,gMus.from);else if(gMus.f==='s')MPorig.stopMusic();const a=MUS&&MUS.cur;if(a&&a.paused){gMus.pend=true;a.play().then(()=>gMus.pend=false).catch(()=>{})}}catch(e){}}
const MPorig={};
function installGuest(){
 if(window._mpGuest)return;window._mpGuest=1;
 MPorig.playMusic=playMusic;MPorig.playOnce=playOnce;MPorig.stopMusic=stopMusic;
 wdraw=function(){};
 document.addEventListener('click',e=>{if(MP.role!=='g'||!MP.started)return;if(gMus.pend){gPlay()}const wk=$$('wk');if(!wk||!wk.contains(e.target))return;e.preventDefault();e.stopPropagation();
  if(e.target.closest('.relbtn')){try{relOpen()}catch(x){}return}
  if(e.target.closest('.trbtn')){try{trOpen()}catch(x){}return}
  if(turn0!=='g'){say('C’est au tour de '+pname(turn0)+' !');return}
  const path=[];let el=e.target;while(el&&el!==wk){const p=el.parentElement;if(!p)return;path.unshift([...p.children].indexOf(el));el=p}
  send({t:'click',path,dv:gdv})},true);
}
let turn0='h',gdv=0;
function guestMsg(d){
 if(d.t==='dom'){gdv=d.dv||0;const wk=$$('wk');if(!wk)return;const n=document.createElement('div');n.id='wk';n.className=wk.className;n.setAttribute('style',d.s||'');n.innerHTML=packIn(d.h);try{morphdom(wk,n)}catch(e){wk.innerHTML=n.innerHTML;wk.setAttribute('style',d.s||'')}const vw=$$('v-werk');if(vw)vw.style.backgroundImage=packIn(d.vb||'');const he=$$('hud-ep');if(he&&d.ep)he.textContent=d.ep}
 else if(d.t==='turn'){turn0=d.w;MP.out=d.out||{};paintTurn(d.w,d.q)}
 else if(d.t==='w'){try{W=drrDes(d.s)}catch(e){}}
 else if(d.t==='m'){gMus={id:d.id,f:d.f,from:d.from||0,pend:false};gPlay()}
 else if(d.t==='fx'){try{(d.f==='w'?popWord:sparkles).apply(null,d.a)}catch(e){}}
 else if(d.t==='toast')say(d.m);
 else if(d.t==='lobby'){Object.assign(MP,{hq:d.hq,gq:d.gq,names:d.names,fmt:d.fmt});lobbyDraw()}
 else if(d.t==='start'){Object.assign(MP,{hq:d.hq,gq:d.gq,names:d.names});guestEnter()}
 else if(d.t==='err'){say(d.m)}
}
function guestEnter(){document.body.classList.add('mpon');MP.started=true;MP.on=true;closeModal();try{stopMusic()}catch(e){}['v-intro','v-grid','v-fiche','v-ep1'].forEach(i=>{const v=$$(i);if(v)v.classList.remove('on')});$$('v-werk').classList.add('on');say('Connectée à la partie de '+pname('h')+' !')}

/* ---------- Hôte : messages reçus ---------- */
function hostMsg(d){
 if(d.t==='hello'){MP.names.g=(d.name||'').trim()||'Joueur 2';lobbySync();lobbyDraw()}
 else if(d.t==='pick'){if(d.id===MP.hq){send({t:'err',m:'Cette queen est déjà prise !'});return}MP.gq=d.id;lobbySync();lobbyDraw()}
 else if(d.t==='click'){if(d.dv!=null&&d.dv!==MP.dv)return;hostClick(d.path||[])}
}
function lobbySync(){send({t:'lobby',hq:MP.hq,gq:MP.gq,names:MP.names,fmt:MP.fmt})}

/* ---------- Connexion ---------- */
function code4(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ';let c='';for(let i=0;i<4;i++)c+=A[Math.floor(Math.random()*A.length)];return c}
async function host(){MP.role='h';MP.names.h=(($$('mpname')||{}).value||'').trim()||'Joueur 1';try{localStorage.setItem('drr_mpname',MP.names.h)}catch(e){}MP.view='wait';lobbyDraw();
 try{await loadLibs()}catch(e){MP.view='home';lobbyDraw();return say('Connexion impossible : vérifie ta connexion internet.')}
 const tryOpen=n=>{MP.code=code4();const p=new Peer('drr-royale-'+MP.code,ICE);MP.peer=p;
  p.on('open',()=>{lobbyDraw()});
  p.on('error',err=>{if(err&&err.type==='unavailable-id'&&n<5){p.destroy();tryOpen(n+1)}else if(err&&err.type!=='peer-unavailable')say('Erreur de connexion : '+(err.type||err))});
  p.on('connection',c=>{if(MP.conn&&MP.conn.open&&MP.conn!==c){c.on('open',()=>{c.send({t:'err',m:'La partie est déjà complète.'});setTimeout(()=>c.close(),500)});return}
   MP.conn=c;c.on('data',hostMsg);c.on('open',()=>{MP.solo=false;if(MP.started){c.send({t:'start',hq:MP.hq,gq:MP.gq,names:MP.names});lastDom='';pushDom(true);pushW();mpTurn();say(pname('g')+' est de retour !')}else{MP.view='pick';lobbySync();lobbyDraw()}});
   c.on('close',()=>{if(MP.started){MP.solo=true;mpTurn();say(pname('g')+' s’est déconnecté·e. Tu peux continuer : tu joues aussi sa queen. Elle peut revenir avec le même code.')}else{MP.gq=null;MP.view='wait';lobbyDraw()}})})};
 tryOpen(0)}
async function join(){const code=(($$('mpcode')||{}).value||'').trim().toUpperCase();if(code.length!==4)return say('Le code fait 4 lettres.');MP.role='g';MP.code=code;MP.names.g=(($$('mpname')||{}).value||'').trim()||'Joueur 2';try{localStorage.setItem('drr_mpname',MP.names.g)}catch(e){}MP.view='joining';lobbyDraw();
 try{await loadLibs()}catch(e){MP.view='home';lobbyDraw();return say('Connexion impossible : vérifie ta connexion internet.')}
 installGuest();
 const p=MP.peer||new Peer(undefined,ICE);MP.peer=p;
 const go=()=>{const c=p.connect('drr-royale-'+code,{reliable:true});MP.conn=c;const to=setTimeout(()=>{if(!c.open){MP.view='home';lobbyDraw();say('Partie introuvable. Vérifie le code avec ton ami·e.')}},12000);
  c.on('open',()=>{clearTimeout(to);c.send({t:'hello',name:MP.names.g});if(!MP.started){MP.view='pick';lobbyDraw()}});
  c.on('data',guestMsg);
  c.on('close',()=>{say('Connexion perdue avec '+pname('h')+'.');showReconnect()})};
 if(p.open)go();else{p.on('open',go);p.on('error',err=>{if(err&&err.type==='peer-unavailable'){MP.view='home';lobbyDraw();say('Partie introuvable. Vérifie le code avec ton ami·e.')}})}}
function showReconnect(){const b=$$('mpbar');if(!b)return;b.className='on wait';b.innerHTML='<b>Connexion perdue</b> <button id="mprc" class="mprc">Se reconnecter</button>';$$('mprc').onclick=()=>{MP.peer&&MP.peer.destroy();MP.peer=null;MP.conn=null;const i=document.createElement('input');i.id='mpcode';i.value=MP.code;i.style.display='none';document.body.appendChild(i);join();i.remove()}}

/* ---------- Lancement de la saison (hôte) ---------- */
function startSeason(){if(!MP.hq||!MP.gq)return;document.body.classList.add('mpon');MP.on=true;MP.started=true;MP.first=MP.hq;MP.out={};MP.lastEp=null;MP.phase='S';
 try{localStorage.setItem('drr_fmt',JSON.stringify({pre:MP.fmt}));localStorage.setItem('drr_queen',MP.hq);localStorage.removeItem('drr_used')}catch(e){}
 window._q=MP.hq;window._resume=0;installHost();closeModal();send({t:'start',hq:MP.hq,gq:MP.gq,names:MP.names});
 if(location.hash==='#werk'){try{route()}catch(e){}}else location.hash='werk';
 setTimeout(()=>{observe();lastDom='';pushDom(true);pushW();mpTurn()},400)}

/* ---------- Interface du salon ---------- */
function modal(){let m=$$('mpm');if(!m){m=document.createElement('div');m.id='mpm';document.body.appendChild(m)}return m}
function closeModal(){const m=$$('mpm');if(m)m.remove()}
function tiles(sel,taken){return Q.filter(x=>x.st&&!x.soon).map(x=>`<button class="mpt${x.id===sel?' on':''}${x.id===taken?' off':''}" data-q="${x.id}" ${x.id===taken?'disabled':''}><span class="mpf"><img src="${PKF('img/'+x.id+'.webp')}" alt="" style="${typeof faceCrop==='function'?faceCrop(x.id):''}"></span><span>${x.name}</span></button>`).join('')}
function lobbyDraw(){const m=modal();const v=MP.view||'home';let nm='';try{nm=localStorage.getItem('drr_mpname')||''}catch(e){}
 const head=`<div class="mph"><b>👯 JOUER À DEUX</b><button class="mpx" id="mpx">✕</button></div>`;
 if(v==='home')m.innerHTML=`<div class="mpc">${head}<p>Chacune sa queen, dans la même saison. Vous jouez chacune votre tour, en ligne, chacune sur son téléphone.</p>
  <label>Ton prénom</label><input id="mpname" maxlength="16" value="${nm.replace(/"/g,'')}" placeholder="Ex. Grégoire">
  <button class="choose" id="mphost">Créer une partie</button><div class="mpor">ou</div>
  <label>Code de la partie de ton ami·e</label><input id="mpcode" maxlength="4" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.3em;text-align:center">
  <button class="choose alt" id="mpjoin">Rejoindre</button></div>`;
 else if(v==='wait')m.innerHTML=`<div class="mpc">${head}${MP.peer&&MP.peer.open?`<p>Donne ce code à ton ami·e :</p><div class="mpcode">${MP.code}</div><p class="mpsm">Sur son téléphone : Drag Race Royale → 👯 Jouer à deux → Rejoindre.</p><div class="mpdots">En attente de connexion<span>.</span><span>.</span><span>.</span></div>`:`<div class="mpdots">Création de la partie<span>.</span><span>.</span><span>.</span></div>`}</div>`;
 else if(v==='joining')m.innerHTML=`<div class="mpc">${head}<div class="mpdots">Connexion à la partie ${MP.code}<span>.</span><span>.</span><span>.</span></div></div>`;
 else if(v==='pick'){const mineId=MP.role==='h'?MP.hq:MP.gq,other=MP.role==='h'?MP.gq:MP.hq,oname=pname(MP.role==='h'?'g':'h');
  m.innerHTML=`<div class="mpc mpwide">${head}<p>Connectées ! Choisis ta queen.</p>
  <div class="mpst"><span>${pname(MP.role)} (toi) : <b>${mineId?qn(mineId):'…'}</b></span><span>${oname} : <b>${other?qn(other):'en train de choisir…'}</b></span></div>
  <div class="mpg">${tiles(mineId,other)}</div>
  ${MP.role==='h'?`<label>Format</label><div class="mpfm"><button class="mpb${MP.fmt==='classique'?' on':''}" data-f="classique">Classique · 14 queens</button><button class="mpb${MP.fmt==='allstars'?' on':''}" data-f="allstars">All Stars · 10 queens</button></div>
  <button class="choose" id="mpgo" ${MP.hq&&MP.gq?'':'disabled style="opacity:.45"'}>Lancer la saison</button>`:`<p class="mpsm">${pname('h')} lance la saison quand vous avez choisi toutes les deux. Format : <b>${MP.fmt==='allstars'?'All Stars':'Classique'}</b></p>`}</div>`}
 const x=$$('mpx');if(x)x.onclick=()=>{if(!MP.started){try{MP.peer&&MP.peer.destroy()}catch(e){}Object.assign(MP,{peer:null,conn:null,role:null,view:'home',hq:null,gq:null})}closeModal()};
 const h=$$('mphost');if(h)h.onclick=host;const j=$$('mpjoin');if(j)j.onclick=join;
 m.querySelectorAll('.mpt').forEach(b=>b.onclick=()=>{const id=b.dataset.q;if(MP.role==='h'){if(id===MP.gq)return;MP.hq=id;lobbySync();lobbyDraw()}else{MP.gq=id;send({t:'pick',id});lobbyDraw()}});
 m.querySelectorAll('.mpb').forEach(b=>b.onclick=()=>{MP.fmt=b.dataset.f;lobbySync();lobbyDraw()});
 const g=$$('mpgo');if(g)g.onclick=startSeason}
window.mpOpen=function(){if(MP.started)return;MP.view=MP.view&&MP.peer?MP.view:'home';lobbyDraw()};

/* ---------- Bouton d'accueil + styles ---------- */
function ui(){const st=document.createElement('style');st.textContent=`
#mpm{position:fixed;inset:0;z-index:9000;background:rgba(6,2,14,.86);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto}
.mpc{width:min(420px,100%);background:linear-gradient(160deg,#1a0830,#0b0414);border:1px solid #ff2d9566;box-shadow:0 0 40px #ff2d9533;padding:18px;color:#fff;font:500 14px/1.4 Inter,sans-serif;display:flex;flex-direction:column;gap:10px;max-height:94vh;overflow:auto}
.mpc.mpwide{width:min(760px,100%)}
.mph{display:flex;justify-content:space-between;align-items:center;font:800 15px Orbitron,Inter,sans-serif;letter-spacing:.1em;color:#ff7ac3}
.mpx{background:none;border:0;color:#fff;font-size:20px;cursor:pointer}
.mpc p{margin:0;opacity:.9}.mpc label{font:700 11px Orbitron,Inter,sans-serif;letter-spacing:.12em;color:#7ef0ff;margin-top:4px}
.mpc input{background:rgba(255,255,255,.06);border:1px solid #ffffff33;color:#fff;font:600 16px Inter,sans-serif;padding:10px 12px;outline:none}
.mpc .choose{margin:2px 0 0;width:100%}
.mpor{text-align:center;opacity:.5;font-size:12px}
.mpcode{font:900 44px Orbitron,Inter,sans-serif;letter-spacing:.3em;text-align:center;color:#ffd400;text-shadow:0 0 18px #ffd40066;padding:6px 0}
.mpsm{font-size:12px;opacity:.7!important}
.mpdots{text-align:center;font-weight:700;opacity:.85}.mpdots span{animation:mpd 1.2s infinite}.mpdots span:nth-child(2){animation-delay:.2s}.mpdots span:nth-child(3){animation-delay:.4s}@keyframes mpd{50%{opacity:0}}
.mpst{display:flex;flex-direction:column;gap:2px;font-size:13px}
.mpg{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}
.mpt{background:#160a26;border:1px solid #ffffff22;padding:0;color:#fff;font:700 10px Inter,sans-serif;cursor:pointer;display:flex;flex-direction:column;text-align:center}
.mpt .mpf{position:relative;display:block;aspect-ratio:1;overflow:hidden}.mpt>span:last-child{padding:4px 2px}
.mpt.on{border-color:#ff2d95;box-shadow:0 0 0 2px #ff2d95}.mpt.off{opacity:.3}
.mpfm{display:flex;gap:6px}.mpb{flex:1;background:rgba(255,255,255,.06);border:1px solid #ffffff33;color:#fff;font:700 12px Inter,sans-serif;padding:9px 6px;cursor:pointer}.mpb.on{background:rgba(255,45,149,.35);border-color:#ff2d95}
#mpbar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 6px);z-index:8000;display:none;font:600 12px Inter,sans-serif;color:#fff;padding:6px 12px;border:1px solid #ffffff33;background:rgba(11,4,20,.9);max-width:94vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:auto}
#mpbar.on{display:block}#mpbar.mine{border-color:#ffd400;box-shadow:0 0 14px #ffd40055}#mpbar.wait{border-color:#7ef0ff88}
#mpbar b{font-family:Orbitron,Inter,sans-serif;letter-spacing:.06em}
.mprc{margin-left:8px;background:#ff2d95;color:#fff;border:0;padding:4px 8px;font:700 11px Inter,sans-serif}
#wk.mpwait{pointer-events:none}
body.mpon #wk{padding-top:34px;box-sizing:border-box}
#mpstart{margin-top:10px;font-size:15px;letter-spacing:.08em;padding:12px 26px;animation:fadein .6s 2.6s both}
`;document.head.appendChild(st);
 const bar=document.createElement('div');bar.id='mpbar';document.body.appendChild(bar);
 const vi=$$('v-intro');if(vi&&!$$('mpstart')){const b=document.createElement('button');b.className='start';b.id='mpstart';b.textContent='👯 JOUER À DEUX';b.onclick=()=>{try{playMusic('intro')}catch(e){}window.mpOpen()};const r=$$('resume');(r||vi.lastChild).after(b)}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();
