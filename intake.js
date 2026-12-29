/* ==========================================================================
   Freedom Health Ventures — Supply intake funnel (intake.html)
   --------------------------------------------------------------------------
   One intake form that routes each lead to the right specialty team.

   1. Routing config   <- edit team names / CRM webhooks here
   2. Routing rules
   3. Step navigation
   4. Validation
   5. Submit + result screen
   6. Init (supports ?practice=podiatry etc. to skip step 1 from ads/links)
   ========================================================================== */
(function () {
  const form = document.getElementById('intakeForm');
  if (!form) return;

  /* ------------------------------------------------------------------------
     1. Routing config
     Set `webhook` to each team's CRM inbound webhook URL (for example a
     GoHighLevel "Inbound Webhook" trigger) to send leads there. While it is
     empty the funnel runs in preview mode and nothing is sent.
     `calendar` is the GoHighLevel booking widget shown on the result screen.
     Both teams share one calendar for now; give each its own URL to split them.
     ------------------------------------------------------------------------ */
  const BOOKING_CALENDAR = 'https://api.leadconnectorhq.com/widget/booking/mLOAUAuR9DgnvKxJlVWl';
  const BOOKING_EMBED_SCRIPT = 'https://link.msgsndr.com/js/form_embed.js';

  const ROUTES = {
    podiatry: {
      label: 'Podiatry',
      team: 'Podiatry Supply Team',
      webhook: '',
      calendar: BOOKING_CALENDAR,
      intro: 'Our podiatry team focuses on foot and ankle wound care: diabetic foot ulcers, post-op dressings and offloading supplies.',
      hint: 'Podiatry practices usually start with dressings and compression & offloading.'
    },
    woundcare: {
      label: 'Wound Care',
      team: 'Wound Care Supply Team',
      webhook: '',
      calendar: BOOKING_CALENDAR,
      intro: 'Our wound care team supports clinics, care communities and home health agencies with everyday and advanced wound supplies.',
      hint: 'Wound care teams usually start with dressings, cleansing and securement supplies.'
    }
  };

  /* ------------------------------------------------------------------------
     2. Routing rules
     podiatry practice                      -> podiatry
     wound clinic / skilled nursing / home  -> woundcare
     multi-specialty / other                -> by where most wounds occur
     ------------------------------------------------------------------------ */
  const WOUNDCARE_PRACTICES = ['wound-clinic', 'skilled-nursing', 'home-health'];
  const PRACTICES = ['podiatry', 'multi-specialty', ...WOUNDCARE_PRACTICES];

  function resolveRoute(practice, woundLocation) {
    if (practice === 'podiatry') return 'podiatry';
    if (WOUNDCARE_PRACTICES.includes(practice)) return 'woundcare';
    if (practice === 'multi-specialty') {
      if (woundLocation === 'foot-ankle') return 'podiatry';
      if (woundLocation === 'other') return 'woundcare';
    }
    return null; // not enough information yet
  }

  /* ------------------------------------------------------------------------
     3. Step navigation
     ------------------------------------------------------------------------ */
  const TOTAL_STEPS = 4;
  const steps = [...form.querySelectorAll('.step')];
  const dots = [...document.querySelectorAll('[data-step-dot]')];
  const tiebreak = document.getElementById('tiebreak');
  const errorBox = document.getElementById('intakeError');
  const backBtn = document.getElementById('backBtn');
  const nextBtn = document.getElementById('nextBtn');
  const submitBtn = document.getElementById('submitBtn');
  const result = document.getElementById('intakeResult');
  const intake = form.closest('.intake');

  let current = 1;
  let route = null;

  const value = (name) => (form.elements[name] && form.elements[name].value) || '';
  const checked = (name) => {
    const el = form.querySelector(`input[name="${name}"]:checked`);
    return el ? el.value : '';
  };

  // The step-2 fieldset for the active route; the other branch is disabled
  // so its fields are neither validated nor submitted.
  function activeStep(n) {
    return steps.find((s) => +s.dataset.step === n && (!s.dataset.route || s.dataset.route === route));
  }

  function showStep(n, focus = true) {
    current = n;
    steps.forEach((s) => {
      const isBranch = !!s.dataset.route;
      const onRoute = !isBranch || s.dataset.route === route;
      s.hidden = +s.dataset.step !== n || !onRoute;
      s.disabled = isBranch && !onRoute;
    });
    dots.forEach((d) => {
      const i = +d.dataset.stepDot;
      d.classList.toggle('is-done', i < n);
      d.classList.toggle('is-current', i === n);
      if (i === n) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
    });
    backBtn.hidden = n === 1;
    nextBtn.hidden = n === TOTAL_STEPS;
    submitBtn.hidden = n !== TOTAL_STEPS;
    setError('');
    if (focus) {
      const title = activeStep(n).querySelector('.step-title');
      intake.scrollIntoView({ behavior: 'smooth', block: 'start' });
      title.focus({ preventScroll: true });
    }
  }

  function applyRoute() {
    route = resolveRoute(checked('practice'), checked('wound_location'));
    form.elements.route.value = route || '';
    form.elements.route_team.value = route ? ROUTES[route].team : '';
    document.getElementById('productHint').textContent = route ? ROUTES[route].hint : '';
  }

  // Show the tie-breaker question only for multi-specialty / other
  form.addEventListener('change', (e) => {
    if (e.target.name === 'practice') {
      const needsTiebreak = e.target.value === 'multi-specialty';
      tiebreak.hidden = !needsTiebreak;
      if (!needsTiebreak) form.querySelectorAll('input[name="wound_location"]').forEach((r) => { r.checked = false; });
    }
  });

  // Clear the red highlight as soon as a flagged field is fixed
  ['change', 'input'].forEach((type) => form.addEventListener(type, (e) => {
    const flagged = e.target.closest('[aria-invalid]');
    if (flagged) flagged.removeAttribute('aria-invalid');
    if (!form.querySelector('.step:not([hidden]) [aria-invalid]')) setError('');
  }));

  function next() {
    if (!validate(current)) return;
    if (current === 1) applyRoute();
    showStep(current + 1);
  }

  backBtn.addEventListener('click', () => showStep(current - 1));
  nextBtn.addEventListener('click', next);

  /* ------------------------------------------------------------------------
     4. Validation (only the visible step)
     ------------------------------------------------------------------------ */
  function setError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  }

  function validate(n) {
    const step = activeStep(n);
    step.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    let firstBad = null;
    const flag = (el) => { el.setAttribute('aria-invalid', 'true'); firstBad = firstBad || el; };

    if (n === 1) {
      if (!checked('practice')) flag(step.querySelector('.choices'));
      else if (checked('practice') === 'multi-specialty' && !checked('wound_location')) flag(tiebreak.querySelector('.choices'));
    }

    step.querySelectorAll('[data-required-group]').forEach((group) => {
      if (!group.querySelector('input:checked')) flag(group);
    });

    step.querySelectorAll('input[required]:not([type=radio]), select[required], textarea[required]').forEach((el) => {
      if (!el.value.trim() || !el.checkValidity()) flag(el);
    });

    if (firstBad) {
      const isEmail = firstBad.type === 'email' && firstBad.value.trim();
      setError(isEmail ? 'Please enter a valid email address.' : 'Please complete the highlighted fields to continue.');
      (firstBad.matches('input, select, textarea') ? firstBad : firstBad.querySelector('input')).focus();
      return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------------
     5. Submit + result screen
     ------------------------------------------------------------------------ */
  function buildLead() {
    const data = new FormData(form); // disabled (off-route) fields are excluded
    const lead = {};
    for (const [k, v] of data.entries()) {
      if (lead[k] === undefined) lead[k] = v;
      else lead[k] = [].concat(lead[k], v);
    }
    ['focus', 'products'].forEach((k) => { lead[k] = [].concat(lead[k] || []); });
    const params = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach((k) => {
      if (params.get(k)) lead[k] = params.get(k);
    });
    lead.tags = ['fhv-intake', `route:${route}`, `practice:${lead.practice}`];
    lead.source_page = location.href.split('?')[0];
    lead.submitted_at = new Date().toISOString();
    return lead;
  }

  async function sendLead(lead) {
    const url = ROUTES[route].webhook;
    if (!url) return false; // preview mode
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead)
    });
    if (!res.ok) throw new Error(`Webhook responded ${res.status}`);
    return true;
  }

  const LABELS = {
    practice: 'Practice type', wound_location: 'Most wounds', focus: 'Focus', size: 'Size',
    products: 'Supplies', frequency: 'Reorders', timeline: 'Needed', name: 'Name', org: 'Practice', email: 'Email'
  };
  const PRACTICE_NAMES = {
    'podiatry': 'Podiatry / foot & ankle', 'wound-clinic': 'Wound care clinic or center',
    'skilled-nursing': 'Skilled nursing / long-term care', 'home-health': 'Home health or hospice',
    'multi-specialty': 'Multi-specialty or other clinic'
  };

  function showResult(lead, sent) {
    const r = ROUTES[route];
    result.querySelectorAll('[data-result="label"]').forEach((el) => { el.textContent = r.label; });
    result.querySelectorAll('[data-result="team"]').forEach((el) => { el.textContent = r.team; });
    result.querySelector('[data-result="intro"]').textContent = r.intro;

    const dl = document.getElementById('resultSummary');
    dl.replaceChildren();
    Object.keys(LABELS).forEach((k) => {
      let v = lead[k];
      if (!v || (Array.isArray(v) && !v.length)) return;
      if (k === 'practice') v = PRACTICE_NAMES[v];
      if (k === 'wound_location') v = v === 'foot-ankle' ? 'Foot & ankle' : 'Other areas or a mix';
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k === 'size' ? (route === 'podiatry' ? 'Providers' : 'Patients / beds') : LABELS[k];
      dd.textContent = Array.isArray(v) ? v.join(', ') : v;
      row.append(dt, dd);
      dl.append(row);
    });

    loadBooking(r.calendar, lead);
    document.getElementById('resultPreview').hidden = sent;
    form.hidden = true;
    document.querySelector('.intake-progress').hidden = true;
    result.hidden = false;
    intake.scrollIntoView({ behavior: 'smooth', block: 'start' });
    result.focus({ preventScroll: true });
  }

  // Booking calendar: prefill the lead's details so they don't retype them
  function loadBooking(calendarUrl, lead) {
    const frame = result.querySelector('.booking-frame');
    if (!calendarUrl) { frame.closest('.result-booking').hidden = true; return; }
    const [first, ...rest] = (lead.name || '').trim().split(/\s+/);
    const params = new URLSearchParams();
    if (first) params.set('first_name', first);
    if (rest.length) params.set('last_name', rest.join(' '));
    if (lead.email) params.set('email', lead.email);
    if (lead.phone) params.set('phone', lead.phone);
    const query = params.toString();
    frame.id = calendarUrl.split('/').pop() + '_' + Date.now(); // id format GHL's resizer expects
    frame.src = calendarUrl + (query ? '?' + query : '');
    if (!document.querySelector('script[src="' + BOOKING_EMBED_SCRIPT + '"]')) {
      const script = document.createElement('script');
      script.src = BOOKING_EMBED_SCRIPT;
      script.async = true;
      document.body.append(script);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (current < TOTAL_STEPS) { next(); return; } // Enter key on earlier steps
    if (!validate(current)) return;
    const lead = buildLead();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    try {
      const sent = await sendLead(lead);
      showResult(lead, sent);
    } catch (err) {
      setError("Sorry, we couldn't send your request. Please try again, or email us directly.");
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send my request';
    }
  });

  /* ------------------------------------------------------------------------
     6. Init
     ------------------------------------------------------------------------ */
  const preset = new URLSearchParams(location.search).get('practice');
  if (PRACTICES.includes(preset)) {
    const radio = form.querySelector(`input[name="practice"][value="${preset}"]`);
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    if (preset !== 'multi-specialty') { applyRoute(); showStep(2, false); }
    else showStep(1, false);
  } else {
    showStep(1, false);
  }
})();
