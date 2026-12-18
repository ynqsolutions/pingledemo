(function(){
  const card = document.getElementById('crCard');
  const IS_ES = (document.documentElement.lang || 'en').toLowerCase().indexOf('es') === 0;
  const L = (en, es) => IS_ES ? es : en;
  if(!card) return;

  const steps = Array.from(card.querySelectorAll('.cr-step'));
  const totalQuestionSteps = 12; // steps 1-12; the result panel isn't counted in the progress bar
  const progressTrack = document.getElementById('crProgressTrack');
  const progressLabel = document.getElementById('crProgressLabel');
  const stepNum = document.getElementById('crStepNum');

  const defaultAnswers = () => ({
    whatHappened: [],
    otherText: '',
    stillEmployed: '',
    incidentTiming: '',
    inCalifornia: '',
    companySize: '',
    tenure: '',
    payType: '',
    hourly: '',
    salary: '',
    filedWithAgency: '',
    workingWithAttorney: '',
    documentation: [],
    anythingElse: '',
    fullName: '',
    phone: '',
    email: '',
    bestTimeToCall: ''
  });
  let answers = defaultAnswers();

  let current = 1;

  // ---- Website stats: only the furthest step reached, never an answer.
  // 0 opened, 1 answered something, 2-12 reached that step, 13 saw the
  // results, 14 sent the request. ----
  const attempt = Math.random().toString(36).slice(2, 8);
  let furthest = -1;
  function track(k){
    if(k <= furthest || !window.plStat) return;
    furthest = k;
    window.plStat('step', { n: attempt, k: k });
  }
  track(0);
  ['click', 'input', 'change'].forEach(t => card.addEventListener(t, e => {
    if(e.target.closest('.cr-opt, input, select, textarea')) track(1);
  }));

  // ---- Browser back button steps back through the quiz instead of
  // leaving the page ----
  // Every forward move (Continue, See My Results, Restart) pushes a
  // history entry carrying the step it lands on. The in-page Back
  // button just calls history.back() instead of jumping straight to
  // showStep(), so it and the browser's own back button both funnel
  // through the same popstate handler and stay in sync. Once a visitor
  // has backed past step 1 - i.e. past everything this page pushed -
  // e.state is whatever was there before they arrived (typically none),
  // and the browser is left to navigate to the actual previous page as
  // normal.
  history.replaceState({ crStep: 1 }, '', location.href);
  function pushStepState(step){
    history.pushState({ crStep: step }, '', location.href);
  }
  window.addEventListener('popstate', function(e){
    if(e.state && e.state.crStep){
      showStep(e.state.crStep);
    }
  });

  // Prefill contact fields if the homepage teaser form passed them along.
  (function prefillFromQuery(){
    const params = new URLSearchParams(window.location.search);
    const name = params.get('name');
    const phone = params.get('phone');
    if(name) document.getElementById('crName').value = name;
    if(phone) document.getElementById('crPhone').value = formatPhone(phone);
  })();

  // ---- Build the progress bar ----
  for(let i = 1; i <= totalQuestionSteps; i++){
    const seg = document.createElement('div');
    seg.className = 'cr-progress-seg';
    seg.dataset.seg = i;
    seg.innerHTML = '<span></span>';
    progressTrack.appendChild(seg);
  }

  function updateProgress(){
    const segs = progressTrack.querySelectorAll('.cr-progress-seg');
    segs.forEach(seg => {
      const i = Number(seg.dataset.seg);
      seg.classList.toggle('done', i < current);
      seg.classList.toggle('current', i === current);
    });
    // The results screen has no label or progress bar.
    progressLabel.parentElement.style.display = current === 'result' ? 'none' : '';
    if(current <= totalQuestionSteps){
      progressLabel.textContent = L('Step ', 'Paso ') + current + L(' of ', ' de ') + totalQuestionSteps;
      stepNum.textContent = String(current).padStart(2, '0');
      stepNum.style.display = '';
    } else {
      stepNum.style.display = 'none';
    }
  }

  // Switching steps swaps content height. Holding scroll position steady
  // sounds safer than moving the page, but on mobile it backfires: a step
  // reached from a much taller one (or from submitting on step 10) can
  // leave the visitor scrolled past the new step's content entirely,
  // looking blank until they scroll back up to find it. Instead, scroll
  // the card's top to sit just under the sticky header on every step
  // change, so the new question is always what's actually on screen.
  // iOS Safari's address bar can still be showing (a shorter viewport)
  // at the instant this runs, then auto-collapse a moment later as the
  // scroll settles - growing the viewport and shifting everything on
  // screen upward without moving the scroll position again. Because the
  // bottom-align math below is a one-shot scrollTo, whatever it lands on
  // stays put while the content visually creeps up underneath it, so a
  // control near the bottom of the step (like a dropdown) ends up
  // rendered a little higher than where the visitor actually taps -
  // "press slightly above it" is exactly that gap. visualViewport.height
  // reflects the true, currently-visible height (unlike innerHeight,
  // which reports the large/chrome-collapsed size even while chrome is
  // still showing), and re-running the same alignment once more after a
  // short delay corrects for any chrome collapse that happened mid-scroll.
  function viewportHeight(){
    return (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  }
  function scrollCardIntoView(target){
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 61;
    const margin = 16;
    const cardRect = card.getBoundingClientRect();
    let top;
    if(String(target) === '1'){
      // First step only: align the card's top just under the header, so
      // the hero/stat card above it stays visible.
      top = cardRect.top + window.scrollY - headerH - margin;
    } else {
      // Every other step (and the result panel): align the card's
      // bottom to the bottom of the viewport, with a small gap, so the
      // controls the visitor needs next are always on screen without
      // scrolling past the hero content above.
      top = cardRect.bottom + window.scrollY - viewportHeight() + margin;
    }
    window.scrollTo({ top: Math.max(top, 0), behavior: 'instant' });
  }
  // Re-align once more shortly after, once iOS's address-bar animation
  // (if it ran at all) has finished - a no-op if nothing changed.
  function scrollCardIntoViewSettled(target){
    scrollCardIntoView(target);
    setTimeout(function(){ scrollCardIntoView(target); }, 400);
  }
  function showStep(target){
    steps.forEach(s => s.classList.toggle('active', s.dataset.step === String(target)));
    current = target;
    if(target !== 1) track(target === 'result' ? 13 : Number(target));
    updateProgress();
    scrollCardIntoViewSettled(target);
  }

  // Focusing a plain input normally, on iOS, makes Safari itself scroll
  // whatever it decides needs to move to clear the keyboard - and inside
  // the fullscreen quiz sheet (position:fixed, its own internal scroll)
  // that "helpful" scroll acts on the real page behind the sheet instead
  // of the sheet's own content, so a sliver of the actual site header
  // becomes visible above the keyboard while the sheet appears to have
  // shifted. {preventScroll:true} stops that automatic scroll; scrolling
  // the input into view ourselves afterward (which only moves .cr-wrap's
  // own internal scroll, being the nearest scrollable ancestor) gets the
  // same "field visible above the keyboard" result without ever touching
  // the outer page.
  function focusOtherInput(input){
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'center' });
  }

  // ---- Option tile handling (single + multi select) ----
  card.querySelectorAll('.cr-options').forEach(group => {
    const isMulti = group.dataset.multi === 'true';
    const field = group.dataset.field;
    const stepEl = group.closest('.cr-step');
    const nextBtn = stepEl.querySelector('[data-next]');
    const otherField = stepEl.querySelector('.cr-other-field:not(.cr-pay-field)');

    function collectMultiValues(){
      return Array.from(group.querySelectorAll('.cr-opt.selected')).map(o => {
        if(o.dataset.other === 'true'){
          const input = otherField ? otherField.querySelector('input') : null;
          const text = input ? input.value.trim() : '';
          return text ? 'Other: ' + text : 'Other';
        }
        return o.textContent.trim();
      });
    }

    group.querySelectorAll('.cr-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        if(isMulti){
          if(opt.dataset.clearsSiblings === 'true'){
            group.querySelectorAll('.cr-opt').forEach(o => { if(o !== opt) o.classList.remove('selected'); });
            opt.classList.toggle('selected');
          } else {
            group.querySelectorAll('.cr-opt[data-clears-siblings="true"]').forEach(o => o.classList.remove('selected'));
            opt.classList.toggle('selected');
          }
          if(opt.dataset.other === 'true' && otherField){
            const isSelected = opt.classList.contains('selected');
            otherField.hidden = !isSelected;
            if(isSelected) focusOtherInput(otherField.querySelector('input'));
          }
          answers[field] = collectMultiValues();
          if(nextBtn){
            const ready = answers[field].length > 0;
            nextBtn.toggleAttribute('disabled', !ready);
            nextBtn.classList.toggle('is-ready', ready);
          }
        } else {
          group.querySelectorAll('.cr-opt').forEach(o => o.classList.remove('selected'));
          opt.classList.add('selected');
          answers[field] = opt.dataset.value;
          if(nextBtn){
            nextBtn.removeAttribute('disabled');
            nextBtn.classList.add('is-ready');
          }
        }
        const err = stepEl.querySelector('.cr-error');
        if(err) err.classList.remove('show');
      });
    });

    // Keep the "Other" free-text answer in sync as the visitor types.
    if(otherField){
      const input = otherField.querySelector('input');
      input.addEventListener('input', () => {
        answers.otherText = input.value.trim();
        answers[field] = collectMultiValues();
      });
    }
  });

  // ---- Step 7: pay. Hourly asks for the wage, Salary for a range; Continue
  // waits until that sub-answer is filled. "Prefer not to say" is enough. ----
  const hourlyField = document.getElementById('crHourlyField');
  const salaryField = document.getElementById('crSalaryField');
  const hourlyInput = document.getElementById('crHourly');
  const salarySelect = document.getElementById('crSalary');
  const payStep = hourlyField ? hourlyField.closest('.cr-step') : null;
  function payReady(){
    if(answers.payType === 'hourly') return Number(answers.hourly) > 0;
    if(answers.payType === 'salary') return !!answers.salary;
    return answers.payType === 'prefer-not';
  }
  function syncPay(){
    if(!payStep) return;
    hourlyField.hidden = answers.payType !== 'hourly';
    salaryField.hidden = answers.payType !== 'salary';
    const next = payStep.querySelector('[data-next]'), ok = payReady();
    next.toggleAttribute('disabled', !ok);
    next.classList.toggle('is-ready', ok);
  }
  if(payStep){
    payStep.querySelectorAll('.cr-opt').forEach(opt => opt.addEventListener('click', () => {
      syncPay();
      if(answers.payType === 'hourly') focusOtherInput(hourlyInput);
    }));
    hourlyInput.addEventListener('input', () => {
      const clean = hourlyInput.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
      if(clean !== hourlyInput.value) hourlyInput.value = clean;
      answers.hourly = clean;
      syncPay();
    });
    salarySelect.addEventListener('change', () => { answers.salary = salarySelect.value; syncPay(); });
  }

  // ---- Select / textarea / text inputs ----
  card.querySelectorAll('select[data-field], textarea[data-field]').forEach(el => {
    el.addEventListener('change', () => {
      answers[el.dataset.field] = el.value;
      const stepEl = el.closest('.cr-step');
      const nextBtn = stepEl.querySelector('[data-next]');
      if(nextBtn && el.value){
        nextBtn.removeAttribute('disabled');
        nextBtn.classList.add('is-ready');
      }
      const err = stepEl.querySelector('.cr-error');
      if(err) err.classList.remove('show');
    });
  });

  // ---- Phone formatting: always render as XXX-XXX-XXXX while typing ----
  function formatPhone(value){
    const digits = (value || '').replace(/\D/g, '').replace(/^1/, '').slice(0, 10);   // drop a leading 1 (US country code)
    const part1 = digits.slice(0, 3);
    const part2 = digits.slice(3, 6);
    const part3 = digits.slice(6, 10);
    let out = part1;
    if(part2) out += '-' + part2;
    if(part3) out += '-' + part3;
    return out;
  }
  // (Live formatting while typing is handled site-wide in main.js for any
  // input[type="tel"]; formatPhone here is only used for the query-param prefill above.)

  // ---- Back / Next navigation ----
  card.querySelectorAll('[data-back]').forEach(btn => {
    btn.addEventListener('click', () => {
      const stepEl = btn.closest('.cr-step');
      const n = Number(stepEl.dataset.step);
      if(n > 1) history.back();
    });
  });

  card.querySelectorAll('[data-next]').forEach(btn => {
    btn.addEventListener('click', () => {
      const stepEl = btn.closest('.cr-step');
      const n = Number(stepEl.dataset.step);
      const err = stepEl.querySelector('.cr-error');

      // Multi-select steps: require at least one selection (validated via disabled state
      // already for single-select; here we double-check multi-select and free-text steps).
      const group = stepEl.querySelector('.cr-options[data-multi="true"]');
      if(group && answers[group.dataset.field].length === 0){
        if(err) err.classList.add('show');
        return;
      }

      if(n < totalQuestionSteps){
        showStep(n + 1);
        pushStepState(n + 1);
      }
    });
  });

  // ---- Step 10 contact fields: gold up the button once all four are filled ----
  const seeResultsBtn = document.getElementById('crSeeResults');
  const CR_STEP10_FIELDS = ['crName', 'crPhone', 'crEmail', 'crBestTime'];
  function step10Ready(){
    return CR_STEP10_FIELDS.every(fid => document.getElementById(fid).value.trim());
  }
  CR_STEP10_FIELDS.forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
      seeResultsBtn.classList.toggle('is-ready', step10Ready());
    });
    document.getElementById(id).addEventListener('change', () => {
      seeResultsBtn.classList.toggle('is-ready', step10Ready());
    });
  });

  // ---- Step 10 -> compute + show result ----
  seeResultsBtn.addEventListener('click', () => {
    const stepEl = seeResultsBtn.closest('.cr-step');
    const err = stepEl.querySelector('.cr-error');
    const name = document.getElementById('crName').value.trim();
    const phone = document.getElementById('crPhone').value.trim();
    const email = document.getElementById('crEmail').value.trim();
    const bestTime = document.getElementById('crBestTime').value;
    const phoneDigits = phone.replace(/\D/g, '');

    if(!name || phoneDigits.length !== 10 || !email || !bestTime){
      err.classList.add('show');
      return;
    }
    err.classList.remove('show');
    answers.fullName = name;
    answers.phone = phone;
    answers.email = email;
    answers.bestTimeToCall = bestTime;

    // Same pattern as the calculators' loading state: the real result is
    // rendered (and already correctly sized) right away but hidden behind
    // a blur + gif overlay for a few seconds, instead of an instant swap,
    // so it reads as the guide actually "reviewing" the answers.
    renderResult();
    const resultContent = document.getElementById('crResultContent');
    const resultLoading = document.getElementById('crResultLoading');
    resultContent.classList.add('is-blurred');
    resultLoading.hidden = false;
    seeResultsBtn.disabled = true;
    showStep('result');
    pushStepState('result');
    setTimeout(() => {
      resultLoading.hidden = true;
      resultContent.classList.remove('is-blurred');
      seeResultsBtn.disabled = false;
    }, 4500);
  });

  // ---- Qualification logic ----
  // Pay + tenure helpers. Hourly wages are annualized at full time
  // (x 2,080 hours) so they can be compared with the salary ranges.
  const TENURE_LABEL = { 'lt6m': 'Less than 6 months', '6-12m': '6 months – 1 year', '1-2y': '1 – 2 years', '2-5y': '2 – 5 years', '5-10y': '5 – 10 years', '10y+': '10+ years' };
  const SALARY_LABEL = { 'under-50k': 'Under $50K', '50-70k': '$50K – $70K', '70-100k': '$70K – $100K', '100-150k': '$100K – $150K', '150-200k': '$150K – $200K', 'over-200k': 'Over $200K' };
  function annualFromHourly(){ return Math.round(Number(answers.hourly) * 2080); }
  function payBand(){
    // 'low' (< $70K), 'high' (> $150K), 'mid', or '' when not given.
    if(answers.payType === 'hourly' && Number(answers.hourly) > 0){ const y = annualFromHourly(); return y < 70000 ? 'low' : y > 150000 ? 'high' : 'mid'; }
    if(answers.payType === 'salary'){ return (answers.salary === 'under-50k' || answers.salary === '50-70k') ? 'low' : (answers.salary === '150-200k' || answers.salary === 'over-200k') ? 'high' : 'mid'; }
    return '';
  }
  function payText(){
    if(answers.payType === 'hourly' && answers.hourly) return 'Hourly, $' + Number(answers.hourly).toFixed(2) + '/hr (about $' + Math.round(annualFromHourly() / 1000) + 'K/yr full time)';
    if(answers.payType === 'salary' && answers.salary) return 'Salary, ' + SALARY_LABEL[answers.salary];
    if(answers.payType === 'prefer-not') return 'Prefer not to say';
    return '';
  }
  const LONG_TENURE = { '1-2y': 1, '2-5y': 1, '5-10y': 1, '10y+': 1 }; // 1 year or more
  // HIGH PRIORITY ("strong") when all of these hold:
  //  - none of the four complicating factors (still employed, incident over
  //    3 years ago, outside California, already has an attorney)
  //  - worked there 1 year or more (under 1 year is Standard)
  //  - pay under $70K or over $150K a year ("prefer not to say" doesn't
  //    count against them)
  function computeOutcome(){
    const isMaybe =
      answers.stillEmployed === 'yes' ||
      answers.incidentTiming === 'over-3-years' ||
      answers.inCalifornia === 'no' ||
      answers.workingWithAttorney === 'yes';
    const band = payBand();
    const payOk = band === 'low' || band === 'high' || answers.payType === 'prefer-not';
    return !isMaybe && LONG_TENURE[answers.tenure] && payOk ? 'strong' : 'maybe';
  }
  function renderResult(){
    const outcome = computeOutcome();
    answers.outcome = outcome;
    const resultContent = document.getElementById('crResultContent');

    const consentHtml = `
      <label class="cr-consent">
        <input type="checkbox" id="crConsent">
        <span>${L('I have reviewed the <a href="terms-of-use.html" target="_blank" rel="noopener">Terms of Use</a> and <a href="privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a> and want to move forward. I understand that this is not a legal opinion and does not create an attorney-client relationship. Only a licensed attorney who reviews my full situation can tell me whether I have a case.',
          'He revisado los <a href="terms-of-use-es.html" target="_blank" rel="noopener">Términos de uso</a> y la <a href="privacy-policy-es.html" target="_blank" rel="noopener">Política de privacidad</a> y deseo continuar. Entiendo que esto no es una opinión legal y que no crea una relación abogado-cliente. Solo un abogado con licencia que revise toda mi situación puede decirme si tengo un caso.')}</span>
      </label>
    `;

    const responseNote = `<p class="cr-response-note" style="font-size:14px; color:var(--ink-soft); margin-top:14px;">${L('We aim to respond within one business day.', 'Procuramos responder en un día hábil.')}</p>`;

    const strongHtml = `
      <h2 class="cr-head-strong">${L('Based on your answers, <em>this looks worth pursuing.</em>', 'Según sus respuestas, <em>vale la pena seguir adelante.</em>')}</h2>
      <p>${L('Nothing here rules your case out, and several of your answers are exactly the kind of thing employment attorneys look for. The next step is a free, no-obligation conversation with our office to go over the details and what your options actually look like.', 'Nada aquí descarta su caso, y varias de sus respuestas son justo lo que buscan los abogados laborales. El siguiente paso es una conversación gratuita y sin compromiso con nuestra oficina para revisar los detalles y cuáles son sus opciones reales.')}</p>
      ${consentHtml}
      ${responseNote}
      <div class="cr-result-actions">
        <button type="button" class="btn btn-gold" id="crRequestConsult" disabled>${L('Request a Consultation', 'Solicitar una consulta')}</button>
        <button type="button" class="cr-restart-link" id="crRestart">${L('Restart Review', 'Reiniciar evaluación')}</button>
      </div>
      <p class="fine" role="alert"></p>
    `;

    const maybeHtml = `
      <h2 class="cr-head-maybe">${L("Your situation has <em>some complicating factors</em>, but that doesn't rule it out.", 'Su situación tiene <em>algunos factores que la complican</em>, pero eso no la descarta.')}</h2>
      <p>${L("One or more of your answers can change your options or timeline. That doesn't mean there's no case. It just means an attorney needs to look at the specifics before anyone can say for sure.", 'Una o más de sus respuestas pueden cambiar sus opciones o plazos. Eso no significa que no haya un caso. Solo significa que un abogado debe revisar los detalles antes de poder decirlo con certeza.')}</p>
      ${consentHtml}
      ${responseNote}
      <div class="cr-result-actions">
        <button type="button" class="btn btn-gold" id="crRequestConsult" disabled>${L('Request a Consultation', 'Solicitar una consulta')}</button>
        <button type="button" class="cr-restart-link" id="crRestart">${L('Restart Review', 'Reiniciar evaluación')}</button>
      </div>
      <p class="fine" role="alert"></p>
    `;

    resultContent.innerHTML = outcome === 'strong' ? strongHtml : maybeHtml;

    const consentBox = document.getElementById('crConsent');
    const requestBtn = document.getElementById('crRequestConsult');
    consentBox.addEventListener('change', () => {
      requestBtn.toggleAttribute('disabled', !consentBox.checked);
    });
    requestBtn.addEventListener('click', submitCaseReview);
    document.getElementById('crRestart').addEventListener('click', restartReview);
  }

  // ---- Restart: clear everything and go back to step 1 ----
  function restartReview(){
    answers = defaultAnswers();
    card.querySelectorAll('.cr-opt.selected').forEach(o => o.classList.remove('selected'));
    card.querySelectorAll('.cr-other-field:not(.cr-pay-field)').forEach(f => { f.hidden = true; f.querySelector('input').value = ''; });
    card.querySelectorAll('select[data-field]').forEach(s => { s.value = ''; });
    card.querySelectorAll('textarea[data-field]').forEach(t => { t.value = ''; });
    document.getElementById('crName').value = '';
    document.getElementById('crPhone').value = '';
    document.getElementById('crEmail').value = '';
    document.getElementById('crBestTime').value = '';
    if(hourlyInput){ hourlyInput.value = ''; salarySelect.value = ''; hourlyField.hidden = true; salaryField.hidden = true; }
    card.querySelectorAll('[data-next]').forEach(btn => {
      const stepEl = btn.closest('.cr-step');
      const isOptional = stepEl && (stepEl.dataset.step === '11');
      btn.toggleAttribute('disabled', !isOptional);
      btn.classList.toggle('is-ready', isOptional);
    });
    seeResultsBtn.classList.remove('is-ready');
    card.querySelectorAll('.cr-error.show').forEach(e => e.classList.remove('show'));
    showStep(1);
    pushStepState(1);
  }

  // ---- Submit to Netlify Forms, then show a thank-you state ----
  function encode(data){
    return Object.keys(data)
      .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(data[key]))
      .join('&');
  }

  // Surfaces computeOutcome()'s qualification signal as a plain-language
  // priority label for the office's notification email, without sending
  // the raw internal outcome value itself.
  function priorityLabel(outcome){
    const lang = (document.documentElement.lang || 'en').toLowerCase().indexOf('es') === 0 ? 'es' : 'en';
    const label = outcome === 'strong'
      ? (lang === 'es' ? '🔥 PRIORIDAD ALTA' : '🔥 HIGH PRIORITY')
      : (lang === 'es' ? 'Prioridad estándar' : 'Standard Priority');
    return label + '\n\n' + caseSummary(lang);
  }

  // ---- Office email summary: the facts they submitted (the priority label sits
  // above it, so the summary does not repeat it). No advice or legal reading. The note is only tagged with the
  // topics it mentions (never what happened), since fixed rules cannot tell
  // "I reported it" from "I wish I had". In the language of the visitor's page.
  const CLAIMS = [ // [matches the chosen option (EN or ES), English, Spanish]
    [/fired|laid off|despedid/i, 'being fired or laid off', 'haber sido despedido o cesado'],
    [/demoted|degradad/i, 'unfair demotion or write-ups', 'degradación o amonestaciones injustas'],
    [/harass|acosad/i, 'harassment or discrimination', 'acoso o discriminación'],
    [/not paid|no se me pag/i, 'incorrect pay', 'pago incorrecto'],
    [/misclassif|clasificad/i, 'misclassification', 'clasificación incorrecta'],
    [/leave|licencia/i, 'a medical or family leave issue', 'un problema con licencia médica o familiar'],
    [/severance|indemnizaci/i, 'a severance agreement', 'un acuerdo de indemnización']
  ];
  const NOTE_TOPICS = [ // [words to look for, English, Spanish]
    [/terminat|fired|let go|laid off|despid|despedid|cesad/i, 'termination', 'despido'],
    [/time ?keeping|time ?clock|time ?card|time ?sheet|time entr|clock(ed)? (in|out)|reloj|registro de horas|marcar/i, 'timekeeping', 'registro de horas'],
    [/polic(y|ies)|violat|pol[ií]tica|infracci/i, 'a company policy', 'una política de la empresa'],
    [/\bHR\b|human resources|recursos humanos/i, 'HR', 'Recursos Humanos'],
    [/manager|supervisor|director|\bboss\b|management|gerente|jefe|direcci/i, 'management', 'la gerencia'],
    [/meeting|reuni[oó]n/i, 'a meeting', 'una reunión'],
    [/report|complain|quej|denunci|report[eé]/i, 'reporting or complaints', 'reportes o quejas'],
    [/false (claim|accusation|allegation)|allegation|accus|falsa|acusa/i, 'allegations', 'acusaciones'],
    [/pregnan|maternity|embaraz|maternidad/i, 'pregnancy', 'embarazo'],
    [/disab|injur|medical|surgery|doctor|\bsick|discapac|lesi[oó]n|m[eé]dic|cirug|enferm/i, 'health or injury', 'salud o lesión'],
    [/leave|\bFMLA\b|\bCFRA\b|licencia/i, 'leave', 'licencia'],
    [/harass|sexual|acos/i, 'harassment', 'acoso'],
    [/discriminat|racis|\brace\b|\bage\b|gender|religio|discrimin|\braza\b|\bedad\b|g[eé]nero|religi/i, 'discrimination', 'discriminación'],
    [/overtime|unpaid|paycheck|\bwages?\b|horas extra|sin pago|sueldo|salario/i, 'pay or wages', 'pago o salario'],
    [/\b(meal|rest|lunch) ?breaks?\b|descanso|almuerzo/i, 'breaks', 'descansos'],
    [/threat|retaliat|amenaz|represali/i, 'threats or retaliation', 'amenazas o represalias']
  ];
  const TENURE_SUM = {
    en: { 'lt6m': 'less than 6 months', '6-12m': '6 months to 1 year', '1-2y': '1 to 2 years', '2-5y': '2 to 5 years', '5-10y': '5 to 10 years', '10y+': 'more than 10 years' },
    es: { 'lt6m': 'menos de 6 meses', '6-12m': '6 meses a 1 año', '1-2y': '1 a 2 años', '2-5y': '2 a 5 años', '5-10y': '5 a 10 años', '10y+': 'más de 10 años' }
  };
  const TIMING_SUM = {
    en: { 'last-month': 'within the last month', '1-6-months': '1 to 6 months ago', '6-12-months': '6 to 12 months ago', '1-3-years': '1 to 3 years ago', 'over-3-years': 'more than 3 years ago' },
    es: { 'last-month': 'en el último mes', '1-6-months': 'hace 1 a 6 meses', '6-12-months': 'hace 6 a 12 meses', '1-3-years': 'hace 1 a 3 años', 'over-3-years': 'hace más de 3 años' }
  };
  function joinList(list, and){ return list.length < 2 ? (list[0] || '') : list.slice(0, -1).join(', ') + ' ' + and + ' ' + list[list.length - 1]; }
  function caseSummary(lang){
    const es = lang === 'es', t = (en, sp) => es ? sp : en, and = t('and', 'y');
    const out = [];
    const size = { '1-4': '1–4', '5-14': '5–14', '15-49': '15–49', '50+': t('50 or more', '50 o más') }[answers.companySize];
    let pay = '';
    if(answers.payType === 'hourly' && Number(answers.hourly) > 0) pay = t('earning about $', 'con un pago de aproximadamente $') + Math.round(annualFromHourly() / 1000) + 'K' + t(' a year', ' al año');
    else if(answers.payType === 'salary' && answers.salary){
      const range = { 'under-50k': t('under $50K', 'menos de $50K'), '50-70k': '$50K–$70K', '70-100k': '$70K–$100K', '100-150k': '$100K–$150K', '150-200k': '$150K–$200K', 'over-200k': t('over $200K', 'más de $200K') }[answers.salary];
      pay = t('with a salary of ', 'con un salario de ') + range;
    } else if(answers.payType === 'prefer-not') pay = t('who did not share pay', 'que no indicó su pago');

    const profile = [
      t(answers.inCalifornia === 'no' ? 'a worker outside California' : 'a California worker', answers.inCalifornia === 'no' ? 'una persona que trabajó fuera de California' : 'una persona que trabajó en California'),
      (TENURE_SUM[lang][answers.tenure] ? t('with ', 'con ') + TENURE_SUM[lang][answers.tenure] + t(' of employment', ' de antigüedad') : '') + (size ? t(' at a company of ', ' en una empresa de ') + size + t(' employees', ' empleados') : ''),
      pay
    ].filter(Boolean).join(', ');
    const first = profile.replace(', with ', ' with ').replace(', con ', ' con ');
    out.push(first.charAt(0).toUpperCase() + first.slice(1) + '.');

    const claims = CLAIMS.filter(c => answers.whatHappened.some(v => !/^(Other|Otro)\b/.test(v) && c[0].test(v))).map(c => es ? c[2] : c[1]);
    const when = TIMING_SUM[lang][answers.incidentTiming];
    out.push(t('They report ', 'Reportan ') + (claims.length ? joinList(claims, and) : t('a workplace issue', 'un problema laboral'))
      + (when ? ' ' + when : '') + (answers.stillEmployed === 'yes' ? t(', and still work there', ' y todavía trabajan allí') : t(' and no longer work there', ' y ya no trabajan allí')) + '.');

    const filed = answers.filedWithAgency === 'yes', atty = answers.workingWithAttorney === 'yes';
    out.push(t((filed ? 'They have filed with an agency' : 'They have not filed with an agency') + (atty ? ' and already have another attorney.' : ' and have no other attorney.'),
               (filed ? 'Han presentado una queja ante una agencia' : 'No han presentado queja ante una agencia') + (atty ? ' y ya tienen otro abogado.' : ' y no tienen otro abogado.')));

    const docs = answers.documentation.filter(v => !/none|ninguno/i.test(v)).map(v => v.toLowerCase());
    out.push(docs.length
      ? t('They report having ', 'Indican que tienen ') + joinList(docs, and) + '.'
      : t('They report no supporting documents yet.', 'Indican que todavía no tienen documentos de apoyo.'));

    return out.join(' ') + '\n\n' + t('From their note: ', 'De su nota: ') + noteTopics(es);
  }
  function noteTopics(es){
    const note = (answers.anythingElse || '').trim(), t = (en, sp) => es ? sp : en;
    if(!note) return t('No additional details provided.', 'No agregaron más detalles.');
    const found = NOTE_TOPICS.filter(x => x[0].test(note)).map(x => es ? x[2] : x[1]);
    return found.length ? t('Mentions ', 'Menciona ') + joinList(found, t('and', 'y')) + '.'
      : t('No common topic detected; the full note is below.', 'No se detectó un tema común; la nota completa está más abajo.');
  }

  function submitCaseReview(e){
    const btn = e.currentTarget;
    const resultContent = document.getElementById('crResultContent');
    btn.setAttribute('disabled', 'true');
    btn.textContent = L('Sending...', 'Enviando...');

    const payload = {
      'form-name': 'case-review',
      priority: priorityLabel(answers.outcome),
      submittedDate: new Date().toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
      fullName: answers.fullName,
      phone: answers.phone,
      email: answers.email,
      bestTimeToCall: answers.bestTimeToCall,
      whatHappened: answers.whatHappened.join('; '),
      stillEmployed: answers.stillEmployed,
      incidentTiming: answers.incidentTiming,
      inCalifornia: answers.inCalifornia,
      companySize: answers.companySize,
      lengthOfEmployment: TENURE_LABEL[answers.tenure] || '',
      pay: payText(),
      filedWithAgency: answers.filedWithAgency,
      workingWithAttorney: answers.workingWithAttorney,
      documentation: answers.documentation.join('; '),
      anythingElse: answers.anythingElse
    };

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: encode(payload)
    })
      .then(() => {
        if(window.bumpConsultCounter) window.bumpConsultCounter();
        track(14);
        resultContent.innerHTML = `
          <h2>${L('Thank you, ', 'Gracias, ')}${escapeHtml(answers.fullName.split(' ')[0] || '')}. <em>${L("We've got your details.", 'Recibimos sus datos.')}</em></h2>
          <p>${IS_ES
            ? `Alguien de nuestra oficina se comunicará con usted al ${escapeHtml(answers.phone)} o ${escapeHtml(answers.email)} para programar su consulta gratuita. Procuramos responder en un día hábil.`
            : `Someone from our office will reach out to ${escapeHtml(answers.phone)} or ${escapeHtml(answers.email)} to schedule your free consultation. We aim to respond within one business day.`}</p>
          <div class="cr-result-actions">
            <a href="${L('index.html', 'index-es.html')}" class="btn btn-navy">${L('Back to Home', 'Volver al inicio')}</a>
          </div>
        `;
      })
      .catch(() => {
        btn.removeAttribute('disabled');
        btn.textContent = L('Request a Consultation', 'Solicitar una consulta');
        const fine = resultContent.querySelector('.fine');
        if(fine) fine.textContent = L('Something went wrong sending your request. Please call us instead at (714) 593-2306.', 'Hubo un problema al enviar su solicitud. Llámenos al (714) 593-2306.');
      });
  }

  function escapeHtml(str){
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  updateProgress();

})();
