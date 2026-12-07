import { createCollegeBanner } from './banner.js?v=20270416e';
import { createCampus } from './campus.js?v=20270416c';
import { createSeatOverlay } from './seat-overlay.js?v=20270416c';

const API = '/api';
const LS = { token: 'mj_token_v1', journey: 'mj_journey_v3', lang: 'mj_lang_v1', theme: 'mj_theme_v1' };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  ar: {
    login: 'دخول', register: 'حساب جديد', identifier: 'الرقم الجامعي أو البريد', password: 'كلمة المرور',
    studentId: 'الرقم الجامعي', email: 'البريد الإلكتروني', signin: 'دخول', create: 'إنشاء حساب',
    congrats: 'مبروك التخرج،', location: 'الموقع', action: 'الإجراء', route: 'من / إلى',
    seat: 'مقعدك', you: 'أنت هنا', stage: 'المنصة', gate: 'البوابة الشرقية ٣',
    error: 'تعذر تنفيذ الطلب.', loginError: 'بيانات الدخول غير صحيحة.', session: 'انتهت الجلسة.',
  },
  en: {
    login: 'Sign in', register: 'New account', identifier: 'University ID or email', password: 'Password',
    studentId: 'University ID', email: 'Email', signin: 'Sign in', create: 'Create account',
    congrats: 'Congratulations,', location: 'Location', action: 'Action', route: 'From / To',
    seat: 'Your seat', you: 'You are here', stage: 'Stage', gate: 'East Gate 3',
    error: 'Request failed.', loginError: 'Wrong login details.', session: 'Session expired.',
  },
};

const COLLEGE_EN = {
  CCM:'Computing & Mathematics', CEP:'Engineering & Physics', CCH:'Chemistry & Materials',
  CDB:'Design & Built Environment', KBS:'KFUPM Business School',
  CPG:'Petroleum Engineering & Geosciences', CGS:'General Studies'
};

const M = {
  'graduation-status': { ar: { loc: 'أونلاين', act: 'أكّد حضورك', from: 'مبنى التجمع', to: 'البوابة الشرقية ٣' }, en: { loc: 'Online', act: 'Confirm your attendance', from: 'Gathering building', to: 'East Gate 3' } },
  'gown-schedule': { ar: { loc: 'توزيع الزي', act: 'اعرف موعد استلامك', from: 'مبنى التجمع', to: 'البوابة الشرقية ٣' }, en: { loc: 'Gown distribution', act: 'Check your pickup day', from: 'Gathering building', to: 'East Gate 3' } },
  'gown-pickup': { ar: { loc: 'مبنى ٥٤ أو مبنى ٦٨', act: 'استلم زي التخرج', from: 'مبنى ٥٤', to: 'البوابة الشرقية ٣' }, en: { loc: 'Building 54 or 68', act: 'Collect your gown', from: 'Building 54', to: 'East Gate 3' } },
  'invitations': { ar: { loc: 'أونلاين', act: 'شارك دعواتك', from: 'مبنى التجمع', to: 'البوابة الشرقية ٣' }, en: { loc: 'Online', act: 'Share your invitations', from: 'Gathering building', to: 'East Gate 3' } },
  'rehearsal': { ar: { loc: 'الاستاد الرياضي', act: 'احضر البروفة', from: 'مبنى التجمع', to: 'البوابة الشرقية ٣' }, en: { loc: 'Stadium', act: 'Attend the rehearsal', from: 'Gathering building', to: 'East Gate 3' } },
  'parking': { ar: { loc: 'مواقف P54 وP59 وP60', act: 'توجّه إلى مواقف كليتك', from: 'المواقف', to: 'البوابة الشرقية ٣' }, en: { loc: 'Parking P54 · P59 · P60', act: 'Go to your parking', from: 'Parking', to: 'East Gate 3' } },
  'buses': { ar: { loc: 'مواقف الحافلات', act: 'اركب الحافلة إلى الاستاد', from: 'المواقف', to: 'البوابة الشرقية ٣' }, en: { loc: 'Bus stops', act: 'Take the bus to the stadium', from: 'Parking', to: 'East Gate 3' } },
  'gate': { ar: { loc: 'البوابة الشرقية ٣', act: 'ادخل من البوابة الشرقية', from: 'مبنى ٥٤ / ٦٠', to: 'البوابة الشرقية ٣' }, en: { loc: 'East Gate 3', act: 'Enter through East Gate 3', from: 'Building 54 / 60', to: 'East Gate 3' } },
  'seating': { ar: { loc: 'مقعدك في الاستاد', act: 'اجلس في مقعدك', from: 'البوابة الشرقية ٣', to: 'مقعدك' }, en: { loc: 'Your seat in the stadium', act: 'Take your seat', from: 'East Gate 3', to: 'your seat' } },
  'certificate': { ar: { loc: 'المنصة، الطرف الغربي من الملعب', act: 'استلم شهادتك من المنصة', from: 'مقعدك', to: 'المنصة' }, en: { loc: 'The stage, west side of the field', act: 'Collect your certificate', from: 'your seat', to: 'the stage' } },
  'after': { ar: { loc: 'مخرج الخريجين / الخريجات', act: 'اخرج من مخرجك', from: 'المنصة', to: 'المخرج' }, en: { loc: 'Your assigned exit', act: 'Exit through your gate', from: 'Stage', to: 'Your exit' } },
};

const state = {
  token: localStorage.getItem(LS.token) || '',
  journey: readJSON(LS.journey),
  lang: localStorage.getItem(LS.lang) || 'ar',
  theme: localStorage.getItem(LS.theme) || 'light',
  offset: 0,
  banner: null,
  campus: null,
  seat: null,
  syncTimer: null,
  loading: false,
};

const t = () => I[state.lang] || I.ar;
const nowMs = () => Date.now() + state.offset;
function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('on'), 3000);
}
function fmt(iso, withTime = true) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (state.lang === 'ar') {
    return new Intl.DateTimeFormat('ar-EG-u-ca-gregory-nu-arab', {
      weekday: 'short', day: 'numeric', month: 'short',
      ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      timeZone: 'Asia/Riyadh',
    }).format(d);
  }
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone: 'Asia/Riyadh',
  }).format(d);
}

async function api(path, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let res;
  try {
    res = await fetch(API + path, {
      method: options.method || 'GET', headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
    });
  } catch {
    throw new Error(t().error);
  }
  let data = null;
  try { data = await res.json(); } catch {}
  if (res.status === 401) {
    const err = new Error(t().session); err.status = 401; throw err;
  }
  if (!res.ok) {
    const err = new Error(data?.error || t().error); err.code = data?.code; err.extra = data; throw err;
  }
  return data;
}

/* theme / language */
function applyTheme(next) {
  state.theme = next;
  localStorage.setItem(LS.theme, next);
  document.documentElement.dataset.theme = next;
  const bg = next === 'dark' ? '#0A1310' : '#FBF0DB';
  document.documentElement.style.backgroundColor = bg;
  document.body.style.backgroundColor = bg;
  $('#themeBtn').innerHTML = next === 'dark'
    ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.8v2.3M12 18.9v2.3M2.8 12h2.3M18.9 12h2.3M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
}

function applyLang(next) {
  state.lang = next;
  localStorage.setItem(LS.lang, next);
  document.documentElement.lang = next;
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  $$('[data-i18n]').forEach(el => { const key = el.dataset.i18n; if (t()[key]) el.textContent = t()[key]; });
  $('#langBtn').setAttribute('aria-label', next === 'ar' ? 'English' : 'العربية');
  if (state.journey) renderDashboard();
}

/* auth */
function showAuth() {
  $('#collegeBanner').hidden = true;
  $('#authView').hidden = false;
  $('#dashboard').hidden = true;
  $('#hello').hidden = true;
  $('#logoutBtn').hidden = true;
}
function showDash() {
  $('#collegeBanner').hidden = false;
  $('#authView').hidden = true;
  $('#dashboard').hidden = false;
  $('#hello').hidden = false;
  $('#logoutBtn').hidden = false;
}
function finishLogin(token, journey) {
  state.token = token;
  localStorage.setItem(LS.token, token);
  state.journey = journey;
  saveJSON(LS.journey, journey);
  applyClock();
  showDash();
  renderDashboard();
  startSync();
}
function applyClock() {
  if (!state.journey?.server_time) return;
  const ms = new Date(state.journey.server_time).getTime();
  if (Number.isFinite(ms)) state.offset = ms - Date.now();
}
function logout() {
  localStorage.removeItem(LS.token);
  localStorage.removeItem(LS.journey);
  state.token = '';
  state.journey = null;
  clearInterval(state.syncTimer);
  disposeDash();
  showAuth();
}
function disposeDash() {
  state.banner?.dispose(); state.banner = null;
  state.campus?.dispose(); state.campus = null;
  state.seat?.dispose(); state.seat = null;
  $('#collegeBanner').innerHTML = '';
  $('#campusMap').innerHTML = '';
  $('#seatOverlay').innerHTML = '';
  $('#seatOverlay').hidden = true;
}
function startSync() {
  clearInterval(state.syncTimer);
  state.syncTimer = setInterval(async () => {
    if (!state.token || document.hidden) return;
    try {
      const j = state.journey;
      const s = await api(`/sync?v=${j?.version || 0}&station=${j?.station?.order || 0}`);
      if (s.changed) {
        const me = await api('/me');
        state.journey = me.journey;
        saveJSON(LS.journey, state.journey);
        applyClock();
        renderDashboard();
      }
    } catch (e) {
      if (e.status === 401) logout();
    }
  }, 5 * 60 * 1000);
}

/* dashboard */
function renderDashboard() {
  const j = state.journey;
  if (!j) return showAuth();
  const profile = j.profile;
  const station = j.station;
  const lang = state.lang;
  const tt = t();
  const meta = M[station.id]?.[lang] || M[station.id]?.ar || { loc: station.location || '', act: '', from: '', to: '' };

  $('#hello').innerHTML = `${tt.congrats} <b>${esc(profile.name)}</b>`;
  showDash();
  const collegeName = state.lang === 'ar' ? profile.college : (COLLEGE_EN[profile.college_code] || profile.college);
  state.banner?.dispose();
  state.banner = createCollegeBanner($('#collegeBanner'), profile.college_code, { name: collegeName });
  renderStatus(j, meta);
  if (!state.seat) {
    state.seat = createSeatOverlay($('#seatOverlay'), { profile, seatMap: j.seat_map || {}, lang });
  } else {
    state.seat.setLang(lang);
  }
  if (!state.campus) {
    state.campus = createCampus($('#campusMap'), {
      profile, station, lang,
      onZoom: inside => { $('#seatOverlay').hidden = !inside; },
    });
  } else {
    state.campus.setLang(lang);
  }
  $('#zoomIn').onclick = () => state.campus?.zoomIn();
  $('#zoomOut').onclick = () => state.campus?.zoomOut();
}

function renderStatus(j, meta) {
  const station = j.station;
  const start = new Date(station.opens_at).getTime();
  const end = new Date(station.closes_at).getTime();
  const pct = end > start ? Math.min(100, Math.max(0, ((nowMs() - start) / (end - start)) * 100)) : 100;
  $('#opensLabel').textContent = fmt(station.opens_at);
  $('#closesLabel').textContent = fmt(station.closes_at);
  $('#timeFill').style.width = `${pct}%`;
  $('#timeDot').style.insetInlineStart = `${pct}%`;
  $('#locationLabel').textContent = t().location;
  $('#actionLabel').textContent = t().action;
  $('#routeLabel').textContent = t().route;
  $('#locationText').textContent = meta.loc || station.location || '';
  $('#actionText').textContent = meta.act || '';
  $('#routeText').textContent = state.lang === 'ar'
    ? `من ${meta.from} إلى ${meta.to}`
    : `From ${meta.from} to ${meta.to}`;
}

/* events */
$('#themeBtn').addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
$('#langBtn').addEventListener('click', () => applyLang(state.lang === 'ar' ? 'en' : 'ar'));
$('#logoutBtn').addEventListener('click', logout);
$('#tabLogin').addEventListener('click', () => switchAuth(false));
$('#tabRegister').addEventListener('click', () => switchAuth(true));
function switchAuth(register) {
  $('#tabLogin').classList.toggle('on', !register);
  $('#tabRegister').classList.toggle('on', register);
  $('#loginForm').hidden = register;
  $('#registerForm').hidden = !register;
  $('#loginError').classList.remove('on');
  $('#registerError').classList.remove('on');
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const identifier = $('#loginIdentifier').value.trim();
  const password = $('#loginPassword').value;
  const err = $('#loginError');
  err.classList.remove('on');
  if (!identifier || !password) { err.textContent = t().loginError; err.classList.add('on'); return; }
  try {
    const d = await api('/auth/login', { method: 'POST', body: { identifier, password }, auth: false });
    finishLogin(d.token, d.journey);
  } catch (e2) {
    err.textContent = e2.message || t().loginError;
    err.classList.add('on');
  }
});
$('#registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  const student_id = $('#regStudent').value.trim();
  const email = $('#regEmail').value.trim();
  const password = $('#regPassword').value;
  const err = $('#registerError');
  err.classList.remove('on');
  try {
    const d = await api('/auth/register', { method: 'POST', body: { student_id, email, password }, auth: false });
    finishLogin(d.token, d.journey);
  } catch (e2) {
    err.textContent = e2.message || t().error;
    err.classList.add('on');
  }
});

/* boot */
applyTheme(state.theme);
applyLang(state.lang);
if (state.token) {
  if (state.journey) {
    applyClock();
    showDash();
    renderDashboard();
  } else {
    showAuth();
  }
  api('/me').then(d => {
    state.journey = d.journey;
    saveJSON(LS.journey, d.journey);
    applyClock();
    renderDashboard();
    startSync();
  }).catch(e => {
    if (e.status === 401) logout();
    else if (state.journey) { showDash(); renderDashboard(); }
    else showAuth();
  });
} else {
  showAuth();
}

/* keep the one page sized for the viewport */
function resizePage() {
  document.documentElement.style.setProperty('--vh', `${innerHeight * .01}px`);
}
addEventListener('resize', resizePage);
resizePage();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(reg => reg.update?.()).catch(() => {});
}
