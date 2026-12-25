/* Dapur Ndalem — dashboard absensi */

const VIEWS = ['dashboard', 'kegiatan', 'rekap', 'panduan'];
const ICONS = {
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="8" r="3.2"/><path d="M20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4M15.4 5.2a3.2 3.2 0 0 1 0 5.6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.2V12a8 8 0 1 1-4.7-7.3"/><path d="m9 11 3 3L21 5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 18 9 5 9-5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13.5" r="3.2"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.2"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v12H4z"/><path d="m4 14 4-3 4 3 3-2 5 4"/><circle cx="9" cy="10" r="1.3"/></svg>',
};

const state = {
  me: null,
  view: null,
  range: { preset: '30', from: '', to: '' },
  q: '',
  angkatan: '',
  group: '',
  angkatanList: [],
  groupList: [],
  activities: [],
  activitiesTotal: 0,
  summary: null,
  recap: null,
};

const main = document.getElementById('main');
let searchTimer = null;
let modalKeyHandler = null;

/* ---------- Base URL (mendukung /dapur-ndalem di hub ~/apps & frontend statis) ---------- */

const RUNTIME_CONFIG = window.DAPUR_CONFIG || {};
const API_BASE = String(RUNTIME_CONFIG.apiBase || '').trim().replace(/\/+$/, '');
const REMOTE_API = Boolean(API_BASE);
const MODULE_BASE = new URL('.', import.meta.url).pathname.replace(/\/$/, '');

function withBase(path) {
  if (!path || !String(path).startsWith('/')) return path;
  return `${MODULE_BASE}${path}`;
}

// URL untuk API/media: memakai apiBase (mis. backend di server pribadi) bila diisi.
function apiUrl(path) {
  if (!path || !String(path).startsWith('/')) return path;
  return REMOTE_API ? `${API_BASE}${path}` : withBase(path);
}

function loginPageUrl() {
  if (REMOTE_API) return new URL('login.html', window.location.href).href;
  return withBase('/login');
}

/* ---------- Helpers ---------- */

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function addDays(dateKey, amount) {
  const [year, month, day] = String(dateKey).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + Number(amount || 0));
  return date.toISOString().slice(0, 10);
}

function formatDate(dateKey, { long = false } = {}) {
  if (!dateKey) return '-';
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    weekday: long ? 'long' : undefined,
    day: 'numeric',
    month: long ? 'long' : 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatShort(dateKey) {
  if (!dateKey) return '-';
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC', day: 'numeric', month: 'short',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase();
}

function dateRangeLabel() {
  if (state.range.preset === 'all') return 'semua data';
  if (state.range.preset === 'month') return 'Bulan ini';
  if (state.range.preset === '1') return 'Hari ini';
  if (state.range.preset === '7') return '7 hari terakhir';
  if (state.range.preset === '30') return '30 hari terakhir';
  if (state.range.preset === '90') return '90 hari terakhir';
  if (state.range.preset === '365') return '1 tahun terakhir';
  return `${formatShort(state.range.from)} – ${formatShort(state.range.to)}`;
}

function rangeParams({ filters = true } = {}) {
  const params = new URLSearchParams({ from: state.range.from, to: state.range.to });
  if (filters) {
    if (state.q) params.set('q', state.q);
    if (state.angkatan) params.set('angkatan', state.angkatan);
    if (state.group) params.set('group', state.group);
  }
  return params;
}

function rangeForPreset(preset) {
  const today = state.me.today;
  if (preset === 'all') {
    // Mulai dari data paling awal sampai data paling akhir (termasuk tanggal mendatang).
    const first = state.me.firstDate || today;
    const last = state.me.lastDate || today;
    return {
      preset,
      from: first < today ? first : today,
      to: last > today ? last : today,
    };
  }
  if (preset === 'month') {
    return { preset, from: `${today.slice(0, 7)}-01`, to: today };
  }
  const days = Number(preset);
  return { preset, from: addDays(today, -(days - 1)), to: today };
}

function groupPeople(people) {
  const map = new Map();
  for (const person of people || []) {
    const key = person.angkatan || 'Tanpa Angkatan';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(person);
  }
  return [...map.entries()]
    .map(([angkatan, list]) => ({ angkatan, list }))
    .sort((a, b) => a.angkatan.localeCompare(b.angkatan, 'id'));
}

function groupCards(groups) {
  // Kelompok LAINNYA (Tanpa Angkatan) tidak ditampilkan.
  const visible = (groups || []).filter((row) => String(row.group || '').toUpperCase() !== 'LAINNYA');
  if (visible.length === 0) return '';
  return `
    <section class="group-grid" aria-label="Pembagian kelompok">
      ${visible.map((row) => `
        <article class="group-card">
          <span class="group-name">${esc(row.group)}</span>
          <span class="group-count">${row.attendance} hadir</span>
          <span class="group-sub">${row.people} orang · ${row.angkatanCount} angkatan</span>
        </article>
      `).join('')}
    </section>
  `;
}

function toast(message, type = '') {
  const root = document.getElementById('toast-root');
  const item = document.createElement('div');
  item.className = `toast ${type}`.trim();
  item.textContent = message;
  root.appendChild(item);
  setTimeout(() => item.remove(), 4200);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const response = await fetch(apiUrl(path), { ...options, credentials: 'include', headers });
  if (response.status === 401) {
    window.location.replace(loginPageUrl());
    throw new Error('Sesi berakhir.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Terjadi kesalahan.');
  return data;
}

function debounceSearch(value) {
  state.q = value;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadViewContent({ quiet: true }), 320);
}

function updateNav() {
  for (const link of document.querySelectorAll('.nav-link')) {
    link.classList.toggle('is-active', link.dataset.view === state.view);
  }
}

function updateBotStatus() {
  const element = document.getElementById('bot-status');
  if (!element || !state.me) return;
  const { enabled, username } = state.me.bot;
  element.classList.toggle('is-online', Boolean(enabled));
  element.textContent = enabled ? 'Bot aktif' : (username ? 'Bot offline' : 'Bot belum diatur');
  element.title = enabled
    ? `Bot @${username || ''} aktif`
    : (username ? `Bot @${username} terdaftar tetapi tidak berjalan` : 'Isi TELEGRAM_BOT_TOKEN untuk mengaktifkan bot');
}

function isObserver() {
  return state.me?.user?.role === 'observer';
}

function isGroupAdmin() {
  return state.me?.user?.role === 'group_admin';
}

function isSuperAdmin() {
  return state.me?.user?.role === 'super_admin';
}

function currentGroup() {
  return state.me?.user?.group || '';
}

function canEdit() {
  return Boolean(state.me?.user?.canEdit);
}

function scopeNote() {
  if (isGroupAdmin()) return `Kelompok ${currentGroup()} · `;
  if (isObserver()) return 'Mode pemantau (hanya lihat) · ';
  if (isSuperAdmin()) return 'Akses penuh · ';
  return '';
}

function updateUserChip() {
  const element = document.getElementById('user-chip');
  if (!element || !state.me?.user) return;
  element.textContent = state.me.user.label || state.me.user.username;
  if (isObserver()) {
    element.title = 'Pemantau — dapat melihat seluruh data, tidak dapat mengubah atau menghapus';
  } else if (isGroupAdmin()) {
    element.title = `Admin kelompok ${currentGroup()} — hanya melihat dan mengelola data kelompoknya`;
  } else if (isSuperAdmin()) {
    element.title = 'Admin Utama — dapat melihat seluruh data serta mengubah dan menghapus semua kegiatan';
  } else {
    element.title = state.me.user.username;
  }
}

/* ---------- Shell & routing ---------- */

async function ensureAngkatan() {
  if (state.angkatanList.length > 0) return;
  try {
    state.angkatanList = await api('/api/angkatan');
  } catch {
    state.angkatanList = [];
  }
}

async function ensureGroups() {
  if (state.groupList.length > 0) return;
  try {
    state.groupList = await api('/api/groups');
  } catch {
    state.groupList = [];
  }
}

function rangeToolbar({ search = false, angkatan = false, group = false, exportType = '', exportLabel = '' } = {}) {
  const presets = [
    ['1', '1 hari'],
    ['7', '7 hari'],
    ['30', '30 hari'],
    ['90', '90 hari'],
    ['365', '1 tahun'],
    ['all', 'Semua'],
  ];
  const presetButtons = presets.map(([value, label]) => `
    <button type="button" class="range-btn ${state.range.preset === value ? 'is-active' : ''}" data-preset="${value}">${label}</button>
  `).join('');

  const angkatanOptions = state.angkatanList.map((row) => `
    <option value="${esc(row.angkatan)}" ${state.angkatan === row.angkatan ? 'selected' : ''}>${esc(row.angkatan)} (${row.people})</option>
  `).join('');

  const groupOptions = state.groupList.map((row) => `
    <option value="${esc(row.group)}" ${state.group === row.group ? 'selected' : ''}>${esc(row.group)} (${row.people})</option>
  `).join('');

  return `
    <div class="toolbar">
      <div class="range-group" role="group" aria-label="Rentang waktu">${presetButtons}</div>
      <div class="filters">
        ${search ? `<input id="search-input" class="text-input" type="search" placeholder="Cari kegiatan atau nama…" value="${esc(state.q)}" enterkeyhint="search">` : ''}
        ${angkatan ? `
          <select id="angkatan-filter" class="select-input" aria-label="Filter angkatan">
            <option value="">Semua angkatan</option>
            ${angkatanOptions}
          </select>
        ` : ''}
        ${group ? `
          <select id="group-filter" class="select-input" aria-label="Filter kelompok">
            <option value="">Semua kelompok</option>
            ${groupOptions}
          </select>
        ` : ''}
        <input id="from-date" class="text-input date-input" type="date" value="${esc(state.range.from)}" aria-label="Dari tanggal">
        <span class="muted small">s/d</span>
        <input id="to-date" class="text-input date-input" type="date" value="${esc(state.range.to)}" aria-label="Sampai tanggal">
        <button type="button" class="button button-ghost button-small" data-apply-range>Terapkan</button>
        ${exportType ? `<button type="button" class="button button-primary button-small" data-export="${exportType}">${exportLabel}</button>` : ''}
      </div>
    </div>
  `;
}

function pageHead(title, subtitle) {
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${state.view === 'rekap' ? 'Rekap kehadiran' : state.view === 'panduan' ? 'Cara pakai' : 'Ringkasan'}</p>
        <h1>${title}</h1>
        <p>${subtitle}</p>
      </div>
      <span class="head-date">${formatDate(state.me.today, { long: true })}</span>
    </section>
  `;
}

function shellForView() {
  if (state.view === 'dashboard') {
    return `
      ${pageHead('Absensi', `${esc(scopeNote())}Ringkasan kehadiran ${dateRangeLabel()}.`)}
      ${rangeToolbar()}
      <div id="view-content">${contentSkeleton()}</div>
    `;
  }
  if (state.view === 'kegiatan') {
    return `
      ${pageHead('Kegiatan', `${esc(scopeNote())}Semua kegiatan yang tercatat beserta foto dan daftar hadir.`)}
      ${rangeToolbar({ search: true, angkatan: true, exportType: 'kegiatan', exportLabel: 'Unduh CSV' })}
      <div id="view-content">${contentSkeleton()}</div>
    `;
  }
  if (state.view === 'rekap') {
    return `
      ${pageHead('Rekap Kehadiran', `${esc(scopeNote())}Jumlah kehadiran per orang, angkatan, dan kelompok dalam ${dateRangeLabel()}.`)}
      ${rangeToolbar({ search: true, angkatan: true, group: !isGroupAdmin(), exportType: 'recap', exportLabel: 'Unduh rekap' })}
      <div id="view-content">${contentSkeleton()}</div>
    `;
  }
  return `${pageHead('Panduan', 'Cara mengirim absensi lewat Telegram dan membaca rekap.')}${panduanContent()}`;
}

function contentSkeleton() {
  return `
    <div class="loading-row">
      <div class="skeleton skeleton-block"></div>
      <div class="skeleton skeleton-block"></div>
      <div class="skeleton skeleton-block"></div>
    </div>
  `;
}

async function route() {
  const hash = window.location.hash.replace(/^#\/?/, '') || 'dashboard';
  const view = VIEWS.includes(hash) ? hash : 'dashboard';
  const changed = view !== state.view;
  state.view = view;
  if (changed) {
    state.q = '';
    state.angkatan = '';
    state.group = '';
  }
  updateNav();
  if (view !== 'panduan') await Promise.all([ensureAngkatan(), ensureGroups()]);
  main.innerHTML = shellForView();
  if (view !== 'panduan') loadViewContent();
}

function navigate(view) {
  if (state.view === view) {
    loadViewContent();
    return;
  }
  window.location.hash = `#/${view}`;
}

/* ---------- Data loading ---------- */

async function loadViewContent({ quiet = false } = {}) {
  const container = document.getElementById('view-content');
  if (!container) return;
  if (!quiet) container.innerHTML = contentSkeleton();

  try {
    if (state.view === 'dashboard') {
      const [summary, activities] = await Promise.all([
        api(`/api/summary?${rangeParams({ filters: false })}`),
        api(`/api/activities?${rangeParams({ filters: false })}&limit=200&offset=0`),
      ]);
      state.summary = summary;
      container.innerHTML = dashboardContent(summary, activities.items);
    } else if (state.view === 'kegiatan') {
      const data = await api(`/api/activities?${rangeParams()}&limit=12&offset=0`);
      state.activities = data.items;
      state.activitiesTotal = data.total;
      state.activitiesOffset = data.items.length;
      container.innerHTML = activitiesContent();
    } else if (state.view === 'rekap') {
      const recap = await api(`/api/recap?${rangeParams()}`);
      state.recap = recap;
      container.innerHTML = recapContent(recap);
    }
  } catch (error) {
    container.innerHTML = errorContent(error.message);
  }
}

/* ---------- Dashboard ---------- */

function statCard({ icon, tone = '', value, label, sub }) {
  return `
    <article class="stat-card ${tone}">
      <div class="stat-top">
        <span class="stat-label">${esc(label)}</span>
        <span class="stat-icon">${icon}</span>
      </div>
      <div class="stat-value">${esc(value)}</div>
      <div class="stat-sub">${esc(sub)}</div>
    </article>
  `;
}

function dayParts(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return {
    weekday: new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'short' }).format(date),
    day: new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric' }).format(date),
    month: new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'short' }).format(date),
  };
}

function attendanceDayRow(day, activities = []) {
  const parts = dayParts(day.date);
  const visible = activities.filter((activity) => activity.photos.length > 0).slice(0, 3);
  const thumbs = visible.map((activity) => `
    <button type="button" class="attendance-thumb" data-activity-id="${activity.id}" aria-label="Buka foto ${esc(formatDate(activity.date, { long: true }))}">
      <img src="${esc(apiUrl(activity.photos[0].url))}" alt="" loading="lazy">
    </button>
  `).join('');
  const extra = activities.filter((activity) => activity.photos.length > 0).length - visible.length;
  const photos = thumbs
    ? `<span class="attendance-photos">${thumbs}${extra > 0 ? `<span class="attendance-more">+${extra}</span>` : ''}</span>`
    : '';

  return `
    <div class="attendance-row">
      <span class="attendance-date" aria-hidden="true">
        <span class="attendance-weekday">${esc(parts.weekday)}</span>
        <span class="attendance-daynum">${esc(parts.day)}</span>
        <span class="attendance-month">${esc(parts.month)}</span>
      </span>
      <span class="attendance-info">
        <span class="attendance-title">${esc(formatDate(day.date, { long: true }))}</span>
        ${photos}
      </span>
      <span class="attendance-count">
        <strong>${day.attendance}</strong>
        <span>hadir</span>
      </span>
    </div>
  `;
}

function dashboardContent(summary, activities = []) {
  const activitiesByDate = new Map();
  for (const activity of activities) {
    if (!activitiesByDate.has(activity.date)) activitiesByDate.set(activity.date, []);
    activitiesByDate.get(activity.date).push(activity);
  }

  const daily = summary.daily
    .filter((day) => day.activities > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const visibleDays = daily.slice(0, 12);
  const attendance = visibleDays.length > 0
    ? `<div class="attendance-list">${visibleDays.map((day) => attendanceDayRow(day, activitiesByDate.get(day.date) || [])).join('')}</div>`
    : emptyContent(
      'Belum ada absensi pada periode ini',
      'Kirim foto kegiatan beserta nama lengkap dan angkatan lewat Telegram. Data akan muncul di sini.',
      'Buka panduan',
      '#/panduan',
    );

  const attendanceNote = daily.length > 0
    ? `Jumlah kehadiran per hari · ${dateRangeLabel()}${daily.length > visibleDays.length ? ` · menampilkan ${visibleDays.length} hari terbaru` : ''}`
    : `Belum ada absensi · ${dateRangeLabel()}`;

  return `
    ${groupCards(summary.perGroup)}
    <section class="section-head">
      <div><h2>Absensi per hari</h2><p>${attendanceNote}</p></div>
    </section>
    ${attendance}
  `;
}

/* ---------- Activities ---------- */

function activityCard(activity) {
  const photo = activity.photos[0];
  const angkatanGroups = groupPeople(activity.people);
  const names = activity.people.slice(0, 3);
  const extraNames = Math.max(0, activity.attendeeCount - names.length);
  const angkatanChips = angkatanGroups.slice(0, 2)
    .map((group) => `<span class="chip angkatan">${esc(group.angkatan)} · ${group.list.length}</span>`)
    .join('');

  return `
    <article class="activity-card" data-activity-id="${activity.id}" tabindex="0" role="button" aria-label="Buka detail ${esc(activity.name)}">
      <div class="activity-photo">
        ${photo
          ? `<img src="${esc(apiUrl(photo.url))}" alt="Foto ${esc(activity.name)}" loading="lazy">`
          : `<div class="photo-placeholder"><span>${esc(initials(activity.name))}</span></div>`}
        <span class="date-badge">${esc(formatDate(activity.date))}</span>
        ${activity.photos.length > 1 ? `<span class="photo-count">${activity.photos.length} foto</span>` : ''}
      </div>
      <div class="activity-body">
        <h3 class="activity-name">${esc(activity.name)}</h3>
        <p class="activity-meta">${activity.attendeeCount} orang hadir${activity.photos.length ? ` · ${activity.photos.length} foto` : ''}</p>
        <div class="chips">
          ${names.map((person) => `<span class="chip">${esc(person.name)}</span>`).join('')}
          ${extraNames > 0 ? `<span class="chip more">+${extraNames}</span>` : ''}
        </div>
        ${angkatanChips ? `<div class="chips">${angkatanChips}</div>` : ''}
        <div class="activity-footer"><span>Lihat detail</span><span aria-hidden="true">${ICONS.arrow}</span></div>
      </div>
    </article>
  `;
}

function activitiesContent() {
  if (state.activities.length === 0) {
    return emptyContent(
      'Tidak ada kegiatan ditemukan',
      'Coba ubah rentang tanggal, kata kunci pencarian, atau filter angkatan.',
      'Reset filter',
      'data-reset-filters',
    );
  }

  const hasMore = state.activities.length < state.activitiesTotal;
  return `
    <div class="section-head">
      <div><h2>${state.activitiesTotal} kegiatan</h2><p>${dateRangeLabel()}${state.q ? ` · pencarian “${esc(state.q)}”` : ''}${state.angkatan ? ` · ${esc(state.angkatan)}` : ''}</p></div>
    </div>
    <div class="activity-grid">${state.activities.map(activityCard).join('')}</div>
    ${hasMore ? `<div style="display:flex;justify-content:center;margin-top:20px"><button type="button" class="button button-ghost" data-load-more>Muat lebih banyak</button></div>` : ''}
  `;
}

async function loadMoreActivities() {
  const offset = state.activities.length;
  try {
    const data = await api(`/api/activities?${rangeParams()}&limit=12&offset=${offset}`);
    state.activities = state.activities.concat(data.items);
    state.activitiesTotal = data.total;
    const container = document.getElementById('view-content');
    if (container) container.innerHTML = activitiesContent();
  } catch (error) {
    toast(error.message, 'error');
  }
}

/* ---------- Recap ---------- */

function recapContent(recap) {
  if (recap.people.length === 0) {
    return emptyContent(
      'Belum ada data rekap',
      'Belum ada absensi yang cocok dengan periode dan filter ini. Kirim absensi baru lewat Telegram atau ubah filter.',
      'Reset filter',
      'data-reset-filters',
    );
  }

  const statCards = `
    <section class="stat-grid recap-summary">
      ${statCard({ icon: ICONS.check, tone: 'tone-amber', value: recap.totalAttendance, label: 'Total hadir', sub: 'Seluruh kegiatan' })}
      ${statCard({ icon: ICONS.layers, tone: 'tone-rose', value: recap.perAngkatan.length, label: 'Angkatan', sub: `${recap.perGroup.length} kelompok aktif` })}
    </section>
  `;

  const angkatanChips = recap.perAngkatan.length > 0
    ? `<div class="chips" style="margin:0 0 14px">${recap.perAngkatan.map((row) => `<span class="chip angkatan">${esc(row.angkatan)} · ${row.attendance} hadir</span>`).join('')}</div>`
    : '';

  const rows = recap.people.map((person, index) => {
    const rank = index + 1;
    const rankClass = rank <= 3 ? `top-${rank}` : '';
    return `
      <tr>
        <td><span class="rank-badge ${rankClass}">${rank}</span></td>
        <td class="person-cell"><strong>${esc(person.name)}</strong><span>Terakhir ${person.lastDate ? esc(formatDate(person.lastDate)) : '-'}</span></td>
        <td><span class="chip group">${esc(person.group)}</span></td>
        <td><span class="chip angkatan">${esc(person.angkatan)}</span></td>
        <td><strong>${person.hadir}</strong></td>
      </tr>
    `;
  }).join('');

  const cards = recap.people.map((person, index) => {
    const rank = index + 1;
    const rankClass = rank <= 3 ? `top-${rank}` : '';
    return `
      <article class="recap-card">
        <div class="recap-card-top">
          <span class="rank-badge ${rankClass}">${rank}</span>
          <div class="recap-card-info">
            <div class="recap-card-name">${esc(person.name)}</div>
            <div class="recap-card-meta"><span class="chip group">${esc(person.group)}</span><span class="chip angkatan">${esc(person.angkatan)}</span></div>
          </div>
        </div>
        <div class="recap-card-bottom">
          <span class="recap-card-count">${person.hadir} hadir</span>
        </div>
        <div class="recap-card-last">Terakhir ${person.lastDate ? esc(formatDate(person.lastDate)) : '-'}</div>
      </article>
    `;
  }).join('');

  return `
    ${statCards}
    ${groupCards(recap.perGroup)}
    ${angkatanChips}
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:58px">No</th>
            <th>Nama</th>
            <th>Kelompok</th>
            <th>Angkatan</th>
            <th style="width:110px">Hadir</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="recap-cards">${cards}</div>
  `;
}

/* ---------- Empty / error ---------- */

function emptyContent(title, message, actionLabel, action) {
  const isHash = action.startsWith('#');
  return `
    <div class="empty-state">
      <div class="empty-icon">${ICONS.empty}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(message)}</p>
      ${isHash
        ? `<a class="button button-primary button-small" href="${action}">${esc(actionLabel)}</a>`
        : `<button type="button" class="button button-primary button-small" ${action}>${esc(actionLabel)}</button>`}
    </div>
  `;
}

function errorContent(message) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${ICONS.empty}</div>
      <h3>Gagal memuat data</h3>
      <p>${esc(message || 'Periksa koneksi ke server lalu coba lagi.')}</p>
      <button type="button" class="button button-primary button-small" data-retry>Coba lagi</button>
    </div>
  `;
}

/* ---------- Panduan ---------- */

function panduanContent() {
  const today = state.me.today;
  const [year, month, day] = today.split('-');
  const bot = state.me.bot;
  const botLink = bot.username ? `https://t.me/${bot.username}` : '';
  const template = `KEGIATAN: Kajian Rutin
TANGGAL: ${day}/${month}/${year}
ANGKATAN: IMQ 25
1. Ahmad Fauzi
2. Siti Aminah
3. Muhammad Rizki`;
  const templatePerOrang = `KEGIATAN: Kerja Bakti
1. Ahmad Fauzi - IMQ 25
2. Siti Aminah - IMQ 25
3. Muhammad Rizki - IMQ 24`;

  return `
    <div class="guide-grid">
      <section class="guide-card">
        <h2>Kirim absensi lewat Telegram</h2>
        <p>Bot menerima foto kegiatan dan membaca nama lengkap beserta angkatan dari caption atau pesan teks.</p>
        <div class="step-list">
          <div class="step-item"><span class="step-number">1</span><div><strong>Siapkan grup absensi</strong><span>Buat grup berisi admin-admin Anda, tambahkan bot, lalu jadikan bot admin grup (atau nonaktifkan privacy mode lewat @BotFather) agar bot bisa membaca foto dan pesan grup.</span></div></div>
          <div class="step-item"><span class="step-number">2</span><div><strong>Kirim foto kegiatan</strong><span>Satu foto grup berisi semua peserta. Bisa juga album beberapa foto; semuanya disimpan dalam satu kegiatan.</span></div></div>
          <div class="step-item"><span class="step-number">3</span><div><strong>Tulis nama + angkatan</strong><span>Tulis di caption foto atau kirim sebagai pesan setelah foto. Satu nama per baris.</span></div></div>
          <div class="step-item"><span class="step-number">4</span><div><strong>Cek dashboard</strong><span>Absensi langsung tersimpan. Buka halaman Rekap untuk melihat jumlah kehadiran per orang pada periode 1 hari, 1 tahun, atau Semua data.</span></div></div>
        </div>
        ${bot.username ? `
          <div class="bot-link-card">
            <div><strong>@${esc(bot.username)}</strong><span>${bot.enabled ? 'Bot sedang aktif.' : 'Bot terdaftar, tetapi sedang tidak berjalan.'}</span></div>
            <a class="button button-primary button-small" href="${esc(botLink)}" target="_blank" rel="noopener noreferrer">Buka Bot</a>
          </div>
        ` : `
          <div class="bot-link-card">
            <div><strong>Bot belum terhubung</strong><span>Isi TELEGRAM_BOT_TOKEN di file .env lalu restart server.</span></div>
          </div>
        `}
      </section>

      <section class="guide-card">
        <h2>Format pesan</h2>
        <p>Gunakan format ini agar nama dan angkatan terbaca dengan rapi. Baris <strong>KEGIATAN</strong> dan <strong>TANGGAL</strong> opsional.</p>
        <div class="format-box">
          <div class="format-box-header"><span>Contoh caption</span><button type="button" class="copy-button" data-copy-target="template-main">Salin</button></div>
          <pre id="template-main">${esc(template)}</pre>
        </div>
        <p style="margin-top:14px">Atau tulis angkatan di setiap nama:</p>
        <div class="format-box">
          <div class="format-box-header"><span>Contoh per orang</span><button type="button" class="copy-button" data-copy-target="template-perorang">Salin</button></div>
          <pre id="template-perorang">${esc(templatePerOrang)}</pre>
        </div>
        <p style="margin-top:14px">Setiap akun melihat data sesuai haknya: pemantau melihat seluruh absensi tanpa bisa mengubah; admin utama melihat seluruh absensi dan bisa mengubah/menghapus semua kegiatan; admin kelompok hanya melihat dan mengelola kelompoknya sendiri.</p>
        <div class="tip-list">
          <div class="tip-item">Nama kegiatan otomatis “Kegiatan” jika tidak diisi, dan bisa diubah dari dashboard.</div>
          <div class="tip-item">Tanggal bisa ditulis Masehi atau Hijriah, mis. “17 Desember 2026”, “17 Desember”, “7 Rojab 1448 H”, atau “7 Rojab”. Tahun boleh dihilangkan dan akan memakai tahun terdekat.</div>
          <div class="tip-item">Tanggal otomatis memakai hari ini jika tidak ditulis; tanggal yang tidak dikenali akan diberi peringatan di balasan bot.</div>
          <div class="tip-item">Nama yang ditulis berulang dalam satu pesan akan dihitung sekali.</div>
        </div>
      </section>

      <section class="guide-card">
        <h2>Perintah bot</h2>
        <p>Ketik perintah berikut di chat bot atau grup absensi.</p>
        <div class="step-list">
          <div class="step-item"><span class="step-number">/</span><div><strong>/panduan</strong><span>Menampilkan contoh format absensi.</span></div></div>
          <div class="step-item"><span class="step-number">/</span><div><strong>/rekap</strong><span>Rekap ringkas langsung di Telegram. Tambahkan 1, 7, 30, 365, atau semua untuk memilih periode.</span></div></div>
          <div class="step-item"><span class="step-number">/</span><div><strong>/link</strong><span>Mengirim link dashboard absensi.</span></div></div>
          <div class="step-item"><span class="step-number">/</span><div><strong>/batal</strong><span>Membatalkan foto yang menunggu daftar nama.</span></div></div>
          <div class="step-item"><span class="step-number">/</span><div><strong>/id</strong><span>Menampilkan ID chat, untuk mengatur akses grup.</span></div></div>
        </div>
      </section>

      <section class="guide-card">
        <h2>Untuk admin server</h2>
        <p>Beberapa pengaturan perlu dilakukan sekali saat pemasangan di server AlmaLinux.</p>
        <div class="step-list">
          <div class="step-item"><span class="step-number">1</span><div><strong>Buat bot</strong><span>Chat @BotFather, buat bot baru, lalu salin token ke <code>TELEGRAM_BOT_TOKEN</code>.</span></div></div>
          <div class="step-item"><span class="step-number">2</span><div><strong>Izinkan bot di grup</strong><span>Saat ditambahkan ke grup, bot membalas dengan Chat ID grup. Jadikan bot admin grup, atau matikan privacy mode lewat @BotFather → /setprivacy → Disable.</span></div></div>
          <div class="step-item"><span class="step-number">3</span><div><strong>Batasi grup</strong><span>Masukkan ID grup (angka minus) ke <code>TELEGRAM_ALLOWED_CHAT_IDS</code> di .env, pisahkan koma bila lebih dari satu, lalu restart service.</span></div></div>
          <div class="step-item"><span class="step-number">4</span><div><strong>Atur 5 akun web</strong><span>Isi <code>PEMANTAU_USERNAME</code> dan <code>PEMANTAU_PASSWORD</code> (pemantau read-only), <code>ADMIN_UTAMA_USERNAME</code> dan <code>ADMIN_UTAMA_PASSWORD</code> (admin penuh), lalu <code>IKHWAN_...</code>, <code>MQ_...</code>, dan <code>IMQ_...</code> untuk admin tiap kelompok di .env. Ganti juga <code>SESSION_SECRET</code>, lalu restart service.</span></div></div>
        </div>
      </section>
    </div>
  `;
}

/* ---------- Modal ---------- */

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
  document.body.classList.remove('no-scroll');
  if (modalKeyHandler) {
    document.removeEventListener('keydown', modalKeyHandler);
    modalKeyHandler = null;
  }
}

function modalSkeleton() {
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal">
        <div class="modal-head"><div><h2>Memuat detail…</h2><p>Mohon tunggu sebentar.</p></div><button type="button" class="modal-close" data-close-modal aria-label="Tutup">×</button></div>
        <div class="modal-body"><div class="skeleton skeleton-block"></div></div>
      </div>
    </div>
  `;
}

function modalHtml(activity) {
  const groups = groupPeople(activity.people);
  const editable = canEdit();
  const groupAdmin = isGroupAdmin();
  const otherGroups = groupAdmin
    ? (activity.groups || []).filter((name) => name !== currentGroup())
    : [];
  const peopleHtml = groups.length > 0
    ? groups.map((group) => `
        <div>
          <div class="people-group-head"><strong>${esc(group.angkatan)}</strong><span>${group.list.length} orang</span></div>
          <div class="people-list">${group.list.map((person) => `<span class="person-pill">${esc(person.name)}</span>`).join('')}</div>
        </div>
      `).join('')
    : '<p class="muted small">Tidak ada nama yang tercatat.</p>';

  const editorHtml = editable
    ? `
      <div class="modal-section">
        <h3>Ubah kegiatan</h3>
        <form id="activity-form" class="modal-form">
          <label class="field"><span>Nama kegiatan</span><input id="edit-name" type="text" maxlength="120" value="${esc(activity.name)}" required></label>
          <label class="field"><span>Tanggal</span><input id="edit-date" type="date" value="${esc(activity.date)}" required></label>
          <button type="submit" class="button button-primary">Simpan</button>
        </form>
      </div>
      <div class="danger-zone">
        <p>Menghapus kegiatan juga menghapus foto dan catatan kehadirannya${otherGroups.length > 0 ? ', termasuk peserta dari kelompok lain' : ''}.</p>
        <button type="button" class="button button-danger button-small" data-delete-activity="${activity.id}">Hapus kegiatan</button>
      </div>
    `
    : `
      <div class="modal-section">
        <h3>Mode pemantau</h3>
        <p class="muted small">Akun pemantau hanya dapat melihat data absensi. Perubahan dan penghapusan kegiatan tidak diizinkan.</p>
      </div>
    `;

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <div>
            <h2 id="modal-title">${esc(activity.name)}</h2>
            <p>${esc(formatDate(activity.date, { long: true }))} · ${activity.attendeeCount} orang hadir${groupAdmin ? ` (kelompok ${esc(currentGroup())})` : ''}</p>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Tutup">×</button>
        </div>
        <div class="modal-body">
          ${activity.photos.length > 0 ? `
            <div class="gallery">
              ${activity.photos.map((photo) => `<a href="${esc(apiUrl(photo.url))}" target="_blank" rel="noopener noreferrer"><img src="${esc(apiUrl(photo.url))}" alt="Foto ${esc(activity.name)}" loading="lazy"></a>`).join('')}
            </div>
          ` : ''}

          ${otherGroups.length > 0 ? `
            <div class="modal-section">
              <p class="muted small">Kegiatan ini juga diikuti kelompok <strong>${esc(otherGroups.join(', '))}</strong>. Perubahan atau penghapusan oleh Admin ${esc(currentGroup())} berlaku untuk seluruh peserta kegiatan.</p>
            </div>
          ` : ''}

          <div class="modal-section">
            <h3>Daftar hadir (${activity.attendeeCount})</h3>
            <div class="people-groups">${peopleHtml}</div>
          </div>

          ${editorHtml}
        </div>
      </div>
    </div>
  `;
}

async function openActivity(id) {
  const root = document.getElementById('modal-root');
  root.innerHTML = modalSkeleton();
  document.body.classList.add('no-scroll');
  modalKeyHandler = (event) => {
    if (event.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', modalKeyHandler);

  try {
    const activity = await api(`/api/activities/${id}`);
    root.innerHTML = modalHtml(activity);
    bindModal(activity);
  } catch (error) {
    root.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal">
          <div class="modal-head"><div><h2>Gagal memuat</h2><p>${esc(error.message)}</p></div><button type="button" class="modal-close" data-close-modal aria-label="Tutup">×</button></div>
          <div class="modal-body"><button type="button" class="button button-primary" data-close-modal>Tutup</button></div>
        </div>
      </div>
    `;
  }
}

function bindModal(activity) {
  const root = document.getElementById('modal-root');
  root.querySelectorAll('[data-close-modal]').forEach((element) => {
    element.addEventListener('click', closeModal);
  });
  root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (event) => {
    if (event.target === event.currentTarget) closeModal();
  });

  const form = root.querySelector('#activity-form');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    const name = root.querySelector('#edit-name').value.trim();
    const date = root.querySelector('#edit-date').value;
    if (!name) {
      toast('Nama kegiatan wajib diisi.', 'error');
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Menyimpan…';
    try {
      await api(`/api/activities/${activity.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, date }),
      });
      closeModal();
      toast('Perubahan disimpan.');
      loadViewContent({ quiet: true });
    } catch (error) {
      toast(error.message, 'error');
      submit.disabled = false;
      submit.textContent = 'Simpan';
    }
  });

  root.querySelector('[data-delete-activity]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const otherGroups = isGroupAdmin()
      ? (activity.groups || []).filter((name) => name !== currentGroup())
      : [];
    const mixedWarning = otherGroups.length > 0
      ? ` Kegiatan ini juga diikuti kelompok ${otherGroups.join(', ')}; seluruh peserta dari kelompok tersebut ikut terhapus.`
      : '';
    if (!window.confirm(`Hapus kegiatan “${activity.name}”? Foto dan daftar hadirnya juga akan dihapus.${mixedWarning}`)) return;
    button.disabled = true;
    button.textContent = 'Menghapus…';
    try {
      await api(`/api/activities/${activity.id}`, { method: 'DELETE' });
      closeModal();
      toast('Kegiatan dihapus.');
      loadViewContent({ quiet: true });
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = 'Hapus kegiatan';
    }
  });
}

/* ---------- Export & copy ---------- */

async function exportCsv(type) {
  const params = rangeParams();
  toast('Menyiapkan file CSV…');
  try {
    const response = await fetch(apiUrl(`/api/export/${type}.csv?${params.toString()}`), {
      credentials: 'include',
    });
    if (response.status === 401) {
      window.location.replace(loginPageUrl());
      return;
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Gagal mengunduh CSV.');
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match ? match[1] : `${type}-${state.range.from}-${state.range.to}.csv`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    toast(error.message || 'Gagal mengunduh CSV.', 'error');
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  toast('Teks disalin.');
}

/* ---------- Events ---------- */

main.addEventListener('click', (event) => {
  const preset = event.target.closest('[data-preset]');
  if (preset) {
    state.range = rangeForPreset(preset.dataset.preset);
    route();
    return;
  }

  if (event.target.closest('[data-apply-range]')) {
    const from = document.getElementById('from-date')?.value;
    const to = document.getElementById('to-date')?.value;
    if (!from || !to) {
      toast('Isi tanggal awal dan akhir.', 'error');
      return;
    }
    state.range = { preset: 'custom', from, to };
    route();
    return;
  }

  const exportButton = event.target.closest('[data-export]');
  if (exportButton) {
    exportCsv(exportButton.dataset.export);
    return;
  }

  if (event.target.closest('[data-load-more]')) {
    loadMoreActivities();
    return;
  }

  if (event.target.closest('[data-retry]')) {
    if (!state.me) {
      window.location.reload();
      return;
    }
    loadViewContent();
    return;
  }

  if (event.target.closest('[data-reset-filters]')) {
    state.q = '';
    state.angkatan = '';
    state.group = '';
    route();
    return;
  }

  const copyButton = event.target.closest('[data-copy-target]');
  if (copyButton) {
    const target = document.getElementById(copyButton.dataset.copyTarget);
    if (target) copyText(target.textContent);
    return;
  }

  const card = event.target.closest('[data-activity-id]');
  if (card) {
    openActivity(Number(card.dataset.activityId));
  }
});

main.addEventListener('input', (event) => {
  if (event.target.id === 'search-input') {
    debounceSearch(event.target.value);
  }
});

main.addEventListener('change', (event) => {
  if (event.target.id === 'angkatan-filter') {
    state.angkatan = event.target.value;
    loadViewContent({ quiet: true });
  }
  if (event.target.id === 'group-filter') {
    state.group = event.target.value;
    loadViewContent({ quiet: true });
  }
  if (event.target.id === 'from-date' || event.target.id === 'to-date') {
    state.range = { ...state.range, preset: 'custom' };
  }
});

main.addEventListener('keydown', (event) => {
  const card = event.target.closest('[data-activity-id]');
  if (!card) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openActivity(Number(card.dataset.activityId));
  }
});

document.getElementById('logout-button')?.addEventListener('click', async () => {
  try {
    await api('/api/logout', { method: 'POST' });
  } catch {
    // tetap arahkan ke login
  }
  window.location.replace(loginPageUrl());
});

/* ---------- Init ---------- */

async function init() {
  try {
    state.me = await api('/api/me');
  } catch (error) {
    if (error?.message !== 'Sesi berakhir.') {
      main.innerHTML = errorContent(error?.message || 'Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.');
    }
    return;
  }

  state.range = {
    preset: '30',
    from: addDays(state.me.today, -29),
    to: state.me.today,
  };
  updateBotStatus();
  updateUserChip();

  window.addEventListener('hashchange', route);
  await route();
}

init();
