/* ApolloQLabs feature flags. Set to true to enable the live Fake News Checker. */
window.AQ_LIVE_FAKE_NEWS_CHECKER = false;

/* Tier enforcement (2026-12-28, Joe): everyone Free, Joe Ultra, Josh Pro.
   No ?tier / localStorage bypass. Identity only from Firebase Auth.
   CONFIG: add Josh's Firebase UID/email below when known (placeholder).
   Trial/referral/earn Pro only from Firestore users/{uid}/entitlements (expiresAt, rules-capped <8d).
   localStorage (auth snapshot, aq_pro_until) is never trusted for identity or tier. */
(function(){'use strict';
 var OWNER_EMAILS=['joseph.apollo@gmail.com'],OWNER_UIDS=['NJ8EjAUZiwbRpqY283oG0aCLJ1c2'];
 var JOSH_EMAILS=[/* TODO Josh Novak email */],JOSH_UIDS=[/* TODO Josh Novak Firebase UID */];
 var TIER_KEYS=['aq_pro_until','tier','aq_tier','apollo_tier','aq_plan','plan','aq_subscription_tier','subscription_tier','user_tier','aq_user_tier','membership_tier','aq_membership','aqTier','tierOverride','aq_tier_override'];
 try{var u=new URL(location.href);if(u.searchParams.has('tier')){u.searchParams.delete('tier');history.replaceState(null,'',u.pathname+u.search+u.hash);}}catch(e){}
 function clean(){TIER_KEYS.forEach(function(k){try{localStorage.removeItem(k);}catch(e){}try{sessionStorage.removeItem(k);}catch(e){}});}
 clean();
 try{var _set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(TIER_KEYS.indexOf(String(k))>-1)return;return _set.call(this,k,v);};}catch(e){}
 var _entExp=0,_entUid='';
 function trialPro(){return _entExp>Date.now();}
 function refreshEnt(){var usr=user(),uid=usr&&usr.uid?String(usr.uid):'';
  if(!uid){_entExp=0;_entUid='';return;}
  try{if(window.firebase&&firebase.firestore){firebase.firestore().collection('users').doc(uid).collection('entitlements').get().then(function(qs){var m=0;qs.forEach(function(d){var x=d.data()||{},e=x.expiresAt;var t=e&&e.toMillis?e.toMillis():(typeof e==='number'?e:Date.parse(e||''));if(t>m)m=t;});_entExp=m;_entUid=uid;apply();}).catch(function(){});}}catch(e){}}
 function user(){try{if(window.firebase&&firebase.auth&&firebase.auth().currentUser)return firebase.auth().currentUser;}catch(e){}
  try{var A=window.AQAuth;if(A&&typeof A.uid==='function'&&A.uid())return{uid:A.uid(),email:'',admin:typeof A.isAdmin==='function'&&A.isAdmin()};}catch(e){}
  return null;}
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
  try{if(window.firebase&&firebase.auth){firebase.auth().onAuthStateChanged(function(){refreshEnt();apply();});clearInterval(iv);}}catch(e){}
  if(tries>40)clearInterval(iv);},500);
 setInterval(apply,3000);setInterval(refreshEnt,60000);refreshEnt();
})();

/* Email capture + Do Not Sell/Share opt-out (2026-12-28). Consent-gated. */
(function(){'use strict';
 var K='aq_email_capture_v1',OK='aq_do_not_sell_share';
 function store(coll,data){try{localStorage.setItem(K,JSON.stringify(data));}catch(e){}
  try{if(window.firebase&&firebase.firestore){firebase.firestore().collection(coll).add(data).catch(function(){});}}catch(e){}}
 function el(t,a,x){var e=document.createElement(t);for(var k in a)e[k]=a[k];if(x)e.textContent=x;return e;}
 function card(title,btn,cb){
  var d=el('div',{id:'aqEmailCap',className:'aq-email-cap'});
  var x=el('button',{type:'button',className:'aq-email-x'},'×');
  x.onclick=function(){try{localStorage.setItem(K+'_dismissed','1');}catch(e){}d.remove();};
  var h=el('div',{className:'aq-email-h'},title);
  var em=el('input',{type:'email',placeholder:'Email address',autocomplete:'email',className:'aq-email-in'});
  var lab=el('label',{className:'aq-email-lab'});
  var ck=el('input',{type:'checkbox'});lab.appendChild(ck);
  lab.appendChild(document.createTextNode(' I agree to marketing emails and to ApolloQLabs selling/sharing my email and usage information with partners for marketing, as described in the '));
  var a=el('a',{href:'privacy.html',className:'aq-email-link'},'Privacy Policy');lab.appendChild(a);
  lab.appendChild(document.createTextNode('. I can opt out anytime.'));
  var b=el('button',{type:'button',className:'aq-email-btn'},btn);
  var msg=el('div',{className:'aq-email-msg'});
  b.onclick=function(){var v=(em.value||'').trim();
   if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){msg.textContent='Enter a valid email.';return;}
   if(btn!=='Opt out'&&!ck.checked){msg.textContent='Check the box to agree.';return;}
   cb(v);msg.textContent='Done. Thank you.';setTimeout(function(){d.remove();},1200);};
  var opt=el('a',{href:'?optout=1'},'Do Not Sell or Share My Personal Information');
  opt.className='aq-email-opt';
  d.append(x,h,em,lab,b,msg,opt);
  /* In-flow at end of page wrap: never covers content (was fixed overlay). */
  var wrap=document.querySelector('body > .wrap');
  if(wrap)wrap.appendChild(d);else document.body.appendChild(d);
 }

 function reserveSignupSpace(d){
  var spacer=document.createElement('div');
  spacer.id='aqEmailSpace';spacer.setAttribute('aria-hidden','true');
  spacer.style.cssText='display:block;clear:both;flex:none;margin:0;padding:0;border:0;pointer-events:none;height:0';
  var wrap=document.querySelector('body > .wrap');
  if(wrap)wrap.insertAdjacentElement('afterend',spacer);
  else document.body.insertBefore(spacer,d);
  var root=document.documentElement;
  var oldPad=root.style.getPropertyValue('scroll-padding-bottom'),oldPriority=root.style.getPropertyPriority('scroll-padding-bottom');
  var timer=null,observer=null;
  function sync(){
   if(!d.isConnected){
    spacer.remove();
    if(oldPad)root.style.setProperty('scroll-padding-bottom',oldPad,oldPriority);
    else root.style.removeProperty('scroll-padding-bottom');
    if(timer)clearInterval(timer);
    if(observer)observer.disconnect();
    window.removeEventListener('resize',sync);
    return;
   }
   var rect=d.getBoundingClientRect();
   if(!rect.height)return;
   var h=Math.max(0,Math.ceil(window.innerHeight-rect.top+8))+'px';
   if(spacer.style.height!==h)spacer.style.height=h;
   if(root.style.getPropertyValue('scroll-padding-bottom')!==h)root.style.setProperty('scroll-padding-bottom',h,'important');
  }
  observer=new MutationObserver(function(){sync();});
  observer.observe(document.body,{childList:true});
  observer.observe(d,{attributes:true,attributeFilter:['style'],childList:true,subtree:true,characterData:true});
  window.addEventListener('resize',sync);
  timer=setInterval(sync,700);
  sync();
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
   if(narrow.removeEventListener)narrow.removeEventListener('change',schedule);else if(narrow.removeListener)narrow.removeListener(schedule);
   if(timer)clearInterval(timer);
  }
  function update(){
   queued=false;
   if(!d.isConnected){stop();return;}
   var hide=false,trial=d.id==='aqTrialFab';
   var tab=document.body.getAttribute('data-tab')||'';
   var otherArea=tab==='games'||/\/(games)\//.test(location.pathname);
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
  if(narrow.addEventListener)narrow.addEventListener('change',schedule);else if(narrow.addListener)narrow.addListener(schedule);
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
  bar.className='aq-sv-bar';
  pill=document.createElement('button');pill.type='button';pill.textContent='Strategy Validation';
  pill.className='aq-sv-pill';pill.setAttribute('aria-expanded','true');
  panel=document.createElement('div');panel.id='aq-sv-panel';
  panel.className='aq-sv-panel';
  pill.onclick=function(){var closed=panel.classList.toggle('aq-sv-closed');pill.classList.toggle('aq-sv-off',closed);pill.setAttribute('aria-expanded',closed?'false':'true');};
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

/* Risked portrait layer removed 2026-12-28 (Joe): giant portraits broke board. Cleanup any stale nodes. */
(function(){'use strict';function clean(){['aq-rk-strip','aq-rk-css'].forEach(function(id){var e=document.getElementById(id);if(e)e.remove();});document.querySelectorAll('.aq-rk-port,.aq-rk-face').forEach(function(e){e.remove();});}clean();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',clean);var n=0,t=setInterval(function(){clean();if(++n>40)clearInterval(t);},500);})();

/* Paid tiers: hide Upgrade/Try Pro everywhere; acct avatar fallback (2026-12-28). */
(function(){'use strict';
 /* Tier rules in growth.css (CSP blocks JS-injected <style>). */
 function fixAcct(){var b=document.getElementById('acctBtn');if(!b)return;
  if(b.querySelector('img')||b.textContent.trim())return;
  var em='';try{var st=JSON.parse(localStorage.getItem('apolloqlabs.auth.v1')||'null');em=(st&&st.e)||'';}catch(e){}
  b.textContent=em?em.charAt(0).toUpperCase():'👤';}
 setInterval(fixAcct,1000);fixAcct();
})();

/* Social icon row beside every Subscribe on YouTube (Joe 2026-12-28): compact, same space. */
(function(){'use strict';
 var LINKS=[
  ['YouTube @ApolloQLabs','https://www.youtube.com/@ApolloQLabs?sub_confirmation=1','#ff0033','M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .6 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 23.4 12 31 31 0 0 0 23 7.2zM9.8 15.5v-7l6 3.5z'],
  ['TikTok @apolloqlabs','https://www.tiktok.com/@apolloqlabs','#25f4ee','M16.5 3c.4 2.3 1.9 3.8 4.2 4v3c-1.6 0-3-.5-4.2-1.3v6.5a5.4 5.4 0 1 1-5.4-5.4c.3 0 .7 0 1 .1v3.1a2.3 2.3 0 1 0 1.4 2.2V3h3z'],
  ['Instagram @apolloqlabs','https://www.instagram.com/apolloqlabs/','#e1306c','M12 8.2A3.8 3.8 0 1 0 12 15.8 3.8 3.8 0 0 0 12 8.2zm0-2A5.8 5.8 0 1 1 12 17.8 5.8 5.8 0 0 1 12 6.2zM17.8 5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h14V5H5z'],
  ['Facebook ApolloqLabs 2.0','https://www.facebook.com/100063698126304','#1877f2','M14 8h2.5V4.5H14A4.5 4.5 0 0 0 9.5 9v2H7v3.5h2.5V21H13v-6.5h2.5l.5-3.5h-3V9c0-.6.4-1 1-1z']
 ];
 /* Social row rules in growth.css (CSP blocks JS-injected <style>). */
 function row(){var d=document.createElement('div');d.className='aq-soc-row';d.setAttribute('aria-label','ApolloQLabs social channels');
  LINKS.forEach(function(L){var a=document.createElement('a');a.href=L[1];a.target='_blank';a.rel='noopener';a.title=L[0];a.setAttribute('aria-label',L[0]);
   a.innerHTML='<svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true"><path fill="'+L[2]+'" d="'+L[3]+'"/></svg>';d.appendChild(a);});
  return d;}
 function scan(){
  var hosts=[];
  document.querySelectorAll('a[href*="youtube.com/@ApolloQLabs"]').forEach(function(a){
   if(!/subscribe/i.test(a.textContent||''))return;
   if(a.closest&&a.closest('.yt-sub-foot-inline,footer.disc'))return;
   var host=a.closest&&a.closest('.yt-sub');
   if(host&&hosts.indexOf(host)<0)hosts.push(host);});
  /* Row lives INSIDE each Subscribe host (Learn + footer), own centered line.
     Sibling rows were lost/hidden on narrow; keep exactly one per host. */
  document.querySelectorAll('.aq-soc-row').forEach(function(r){
   if(hosts.indexOf(r.parentElement)<0)r.remove();});
  hosts.forEach(function(host){
   var rows=host.querySelectorAll(':scope > .aq-soc-row');
   rows.forEach(function(r,i){if(i>0)r.remove();});
   if(!rows.length)host.appendChild(row());});}
 scan();setInterval(scan,1500);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);
})();

/* LiveTrack scorecard sync: bundled data can lag track-record/ledger.jsonl.
   Recompute headline numbers from scorecard.json positions (open risk only)
   and patch the rendered card so it matches the public ledger. */
(function(){'use strict';
 function money(v){var n=Math.round(Math.abs(v));return (v<0?'-$':'+$')+n.toLocaleString('en-US');}
 function agg(ps,g){var a={entered:0,open:0,settled:0,wins:0,total:0,fin:0,op:0,risk:0};
  ps.forEach(function(p){if(p.group!==g)return;a.entered++;a.total+=+p.per1000||0;
   if(p.status==='settled'){a.settled++;a.fin+=+p.per1000||0;if(p.won||p.pl>0)a.wins++;}
   else{a.open++;a.op+=+p.per1000||0;a.risk+=+p.risk||0;}});return a;}
 function patch(D){
  var card=document.getElementById('liveTrack');if(!card||!D||!D.positions)return false;
  var P=agg(D.positions,'pick'),X=agg(D.positions,'avoid');
  card.querySelectorAll('.ltr-kpis .edg-kpi').forEach(function(k){
   var lab=(k.querySelector('.k')||{}).textContent||'',v=k.querySelector('.v'),sub=k.querySelector('.s');
   if(!v)return;
   if(/Picks per/.test(lab)){v.textContent=money(P.total);if(sub)sub.textContent='finished '+money(P.fin)+' \u00b7 open '+money(P.op);}
   else if(/Win rate/.test(lab)&&P.settled){v.textContent=Math.round(P.wins/P.settled*100)+'%';if(sub)sub.textContent=P.wins+' of '+P.settled+' finished';}
   else if(/Avoid group/.test(lab)){v.textContent=money(X.total);if(sub)sub.textContent=X.settled?('won '+X.wins+' of '+X.settled):(X.entered+' trades, none finished');}
   else if(/Open Trades/.test(lab)){v.textContent=String(P.open+X.open);if(sub)sub.textContent='$'+Math.round(P.risk+X.risk).toLocaleString('en-US')+' at risk on paper';}
   else if(/Next settlement/.test(lab)&&sub){sub.textContent=(P.settled+X.settled)+' finished so far';}
  });
  var asof=card.querySelector('.ltr-asof');
  if(asof&&D.chain){var code=asof.querySelector('code');
   if(code)code.textContent=String(D.chain.head||'').slice(0,10)+'\u2026'+String(D.chain.head||'').slice(-6);
   var spans=asof.querySelectorAll('span');
   if(spans[0])spans[0].textContent='Rule version '+D.ruleVersion+' \u00b7 '+(D.days||[]).length+' trading days logged \u00b7 '+(P.entered+X.entered)+' trades';}
  card.setAttribute('data-aq-ltr-synced',String((D.chain&&D.chain.rows)||''));
  return true;}
 var tries=0;
 function run(){tries++;
  if(!document.getElementById('liveTrack')){if(tries<20)setTimeout(run,1000);return;}
  fetch('track-record/scorecard.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;})
   .then(function(D){if(!patch(D)&&tries<20)setTimeout(run,1000);}).catch(function(){});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();

/* Hero demo (2026-12-29, Joe): first-join live Practice demo, in-flow top of
   Markets, dismissible, never covers content, no real/practice trades touched. */
(function(){'use strict';
 var K='aq_hero_demo_dismissed',gone=false,state={type:'call',spot:105,strike:100,prem:3};
 function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
 function money(v){return (v<0?'-$':'+$')+Math.abs(Math.round(v)).toLocaleString('en-US');}
 function pl(spot){var intrinsic=state.type==='call'?Math.max(0,spot-state.strike):Math.max(0,state.strike-spot);return (intrinsic-state.prem)*100;}
 function build(){
  var d=el('section','aq-hero-demo');d.id='aqHeroDemo';d.setAttribute('aria-label','Live Practice demo');
  var x=el('button','aq-hero-x','×');x.type='button';x.setAttribute('aria-label','Dismiss demo');
  x.onclick=function(){gone=true;try{localStorage.setItem(K,'1');}catch(e){}d.remove();};
  var left=el('div','aq-hero-copy');
  left.append(el('div','aq-hero-kicker','LIVE PRACTICE DEMO'),
   el('h2','aq-hero-title','Try a trade. Risk nothing.'),
   el('p','aq-hero-sub','Move the price. See profit, loss and breakeven update instantly — then practice with fake money.'));
  var cta=el('a','aq-hero-cta','Open Practice');cta.href='#sim';left.appendChild(cta);
  left.appendChild(el('div','aq-hero-disc','Educational information only, not financial advice.'));
  var right=el('div','aq-hero-panel');
  var tabs=el('div','aq-hero-tabs');
  ['call','put'].forEach(function(t){var b=el('button','aq-hero-tab'+(state.type===t?' on':''),t==='call'?'Long Call':'Long Put');b.type='button';b.dataset.t=t;
   b.onclick=function(){state.type=t;tabs.querySelectorAll('.aq-hero-tab').forEach(function(o){o.classList.toggle('on',o.dataset.t===t);});render();};tabs.appendChild(b);});
  var bars=el('div','aq-hero-bars');bars.setAttribute('aria-hidden','true');
  var slider=el('input','aq-hero-slider');slider.type='range';slider.min='80';slider.max='120';slider.step='1';slider.value=String(state.spot);
  slider.setAttribute('aria-label','Stock price at expiration');
  slider.oninput=function(){state.spot=+slider.value;render();};
  var stats=el('div','aq-hero-stats');
  right.append(tabs,bars,slider,stats);
  d.append(x,left,right);
  function render(){
   bars.innerHTML='';
   for(var s=80;s<=120;s+=2){var v=pl(s),h=Math.min(20,Math.round(Math.abs(v)/60));
    var bar=el('span','aq-hero-bar '+(v>=0?'up':'down')+' aq-hb-'+h+(s===state.spot||s===state.spot-1?' now':''));bars.appendChild(bar);}
   var be=state.type==='call'?state.strike+state.prem:state.strike-state.prem;
   stats.innerHTML='';
   [['Stock price','$'+state.spot],['Breakeven','$'+be],['Max loss',money(-state.prem*100)],['Profit / loss',money(pl(state.spot))]].forEach(function(p){
    var c=el('div','aq-hero-stat');c.append(el('span','aq-hero-stat-l',p[0]),el('strong','aq-hero-stat-v'+(p[0]==='Profit / loss'?(pl(state.spot)>=0?' up':' down'):''),p[1]));stats.appendChild(c);});
  }
  render();return d;
 }
 function allowed(){
  var tab=document.body.getAttribute('data-tab')||'';
  var hash=(location.hash||'').replace('#','');
  if(gone)return false;
  if(/[?&]hero=1/.test(location.search))return true;
  try{if(localStorage.getItem(K))return false;}catch(e){}
  return (!tab||tab==='markets'||tab==='dash'||tab==='dashboard')&&(!hash||hash==='markets'||hash==='dash');
 }
 function scan(){
  var existing=document.getElementById('aqHeroDemo');
  if(!allowed()){if(existing)existing.remove();return;}
  var mobile=window.matchMedia&&window.matchMedia('(max-width:768px)').matches;
  var home=document.getElementById('m2MarketsHome');
  var host,anchor=null;
  if(mobile&&home){host=home;anchor=document.getElementById('m2TickerRow');}
  else host=document.querySelector('body > .wrap');
  if(!host)return;
  var node=existing||build();
  var placed=anchor&&anchor.parentNode===host?node.previousElementSibling===anchor:host.firstChild===node;
  if(node.parentNode!==host||!placed){
   if(anchor&&anchor.parentNode===host)host.insertBefore(node,anchor.nextSibling);
   else host.insertBefore(node,host.firstChild);
  }
 }
 scan();setInterval(scan,1200);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);
 window.addEventListener('hashchange',scan);window.addEventListener('resize',scan);
})();
