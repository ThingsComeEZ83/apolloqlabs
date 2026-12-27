/* ApolloQLabs Genesis NFT Vault — self-contained Store module. */
(function () {
  'use strict';
  if (window.AQNFTVault) return;

  var script = document.currentScript;
  var scriptUrl = script && script.src ? script.src : new URL('nft-vault/nft-vault-section.js', document.baseURI).href;
  var config = Object.assign({}, window.AQNFTVaultConfig || {});
  var data = null, host = null, root = null, observer = null;
  var activeFilter = 'all', lastFocus = null, loading = null;
  var accountUid = '', accountTimer = null;

  var CSS = [
    ':host{display:block;margin:24px 0;color:#f4f0e6;font-family:Inter,Roboto,Arial,sans-serif;--gold:#d4af37;--light:#f5d061;--blue:#38bdf8}',
    '*{box-sizing:border-box}',
    '[hidden]{display:none!important}',
    '.vault{position:relative;padding:24px;border:1px solid rgba(212,175,55,.55);border-radius:18px;background:radial-gradient(ellipse at 90% 0,rgba(139,92,246,.16),transparent 40%),radial-gradient(ellipse at 0 20%,rgba(56,189,248,.10),transparent 38%),linear-gradient(135deg,#050811,#0c1324);box-shadow:0 18px 50px rgba(0,0,0,.25)}',
    '.head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin-bottom:20px}',
    '.kicker{color:var(--blue);font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;margin:0 0 8px}',
    'h2{font-family:Georgia,serif;font-size:30px;line-height:1.15;margin:0 0 10px;color:var(--light);font-weight:600}',
    'h3{font-size:17px;line-height:1.3;margin:8px 0;color:#fff;font-weight:650}',
    'p{font-size:14px;line-height:1.55;margin:0;color:#c0c9da}',
    '.summary{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
    '.pill{display:inline-flex;align-items:center;border:1px solid rgba(212,175,55,.4);border-radius:999px;padding:6px 11px;color:#f5d061;font-size:12px;white-space:nowrap}',
    '.filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}',
    'button,a.button{font:inherit;cursor:pointer;min-height:44px;border-radius:9px;border:1px solid #3b465e;background:#10182b;color:#e8edf7;padding:10px 14px;font-size:13px;font-weight:650;line-height:1.25;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;text-align:center;transition:border-color .15s,background .15s,transform .15s}',
    'button:hover:not(:disabled),a.button:hover{border-color:var(--light);background:#1b2540}',
    'button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid var(--blue);outline-offset:3px}',
    'button:disabled{cursor:not-allowed;opacity:.62}',
    '.filters button[aria-pressed="true"]{background:linear-gradient(135deg,#f5d061,#d4af37);border-color:#f5d061;color:#090c14}',
    '.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}',
    '.card{min-width:0;display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(212,175,55,.3);border-radius:13px;background:linear-gradient(160deg,#10182b,#070b16);transition:transform .18s,border-color .18s,box-shadow .18s}',
    '.card:hover{transform:translateY(-3px);border-color:#f5d061;box-shadow:0 10px 28px rgba(56,189,248,.12)}',
    '.art{position:relative;display:block;width:100%;padding:0;border:0;border-radius:0;background:#050811;overflow:hidden;aspect-ratio:1/1}',
    '.art img{display:block;width:100%;height:100%;object-fit:cover}',
    '.art:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(120deg,transparent 25%,rgba(255,255,255,.13) 45%,rgba(56,189,248,.12) 52%,rgba(167,139,250,.12) 60%,transparent 75%);transform:translateX(-100%);transition:transform .6s}',
    '.card:hover .art:after{transform:translateX(100%)}',
    '.body{display:flex;flex:1;flex-direction:column;padding:14px;gap:10px}',
    '.tier{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#38bdf8;font-weight:700}',
    '.pass .tier{color:#c4b5fd}.apex .tier{color:#f5d061}',
    '.body h3{margin:0;min-height:44px}',
    '.price{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-top:auto}',
    '.price strong{font-size:23px;color:#f5d061}',
    '.price span{font-size:12px;color:#b8c2d5}',
    '.actions{display:grid;gap:8px}',
    '.primary{background:linear-gradient(135deg,#f5d061,#d4af37);border-color:#e8c451;color:#080c15}',
    '.primary:hover:not(:disabled){background:linear-gradient(135deg,#ffe08a,#e4bf4c);border-color:#ffe08a}',
    '.secondary{color:#7ddcff;border-color:rgba(56,189,248,.45)}',
    '.redeem{margin-top:22px;padding:20px;border:1px solid rgba(56,189,248,.28);border-radius:13px;background:rgba(5,8,17,.65);display:grid;grid-template-columns:1fr 1.2fr;gap:20px;align-items:center}',
    '.redeem h3{font-size:20px;color:#f5d061;margin-top:0}',
    'form{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap}',
    '.field{flex:1;min-width:180px}',
    'label{display:block;font-size:12px;color:#dce3f0;margin-bottom:7px}',
    'input{width:100%;min-height:44px;border:1px solid #46536d;border-radius:9px;background:#080e1c;color:#fff;padding:10px 12px;font:14px ui-monospace,monospace;letter-spacing:.04em}',
    '.status{flex-basis:100%;font-size:12px;min-height:18px;color:#c0c9da}',
    '.owned{grid-column:1/-1;border-top:1px solid #29344a;padding-top:14px}',
    '.owned ul{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:10px 0 0}',
    '.owned li{border:1px solid #66552b;border-radius:8px;padding:8px 10px;font-size:12px}',
    '.footer{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:18px}',
    '.footer p{font-size:12px;color:#9eabc1}',
    'dialog{width:min(900px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:0;border:1px solid #d4af37;border-radius:18px;background:linear-gradient(135deg,#050811,#0c1324);color:#f4f0e6;box-shadow:0 30px 100px rgba(0,0,0,.7);overflow:auto}',
    'dialog::backdrop{background:rgba(0,3,10,.82);backdrop-filter:blur(5px)}',
    '.dialog-inner{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:24px}',
    '.dialog-inner>img{width:100%;height:auto;align-self:center;border-radius:10px}',
    '.dialog-top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #29344a}',
    '.dialog-top span{font-size:12px;color:#f5d061;letter-spacing:.1em;text-transform:uppercase}',
    'dialog h2{font-size:27px;margin-bottom:12px}',
    'table{width:100%;border-collapse:collapse;margin:18px 0;font-size:13px}',
    'th,td{text-align:left;vertical-align:top;padding:10px 8px;border-bottom:1px solid #29344a}',
    'th{width:30%;color:#aebbd0;font-weight:500}td{color:#f4f0e6;overflow-wrap:anywhere}',
    '.detail-actions{display:grid;gap:8px}',
    '.error{padding:12px;color:#fecaca}',
    '@media(max-width:1400px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}',
    '@media(max-width:1100px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}',
    '@media(max-width:760px){.vault{padding:14px;border-radius:13px}.head{display:block}h2{font-size:25px}.summary{justify-content:flex-start;margin-top:12px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.body{padding:10px}.body h3{font-size:14px;min-height:54px}.price strong{font-size:20px}.price{flex-wrap:wrap;gap:2px}.redeem{grid-template-columns:1fr;padding:14px}.dialog-inner{grid-template-columns:1fr;padding:14px}.footer{align-items:flex-start;flex-direction:column}.filters button{flex:1 1 auto;padding:9px 10px}.actions button,.actions a{padding:9px 6px;font-size:12px}}',
    '@media(max-width:350px){.grid{grid-template-columns:1fr}}',
    '@media(prefers-reduced-motion:reduce){*{transition:none!important}.card:hover{transform:none}}'
  ].join('\n');

  function el(tag, cls, content) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined && content !== null) node.textContent = String(content);
    return node;
  }

  function button(label, cls, fn) {
    var b = el('button', cls, label);
    b.type = 'button';
    if (fn) b.addEventListener('click', fn);
    return b;
  }

  function safeCheckout(value, provider) {
    if (!value || typeof value !== 'string' || /REPLACE_|YOUR_/i.test(value)) return null;
    try {
      var u = new URL(value);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
      var domains = provider === 'gumroad' ? ['gumroad.com'] : ['opensea.io'];
      var allowed = domains.some(function (d) { return u.hostname === d || u.hostname.endsWith('.' + d); });
      return allowed ? u.href : null;
    } catch (_) { return null; }
  }

  function asset(item, full) {
    var base;
    if (full && config.imageBase) base = config.imageBase;
    else if (!full && config.thumbBase) base = config.thumbBase;
    else base = data.assetBase || 'brand/store/nft-genesis/';
    var baseUrl = new URL(base, config.baseUrl || document.baseURI);
    if (!baseUrl.pathname.endsWith('/')) baseUrl.pathname += '/';
    return new URL(full ? item.image : item.thumbnail, baseUrl).href;
  }

  function image(item, full) {
    var img = el('img');
    img.src = asset(item, full);
    img.alt = 'ApolloQLabs ' + item.name;
    img.width = full ? 1024 : 320;
    img.height = full ? 1024 : 320;
    img.loading = full ? 'eager' : 'lazy';
    img.decoding = 'async';
    return img;
  }

  function checkoutButtons(item, container) {
    if (item.soldOut) {
      var sold = button('Sold out', '', null);
      sold.disabled = true;
      container.appendChild(sold);
      return;
    }
    var gumroad = safeCheckout(item.gumroadUrl, 'gumroad');
    var opensea = safeCheckout(item.openseaUrl, 'opensea');
    [['gumroad',gumroad,'Buy on Gumroad'],['opensea',opensea,'Buy on OpenSea']].forEach(function (entry) {
      if (entry[1]) {
        var a = el('a','button ' + (entry[0] === 'gumroad' ? 'primary' : 'secondary'),entry[2]);
        a.href = entry[1];
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.setAttribute('aria-label',entry[2] + ' — ' + item.name + ', $' + item.price);
        a.dataset.provider = entry[0];
        container.appendChild(a);
      } else if (entry[0] === 'gumroad' && !opensea) {
        var b = button('Coming Soon','',null);
        b.disabled = true;
        b.dataset.provider = 'unconfigured';
        container.appendChild(b);
      }
    });
  }

  function openDetails(item, trigger) {
    var dialog = root.querySelector('dialog');
    lastFocus = trigger || root.activeElement;
    dialog.replaceChildren();
    var top = el('div','dialog-top');
    top.appendChild(el('span','',item.tier + ' · ' + item.rarity));
    var close = button('Close','',function () { dialog.close(); });
    close.setAttribute('aria-label','Close collectible details');
    top.appendChild(close);
    dialog.appendChild(top);

    var inner = el('div','dialog-inner');
    inner.appendChild(image(item,true));
    var info = el('div');
    var title = el('h2','',item.name);
    title.id = 'vault-dialog-title';
    info.appendChild(title);
    info.appendChild(el('p','',item.description));
    var table = el('table');
    var tbody = el('tbody');
    item.attributes.forEach(function (attr) {
      var row = el('tr');
      var th = el('th','',attr.trait_type);
      th.scope = 'row';
      row.appendChild(th);
      row.appendChild(el('td','',attr.value));
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    info.appendChild(table);
    var price = el('div','price');
    price.appendChild(el('strong','','$' + item.price + ' USD'));
    price.appendChild(el('span','',item.supply === 1 ? 'Unique 1-of-1' : item.supply + ' total'));
    info.appendChild(price);
    var actions = el('div','detail-actions');
    actions.style.marginTop = '14px';
    checkoutButtons(item,actions);
    info.appendChild(actions);
    inner.appendChild(info);
    dialog.appendChild(inner);
    if (!dialog.open) dialog.showModal();
    close.focus();
  }

  function auth() { return config.auth || window.AQAuth || null; }

  function currentUid() {
    var a = auth();
    try { return a && typeof a.uid === 'function' ? (a.uid() || '') : ''; }
    catch (_) { return ''; }
  }

  function redemptionEndpoint() {
    var r = data && data.redemption;
    if (!r || !r.enabled || !r.endpoint) return null;
    try {
      var u = new URL(r.endpoint,document.baseURI);
      return u.protocol === 'https:' ? u.href : null;
    } catch (_) { return null; }
  }

  function renderOwned(entries) {
    if (!root) return;
    var box = root.querySelector('.owned');
    var list = box.querySelector('ul');
    list.replaceChildren();
    entries = (entries || []).filter(function (e) { return e && e.status === 'active'; });
    box.hidden = entries.length === 0;
    entries.forEach(function (entry) {
      var item = data.items.find(function (i) { return i.id === Number(entry.designId); });
      if (item) list.appendChild(el('li','',item.name + (entry.serial ? ' · #' + entry.serial : '')));
    });
  }

  async function loadOwned() {
    var a = auth(), uid = currentUid();
    if (!uid || !a || !a.fs || typeof a.fs.list !== 'function' || !redemptionEndpoint()) {
      renderOwned([]);
      return;
    }
    try {
      var entries = await a.fs.list('nftVault/' + uid + '/items');
      if (uid === currentUid()) renderOwned(entries);
    } catch (_) {
      if (uid === currentUid()) renderOwned([]);
    }
  }

  function renderRedemption(section) {
    var panel = el('div','redeem');
    var copy = el('div');
    copy.appendChild(el('h3','','Redeem a claim code'));
    copy.appendChild(el('p','','Enter the private code sent to your purchase email. Your collectible is saved to your ApolloQLabs account and syncs across desktop and phone.'));
    panel.appendChild(copy);

    var form = el('form');
    form.noValidate = true;
    var field = el('div','field');
    var label = el('label','','Claim code');
    label.htmlFor = 'vault-claim-code';
    var input = el('input');
    input.id = 'vault-claim-code';
    input.name = 'claimCode';
    input.type = 'text';
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.maxLength = 40;
    input.placeholder = 'AQ-XXXX-XXXX-XXXX-XXXX';
    input.required = true;
    field.appendChild(label);
    field.appendChild(input);
    form.appendChild(field);

    var submit = el('button','primary','Redeem');
    submit.type = 'submit';
    form.appendChild(submit);
    var sign = button('Sign in','secondary',function () {
      var a = auth();
      if (a && typeof a.open === 'function') a.open();
    });
    form.appendChild(sign);
    var status = el('div','status');
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    form.appendChild(status);

    var owned = el('div','owned');
    owned.hidden = true;
    owned.appendChild(el('h3','','My Vault'));
    owned.appendChild(el('ul'));

    function sync() {
      var enabled = !!redemptionEndpoint();
      var signed = !!currentUid();
      input.disabled = !enabled;
      submit.disabled = !enabled || !signed || form.dataset.busy === 'true';
      sign.hidden = !enabled || signed;
      if (!enabled) status.textContent = 'Claim-code redemption is not open yet.';
      else if (!signed) status.textContent = 'Sign in to redeem your collectible.';
      else if (status.textContent === 'Sign in to redeem your collectible.' || status.textContent === 'Claim-code redemption is not open yet.') status.textContent = '';
    }

    form.addEventListener('submit',async function (event) {
      event.preventDefault();
      if (form.dataset.busy === 'true') return;
      var endpoint = redemptionEndpoint();
      if (!endpoint) { sync(); return; }
      var a = auth(), uid = currentUid();
      if (!uid || !a || typeof a.idToken !== 'function') {
        status.textContent = 'Sign in to redeem your collectible.';
        return;
      }
      var code = input.value.trim().toUpperCase();
      if (!/^AQ-(?:[A-Z2-9]{4}-){3}[A-Z2-9]{4}$/.test(code)) {
        status.textContent = 'Enter a valid claim code in the format AQ-XXXX-XXXX-XXXX-XXXX.';
        input.focus();
        return;
      }
      form.dataset.busy = 'true';
      submit.disabled = true;
      status.textContent = 'Redeeming…';
      try {
        var token = await a.idToken();
        if (!token || uid !== currentUid()) throw new Error('Your account changed. Sign in and try again.');
        var response;
        if (typeof config.redeem === 'function') {
          response = await config.redeem({code:code,token:token});
        } else {
          var res = await fetch(endpoint,{
            method:'POST',
            headers:{'Content-Type':'application/json','Authorization':'Bearer ' + token},
            body:JSON.stringify({code:code}),
            credentials:'omit',
            cache:'no-store'
          });
          var body = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            var messages = {
              400:'This claim code is not valid.',
              401:'Sign in again to redeem your collectible.',
              403:'This claim code is not available for this account.',
              404:'This claim code is not valid.',
              409:'This claim code has already been redeemed or is no longer available.',
              429:'Too many attempts. Wait a few minutes and try again.'
            };
            throw new Error(messages[res.status] || 'Redemption is temporarily unavailable. Try again later.');
          }
          response = body;
        }
        if (uid !== currentUid()) throw new Error('Your account changed. Sign in to view your Vault.');
        if (!response || response.ok !== true) throw new Error('Redemption could not be completed.');
        input.value = '';
        status.textContent = 'Collectible added to your Vault.';
        await loadOwned();
        document.dispatchEvent(new CustomEvent('aq:nft-redeemed',{detail:{designId:response.designId}}));
      } catch (err) {
        status.textContent = err && err.message ? err.message : 'Redemption failed. Try again later.';
      } finally {
        form.dataset.busy = 'false';
        submit.disabled = !redemptionEndpoint() || !currentUid();
      }
    });

    panel.appendChild(form);
    panel.appendChild(owned);
    section.appendChild(panel);
    sync();
    panel._sync = sync;
  }

  function renderGrid() {
    var grid = root.querySelector('.grid');
    grid.replaceChildren();
    var visible = data.items.filter(function (item) { return activeFilter === 'all' || item.filter === activeFilter; });
    visible.forEach(function (item) {
      var card = el('article','card ' + item.filter);
      card.dataset.id = String(item.id);
      var art = button('','art',function () { openDetails(item,art); });
      art.setAttribute('aria-label','View details for ' + item.name);
      art.appendChild(image(item,false));
      card.appendChild(art);
      var body = el('div','body');
      body.appendChild(el('div','tier',item.tier));
      body.appendChild(el('h3','',item.name));
      var price = el('div','price');
      price.appendChild(el('strong','','$' + item.price));
      price.appendChild(el('span','',item.supply === 1 ? '1 of 1' : 'Supply ' + item.supply));
      body.appendChild(price);
      var actions = el('div','actions');
      var details = button('View traits','',function () { openDetails(item,details); });
      details.setAttribute('aria-label','View traits for ' + item.name);
      actions.appendChild(details);
      checkoutButtons(item,actions);
      body.appendChild(actions);
      card.appendChild(body);
      grid.appendChild(card);
    });
    root.querySelector('.count').textContent = visible.length + (visible.length === 1 ? ' design' : ' designs');
  }

  function render() {
    root.replaceChildren();
    if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in root) {
      var sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } else {
      var fallback = el('link');
      fallback.rel = 'stylesheet';
      fallback.href = new URL('nft-vault-section.css',scriptUrl).href;
      root.appendChild(fallback);
    }

    var section = el('section','vault');
    section.setAttribute('aria-label','ApolloQLabs Genesis NFT Vault');
    var head = el('div','head');
    var intro = el('div');
    intro.appendChild(el('div','kicker','ApolloQLabs 2.0 · Black & Gold'));
    intro.appendChild(el('h2','','ApolloQLabs Genesis NFT Vault'));
    intro.appendChild(el('p','','Collect the founding designs of ApolloQLabs and unlock membership benefits across Games and the Vault.'));
    head.appendChild(intro);
    var summary = el('div','summary');
    summary.appendChild(el('span','pill',data.items.length + ' designs'));
    summary.appendChild(el('span','pill',data.items.reduce(function (n,i) { return n + i.supply; },0) + ' total collectibles'));
    head.appendChild(summary);
    section.appendChild(head);

    var filters = el('div','filters');
    filters.setAttribute('role','group');
    filters.setAttribute('aria-label','Filter collectibles');
    [['all','All'],['founder','Founder'],['pass','Pass'],['apex','Apex 1-of-1']].forEach(function (f) {
      var count = f[0] === 'all' ? data.items.length : data.items.filter(function (i) { return i.filter === f[0]; }).length;
      var b = button(f[1] + ' (' + count + ')','',function () {
        activeFilter = f[0];
        Array.prototype.forEach.call(filters.querySelectorAll('button'),function (other) {
          other.setAttribute('aria-pressed',String(other === b));
        });
        renderGrid();
      });
      b.dataset.filter = f[0];
      b.setAttribute('aria-pressed',String(activeFilter === f[0]));
      filters.appendChild(b);
    });
    section.appendChild(filters);
    var count = el('div','count');
    count.setAttribute('aria-live','polite');
    count.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);';
    section.appendChild(count);
    section.appendChild(el('div','grid'));
    renderRedemption(section);

    var footer = el('div','footer');
    footer.appendChild(el('p','','Digital collectibles and membership utility only. No investment or financial return.'));
    footer.appendChild(button('Track Milestones in Games ›','',function () {
      if (window.AQArcadeBridge && typeof window.AQArcadeBridge.open === 'function') window.AQArcadeBridge.open();
      else location.hash = '#games';
    }));
    section.appendChild(footer);
    root.appendChild(section);

    var dialog = el('dialog');
    dialog.setAttribute('aria-labelledby','vault-dialog-title');
    dialog.addEventListener('click',function (event) {
      if (event.target === dialog) {
        var r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
      }
    });
    dialog.addEventListener('close',function () {
      if (lastFocus && lastFocus.isConnected) lastFocus.focus();
    });
    root.appendChild(dialog);
    renderGrid();
  }

  function mount() {
    if (!data) return false;
    var store = config.mount ? document.querySelector(config.mount) : document.getElementById('view-store');
    if (!store) return false;
    var original = document.getElementById('aqStoreNftShowcase');
    if (!host) {
      host = el('div');
      host.id = 'aqGenesisNftVault';
      root = host.attachShadow({mode:'open'});
      render();
    }
    if (!host.isConnected || host.parentNode !== (original ? original.parentNode : host.parentNode)) {
      if (original && original.parentNode) original.parentNode.insertBefore(host,original);
      else {
        var wrap = store.querySelector('.st-wrap') || store;
        var merch = document.getElementById('stMerch');
        if (merch && merch.parentNode === wrap) wrap.insertBefore(host,merch);
        else wrap.appendChild(host);
      }
    } else if (original && host.nextElementSibling !== original) {
      original.parentNode.insertBefore(host,original);
    }
    // Keep the original node so the existing Store observer does not recreate it.
    if (original && original.style.getPropertyValue('display') !== 'none') {
      original.setAttribute('data-aq-vault-original-style',original.getAttribute('style') || '');
      original.style.setProperty('display','none','important');
      original.setAttribute('aria-hidden','true');
    }
    return true;
  }

  function validate(value) {
    if (!value || !Array.isArray(value.items) || value.items.length !== 10) throw new Error('Invalid Genesis Vault data.');
    return value;
  }

  async function init(options) {
    if (loading) await loading;
    if (options) Object.assign(config,options);
    loading = (async function () {
      if (config.data) data = validate(config.data);
      else {
        var url = config.dataUrl || (script && script.getAttribute('data-data-url')) || new URL('nft-vault-data.json',scriptUrl).href;
        var res = await fetch(new URL(url,document.baseURI).href,{cache:'no-cache'});
        if (!res.ok) throw new Error('Could not load Genesis Vault data (' + res.status + ').');
        data = validate(await res.json());
      }
      if (host) render();
      mount();
      if (!observer) {
        var queued = false;
        observer = new MutationObserver(function () {
          if (queued) return;
          queued = true;
          requestAnimationFrame(function () { queued = false; mount(); });
        });
        observer.observe(document.body,{childList:true,subtree:true});
      }
      accountUid = currentUid();
      await loadOwned();
      if (!accountTimer) {
        accountTimer = setInterval(function () {
          var uid = currentUid();
          if (uid !== accountUid) {
            accountUid = uid;
            renderOwned([]);
            var panel = root && root.querySelector('.redeem');
            if (panel) {
              panel.querySelector('.status').textContent = '';
              panel.querySelector('input').value = '';
              panel._sync();
            }
            loadOwned();
          }
        },1500);
      }
      return host;
    })();
    try { return await loading; }
    finally { loading = null; }
  }

  function destroy() {
    if (observer) observer.disconnect();
    observer = null;
    if (accountTimer) clearInterval(accountTimer);
    accountTimer = null;
    if (host) host.remove();
    host = null; root = null;
    var original = document.getElementById('aqStoreNftShowcase');
    if (original && original.hasAttribute('data-aq-vault-original-style')) {
      var old = original.getAttribute('data-aq-vault-original-style');
      if (old) original.setAttribute('style',old); else original.removeAttribute('style');
      original.removeAttribute('aria-hidden');
      original.removeAttribute('data-aq-vault-original-style');
    }
  }

  window.AQNFTVault = {init:init,mount:mount,destroy:destroy};

  function start() {
    if (config.autoInit === false) return;
    init().catch(function (err) {
      console.error('[ApolloQLabs Genesis Vault]',err);
      // The original showcase remains visible if loading fails.
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
