/* ApolloQLabs feature flags. Set to true to enable the live Fake News Checker. */
window.AQ_LIVE_FAKE_NEWS_CHECKER = false;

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
  d.append(x,h,em,lab,b,msg,opt);document.body.appendChild(d);}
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
