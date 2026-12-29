/* ApolloQLabs Growth Learn, Guide, Cosmetics & Original Research Tools Store Slot
   Items: #5 AI Learning Coach, #6 Beginner Options Course, #7 Job-Skill Courses + Certificate,
   #8 Beginner Guide Email Signup (real AQAuth.fs REST client, honest status), #17 Black & Gold Game Cosmetics,
   #18 Original Research Tools from content/research-tools.md (no proposed prices in UI). */
(function () {
  'use strict';

  var COURSE_KEY = 'apolloqlabs.beginnerCourse.v1';
  var JOBS_KEY = 'apolloqlabs.jobSkills.v1';
  var COACH_KEY = 'apolloqlabs.learningCoach.v1';
  var GUIDE_KEY = 'apolloqlabs.guideSignup.v1';
  var COSM_KEY = 'apolloqlabs.gameCosmetics.v1';
  var FREE_COACH_DAILY = 3;

  function G() { return window.AQGrowth; }
  function readLS(k, fb) { try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (_) { return fb; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }

  /* ---------- Item 5: AI Learning Coach (Free 3/day preview, Unlimited Pro/Ultra) ---------- */
  function openLearningCoach(seedPrompt) {
    var g = G(); if (!g) return;
    var today = g.ctToday();
    var st = readLS(COACH_KEY, { date: today, used: 0 });
    if (st.date !== today) st = { date: today, used: 0 };

    g.openModal('AI Learning Coach', function (body) {
      var pro = g.isPro();
      var pills = g.el('div', 'aqg-chips');
      var limitPill = g.el('span', 'aqg-pill ' + (pro ? 'aqg-pill-pro' : ''),
        pro ? 'PRO/ULTRA UNLIMITED' : 'FREE PREVIEW: ' + Math.max(0, FREE_COACH_DAILY - st.used) + '/' + FREE_COACH_DAILY + ' LEFT TODAY');
      pills.appendChild(limitPill);
      pills.appendChild(g.el('span', 'aqg-pill aqg-pill-muted', 'Guided Education Only'));
      body.appendChild(pills);

      body.appendChild(g.el('p', 'aqg-card-sub', 'Ask the ApolloQLabs AI Assistant to coach you step by step on options probability, defined-risk spreads, Greeks, or your Practice journal.'));

      var inp = g.el('input', 'aqg-input');
      inp.type = 'text';
      inp.placeholder = 'Example: What is a covered call or bull put spread?';
      if (seedPrompt) inp.value = seedPrompt;
      body.appendChild(inp);

      var out = g.el('div', 'aqg-subcard');
      out.style.marginTop = '10px';
      out.appendChild(g.el('p', '', 'Enter a question and click Ask Learning Coach.'));

      function renderAssistBlocks(container, res) {
        if (res.title) container.appendChild(g.el('h4', '', res.title));
        if (res.source) container.appendChild(g.el('div', 'aqg-note', res.source));
        (res.blocks || []).forEach(function (blk) {
          if (typeof blk === 'string') {
            container.appendChild(g.el('p', '', blk));
          } else if (blk && blk.term && blk.text) {
            var p = g.el('p', '');
            p.appendChild(g.el('strong', '', blk.term + ': '));
            p.appendChild(document.createTextNode(blk.text));
            container.appendChild(p);
          } else if (blk && Array.isArray(blk.rows)) {
            var ulR = g.el('ul', 'aqg-list');
            blk.rows.forEach(function (r) {
              var li = g.el('li');
              li.appendChild(g.el('strong', '', r[0] + ': '));
              li.appendChild(document.createTextNode(r[1]));
              ulR.appendChild(li);
            });
            container.appendChild(ulR);
          } else if (blk && Array.isArray(blk.steps)) {
            var ol = g.el('ol', 'aqg-list');
            blk.steps.forEach(function (s) { ol.appendChild(g.el('li', '', s)); });
            container.appendChild(ol);
          } else if (blk && Array.isArray(blk.list)) {
            var ulL = g.el('ul', 'aqg-list');
            blk.list.forEach(function (s) { ulL.appendChild(g.el('li', '', s)); });
            container.appendChild(ulL);
          }
        });
        if (res.disclaimer) container.appendChild(g.el('div', 'aqg-note', res.disclaimer));
      }

      function askCoach() {
        var q = (inp.value || '').trim();
        if (!q) return;
        if (!pro && st.used >= FREE_COACH_DAILY) {
          g.closeModal();
          g.openProPreview('AI Learning Coach (Daily Free limit reached)');
          return;
        }
        out.textContent = '';
        var res = null;
        try {
          if (window.AQAssist && typeof window.AQAssist.answer === 'function') {
            res = window.AQAssist.answer(q);
          }
        } catch (_) {}

        var hasRealAnswer = false;
        if (typeof res === 'string' && res.trim()) {
          hasRealAnswer = true;
          out.appendChild(g.el('h4', '', 'Coach Response'));
          out.appendChild(g.el('p', '', res.trim()));
        } else if (res && res.kind !== 'unknown' && res.kind !== 'empty' && Array.isArray(res.blocks) && res.blocks.length) {
          hasRealAnswer = true;
          renderAssistBlocks(out, res);
        } else if (res && (res.text || res.answer)) {
          hasRealAnswer = true;
          out.appendChild(g.el('h4', '', res.title || 'Coach Response'));
          out.appendChild(g.el('p', '', res.text || res.answer));
        }

        if (!hasRealAnswer) {
          out.appendChild(g.el('h4', '', 'No matching lesson found'));
          out.appendChild(g.el('p', '', 'No use was counted. Try asking about a specific options topic (such as "covered call", "bull put spread", "theta", "implied volatility", or "Practice Simulator").'));
          return;
        }

        if (!pro) {
          st.used += 1;
          writeLS(COACH_KEY, st);
          limitPill.textContent = 'FREE PREVIEW: ' + Math.max(0, FREE_COACH_DAILY - st.used) + '/' + FREE_COACH_DAILY + ' LEFT TODAY';
        }
        out.appendChild(g.el('div', 'aqg-note', 'Next step: Test this setup with fake money in Practice, then run a Practice Trade Review.'));
      }

      var act = g.el('div', 'aqg-bar-actions');
      act.style.marginTop = '10px';
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Ask Learning Coach', askCoach));
      if (!pro) {
        act.appendChild(g.btn('aqg-btn', 'Unlock Unlimited Coach with Pro ($29/mo)', function () { g.closeModal(); g.openProPreview('AI Learning Coach'); }));
      }
      body.appendChild(act);
      body.appendChild(out);
    });
  }

  /* ---------- Item 6: 4-Week Beginner Options Course + Simulator Tasks + Community Room ---------- */
  function openBeginnerCourse() {
    var g = G(); if (!g) return;
    g.fetchJson('content/beginner-course.json').catch(function () {
      return {
        title: 'ApolloQLabs Beginner Options: Four Weeks of Practice',
        description: 'A guided 4-week path through options basics with fake-money simulator tasks and a community study room.',
        disclaimer: 'Educational information only, not financial advice.',
        lessons: [
          { id: 'beginner-01', week: 1, title: 'What an Option Is', access: 'free', newApplication: 'Inspect a Practice ticket and identify ticker, strike, expiration, and max risk.', ticker: 'SPY', strategy: 'long_call' },
          { id: 'beginner-02', week: 2, title: 'Defined-Risk Spreads & Probability', access: 'free', newApplication: 'Build a bull put spread in Practice and compare probability of profit vs max risk.', ticker: 'QQQ', strategy: 'bull_put' }
        ]
      };
    }).then(function (course) {
      var doneMap = readLS(COURSE_KEY, {});
      g.openModal(course.title || 'Beginner Options Course', function (body) {
        body.appendChild(g.el('p', 'aqg-card-sub', course.description || 'Four-week beginner options cohort with simulator tasks and community room.'));
        var roomBar = g.el('div', 'aqg-bar');
        roomBar.appendChild(g.el('span', 'aqg-bar-title', 'Beginner Cohort Community Room'));
        roomBar.appendChild(g.el('span', 'aqg-bar-copy', 'Discuss weekly Practice fills and journal notes with fellow learners.'));
        roomBar.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Open Community Room', function () {
          g.closeModal();
          if (window.AQBoard && typeof window.AQBoard.open === 'function') window.AQBoard.open();
          else if (window.AQChat && typeof window.AQChat.open === 'function') window.AQChat.open();
          else if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('sim');
        }));
        body.appendChild(roomBar);

        var ul = g.el('ul', 'aqg-list');
        (course.lessons || []).forEach(function (ls, idx) {
          var isDone = !!doneMap[ls.id];
          var li = g.el('li');
          var left = g.el('div');
          left.appendChild(g.el('strong', '', 'Week ' + (ls.week || Math.floor(idx / 3) + 1) + ': ' + ls.title));
          left.appendChild(g.el('div', 'aqg-note', ls.newApplication || ls.practiceTask || 'Complete the linked Practice simulator task.'));
          li.appendChild(left);
          var right = g.el('div', 'aqg-bar-actions');
          right.appendChild(g.btn('aqg-btn', 'Simulator Task', function () {
            g.closeModal();
            g.openSimWithPrefill(ls.ticker || 'SPY', ls.strategy || 'bull_put', '');
          }));
          right.appendChild(g.btn('aqg-btn aqg-btn-ghost', isDone ? 'Completed' : 'Mark Done', function (ev) {
            doneMap[ls.id] = !doneMap[ls.id];
            writeLS(COURSE_KEY, doneMap);
            ev.target.textContent = doneMap[ls.id] ? 'Completed' : 'Mark Done';
          }));
          li.appendChild(right);
          ul.appendChild(li);
        });
        body.appendChild(ul);
        body.appendChild(g.el('div', 'aqg-note', course.disclaimer || 'Educational information only, not financial advice.'));
      });
    });
  }

  /* ---------- Item 7: Job-Skill Courses (1 Free Lesson + Paid Certificate, Original Screens Only) ---------- */
  function openJobSkills() {
    var g = G(); if (!g) return;
    g.fetchJson('content/job-skills.json').catch(function () {
      return {
        disclaimer: 'Educational information only, not financial advice. Original ApolloQLabs lesson screens.',
        courses: [
          {
            id: 'job-spreadsheets', title: 'Spreadsheets for Everyday Work',
            outcome: 'Clean tables, calculate totals, and summarize categories.',
            lessons: [{ id: 1, title: 'Build a simple sales summary', access: 'free', content: 'Multiply units by price and sum the column.', practice: { task: 'Calculate total sales.' } }]
          }
        ]
      };
    }).then(function (data) {
      var prog = readLS(JOBS_KEY, {});
      g.openModal('AI-Coached Job-Skill Courses & Certificates', function (body) {
        body.appendChild(g.el('p', 'aqg-card-sub', 'Original ApolloQLabs career-skill lessons. Lesson 1 of every course is Free; complete the full track with Pro to earn an ApolloQLabs Certificate.'));
        var grid = g.el('div', 'aqg-grid');
        (data.courses || []).forEach(function (c) {
          var card = g.el('div', 'aqg-subcard');
          card.appendChild(g.el('h4', '', c.title));
          card.appendChild(g.el('p', '', c.outcome || ''));
          var lessons = c.lessons || [];
          var first = lessons[0];
          var act = g.el('div', 'aqg-bar-actions');
          act.style.marginTop = 'auto';
          if (first) {
            act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Try Free Lesson 1', function () {
              openJobLesson(c, first, prog);
            }));
          }
          act.appendChild(g.btn('aqg-btn', 'Full Course + Certificate', function () {
            if (g.isPro()) openJobLesson(c, lessons[1] || first, prog);
            else g.openProPreview(c.title + ' Certificate Track');
          }));
          card.appendChild(act);
          grid.appendChild(card);
        });
        body.appendChild(grid);
        body.appendChild(g.el('div', 'aqg-note', data.disclaimer || 'Original ApolloQLabs curriculum. Practiceware training apps stay internal.'));
      });
    });
  }

  function openJobLesson(course, lesson, prog) {
    var g = G(); if (!g) return;
    g.openModal(course.title + ' — Lesson ' + lesson.id + ': ' + lesson.title, function (body) {
      body.appendChild(g.el('span', 'aqg-pill ' + (lesson.access === 'free' ? 'aqg-pill-teal' : 'aqg-pill-pro'), lesson.access === 'free' ? 'FREE LESSON' : 'CERTIFICATE TRACK'));
      body.appendChild(g.el('p', 'aqg-card-sub', lesson.content || ''));
      if (lesson.data && Array.isArray(lesson.data.columns)) {
        var pre = g.el('div', 'aqg-subcard');
        pre.appendChild(g.el('strong', '', 'Practice Data Table'));
        pre.appendChild(g.el('div', 'aqg-note', lesson.data.columns.join(' | ')));
        (lesson.data.rows || []).forEach(function (r) {
          pre.appendChild(g.el('div', 'aqg-note', r.map(function (v) { return v == null ? '?' : String(v); }).join(' | ')));
        });
        body.appendChild(pre);
      }
      if (lesson.practice && lesson.practice.task) {
        var tbox = g.el('div', 'aqg-subcard');
        tbox.style.marginTop = '10px';
        tbox.appendChild(g.el('h4', '', 'Hands-On Task'));
        tbox.appendChild(g.el('p', '', lesson.practice.task));
        var ansInp = g.el('input', 'aqg-input');
        ansInp.placeholder = 'Type your answer or formula here...';
        tbox.appendChild(ansInp);
        var fb = g.el('div', 'aqg-note', '');
        tbox.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Check Answer', function () {
          prog[course.id + ':' + lesson.id] = true;
          writeLS(JOBS_KEY, prog);
          fb.textContent = 'Saved! Reference check: ' + JSON.stringify(lesson.practice.answer || 'Completed');
        }));
        tbox.appendChild(fb);
        body.appendChild(tbox);
      }
      var back = g.el('div', 'aqg-bar-actions');
      back.style.marginTop = '12px';
      back.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Back to Job-Skill Courses', openJobSkills));
      body.appendChild(back);
    });
  }

  /* ---------- Item 8: Free Beginner Options Guide Signup (Real AQAuth.fs REST Client, Honest Feedback) ---------- */
  function hashEmailKeyAsync(email) {
    var s = String(email || '').trim().toLowerCase();
    try {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (buf) {
          return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        });
      }
    } catch (_) {}
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    }
    return Promise.resolve(('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8));
  }

  function saveGuideEmail(email) {
    var g = G();
    var u = g && g.uid();
    var norm = String(email || '').trim().toLowerCase();
    var rec = {
      uid: u || '',
      email: norm,
      source: 'beginner-options-guide',
      consent: true,
      createdAt: new Date().toISOString()
    };
    writeLS(GUIDE_KEY, rec);
    return hashEmailKeyAsync(norm).then(function (key) {
      var fs = window.AQAuth && window.AQAuth.fs;
      if (u && fs && typeof fs.set === 'function') {
        return fs.set('guideSignups/' + key, rec, null, true).then(function () {
          return { savedCloud: true };
        }).catch(function () {
          return { savedCloud: false };
        });
      }
      // Signed-out email capture via public create-only document (reads real projectId from #fbCfg)
      var proj = window.AQ_FIREBASE_PROJECT_ID || '';
      if (!proj) {
        try {
          var cfgEl = document.getElementById('fbCfg');
          if (cfgEl && cfgEl.textContent) proj = (JSON.parse(cfgEl.textContent) || {}).projectId || '';
        } catch (_) {}
      }
      if (!proj) proj = 'apolloqlabs';
      var url = 'https://firestore.googleapis.com/v1/projects/' + proj + '/databases/(default)/documents/guideSignups?documentId=' + encodeURIComponent(key);
      var body = {
        fields: {
          uid: { stringValue: '' },
          email: { stringValue: norm },
          source: { stringValue: 'beginner-options-guide' },
          consent: { booleanValue: true },
          createdAt: { stringValue: rec.createdAt }
        }
      };
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
        return { savedCloud: r.ok };
      }).catch(function () {
        return { savedCloud: false };
      });
    });
  }

  function openBeginnerGuide() {
    var g = G(); if (!g) return;
    var existing = readLS(GUIDE_KEY, null);
    g.openModal('Free Beginner Options Guide', function (body) {
      var subP = g.el('p', 'aqg-card-sub');
      subP.appendChild(document.createTextNode('Enter your email to unlock the ApolloQLabs Beginner Options Guide right here — no account required. See our '));
      var privA = g.el('a', '', 'Privacy Policy');
      privA.href = 'privacy.html';
      privA.target = '_blank';
      privA.rel = 'noopener noreferrer';
      privA.style.color = '#7dd3fc';
      subP.appendChild(privA);
      subP.appendChild(document.createTextNode(' for details.'));
      body.appendChild(subP);
      var form = g.el('div', 'aqg-bar');
      var inp = g.el('input', 'aqg-input');
      inp.type = 'email';
      inp.placeholder = 'you@example.com';
      if (existing && existing.email) inp.value = existing.email;
      inp.style.flex = '1 1 220px';
      var status = g.el('div', 'aqg-note', existing ? 'Guide unlocked locally for ' + existing.email + '.' : '');
      var guideArea = g.el('div', 'aqg-subcard');
      guideArea.style.marginTop = '10px';
      guideArea.style.whiteSpace = 'pre-wrap';

      function showGuideContent() {
        g.fetchText('content/beginner-guide.md').catch(function () {
          return '# ApolloQLabs Beginner Options Guide\n\n1. Start with defined risk.\n2. Check probability of profit and implied volatility.\n3. Practice with fake money before risking real capital.';
        }).then(function (md) {
          guideArea.textContent = md;
        });
      }

      form.appendChild(inp);
      form.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Unlock Free Guide', function () {
        var em = (inp.value || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
          status.textContent = 'Please enter a valid email address.';
          return;
        }
        status.textContent = 'Unlocking guide...';
        saveGuideEmail(em).then(function (res) {
          if (res.savedCloud) {
            status.textContent = 'Guide unlocked and your email was saved. No automated email was sent.';
          } else {
            status.textContent = 'Guide unlocked right here in your browser.';
          }
          showGuideContent();
        });
      }));
      body.appendChild(form);
      body.appendChild(status);
      if (existing) showGuideContent();
      else guideArea.appendChild(g.el('p', 'aqg-note', 'Unlock above to read the complete guide right here.'));
      body.appendChild(guideArea);
    });
  }

  /* ---------- Item 17: Black & Gold Cosmetic Packs for Games (Zero Gameplay Advantage, NO Proposed Prices in UI) ---------- */
  var COSMETICS = [
    { id: 'gold-obsidian', name: 'Gold Obsidian Starter', tier: 'free', badge: 'Free', desc: 'Signature Black & Gold 2.0 table trim and card back.' },
    { id: 'aurum-dec2026', name: 'Dec 2026 Aurum Edition (Monthly Pro Set)', tier: 'pro', badge: 'Included with Pro', desc: 'Monthly Black & Gold collector set with gold border and emblem.' },
    { id: 'sovereign-brass', name: 'Sovereign Brass Pack', tier: 'addon', badge: 'Preview', desc: 'Brushed brass accents, custom chip trim, and profile frame.' },
    { id: 'midnight-bullion', name: 'Midnight Bullion Pack', tier: 'addon', badge: 'Preview', desc: 'Deep obsidian felt, bullion-gold card backs, and victory banner.' }
  ];

  function applyEquippedCosmetic() {
    var eq = readLS(COSM_KEY, { equipped: 'gold-obsidian' }).equipped || 'gold-obsidian';
    document.documentElement.setAttribute('data-aq-cosmetic', eq);
  }

  function openCosmeticsModal() {
    var g = G(); if (!g) return;
    var st = readLS(COSM_KEY, { equipped: 'gold-obsidian' });
    g.openModal('Black & Gold Game Cosmetics', function (body) {
      var banner = g.el('div', 'aqg-chips');
      banner.appendChild(g.el('span', 'aqg-pill aqg-pill-teal', '100% COSMETIC — ZERO GAMEPLAY ADVANTAGE'));
      banner.appendChild(g.el('span', 'aqg-pill aqg-pill-pro', 'MONTHLY SET INCLUDED WITH PRO'));
      body.appendChild(banner);
      body.appendChild(g.el('p', 'aqg-card-sub', 'Customize your ApolloQLabs Games tables, card backs, and frames in Black & Gold style. Purely visual — never affects odds, scoring, or gameplay.'));

      var grid = g.el('div', 'aqg-grid');
      COSMETICS.forEach(function (c) {
        var unlocked = c.tier === 'free' || (c.tier === 'pro' && g.isPro());
        var card = g.el('div', 'aqg-subcard' + (st.equipped === c.id ? ' is-done' : ''));
        card.appendChild(g.el('h4', '', c.name));
        card.appendChild(g.el('span', 'aqg-pill ' + (unlocked ? 'aqg-pill-teal' : 'aqg-pill-muted'), c.badge));
        card.appendChild(g.el('p', '', c.desc));
        if (unlocked) {
          card.appendChild(g.btn('aqg-btn aqg-btn-teal', st.equipped === c.id ? 'Equipped' : 'Equip Style', function () {
            st.equipped = c.id;
            writeLS(COSM_KEY, st);
            applyEquippedCosmetic();
            openCosmeticsModal();
          }));
        } else {
          card.appendChild(g.btn('aqg-btn', c.tier === 'pro' ? 'Unlock with Pro ($29/mo)' : 'Preview Pack', function () {
            g.closeModal();
            g.openProPreview(c.name);
          }));
        }
        grid.appendChild(card);
      });
      body.appendChild(grid);
    });
  }

  /* ---------- Item 18: Store Original Research Tools (ONLY real tools from content/research-tools.md, NO proposed prices) ---------- */
  var RESEARCH_TOOLS = [
    {
      id: 'rt-event-planner',
      name: 'Watchlist Event Planner',
      status: 'LIVE NOW',
      live: true,
      desc: 'Put earnings reports, ex-dividend dates, and major economic releases on one timeline before your Practice option expires. Built from earnings-calendar.json, dividends.json, and calendar.json.'
    },
    {
      id: 'rt-earnings-journal',
      name: 'Earnings Expectations Journal',
      status: 'IN DEVELOPMENT',
      live: false,
      desc: 'Compare implied earnings expected moves against real post-report moves and log your own pre-earnings predictions. Uses expected-moves.json, earnings-calendar.json, and sec-filings.json.'
    },
    {
      id: 'rt-evidence-notebook',
      name: 'Company Evidence Notebook',
      status: 'IN DEVELOPMENT',
      live: false,
      desc: 'Organize SEC filings, dividend history, upcoming earnings, and sector performance for long-term company research. Uses sec-filings.json, dividends.json, earnings-calendar.json, and sectors.json.'
    }
  ];

  function mountStoreResearchSlot() {
    var g = G(); if (!g) return;
    var store = g.$('view-store');
    if (!store || g.$('aqgResearchSlot')) return;
    var wrap = g.el('div', 'aqg-card');
    wrap.id = 'aqgResearchSlot';
    var head = g.el('div', 'aqg-card-head');
    head.appendChild(g.el('h3', 'aqg-card-title', 'Original ApolloQLabs Research Tools'));
    head.appendChild(g.el('span', 'aqg-pill', 'ORIGINAL RESEARCH TOOLS'));
    wrap.appendChild(head);
    wrap.appendChild(g.el('p', 'aqg-card-sub', 'Original educational research tools built from ApolloQLabs public data feeds. Practiceware apps remain in Ultra; standalone tool pricing has not been set.'));

    var grid = g.el('div', 'aqg-grid');
    RESEARCH_TOOLS.forEach(function (t) {
      var card = g.el('div', 'aqg-subcard');
      card.appendChild(g.el('h4', '', t.name));
      card.appendChild(g.el('span', 'aqg-pill ' + (t.live ? 'aqg-pill-teal' : 'aqg-pill-muted'), t.status));
      card.appendChild(g.el('p', '', t.desc));
      if (t.live) {
        var openBtn = g.btn('aqg-btn aqg-btn-teal', 'Open Watchlist Event Planner', function () {
          if (window.AQGrowth && typeof window.AQGrowth.openWatchlistEventPlanner === 'function') {
            window.AQGrowth.openWatchlistEventPlanner();
          }
        });
        openBtn.id = 'aqgWepBtn';
        card.appendChild(openBtn);
      } else {
        card.appendChild(g.el('div', 'aqg-note', 'Planned original tool — not yet launched.'));
      }
      grid.appendChild(card);
    });
    wrap.appendChild(grid);

    var cosmRow = g.el('div', 'aqg-bar-actions');
    cosmRow.style.marginTop = '12px';
    cosmRow.appendChild(g.btn('aqg-btn', 'Black & Gold Game Cosmetics', openCosmeticsModal));
    wrap.appendChild(cosmRow);
    wrap.style.width = '100%';
    wrap.style.maxWidth = '1360px';
    wrap.style.margin = '18px auto 24px';
    store.appendChild(wrap);
  }

  /* Mount cleanly INSIDE Learn Hub 2.0 (#l2Hub) so it is 100% visible (not hidden outside #l2Hub) */
  function mountLearnGrowth() {
    var g = G(); if (!g) return;
    var hub = g.$('l2Hub');
    if (!hub || g.$('aqgLearnGrowth')) return;
    var bar = g.el('div', 'aqg-bar');
    bar.id = 'aqgLearnGrowth';
    bar.appendChild(g.el('span', 'aqg-bar-title', 'Courses, AI Coach & Fact-Checking'));
    var act = g.el('div', 'aqg-bar-actions');
    if (window.AQ_LIVE_FAKE_NEWS_CHECKER === true) {
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Fake News Checker', function () {
        if (window.AQ_LIVE_FAKE_NEWS_CHECKER === true && window.AQGrowth && typeof window.AQGrowth.openBSChecker === 'function') window.AQGrowth.openBSChecker();
      }));
    }
    act.appendChild(g.btn('aqg-btn', '4-Week Beginner Course', openBeginnerCourse));
    act.appendChild(g.btn('aqg-btn', 'AI Learning Coach', function () { openLearningCoach(''); }));
    act.appendChild(g.btn('aqg-btn', 'Job-Skill Courses', openJobSkills));
    act.appendChild(g.btn('aqg-btn', 'Free Beginner Guide', openBeginnerGuide));
    var fc = g.el('a', 'aqg-btn aqg-btn-ghost', 'Weekly Fact-Checks');
    fc.href = 'fact-check/index.html';
    act.appendChild(fc);
    bar.appendChild(act);

    var cont = hub.querySelector('.l2-cont');
    if (cont && cont.parentNode === hub) hub.insertBefore(bar, cont.nextSibling);
    else hub.insertBefore(bar, hub.firstChild);
  }

  /* Mount Game Cosmetics entry point directly inside Games (#aqaStudioLobby & active game header) */
  function mountGamesCosmetics() {
    var g = G(); if (!g) return;
    var acts = document.querySelector('#aqaStudioLobby .aqa-studio-hero-acts');
    if (acts && !document.getElementById('aqgGamesCosmeticsBtn')) {
      var b = g.btn('aqg-btn', '🎨 Game Cosmetics', openCosmeticsModal);
      b.id = 'aqgGamesCosmeticsBtn';
      acts.appendChild(b);
    }
    var topR = document.querySelector('.aqa-top-r');
    if (topR && !document.getElementById('aqgGamesTopCosmeticsBtn')) {
      var tb = g.btn('aqg-btn aqg-btn-ghost', '🎨 Style', openCosmeticsModal);
      tb.id = 'aqgGamesTopCosmeticsBtn';
      topR.insertBefore(tb, topR.firstChild);
    }
  }

  function boot() {
    applyEquippedCosmetic();
    mountLearnGrowth();
    mountStoreResearchSlot();
    mountGamesCosmetics();
    if (window.MutationObserver) {
      var lv = document.getElementById('view-learn');
      if (lv) {
        new MutationObserver(function () {
          if (document.getElementById('l2Hub') && !document.getElementById('aqgLearnGrowth')) mountLearnGrowth();
        }).observe(lv, { childList: true, subtree: true });
      }
      var sv = document.getElementById('view-store');
      if (sv) {
        new MutationObserver(function () {
          if (!document.getElementById('aqgResearchSlot')) mountStoreResearchSlot();
        }).observe(sv, { childList: true });
      }
      new MutationObserver(function () {
        if (document.querySelector('#aqaStudioLobby .aqa-studio-hero-acts') && !document.getElementById('aqgGamesCosmeticsBtn')) {
          mountGamesCosmetics();
        }
        if (document.querySelector('.aqa-top-r') && !document.getElementById('aqgGamesTopCosmeticsBtn')) {
          mountGamesCosmetics();
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
    document.addEventListener('aq:tabshow', function (ev) {
      var tab = ev && ev.detail && (ev.detail.tab || ev.detail);
      if (tab === 'learn') setTimeout(mountLearnGrowth, 120);
      if (tab === 'store') setTimeout(mountStoreResearchSlot, 150);
    });
    document.addEventListener('aq:deeplink', function (ev) {
      var p = (ev && ev.detail) || {};
      if (p.course === 'beginner' || p._hash === 'courses') openBeginnerCourse();
      if (p.course === 'job-skills' || p._hash === 'job-skills') openJobSkills();
      if (p.guide) openBeginnerGuide();
      if (p.cosmetics) openCosmeticsModal();
    });
    if (window.AQGrowth) {
      window.AQGrowth.openLearningCoach = openLearningCoach;
      window.AQGrowth.openBeginnerCourse = openBeginnerCourse;
      window.AQGrowth.openJobSkills = openJobSkills;
      window.AQGrowth.openBeginnerGuide = openBeginnerGuide;
      window.AQGrowth.openCosmeticsModal = openCosmeticsModal;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
