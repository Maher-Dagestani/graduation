import { createStadium } from './stadium.js';

const API = '/api';
const LS = {
  token: 'mj_token_v1',
  journey: 'mj_journey_v1',
  version: 'mj_version_v1',
  identifier: 'mj_identifier_v1',
  theme: 'mj_theme_v1',
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  token: localStorage.getItem(LS.token) || '',
  journey: readJSON(LS.journey),
  version: Number(localStorage.getItem(LS.version) || 0),
  view: 'journey',
  stationOverride: null,
  offline: false,
  syncAt: 0,
  scene: null,
};
let heroScene = null;

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function clearSession() {
  localStorage.removeItem(LS.token);
  localStorage.removeItem(LS.journey);
  localStorage.removeItem(LS.version);
  state.token = '';
  state.journey = null;
  state.version = 0;
}
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function arDigits(value) {
  return String(value ?? '').replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}
function formatNumber(value) { return arDigits(value); }
function safeUrl(url) {
  try {
    const u = new URL(url, location.origin);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '#';
  } catch { return '#'; }
}

async function api(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token && options.auth !== false) headers.Authorization = `Bearer ${state.token}`;
  try {
    const response = await fetch(API + path, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      cache: 'no-store',
    });
    let data = null;
    try { data = await response.json(); } catch {}
    if (response.status === 401 && options.auth !== false) {
      const err = new Error(data?.error || 'انتهت الجلسة.');
      err.status = 401;
      throw err;
    }
    if (!response.ok) {
      const err = new Error(data?.error || 'تعذر تنفيذ الطلب.');
      err.status = response.status;
      err.code = data?.code;
      err.extra = data;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function toast(message, type = '') {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast is-on ${type === 'error' ? 'is-error' : ''}`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { el.className = 'toast'; }, 3800);
}

function applyTheme(themeName) {
  document.documentElement.dataset.theme = themeName;
  localStorage.setItem(LS.theme, themeName);
  document.querySelectorAll('meta[name=theme-color]').forEach(meta => {
    meta.setAttribute('content', themeName === 'dark' ? '#0A1310' : '#08483C');
  });
}
function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  if (state.journey) applyBrand(state.journey);
  toast(document.documentElement.dataset.theme === 'dark' ? 'الوضع الليلي' : 'الوضع النهاري');
}

function applyBrand(journey) {
  const brand = journey?.theme?.brand;
  if (!brand) return;
  const mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const palette = mode === 'dark' ? brand.dark : brand;
  if (!palette) return;
  const root = document.documentElement.style;
  const map = { primary: '--primary', accent: '--accent', background: '--bg', background2: '--bg2', text: '--ink', text2: '--ink2' };
  for (const [key, css] of Object.entries(map)) {
    if (palette[key] && /^#[0-9a-f]{6}$/i.test(palette[key])) root.setProperty(css, palette[key]);
  }
}

function categoryFor(journey, phase) {
  return journey?.theme?.categories?.find(c => c.label === phase || c.id === phase)
    || journey?.theme?.categories?.[0]
    || { color: '#08483C', accent: '#BE8C15', font_ar: 'Reem Kufi', font_en: 'Orbitron' };
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */
const boot = $('#boot');
const landing = $('#landing');
const shell = $('#shell');

applyTheme(localStorage.getItem(LS.theme) || 'light');
const isAppPath = location.pathname.startsWith('/app');
const hasToken = !!state.token;

if (hasToken && !isAppPath && location.pathname === '/') {
  location.replace('/app#/journey');
} else if (hasToken) {
  showApp();
  boot.classList.add('is-done');
} else {
  if (isAppPath) history.replaceState(null, '', '/');
  showLanding();
  boot.classList.add('is-done');
}

registerServiceWorker();
setupCommonEvents();
setTimeout(() => boot.classList.add('is-done'), 700);

function showLanding() {
  landing.hidden = false;
  shell.hidden = true;
  document.title = 'مسار ٥٧ — رحلة الخريج إلى المنصة';
  if (!state.token) prefillIdentifier();
  requestAnimationFrame(() => {
    const host = $('#heroStage');
    if (host && !host.dataset.ready) {
      host.dataset.ready = '1';
      heroScene = createStadium(host, { mode: 'hero', auto: true, reduced });
    }
  });
}

function showApp() {
  landing.hidden = true;
  shell.hidden = false;
  applyBrand(state.journey);
  renderShell(state.journey);
  route();
  loadFresh();
  startSync();
}

function prefillIdentifier() {
  const saved = localStorage.getItem(LS.identifier);
  if (saved) $('#loginIdentifier').value = saved;
}

/* ------------------------------------------------------------------ */
/* auth                                                               */
/* ------------------------------------------------------------------ */
function setupAuth() {
  const tabLogin = $('#tabLogin');
  const tabRegister = $('#tabRegister');
  const loginForm = $('#loginForm');
  const registerForm = $('#registerForm');

  const switchTab = register => {
    tabLogin.classList.toggle('is-active', !register);
    tabRegister.classList.toggle('is-active', register);
    tabLogin.setAttribute('aria-selected', String(!register));
    tabRegister.setAttribute('aria-selected', String(register));
    loginForm.hidden = register;
    registerForm.hidden = !register;
    $('#loginError').classList.remove('is-on');
    $('#registerError').classList.remove('is-on');
  };
  tabLogin.addEventListener('click', () => switchTab(false));
  tabRegister.addEventListener('click', () => switchTab(true));
  $('#fillDemoId')?.addEventListener('click', () => {
    $('#regStudent').value = 's201952904';
    $('#regStudent').focus();
  });
  $$('.reveal').forEach(btn => btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.reveal);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.textContent = input.type === 'password' ? 'إظهار' : 'إخفاء';
  }));

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const identifier = $('#loginIdentifier').value.trim();
    const password = $('#loginPassword').value;
    if (!identifier || !password) return showFormError('loginError', 'أدخل البريد أو الرقم الجامعي وكلمة المرور.');
    setLoading($('#loginSubmit'), true);
    try {
      const data = await api('/auth/login', { method: 'POST', body: { identifier, password }, auth: false });
      finishLogin(data, identifier);
    } catch (error) {
      if (error.code === 'ambiguous' && error.extra?.candidates) {
        showCandidates('loginError', error.extra.candidates, async graduateId => {
          setLoading($('#loginSubmit'), true);
          try {
            const data = await api('/auth/login', { method: 'POST', body: { identifier, password, graduate_id: graduateId }, auth: false });
            finishLogin(data, identifier);
          } catch (second) {
            showFormError('loginError', second.message);
          } finally { setLoading($('#loginSubmit'), false); }
        });
      } else {
        showFormError('loginError', error.message || 'تعذر الدخول. تحقق من اتصالك.');
      }
    } finally {
      setLoading($('#loginSubmit'), false);
    }
  });

  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    const student = $('#regStudent').value.trim();
    const email = $('#regEmail').value.trim();
    const password = $('#regPassword').value;
    if (password.length < 8) return showFormError('registerError', 'كلمة المرور ٨ أحرف على الأقل.');
    setLoading($('#registerSubmit'), true);
    try {
      const data = await api('/auth/register', { method: 'POST', body: { student_id: student, email, password }, auth: false });
      finishLogin(data, email);
    } catch (error) {
      if (error.code === 'ambiguous' && error.extra?.candidates) {
        showCandidates('registerError', error.extra.candidates, async graduateId => {
          setLoading($('#registerSubmit'), true);
          try {
            const data = await api('/auth/register', { method: 'POST', body: { student_id: student, email, password, graduate_id: graduateId }, auth: false });
            finishLogin(data, email);
          } catch (second) {
            showFormError('registerError', second.message);
          } finally { setLoading($('#registerSubmit'), false); }
        });
      } else {
        showFormError('registerError', error.message || 'تعذر إنشاء الحساب.');
      }
    } finally {
      setLoading($('#registerSubmit'), false);
    }
  });

  $('#demoBtn').addEventListener('click', async () => {
    const btn = $('#demoBtn');
    btn.disabled = true;
    btn.textContent = 'نفتح رحلة تجريبية…';
    try {
      const data = await api('/auth/demo', { method: 'POST', body: {}, auth: false });
      localStorage.setItem(LS.identifier, 'demo@kfupm.edu.sa');
      finishLogin(data, 'demo@kfupm.edu.sa');
    } catch (error) {
      showFormError('loginError', error.message || 'تعذر فتح العرض التجريبي.');
      btn.disabled = false;
      btn.textContent = 'جرّب العرض التجريبي';
    }
  });
}

function finishLogin(data, identifier = '') {
  if (!data?.token) return showFormError('loginError', 'تعذر بدء الجلسة.');
  localStorage.setItem(LS.token, data.token);
  localStorage.setItem(LS.identifier, identifier || $('#loginIdentifier').value.trim() || 'demo@kfupm.edu.sa');
  state.token = data.token;
  if (data.journey) {
    state.journey = data.journey;
    saveJSON(LS.journey, data.journey);
    localStorage.setItem(LS.version, String(data.journey.version || 0));
  }
  // Enter the app in place: no reload, no second fetch, no blank frame.
  history.replaceState(null, '', '/app#/journey');
  heroScene?.dispose();
  heroScene = null;
  showApp();
  boot.classList.add('is-done');
}

function showFormError(id, message, details = []) {
  const el = document.getElementById(id);
  el.innerHTML = `${esc(message)}${details.length ? `<ul>${details.slice(0, 8).map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}`;
  el.classList.add('is-on');
}
function showCandidates(errorId, candidates, onPick) {
  const el = document.getElementById(errorId);
  el.innerHTML = `<div>هذا الرقم مرتبط بأكثر من سجل. اختر سجلك:</div><div class="candidate-list">${candidates.map((c, i) => `<button type="button" data-candidate="${i}"><b>${esc(c.name)}</b><span>${esc(c.college || '')}${c.degree ? ' · ' + esc(c.degree) : ''}</span></button>`).join('')}</div>`;
  el.classList.add('is-on');
  $$('[data-candidate]', el).forEach(btn => btn.addEventListener('click', () => {
    const candidate = candidates[Number(btn.dataset.candidate)];
    onPick(candidate.graduate_id);
  }));
}
function setLoading(button, loading) {
  if (!button) return;
  button.disabled = loading;
  button.classList.toggle('is-loading', loading);
  const label = $('span', button);
  if (!label) return;
  if (loading) {
    if (!button.dataset.label) button.dataset.label = label.textContent;
    label.textContent = 'لحظة…';
  } else if (button.dataset.label) {
    label.textContent = button.dataset.label;
  }
}

/* ------------------------------------------------------------------ */
/* shell + routing                                                    */
/* ------------------------------------------------------------------ */
function renderShell(journey) {
  if (!journey) return;
  const p = journey.profile;
  $('#topName').textContent = p.name.split(' ').slice(0, 2).join(' ');
  $('#avatar').textContent = p.name.trim().charAt(0);
  const percent = journey.progress?.percent || Math.round((journey.progress.order / journey.progress.total) * 100);
  $('#progressText').textContent = `${arDigits(journey.progress.order)} / ${arDigits(journey.progress.total)}`;
  const arc = $('#progressArc');
  if (arc) arc.style.strokeDashoffset = String(97.4 * (1 - percent / 100));
  $$('.nav a, .mobile-nav a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#/${state.view}`));
}

function parseRoute() {
  const hash = (location.hash || '#/journey').replace(/^#\/?/, '');
  const [name, param] = hash.split('/');
  return { name: name || 'journey', param: param || null };
}

async function route() {
  if (!state.token) return showLanding();
  const { name, param } = parseRoute();
  if (!['journey', 'stadium', 'march', 'station'].includes(name)) return navigate('#/journey');
  state.view = name === 'station' ? 'journey' : name;
  state.stationOverride = name === 'station' ? param : null;
  $$('.nav a, .mobile-nav a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#/${state.view}`));
  closeProfileMenu();
  destroyScene();
  const view = $('#view');
  if (name === 'stadium') {
    renderStadium(view);
    mountScene('seat');
  } else if (name === 'march') {
    renderMarch(view);
    mountScene('march');
  } else {
    await renderJourney(view);
  }
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
}

function navigate(hash) {
  if (location.hash === hash) return route();
  location.hash = hash;
}

function loadFresh() {
  if (!state.journey) {
    $('#viewLoading').hidden = false;
  }
  api('/me').then(data => {
    if (!data?.journey) return;
    const previous = state.journey;
    state.journey = data.journey;
    saveJSON(LS.journey, data.journey);
    localStorage.setItem(LS.version, String(data.journey.version || 0));
    state.offline = false;
    $('#offlineBar').hidden = true;
    renderShell(state.journey);
    applyBrand(state.journey);
    if (!previous || previous.station?.id !== data.journey.station?.id || previous.version !== data.journey.version) {
      if (!previous || previous.station?.id !== data.journey.station?.id) {
        // A new station opened while the app was open.
        if (previous && previous.station?.order !== data.journey.station?.order) {
          toast(`وصلت محطة جديدة: ${data.journey.station.title}`);
        }
      }
      if (!state.stationOverride) route();
    }
    state.syncAt = Date.now();
  }).catch(error => {
    if (error.status === 401) {
      clearSession();
      location.href = '/';
      return;
    }
    state.offline = true;
    $('#offlineBar').hidden = false;
    if (!state.journey) {
      $('#viewLoading').hidden = true;
      $('#view').innerHTML = errorPanel('تعذر تحميل رحلتك', 'تحقق من الاتصال ثم أعد المحاولة.', true);
      bindRetry();
    }
  }).finally(() => {
    $('#viewLoading').hidden = true;
  });
}

function startSync() {
  setInterval(() => sync(true), 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - state.syncAt > 5 * 60 * 1000) sync(false);
  });
  window.addEventListener('online', () => { $('#offlineBar').hidden = true; sync(false); });
  window.addEventListener('offline', () => { $('#offlineBar').hidden = false; });
}

async function sync(notify) {
  if (!state.token) return;
  try {
    const v = state.journey?.version || 0;
    const s = state.journey?.station?.order || 0;
    const data = await api(`/sync?v=${v}&station=${s}`);
    state.syncAt = Date.now();
    state.offline = false;
    $('#offlineBar').hidden = true;
    if (data.changed) {
      const oldStation = state.journey?.station?.id;
      await loadFresh();
      if (notify && oldStation && state.journey?.station?.id !== oldStation) {
        toast('تم تحديث رحلتك بمحطة جديدة.');
      }
    }
  } catch (error) {
    if (error.status === 401) { clearSession(); location.href = '/'; return; }
    state.offline = true;
    $('#offlineBar').hidden = false;
  }
}

/* ------------------------------------------------------------------ */
/* journey                                                            */
/* ------------------------------------------------------------------ */
async function renderJourney(root) {
  const journey = state.journey;
  if (!journey) {
    root.innerHTML = `<div class="view-wrap"><div class="view-loading"><span class="spinner"></span></div></div>`;
    return;
  }
  const station = journey.station;
  const p = journey.profile;
  const cat = categoryFor(journey, station.phase);
  const announcement = journey.announcements?.[0];
  const links = station.links || [];
  const block = station.block || {};
  const blockLabels = { window: 'النافذة', location: 'الموقع', gathering_point: 'التجمع', parking: 'المواقف', pickup: 'الحافلات', stadium_gate: 'البوابة', exit: 'المخرج', dress_code: 'الزي' };
  const blockRows = Object.entries(blockLabels).filter(([key]) => block[key])
    .map(([key, label]) => `<span><b>${label}</b> ${esc(block[key])}</span>`).join('');
  const days = Math.max(0, Math.ceil((new Date(journey.ceremony.at) - Date.now()) / 86400000));
  const deadlineDays = station.deadline ? Math.max(0, Math.ceil((new Date(station.deadline.at) - Date.now()) / 86400000)) : 0;
  root.innerHTML = `
  <div class="view-wrap minimal-view">
    <div class="view-head minimal-head">
      <div>
        <p class="view-eyebrow">${esc(p.college)} · ${esc(arDigits(journey.ceremony.label_date))}</p>
        <h1>${greeting()}، ${esc(p.name.split(' ')[0])}.</h1>
      </div>
    </div>
    ${announcement ? `<div class="announce">${esc(announcement.text)}</div>` : ''}
    <article class="station-card" style="--cat-color:${esc(cat.color)};--cat-accent:${esc(cat.accent)};--station-font:'${esc(cat.font_ar || 'Reem Kufi')}',Tajawal,sans-serif">
      <div class="station-top">
        <span class="phase-pill"><i></i> ${esc(station.phase)}</span>
      </div>
      <h2 class="station-title">${esc(station.title)}</h2>
      <ol class="steps" data-steps>
        ${station.steps.map((step, i) => `<li class="step ${i === 0 ? 'is-on' : ''}"><span class="step-index">${arDigits(i + 1)}</span><p>${esc(step)}</p></li>`).join('')}
      </ol>
      ${station.steps.length > 1 ? `<div class="step-nav"><button type="button" data-step-prev aria-label="الخطوة السابقة" disabled>→</button><span data-step-count>${arDigits(1)} / ${arDigits(station.steps.length)}</span><button type="button" data-step-next aria-label="الخطوة التالية">←</button></div>` : ''}
      ${station.bring?.length ? `<p class="need-line"><span>اصطحب</span>${station.bring.map(item => `<i>${esc(item)}</i>`).join('')}</p>` : ''}
      ${blockRows ? `<div class="block-line">${blockRows}</div>` : ''}
      ${station.deadline ? `<div class="deadline-card ${station.deadline.passed ? 'is-passed' : ''}">
        <div class="deadline-copy"><b>${esc(station.deadline.label)}</b><span class="deadline-date">${esc(arDigits(station.deadline.label_date))}</span></div>
        <span class="deadline-days">${station.deadline.passed ? 'انتهى' : (deadlineDays ? `باقي <b>${arDigits(deadlineDays)}</b> يوم` : 'اليوم')}</span>
      </div>` : ''}
      ${links.length ? `<div class="station-actions">${links.map(link => `<a class="btn btn-soft" href="${esc(safeUrl(link.url))}" target="_blank" rel="noopener">${esc(link.label)}</a>`).join('')}</div>` : ''}
    </article>
    <div class="day-strip">
      <div><small>مقعدك</small><b>${esc(p.seat.zone)} · ${arDigits(p.seat.row)}-${arDigits(p.seat.number)}</b></div>
      <div><small>البوابة</small><b>${esc(p.gate)}</b></div>
      <div><small>للحفل</small><b>${arDigits(days)} يوم</b></div>
    </div>
    <p class="muted-line">${esc(p.exit)} · ${esc(arDigits(journey.ceremony.time))}</p>
  </div>`;
  updateCountdowns();
  bindSteps(root);
}

function bindSteps(root) {
  const steps = $$('[data-steps] .step', root);
  if (steps.length < 2) return;
  let index = 0;
  const prev = $('[data-step-prev]', root);
  const next = $('[data-step-next]', root);
  const count = $('[data-step-count]', root);
  const update = () => {
    steps.forEach((step, i) => step.classList.toggle('is-on', i === index));
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === steps.length - 1;
    if (count) count.textContent = `${arDigits(index + 1)} / ${arDigits(steps.length)}`;
  };
  prev?.addEventListener('click', () => { if (index > 0) { index--; update(); } });
  next?.addEventListener('click', () => { if (index < steps.length - 1) { index++; update(); } });
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Riyadh' }).format(new Date()));
  if (h < 12) return 'صباح الخير';
  if (h < 17) return 'طاب يومك';
  return 'مساء الخير';
}
function prevStation(journey, station) {
  return journey.timeline?.find(s => s.order === station.order - 1) || null;
}
function nextStation(journey, station) {
  return journey.timeline?.find(s => s.order === station.order + 1) || null;
}
function timerHTML() {
  return ['DAYS', 'HRS', 'MIN', 'SEC'].map((d, i) => `<span><b data-cd="${i}">٠٠</b><small>${['أيام', 'ساعات', 'دقائق', 'ثواني'][i]}</small></span>`).join('');
}
function blockHTML(station) {
  const block = station.block;
  if (!block) return '';
  const labels = {
    window: 'النافذة الزمنية',
    location: 'الموقع',
    gathering_point: 'نقطة التجمع',
    parking: 'المواقف',
    pickup: 'الحافلات',
    stadium_gate: 'البوابة',
    exit: 'المخرج',
    dress_code: 'الزي',
  };
  const rows = [];
  for (const [key, label] of Object.entries(labels)) {
    if (block[key]) rows.push(`<div><b>${label}:</b> ${esc(block[key])}</div>`);
  }
  if (block.not_allowed?.length) rows.push(`<div class="deny"><b>غير مسموح:</b> ${block.not_allowed.map(esc).join(' · ')}</div>`);
  if (block.notes) rows.push(`<div>${esc(block.notes)}</div>`);
  if (!rows.length) return '';
  return `<div class="info-panel" style="margin-bottom:22px">
    <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.1 7-11a7 7 0 1 0-14 0c0 5.9 7 11 7 11Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg> ${esc(station.block_gender === 'أنثى' ? 'تفاصيل الخريجات' : 'تفاصيل الخريجين')}</h3>
    <div class="block-list">${rows.join('')}</div>
  </div>`;
}
function timelineHTML(journey, viewingId) {
  let lastPhase = '';
  return `<ol class="timeline">${journey.timeline.map(s => {
    const phase = s.phase !== lastPhase ? `<div class="tl-phase">${esc(s.phase)}</div>` : '';
    lastPhase = s.phase;
    const cls = s.order < journey.progress.order ? 'done' : s.order === journey.progress.order ? 'current' : 'upcoming';
    return `${phase}<li class="${cls} ${s.id === viewingId ? 'is-viewing' : ''}"><button type="button" data-station="${esc(s.id)}" aria-current="${s.id === viewingId ? 'true' : 'false'}"><span class="tl-dot"></span><span class="tl-copy"><b>${esc(s.title)}</b><small>${s.state === 'done' ? 'اكتملت' : s.state === 'current' ? 'محطتك الآن' : 'لاحقًا'} · ${esc(arDigits(s.opens_at.slice(8, 10) + '/' + s.opens_at.slice(5, 7)))}</small></span></button></li>`;
  }).join('')}</ol>`;
}

function bindJourneyEvents(root) {
  $$('[data-station]', root).forEach(btn => btn.addEventListener('click', () => navigate(`#/station/${btn.dataset.station}`)));
  $$('[data-back-today]', root).forEach(btn => btn.addEventListener('click', () => navigate('#/journey')));
  $$('[data-source-open]', root).forEach(btn => btn.addEventListener('click', () => openSources(btn.dataset.sourceOpen)));
}

/* ------------------------------------------------------------------ */
/* stadium + march                                                    */
/* ------------------------------------------------------------------ */
function renderStadium(root) {
  const journey = state.journey;
  const p = journey.profile;
  root.innerHTML = `
  <div class="view-wrap minimal-view wide">
    <div class="view-head minimal-head">
      <div><p class="view-eyebrow">الجلوس</p><h1>مقعدك</h1></div>
      <button class="icon-btn" type="button" data-source-open="seating">المخطط</button>
    </div>
    <div class="map-card minimal-map">
      <div id="mapStage" class="stage-3d" aria-label="موقع مقعدك وطريقك إلى المنصة"></div>
      <div class="map-toolbar">
        <div class="segmented" role="group" aria-label="طريقة العرض">
          <button type="button" class="is-active" data-map-mode="seat">مقعدي</button>
          <button type="button" data-map-mode="stage">المنصة</button>
          <button type="button" data-map-mode="march">المسيرة</button>
        </div>
        <div class="map-tools"><button class="icon-btn" type="button" data-map-reset aria-label="إعادة ضبط">↺</button></div>
      </div>
      <div class="map-caption"><span>اسحب للتدوير</span></div>
    </div>
    <div class="map-strip">
      <div><small>المنطقة</small><b>${esc(p.seat.zone)}</b></div>
      <div><small>الصف</small><b>${arDigits(p.seat.row)}</b></div>
      <div><small>المقعد</small><b>${arDigits(p.seat.number)}</b></div>
      <div><small>البوابة</small><b>${esc(p.gate)}</b></div>
      <div><small>المخرج</small><b>${esc(p.exit)}</b></div>
    </div>
    <p class="route-line" id="routeLine">${routeLine('seat', p)}</p>
  </div>`;
  bindStadiumEvents(root);
}

function routeLine(mode, p) {
  if (mode === 'stage') return 'عند دور كليتك، اتبع المسار إلى المنصة.';
  if (mode === 'march') return 'مسار المسيرة حول الملعب.';
  return `من ${p.gate} إلى مقعدك.`;
}

function routeCardHTML(mode) {
  if (mode === 'stage') {
    return `<h3>طريقك إلى المنصة</h3><ol class="route-steps">
      <li><i>١</i><span><b>انتظر دور كليتك.</b> يجلس الجميع في مناطقهم حتى ينادى على الكلية.</span></li>
      <li><i>٢</i><span><b>اتجه إلى الممر الشرقي.</b> اخرج من صفك إلى الممر ثم إلى محيط الملعب.</span></li>
      <li><i>٣</i><span><b>سِر مع الصف.</b> المسار يلتف حول الملعب باتجاه المنصة في الطرف الغربي.</span></li>
      <li><i>٤</i><span><b>استلم شهادتك.</b> اصعد إلى المنصة ثم عد إلى مقعدك عبر نفس المسار.</span></li>
    </ol><p class="route-note">الوقت المتوقع للمسار داخل الاستاد: ٨–١٢ دقيقة.</p>`;
  }
  if (mode === 'march') {
    return `<h3>المسيرة حول الملعب</h3><ol class="route-steps">
      <li><i>١</i><span><b>نقطة البداية:</b> الركن الجنوبي الشرقي، بعد البوابة الشرقية.</span></li>
      <li><i>٢</i><span><b>شمالًا:</b> على الجهة الشرقية من الملعب.</span></li>
      <li><i>٣</i><span><b>غربًا:</b> عبر الجهة الشمالية وبوابة المسيرة.</span></li>
      <li><i>٤</i><span><b>جنوبًا:</b> عبر المنصة لاستلام الشهادة.</span></li>
      <li><i>٥</i><span><b>الخروج:</b> شرقًا على الجهة الجنوبية حتى بوابة الخروج.</span></li>
    </ol>`;
  }
  return `<h3>من البوابة إلى مقعدك</h3><ol class="route-steps">
    <li><i>١</i><span><b>${esc(state.journey.profile.gathering.label)}:</b> ${esc(state.journey.profile.gathering.note)} قبل الساعة ٥:٠٠ مساءً.</span></li>
    <li><i>٢</i><span><b>${esc(state.journey.profile.gate)}:</b> دخول الخريجين والخريجات من الجهة الشرقية.</span></li>
    <li><i>٣</i><span><b>منطقتك ${esc(state.journey.profile.seat.zone)}:</b> توجه إلى صف ${arDigits(state.journey.profile.seat.row)} ومقعد ${arDigits(state.journey.profile.seat.number)}.</span></li>
    <li><i>٤</i><span><b>بعد الحفل:</b> ${esc(state.journey.profile.exit)}.</span></li>
  </ol><p class="route-note">نقطة التجمع تظهر حسب الجنس في بيانات الدفعة. المقاعد مُسندة مسبقًا ولا يمكن تغييرها.</p>`;
}
function bindStadiumEvents(root) {
  $$('[data-map-mode]', root).forEach(btn => btn.addEventListener('click', () => {
    $$('[data-map-mode]', root).forEach(b => b.classList.toggle('is-active', b === btn));
    const mode = btn.dataset.mapMode;
    state.scene?.setMode(mode);
    const line = $('#routeLine');
    if (line) line.textContent = routeLine(mode, state.journey.profile);
  }));
  $('[data-map-reset]', root)?.addEventListener('click', () => state.scene?.reset());
  $$('[data-source-open]', root).forEach(btn => btn.addEventListener('click', () => openSources(btn.dataset.sourceOpen)));
}
function mountScene(mode) {
  requestAnimationFrame(() => {
    const host = $('#mapStage');
    if (!host) return;
    state.scene = createStadium(host, { mode, journey: state.journey, auto: false, reduced });
  });
}
function destroyScene() {
  if (state.scene) {
    state.scene.dispose();
    state.scene = null;
  }
}

function renderMarch(root) {
  const journey = state.journey;
  const p = journey.profile;
  const march = p.march;
  root.innerHTML = `
  <div class="view-wrap minimal-view wide">
    <div class="view-head minimal-head">
      <div><p class="view-eyebrow">الاصطفاف</p><h1>المسيرة</h1></div>
      <button class="icon-btn" type="button" data-source-open="${p.gender === 'أنثى' ? 'female' : 'male'}">المخطط</button>
    </div>
    <div class="map-card minimal-map">
      <div id="mapStage" class="stage-3d" aria-label="مسار المسيرة"></div>
      <div class="map-toolbar">
        <div class="segmented"><button type="button" class="is-active">المسار</button></div>
        <div class="map-tools"><button class="icon-btn" type="button" data-map-reset aria-label="إعادة ضبط">↺</button></div>
      </div>
      <div class="map-caption"><span>اسحب للتدوير</span></div>
    </div>
    <div class="march-line"><b>${arDigits(march.position)}</b><span>من ${arDigits(march.of)}</span></div>
    <p class="march-neighbors"><span>قبلك: ${esc(march.before?.college || '—')}</span><strong>${esc(p.college)}</strong><span>بعدك: ${esc(march.after?.college || '—')}</span></p>
  </div>`;
  $('[data-map-reset]', root)?.addEventListener('click', () => state.scene?.reset());
  $$('[data-source-open]', root).forEach(btn => btn.addEventListener('click', () => openSources(btn.dataset.sourceOpen)));
}

/* ------------------------------------------------------------------ */
/* profile                                                            */
/* ------------------------------------------------------------------ */
function renderProfile(root) {
  const journey = state.journey;
  const p = journey.profile;
  root.innerHTML = `
  <div class="view-wrap minimal-view">
    <div class="view-head minimal-head"><div><p class="view-eyebrow">حسابي</p><h1>ملفي</h1></div></div>
    <div class="profile-card">
      <div class="profile-hero">
        <div class="avatar-lg">${esc(p.name.charAt(0))}</div>
        <div><h2>${esc(p.name)}</h2><p>${esc(p.college)}</p></div>
      </div>
      <div class="data-grid">
        <div class="data-item"><small>الرقم الجامعي</small><b>${esc(p.student_id)}</b></div>
        <div class="data-item"><small>البريد</small><b>${esc(journey.account.email)}</b></div>
        <div class="data-item"><small>المقعد</small><b>${esc(p.seat.zone)} · ${arDigits(p.seat.row)}-${arDigits(p.seat.number)}</b></div>
        <div class="data-item"><small>البوابة</small><b>${esc(p.gate)}</b></div>
        <div class="data-item"><small>المخرج</small><b>${esc(p.exit)}</b></div>
        <div class="data-item"><small>البروفة</small><b>${esc(arDigits(journey.ceremony.rehearsal_label))}</b></div>
        <div class="data-item"><small>الحفل</small><b>${esc(arDigits(journey.ceremony.label_date))}</b></div>
        <div class="data-item"><small>الزي</small><b>${esc(arDigits(p.gown_pickup_label))}</b><span>${esc(p.gown_pickup_location)}</span></div>
      </div>
      <div class="logout-row"><button class="link" type="button" id="logoutBtn2" style="color:var(--danger)">تسجيل الخروج</button></div>
    </div>
  </div>`;
  $('#logoutBtn2').addEventListener('click', logout);
}

/* ------------------------------------------------------------------ */
/* sources                                                            */
/* ------------------------------------------------------------------ */
const SOURCES = [
  { id: 'seating', label: 'مخطط الجلوس', src: '/static/img/sources/seating-plan.png', caption: 'مخطط تجليس الخريجين والخريجات على أرض الملعب (V5) من دليل المسار التقني. الأبعاد تقريبية داخل التطبيق.' },
  { id: 'gates', label: 'البوابات والمخارج', src: '/static/img/sources/gates-map.png', caption: 'خريطة بوابات الاستاد ومخارجه والمواقف القريبة — الاستاد الرياضي، المبنى 36.' },
  { id: 'march', label: 'مسار المسيرة', src: '/static/img/sources/march-route.jpg', caption: 'مسار المسيرة من نقطة التجمع في الركن الجنوبي الشرقي، حول الملعب، إلى المنصة ثم بوابة الخروج.' },
  { id: 'male', label: 'اصطفاف الخريجين', src: '/static/img/sources/lineup-male.jpg', caption: 'ترتيب اصطفاف الخريجين حسب الكليات، من الأكبر عددًا إلى الأصغر.' },
  { id: 'female', label: 'اصطفاف الخريجات', src: '/static/img/sources/lineup-female.jpg', caption: 'ترتيب اصطفاف الخريجات (بكالوريوس ودراسات عليا) حسب الكليات.' },
  { id: 'night', label: 'ليلة الحفل', src: '/static/img/sources/stadium-night.png', caption: 'صورة الاستاد ليلة حفل الدفعة 55 — للتوضيح البصري فقط.' },
  { id: 'buses', label: 'خطة الحافلات', src: '/static/img/sources/buses-plan.png', caption: 'خطة النقل والحافلات ليوم الحفل (الدفعة 56) — للاسترشاد.' },
];

function openSources(active = 'seating') {
  const dialog = $('#modal');
  const item = SOURCES.find(s => s.id === active) || SOURCES[0];
  $('#modalEyebrow').textContent = 'المصادر الرسمية';
  $('#modalTitle').textContent = 'المخططات';
  $('#modalBody').innerHTML = `<div class="sources-tabs">${SOURCES.map(s => `<button type="button" class="${s.id === item.id ? 'is-active' : ''}" data-source-tab="${s.id}">${esc(s.label)}</button>`).join('')}</div>
    <img class="source-image" src="${esc(item.src)}" alt="${esc(item.label)}" data-source-img>`;
  $$('[data-source-tab]', $('#modalBody')).forEach(btn => btn.addEventListener('click', () => {
    const s = SOURCES.find(x => x.id === btn.dataset.sourceTab);
    if (!s) return;
    $$('[data-source-tab]', $('#modalBody')).forEach(b => b.classList.toggle('is-active', b === btn));
    $('[data-source-img]', $('#modalBody')).src = s.src;
  }));
  if (!dialog.open) dialog.showModal();
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const dialog = $('#modal');
  if (dialog.open) dialog.close();
  document.body.style.overflow = '';
}

/* ------------------------------------------------------------------ */
/* countdowns                                                         */
/* ------------------------------------------------------------------ */
function updateCountdowns() {
  $$('[data-countdown]').forEach(el => {
    const target = new Date(el.dataset.countdown).getTime();
    if (!Number.isFinite(target)) return;
    let diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    const values = [d, h, m, s];
    $$('[data-cd]', el).forEach((node, i) => {
      const text = String(values[i]).padStart(2, '0');
      if (node.textContent !== arDigits(text)) node.textContent = arDigits(text);
    });
    if (el.dataset.passed === '1') el.classList.add('is-passed');
  });
}
setInterval(updateCountdowns, 1000);

/* ------------------------------------------------------------------ */
/* common events                                                      */
/* ------------------------------------------------------------------ */
function setupCommonEvents() {
  setupAuth();
  $$('#themeBtnLanding, #themeBtn').forEach(btn => btn.addEventListener('click', toggleTheme));
  $$('#sourceBtnLanding, #sourceBtnLanding2').forEach(btn => btn.addEventListener('click', () => openSources('seating')));
  $('#modalClose').addEventListener('click', closeModal);
  $('#modal').addEventListener('close', () => { document.body.style.overflow = ''; });
  $('#modal').addEventListener('click', event => {
    if (event.target === $('#modal')) closeModal();
  });
  window.addEventListener('hashchange', () => {
    if (!state.token) return showLanding();
    route();
  });
  const profileChip = $('#profileChip');
  profileChip?.addEventListener('click', e => {
    e.stopPropagation();
    const menu = $('#profileMenu');
    menu.hidden = !menu.hidden;
    profileChip.setAttribute('aria-expanded', String(!menu.hidden));
  });
  $('#logoutBtn')?.addEventListener('click', logout);
  document.addEventListener('click', e => {
    if (!e.target.closest('#profileMenu') && !e.target.closest('#profileChip')) closeProfileMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeProfileMenu(); if ($('#modal').open) closeModal(); }
  });
}
function closeProfileMenu() {
  const menu = $('#profileMenu');
  if (menu) menu.hidden = true;
  $('#profileChip')?.setAttribute('aria-expanded', 'false');
}
function logout() {
  clearSession();
  location.href = '/';
}
function errorPanel(title, body, retry) {
  return `<div class="error-panel"><b>${esc(title)}</b><p>${esc(body)}</p>${retry ? '<button class="btn btn-primary" type="button" data-retry>أعد المحاولة</button>' : ''}</div>`;
}
function bindRetry() {
  $('[data-retry]')?.addEventListener('click', () => { $('#viewLoading').hidden = false; loadFresh(); });
}
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== '127.0.0.1') return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
