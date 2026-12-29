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
  reserveSignupSpace(d);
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

/* Risked portrait layer removed 2026-12-28 (Joe): giant portraits broke board. Cleanup any stale nodes. */
(function(){'use strict';function clean(){['aq-rk-strip','aq-rk-css'].forEach(function(id){var e=document.getElementById(id);if(e)e.remove();});document.querySelectorAll('.aq-rk-port,.aq-rk-face').forEach(function(e){e.remove();});}clean();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',clean);var n=0,t=setInterval(function(){clean();if(++n>40)clearInterval(t);},500);})();

/* Paid tiers: hide Upgrade/Try Pro everywhere; acct avatar fallback (2026-12-28). */
(function(){'use strict';
 var s=document.createElement('style');
 s.textContent='body[data-tier="pro"] #m2HdrUpgrade,body[data-tier="ultra"] #m2HdrUpgrade,body[data-tier="pro"] #aqTrialFab,body[data-tier="ultra"] #aqTrialFab{display:none!important}'
 +'body[data-tier="ultra"] .m2-pro-pill{border-color:#a855f7!important;color:#c084fc!important}'
 +'body[data-tier="pro"] .m2-pro-pill{border-color:#f0b93a!important;color:#f0b93a!important}';
 (document.head||document.documentElement).appendChild(s);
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
 var s=document.createElement('style');
 s.textContent='.yt-sub{overflow:visible!important}'
 +'.aq-soc-row{display:flex!important;gap:8px!important;justify-content:center!important;align-items:center!important;margin:8px auto 2px!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:38px!important;flex:1 1 100%!important;min-width:182px!important;zoom:1!important;overflow:visible!important;visibility:visible!important;opacity:1!important;clear:both!important;float:none!important;position:static!important;transform:none!important;box-sizing:border-box!important;text-align:center!important}'
 +'.aq-soc-row a{flex:0 0 38px!important;width:38px!important;min-width:38px!important;max-width:38px!important;height:38px!important;min-height:38px!important;max-height:38px!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:0!important;margin:0!important;box-sizing:border-box!important;border-radius:12px;background:rgba(255,255,255,.16)!important;border:1px solid rgba(255,255,255,.45)!important;transform:none!important;zoom:1!important;flex-shrink:0!important;text-decoration:none;overflow:visible!important}'
 +'.aq-soc-row a:active{transform:scale(.96)}'
 +'.aq-soc-row svg{width:32px!important;height:32px!important;min-width:32px!important;max-width:32px!important;min-height:32px!important;max-height:32px!important;flex:0 0 32px!important;transform:none!important;zoom:1!important;display:block!important;overflow:visible!important}';
 (document.head||document.documentElement).appendChild(s);
 function row(){var d=document.createElement('div');d.className='aq-soc-row';d.setAttribute('aria-label','ApolloQLabs social channels');
  LINKS.forEach(function(L){var a=document.createElement('a');a.href=L[1];a.target='_blank';a.rel='noopener';a.title=L[0];a.setAttribute('aria-label',L[0]);
   a.setAttribute('style','width:38px!important;height:38px!important;min-width:38px!important;min-height:38px!important;flex:0 0 38px!important;display:flex!important;align-items:center!important;justify-content:center!important;max-width:38px!important;max-height:38px!important;transform:none!important;zoom:1!important;overflow:visible!important');a.innerHTML='<svg width="32" height="32" style="width:32px!important;height:32px!important;flex:0 0 32px!important;transform:none!important;display:block!important" viewBox="0 0 24 24" aria-hidden="true"><path fill="'+L[2]+'" d="'+L[3]+'"/></svg>';d.appendChild(a);});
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
