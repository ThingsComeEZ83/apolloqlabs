/* ApolloQLabs growth: video signup tracking, 7d Pro trial, referral, Earn Pro Days. */
(function(){'use strict';
var q=new URLSearchParams(location.search);
['utm_source','utm_medium','utm_campaign','ref'].forEach(function(k){if(q.get(k))localStorage.setItem('aq_'+k,q.get(k));});
function uid(){try{return (window.AQAuth&&AQAuth.uid&&AQAuth.uid())||localStorage.getItem('aq_uid')||'';}catch(e){return '';}}
function track(ev){var d={event:ev,at:new Date().toISOString(),source:localStorage.getItem('aq_utm_source')||'',campaign:localStorage.getItem('aq_utm_campaign')||'',ref:localStorage.getItem('aq_ref')||''};
 var a=JSON.parse(localStorage.getItem('aq_events')||'[]');a.push(d);localStorage.setItem('aq_events',JSON.stringify(a.slice(-100)));
 try{if(window.firebase&&firebase.firestore&&uid())firebase.firestore().collection('growthEvents').add(Object.assign({uid:uid()},d));}catch(e){}}
function grant(days,src){var until=Date.now()+days*864e5;localStorage.setItem('aq_pro_until',String(until));localStorage.setItem('aq_pro_source',src);
 if(document.body&&document.body.getAttribute('data-tier')==='free')document.body.setAttribute('data-tier','pro');
 try{if(window.firebase&&firebase.firestore&&uid())firebase.firestore().doc('users/'+uid()+'/entitlements/pro').set({source:src,expiresAt:new Date(until),updatedAt:new Date()},{merge:true});}catch(e){}
 track('pro_grant_'+src);return until;}
function active(){return +localStorage.getItem('aq_pro_until')>Date.now();}
if(active()&&document.body)document.body.setAttribute('data-tier','pro');
track('visit');
/* Share one API with growth-core.js, regardless of script load order. */
window.AQGrowth=Object.assign(window.AQGrowth||{},{track:track,grant:grant,active:active,
 trial:function(){if(localStorage.getItem('aq_trial_used'))return false;localStorage.setItem('aq_trial_used','1');grant(7,'trial');return true;},
 referralLink:function(){return location.origin+location.pathname+'?ref='+(uid()||'guest')+'&utm_source=referral&utm_campaign=invite';},
 earn:function(days){grant(Math.min(3,Math.max(1,days|0)),'earn');}});
document.addEventListener('DOMContentLoaded',function(){
 var b=document.createElement('button');b.id='aqTrialFab';b.textContent=active()?'Pro active':'Try Pro free 7 days';
 b.style.cssText='position:fixed;right:12px;bottom:76px;z-index:9999;background:#0b1226;color:#f5c451;border:1px solid #f5c451;border-radius:999px;padding:10px 14px;font-weight:700';
 b.onclick=function(){if(window.AQGrowth.trial()){b.textContent='Pro active';alert('7-day Pro trial active. Invite link: '+window.AQGrowth.referralLink());}else alert('Trial already used. Invite: '+window.AQGrowth.referralLink());};
 document.body.appendChild(b);});
})();
