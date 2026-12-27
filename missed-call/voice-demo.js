(() => {
  'use strict';
  const root = document.getElementById('voice-demo');
  if (!root) return;
  const $ = id => document.getElementById('vd-' + id);
  const presets = {
    hvac: {
      name: 'Plainfield HVAC & Cooling',
      issue: 'My AC stopped blowing cold air',
      service: 'Air conditioning repair',
      words: /\b(a\/?c|air condition\w*|heating|heater|heat|furnace|hvac|thermostat|cold air|warm air|cooling|no air)\b/i,
      reply: 'I understand how uncomfortable that is at home. Our heating and cooling team can take a look.'
    },
    roofing: {
      name: 'Plainfield Roofing Co.',
      issue: 'My roof is leaking after the storm',
      service: 'Roof leak inspection',
      words: /\b(roof\w*|shingles?|gutters?|storm|hail|ceiling)\b/i,
      reply: 'Water coming into your home is stressful. We can schedule a roof inspection; please stay off the roof until then.'
    },
    plumbing: {
      name: 'Plainfield Emergency Plumbing',
      issue: 'My kitchen sink is leaking',
      service: 'Plumbing repair',
      words: /\b(plumb\w*|pipes?|sink|toilet|drain|faucet|water heater|sewer|flood\w*|leak\w*)\b/i,
      reply: 'I am sorry you are dealing with a plumbing problem. If water is spreading, please shut off the main water valve and stay clear of any water near electricity.'
    },
    electrical: {
      name: 'Plainfield Electric',
      issue: 'My breaker keeps tripping',
      service: 'Electrical inspection',
      words: /\b(electric\w*|breaker|outlet|power|wiring|lights?|sparks?|panel)\b/i,
      reply: 'We can have an electrician inspect that. Please stay away from any damaged outlets or wiring.'
    },
    medspa: {
      name: 'Plainfield MedSpa',
      issue: 'I would like a facial consultation',
      service: 'Facial consultation',
      words: /\b(facial|skin\w*|consult\w*|medspa|med spa|spa|botox|laser|treatment|peel|massage)\b/i,
      reply: 'We would be happy to arrange a consultation. Our team can discuss which services are right for you during your visit.'
    }
  };
  const callback = '(815) 555-0100';
  const address = 'Plainfield, IL (demo service area)';
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  const canSpeak = !!(synth && window.SpeechSynthesisUtterance);

  let s;
  let muted = false;
  let micWanted = false;
  let recognition = null;
  let utterance = null;
  let speechToken = 0;
  let speaking = false;
  let speechTimer = null;
  let startTimer = null;
  let listenTimer = null;
  let clock = null;

  function days() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const get = type => Number(parts.find(p => p.type === type).value);
    return [1, 2].map((offset, i) => {
      const d = new Date(Date.UTC(get('year'), get('month') - 1, get('day') + offset, 12));
      return {
        key: d.toISOString().slice(0, 10),
        label: i === 0 ? 'Tomorrow' : 'Next Day',
        date: d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
        weekday: d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' }).toLowerCase()
      };
    });
  }

  function business() {
    return $('business').value.trim() || presets[$('preset').value].name;
  }
  function preset() { return presets[$('preset').value]; }
  function phoneDigits(v) {
    let d = String(v).replace(/\D/g, '');
    if (d.length === 11 && d[0] === '1') d = d.slice(1);
    return d;
  }
  function validPhone(v) { return phoneDigits(v).length === 10; }
  function formatPhone(v) {
    const d = phoneDigits(v);
    return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : v;
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function list(items) {
    if (items.length < 2) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }
  function slot(day, time) { return s.calendar[day].find(x => x.time === time); }
  function openSlots(day) { return s.calendar[day].filter(x => !x.owner).map(x => x.time); }
  function when(day, time) { return s.days[day].date + ' at ' + time; }
  function dayName(day) { return day === 0 ? 'tomorrow' : s.days[1].weekday.charAt(0).toUpperCase() + s.days[1].weekday.slice(1); }

  function setState(state) {
    s.state = state;
    root.dataset.state = state;
  }
  function renderStatus() {
    let text = 'Ready to call';
    if (s.active) {
      if (recognition) text = 'Listening…';
      else if (speaking) text = muted || !canSpeak ? 'Receptionist replying · text' : 'Receptionist speaking';
      else if (s.state === 'interrupted') text = 'Paused · waiting for you';
      else text = 'Call connected · your turn';
    } else if (s.ended) text = 'Call ended';
    $('status').textContent = text;
    root.classList.toggle('vd-active', s.active);
    root.classList.toggle('vd-speaking', s.active && speaking);
    root.classList.toggle('vd-listening', s.active && !!recognition);
    $('call').textContent = s.active ? 'Hang Up' : 'Start Call';
    $('call').classList.toggle('vd-danger', s.active);
    $('call').classList.toggle('vd-primary', !s.active);
    $('mic').textContent = !SR ? 'Mic: Unavailable' : micWanted ? 'Mic: On' : 'Mic: Off';
    $('mic').setAttribute('aria-pressed', String(micWanted));
    $('mute').textContent = muted ? 'Unmute Voice' : 'Mute Voice';
    $('mute').setAttribute('aria-pressed', String(muted));
    $('barge').disabled = !s.active || !speaking;
  }

  function log(who, text) {
    const empty = $('transcript').querySelector('.vd-empty');
    if (empty) empty.remove();
    const row = el('div', 'vd-msg vd-msg-' + who);
    if (who !== 'system') row.appendChild(el('span', 'vd-who', who === 'caller' ? 'You' : business() + ' receptionist'));
    row.appendChild(el('span', 'vd-text', text));
    $('transcript').appendChild(row);
    while ($('transcript').children.length > 80) $('transcript').firstElementChild.remove();
    $('transcript').scrollTop = $('transcript').scrollHeight;
  }

  function stopRecognition() {
    clearTimeout(listenTimer);
    const r = recognition;
    recognition = null;
    if (r) {
      r.onstart = r.onresult = r.onerror = r.onend = null;
      try { r.abort(); } catch (_) {}
    }
    $('interim').textContent = '';
  }

  function stopSpeech() {
    speechToken++;
    clearTimeout(speechTimer);
    clearTimeout(startTimer);
    speaking = false;
    utterance = null;
    if (canSpeak) {
      try { synth.cancel(); } catch (_) {}
    }
  }

  function finishSpeech(token) {
    if (token !== speechToken) return;
    clearTimeout(speechTimer);
    speaking = false;
    utterance = null;
    renderStatus();
    if (s.active && micWanted) {
      clearTimeout(listenTimer);
      listenTimer = setTimeout(startRecognition, 250);
    }
  }

  function say(text) {
    log('agent', text);
    stopRecognition();
    stopSpeech();
    const token = speechToken;
    speaking = true;
    const duration = Math.min(12000, Math.max(3500, text.split(/\s+/).length * 330));
    if (muted || !canSpeak) {
      speechTimer = setTimeout(() => finishSpeech(token), duration);
      renderStatus();
      return;
    }
    // A watchdog keeps the conversation usable if the browser never ends speech.
    speechTimer = setTimeout(() => finishSpeech(token), duration + 8000);
    startTimer = setTimeout(() => {
      if (token !== speechToken || !s.active) return;
      try {
        const u = new SpeechSynthesisUtterance(text);
        utterance = u;
        u.lang = 'en-US';
        u.rate = 1;
        const voices = synth.getVoices ? synth.getVoices() : [];
        const voice = voices.find(v => v.lang === 'en-US' && v.localService) || voices.find(v => /^en(-|_)/i.test(v.lang));
        if (voice) u.voice = voice;
        u.onend = () => finishSpeech(token);
        u.onerror = e => {
          if (token !== speechToken) return;
          if (e.error !== 'canceled' && e.error !== 'interrupted') {
            $('support').textContent = 'Spoken audio is unavailable right now. You can continue with the written transcript and text input.';
          }
          finishSpeech(token);
        };
        if (synth.paused) synth.resume();
        synth.speak(u);
      } catch (_) {
        $('support').textContent = 'Spoken audio is unavailable right now. You can continue with the written transcript and text input.';
        finishSpeech(token);
      }
    }, 60);
    renderStatus();
  }

  function micFailure(message) {
    micWanted = false;
    stopRecognition();
    $('support').textContent = message;
    if (s.active) {
      log('system', '[Microphone unavailable — text input remains active]');
      $('fallback').hidden = false;
    }
    renderStatus();
  }

  function startRecognition() {
    if (!s.active || !micWanted || !SR || recognition || speaking) return;
    let r;
    try {
      r = new SR();
      r.lang = 'en-US';
      r.continuous = false;
      r.interimResults = true;
      r.maxAlternatives = 1;
      recognition = r;
      let handled = false;
      r.onstart = () => { if (recognition === r) renderStatus(); };
      r.onresult = e => {
        if (recognition !== r || handled) return;
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i];
          if (result.isFinal) {
            handled = true;
            const alt = result[0];
            const text = (alt.transcript || '').trim();
            stopRecognition();
            if (!text || (alt.confidence > 0 && alt.confidence < 0.35)) unclear('[unclear audio]');
            else handle(text);
            return;
          }
          interim += result[0].transcript;
        }
        $('interim').textContent = interim ? 'Hearing: ' + interim : '';
      };
      r.onerror = e => {
        if (recognition !== r) return;
        handled = true;
        if (e.error === 'no-speech') {
          stopRecognition();
          unclear('[no speech detected]');
        } else if (e.error === 'aborted') {
          stopRecognition();
          renderStatus();
        } else {
          micFailure(e.error === 'not-allowed' || e.error === 'service-not-allowed'
            ? 'Microphone permission was denied. Type a message or use the quick caller buttons.'
            : 'Voice input stopped working. Type a message or use the quick caller buttons.');
        }
      };
      r.onend = () => {
        if (recognition !== r) return;
        recognition = null;
        $('interim').textContent = '';
        renderStatus();
        if (!handled && s.active && micWanted && !speaking) {
          listenTimer = setTimeout(startRecognition, 500);
        }
      };
      r.start();
      renderStatus();
    } catch (_) {
      micFailure('Could not start the microphone. Type a message or use the quick caller buttons.');
    }
  }

  function updateTimer() {
    if (!s.active) return;
    const sec = Math.floor((Date.now() - s.started) / 1000);
    $('timer').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }

  function refreshDatesIfIdle() {
    const now = days();
    if (!s.active && now[0].key !== s.days[0].key) reset();
  }

  function startCall() {
    if (s.active) return;
    refreshDatesIfIdle();
    s.active = true;
    s.ended = false;
    s.started = Date.now();
    s.errors = 0;
    $('timer').textContent = '00:00';
    clearInterval(clock);
    clock = setInterval(updateTimer, 250);
    setState('greeting');
    say('Thank you for calling ' + business() + '. This is your AI receptionist. How can I help you today?');
    renderAll();
  }

  function endCall() {
    if (!s.active) return;
    updateTimer();
    s.active = false;
    s.ended = true;
    clearInterval(clock);
    micWanted = false;
    stopRecognition();
    stopSpeech();
    setState('ended');
    log('system', '[Call ended — ' + $('timer').textContent + ']');
    renderAll();
  }

  function interrupt() {
    stopSpeech();
    stopRecognition();
    log('system', '[Caller interrupted — receptionist paused & re-routed]');
    setState('interrupted');
    renderStatus();
  }

  function renderCalendar() {
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.slot : null;
    const box = $('calendar');
    box.replaceChildren();
    let count = 0;
    s.days.forEach((d, day) => {
      const group = el('div', 'vd-day' + (s.highlight === day || s.highlight === 'both' ? ' vd-highlight' : ''));
      const head = el('div', 'vd-day-head');
      head.appendChild(el('strong', '', d.label));
      head.appendChild(el('span', '', d.date));
      group.appendChild(head);
      const grid = el('div', 'vd-slots');
      s.calendar[day].forEach(x => {
        const mine = x.owner === 'caller';
        const b = el('button', 'vd-slot ' + (mine ? 'vd-mine' : x.owner ? 'vd-busy' : 'vd-open'));
        b.type = 'button';
        b.dataset.slot = day + '|' + x.time;
        b.appendChild(el('span', 'vd-slot-time', x.time));
        b.appendChild(el('span', 'vd-slot-state', x.owner ? 'Booked' : 'Open'));
        b.setAttribute('aria-label', d.label + ', ' + d.date + ', ' + x.time + ', ' + (mine ? 'Booked by you' : x.owner ? 'Booked, unavailable' : 'Open'));
        if (x.owner) b.setAttribute('aria-disabled', 'true');
        else count++;
        b.addEventListener('click', () => {
          ensureCall();
          const text = (s.booking ? 'Change my appointment to ' : 'Book ') + x.time + ' ' + (day === 0 ? 'tomorrow' : 'the day after tomorrow');
          log('caller', text);
          if (speaking) interrupt();
          book(day, x.time);
        });
        grid.appendChild(b);
      });
      group.appendChild(grid);
      box.appendChild(group);
    });
    $('open-count').textContent = count + ' open';
    if (focused) {
      const again = Array.from(box.querySelectorAll('button')).find(b => b.dataset.slot === focused);
      if (again) again.focus({ preventScroll: true });
    }
  }

  function renderSMS() {
    const box = $('sms');
    box.replaceChildren();
    $('sms-business').textContent = business();
    const footer = ' Location: ' + address + '. Callback: ' + callback + '.';
    if (s.booking) {
      const b = s.booking;
      const msg = el('div', 'vd-bubble');
      msg.id = 'vd-sms-confirmation';
      msg.textContent = business() + ': Hi ' + b.name + ', your appointment is confirmed for ' + when(b.day, b.time) +
        ' CT. Service: ' + b.issue + '.' + footer + ' Reply C to cancel or R to reschedule.';
      box.appendChild(el('div', 'vd-sms-meta', (b.updated ? 'Updated confirmation' : 'Confirmation') + ' · To ' + b.phone));
      box.appendChild(msg);
    } else if (s.cancelled) {
      box.appendChild(el('div', 'vd-sms-meta', 'Cancellation'));
      box.appendChild(el('div', 'vd-bubble', business() + ': Your appointment has been cancelled.' + footer));
    }
    if (s.handoff) {
      box.appendChild(el('div', 'vd-sms-meta', 'Team handoff · To ' + s.handoff.phone));
      box.appendChild(el('div', 'vd-bubble vd-bubble-handoff', business() + ': ' + s.handoff.text + footer));
    }
    if (!box.children.length) {
      const empty = el('div', 'vd-sms-empty');
      empty.appendChild(el('div', 'vd-sms-icon', '✉'));
      empty.firstChild.setAttribute('aria-hidden', 'true');
      empty.appendChild(el('p', '', 'Your confirmation text will appear here as soon as an appointment is booked.'));
      box.appendChild(empty);
    }
    $('sms-actions').hidden = !s.booking;
  }

  function renderDetails() {
    if (s.booking) {
      const b = s.booking;
      $('capture').textContent = 'Captured: ' + b.name + ' · ' + b.phone + ' · ' + b.issue;
    } else $('capture').textContent = 'No appointment captured yet.';
  }

  function renderBusiness() {
    const name = business();
    $('call-name').textContent = name;
    $('cta').href = 'mailto:apolloqlabs@mail.grokbot.com?subject=' + encodeURIComponent('AI Voice Receptionist Demo — ' + name);
  }
  function renderAll() {
    renderBusiness();
    renderCalendar();
    renderDetails();
    renderSMS();
    renderStatus();
  }

  function callerData() {
    const name = $('caller').value.trim();
    const phone = $('phone').value.trim();
    if (!name) {
      $('caller').focus();
      return { error: 'May I have your name before I book the appointment? Please enter it in Caller Details or say, for example, my name is Alex.' };
    }
    if (!validPhone(phone)) {
      return { error: 'I need a valid 10-digit phone number for the confirmation. Please update Caller Details or tell me your phone number.' };
    }
    return { name, phone: formatPhone(phone), issue: ($('issue').value.trim() || preset().service).replace(/[.!?]+$/, '') };
  }

  function problem(text) {
    s.errors++;
    $('fallback').hidden = false;
    setState('clarifying');
    if (s.errors >= 2) text += ' You can also request a human callback or continue by text message.';
    say(text);
  }

  function alternatives(day) {
    const open = openSlots(day);
    if (open.length) return 'Open times ' + (day === 0 ? 'tomorrow' : 'on ' + dayName(day)) + ': ' + list(open) + '. Which would you like?';
    const other = 1 - day;
    const rest = openSlots(other);
    return rest.length ? 'Open times on ' + s.days[other].date + ': ' + list(rest) + '.' : 'There are no open times left. I can arrange a callback from our team.';
  }

  function book(day, time) {
    s.day = day;
    s.highlight = day;
    const target = slot(day, time);
    const kept = s.booking ? ' Your current appointment on ' + when(s.booking.day, s.booking.time) + ' is unchanged.' : '';
    if (!target) {
      renderAll();
      problem('Sorry, ' + time + ' is not an available appointment time. ' + alternatives(day) + kept);
      return;
    }
    if (target.owner === 'caller') {
      s.errors = 0;
      renderAll();
      say('You are already booked for ' + when(day, time) + '. No second appointment was created.');
      return;
    }
    if (target.owner) {
      renderAll();
      problem('Sorry, ' + when(day, time) + ' is already booked. ' + alternatives(day) + kept);
      return;
    }
    const data = callerData();
    if (data.error) {
      s.pending = { day, time };
      problem(data.error);
      renderAll();
      return;
    }
    const previous = s.booking;
    if (previous) {
      const old = slot(previous.day, previous.time);
      if (old && old.owner === 'caller') old.owner = null;
    }
    target.owner = 'caller';
    s.booking = Object.assign({ day, time, updated: !!previous }, data);
    s.pending = null;
    s.cancelled = false;
    s.errors = 0;
    s.handoff = null;
    $('fallback').hidden = true;
    $('issue').value = data.issue;
    setState(previous ? 'rescheduled' : 'booked');
    renderAll();
    say((previous ? 'I moved your appointment to ' : 'You are booked for ') + when(day, time) +
      '. Your confirmation text from ' + business() + ' is ready, ' + data.name + '.');
  }

  function availability(day) {
    s.errors = 0;
    setState('availability');
    if (day === null) {
      s.highlight = 'both';
      renderCalendar();
      say('Tomorrow, ' + s.days[0].date + ', we have ' + (list(openSlots(0)) || 'no open times') +
        '. On ' + s.days[1].date + ', we have ' + (list(openSlots(1)) || 'no open times') + '. Which time works for you?');
      return;
    }
    s.day = day;
    s.highlight = day;
    renderCalendar();
    const open = openSlots(day);
    say(open.length
      ? 'On ' + s.days[day].date + ', we have ' + list(open) + ' open. Which time would you like?'
      : alternatives(day));
  }

  function ensureCall() {
    if (!s.active) startCall();
  }

  function unclear(text) {
    ensureCall();
    log('caller', text);
    if (speaking) interrupt();
    s.errors++;
    setState('clarifying');
    $('fallback').hidden = false;
    if (s.errors === 1) {
      say('Sorry, the line was a little unclear. Could you repeat that? You can also type your message.' +
        (s.booking ? ' Your appointment is still saved.' : ''));
    } else {
      say('I am still having trouble understanding. Would you like a human callback, or would you prefer to continue by text message?' +
        (s.booking ? ' Your appointment is still saved.' : ''));
    }
  }

  function handoff(kind) {
    ensureCall();
    const name = $('caller').value.trim() || 'there';
    const phone = validPhone($('phone').value) ? formatPhone($('phone').value) : '';
    if (!phone) {
      $('fallback').hidden = false;
      say('Please enter a valid 10-digit phone number in Caller Details so our team can reach you.');
      $('phone').focus();
      return;
    }
    const issue = $('issue').value.trim();
    const text = kind === 'callback'
      ? 'Hi ' + name + ', we received your request for a human callback' + (issue ? ' about ' + issue.replace(/[.!?]+$/, '') : '') + '. Our team will call you at ' + phone + '.'
      : 'Hi ' + name + ', you can continue with our team by text message' + (issue ? ' about ' + issue.replace(/[.!?]+$/, '') : '') + '. Reply here with your question.';
    s.handoff = { phone, text };
    s.errors = 0;
    $('fallback').hidden = true;
    setState('handoff');
    renderAll();
    say(kind === 'callback'
      ? 'I have recorded a simulated callback request for our team at ' + phone + '.'
      : 'I have prepared a simulated text so you can continue with our team by message.');
  }

  function cancelBooking() {
    if (!s.booking) {
      say('There is no appointment to cancel. Would you like to check our open times?');
      return;
    }
    const old = slot(s.booking.day, s.booking.time);
    if (old && old.owner === 'caller') old.owner = null;
    s.booking = null;
    s.cancelled = true;
    s.pending = null;
    s.errors = 0;
    setState('cancelled');
    renderAll();
    say('Your appointment is cancelled, and that time is open again.');
  }

  function normalize(text) {
    let t = text.toLowerCase().replace(/[’‘]/g, "'").replace(/[—–]/g, ' ');
    const hours = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
    t = t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:[ -](thirty|fifteen|forty[ -]five)|[ -]o'clock)?(?=\s*(?:a\.?m\.?|p\.?m\.?|o'clock)|\b)/g,
      (m, h, min, offset, whole) => {
        const after = whole.slice(offset + m.length);
        if (!min && !/o'clock/.test(m) && !/^\s*(?:a\.?m\b|p\.?m\b|a\.m\.|p\.m\.)/.test(after)) return m;
        return hours[h] + (min ? ':' + (min === 'thirty' ? '30' : min === 'fifteen' ? '15' : '45') : '');
      });
    t = t.replace(/\ba\.\s*m\.?/g, 'am').replace(/\bp\.\s*m\.?/g, 'pm');
    t = t.replace(/\bnoon\b/g, '12:00 pm').replace(/\bmidnight\b/g, '12:00 am');
    return t.replace(/\s+/g, ' ').trim();
  }

  function parseTime(t) {
    let matches = Array.from(t.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/g));
    if (!matches.length) matches = Array.from(t.matchAll(/\b(\d{1,2}):(\d{2})\b/g));
    if (!matches.length) matches = Array.from(t.matchAll(/\b(?:at|make it|to|for|book|around)\s+(\d{1,2})(?:\s*o'clock)?\b/g));
    if (!matches.length) matches = Array.from(t.matchAll(/^(\d{1,2})(?:\s*o'clock)?[.!?]?$/g));
    if (!matches.length) return null;
    // For "change from 10:30 AM to 2:00 PM", use the last time.
    const m = matches[matches.length - 1];
    let h = Number(m[1]);
    const min = m[2] ? Number(m[2]) : 0;
    let ap = m[3] || '';
    if (min > 59 || h > 23) return { invalid: m[0], label: m[0].toUpperCase() };
    if (ap && (h < 1 || h > 12)) return { invalid: m[0], label: m[0].toUpperCase() };
    if (!ap) {
      if (h === 0) { h = 12; ap = 'am'; }
      else if (h >= 13) { h -= 12; ap = 'pm'; }
      else if (h === 12) ap = 'pm';
      else ap = h >= 8 ? 'am' : 'pm';
    }
    return { label: h + ':' + String(min).padStart(2, '0') + ' ' + ap.toUpperCase() };
  }

  function parseDay(t) {
    if (/\b(day after tomorrow|next day|following day)\b/.test(t)) return 1;
    if (/\btomorrow\b/.test(t)) return 0;
    for (let i = 0; i < 2; i++) {
      if (new RegExp('\\b' + s.days[i].weekday + '\\b').test(t)) return i;
    }
    if (/\b(today|tonight|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|next month)\b/.test(t)) return -1;
    return null;
  }

  function detectIssue(text) {
    const current = $('preset').value;
    if (presets[current].words.test(text)) return presets[current];
    for (const key of Object.keys(presets)) if (presets[key].words.test(text)) return presets[key];
    return null;
  }

  function handle(raw, options = {}) {
    const text = String(raw || '').trim();
    if (!text) return;
    ensureCall();
    if (options.unclear) { unclear('[muffled audio] …mmph…'); return; }
    log('caller', text);
    if (speaking || options.interrupt) interrupt();
    else stopRecognition();

    let t = normalize(text);
    let detailsChanged = false;
    let detailError = '';

    const phoneMatch = text.match(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/);
    if (phoneMatch) {
      $('phone').value = formatPhone(phoneMatch[0]);
      t = normalize(text.replace(phoneMatch[0], ' '));
      detailsChanged = true;
    } else if (/\b(my (?:phone|number)|phone number is|call me at)\b/.test(t) && /\d/.test(t)) {
      detailError = 'That phone number does not look complete. Please give me a 10-digit phone number.';
    }

    const nameMatch = text.match(/\b(?:my name is|my name's|this is|i am called|call me)\s+([a-z][a-z' -]*?)(?=$|[,.;!?]|\s+(?:and|my|i|phone|at|with)\b)/i);
    if (nameMatch && !/^(?:this is)\s+(?:unclear|urgent|an emergency|about)/i.test(nameMatch[0])) {
      const candidate = nameMatch[1].trim();
      if (candidate && candidate.split(/\s+/).length <= 4 && !/^(?:an? |the )?(?:emergency|urgent|about|regarding)/i.test(candidate)) {
        $('caller').value = candidate.slice(0, 60).replace(/\b[a-z]/g, c => c.toUpperCase());
        detailsChanged = true;
      }
    }

    if (detailError) { problem(detailError); return; }

    if (/\b(gas smell|smell(?:ing)? gas|smell of gas|on fire|fire|smoke|sparks?|sparking|burning smell)\b/.test(t)) {
      $('issue').value = text.slice(0, 160);
      syncDetails();
      $('fallback').hidden = false;
      setState('safety');
      say('Please move to a safe place and call 911 if there is immediate danger. If you smell gas, leave the building before calling for help. I can also record a callback request for our team.');
      return;
    }

    if (/\b(human|real person|representative|someone call|call me back|callback|call back|speak to (?:a |the )?(?:person|manager|team))\b/.test(t)) {
      handoff('callback'); return;
    }
    if (/\b(continue by (?:sms|text)|text me instead|send me a text instead|sms handoff)\b/.test(t)) {
      handoff('sms'); return;
    }
    if (/^(?:c|cancel|cancel it|cancel my appointment|cancel the appointment|cancel booking|cancel my booking)[.!]?$/.test(t) || /\bcancel (?:my|the|this) (?:appointment|booking|visit)\b/.test(t)) {
      cancelBooking(); return;
    }
    if (/^(?:bye|goodbye|hang up|end (?:the )?call|that's all|that is all)[.!]?$/.test(t)) {
      endCall(); return;
    }
    if (/\b(muffled|unclear|inaudible|static|noise|noisy|mmph|mumble|garbled)\b/.test(t) || !/[a-z0-9]/.test(t)) {
      // The caller message is already logged; produce the clarification directly.
      problem(s.errors === 0
        ? 'Sorry, the line was a little unclear. Could you repeat that? You can also type your message.'
        : 'I am still having trouble understanding.');
      return;
    }

    const issuePreset = detectIssue(t);
    const time = parseTime(t);
    const day = parseDay(t);
    const asksAvailability = /\b(open times?|openings?|open slots?|available|availability|what times|when can|when do you|any time|free times|show.*calendar|check.*calendar)\b/.test(t);
    const wantsBooking = /\b(book|booking|schedule|reschedule|reserve|make it|change|move|switch|instead|take|appointment|come|visit)\b/.test(t);

    if (issuePreset && !asksAvailability) {
      let issueText = text;
      if (time) {
        // Keep the service description separate when a caller also gives a time.
        issueText = issuePreset.service;
      } else if (detailsChanged) {
        const clauses = text.split(/[,.;!?]|\band\b/i);
        issueText = (clauses.find(c => issuePreset.words.test(c)) || issuePreset.service).trim();
      }
      $('issue').value = issueText.slice(0, 160);
      syncDetails();
    }

    if (day === -1) {
      problem('This demo calendar shows tomorrow and the following day, ' + s.days[0].date + ' and ' + s.days[1].date + '. Which of those days works for you?');
      return;
    }

    if (time) {
      const targetDay = day !== null ? day : s.booking ? s.booking.day : s.day;
      if (asksAvailability && !wantsBooking) {
        const x = slot(targetDay, time.label);
        s.day = targetDay;
        s.highlight = targetDay;
        renderCalendar();
        if (x && !x.owner) {
          s.errors = 0;
          say(when(targetDay, time.label) + ' is open. Would you like me to book it?');
          s.offered = { day: targetDay, time: time.label };
        } else {
          problem(when(targetDay, time.label) + ' is not available. ' + alternatives(targetDay));
        }
        return;
      }
      book(targetDay, time.label);
      return;
    }

    if (asksAvailability) {
      availability(day !== null ? day : (/\b(both|all|either)\b/.test(t) ? null : s.day));
      return;
    }

    if (day !== null && s.booking && /\b(change|move|reschedule|switch|make it)\b/.test(t)) {
      book(day, s.booking.time);
      return;
    }
    if (day !== null) { availability(day); return; }

    if (/^(?:yes|yes please|sure|sounds good|that works|confirm|ok|okay)[.!]?$/.test(t)) {
      if (s.offered) {
        const o = s.offered; s.offered = null; book(o.day, o.time); return;
      }
      if (s.pending) { const p = s.pending; book(p.day, p.time); return; }
      if (s.booking) { say('Your appointment is confirmed for ' + when(s.booking.day, s.booking.time) + '. Is there anything else I can help with?'); return; }
      availability(s.day); return;
    }

    if (issuePreset) {
      s.errors = 0;
      setState('issue');
      renderAll();
      say(issuePreset.reply + ' ' + alternatives(s.day));
      s.highlight = s.day;
      renderCalendar();
      return;
    }

    if (/^(?:r|reschedule)$/.test(t) || /\b(reschedule|change|move)\b/.test(t)) {
      setState('reschedule');
      say('Which new time would you like? ' + alternatives(s.booking ? s.booking.day : s.day));
      return;
    }
    if (/\b(book|booking|schedule|reserve|appointment)\b/.test(t)) {
      availability(s.day); return;
    }
    if (detailsChanged) {
      syncDetails();
      if (s.pending) { const p = s.pending; book(p.day, p.time); return; }
      s.errors = 0;
      say('Thank you, ' + ($('caller').value.trim() || 'I have updated your details') + '. I updated your caller details.' +
        (s.booking ? ' Your confirmation text is updated too.' : ' How can I help you today?'));
      return;
    }
    if (/\b(where|address|location|located)\b/.test(t)) {
      say(business() + ' serves Plainfield, Illinois. Our demo callback number is ' + callback + '.'); return;
    }
    if (/\b(price|prices|pricing|cost|how much|quote|estimate)\b/.test(t)) {
      $('fallback').hidden = false;
      say('Our team can provide an estimate after learning more about the service. Would you like to book a visit or request a callback?'); return;
    }
    if (/^(?:hi|hello|hey|good morning|good afternoon|good evening)[.!]?$/.test(t)) {
      say('Hello from ' + business() + '. How can I help you today?'); return;
    }
    if (/^(?:thanks|thank you|thank you very much|no thanks|no thank you)[.!]?$/.test(t)) {
      say('You are welcome. Thank you for calling ' + business() + '.'); return;
    }
    if (/\b(repeat|say that again)\b/.test(t)) {
      say(s.booking ? 'Your appointment is confirmed for ' + when(s.booking.day, s.booking.time) + '.' : alternatives(s.day)); return;
    }
    problem(s.errors === 0
      ? 'Sorry, I did not quite catch that. Could you describe the service you need, ask for open times, or choose an appointment time?'
      : 'I am still having trouble understanding.');
  }

  function syncDetails() {
    if (!s.booking) return;
    const name = $('caller').value.trim();
    const phone = $('phone').value.trim();
    const issue = $('issue').value.trim().replace(/[.!?]+$/, '');
    if (name && validPhone(phone) && issue) {
      Object.assign(s.booking, { name, phone: formatPhone(phone), issue });
      renderDetails();
      renderSMS();
    } else {
      $('capture').textContent = 'Enter a name, a valid 10-digit phone number, and a service issue to update the confirmation.';
    }
  }

  function reset() {
    clearInterval(clock);
    micWanted = false;
    stopRecognition();
    stopSpeech();
    s = {
      active: false, ended: false, started: 0, state: 'idle', days: days(),
      day: 0, highlight: null, booking: null, pending: null, offered: null,
      errors: 0, handoff: null, cancelled: false, calendar: []
    };
    s.calendar = [
      ['8:30 AM', '10:30 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:30 PM'].map(time => ({ time, owner: time === '12:00 PM' ? 'other' : null })),
      ['8:30 AM', '10:30 AM', '1:00 PM', '2:00 PM', '3:30 PM'].map(time => ({ time, owner: time === '10:30 AM' ? 'other' : null }))
    ];
    $('timer').textContent = '00:00';
    $('caller').value = 'Alex Morgan';
    $('phone').value = '(815) 555-0142';
    $('issue').value = '';
    $('input').value = '';
    $('fallback').hidden = true;
    $('transcript').replaceChildren(el('div', 'vd-empty', 'Start a call or choose a quick caller message. The conversation will appear here.'));
    setState('idle');
    renderAll();
  }

  $('call').addEventListener('click', () => s.active ? endCall() : startCall());
  $('reset').addEventListener('click', reset);
  $('preset').addEventListener('change', () => {
    $('business').value = preset().name;
    $('issue-chip').textContent = preset().issue;
    reset();
  });
  $('business').addEventListener('input', () => {
    renderBusiness();
    renderSMS();
  });
  $('business').addEventListener('change', () => {
    if (s.active) log('system', '[Business name updated to ' + business() + ']');
  });
  ['caller', 'phone', 'issue'].forEach(id => $(id).addEventListener('input', syncDetails));

  $('mute').addEventListener('click', () => {
    muted = !muted;
    if (muted && speaking) {
      stopSpeech();
      finishSpeech(speechToken);
    }
    renderStatus();
  });

  $('mic').addEventListener('click', () => {
    if (!SR) {
      $('support').textContent = 'This browser does not support voice input. Type a message or use the quick caller buttons.';
      return;
    }
    if (micWanted) {
      micWanted = false;
      stopRecognition();
      renderStatus();
      return;
    }
    micWanted = true;
    $('support').textContent = 'Microphone on. Your browser may use its speech service to transcribe your voice.';
    if (!s.active) startCall();
    if (speaking) interrupt();
    startRecognition();
    renderStatus();
  });

  $('barge').addEventListener('click', () => {
    if (!s.active) return;
    interrupt();
    if (micWanted && SR) startRecognition();
    else $('input').focus({ preventScroll: true });
  });

  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const value = $('input').value.trim();
    if (!value) return;
    $('input').value = '';
    handle(value);
  });

  root.querySelectorAll('[data-vd]').forEach(b => b.addEventListener('click', () => {
    const action = b.dataset.vd;
    if (action === 'issue') handle(preset().issue);
    if (action === 'availability') handle('What open times do you have tomorrow?');
    if (action === 'book') handle('Book the 10:30 AM slot tomorrow');
    if (action === 'interrupt') handle('Wait—actually make it 2:00 PM', { interrupt: true });
    if (action === 'unclear') handle('[unclear]', { unclear: true });
    if (action === 'conflict') handle('Book the 12:00 PM slot tomorrow');
    if (action === 'invalid') handle('Book the 11:00 PM slot tomorrow');
  }));

  $('callback').addEventListener('click', () => { log('caller', 'I would like a human callback'); handoff('callback'); });
  $('sms-handoff').addEventListener('click', () => { log('caller', 'I would like to continue by text'); handoff('sms'); });
  $('reply-c').addEventListener('click', () => { ensureCall(); log('caller', 'C'); cancelBooking(); });
  $('reply-r').addEventListener('click', () => handle('R'));

  $('support').textContent = SR
    ? (canSpeak ? 'Use your microphone, type a message, or tap a quick caller button.' : 'Spoken replies are not supported in this browser. Read the transcript and type or tap to continue.')
    : 'Voice input is not supported in this browser. Type a message or tap a quick caller button.';
  if (!canSpeak) {
    $('mute').disabled = true;
    $('mute').textContent = 'Voice Unavailable';
  }

  reset();
  // Keep the displayed dates current if the page stays open across midnight.
  setInterval(() => {
    if (!s.active && days()[0].key !== s.days[0].key && !s.booking && !s.ended) reset();
  }, 60000);
  window.addEventListener('pagehide', () => {
    micWanted = false;
    stopRecognition();
    stopSpeech();
    clearInterval(clock);
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted) reset();
  });
})();
