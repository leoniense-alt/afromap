/* =========================================================
   AfroMap · scripts communs
   1. Redirection des anciens liens (#confidentialite, #mentions-legales)
   2. Source de la visite (UTM, provenance, emplacement du bouton) : sans cookie ni stockage
      + formulaires Tally en fenêtre intégrée (rien n'est chargé avant le clic)
   3. Mesure des clics (uniquement si les statistiques sont acceptées)
   4. Bandeau cookies (Google Analytics chargé seulement après « Accepter »)
   ========================================================= */

/* 1. Anciens liens : l'ancienne page d'accueil contenait les pages légales */
(function(){
  var h=location.hash, p=location.pathname;
  if(p==='/'||p==='/index.html'){
    if(h==='#confidentialite') location.replace('/confidentialite/');
    else if(h==='#mentions-legales') location.replace('/mentions-legales/');
  }
})();

/* 3. Mesure : n'envoie rien tant que Google Analytics n'est pas chargé (consentement) */
function afromapTrack(name,params){
  if(window.__afromapGA && typeof window.gtag==='function'){ window.gtag('event',name,params||{}); }
}

/* 2. Source de la visite (liens UTM et provenance), SANS cookie ni stockage dans le navigateur :
      les paramètres sont lus dans l'adresse, retirés de la barre d'adresse (une page partagée ne
      transmet pas la source d'origine), puis ajoutés aux liens internes et aux formulaires. */
var AFROMAP_VISITE_URL='https://isuajyegtbnxmfhslzga.supabase.co/functions/v1/visite'; /* fonction Supabase « visite » : compteurs anonymes par jour et par source */
/* Une visite n'est comptée qu'à l'ARRIVÉE sur le site : ni la navigation entre pages (am=i),
   ni le rechargement, ni le retour arrière ne sont comptés. */
function afromapTypeNavigation(){
  try{ var n=performance.getEntriesByType('navigation')[0]; if(n&&n.type) return n.type; }catch(e){}
  try{ return ({1:'reload',2:'back_forward'})[performance.navigation.type]||'navigate'; }catch(e){ return 'navigate'; }
}
function afromapDoitCompter(src, interne, typeNav){
  return !interne && typeNav==='navigate' && !!(src.utm_source||src.ref);
}
var afromapSource=(function(){
  var KEYS=['utm_source','utm_medium','utm_campaign','utm_content','ref'];
  var url=new URL(location.href), src={}, interne=url.searchParams.get('am')==='i';
  KEYS.forEach(function(k){ var v=url.searchParams.get(k); if(v) src[k]=v.slice(0,100); url.searchParams.delete(k); });
  url.searchParams.delete('am');
  /* Sans UTM : provenance déduite de la page précédente (nom du site seulement) */
  if(!src.utm_source && !src.ref && document.referrer){
    try{ var h=new URL(document.referrer).hostname.replace(/^www\./,''); if(h && h!==location.hostname.replace(/^www\./,'')) src.ref=h; }catch(e){}
  }
  if(url.href!==location.href){ try{ history.replaceState(history.state,'',url.pathname+url.search+url.hash); }catch(e){} }
  /* Comptage anonyme des arrivées par canal (aucun identifiant, aucune donnée stockée sur l'appareil) */
  window.afromapVisiteComptable=afromapDoitCompter(src, interne, afromapTypeNavigation()); /* consultable pour les tests */
  if(window.afromapVisiteComptable && AFROMAP_VISITE_URL && navigator.sendBeacon){
    try{ navigator.sendBeacon(AFROMAP_VISITE_URL, new Blob([JSON.stringify({utm_source:src.utm_source||'',utm_medium:src.utm_medium||'',utm_campaign:src.utm_campaign||'',utm_content:src.utm_content||'',ref:src.ref||'',page:location.pathname})],{type:'text/plain'})); }catch(e){}
  }
  /* Navigation interne : la source suit le visiteur de page en page */
  document.addEventListener('click',function(e){
    var a=e.target.closest('a[href]'); if(!a||a.dataset.form||!Object.keys(src).length) return;
    var u; try{ u=new URL(a.getAttribute('href'),location.href); }catch(err){ return; }
    if(u.origin!==location.origin) return;
    Object.keys(src).forEach(function(k){ u.searchParams.set(k,src[k]); }); u.searchParams.set('am','i');
    a.href=u.pathname+u.search+u.hash;
  },true);
  return src;
})();

/* 2 bis. Formulaires */
(function(){
  var m=document.getElementById('fmodal'); if(!m) return;
  var fr=m.querySelector('iframe'), alt=m.querySelector('.fmodal-alt a'), last=null;

  function open(id, extra, origin){
    var q=new URLSearchParams(), p=new URLSearchParams();
    Object.keys(afromapSource).forEach(function(k){ q.set(k,afromapSource[k]); });
    if(origin) q.set('source',origin);
    if(extra){ Object.keys(extra).forEach(function(k){ if(extra[k]) q.set(k,extra[k]); }); }
    p=new URLSearchParams(q.toString()); /* lien de secours (nouvel onglet) : mêmes informations */
    q.set('alignLeft','1'); q.set('transparentBackground','1');
    fr.src='https://tally.so/embed/'+id+'?'+q.toString();
    alt.href='https://tally.so/r/'+id+(p.toString()?'?'+p.toString():'');
    m.hidden=false; document.documentElement.style.overflow='hidden';
    m.querySelector('.fmodal-close').focus();
    afromapTrack('ouverture_formulaire',{formulaire:id,emplacement:origin||''});
  }
  function close(){ m.hidden=true; fr.removeAttribute('src'); document.documentElement.style.overflow=''; if(last) last.focus(); }

  document.addEventListener('click',function(e){
    var a=e.target.closest('a[data-form]');
    if(!a||e.metaKey||e.ctrlKey||e.shiftKey) return;
    if(window.innerWidth<360){ /* très petits écrans : nouvel onglet, avec la source */
      var q=new URLSearchParams(); Object.keys(afromapSource).forEach(function(k){ q.set(k,afromapSource[k]); });
      if(a.dataset.place) q.set('source',a.dataset.place);
      a.href='https://tally.so/r/'+a.dataset.form+(q.toString()?'?'+q.toString():''); return;
    }
    e.preventDefault(); last=a.closest('.menu')?document.querySelector('.menu summary'):a; open(a.dataset.form,null,a.dataset.place);
  });
  m.addEventListener('click',function(e){ if(e.target===m||e.target.closest('.fmodal-close')) close(); });
  document.addEventListener('keydown',function(e){ if(!m.hidden&&e.key==='Escape') close(); });

  /* Pré-inscription : le prénom et l'e-mail saisis sur la page sont transmis au formulaire */
  document.querySelectorAll('form[data-preform]').forEach(function(f){
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var prenom=f.querySelector('[name=prenom]').value.trim(), email=f.querySelector('[name=email]').value.trim(), err=f.querySelector('.err');
      if(!prenom){ err.textContent='Indiquez votre prénom.'; f.querySelector('[name=prenom]').focus(); return; }
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ err.textContent='Vérifiez votre adresse e-mail.'; f.querySelector('[name=email]').focus(); return; }
      err.textContent=''; last=f.querySelector('button');
      open(f.dataset.preform,{prenom:prenom,email:email},f.dataset.place);
    });
  });

  /* Liens directs vers un formulaire (publications) : afromap.fr/#recommander, /#inscription, /commercants/#candidature */
  var direct={'#recommander':'XxZPBd','#inscription':'rjzMr5','#candidature':'b5bQ42'}[location.hash];
  if(direct){ open(direct,null,'lien-direct'); try{ history.replaceState(history.state,'',location.pathname+location.search); }catch(e){} }
})();

/* Barre d'action mobile : masquée tant que le haut de page (et son formulaire) est visible */
(function(){
  var bar=document.querySelector('.mcta'), hero=document.querySelector('.hero'); if(!bar||!hero||!('IntersectionObserver' in window)) return;
  bar.classList.add('off');
  new IntersectionObserver(function(es){ bar.classList.toggle('off', es[0].isIntersecting); },{threshold:0.15}).observe(hero);
})();

/* 4. Cookies */
(function(){
  var GA_ID='G-3KE55SE2VF';
  var KEY='afromap_consent', SIX_MONTHS=182*24*3600*1000;
  var box=document.getElementById('ck'); if(!box) return;
  function read(){ try{ var c=JSON.parse(localStorage.getItem(KEY)||'null'); if(c&&Date.now()-c.t<SIX_MONTHS) return c.v; }catch(e){} return null; }
  function save(v){ try{ localStorage.setItem(KEY,JSON.stringify({v:v,t:Date.now()})); }catch(e){} }
  function loadGA(){
    if(window.__afromapGA) return; window.__afromapGA=true;
    window.dataLayer=window.dataLayer||[]; window.gtag=function(){ dataLayer.push(arguments); };
    gtag('js',new Date());
    var cfg={cookie_expires:33696000,allow_google_signals:false,allow_ad_personalization_signals:false};
    /* Les UTM ont été retirés de la barre d'adresse : on les redonne à Google Analytics pour l'attribution */
    var src=window.afromapSource||{}, u=new URLSearchParams();
    ['utm_source','utm_medium','utm_campaign','utm_content'].forEach(function(k){ if(src[k]) u.set(k,src[k]); });
    if(u.toString()) cfg.page_location=location.origin+location.pathname+'?'+u.toString();
    gtag('config',GA_ID,cfg);
    var s=document.createElement('script'); s.async=true; s.src='https://www.googletagmanager.com/gtag/js?id='+GA_ID; document.head.appendChild(s);
  }
  function clearGA(){
    document.cookie.split(';').forEach(function(c){ var n=c.split('=')[0].trim(); if(/^_ga/.test(n)){
      var host=location.hostname.replace(/^www\./,'');
      ['',';domain='+host,';domain=.'+host].forEach(function(d){ document.cookie=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'+d; });
    }});
  }
  document.getElementById('ck-yes').addEventListener('click',function(){ save('granted'); box.hidden=true; loadGA(); });
  document.getElementById('ck-no').addEventListener('click',function(){ var was=read(); save('denied'); box.hidden=true; clearGA(); if(was==='granted') location.reload(); });
  document.querySelectorAll('[data-ck-manage]').forEach(function(b){ b.addEventListener('click',function(e){ e.preventDefault(); box.hidden=false; document.getElementById('ck-yes').focus(); }); });
  var c=read(); if(c==='granted') loadGA(); else if(c!=='denied') box.hidden=false;
})();

/* 5. Menu mobile : fonctionne sans script, le script gère seulement la fermeture */
(function(){
  var m=document.querySelector('.menu'); if(!m) return;
  document.addEventListener('click',function(e){ if(m.open&&(!m.contains(e.target)||e.target.closest('.menu a'))) m.open=false; });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&m.open){ m.open=false; m.querySelector('summary').focus(); } });
})();
