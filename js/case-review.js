(function(){
  const card = document.getElementById('crCard');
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
    if(current <= totalQuestionSteps){
      progressLabel.textContent = 'Step ' + current + ' of ' + totalQuestionSteps;
      stepNum.textContent = String(current).padStart(2, '0');
      stepNum.style.display = '';
    } else {
      progressLabel.textContent = 'Your Results';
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
        <span>I have reviewed the <a href="terms-of-use.html" target="_blank" rel="noopener">Terms of Use</a> and <a href="privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a>, understand this does not create an attorney-client relationship, and want to move forward.</span>
      </label>
    `;

    const strongHtml = `
      <div class="cr-badge-row">
        <span class="cr-result-badge cr-badge-strong">Likely a strong case</span>
      </div>
      <h2>Based on your answers, <em>this looks worth pursuing.</em></h2>
      <p>Nothing here rules your case out, and several of your answers are exactly the kind of thing employment attorneys look for. The next step is a free, no-obligation conversation with our office to go over the details and what your options actually look like.</p>
      ${consentHtml}
      <div class="cr-result-actions">
        <button type="button" class="btn btn-gold" id="crRequestConsult" disabled>Request a Consultation</button>
        <button type="button" class="cr-restart-link" id="crRestart">Restart Review</button>
      </div>
      <p class="fine">This is not a legal opinion. Only a licensed attorney reviewing your full situation can tell you whether you have a case.</p>
    `;

    const maybeHtml = `
      <div class="cr-badge-row">
        <span class="cr-result-badge cr-badge-maybe">Worth a conversation</span>
      </div>
      <h2>Your situation has <em>some complicating factors</em> &mdash; but that doesn't rule it out.</h2>
      <p>One or more of your answers can change your options or timeline. That doesn't mean there's no case. It just means an attorney needs to look at the specifics before anyone can say for sure.</p>
      ${consentHtml}
      <div class="cr-result-actions">
        <button type="button" class="btn btn-gold" id="crRequestConsult" disabled>Request a Consultation</button>
        <button type="button" class="cr-restart-link" id="crRestart">Restart Review</button>
      </div>
      <p class="fine">This is not a legal opinion. Only a licensed attorney reviewing your full situation can tell you whether you have a case.</p>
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

  // ---- Office email summary: a short plain-language read of the lead, then
  // pointers from their "anything else" note. Written from fixed sentences (no
  // outside service), in the language of the page the visitor used. ----
  const CLAIMS = [ // [matches the chosen option (EN or ES), English, Spanish]
    [/fired|laid off|despedid/i, 'termination', 'despido'],
    [/demoted|degradad/i, 'unfair discipline', 'disciplina injusta'],
    [/harass|acosad/i, 'harassment or discrimination', 'acoso o discriminación'],
    [/not paid|no se me pag/i, 'unpaid wages', 'pago incorrecto'],
    [/misclassif|clasificad/i, 'misclassification', 'clasificación incorrecta'],
    [/leave|licencia/i, 'medical or family leave', 'licencia médica o familiar'],
    [/severance|indemnizaci/i, 'severance agreement', 'acuerdo de indemnización']
  ];
  const NOTE_THEMES = [ // [words to look for, [EN topic, EN question], [ES topic, ES question]]
    [/report|complain|told (my|the|a|our) |\bHR\b|human resources|report[eé]|quej|denunci|recursos humanos/i,
      ['reporting or complaining about a problem', 'who they told, when, and whether it was in writing'], ['haber reportado o reclamado un problema', 'a quién se lo dijeron, cuándo y si fue por escrito']],
    [/pregnan|maternity|embaraz|maternidad/i,
      ['pregnancy', 'when the employer learned of it and what changed afterward'], ['un embarazo', 'cuándo se enteró el empleador y qué cambió después']],
    [/disab|injur|medical|surgery|doctor|sick|discapac|lesi[oó]n|m[eé]dic|cirug|enferm/i,
      ['a health condition or injury', 'what the employer was told and whether any accommodation or leave was requested'], ['una condición de salud o lesión', 'qué se le dijo al empleador y si se pidió una adaptación o licencia']],
    [/harass|sexual|touch|comment|joke|slur|acos|toc[oó]|comentario|burla|insult/i,
      ['conduct or comments by someone at work', 'who was involved, how often it happened, and who saw it'], ['conducta o comentarios de alguien en el trabajo', 'quién participó, con qué frecuencia y quién lo vio']],
    [/discriminat|racis|\brace\b|\bage\b|gender|religio|\bgay\b|trans|discrimin|\braza\b|\bedad\b|g[eé]nero|religi/i,
      ['unequal treatment', 'how others in a similar position were treated'], ['trato desigual', 'cómo trataron a otras personas en una situación parecida']],
    [/overtime|unpaid|paycheck|wage|paid|\bbreaks?\b|lunch|horas extra|sin pago|sueldo|salario|pagad|descanso|almuerzo/i,
      ['pay or breaks', 'the hours worked, how long it went on, and whether time records exist'], ['pago o descansos', 'las horas trabajadas, por cuánto tiempo y si hay registros']],
    [/performance|write[- ]?up|written up|warning|desempe|amonest|advertencia/i,
      ['performance or discipline', 'what reason the employer gave and what is in writing'], ['desempeño o disciplina', 'qué razón dio el empleador y qué consta por escrito']],
    [/threat|retaliat|amenaz|represali/i,
      ['threats or retaliation', 'what was said, by whom, and when'], ['amenazas o represalias', 'qué se dijo, quién lo dijo y cuándo']]
  ];
  const SHORT_GAP = /\b(\d+|a|one|two|three|few|couple( of)?)\s+(days?|weeks?)\s+(later|after)|\b(next day|same day|right after)\b|(d[ií]as?|semanas?)\s+despu[eé]s|al d[ií]a siguiente/i;
  function joinList(list, and){ return list.length < 2 ? (list[0] || '') : list.slice(0, -1).join(', ') + ' ' + and + ' ' + list[list.length - 1]; }
  function caseSummary(lang){
    const es = lang === 'es', strong = answers.outcome === 'strong', t = (en, sp) => es ? sp : en;
    const claims = CLAIMS.filter(c => answers.whatHappened.some(v => c[0].test(v) && !/^(Other|Otro)\b/.test(v))).map(c => es ? c[2] : c[1]);
    const topic = joinList(claims.slice(0, 3), t('and', 'y'));
    const out = [];
    out.push(strong
      ? (topic ? t('This looks like a promising matter involving ' + topic + '.', 'Este parece un asunto prometedor relacionado con ' + topic + '.')
               : t('This looks like a promising workplace matter.', 'Este parece un asunto laboral prometedor.'))
      : (topic ? t('There may be a claim here involving ' + topic + ', though it needs a closer look first.', 'Puede haber un reclamo relacionado con ' + topic + ', aunque primero requiere una revisión más cuidadosa.')
               : t('There may be a workplace claim here, though it needs a closer look first.', 'Puede haber un reclamo laboral, aunque primero requiere una revisión más cuidadosa.')));

    // The main concerns, most pressing first; otherwise what works in its favor.
    const concerns = [];
    if(answers.workingWithAttorney === 'yes') concerns.push(t('Another attorney is already involved, so confirm that status before discussing the facts.', 'Ya hay otro abogado involucrado, así que confirme esa situación antes de hablar de los hechos.'));
    if(answers.incidentTiming === 'over-3-years') concerns.push(t('The events are older, so check filing deadlines right away.', 'Los hechos no son recientes, así que revise los plazos de inmediato.'));
    if(answers.inCalifornia === 'no') concerns.push(t('The work was outside California, which may affect whether the firm can help.', 'El trabajo fue fuera de California, lo que puede afectar si la firma puede ayudar.'));
    if(answers.stillEmployed === 'yes') concerns.push(t('They are still on the job, so protecting them from retaliation and preserving evidence come first.', 'Todavía están en el empleo, así que lo primero es protegerlos contra represalias y conservar las pruebas.'));
    if(answers.tenure === 'lt6m' || answers.tenure === '6-12m') concerns.push(t('Their time with the company was fairly short, which may limit the available records.', 'Estuvieron poco tiempo en la empresa, lo que puede limitar los registros disponibles.'));
    if(answers.companySize === '1-4') concerns.push(t('The employer is very small, so check which protections apply.', 'El empleador es muy pequeño, así que revise qué protecciones aplican.'));
    if(strong){
      out.push(t('They had an established history with the employer, which gives something to measure the employer’s explanation against.', 'Tenían una trayectoria establecida con el empleador, lo que permite contrastar la explicación de la empresa.'));
      out.push(t('Timing and location do not appear to be obstacles.', 'El momento y el lugar no parecen ser obstáculos.'));
    }
    concerns.slice(0, 2).forEach(c => out.push(c));
    if(payBand() === 'mid' && out.length < 4) out.push(t('Weigh the likely recovery against the work involved, based on their pay level.', 'Compare la posible recuperación con el trabajo necesario, según su nivel de pago.'));

    const noProof = !answers.documentation.length || answers.documentation.some(v => /none|ninguno/i.test(v));
    out.push(noProof
      ? t('They have no supporting records yet, so ask what they can still gather.', 'Todavía no tienen pruebas, así que pregunte qué pueden reunir.')
      : t('They report having supporting material, which could help establish what happened.', 'Indican que tienen material de apoyo, lo que podría ayudar a demostrar lo ocurrido.'));
    // Keep to 3-5 sentences: the opening and the evidence line always stay.
    const body = out.length > 5 ? out.slice(0, 4).concat(out[out.length - 1]) : out;
    if(body.length < 3) body.splice(1, 0, answers.filedWithAgency === 'yes'
      ? t('They have already filed with an agency, so get a copy and note its deadlines.', 'Ya presentaron una queja ante una agencia, así que pida una copia y anote los plazos.')
      : t('Nothing suggests an agency filing yet, so there is room to advise them early.', 'No parece haber una queja ante una agencia, así que hay margen para orientarlos a tiempo.'));

    return body.join(' ') + '\n\n' + t('From their note: ', 'De su nota: ') + noteReading(es);
  }
  function noteReading(es){
    const note = (answers.anythingElse || '').trim(), t = (en, sp) => es ? sp : en;
    if(!note) return t('No additional details provided.', 'No agregaron más detalles.');
    const found = NOTE_THEMES.filter(x => x[0].test(note)).slice(0, 2).map(x => es ? x[2] : x[1]);
    const gap = SHORT_GAP.test(note) ? t(' It also points to a short gap between events, which may matter.', ' También señala poco tiempo entre los hechos, lo cual puede ser importante.') : '';
    if(!found.length) return t('Their note does not fit a common pattern, so read it in full below.', 'Su nota no sigue un patrón común, así que léala completa más abajo.') + gap;
    return t('It touches on ', 'Menciona ') + joinList(found.map(f => f[0]), t('and', 'y')) + '.' + gap + t(' Ask ', ' Pregunte ') + found.map(f => f[1]).join(t('; also ', '; además, ')) + '.';
  }

  function submitCaseReview(e){
    const btn = e.currentTarget;
    const resultContent = document.getElementById('crResultContent');
    btn.setAttribute('disabled', 'true');
    btn.textContent = 'Sending...';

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
        resultContent.innerHTML = `
          <h2>Thank you, ${escapeHtml(answers.fullName.split(' ')[0] || '')}. <em>We've got your details.</em></h2>
          <p>Someone from our office will reach out to ${escapeHtml(answers.phone)} or ${escapeHtml(answers.email)} shortly to schedule your free consultation.</p>
          <div class="cr-result-actions">
            <a href="index.html" class="btn btn-navy">Back to Home</a>
          </div>
        `;
      })
      .catch(() => {
        btn.removeAttribute('disabled');
        btn.textContent = 'Request a Consultation';
        const fine = resultContent.querySelector('.fine');
        if(fine) fine.textContent = 'Something went wrong sending your request. Please call us instead at (714) 593-2306.';
      });
  }

  function escapeHtml(str){
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  updateProgress();

})();
