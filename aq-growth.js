/* ApolloQLabs growth: video signup tracking, 7d Pro trial, referral, Earn Pro Days. */
(function(){'use strict';
var C=window.AQGrowthCloud;
var q=new URLSearchParams(location.search);
['utm_source','utm_medium','utm_campaign','ref'].forEach(function(k){if(q.get(k))try{localStorage.setItem('aq_'+k,q.get(k));}catch(e){}});
function get(k){try{return localStorage.getItem(k)||'';}catch(e){return '';}}
function uid(){try{return C?C.account():((window.AQAuth&&AQAuth.uid&&AQAuth.uid())||'');}catch(e){return '';}}
function track(ev){var d={event:String(ev).slice(0,80),at:new Date().toISOString(),source:get('aq_utm_source').slice(0,200),campaign:get('aq_utm_campaign').slice(0,200),ref:get('aq_ref').slice(0,200)};
 try{var a=JSON.parse(get('aq_events')||'[]');if(!Array.isArray(a))a=[];a.push(d);localStorage.setItem('aq_events',JSON.stringify(a.slice(-100)));}catch(e){}
 var initial=uid();
 if(C)return C.settled().then(function(){var u=uid();if(!u||(initial&&initial!==u))return;
   return C.add('growthEvents',Object.assign({uid:u},d));}).catch(function(){});
}
function say(msg){try{if(window.AQApp&&typeof window.AQApp.toast==='function'){window.AQApp.toast(msg);return;}}catch(e){}alert(msg);}
var USED='This account has already used its free Pro access. Your existing access has not changed.';
var pending=null;
function refresh(){try{if(typeof window.AQRefreshEntitlements==='function')return window.AQRefreshEntitlements();}catch(e){}return Promise.resolve();}
function fail(message,code){return{ok:false,code:code,message:message};}
function requestGrant(days,src){
 if(pending)return pending;
 var u=uid();
 if(!u)return Promise.resolve(fail('Sign in to start your free Pro trial.','signed-out'));
 var until=Date.now()+days*864e5;
 pending=C.listEntitlements(u).then(function(rows){
  if(rows.length)return fail(USED,'already-used');
  if(uid()!==u)return fail('Your account changed. Please try again.','changed');
  return C.createEntitlement(u,{source:src,expiresAt:new Date(until),updatedAt:new Date()}).then(function(){
   track('pro_grant_'+src);
   return Promise.resolve(refresh()).then(function(){return{ok:true,until:until};});
  },function(e){
   return C.listEntitlements(u).then(function(rows2){
    if(rows2.length)return fail(USED,'already-used');
    return fail('Could not save your free Pro access. Please try again later.','failed');
   },function(){return fail('Could not save your free Pro access. Please try again later.','failed');});
  });
 }).catch(function(){return fail('Could not save your free Pro access. Please try again later.','failed');})
 .then(function(result){pending=null;return result;});
 return pending;
}
function grant(days,src){
 var until=Date.now()+days*864e5;
 if(uid()){
  requestGrant(days,src).then(function(r){if(!r.ok)notify(r);});
 }else say('Sign in to start your free Pro access.');
 return until;
}
var lastNotice='',lastNoticeAt=0;
function notify(r){var now=Date.now();if(r.message===lastNotice&&now-lastNoticeAt<3000)return;lastNotice=r.message;lastNoticeAt=now;say(r.message);}
function active(){
 try{
  if(window.AQGrowthCloud&&C.account())return !!document.body&&['pro','ultra'].indexOf(document.body.getAttribute('data-tier'))>-1;
 }catch(e){}
 return +get('aq_pro_until')>Date.now();
}
if(active()&&document.body&&window.AQApplyTier)window.AQApplyTier();
track('visit');
/* Share one API with growth-core.js, regardless of script load order. */
window.AQGrowth=Object.assign(window.AQGrowth||{},{track:track,grant:grant,active:active,
 trial:function(){
  var u=uid();
  if(!u)return Promise.resolve(fail('Sign in to start your free Pro trial.','signed-out'));
  return requestGrant(7,'trial').then(function(r){
   if(r.ok||r.code==='already-used'){try{localStorage.setItem('aq_trial_used','1');}catch(e){}}
   return r;
  });
 },
 referralLink:function(){return location.origin+location.pathname+'?ref='+(uid()||'guest')+'&utm_source=referral&utm_campaign=invite';},
 earn:function(days){return grant(Math.min(3,Math.max(1,days|0)),'earn');}});
function addTrial(){
 var b=document.createElement('button');b.id='aqTrialFab';b.textContent=active()?'Pro active':'Try Pro free 7 days';
 b.style.cssText='position:fixed;right:12px;bottom:76px;z-index:9999;background:#0b1226;color:#f5c451;border:1px solid #f5c451;border-radius:999px;padding:10px 14px;font-weight:700';
 b.onclick=function(){
  if(b.disabled)return;
  if(!uid()){
   try{if(window.AQAuth&&typeof window.AQAuth.open==='function'){window.AQAuth.open();say('Sign in to start your free Pro trial.');return;}}catch(e){}
   say('Sign in to start your free Pro trial.');return;
  }
  b.disabled=true;
  Promise.resolve(window.AQGrowth.trial()).then(function(r){
   b.disabled=false;
   if(r&&r.ok){b.textContent='Pro active';alert('7-day Pro trial active. Invite link: '+window.AQGrowth.referralLink());}
   else if(r)alert(r.message);
  }).catch(function(){b.disabled=false;say('Could not save your free Pro access. Please try again later.');});
 };
 document.body.appendChild(b);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addTrial);else addTrial();
})();
