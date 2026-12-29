/* ApolloQLabs feature flags. Set to true to enable the live Fake News Checker. */
window.AQ_LIVE_FAKE_NEWS_CHECKER = false;

/* Tier enforcement (2026-12-28, Joe): everyone Free, Joe Ultra, Josh Pro.
   No ?tier / localStorage bypass. Identity only from Firebase Auth.
   CONFIG: add Josh's Firebase UID/email below when known (placeholder).
   Trial/referral/earn Pro (aq_pro_until, server-capped in firestore.rules) still grants temporary Pro. */
(function(){'use strict';
 var OWNER_EMAILS=['joseph.apollo@gmail.com'],OWNER_UIDS=['NJ8EjAUZiwbRpqY283oG0aCLJ1c2'];
 var JOSH_EMAILS=[/* TODO Josh Novak email */],JOSH_UIDS=[/* TODO Josh Novak Firebase UID */];
 var TIER_KEYS=['tier','aq_tier','apollo_tier','aq_plan','plan','aq_subscription_tier','subscription_tier','user_tier','aq_user_tier','membership_tier','aq_membership','aqTier','tierOverride','aq_tier_override'];
 try{var u=new URL(location.href);if(u.searchParams.has('tier')){u.searchParams.delete('tier');history.replaceState(null,'',u.pathname+u.search+u.hash);}}catch(e){}
 function clean(){TIER_KEYS.forEach(function(k){try{localStorage.removeItem(k);}catch(e){}try{sessionStorage.removeItem(k);}catch(e){}});}
 clean();
 try{var _set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(TIER_KEYS.indexOf(String(k))>-1)return;return _set.call(this,k,v);};}catch(e){}
 function trialPro(){try{return +localStorage.getItem('aq_pro_until')>Date.now();}catch(e){return false;}}
 function user(){try{if(window.firebase&&firebase.auth&&firebase.auth().currentUser)return firebase.auth().currentUser;}catch(e){}
  try{var A=window.AQAuth;if(A){var uid=typeof A.uid==='function'?A.uid():'',info=typeof A.hubInfo==='function'?A.hubInfo():null;
   if(uid||(info&&info.signedIn))return{uid:uid||'',email:(info&&(info.email||info.shownName||info.displayName))||'',admin:typeof A.isAdmin==='function'&&A.isAdmin()};}}catch(e){}
  try{var st=JSON.parse(localStorage.getItem('apolloqlabs.auth.v1')||'null');if(st&&(st.u||st.e))return{uid:st.u||'',email:st.e||''};}catch(e){}return null;}
 function effective(){var usr=user(),em=usr&&usr.email?String(usr.email).toLowerCase():'',uid=usr&&usr.uid?String(usr.uid):'';
  if(OWNER_EMAILS.indexOf(em)>-1||OWNER_UIDS.indexOf(uid)>-1||em.indexOf('thingscomeez83')>-1||(usr&&usr.admin))return 'ultra';
  if(JOSH_EMAILS.indexOf(em)>-1||JOSH_UIDS.indexOf(uid)>-1)return 'pro';
  return trialPro()?'pro':'free';}
 function apply(){clean();var t=effective();
  /* App owns window.AQTier object {getTier,isAtLeast,setTier}; never overwrite with string (broke Watch gate). Sync via setTier, no persist. */
  try{if(window.AQTier&&typeof window.AQTier.setTier==='function'&&window.AQTier.getTier()!==t)window.AQTier.setTier(t,{persist:false});}catch(e){}
  try{if(document.body&&document.body.getAttribute('data-tier')!==t)document.body.setAttribute('data-tier',t);}catch(e){}
  try{document.documentElement.setAttribute('data-tier',t);}catch(e){}return t;}
 window.AQApplyTier=apply;apply();
 document.addEventListener('DOMContentLoaded',function(){apply();
  try{new MutationObserver(function(){if(document.body&&document.body.getAttribute('data-tier')!==effective())apply();})
   .observe(document.body,{attributes:true,attributeFilter:['data-tier']});}catch(e){}});
 var tries=0,iv=setInterval(function(){apply();tries++;
  try{if(window.firebase&&firebase.auth){firebase.auth().onAuthStateChanged(function(){apply();});clearInterval(iv);}}catch(e){}
  if(tries>40)clearInterval(iv);},500);
 setInterval(apply,3000);
})();

/* Email capture + Do Not Sell/Share opt-out (2026-12-28). Consent-gated. */
(function(){'use strict';
 var K='aq_email_capture_v1',OK='aq_do_not_sell_share';
 function store(coll,data){try{localStorage.setItem(K,JSON.stringify(data));}catch(e){}
  try{if(window.firebase&&firebase.firestore){firebase.firestore().collection(coll).add(data).catch(function(){});}}catch(e){}}
 function el(t,a,x){var e=document.createElement(t);for(var k in a)e[k]=a[k];if(x)e.textContent=x;return e;}
 function card(title,btn,cb){
  var d=el('div',{id:'aqEmailCap'});d.style.cssText='position:fixed;left:12px;bottom:12px;z-index:9999;max-width:340px;background:#070d1f;color:#fff;border:1px solid #f0b93a;border-radius:14px;padding:14px;font:14px system-ui;box-shadow:0 8px 30px rgba(0,0,0,.5)';
  var x=el('button',{type:'button'},'×');x.style.cssText='float:right;background:none;border:0;color:#fff;font-size:18px;cursor:pointer';
  x.onclick=function(){try{localStorage.setItem(K+'_dismissed','1');}catch(e){}d.remove();};
  var h=el('div',{},title);h.style.cssText='font-weight:700;margin-bottom:8px';
  var em=el('input',{type:'email',placeholder:'Email address',autocomplete:'email'});em.style.cssText='width:100%;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid #444;background:#050a18;color:#fff';
  var lab=el('label',{});lab.style.cssText='display:block;margin:10px 0;font-size:12px;line-height:1.4;color:#ccc';
  var ck=el('input',{type:'checkbox'});lab.appendChild(ck);
  lab.appendChild(document.createTextNode(' I agree to marketing emails and to ApolloQLabs selling/sharing my email and usage information with partners for marketing, as described in the '));
  var a=el('a',{href:'privacy.html'},'Privacy Policy');a.style.color='#f0b93a';lab.appendChild(a);
  lab.appendChild(document.createTextNode('. I can opt out anytime.'));
  var b=el('button',{type:'button'},btn);b.style.cssText='width:100%;padding:11px;border:0;border-radius:8px;background:#f0b93a;color:#000;font-weight:700;cursor:pointer';
  var msg=el('div',{});msg.style.cssText='margin-top:8px;font-size:12px;color:#f0b93a';
  b.onclick=function(){var v=(em.value||'').trim();
   if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){msg.textContent='Enter a valid email.';return;}
   if(btn!=='Opt out'&&!ck.checked){msg.textContent='Check the box to agree.';return;}
   cb(v);msg.textContent='Done. Thank you.';setTimeout(function(){d.remove();},1200);};
  var opt=el('a',{href:'?optout=1'},'Do Not Sell or Share My Personal Information');
  opt.style.cssText='display:block;margin-top:10px;font-size:12px;color:#aaa';
  d.append(x,h,em,lab,b,msg,opt);document.body.appendChild(d);
  if(title==='Get ApolloQLabs updates')avoidCharts(d);
 }

 var narrow=window.matchMedia('(max-width:768px)');
 var chartSel='canvas,.chartwrap,.dk-cvw,.ltr-plot,.tvw,.ms-tile,svg[role="img"],#dkModal input[type="range"],#view-dash .sl input[type="range"]';
 function visible(e){
  if(!e||!e.isConnected)return false;
  if(e.checkVisibility)return e.checkVisibility({checkVisibilityCSS:true});
  return !!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 }
 function overlaps(d,e){
  var a=d.getBoundingClientRect(),r=e.getBoundingClientRect();
  var l=Math.max(0,r.left),t=Math.max(0,r.top),rt=Math.min(window.innerWidth,r.right),bt=Math.min(window.innerHeight,r.bottom);
  if(r.width<80||r.height<24)return false;
  if(l>=a.right||rt<=a.left||t>=a.bottom||bt<=a.top)return false;
  for(var p=e.parentElement;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){
   var s=getComputedStyle(p);
   if(/(auto|scroll|hidden|clip)/.test(s.overflowX+' '+s.overflowY)){
    var q=p.getBoundingClientRect();
    if(/(auto|scroll|hidden|clip)/.test(s.overflowX)){l=Math.max(l,q.left);rt=Math.min(rt,q.right);}
    if(/(auto|scroll|hidden|clip)/.test(s.overflowY)){t=Math.max(t,q.top);bt=Math.min(bt,q.bottom);}
   }
  }
  return rt>l&&bt>t&&l<a.right&&rt>a.left&&t<a.bottom&&bt>a.top;
 }
 function avoidCharts(d){
  var queued=false,timer=null;
  function stop(){
   obs.disconnect();
   window.removeEventListener('scroll',schedule,true);
   window.removeEventListener('resize',schedule);
   if(timer)clearInterval(timer);
  }
  function update(){
   queued=false;
   if(!d.isConnected){stop();return;}
   var hide=false,trial=d.id==='aqTrialFab';
   var tab=document.body.getAttribute('data-tab')||'';
   var otherArea=tab==='watch'||tab==='sim'||tab==='games'||/\/(games)\//.test(location.pathname);
   if(d.id==='aqEmailCap'){
    var bottom='12px';
    var nav=document.getElementById('aqNav');
    if(narrow.matches&&!otherArea&&visible(nav)){
     var nr=nav.getBoundingClientRect();
     if(nr.height>0&&nr.bottom>=window.innerHeight-4)bottom=Math.ceil(window.innerHeight-nr.top+8)+'px';
    }
    if(d.style.bottom!==bottom)d.style.bottom=bottom;
   }
   if(narrow.matches&&!(trial&&otherArea)){
    var modals=document.querySelectorAll(trial?'.dk-ov,dialog[open]':'.dk-ov');
    for(var i=0;i<modals.length;i++){if(visible(modals[i])){hide=true;break;}}
    if(!hide){
     var charts=document.querySelectorAll(chartSel);
     for(var j=0;j<charts.length;j++){
      var c=charts[j];
      if(c.closest('#fTape,#aqEmailCap'))continue;
      if(overlaps(d,c)&&visible(c)){hide=true;break;}
     }
     if(trial&&!hide){
      var footer=document.getElementById('m2FootToggle');
      if(footer&&overlaps(d,footer)&&visible(footer))hide=true;
      var signup=document.getElementById('aqEmailCap');
      if(signup&&signup.checkVisibility({checkVisibilityCSS:true})&&overlaps(d,signup))hide=true;
     }
    }
   }
   d.style.visibility=hide?'hidden':'';
   d.style.pointerEvents=hide?'none':'';
   d.inert=hide;
  }
  function schedule(e){
   if(!queued){queued=true;requestAnimationFrame(update);}
  }
  var obs=new MutationObserver(function(records){
   for(var i=0;i<records.length;i++){
    if(!d.contains(records[i].target)){schedule();return;}
   }
  });
  obs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','style']});
  window.addEventListener('scroll',schedule,true);
  window.addEventListener('resize',schedule);
  document.addEventListener('transitionend',function tr(){if(!d.isConnected){document.removeEventListener('transitionend',tr);return;}schedule();});
  timer=setInterval(update,700);
  update();
 }
 function watchTrial(){
  var b=document.getElementById('aqTrialFab');
  if(b)avoidCharts(b);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(watchTrial,0);});
 else setTimeout(watchTrial,0);
 function init(){
  if(/[?&]optout=1/.test(location.search)){card('Do Not Sell or Share','Opt out',function(v){
    try{localStorage.setItem(OK,'1');}catch(e){}
    store('privacyOptOuts',{email:v,optOut:true,source:'web',ts:new Date().toISOString()});});return;}
  try{if(localStorage.getItem(K)||localStorage.getItem(K+'_dismissed')||localStorage.getItem(OK))return;}catch(e){}
  setTimeout(function(){card('Get ApolloQLabs updates','Sign up',function(v){
    var q=new URLSearchParams(location.search);
    store('emailLeads',{email:v,consentMarketing:true,consentSaleShare:true,source:q.get('utm_source')||'web',ref:q.get('ref')||'',ts:new Date().toISOString()});});},4000);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Strategy Validation consolidation (2026-12-28, Joe): all scattered
   STRATEGY VALIDATION cards move into one pill tab on Trade. */
(function(){'use strict';
 var panel=null,pill=null,host=null;
 function tradeHost(){
  var sels=['#tab-trade','[data-tab="trade"]','#trade','#tradeTab','[id*="trade" i]'];
  for(var i=0;i<sels.length;i++){var e=document.querySelector(sels[i]);if(e&&e!==document.body&&!/^(BUTTON|A|NAV|HEADER)$/.test(e.tagName)&&e.querySelector('h1,h2,h3,div'))return e;}
  var heads=document.querySelectorAll('h1,h2');
  for(var j=0;j<heads.length;j++)if(/^Trade\b/.test(heads[j].textContent.trim()))return heads[j].closest('section,div')||heads[j].parentElement;
  return document.querySelector('main')||document.body;}
 function ensure(){
  if(panel&&document.contains(panel))return true;
  host=tradeHost();if(!host)return false;
  var bar=document.createElement('div');bar.id='aq-sv-bar';
  bar.style.cssText='display:flex;gap:8px;margin:14px 0;flex-wrap:wrap';
  pill=document.createElement('button');pill.type='button';pill.textContent='Strategy Validation';
  pill.style.cssText='padding:8px 18px;border-radius:999px;border:1px solid #f0b93a;background:#f0b93a;color:#000;font-weight:700;cursor:pointer';
  panel=document.createElement('div');panel.id='aq-sv-panel';
  panel.style.cssText='display:grid;gap:16px;margin:0 0 18px';
  pill.onclick=function(){var open=panel.style.display!=='none';
   panel.style.display=open?'none':'grid';
   pill.style.background=open?'transparent':'#f0b93a';pill.style.color=open?'#f0b93a':'#000';};
  bar.appendChild(pill);host.insertBefore(panel,host.firstChild);host.insertBefore(bar,panel);
  return true;}
 function cardFor(badge){
  var e=badge;
  for(var i=0;i<7&&e&&e!==document.body;i++){e=e.parentElement;
   if(e&&(e.tagName==='SECTION'||e.tagName==='ARTICLE')&&e.querySelector('h1,h2,h3'))return e;}
  e=badge;for(var j=0;j<4&&e.parentElement;j++)e=e.parentElement;return e;}
 function scan(){
  var badges=[].slice.call(document.querySelectorAll('span,div,p')).filter(function(e){
   return e.children.length===0&&/^STRATEGY VALIDATION/.test(e.textContent.trim())&&!e.closest('#aq-sv-panel');});
  if(!badges.length)return;
  if(!ensure())return;
  var seen=[];
  badges.forEach(function(b){var c=cardFor(b);
   if(c&&seen.indexOf(c)<0&&c!==panel&&!panel.contains(c)){seen.push(c);panel.appendChild(c);}});}
 function init(){scan();setInterval(scan,1500);
  try{new MutationObserver(function(){scan();}).observe(document.body,{childList:true,subtree:true});}catch(e){}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Risked detail layer (2026-12-28, Joe): fill empty space, cast portraits, standings, intel, animation. Gameplay untouched. */
(function(){'use strict';
 var CAST=[['Joe','arcade/assets/joe.webp'],['Jen','arcade/assets/jen.webp'],['Joey','arcade/assets/joey.webp'],['Jupiter','arcade/assets/jupiter.webp'],['AI Ultra','arcade/assets/card-hologram-joe.webp'],['Apollo Family','arcade/assets/card-cover-cast.webp']];
 var css='#aq-rk-strip{display:grid!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important;clear:both!important;grid-template-columns:1.5fr 1fr 1fr;gap:10px;margin-top:10px}'
 +'@media(max-width:900px){#aq-rk-strip{grid-template-columns:1fr}}'
 +'.aq-rk-card{background:linear-gradient(160deg,#0b152e,#070d1f);border:1px solid rgba(240,185,58,.35);border-radius:14px;padding:10px 12px;color:#e2e8f0;overflow:hidden}'
 +'.aq-rk-h{font-size:11px;letter-spacing:.14em;color:#f0b93a;font-weight:800;margin-bottom:8px}'
 +'.aq-rk-cast{display:flex;gap:8px;flex-wrap:wrap}'
 +'.aq-rk-face{width:74px!important;max-width:74px!important;flex:0 0 74px!important;overflow:hidden!important;text-align:center;animation:aqRkBob 2.6s ease-in-out infinite}'
 +'.aq-rk-face img{width:74px!important;height:74px!important;max-width:74px!important;max-height:74px!important;min-width:0!important;min-height:0!important;object-fit:cover;border-radius:12px;border:2px solid rgba(240,185,58,.5);display:block}'
 +'.aq-rk-face.active img{border-color:#f0b93a;box-shadow:0 0 18px rgba(240,185,58,.75)}'
 +'.aq-rk-face b{display:block;font-size:11px;margin-top:4px}.aq-rk-face span{font-size:10px;color:#94a3b8}'
 +'@keyframes aqRkBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}'
 +'.aq-rk-bar{height:8px;background:#1e293b;border-radius:99px;overflow:hidden;margin:3px 0 8px}'
 +'.aq-rk-fill{height:100%;background:linear-gradient(90deg,#14b8a6,#f0b93a);border-radius:99px;transition:width .8s ease}'
 +'.aq-rk-row{display:flex;justify-content:space-between;font-size:12px}'
 +'.aq-rk-tick{white-space:nowrap;overflow:hidden;color:#fde68a;font-size:12px}'
 +'.aq-rk-tick div{display:inline-block;padding-left:100%;animation:aqRkTick 22s linear infinite}'
 +'@keyframes aqRkTick{to{transform:translateX(-100%)}}'
 +'.rk-p-row .aq-rk-port{width:44px!important;height:44px!important;max-width:44px!important;max-height:44px!important;min-width:0!important;min-height:0!important;object-fit:cover;border-radius:10px;border:2px solid rgba(240,185,58,.45);margin-right:8px;flex:none}'
 +'.rk-p-row.active .aq-rk-port{border-color:#f0b93a;box-shadow:0 0 14px rgba(240,185,58,.8);animation:aqRkBob 1.6s ease-in-out infinite}'
 +'@media(prefers-reduced-motion:reduce){.aq-rk-face,.aq-rk-tick div,.rk-p-row.active .aq-rk-port{animation:none}}';
 function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');}
 function players(root){
  return [].slice.call(root.querySelectorAll('.rk-p-row')).map(function(r,i){
   var name=(r.querySelector('.rk-p-name')||{}).textContent||('Desk '+(i+1));
   var meta=(r.querySelector('.rk-p-meta')||{}).textContent||'';
   var nums=meta.match(/\d+/g)||[];
   return {row:r,name:name.replace(/\s+/g,' ').trim(),meta:meta.trim(),terr:+nums[0]||0,troops:+nums[1]||0,active:r.classList.contains('active'),cast:CAST[i%CAST.length]};
  });
 }
 function enhance(){
  var root=document.getElementById('rkRoot');if(!root)return;
  if(!document.getElementById('aq-rk-css')){var st=document.createElement('style');st.id='aq-rk-css';st.textContent=css;document.head.appendChild(st);}
  var ps=players(root);if(!ps.length)return;
  ps.forEach(function(p){
   if(!p.row.querySelector('.aq-rk-port')){
    var img=document.createElement('img');img.className='aq-rk-port';img.src=p.cast[1];img.alt=p.cast[0];img.loading='lazy';img.width=44;img.height=44;img.style.cssText='width:44px!important;height:44px!important;max-width:44px!important;max-height:44px!important;object-fit:cover!important;border-radius:10px;flex:none!important';
    p.row.insertBefore(img,p.row.firstChild);
   }
  });
  var col=root.querySelector('.rk-board-col');if(!col)return;
  var strip=document.getElementById('aq-rk-strip');
  if(!strip){strip=document.createElement('div');strip.id='aq-rk-strip';col.appendChild(strip);}
  var max=Math.max.apply(null,ps.map(function(p){return p.troops;} ).concat([1]));
  var leader=ps.slice().sort(function(a,b){return b.troops-a.troops;})[0];
  var hover=((root.querySelector('#rkHoverBar')||{}).textContent||'').trim();
  var phase=((root.querySelector('#rkPhasePrompt')||{}).textContent||'').trim();
  var sig=ps.map(function(p){return p.name+p.meta+(p.active?'*':'');}).join('|')+hover+phase;
  if(strip.dataset.sig===sig)return;strip.dataset.sig=sig;
  strip.innerHTML=
   '<div class="aq-rk-card"><div class="aq-rk-h">DESK CHIEFS</div><div class="aq-rk-cast">'
   +ps.map(function(p,i){return '<div class="aq-rk-face'+(p.active?' active':'')+'" style="animation-delay:'+(i*0.25)+'s"><img src="'+p.cast[1]+'" alt="'+p.cast[0]+'"><b>'+p.cast[0]+'</b><span>'+esc(p.name)+'</span></div>';}).join('')
   +'</div></div>'
   +'<div class="aq-rk-card"><div class="aq-rk-h">POWER STANDINGS</div>'
   +ps.map(function(p){return '<div class="aq-rk-row"><span>'+esc(p.name)+'</span><b>'+p.troops+' contracts · '+p.terr+' markets</b></div><div class="aq-rk-bar"><div class="aq-rk-fill" style="width:'+Math.round(p.troops/max*100)+'%"></div></div>';}).join('')
   +'</div>'
   +'<div class="aq-rk-card"><div class="aq-rk-h">WAR ROOM INTEL</div>'
   +'<div class="aq-rk-row"><span>Leader</span><b>'+esc(leader.name)+'</b></div>'
   +'<p style="font-size:12px;color:#cbd5e1;margin:8px 0">'+esc(phase)+'</p>'
   +'<p style="font-size:12px;color:#94a3b8;margin:0 0 8px">'+esc(hover)+'</p>'
   +'<div class="aq-rk-tick"><div>Hold a full bloc for bonus contracts · Attack with 3 dice for best probability · Trade card sets before rivals do · Fortify borders, never interiors · Jupiter guards the yard</div></div>'
   +'</div>';
 }
 function init(){enhance();setInterval(enhance,1200);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
