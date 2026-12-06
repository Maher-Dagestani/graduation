const TOKEN_KEY = 'mj_admin_token';
const state = {
  token: sessionStorage.getItem(TOKEN_KEY) || '',
  snap: null,
  section: 'overview',
  gradPage: 0,
  gradSearch: '',
  gradCollege: '',
  editingIndex: null,
  stationId: null,
  stationDirty: false,
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ar = v => String(v ?? '').replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

async function api(path, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch('/api' + path, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (res.status === 401) {
    logout(true);
    throw new Error('انتهت جلسة الإدارة.');
  }
  if (!res.ok) {
    const err = new Error(data?.error || 'تعذر تنفيذ الطلب.');
    err.details = data?.details || [];
    throw err;
  }
  return data;
}

function toast(message, type = '') {
  const el = $('#adminToast');
  el.textContent = message;
  el.className = `toast is-on ${type === 'error' ? 'is-error' : ''}`;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.className = 'toast'; }, 3500);
}

function setDirty(dirty = true) {
  const el = $('#saveState');
  el.textContent = dirty ? 'تغييرات غير محفوظة' : 'كل شيء محفوظ';
  el.classList.toggle('is-dirty', dirty);
}

/* ------------------------------------------------------------------ */
/* boot / auth                                                        */
/* ------------------------------------------------------------------ */
async function boot() {
  if (!state.token) {
    showLogin();
    $('#adminBoot').classList.add('is-done');
    return;
  }
  try {
    await loadSnapshot();
    showShell();
  } catch {
    showLogin();
  } finally {
    $('#adminBoot').classList.add('is-done');
  }
}

function showLogin() {
  state.token = '';
  sessionStorage.removeItem(TOKEN_KEY);
  $('#adminLogin').hidden = false;
  $('#adminShell').hidden = true;
}

function showShell() {
  $('#adminLogin').hidden = true;
  $('#adminShell').hidden = false;
  renderNav();
  renderSection(state.section);
}

$('#adminLoginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const password = $('#adminPassword').value;
  const btn = $('#adminLoginBtn');
  btn.disabled = true;
  $('#adminLoginError').classList.remove('is-on');
  try {
    const data = await api('/admin/login', { method: 'POST', body: { password } });
    state.token = data.token;
    sessionStorage.setItem(TOKEN_KEY, data.token);
    await loadSnapshot();
    showShell();
    toast('مرحبًا بك في لوحة الإدارة');
  } catch (error) {
    $('#adminLoginError').textContent = error.message;
    $('#adminLoginError').classList.add('is-on');
  } finally {
    btn.disabled = false;
  }
});

$('#adminLogout').addEventListener('click', () => logout());
function logout(silent = false) {
  state.token = '';
  sessionStorage.removeItem(TOKEN_KEY);
  state.snap = null;
  if (!silent) location.reload();
}

async function loadSnapshot() {
  const data = await api('/admin/snapshot');
  state.snap = data;
  if (state.snap.stations?.stations?.length && !state.stationId) {
    state.stationId = state.snap.stations.stations[0].id;
  }
  setDirty(false);
}

/* ------------------------------------------------------------------ */
/* navigation                                                         */
/* ------------------------------------------------------------------ */
const SECTIONS = {
  overview: ['نظرة عامة', 'نظرة عامة'],
  graduates: ['الخريجون', 'إدارة سجلات الخريجين'],
  stations: ['المحطات', 'المحطات الإحدى عشرة'],
  theme: ['الهوية', 'ألوان وخطوط الفئات'],
  announcements: ['الإعلانات', 'رسائل تظهر داخل الرحلة'],
  backups: ['النسخ الاحتياطي', 'سجل الحفظ والاستعادة'],
};

function renderNav() {
  $$('.admin-nav button').forEach(btn => btn.classList.toggle('is-active', btn.dataset.section === state.section));
  const [title, crumb] = SECTIONS[state.section];
  $('#adminTitle').textContent = title;
  $('#adminBreadcrumb').textContent = crumb;
  $('#adminVersion').textContent = 'v' + ar(state.snap?.version || 1);
  $('#navGradCount').textContent = state.snap ? ar(state.snap.stats.graduates) : '';
}

$$('.admin-nav button').forEach(btn => btn.addEventListener('click', () => {
  state.section = btn.dataset.section;
  state.editingIndex = null;
  state.stationDirty = false;
  renderNav();
  renderSection(state.section);
}));

$('#refreshBtn').addEventListener('click', async () => {
  try {
    await loadSnapshot();
    renderNav();
    renderSection(state.section);
    toast('تم تحديث البيانات من الخادم');
  } catch (error) { toast(error.message, 'error'); }
});

function renderSection(section) {
  const view = $('#adminView');
  if (!state.snap) { view.innerHTML = '<div class="empty-inline">جارٍ التحميل…</div>'; return; }
  if (section === 'overview') renderOverview(view);
  else if (section === 'graduates') renderGraduates(view);
  else if (section === 'stations') renderStations(view);
  else if (section === 'theme') renderTheme(view);
  else if (section === 'announcements') renderAnnouncements(view);
  else if (section === 'backups') renderBackups(view);
}

/* ------------------------------------------------------------------ */
/* overview                                                           */
/* ------------------------------------------------------------------ */
function renderOverview(view) {
  const s = state.snap;
  const ceremony = s.stats.ceremony || {};
  const rehearsal = s.stats.rehearsal || {};
  view.innerHTML = `
  <div class="stat-grid">
    <div class="stat-card accent"><small>الخريجون</small><b>${ar(s.stats.graduates)}</b><span>${ar(s.stats.accounts)} حساب مسجّل</span></div>
    <div class="stat-card"><small>المحطات</small><b>${ar(s.stats.stations)}</b><span>${esc(s.stations?.stations?.[0]?.phase || '')} → ما بعد الحفل</span></div>
    <div class="stat-card"><small>النسخ الاحتياطية</small><b>${ar(s.stats.backups)}</b><span>آخر نسخة قبل كل حفظ</span></div>
    <div class="stat-card"><small>إصدار البيانات</small><b>v${ar(s.version)}</b><span>${esc(s.server_time?.slice(0, 16).replace('T', ' · '))}</span></div>
  </div>
  <div class="admin-grid">
    <div class="admin-card">
      <h2>يوم الحفل <span>من ملف المحطات</span></h2>
      <div class="mini-list">
        <div class="mini-row"><b>الحفل</b><span>${esc(ceremony.date || '—')} · ${esc(ceremony.start || '')}</span></div>
        <div class="mini-row"><b>البروفة</b><span>${esc(rehearsal.date || '—')} · ${esc(rehearsal.start || '')}–${esc(rehearsal.end || '')}</span></div>
        <div class="mini-row"><b>المكان</b><span>${esc(ceremony.venue || '—')}</span></div>
        <div class="mini-row"><b>الرابط العام</b><span>/app</span></div>
      </div>
      <div class="quick-grid">
        <button type="button" data-goto="stations"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5m0 5h8m-8 4h8m-8 4h8M16 5v14" fill="none" stroke="currentColor" stroke-width="1.6"/></svg> تعديل المحطات</button>
        <button type="button" data-goto="graduates"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 20c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg> إدارة الخريجين</button>
        <button type="button" data-goto="theme"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5v17" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".5"/></svg> ألوان الفئات</button>
        <button type="button" data-open-site><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg> معاينة الموقع</button>
      </div>
    </div>
    <div class="admin-card">
      <h2>آخر النسخ <span>تلقائي</span></h2>
      ${(s.backups || []).length ? `<div class="mini-list">${s.backups.slice(0, 6).map(b => `<div class="mini-row"><b>${esc((b.files || []).map(f => f.name.replace('.json', '')).join(' · '))}</b><span>${esc(b.id.slice(0, 15).replace('T', ' '))}</span></div>`).join('')}</div>` : '<p class="muted">لا توجد نسخ بعد. أول حفظ سينشئ نسخة تلقائية.</p>'}
    </div>
  </div>`;
  $$('[data-goto]', view).forEach(btn => btn.addEventListener('click', () => {
    state.section = btn.dataset.goto;
    state.stationDirty = false;
    renderNav(); renderSection(state.section);
  }));
  $('[data-open-site]', view)?.addEventListener('click', () => window.open('/app', '_blank'));
}

/* ------------------------------------------------------------------ */
/* graduates                                                          */
/* ------------------------------------------------------------------ */
function renderGraduates(view) {
  const grads = state.snap.graduates;
  const colleges = [...new Set(grads.map(g => g.college))];
  const query = state.gradSearch.trim();
  const filtered = grads.filter(g =>
    (!state.gradCollege || g.college === state.gradCollege) &&
    (!query || `${g.name} ${g.student_id} ${g.graduate_id} ${g.seat_zone}`.includes(query))
  );
  const perPage = 18;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  if (state.gradPage >= pages) state.gradPage = 0;
  const rows = filtered.slice(state.gradPage * perPage, state.gradPage * perPage + perPage);
  view.innerHTML = `
  <div class="toolbar">
    <label class="field"><span>بحث</span><input id="gradSearch" placeholder="الاسم، الرقم الجامعي، المقعد…" value="${esc(state.gradSearch)}"></label>
    <label class="field"><span>الكلية</span><select id="gradCollege"><option value="">كل الكليات</option>${colleges.map(c => `<option value="${esc(c)}" ${c === state.gradCollege ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <button class="btn btn-primary btn-sm" id="addGrad" type="button">+ إضافة خريج</button>
  </div>
  <div class="table-wrap">
    <table class="admin-table">
      <thead><tr><th>الخريج</th><th>الكلية</th><th>الدرجة</th><th>المقعد</th><th>الدعوات</th><th></th></tr></thead>
      <tbody>${rows.map(g => {
        const i = grads.indexOf(g);
        return `<tr>
          <td><span class="td-name">${esc(g.name)}</span><span class="td-sub">${esc(g.student_id)} · ${esc(g.graduate_id)}</span></td>
          <td>${esc(g.college)}<span class="td-sub">${esc(g.college_code)}</span></td>
          <td><span class="pill">${esc(g.degree)}</span></td>
          <td class="td-seat">${esc(g.seat_zone)} / ${esc(g.seat_row)}-${esc(g.seat_number)}</td>
          <td>${ar(g.guest_tickets)}</td>
          <td><div class="row-actions">
            <button type="button" data-edit="${i}" aria-label="تعديل ${esc(g.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m13 7 4 4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button>
            <button type="button" class="danger" data-del="${i}" aria-label="حذف ${esc(g.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2m-8 0 1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
          </div></td>
        </tr>`;
      }).join('') || '<tr><td colspan="6"><div class="empty-inline">لا توجد نتائج مطابقة.</div></td></tr>'}</tbody>
    </table>
  </div>
  <div class="pager"><span>${ar(filtered.length)} سجل · صفحة ${ar(state.gradPage + 1)} من ${ar(pages)}</span><div><button type="button" id="prevPage" ${state.gradPage === 0 ? 'disabled' : ''}>السابق</button> <button type="button" id="nextPage" ${state.gradPage >= pages - 1 ? 'disabled' : ''}>التالي</button></div></div>`;

  $('#gradSearch').addEventListener('input', e => { state.gradSearch = e.target.value; state.gradPage = 0; renderSection('graduates'); });
  $('#gradCollege').addEventListener('change', e => { state.gradCollege = e.target.value; state.gradPage = 0; renderSection('graduates'); });
  $('#addGrad').addEventListener('click', addGraduate);
  $('#prevPage')?.addEventListener('click', () => { state.gradPage--; renderSection('graduates'); });
  $('#nextPage')?.addEventListener('click', () => { state.gradPage++; renderSection('graduates'); });
  $$('[data-edit]', view).forEach(btn => btn.addEventListener('click', () => editGraduate(Number(btn.dataset.edit))));
  $$('[data-del]', view).forEach(btn => btn.addEventListener('click', () => deleteGraduate(Number(btn.dataset.del))));
}

const GRAD_FIELDS = [
  ['name', 'الاسم', 'text'], ['student_id', 'الرقم الجامعي', 'text'],
  ['graduate_id', 'معرّف الخريج', 'text'], ['college_code', 'رمز الكلية', 'text'],
  ['college', 'الكلية', 'text'], ['degree', 'الدرجة', 'select', ['بكالوريوس', 'ماجستير', 'دكتوراه']],
  ['gender', 'الجنس', 'select', ['ذكر', 'أنثى']], ['major', 'التخصص', 'text'],
  ['march_group', 'مجموعة المسيرة', 'text'], ['college_order_in_march', 'ترتيب الكلية', 'number'],
  ['seat_zone', 'منطقة المقعد', 'text'], ['seat_row', 'الصف', 'number'],
  ['seat_number', 'رقم المقعد', 'number'], ['guest_tickets', 'عدد الدعوات', 'number'],
  ['gown_pickup_date', 'تاريخ استلام الزي', 'date'], ['gown_pickup_location', 'موقع استلام الزي', 'text'],
  ['rehearsal_date', 'تاريخ البروفة', 'date'], ['ceremony_date', 'تاريخ الحفل', 'date'],
  ['stadium_gate', 'البوابة', 'select'], ['stadium_exit', 'المخرج', 'select'],
];

function fieldHTML([name, label, type, options], value) {
  if (type === 'select') {
    return `<label class="field"><span>${esc(label)}</span><select name="${name}">${options.map(o => `<option value="${esc(o)}" ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  }
  return `<label class="field"><span>${esc(label)}</span><input name="${name}" type="${type}" value="${esc(value ?? '')}"></label>`;
}

function openGradDialog(index) {
  const grads = state.snap.graduates;
  const gradsMeta = state.snap.stations.meta;
  const gateOptions = (gradsMeta.stadium_gates || []).map(g => `${g.name} (${g.id})`);
  const exitOptions = gradsMeta.stadium_exits || [];
  const row = index === null ? {
    name: '', student_id: '', graduate_id: '', college_code: '', college: '',
    degree: 'بكالوريوس', gender: 'ذكر', major: '', march_group: '',
    college_order_in_march: 1, seat_zone: '', seat_row: 1, seat_number: 1,
    guest_tickets: 2, gown_pickup_date: gradsMeta.ceremony?.date || '',
    gown_pickup_location: '', rehearsal_date: gradsMeta.rehearsal?.date || '',
    ceremony_date: gradsMeta.ceremony?.date || '', stadium_gate: gateOptions[0] || '',
    stadium_exit: exitOptions[0] || '',
  } : structuredClone(grads[index]);
  state.editingIndex = index;
  $('#gradDialogTitle').textContent = index === null ? 'إضافة خريج' : 'تعديل سجل الخريج';
  $('#gradFields').innerHTML = GRAD_FIELDS.map(f => {
    const opts = f[0] === 'stadium_gate' ? gateOptions : f[0] === 'stadium_exit' ? exitOptions : f[3];
    return fieldHTML([f[0], f[1], f[2], opts], row[f[0]]);
  }).join('');
  $('#gradError').classList.remove('is-on');
  $('#gradDialog').showModal();
}

function addGraduate() {
  openGradDialog(null);
}

function editGraduate(index) {
  openGradDialog(index);
}

async function saveGraduates(next) {
  try {
    await api('/admin/graduates', { method: 'POST', body: { graduates: next } });
    await loadSnapshot();
    setDirty(false);
    renderNav();
    renderSection('graduates');
    toast('تم حفظ قائمة الخريجين');
    return true;
  } catch (error) {
    const details = error.details?.length ? `<ul>${error.details.slice(0, 8).map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : '';
    $('#gradError').innerHTML = esc(error.message) + details;
    $('#gradError').classList.add('is-on');
    return false;
  }
}

$('#gradForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (event.submitter?.value === 'cancel') {
    $('#gradDialog').close();
    return;
  }
  const form = event.currentTarget;
  const data = {};
  for (const [name] of GRAD_FIELDS) {
    const el = form.elements[name];
    if (!el) continue;
    data[name] = el.value;
  }
  data.seat_row = Number(data.seat_row);
  data.seat_number = Number(data.seat_number);
  data.guest_tickets = Number(data.guest_tickets);
  data.college_order_in_march = Number(data.college_order_in_march);
  const next = structuredClone(state.snap.graduates);
  if (state.editingIndex === null) next.push(data); else next[state.editingIndex] = data;
  const btn = $('#gradSaveBtn');
  btn.disabled = true;
  const ok = await saveGraduates(next);
  if (ok) $('#gradDialog').close();
  btn.disabled = false;
});

async function deleteGraduate(index) {
  const grad = state.snap.graduates[index];
  const ok = await confirmAction('حذف خريج', `سيُحذف سجل "${grad.name}" نهائيًا من الرحلة. هل أنت متأكد؟`);
  if (!ok) return;
  const next = state.snap.graduates.filter((_, i) => i !== index);
  await saveGraduates(next);
}

/* ------------------------------------------------------------------ */
/* stations                                                           */
/* ------------------------------------------------------------------ */
function renderStations(view) {
  const doc = state.snap.stations;
  const stations = doc.stations;
  const active = stations.find(s => s.id === state.stationId) || stations[0];
  view.innerHTML = `
  <div class="station-layout">
    <div class="station-list">
      ${stations.map(s => `<button type="button" class="${s.id === active.id ? 'is-active' : ''}" data-station-id="${esc(s.id)}"><span>${ar(s.order)}</span><span>${esc(s.title)}</span><i>${esc(s.id.split('-')[0])}</i></button>`).join('')}
    </div>
    <div class="station-editor">
      <div class="editor-head"><div><h2>${esc(active.title)}</h2><p>${esc(active.id)} · ترتيب ${ar(active.order)}</p></div><span class="pill">${esc(active.phase)}</span></div>
      <form id="stationForm">
        <div class="form-grid">
          <label class="field"><span>العنوان</span><input name="title" value="${esc(active.title)}"></label>
          <label class="field"><span>السؤال</span><input name="question" value="${esc(active.question)}"></label>
          <label class="field"><span>المرحلة</span><select name="phase">${(state.snap.theme.categories || []).map(c => `<option ${c.label === active.phase ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>
          <label class="field"><span>الترتيب</span><input name="order" type="number" min="1" max="11" value="${esc(active.order)}"></label>
          <label class="field"><span>يفتح في</span><input name="opens_at" value="${esc(active.opens_at)}"></label>
          <label class="field"><span>يغلق في</span><input name="closes_at" value="${esc(active.closes_at)}"></label>
          <label class="field full"><span>الملخص</span><textarea name="summary">${esc(active.summary)}</textarea></label>
          <label class="field"><span>الموقع</span><input name="location" value="${esc(active.location)}"></label>
          <label class="field"><span>المصدر</span><input name="source" value="${esc(active.source)}"></label>
          <label class="field full"><span>الخطوات — سطر لكل خطوة</span><textarea name="steps" rows="4">${esc((active.steps || []).join('\n'))}</textarea></label>
          <label class="field full"><span>ما تحضره — سطر لكل عنصر</span><textarea name="bring" rows="2">${esc((active.bring || []).join('\n'))}</textarea></label>
        </div>

        <div class="form-section"><div><h3>الروابط</h3><p>أزرار تظهر أسفل المحطة.</p></div><button class="btn btn-soft btn-sm" type="button" id="addLink">+ رابط</button></div>
        <div id="linkRows">${(active.links || []).map((l, i) => `<div class="link-row"><input data-link-label="${i}" value="${esc(l.label)}" placeholder="العنوان"><input data-link-url="${i}" value="${esc(l.url)}" placeholder="https://" dir="ltr"><button type="button" data-remove-link="${i}" aria-label="حذف الرابط">✕</button></div>`).join('')}</div>

        <div class="form-section"><div><h3>الموعد التالي</h3><p>يظهر كعدّاد تنازلي داخل المحطة.</p></div><label class="block-toggle"><input type="checkbox" id="hasDeadline" ${active.next_deadline ? 'checked' : ''}> يوجد موعد</label></div>
        <div class="form-grid" id="deadlineFields" ${active.next_deadline ? '' : 'style="display:none"'}>
          <label class="field"><span>عنوان الموعد</span><input name="deadline_label" value="${esc(active.next_deadline?.label || '')}"></label>
          <label class="field"><span>التاريخ والوقت</span><input name="deadline_at" value="${esc(active.next_deadline?.at || '')}" placeholder="2027-04-15T20:00"></label>
        </div>

        ${['male', 'female'].map(genderKey => {
          const label = genderKey === 'male' ? 'الخريجون' : 'الخريجات';
          const b = active[genderKey] || {};
          return `<div class="form-section"><div><h3>${label}</h3><p>بيانات تظهر فقط لهذه الفئة.</p></div><label class="block-toggle"><input type="checkbox" id="has_${genderKey}" ${active[genderKey] ? 'checked' : ''}> يوجد محتوى</label></div>
          <div class="subgrid" id="block_${genderKey}" ${active[genderKey] ? '' : 'style="display:none"'}>
            <label class="field"><span>النافذة الزمنية</span><input name="${genderKey}_window" value="${esc(b.window || '')}"></label>
            <label class="field"><span>الموقع</span><input name="${genderKey}_location" value="${esc(b.location || '')}"></label>
            <label class="field"><span>المواقف</span><input name="${genderKey}_parking" value="${esc(b.parking || '')}"></label>
            <label class="field"><span>الحافلات</span><input name="${genderKey}_pickup" value="${esc(b.pickup || '')}"></label>
            <label class="field"><span>البوابة</span><input name="${genderKey}_stadium_gate" value="${esc(b.stadium_gate || '')}"></label>
            <label class="field"><span>المخرج</span><input name="${genderKey}_exit" value="${esc(b.exit || '')}"></label>
            <label class="field full"><span>الزي</span><input name="${genderKey}_dress_code" value="${esc(b.dress_code || '')}"></label>
            <label class="field"><span>نقطة التجمع</span><input name="${genderKey}_gathering_point" value="${esc(b.gathering_point || '')}"></label>
            <label class="field full"><span>غير مسموح — سطر لكل عنصر</span><textarea name="${genderKey}_not_allowed" rows="2">${esc((b.not_allowed || []).join('\n'))}</textarea></label>
            <label class="field full"><span>ملاحظات</span><textarea name="${genderKey}_notes" rows="2">${esc(b.notes || '')}</textarea></label>
          </div>`;
        }).join('')}

        <div class="auth-error" id="stationError" role="alert"></div>
        <div class="editor-actions">
          <div class="left"><button class="btn btn-soft btn-sm" type="button" id="orderUp">رفع</button><button class="btn btn-soft btn-sm" type="button" id="orderDown">إنزال</button><button class="btn btn-ghost btn-sm" type="button" id="notifyBtn">إشعار الخريجين</button></div>
          <button class="btn btn-primary" type="submit" id="saveStationBtn">حفظ المحطات</button>
        </div>
      </form>
    </div>
  </div>`;
  bindStationEditor(active);
}

function bindStationEditor(active) {
  $$('[data-station-id]').forEach(btn => btn.addEventListener('click', async () => {
    if (state.stationDirty) {
      const ok = await confirmAction('تغييرات غير محفوظة', 'لديك تغييرات لم تُحفظ. هل تريد تركها؟');
      if (!ok) return;
    }
    state.stationId = btn.dataset.stationId;
    state.stationDirty = false;
    renderSection('stations');
  }));
  $('#hasDeadline')?.addEventListener('change', e => {
    $('#deadlineFields').style.display = e.target.checked ? '' : 'none';
    setDirty();
  });
  ['male', 'female'].forEach(k => {
    $(`#has_${k}`)?.addEventListener('change', e => {
      $(`#block_${k}`).style.display = e.target.checked ? '' : 'none';
      setDirty();
    });
  });
  $('#stationForm').addEventListener('input', () => setDirty());
  $('#addLink').addEventListener('click', () => {
    const rows = $('#linkRows');
    const i = rows.children.length;
    rows.insertAdjacentHTML('beforeend', `<div class="link-row"><input data-link-label="${i}" placeholder="العنوان"><input data-link-url="${i}" placeholder="https://" dir="ltr"><button type="button" data-remove-link="${i}" aria-label="حذف الرابط">✕</button></div>`);
    setDirty();
  });
  $$('[data-remove-link]').forEach(btn => btn.addEventListener('click', () => { btn.closest('.link-row').remove(); setDirty(); }));
  $('#orderUp').addEventListener('click', () => reorderStation(active, -1));
  $('#orderDown').addEventListener('click', () => reorderStation(active, 1));
  $('#notifyBtn').addEventListener('click', () => {
    $('#notifyTestEmail').value = '';
    $('#notifyError').classList.remove('is-on');
    $('#notifyDialog').showModal();
  });
  $('#stationForm').addEventListener('submit', async event => {
    event.preventDefault();
    await saveStation(active);
  });
}

async function reorderStation(active, direction) {
  const stations = state.snap.stations.stations;
  const index = stations.findIndex(s => s.id === active.id);
  const target = index + direction;
  if (target < 0 || target >= stations.length) return;
  const order = stations[index].order;
  stations[index].order = stations[target].order;
  stations[target].order = order;
  stations.sort((a, b) => a.order - b.order);
  stations.forEach((s, i) => s.order = i + 1);
  state.stationDirty = true;
  setDirty();
  await saveStation(stations.find(s => s.id === active.id), true);
}

async function saveStation(active, silent = false) {
  const form = $('#stationForm');
  const val = name => form.elements[name]?.value ?? '';
  const lines = text => text.split('\n').map(s => s.trim()).filter(Boolean);
  const links = [];
  $$('#linkRows .link-row').forEach(row => {
    const label = $('[data-link-label]', row).value.trim();
    const url = $('[data-link-url]', row).value.trim();
    if (label || url) links.push({ label, url });
  });
  const next = structuredClone(state.snap.stations);
  const station = next.stations.find(s => s.id === active.id);
  station.title = val('title').trim();
  station.question = val('question').trim();
  station.phase = val('phase');
  station.order = Number(val('order'));
  station.opens_at = val('opens_at').trim();
  station.closes_at = val('closes_at').trim();
  station.summary = val('summary').trim();
  station.location = val('location').trim();
  station.source = val('source').trim();
  station.steps = lines(val('steps'));
  station.bring = lines(val('bring'));
  station.links = links;
  if ($('#hasDeadline').checked) {
    station.next_deadline = { label: val('deadline_label').trim(), at: val('deadline_at').trim() };
  } else {
    station.next_deadline = null;
  }
  ['male', 'female'].forEach(k => {
    if ($(`#has_${k}`).checked) {
      const block = { ...(station[k] || {}) };
      block.window = val(`${k}_window`).trim();
      block.location = val(`${k}_location`).trim();
      block.parking = val(`${k}_parking`).trim();
      block.pickup = val(`${k}_pickup`).trim();
      block.stadium_gate = val(`${k}_stadium_gate`).trim();
      block.exit = val(`${k}_exit`).trim();
      block.dress_code = val(`${k}_dress_code`).trim();
      block.gathering_point = val(`${k}_gathering_point`).trim();
      block.not_allowed = lines(val(`${k}_not_allowed`));
      block.notes = val(`${k}_notes`).trim();
      for (const key of Object.keys(block)) {
        if (block[key] === '' || (Array.isArray(block[key]) && !block[key].length)) delete block[key];
      }
      station[k] = Object.keys(block).length ? block : null;
    } else {
      station[k] = null;
    }
  });
  next.stations.sort((a, b) => a.order - b.order);
  try {
    const result = await api('/admin/stations', { method: 'POST', body: { stations: next } });
    await loadSnapshot();
    state.stationId = active.id;
    setDirty(false);
    renderNav();
    renderSection('stations');
    if (!silent) toast('تم حفظ المحطات — النسخة ' + ar(result.version));
  } catch (error) {
    const box = $('#stationError');
    box.innerHTML = esc(error.message) + (error.details?.length ? `<ul>${error.details.slice(0, 8).map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : '');
    box.classList.add('is-on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

$('#notifyForm').addEventListener('submit', async event => {
  event.preventDefault();
  const test = $('#notifyTestEmail').value.trim();
  const err = $('#notifyError');
  err.classList.remove('is-on');
  try {
    const data = await api('/admin/notify', { method: 'POST', body: { station_id: state.stationId, test_email: test || undefined } });
    $('#notifyDialog').close();
    toast(test ? (data.ok ? 'تم إرسال البريد التجريبي' : 'فشل الإرسال: ' + (data.error || '')) : 'تم إرسال الإشعارات في الخلفية');
  } catch (error) {
    err.textContent = error.message;
    err.classList.add('is-on');
  }
});

/* ------------------------------------------------------------------ */
/* theme                                                              */
/* ------------------------------------------------------------------ */
function renderTheme(view) {
  const theme = state.snap.theme;
  const arFonts = theme.fonts?.arabic_titles || ['Reem Kufi', 'Tajawal'];
  const enFonts = theme.fonts?.english_titles || ['Orbitron', 'Space Grotesk'];
  const light = theme.brand;
  const dark = theme.brand.dark || {};
  view.innerHTML = `
  <div class="admin-card" style="margin-bottom:12px">
    <h2>الألوان الأساسية <span>تطبق على الواجهة</span></h2>
    <div class="brand-grid">
      ${['primary', 'accent', 'background', 'background2', 'text', 'text2'].map(k => `<label>${esc(k)}<input type="color" data-brand="light" data-key="${k}" value="${esc(light[k] || '#08483C')}"></label>`).join('')}
    </div>
    <div class="brand-grid">
      ${['primary', 'accent', 'background', 'background2', 'text', 'text2'].map(k => `<label>${esc(k)} (ليلي)<input type="color" data-brand="dark" data-key="${k}" value="${esc(dark[k] || light[k] || '#08483C')}"></label>`).join('')}
    </div>
  </div>
  <div class="theme-grid">
    ${(theme.categories || []).map((cat, i) => `<div class="theme-card">
      <div class="theme-preview" style="background:linear-gradient(150deg,${esc(cat.color)},${esc(cat.color)}cc 65%,${esc(cat.color)}90);border:1px solid ${esc(cat.accent)}">
        <small>${esc(cat.label)}</small><b style="font-family:'${esc(cat.font_ar)}',Tajawal,sans-serif">${esc(cat.label)}</b>
      </div>
      <div class="color-row"><label>اللون <input type="color" data-cat-color="${i}" value="${esc(cat.color)}"></label><label>التمييز <input type="color" data-cat-accent="${i}" value="${esc(cat.accent)}"></label></div>
      <label class="field"><span>خط عربي</span><select data-cat-font-ar="${i}">${arFonts.map(f => `<option ${f === cat.font_ar ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
      <label class="field"><span>خط إنجليزي</span><select data-cat-font-en="${i}">${enFonts.map(f => `<option ${f === cat.font_en ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
    </div>`).join('')}
  </div>
  <div class="editor-actions"><button class="btn btn-primary" type="button" id="saveTheme">حفظ الهوية</button></div>`;
  $('#saveTheme').addEventListener('click', async () => {
    const next = structuredClone(theme);
    $$('[data-brand]').forEach(input => {
      const mode = input.dataset.brand;
      const bucket = mode === 'dark' ? next.brand.dark : next.brand;
      bucket[input.dataset.key] = input.value;
    });
    $$('[data-cat-color]').forEach(input => { next.categories[Number(input.dataset.catColor)].color = input.value; });
    $$('[data-cat-accent]').forEach(input => { next.categories[Number(input.dataset.catAccent)].accent = input.value; });
    $$('[data-cat-font-ar]').forEach(input => { next.categories[Number(input.dataset.catFontAr)].font_ar = input.value; });
    $$('[data-cat-font-en]').forEach(input => { next.categories[Number(input.dataset.catFontEn)].font_en = input.value; });
    try {
      const result = await api('/admin/theme', { method: 'POST', body: { theme: next } });
      await loadSnapshot();
      setDirty(false);
      renderSection('theme');
      toast('تم حفظ الهوية — النسخة ' + ar(result.version));
    } catch (error) {
      toast(error.message || 'تعذر حفظ الهوية', 'error');
    }
  });
  $$('input[type=color]').forEach(input => input.addEventListener('input', () => {
    const card = input.closest('.theme-card');
    if (!card) return;
    const bg = $('[data-cat-color]', card)?.value;
    const ac = $('[data-cat-accent]', card)?.value;
    const preview = $('.theme-preview', card);
    if (preview && bg) preview.style.background = `linear-gradient(150deg,${bg},${bg}cc 65%,${bg}90)`;
    if (preview && ac) preview.style.borderColor = ac;
  }));
}

/* ------------------------------------------------------------------ */
/* announcements                                                      */
/* ------------------------------------------------------------------ */
function renderAnnouncements(view) {
  const doc = state.snap.announcements || { items: [] };
  const phases = (state.snap.theme.categories || []).map(c => c.label);
  const cats = ['all', ...phases];
  const byCat = {};
  (doc.items || []).forEach(item => { byCat[item.category] = item; });
  view.innerHTML = `
  <div class="announce-grid">
    ${cats.map(cat => {
      const item = byCat[cat] || { id: cat === 'all' ? 'all' : 'ann-' + cat.replace(/\s/g, '-'), category: cat, text: '', active: false };
      return `<div class="announce-card" data-ann-card="${esc(cat)}">
        <div class="editor-head" style="padding-bottom:8px;margin-bottom:10px"><div><h2 style="font-size:16px">${cat === 'all' ? 'إعلان عام' : esc(cat)}</h2><p>${cat === 'all' ? 'يظهر لكل الخريجين' : 'يظهر لمن محطته في هذه المرحلة'}</p></div>
          <label class="block-toggle"><span class="switch ${item.active ? 'is-on' : ''}" data-ann-switch="${esc(cat)}"></span></label>
        </div>
        <label class="field"><span>نص الإعلان</span><textarea data-ann-text="${esc(cat)}" maxlength="400">${esc(item.text || '')}</textarea></label>
        <div class="announce-actions"><span class="muted" data-ann-count>${ar((item.text || '').length)} / ٤٠٠</span></div>
        <input type="hidden" data-ann-active="${esc(cat)}" value="${item.active ? '1' : '0'}">
      </div>`;
    }).join('')}
  </div>
  <div class="editor-actions"><button class="btn btn-primary" type="button" id="saveAnn">حفظ الإعلانات</button></div>`;
  $$('[data-ann-switch]').forEach(sw => sw.addEventListener('click', () => {
    sw.classList.toggle('is-on');
    const cat = sw.dataset.annSwitch;
    $(`[data-ann-active="${CSS.escape(cat)}"]`).value = sw.classList.contains('is-on') ? '1' : '0';
    setDirty();
  }));
  $$('[data-ann-text]').forEach(text => text.addEventListener('input', () => {
    const count = $(`[data-ann-card="${CSS.escape(text.dataset.annText)}"] [data-ann-count]`);
    if (count) count.textContent = `${ar(text.value.length)} / ٤٠٠`;
    setDirty();
  }));
  $('#saveAnn').addEventListener('click', async () => {
    const items = cats.map(cat => {
      const existing = byCat[cat];
      const text = $(`[data-ann-text="${CSS.escape(cat)}"]`).value.trim();
      return {
        id: existing?.id || 'ann-' + cat.replace(/\s/g, '-'),
        category: cat,
        text,
        active: $(`[data-ann-active="${CSS.escape(cat)}"]`).value === '1',
        updated_at: new Date().toISOString(),
      };
    });
    try {
      const result = await api('/admin/announcements', { method: 'POST', body: { announcements: { items } } });
      await loadSnapshot();
      setDirty(false);
      renderSection('announcements');
      toast('تم حفظ الإعلانات — النسخة ' + ar(result.version));
    } catch (error) {
      toast(error.message || 'تعذر حفظ الإعلانات', 'error');
    }
  });
}

/* ------------------------------------------------------------------ */
/* backups                                                            */
/* ------------------------------------------------------------------ */
function renderBackups(view) {
  const backups = state.snap.backups || [];
  view.innerHTML = `
  <div class="admin-card">
    <h2>النسخ الاحتياطية <span>آخر ${ar(backups.length)} نسخة</span></h2>
    <p class="muted" style="margin-bottom:12px">تُنشأ نسخة تلقائيًا قبل كل حفظ. الاستعادة تأخذ نسخة من الحالة الحالية أولًا.</p>
    ${backups.length ? backups.map(b => `<div class="backup-row"><div><b>${esc(b.id)}</b><span>${esc((b.files || []).map(f => `${f.name} · ${Math.round(f.size / 1024)}KB`).join(' · '))}</span></div><div class="row-actions">${(b.files || []).map(f => `<button type="button" data-restore="${esc(b.id)}|${esc(f.name.replace('.json', ''))}" aria-label="استعادة ${esc(f.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 2.4 7.4M4 4v6h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>`).join('')}</div></div>`).join('') : '<div class="empty-inline">لا توجد نسخ احتياطية بعد. عدّل أي بيانات واحفظ لتظهر أول نسخة.</div>'}
  </div>`;
  $$('[data-restore]').forEach(btn => btn.addEventListener('click', async () => {
    const [folder, name] = btn.dataset.restore.split('|');
    const ok = await confirmAction('استعادة نسخة', `سيتم استبدال "${name}" بالنسخة ${folder}. هل تريد المتابعة؟`);
    if (!ok) return;
    try {
      await api('/admin/restore', { method: 'POST', body: { backup: folder, name } });
      await loadSnapshot();
      renderNav();
      renderSection('backups');
      toast('تمت الاستعادة');
    } catch (error) { toast(error.message, 'error'); }
  }));
}

/* ------------------------------------------------------------------ */
/* confirm + dialogs                                                  */
/* ------------------------------------------------------------------ */
function confirmAction(title, text) {
  return new Promise(resolve => {
    const dialog = $('#confirmDialog');
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    const done = value => {
      dialog.close();
      $('#confirmOk').removeEventListener('click', ok);
      $('#confirmCancel').removeEventListener('click', cancel);
      resolve(value);
    };
    const ok = () => done(true);
    const cancel = () => done(false);
    $('#confirmOk').addEventListener('click', ok);
    $('#confirmCancel').addEventListener('click', cancel);
    dialog.addEventListener('close', () => resolve(false), { once: true });
    dialog.showModal();
  });
}

$$('[data-close-dialog]').forEach(btn => btn.addEventListener('click', () => $('#' + btn.dataset.closeDialog).close()));

boot();
