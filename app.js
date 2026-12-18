function computePercents(loads){
  const result = {};

  Object.entries(loads || {}).forEach(([id, value]) => {
    const n = parseFloat(value);
    if(!Number.isFinite(n)) return;

    result[id] = Math.max(5, Math.min(100, Math.round(n)));
  });

  return result;
}


const BUILTIN_IDS=Object.keys(EX);

function sortedExerciseEntries(){
  return Object.entries(EX).sort((a,b)=>getExerciseName(a[0]).localeCompare(getExerciseName(b[0]), getLang()));
}
function muscleSummary(muscles){
  if(!muscles) return '';
  let entries;
  if(Array.isArray(muscles)) entries = muscles.map(id=>[id,null]);
  else entries = Object.entries(muscles);
  return entries.map(([id,pct])=>{
    const name = getMuscleName(id);
    return pct!=null ? `${name} ${pct}%` : name;
  }).join(', ');
}
// Локализованные дни и месяцы (перекрываем статические из data.js)
/* ---------- Markers ---------- */
function getMarkerName(marker) {
  const lang = getLang();
  const entry = MARKER_I18N[marker];
  if (entry && entry[lang]) return entry[lang];
  return marker; // fallback на оригинал
}
function getExerciseMarkers(exId){
  try{
    const all = JSON.parse(localStorage.getItem('exerciseMarkers')||'{}');
    // если пользователь явно сохранял массив (даже пустой) — он главнее
    if(Array.isArray(all[exId])) return all[exId];
    // иначе — дефолт из exercises.js
    const def = EX[exId] && EX[exId].markers;
    return Array.isArray(def) ? def : [];
  }catch(e){
    const def = EX[exId] && EX[exId].markers;
    return Array.isArray(def) ? def : [];
  }
}
function setExerciseMarkers(exId, markers){
  try{
    const all = JSON.parse(localStorage.getItem('exerciseMarkers')||'{}');
    if(Array.isArray(markers)){
      all[exId] = markers.slice();    // и [] тоже — это "пользователь стёр"
    }else{
      delete all[exId];
    }
    localStorage.setItem('exerciseMarkers', JSON.stringify(all));
  }catch(e){}
}
function parseMarkers(str){
  return (str||'').split(',').map(s=>s.trim()).filter(Boolean);
}
function getAllUsedMarkers(){
  const set = new Set();
  Object.values(EX).forEach(ex => {
    if(Array.isArray(ex.markers)) ex.markers.forEach(m => m && set.add(m));
  });
  try{
    const all = JSON.parse(localStorage.getItem('exerciseMarkers')||'{}');
    Object.values(all).forEach(arr => {
      if(Array.isArray(arr)) arr.forEach(m => m && set.add(m));
    });
  }catch(e){}
  return [...set].sort((a,b) => getMarkerName(a).localeCompare(getMarkerName(b), getLang()));
}

/* -------- Default markers seeding (from legend file) -------- */



/* Simple display-only chips (used in add-form previews etc.) */
function markersChipsHtml(markers, q){
  if(!markers || !markers.length) return '';
  const ql = q ? q.toLowerCase() : '';
  return markers.map(m=>{
    const displayName = getMarkerName(m);
    const hit = ql && (m.toLowerCase().includes(ql) || displayName.toLowerCase().includes(ql));
    return `<span class="marker-chip${hit?' hit':''}">${escapeHtml(displayName)}</span>`;
  }).join('');
}

/* Read-only chips for training view */
function renderMarkerChipsOnly(exId){
  const markers = getExerciseMarkers(exId);
  if(!markers.length) return '';
  return `<div style="margin-bottom:6px;display:flex;flex-wrap:wrap;gap:3px">${markers.map(m=>`<span class="marker-chip">${escapeHtml(getMarkerName(m))}</span>`).join('')}</div>`;
}

/* Interactive marker cells with [+] — used in search, stats, plan */
let markerModalExId = null;

function renderMarkerCells(exId, opts){
  opts = opts || {};
  const q = opts.q ? opts.q.toLowerCase() : '';
  const markers = getExerciseMarkers(exId);
  const chips = markers.map(m => {
    const enc = encodeURIComponent(m);
    const displayName = getMarkerName(m);
    const isHit = q && (m.toLowerCase().includes(q) || displayName.toLowerCase().includes(q));
    const hitStyle = isHit ? 'background:#f0c86033;border:1px solid #f0c860;' : '';
    return `<span class="marker-chip" style="cursor:pointer;padding-right:5px;${hitStyle}" onclick="event.stopPropagation();removeMarkerConfirm('${exId}', decodeURIComponent('${enc}'), this)" title="${t('markers.removeTitle')}">${escapeHtml(displayName)} <span style="opacity:.55">×</span></span>`;
  }).join(' ');
  const addBtn = `<span class="marker-chip" style="cursor:pointer;background:#223a22;color:#9f9;border:1px dashed #4a7a4a" onclick="event.stopPropagation();openMarkerModal('${exId}')" title="${t('markers.addTitle')}">+</span>`;
  const marginTop = opts.marginTop !== false ? '4px 0' : '0';
  return `<div style="display:flex;flex-wrap:wrap;gap:3px;align-items:center;margin:${marginTop}">${chips}${chips ? ' ' : ''}${addBtn}</div>`;
}

function openMarkerModal(exId, focusInput){
  if(!exId) return;
  markerModalExId = exId;
  const old = document.getElementById('marker-modal');
  if(old) old.remove();
  document.body.insertAdjacentHTML('beforeend', renderMarkerModal(exId));
  if(focusInput){
    setTimeout(()=>{
      const inp = document.getElementById('marker-new-input');
      if(inp) inp.focus();
    }, 50);
  }
}

function closeMarkerModal(skipRender){
const modal = document.getElementById('marker-modal');
markerModalExId = null;
animateModalClose(modal, () => { if(!skipRender) render(); });
}

function refreshMarkerModal(focusInput){
  if(!markerModalExId) return;
  const exId = markerModalExId;
  const old = document.getElementById('marker-modal');
  if(old) old.remove();
  document.body.insertAdjacentHTML('beforeend', renderMarkerModal(exId));
  const fresh = document.getElementById('marker-modal');
if(fresh) fresh.classList.add('modal-no-anim'); // без повторного "попа" при каждом toggle
  if(focusInput){
    setTimeout(()=>{
      const inp = document.getElementById('marker-new-input');
      if(inp) inp.focus();
    }, 30);
  }
}

function renderMarkerModal(exId){
  const allMarkers = getAllUsedMarkers();
  const currentMarkers = getExerciseMarkers(exId);
  const exName = getExerciseName(exId);
  const chipsHtml = allMarkers.length
    ? allMarkers.map(m => {
      const isOn = currentMarkers.includes(m);
      const enc = encodeURIComponent(m);
      const displayName = getMarkerName(m);
      return `<button onclick="toggleMarkerOnEx(decodeURIComponent('${enc}'))" style="padding:5px 12px;border-radius:5px;font-size:13px;cursor:pointer;border:1px solid ${isOn?'#4a7a4a':'#333'};background:${isOn?'#2a5a2a':'#222'};color:${isOn?'#9f9':'#ddd'}">${isOn?'✓ ':''}${escapeHtml(displayName)}</button>`;
    }).join('')
    : `<span style="color:#666;font-size:12px">${t('markers.none')}</span>`;
  return `<div id="marker-modal" onclick="if(event.target===this)closeMarkerModal()" style="position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:1000;display:flex;align-items:flex-end;justify-content:center">
    <div onclick="event.stopPropagation()" style="background:#1a1a1a;border:1px solid #333;border-radius:12px 12px 0 0;width:100%;max-width:600px;max-height:85vh;overflow-y:auto;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px))">
     <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <strong style="font-size:15px">${t('markers.title')} ${escapeHtml(exName)}</strong>
        <button onclick="closeMarkerModal()" style="background:transparent;border:none;color:#888;font-size:22px;cursor:pointer;padding:0 6px;line-height:1">×</button>
            </div>
      <div style="font-size:12px;color:#888;margin-bottom:8px">${t('markers.allUsed')}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px">${chipsHtml}</div>
      <div style="font-size:12px;color:#888;margin-bottom:6px">${t('markers.addNew')}</div>
      <div style="display:flex;gap:6px">
        <input type="text" id="marker-new-input" placeholder="${t('markers.newPlaceholder')}" autocomplete="off" style="flex:1;background:#111;border:1px solid #333;color:#e8e8e8;padding:8px 10px;border-radius:6px;font-size:14px" onkeydown="if(event.key==='Enter'){event.preventDefault();addNewMarkerFromModal()}">
        <button onclick="addNewMarkerFromModal()" style="padding:8px 14px;background:#2a5a2a;border:1px solid #3a7a3a;color:#e8e8e8;border-radius:6px;font-size:14px;cursor:pointer">${t('markers.addButton')}</button>
      </div>
      <div style="font-size:11px;color:#666;margin-top:14px;text-align:center">${t('markers.clickToToggle')}</div>
    </div>
  </div>`;
}

/* ---------- Changelog (история версий) ---------- */

// Получение перевода пункта истории обновлений
function getChangelogText(change) {
  if (typeof change === 'string') return change;

  const lang = getLang();

  return change?.[lang] || change?.ru || change?.en || '';
}

function renderChangelogModal(filter){
const list = getChangelogEntries();
const appVersion = getAppVersion();
let entries = list;
let isNew = false;
let fromVersion = null;

if(filter && typeof filter === 'object'){
entries = (Array.isArray(filter.entries) && filter.entries.length) ? filter.entries : list;
isNew = filter.mode === 'new';
fromVersion = filter.from || null;
} else if(typeof filter === 'string' && filter.startsWith('since:')){
const sinceVer = filter.slice(6);
const idx = list.findIndex(e => String(e.version) === String(sinceVer));
if(sinceVer && idx > 0){ entries = list.slice(0, idx); isNew = true; fromVersion = sinceVer; }
}
if(!entries.length) entries = list;

const title = isNew ? t('changelog.whatsNew') : t('changelog.title');
const latest = entries[0] || {};
const body = entries.map((e, i) => {
const isCurrent = String(e.version) === String(appVersion);
const changes = Array.isArray(e.changes) ? e.changes : [];
return `
<section class="cl-version${i === 0 ? ' is-latest' : ''}">
<div class="cl-version-head">
<strong>v${escapeHtml(e.version)}</strong>
${isCurrent ? `<span class="cl-badge">${t('changelog.current')}</span>` : ''}
<span class="cl-version-date">${escapeHtml(clDate(e.date))}</span>
</div>
<ul class="cl-changes">
${changes.map((c, j) => `<li style="animation-delay:${Math.min(j * 45 + i * 60, 500)}ms"><i></i><span>${escapeHtml(getChangelogText(c))}</span></li>`).join('')}
</ul>
</section>`;
}).join('');

return `
<div id="changelog-modal" onclick="if(event.target===this)closeChangelogModal()" style="position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:1000;display:flex;align-items:center;justify-content:center">
<div class="cl-panel" onclick="event.stopPropagation()">
<div class="cl-head">
<div style="min-width:0;flex:1">
<span class="cl-kicker${isNew ? '' : ' is-history'}">${isNew ? clText('Новая версия','New version') : clText('История версий','Version history')}</span>
<h2>${title}</h2>
<div class="cl-head-meta">
<span class="cl-version-pill">v${escapeHtml(latest.version || appVersion)}</span>
<span class="cl-date">${escapeHtml(clDate(latest.date))}</span>
${fromVersion ? `<span class="cl-since">${clText('с','since')} v${escapeHtml(fromVersion)}</span>` : ''}
</div>
</div>
<button class="cl-close" onclick="closeChangelogModal()" aria-label="${t('common.close')}">×</button>
</div>
<div class="cl-body">${body}</div>
<div class="cl-foot">
${isNew ? `<button class="cl-btn" onclick="openChangelogAll()">${clText('Вся история','Full history')}</button>` : ''}
<button class="cl-btn primary" onclick="closeChangelogModal()">${isNew ? clText('Понятно','Got it') : t('common.close')}</button>
</div>
</div>
</div>`;
}

function openChangelogAll() {
  const old = document.getElementById('changelog-modal');
  if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', renderChangelogModal('all'));
}

function openChangelogSinceLast(){
const data = getUnseenChangelog();
if(!data || !data.entries.length) return false;
const old = document.getElementById('changelog-modal');
if(old) old.remove();
document.body.insertAdjacentHTML('beforeend', renderChangelogModal({
mode:'new', entries:data.entries, from:data.from
}));
markChangelogSeen();
return true;
}
function closeChangelogModal(){
const modal = document.getElementById('changelog-modal');
markChangelogSeen();
animateModalClose(modal, () => {
setTimeout(maybeShowTournamentDailyPopup, 220);
});
}

/* ============================================================
   АВТОПОКАЗ ИЗМЕНЕНИЙ ПРИ НОВОЙ ВЕРСИИ
============================================================ */
const CHANGELOG_SEEN_KEY = 'lastSeenVersion';
const CHANGELOG_QUEUE_LIMIT = 80;
let __clQueueTimer = null;
let __clQueueTries = 0;

function clText(ru, en){ return getLang() === 'ru' ? ru : en; }

function getChangelogEntries(){
return (typeof CHANGELOG !== 'undefined' && Array.isArray(CHANGELOG)) ? CHANGELOG : [];
}

function getAppVersion(){
return (typeof APP_VERSION !== 'undefined' && APP_VERSION) ? String(APP_VERSION) : '';
}

function clDate(value){
const s = String(value || '');
if(/^\d{4}-\d{2}-\d{2}$/.test(s)){
const d = new Date(s + 'T12:00:00');
if(!Number.isNaN(d.getTime())){
return d.toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-US', {
day:'2-digit', month:'long', year:'numeric'
});
}
}
return s;
}

function hasExistingUserData(){
try{
return !!(
localStorage.getItem('tutorialSeen') ||
localStorage.getItem('planConfigured') ||
localStorage.getItem('lastBackupDate') ||
Object.keys(store.logs || {}).length
);
}catch(e){ return false; }
}

function markChangelogSeen(){
const v = getAppVersion();
if(!v) return;
try{ localStorage.setItem(CHANGELOG_SEEN_KEY, v); }catch(e){}
}

// Что показать: null — ничего нового; {entries, from} — список непросмотренных версий
function getUnseenChangelog(){
const list = getChangelogEntries();
const version = getAppVersion();
if(!list.length || !version) return null;

let seen = null;
try{ seen = localStorage.getItem(CHANGELOG_SEEN_KEY); }catch(e){}

if(!seen){
// Чистая установка — молча фиксируем версию, обучение важнее
if(!hasExistingUserData()){ markChangelogSeen(); return null; }
// Пользователь уже жил с приложением, но метки нет — показываем текущую версию
return { entries: list.slice(0, 1), from: null };
}
if(String(seen) === version) return null;

const idx = list.findIndex(e => String(e.version) === String(seen));
if(idx > 0) return { entries: list.slice(0, idx), from: seen };
if(idx === 0){ markChangelogSeen(); return null; }
return { entries: list.slice(0, Math.min(3, list.length)), from: seen };
}

function changelogBlocked(){
if(document.hidden) return true;
if(document.getElementById('rest-modal')) return true;
if(document.getElementById('changelog-modal')) return true;
if(document.getElementById('app-update-modal')) return true;
if(document.getElementById('bw-prompt-modal')) return true;
if(document.getElementById('tutorial-modal')) return true;
if(typeof tutorialState !== 'undefined' && tutorialState.active) return true;
if(document.getElementById('tournament-daily-popup')) return true;
if(document.getElementById('tournament-final-popup')) return true;
if(document.getElementById('rating-modal')) return true;
if(document.getElementById('challenges-modal')) return true;
if(document.getElementById('fortune-modal')) return true;
if(document.getElementById('marker-modal')) return true;
if(document.getElementById('move-modal')) return true;
const adhoc = document.getElementById('adhoc-modal');
if(adhoc && adhoc.style.display !== 'none') return true;
if(typeof needsOnboarding === 'function' && needsOnboarding()) return true;
if(typeof view !== 'undefined' && view === 'onboarding') return true;
return false;
}

function queueChangelogCheck(delay){
if(__clQueueTimer) return;
if(__clQueueTries >= CHANGELOG_QUEUE_LIMIT) return;
__clQueueTries++;
__clQueueTimer = setTimeout(() => {
__clQueueTimer = null;
maybeShowChangelogPopup();
}, delay || 700);
}

function maybeShowChangelogPopup(){
if(!getUnseenChangelog()){
__clQueueTries = 0;
if(__clQueueTimer){ clearTimeout(__clQueueTimer); __clQueueTimer = null; }
return false;
}
if(changelogBlocked()){ queueChangelogCheck(800); return false; }
__clQueueTries = 0;
if(__clQueueTimer){ clearTimeout(__clQueueTimer); __clQueueTimer = null; }
return openChangelogSinceLast();
}

document.addEventListener('keydown', e => {
if(e.key !== 'Escape') return;
if(document.getElementById('changelog-modal')){ closeChangelogModal(); return; }
if(document.getElementById('app-update-modal')) dismissAppUpdateModal();
});

/* ---------- Обновление PWA: новая версия на сервере ---------- */
let __swRegistration = null;
let __swUpdateWorker = null;
let __swReloading = false;
let __swUpdateCheckAt = 0;

function showAppUpdateModal(worker){
if(document.getElementById('app-update-modal')) return;
if(typeof tutorialState !== 'undefined' && tutorialState.active) return;
__swUpdateWorker = worker || null;
document.body.insertAdjacentHTML('beforeend', `
<div id="app-update-modal" onclick="if(event.target===this)dismissAppUpdateModal()" style="position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:10300;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box">
<div class="cl-panel" onclick="event.stopPropagation()" style="max-width:360px">
<div style="padding:20px 18px 6px">
<div class="cl-update-icon">🔄</div>
<h2 style="margin:0 0 8px;font-size:18px;text-align:center">${clText('Доступна новая версия','A new version is available')}</h2>
<div class="cl-update-text">${clText(
'Обнови приложение — после перезапуска откроется список изменений.',
'Update the app — the list of changes will open right after it restarts.'
)}</div>
</div>
<div class="cl-foot">
<button class="cl-btn" onclick="dismissAppUpdateModal()">${clText('Позже','Later')}</button>
<button class="cl-btn primary" id="app-update-apply" onclick="applyAppUpdate()">${clText('Обновить','Update')}</button>
</div>
</div>
</div>`);
}

function dismissAppUpdateModal(){
animateModalClose(document.getElementById('app-update-modal'));
}

function applyAppUpdate(){
const btn = document.getElementById('app-update-apply');
if(btn){ btn.disabled = true; btn.textContent = clText('Обновляем…','Updating…'); }
try{ if(__swUpdateWorker) __swUpdateWorker.postMessage({ type:'SKIP_WAITING' }); }catch(e){}
setTimeout(() => {
if(__swReloading) return;
__swReloading = true;
location.reload();
}, 900);
}

function initAppUpdateWatcher(reg){
__swRegistration = reg;
if(!reg) return;
const track = worker => {
if(!worker) return;
worker.addEventListener('statechange', () => {
if(worker.state === 'installed' && navigator.serviceWorker.controller){
showAppUpdateModal(worker);
}
});
};
if(reg.waiting && navigator.serviceWorker.controller) showAppUpdateModal(reg.waiting);
track(reg.installing);
reg.addEventListener('updatefound', () => track(reg.installing));
navigator.serviceWorker.addEventListener('controllerchange', () => {
if(__swReloading) return;
__swReloading = true;
location.reload();
});
}

function checkAppUpdate(){
if(!__swRegistration || document.hidden) return;
const now = Date.now();
if(now - __swUpdateCheckAt < 60000) return;
__swUpdateCheckAt = now;
try{ __swRegistration.update().catch(() => {}); }catch(e){}
}

function toggleMarkerOnEx(marker){
  if(!markerModalExId) return;
  const cur = getExerciseMarkers(markerModalExId);
  if(cur.includes(marker)){
    setExerciseMarkers(markerModalExId, cur.filter(m=>m !== marker));
  } else {
    setExerciseMarkers(markerModalExId, [...cur, marker]);
  }
  refreshMarkerModal(false);
}

function addNewMarkerFromModal(){
  if(!markerModalExId) return;
  const inp = document.getElementById('marker-new-input');
  if(!inp) return;
  const val = inp.value.trim();
  if(!val) return;
  const cur = getExerciseMarkers(markerModalExId);
  if(!cur.includes(val)) setExerciseMarkers(markerModalExId, [...cur, val]);
  refreshMarkerModal(true);
}

function removeMarkerConfirm(exId, marker, chipEl){
const exName = getExerciseName(exId);
if(!confirm(t('common.deleteMarker', {marker, exName}))) return;
const apply = () => {
const cur = getExerciseMarkers(exId).filter(m => m !== marker);
setExerciseMarkers(exId, cur);
if(markerModalExId === exId){
const modal = document.getElementById('marker-modal');
if(modal) modal.remove();
markerModalExId = null;
}
render();
};
if(chipEl && !__smReduce()){
chipEl.classList.add('chip-out');
setTimeout(apply, 170);
} else apply();
}

document.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && document.getElementById('marker-modal')){
    closeMarkerModal();
  }
});

/* ---------- Muscle picker ---------- */
function renderMusclePicker(loadsOrIds, prefix){
  let loads = {};
  if(Array.isArray(loadsOrIds)){
  loadsOrIds.forEach(id=>{loads[id]=50});
}
  else if(loadsOrIds && typeof loadsOrIds==='object'){ loads = loadsOrIds; }
  const renderGroup = (g)=>{
    const isChecked = g.id in loads;
    const loadVal = isChecked
  ? Math.max(5, Math.min(100, Number(loads[g.id]) || 50))
  : 50;
    const active = v=>loadVal===v?'preset-active':'';
    return `
      <div style="margin-bottom:10px">
        <label class="day-chk" style="margin:0">
          <input type="checkbox" class="${prefix}-chk" data-mid="${g.id}" ${isChecked?'checked':''}
            onchange="muscleToggle('${prefix}','${g.id}',this.checked)"> ${getMuscleName(g.id)} </label>
        <div class="${prefix}-load" data-mid="${g.id}" style="display:${isChecked?'block':'none'};margin-left:22px;margin-top:6px">
          <div class="muscle-load-row" style="margin:0">
            <div class="form-row" style="margin-bottom:6px">
              <button type="button" class="preset-btn ${active(80)}"
  data-val="80" onclick="musclePreset('${prefix}','${g.id}',80)">
  ${t('muscle.high')}
</button>

<button type="button" class="preset-btn ${active(50)}"
  data-val="50" onclick="musclePreset('${prefix}','${g.id}',50)">
  ${t('muscle.medium')}
</button>

<button type="button" class="preset-btn ${active(20)}"
  data-val="20" onclick="musclePreset('${prefix}','${g.id}',20)">
  ${t('muscle.low')}
</button>
            </div>
            <div class="slider-wrap">
              <input type="range" min="5" max="100" step="1"
                class="${prefix}-slider" data-mid="${g.id}"
                oninput="muscleSliderInput('${prefix}','${g.id}',this.value)">
              <span class="${prefix}-val load-val" data-mid="${g.id}">${loadVal}%</span>
            </div>
          </div>
        </div>
      </div>`;
  };

  let html='';
  MUSCLES.forEach(cat => {
  html += `<div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;margin:12px 0 6px">${t('muscle.'+cat.id)}</div>`;
  if(cat.id === 'arms'){
      cat.groups.filter(g => !FOREARM_IDS.includes(g.id)).forEach(g => {html += renderGroup(g)});
      const forearmGroups = cat.groups.filter(g => FOREARM_IDS.includes(g.id));
      if(forearmGroups.length){
        const selectedCount = forearmGroups.filter(g => g.id in loads).length;
        const expanded = selectedCount > 0;
        const hasClass = selectedCount > 0 ? ' has-selected' : '';
        const countLabel = selectedCount > 0 ? t('muscle.selected', {n: selectedCount}) : t('muscle.count', {n: forearmGroups.length});
    html += `<div class="forearm-header${hasClass}${expanded ? ' open' : ''}" onclick="toggleForearmSection('${prefix}')">
      <span class="fa-arrow" id="${prefix}-forearm-arrow">▸</span>
      <strong>${t('muscle.forearm')}</strong>
      <span class="fa-count">${countLabel}</span>
    </div>
        <div id="${prefix}-forearm-section" style="display:${expanded ? 'block' : 'none'}">
          ${forearmGroups.map(renderGroup).join('')}
        </div>`;
      }
    }else{
      cat.groups.forEach(g => {html += renderGroup(g)});
    }
  });
  return html;
}

function toggleForearmSection(prefix){
const el = document.getElementById(prefix + '-forearm-section');
const header = el ? el.previousElementSibling : null;
if(!el) return;
const hidden = el.style.display === 'none';
slideToggle(el, hidden);
if(header){
header.classList.toggle('open', hidden);
const checked = el.querySelectorAll(`.${prefix}-chk:checked`).length;
const total = el.querySelectorAll(`.${prefix}-chk`).length;
const countEl = header.querySelector('.fa-count');
if(countEl) countEl.textContent = checked > 0 ? t('muscle.selected', {n: checked}) : t('muscle.count', {n: total});
header.classList.toggle('has-selected', checked > 0);
}
}

function muscleToggle(prefix, mid, checked){
  const el = document.querySelector(`.${prefix}-load[data-mid="${mid}"]`);
  if(el) el.style.display = checked ? 'block' : 'none';
}
function musclePreset(prefix, mid, val){
  const slider = document.querySelector(`.${prefix}-slider[data-mid="${mid}"]`);
  const display = document.querySelector(`.${prefix}-val[data-mid="${mid}"]`);
  const buttons = document.querySelectorAll(`.${prefix}-load[data-mid="${mid}"] .preset-btn`);
  if(slider) slider.value = val;
  if(display) display.textContent = `${val}%`;
  buttons.forEach(b=>{ b.classList.toggle('preset-active', parseFloat(b.dataset.val)===val); });
}
function muscleSliderInput(prefix, mid, val){
  const v = parseFloat(val);
  const display = document.querySelector(`.${prefix}-val[data-mid="${mid}"]`);
  const buttons = document.querySelectorAll(`.${prefix}-load[data-mid="${mid}"] .preset-btn`);
  if(display) display.textContent = `${v}%`;
  buttons.forEach(b=>{ b.classList.toggle('preset-active', parseFloat(b.dataset.val)===v); });
}
function getMuscleLoads(prefix){
  const result = {};
  document.querySelectorAll(`.${prefix}-chk:checked`).forEach(chk=>{
    const mid = chk.dataset.mid;
    const slider = document.querySelector(`.${prefix}-slider[data-mid="${mid}"]`);
    const val = slider ? (parseFloat(slider.value) || 50) : 50;
    result[mid] = val;
  });
  return result;
}

function getMusclesFromEx(ex){
  if(!ex || !ex.muscles) return [];

  if(Array.isArray(ex.muscles)){
    return ex.muscles.map(id => ({
      id,
      loadFactor: 0.5
    }));
  }

  return Object.entries(ex.muscles)
    .map(([id, pct]) => {
      const n = parseFloat(pct);
      const safePct = Number.isFinite(n)
        ? Math.max(0, Math.min(100, n))
        : 0;

      return {
        id,
        loadFactor: safePct / 100
      };
    })
    .filter(item => item.loadFactor > 0);
}

/* 1 повторение ≈ 5 секунд удержания */
const SECONDS_PER_REP = 5;
function isTimeExercise(exId){
const ex = EX[exId];
return !!(ex && /сек/i.test(String(ex.reps || '')));
}
function repEquivalent(exId, reps){
const n = Number(reps) || 0;
return isTimeExercise(exId) ? n / SECONDS_PER_REP : n;
}

function findBlockChild(exId, blocks){
  // Упражнение всегда лежит прямым потомком какого-то блока (даже вложенного),
  // поэтому достаточно пройти по children всех блоков.
  for(const b of (blocks || [])){
    for(const c of (b.children || [])){
      if(c.type === 'exercise' && c.id === exId) return c;
    }
  }
  return null;
}

function getExSets(exId, logKey, dateStr){
// Конкретный экземпляр в плане на дату — у каждого вхождения свои подходы.
// '*' — добавленное вручную (adhoc), для него оставляем старую логику.
if(logKey && dateStr && !logKey.includes('*')){
const map = getPlanSetsMap(dateStr);
const n = map[logKey];
if(Number.isFinite(n) && n > 0) return n;
return EX[exId]?.sets || 4;
}
const own = ownPlanStore.get();
if(own && own.enabled){
const item = (own.items || []).find(it => it.id === exId);
if(item && Number.isFinite(item.sets) && item.sets > 0) return item.sets;
const child = findBlockChild(exId, own.blocks || []);
if(child && Number.isFinite(child.sets) && child.sets > 0) return child.sets;
}
return EX[exId]?.sets || 4;
}

function getPlanSetsMap(dateStr){
if(!__planSetsCache[dateStr]){
getPlan(new Date(dateStr+'T00:00:00')); // заполнит кэш
}
return __planSetsCache[dateStr] || {};
}

function getLoadColor(load){
  if(load > LOAD_ORANGE) return '#e85a5a';
  if(load > LOAD_YELLOW) return '#e8a860';
  if(load > LOAD_GREEN)  return '#e8c44d';
  return '#6ab06a';
}
function getLoadLabel(load){
  if(load > LOAD_ORANGE) return t('load.needRest');
  if(load > LOAD_YELLOW) return t('load.high');
  if(load > LOAD_GREEN)  return t('load.moderate');
  return t('load.recovered');
}



function renderBodyWeightHistoryHtml(){
const hist = getBodyWeightHistory().slice().reverse();
const rows = hist.length ? hist.map(e => `
<div class="hist-row" style="padding:6px 0;border-bottom:1px solid #2a2a2a">
<span style="color:#aaa;font-size:13px">${e.date}</span>
<span style="margin-left:auto;color:#e4c77f;font-weight:700;font-size:13px">${e.weight} ${t('common.kg')}</span>
<button class="pdel" style="color:#6ab0ff" title="${bwText('Изменить','Edit')}" onclick="editBodyWeightEntry('${e.date}')">✎</button>
<button class="pdel" title="${bwText('Удалить','Delete')}" onclick="deleteBodyWeightEntryConfirm('${e.date}')">✕</button>
</div>`).join('')
: `<div style="color:#666;font-size:12px;padding:6px 0">${bwText('Записей пока нет','No entries yet')}</div>`;
return `
<div style="font-size:12px;color:#888;margin:10px 0 6px;padding-top:10px;border-top:1px solid #2a2a2a">${bwText('История веса','Weight history')}</div>
<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
<input type="date" id="bw-hist-date" class="form-input" value="${fmt(todayDate())}" max="${fmt(todayDate())}" style="width:auto;flex:1 1 140px">
<input type="number" id="bw-hist-weight" class="form-input" min="30" max="250" step="0.5" placeholder="${t('common.kg')}" style="width:90px;flex:0 0 90px">
<button class="mini-btn" style="background:#2a5a2a;border-color:#3a7a3a" onclick="saveBodyWeightHistoryEntry()">${bwText('Записать','Save')}</button>
</div>
<div>${rows}</div>
${renderBodyWeightChartHtml()}`;
}


/* ---------- График истории веса ---------- */
function bwChartText(ru, en){ return getLang() === 'ru' ? ru : en; }

function collectBodyWeightChartData(){
const series = [{
key:'weight', agg:'avg',
color:'#5aa9e6', dash:TRAIN_CHART_DASHES[0],
label:bwChartText('Вес тела','Body weight'),
short:bwChartText('Вес','Weight'),
unit:t('common.kg')
}];
const hist = (typeof getBodyWeightHistory === 'function') ? getBodyWeightHistory() : [];
if(!hist.length){
const legacy = parseFloat(localStorage.getItem('bodyWeight'));
if(!Number.isFinite(legacy) || legacy <= 0) return { dates:[], days:{}, series };
const d = fmt(todayDate());
return { dates:[d], days:{ [d]:{ weight:legacy } }, series };
}
const span = trainChartSpan(hist[0].date, fmt(todayDate()), 1, 4000);
const days = {};
let idx = 0, cur = hist[0].weight;
span.forEach(d => {
while(idx < hist.length && hist[idx].date <= d){ cur = hist[idx].weight; idx++; }
days[d] = { weight:cur };
});
return { dates:span, days, series };
}

function renderBodyWeightChartHtml(){
registerTrainChart('bw-history', {
mode:'single',
defaultGran:'day',
defaultRange:90,
defaultAgg:'avg',
defaultSeries:'weight',
aggs:[
{ id:'record', key:'aggRecord' },
{ id:'avg',    key:'aggAvg' }
],
title:bwChartText('История веса','Weight history'),
sub:bwChartText('Вес, действовавший на каждую дату','Weight in effect on each date'),
emptyTitle:bwChartText('Пока нет записей веса','No weight entries yet'),
emptyHint:bwChartText('Добавь первую запись выше — график появится сразу.','Add your first entry above and the chart will appear.'),
totalMode:'days',
totalLabel:bwChartText('дней','days'),
collect:collectBodyWeightChartData,
cards:(data) => {
const r1 = v => Math.round(v * 10) / 10;
const kg = t('common.kg');
const hist = (typeof getBodyWeightHistory === 'function') ? getBodyWeightHistory() : [];
const last = hist.length ? hist[hist.length - 1] : null;
const buckets = data.buckets.filter(b => b.values.weight > 0);
const firstB = buckets[0];
const lastB = buckets[buckets.length - 1];
const delta = (firstB && lastB) ? r1(lastB.values.weight - firstB.values.weight) : 0;
const avg = buckets.length
? r1(buckets.reduce((s,b) => s + b.values.weight, 0) / buckets.length)
: 0;
return [
{
label:bwChartText('Текущий вес','Current weight'),
value:(last ? last.weight : getUserBodyWeight()) + ' ' + kg,
note:last
? bwChartText('запись от ','entry ') + trainChartDate(last.date)
: bwChartText('значение по умолчанию','default value')
},
{
label:bwChartText('Изменение за период','Change in period'),
value:(delta > 0 ? '+' : '') + delta + ' ' + kg,
note:(firstB && lastB)
? trainChartDate(firstB.start) + ' → ' + trainChartDate(lastB.end)
: '—'
},
{
label:bwChartText('Средний за период','Period average'),
value:avg + ' ' + kg,
note:buckets.length + ' ' + bwChartText('точек','points')
}
];
}
});
const w = trainChartInitialWidth();
return `<div style="margin-top:12px;padding-top:12px;border-top:1px solid #2a2a2a">
<div class="ability-stats is-standalone" data-tc-panel="bw-history">
${renderTrainChartPanel('bw-history', w)}
</div>
</div>`;
}

function saveBodyWeightHistoryEntry(){
const dateEl = document.getElementById('bw-hist-date');
const weightEl = document.getElementById('bw-hist-weight');
if(!dateEl || !weightEl) return;
const dateStr = dateEl.value;
if(!dateStr || dateStr > fmt(todayDate())){
alert(bwText('Укажи корректную дату (не в будущем)','Pick a valid date (not in the future)'));
return;
}
if(!setBodyWeightEntry(dateStr, parseFloat(weightEl.value))){
alert(t('settings.weightInvalid'));
return;
}
syncCreditsFromLogs();
showToast(t('settings.weightSaved'));
render();
}

function editBodyWeightEntry(dateStr){
const e = getBodyWeightHistory().find(x => x.date === dateStr);
if(!e) return;
const dateEl = document.getElementById('bw-hist-date');
const weightEl = document.getElementById('bw-hist-weight');
if(dateEl) dateEl.value = e.date;
if(weightEl){ weightEl.value = e.weight; weightEl.focus(); }
}

function deleteBodyWeightEntryConfirm(dateStr){
if(!confirm(bwText(
'Удалить запись веса за ' + dateStr + '? Прошлые расчёты будут пересчитаны.',
'Delete weight entry for ' + dateStr + '? Past calculations will be recomputed.'
))) return;
deleteBodyWeightEntry(dateStr);
syncCreditsFromLogs();
render();
}

/* ---------- История собственного веса ---------- */
const BW_HISTORY_KEY = 'bodyWeightHistoryV1';
let __bwHistCache = null;

function bwText(ru, en){ return getLang() === 'ru' ? ru : en; }

function getBodyWeightHistory(){
if(__bwHistCache) return __bwHistCache;
let list = [];
try{
const raw = JSON.parse(localStorage.getItem(BW_HISTORY_KEY) || '[]');
if(Array.isArray(raw)){
list = raw
.filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) && Number.isFinite(parseFloat(e.weight)))
.map(e => ({ date:String(e.date), weight:Math.round(parseFloat(e.weight)*10)/10 }))
.filter(e => e.weight >= 30 && e.weight <= 250);
}
}catch(e){}
const byDate = {};
list.forEach(e => { byDate[e.date] = e.weight; });
__bwHistCache = Object.keys(byDate).sort().map(d => ({ date:d, weight:byDate[d] }));
return __bwHistCache;
}

function saveBodyWeightHistory(list){
const byDate = {};
(list || []).forEach(e => {
if(!e || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date))) return;
const w = Math.round(parseFloat(e.weight)*10)/10;
if(!Number.isFinite(w) || w < 30 || w > 250) return;
byDate[String(e.date)] = w;
});
const clean = Object.keys(byDate).sort().map(d => ({ date:d, weight:byDate[d] }));
__bwHistCache = clean;
__fatigueLoadsCache = null;
try{
localStorage.setItem(BW_HISTORY_KEY, JSON.stringify(clean));
if(clean.length) localStorage.setItem('bodyWeight', String(clean[clean.length-1].weight));
else localStorage.removeItem('bodyWeight');
}catch(e){}
}

// Вес, действовавший на конкретную дату (последняя запись <= dateStr)
function getBodyWeightOn(dateStr){
const hist = getBodyWeightHistory();
if(!hist.length) return getUserBodyWeight();
if(!dateStr) return hist[hist.length-1].weight;
let w = hist[0].weight;
for(const e of hist){
if(e.date <= dateStr) w = e.weight;
else break;
}
return w;
}

function setBodyWeightEntry(dateStr, weight){
const w = Math.round(parseFloat(weight)*10)/10;
if(!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr)) || !Number.isFinite(w) || w < 30 || w > 250) return false;
const list = getBodyWeightHistory().filter(e => e.date !== dateStr);
list.push({ date:dateStr, weight:w });
saveBodyWeightHistory(list);
return true;
}

function deleteBodyWeightEntry(dateStr){
saveBodyWeightHistory(getBodyWeightHistory().filter(e => e.date !== dateStr));
}

// Миграция: старое единственное значение относим к самой ранней тренировке,
// чтобы уже посчитанная история не изменилась задним числом.
function migrateBodyWeightHistory(){
if(getBodyWeightHistory().length) return;
const legacy = parseFloat(localStorage.getItem('bodyWeight'));
if(!Number.isFinite(legacy) || legacy <= 0) return;
const dates = Object.keys(store.logs).sort();
saveBodyWeightHistory([{ date: dates[0] || fmt(todayDate()), weight: legacy }]);
}

// Единый источник массы тела пользователя (текущий вес)
function getUserBodyWeight(){
const hist = getBodyWeightHistory();
if(hist.length) return hist[hist.length-1].weight;
const weight = parseFloat(localStorage.getItem('bodyWeight'));
return Number.isFinite(weight) && weight > 0 ? weight : 75;
}

// Эффективный вес тела для упражнения.
// dateStr передан → вес на дату тренировки; не передан → текущий вес.
function getEffectiveBodyWeight(ex, exId, dateStr){
if(!ex) return 0;
const bodyWeight = dateStr ? getBodyWeightOn(dateStr) : getUserBodyWeight();
const configuredFactor = ex.bwFactor ?? (
typeof BW_FACTORS !== 'undefined' && exId ? BW_FACTORS[exId] : undefined
);
const factor = parseFloat(configuredFactor ?? 0.65);
return bodyWeight * (Number.isFinite(factor) && factor >= 0 ? factor : 0.65);
}

const EQUIPMENT_OPTIONS = [
{ id:'Гантели/Штанга/Гиря', labelKey:'eq.freeWeight' },
{ id:'Тренажер',            labelKey:'eq.machine' },
{ id:'Резинка',             labelKey:'eq.band' },
{ id:'Собственный вес',     labelKey:'weight.bwShort' }
];
function getWeightMode(exId){
  const ex = EX[exId];
  if(!ex) return 'total';

  // Пользовательская настройка имеет приоритет.
  if(ex.weightMode) return ex.weightMode;

  // Используем WEIGHT_MODES для встроенных упражнений.
  if(
    typeof WEIGHT_MODES !== 'undefined' &&
    WEIGHT_MODES[exId]
  ){
    return WEIGHT_MODES[exId];
  }

  // Резервное определение по маркерам.
  const markers = Array.isArray(ex.markers) ? ex.markers : [];

  const hasBW = markers.includes('Собственный вес');
  const hasFree = markers.includes('Гантели/Штанга/Гиря');
  const hasMach = markers.includes('Тренажер');
  const hasBand = markers.includes('Резинка');

  if(hasBW && !hasFree && !hasMach && !hasBand){
    return 'bodyweight';
  }

  return 'total';
}
function weightLabel(mode) {
  switch(mode) {
    case 'one': return t('weight.oneSide');
    case 'both': return t('weight.bothTotal');
    case 'bodyweight': return t('weight.addWeight');
    default: return t('weight.totalLabel');
  }
}

function weightHint(mode, exId) {
  const ex = EX[exId];
  const markers = (ex && Array.isArray(ex.markers)) ? ex.markers : [];
  switch(mode) {
    case 'one': return t('weight.oneHint');
    case 'both': return t('weight.bothHint');
    case 'bodyweight': return t('weight.bwHint');
    default: return t('weight.totalHint');
  }
}
function computeAllMuscleLoads(){
  const logs = store.logs;
  const todayStr = fmt(todayDate());
  const dates = Object.keys(logs).filter(d => {
    const day = logs[d];
    if(!day) return false;
    return Object.entries(day).some(([k,v]) =>
      !k.startsWith('_') && v && v.done && EX[logBaseId(k)] && !EX[logBaseId(k)].app
    );
  }).sort();
  const loads = {};
  Object.keys(MUSCLE_COEF).forEach(m => { loads[m] = 0; });
  if(!dates.length) return { loads, days: 0 };
  const muscleRecords = {};
  const start = new Date(dates[0] + 'T00:00:00');
  const cur = new Date(start);
  let days = 0;
  
  const TRANSITION_RESET   = 10;
    let loadsAtStartOfToday = null;
let trainedToday = null;        // мышцы, реально тренированные сегодня
let trainedYesterday = null;    // мышцы, тренированные вчера
let yesterdayWasSkip = false;   // был ли вчера пропуск
let todayIsSkip = false;        // сегодня — явный пропуск дня

  while(fmt(cur) <= todayStr){
    const dStr = fmt(cur);
    if(dStr === todayStr){
  loadsAtStartOfToday = { ...loads };
}
    const dayLog = logs[dStr] || {};

    // Явный пропуск дня — полный отдых для всех
        if(dayLog._skip){
      if(dStr === todayStr) todayIsSkip = true;
      Object.keys(loads).forEach(m => {
        const cfg = MUSCLE_COEF[m];
        if(!cfg) return;
        loads[m] = Math.max(0, loads[m] * cfg.recovery_rate - cfg.daily_subtraction);
        if(loads[m] < 0.02) loads[m] = 0;
      });
      cur.setDate(cur.getDate() + 1);
      days++;
      continue;
    }

    // 1. Базовое восстановление каждый день
    Object.keys(loads).forEach(m => {
      const cfg = MUSCLE_COEF[m];
      if(!cfg) return;
      loads[m] = loads[m] * cfg.recovery_rate;
    });

    // 2. Сессии
    const sessions = [];
    const trained = new Set();
    Object.entries(dayLog).forEach(([id, e]) => {
      if(id.startsWith('_') || !e || !e.done) return;
      const ex = EX[logBaseId(id)];
      if(!ex || ex.app) return;
      const muscles = getMusclesFromEx(ex);
      if(!muscles.length) return;
      sessions.push({
  id,
  log: e,
  muscles,
  weightMode: getWeightMode(logBaseId(id)),
  bwEffWeight: getEffectiveBodyWeight(ex, logBaseId(id), dStr),
});
    });

    sessions.forEach(s => {
      let tonnage = 0, maxW = 0;
      (s.log.sets || []).forEach(set => {
        if(!set) return;
        const r = repEquivalent(logBaseId(s.id), parseFloat(set.r));
        if(r <= 0) return;
            const w = parseFloat(set.w) || 0;
    // Если упражнение с собственным весом — суммируем eff.вес тела и доп.вес.
    const effW = (s.weightMode === 'bodyweight')
      ? s.bwEffWeight + (w > 0 ? w : 0)
      : (w > 0 ? w : 0);
    tonnage += effW * r;
    if(effW > maxW) maxW = effW;
      });
      if(tonnage <= 0) return;                 // ← ноль работы — не тренировка
      const wMult = s.weightMode === 'one' ? 2 : 1;
s.muscles.forEach(({ id, loadFactor }) => {
  trained.add(id);

  const effMaxW = maxW * wMult * loadFactor;
  const effTonnage = tonnage * wMult * loadFactor;
        const rec = muscleRecords[id] || { maxWeight: 0, maxTonnage: 0 };
        const rawWRatio = rec.maxWeight  > 0 ? effMaxW    / rec.maxWeight  : 1.0;
        const rawTRatio = rec.maxTonnage > 0 ? effTonnage / rec.maxTonnage : 1.0;
        if(rawWRatio > TRANSITION_RESET || rawTRatio > TRANSITION_RESET){
          muscleRecords[id] = { maxWeight: effMaxW, maxTonnage: effTonnage };
          return;
        }
        const wRatio = Math.min(rawWRatio, 3.0);
        const tRatio = rawTRatio;
        if(tRatio >= LOAD_THRESHOLD){
          const inc = wRatio * tRatio * LOAD_FACTOR;
          loads[id] = (loads[id] || 0) + Math.min(inc, 0.40);
        }
        if(effMaxW    > rec.maxWeight)  rec.maxWeight  = effMaxW;
        if(effTonnage > rec.maxTonnage) rec.maxTonnage = effTonnage;
        muscleRecords[id] = rec;
      });
    });

        // 3. Полный отдых для мышц, у которых сегодня не было фактической работы
    if(dStr < todayStr){
      Object.keys(loads).forEach(m => {
        if(trained.has(m)) return;
        const cfg = MUSCLE_COEF[m];
        if(!cfg) return;
        loads[m] = Math.max(0, loads[m] - cfg.daily_subtraction);
        if(loads[m] < 0.02) loads[m] = 0;
      });
    }

    if(dStr === todayStr) {
  trainedToday = new Set(trained);
} else {
  trainedYesterday = new Set(trained);
  yesterdayWasSkip = !!dayLog._skip;
}
cur.setDate(cur.getDate() + 1);
days++;
  }
    const dailyDeltas = {};

if (loadsAtStartOfToday) {
  Object.keys(loads).forEach(m => {
    // Изменение нагрузки за сегодня.
    // Восстановление предыдущих дней уже учтено
    // в основном цикле, повторно вычитать его нельзя.
    dailyDeltas[m] = loads[m] - (loadsAtStartOfToday[m] || 0);
  });
}

return { loads, days, dailyDeltas };
}



let __planSetsCache={};
let __fatigueLoadsCache=null;
let __exHistCache={};
let __steadyCache={};
const store={
get logs(){return JSON.parse(localStorage.getItem('logs')||'{}')},
set logs(v){localStorage.setItem('logs',JSON.stringify(v));__planSetsCache={};__fatigueLoadsCache=null;__exHistCache={};__steadyCache={};},
};
const customStore={
  get list(){return JSON.parse(localStorage.getItem('customEx')||'[]')},
  set list(v){localStorage.setItem('customEx',JSON.stringify(v))},
};
const ownPlanStore={
get(){try{return JSON.parse(localStorage.getItem('ownPlan')||'null')}catch(e){return null}},
set(v){localStorage.setItem('ownPlan',JSON.stringify(v));__planSetsCache={};__steadyCache={};},
};

/* ---------- Rating styles ---------- */
(function injectRatingStyles(){
  if(document.getElementById('rating-styles')) return;

  const s = document.createElement('style');
  s.id = 'rating-styles';

  s.textContent = `
    .rating-open-row {
      display:flex;
      justify-content:flex-end;
      margin:-4px 0 10px;
    }

    .rating-open-btn {
      width:58px;
      height:58px;
      border-radius:50%;
      display:flex;
      flex-direction:column;
      align-items:center;
      justify-content:center;
      gap:2px;
      padding:0;
      background:#29251c;
      border:1px solid #92783e;
      color:#f0d17d;
      cursor:pointer;
      box-shadow:0 2px 10px rgba(0,0,0,.22);
      transition:transform .18s, background .18s;
    }

    .rating-open-btn:active {
      transform:scale(.94);
    }

    .rating-open-icon {
      font-size:19px;
      line-height:1;
    }

    .rating-open-label {
      font-size:9px;
      line-height:1;
    }

    .rating-modal-backdrop {
      position:fixed;
      inset:0;
      z-index:10050;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:16px;
      box-sizing:border-box;
      background:rgba(0,0,0,.78);
      animation:ratingFade .18s ease-out;
    }

    @keyframes ratingFade {
      from {opacity:0}
      to {opacity:1}
    }

    .rating-modal-panel {
      box-sizing:border-box;
      width:min(580px,100%);
      max-height:90vh;
      overflow:auto;
      padding:19px;
      border-radius:17px;
      background:#191919;
      border:1px solid #363636;
      color:#eee;
      box-shadow:0 12px 40px rgba(0,0,0,.45);
    }

    .rating-modal-head {
      display:flex;
      align-items:center;
      justify-content:space-between;
      margin-bottom:17px;
    }

    .rating-modal-head h2 {
      margin:0 0 4px;
      font-size:21px;
    }

    .rating-modal-head span {
      color:#888;
      font-size:12px;
    }

    .rating-modal-close {
      width:34px;
      height:34px;
      border-radius:50%;
      border:1px solid #444;
      background:#252525;
      color:#ccc;
      font-size:23px;
      cursor:pointer;
    }

    .rating-total-line {
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding:13px 15px;
  margin-bottom:10px;
  border-radius:10px;
  background:#29251c;
  border:1px solid #796337;
}

.rating-total-line span {
  color:#d6c18b;
  font-size:13px;
}

.rating-total-line strong {
  color:#f0d17d;
  font-size:25px;
  font-weight:800;
}

.rating-cards {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:8px;
  margin-bottom:16px;
}

    .rating-card {
      min-width:0;
      padding:12px 8px;
      border-radius:10px;
      background:#242424;
      border:1px solid #333;
      text-align:center;
    }

    .rating-card small {
      display:block;
      color:#999;
      font-size:10px;
      margin-bottom:7px;
    }

    .rating-card strong {
      display:block;
      color:#f0d17d;
      font-size:20px;
      overflow-wrap:anywhere;
    }

    .rating-next {
      font-size:13px;
      color:#aaa;
      margin:15px 0 4px;
    }

    .rating-next strong {
      color:#f0d17d;
    }

    .rating-scale-scroll {
  width:100%;
  overflow:hidden;
  padding-bottom:5px;
  box-sizing:border-box;
}

.rating-scale {
  position:relative;
  width:100%;
  min-width:0;
  height:88px;
  margin-top:9px;
  box-sizing:border-box;
}

.rating-track {
  position:absolute;
  top:17px;
  left:12px;
  right:12px;
  height:7px;
  border-radius:10px;
  background:#373737;
  overflow:hidden;
}

.rating-progress {
  height:100%;
  border-radius:10px;
  background:#c6a454;
  transition:width .3s ease;
}

.rating-ticks {
  position:absolute;
  top:0;
  bottom:0;
  left:12px;
  right:12px;
}

.rating-tick {
  position:absolute;
  top:8px;
  width:0;
  text-align:center;
}

.rating-tick i {
  display:block;
  width:2px;
  height:14px;
  margin:0 auto 6px;
  background:#888;
}

.rating-tick span {
  position:relative;
  display:block;
  white-space:nowrap;
  color:#ddd;
  font-size:9px;
  transform:translateX(-50%);
}

.rating-tick small {
  position:relative;
  display:block;
  white-space:nowrap;
  color:#d9bd79;
  font-size:9px;
  font-weight:700;
  margin-top:2px;
  transform:translateX(-50%);
}

.rating-tick:first-child span,
.rating-tick:first-child small {
  transform:translateX(0);
}

.rating-tick:last-child span,
.rating-tick:last-child small {
  transform:translateX(-100%);
}
/* Скрытие подписей, которые накладываются друг на друга */
.rating-tick-label-hidden span,
.rating-tick-label-hidden small {
  visibility: hidden !important;
}

/* Упражнения под основной шкалой */

.rating-exercises {
  margin-top:8px;
  padding-top:14px;
  border-top:1px solid #333;
}

.rating-exercises-title {
  margin-bottom:14px;
  color:#eee;
  font-size:14px;
  font-weight:700;
}

.rating-exercise {
  margin-bottom:15px;
}

.rating-exercise-top {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  margin-bottom:7px;
}

.rating-exercise-top strong {
  min-width:0;
  color:#ddd;
  font-size:12px;
  overflow-wrap:anywhere;
}

.rating-exercise-top span {
  flex:0 0 auto;
  color:#c6a454;
  font-size:11px;
  white-space:nowrap;
}

.rating-exercise-track {
  height:7px;
  border-radius:10px;
  background:#353535;
  overflow:hidden;
}

.rating-exercise-track > div {
  height:100%;
  border-radius:10px;
  background:#c6a454;
  transition:width .25s ease;
}

.rating-exercise-bottom {
  margin-top:4px;
  color:#777;
  font-size:10px;
  text-align:right;
}

.rating-no-exercises {
  color:#777;
  font-size:12px;
  padding:10px 0;
}

    

    .rating-modal-note {
      color:#888;
      font-size:11px;
      line-height:1.5;
      margin:12px 0 16px;
    }

    .rating-modal-done {
      width:100%;
      padding:11px;
      border-radius:9px;
      border:1px solid #555;
      background:#292929;
      color:#eee;
      cursor:pointer;
    }

    @media(max-width:420px) {
      .rating-modal-panel {
        padding:14px;
      }

      .rating-card {
        padding:10px 5px;
      }

      .rating-card strong {
        font-size:17px;
      }
    }

    @media(prefers-reduced-motion:reduce) {
      .rating-modal-backdrop,
      .rating-progress {
        animation:none !important;
        transition:none !important;
      }
    }
  `;

  document.head.appendChild(s);
})();

/* ---------- FLIP-анимация перемещений ---------- */
const __reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Анимация вкладок и форм ---------- */
(function injectAnimStyles(){
  if (document.getElementById('anim-styles')) return;
  const s = document.createElement('style');
  s.id = 'anim-styles';
  s.textContent = `
    @keyframes formExpand { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes tutorialPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(106,176,106,0.7); }
      50% { box-shadow: 0 0 0 12px rgba(106,176,106,0); }
    }
    #app.app-anim { animation: appFadeIn 0.22s ease-out; }
    [data-form-anim].form-anim { animation: formExpand 0.24s cubic-bezier(0.4, 0, 0.2, 1); }
    
    .tutorial-highlight {
      position: relative;
      z-index: 9998 !important;
      animation: tutorialPulse 1.5s infinite;
      outline: 3px solid #6ab06a !important;
      outline-offset: 2px;
      cursor: pointer !important;
    }
    .tutorial-tooltip {
      position: fixed;
      z-index: 10001;
      background: #1a3a1a;
      border: 2px solid #6ab06a;
      color: #e8e8e8;
      padding: 12px 16px;
      border-radius: 10px;
      max-width: 280px;
      font-size: 13px;
      line-height: 1.5;
      box-shadow: 0 4px 20px rgba(0,0,0,0.5);
      pointer-events: none;
    }
    .tutorial-tooltip::before {
  content: none;
}
    
    
.tutorial-controls {
  position: fixed;
  left: 50%;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 10003;

  display: flex;
  gap: 8px;
  width: min(480px, calc(100vw - 24px));

  pointer-events: none;
}

.tutorial-skip-btn {
  position: static;
  flex: 1 1 0;
  min-width: 0;
  min-height: 44px;

  background: #333;
  border: 1px solid #444;
  color: #ddd;
  padding: 10px 12px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 1.25;
  cursor: pointer;

  pointer-events: auto;
  touch-action: manipulation;
}

/* Оставляем место для нижней панели на телефонах */
body.tutorial-active #app {
  padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px)) !important;
}

/* Линия, соединяющая подсказку с нужным элементом */
.tutorial-connector-svg {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 10000;
  pointer-events: none;
  overflow: visible;
}

    @media (prefers-reduced-motion: reduce) {
      #app.app-anim, [data-form-anim].form-anim { animation: none !important; }
      .tutorial-highlight { animation: none !important; }
    }
  `;
  document.head.appendChild(s);
})();

let __animState = { view: null, form: null };
let __appAnimTimer = null;
function flipCapture(){
  const map = new Map();
  if (__reduceMotion) return map;
  document.querySelectorAll('[data-flip-key]').forEach(el => {
    const key = el.getAttribute('data-flip-key');
    if (!key) return;
    const r = el.getBoundingClientRect();
    map.set(key, { top: r.top, left: r.left });
  });
  return map;
}

function flipPlay(before){
if (!before || !before.size) return;
let matched = 0;
const entered = [];
document.querySelectorAll('[data-flip-key]').forEach(el => {
const key = el.getAttribute('data-flip-key');
if (!key) return;
const old = before.get(key);
if (!old) { entered.push(el); return; }
matched++;
const r = el.getBoundingClientRect();
const dx = old.left - r.left;
const dy = old.top - r.top;
if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
el.style.transition = 'none';
el.style.transform = `translate(${dx}px, ${dy}px)`;
el.style.willChange = 'transform';
void el.offsetWidth;
el.style.transition = 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)';
el.style.transform = '';
const cleanup = () => {
el.style.transition = '';
el.style.transform = '';
el.style.willChange = '';
};
el.addEventListener('transitionend', cleanup, { once: true });
setTimeout(cleanup, 450);
});
// Новые элементы на том же экране — мягко проявляются
if (matched > 0 && !__smReduce()) {
entered.forEach(el => {
if(el.classList.contains('done') || el.classList.contains('ex-cancelled')) return;
el.classList.add('flip-enter');
setTimeout(() => el.classList.remove('flip-enter'), 320);
});
}
}

/* ---------- Хелперы плавности ---------- */
let __calAnimDir = 0;        // направление листания календаря
let __blkJustOpened = null;  // блок, который только что раскрыли вручную

function __smReduce(){
  return (typeof __reduceMotion !== 'undefined')
    ? __reduceMotion
    : (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// Плавное закрытие модалки: анимация → удаление → колбэк
function animateModalClose(el, done){
  if(!el){ if(done) done(); return; }
  if(__smReduce()){ el.remove(); if(done) done(); return; }
  if(el.classList.contains('modal-closing')) return;
  el.classList.add('modal-closing');
  let finished = false;
  const fin = () => { if(finished) return; finished = true; el.remove(); if(done) done(); };
  el.addEventListener('animationend', fin, { once:true });
  setTimeout(fin, 260);
}

// Перезапуск анимации открытия (для повторно показываемых модалок)
function restartModalAnim(el){
  if(!el) return;
  el.classList.remove('modal-closing');
  el.classList.add('modal-no-anim');
  void el.offsetWidth;
  el.classList.remove('modal-no-anim');
}

// Плавное раскрытие/сворачивание блока с display:none
function slideToggle(el, show, cb){
  if(!el){ if(cb) cb(); return; }
  if(__smReduce()){ el.style.display = show ? 'block' : 'none'; if(cb) cb(); return; }
  if(show){
    el.style.display = 'block';
    const h = el.scrollHeight;
    el.style.overflow = 'hidden'; el.style.height = '0px'; el.style.opacity = '0';
    void el.offsetHeight;
    el.style.transition = 'height .3s cubic-bezier(.22,1,.36,1),opacity .25s';
    el.style.height = h + 'px'; el.style.opacity = '1';
    setTimeout(() => { el.style.transition=''; el.style.height=''; el.style.overflow=''; el.style.opacity=''; if(cb) cb(); }, 320);
  } else {
    el.style.overflow = 'hidden'; el.style.height = el.scrollHeight + 'px';
    void el.offsetHeight;
    el.style.transition = 'height .26s cubic-bezier(.22,1,.36,1),opacity .2s';
    el.style.height = '0px'; el.style.opacity = '0';
    setTimeout(() => { el.style.display='none'; el.style.transition=''; el.style.height=''; el.style.overflow=''; el.style.opacity=''; if(cb) cb(); }, 280);
  }
}

// Неблокирующие уведомления вместо alert
function showToast(msg, type){
  let box = document.getElementById('sm-toasts');
  if(!box){ box = document.createElement('div'); box.id = 'sm-toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = 'sm-toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  const kill = () => { if(!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 230); };
  el.onclick = kill;
  box.appendChild(el);
  setTimeout(kill, 2600);
}

// Анимированный счётчик для чисел с data-cu
function animateCounters(root){
  (root || document).querySelectorAll('[data-cu]').forEach(el => {
    const target = parseFloat(el.dataset.cu) || 0;
    if(__smReduce() || target <= 0){ el.textContent = String(target); return; }
    const t0 = performance.now(), dur = 650;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * e));
      if(p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function logBaseId(logKey){
  const i = logKey.search(/[~*]/);
  return i < 0 ? logKey : logKey.slice(0, i);
}
function fmt(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function todayDate(){const d=new Date();d.setHours(0,0,0,0);return d}

function customStartDate(c){
  if(c.schedule && c.schedule.startDate) return c.schedule.startDate;
  try{
    const ts=parseInt(String(c.id).slice(1),36);
    if(!isNaN(ts))return fmt(new Date(ts));
  }catch(e){}
  return '1970-01-01';
}
function syncCustomEx(){
  const list = customStore.list;
  let changed = false;

  list.forEach(c => {
    if(c.deleted) return;

    let muscles = c.muscles;

    // Однократный перевод старых пользовательских упражнений
    // в новую независимую шкалу процентов.
    if(c.muscleModelVersion !== 2){
      const legacyLoads =
        c.loads && typeof c.loads === 'object' && !Array.isArray(c.loads)
          ? Object.entries(c.loads)
          : [];

      let entries;

      if(legacyLoads.length){
        // Старые значения ползунков были в диапазоне 1–10.
        entries = legacyLoads.map(([id, val]) => [
          id,
          (parseFloat(val) || 5) * 10
        ]);
      } else if(Array.isArray(muscles)){
        entries = muscles.map(id => [id, 50]);
      } else {
        // Если исходных значений ползунков нет,
        // приблизительно восстанавливаем старые нормированные значения.
        entries = Object.entries(muscles || {}).map(([id, val]) => {
          const oldPct = Math.max(
            0,
            Math.min(100, parseFloat(val) || 0)
          );

          return [id, Math.sqrt(oldPct * 100)];
        });
      }

      muscles = {};

      entries.forEach(([id, val]) => {
        const num = parseFloat(val);
        if(!Number.isFinite(num)) return;

        muscles[id] = Math.max(
          5,
          Math.min(100, Math.round(num))
        );
      });

      c.muscles = muscles;
      c.loads = muscles;
      c.muscleModelVersion = 2;
      changed = true;
    }

    if(Array.isArray(muscles)){
      muscles = Object.fromEntries(
        muscles.map(id => [id, 50])
      );

      c.muscles = muscles;
      c.loads = muscles;
      c.muscleModelVersion = 2;
      changed = true;
    }

    if(!muscles || typeof muscles !== 'object'){
      muscles = {};
    }

    EX[c.id] = {
      name: c.name,
      app: !!c.app,
      sets: c.sets || 4,
      reps: c.reps || '12-15',
      muscles,
      weightMode: c.weightMode || 'total'
    };
  });

  if(changed){
    customStore.list = list;
  }
  __fatigueLoadsCache = null;
}
/* ============================================================
   МИГРАЦИЯ: delts → front_delts + side_delts
   Однократно перезаписывает старые сохранения.
   ============================================================ */
const DELTS_MIGRATION_KEY = 'deltsSplitMigrationV1';

function migrateDeltsToSubparts() {
  try {
    if (localStorage.getItem(DELTS_MIGRATION_KEY)) return; // уже мигрировано
  } catch(e) {}

  let changed = false;

  // ---------- 1. Пользовательские упражнения ----------
  const customs = customStore.list;
  customs.forEach(c => {
    if (c.deleted) return;
    const m = c.muscles;
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    if (m.delts === undefined) return;

    const oldVal = parseFloat(m.delts) || 0;
    delete m.delts;
    // Жимовые → передняя больше; махи → средняя больше.
    // Без контекста делим поровну с лёгким перекосом в переднюю.
    if (m.front_delts === undefined) m.front_delts = Math.round(oldVal * 0.7);
    if (m.side_delts  === undefined) m.side_delts  = Math.round(oldVal * 0.5);
    changed = true;
  });
  if (changed) customStore.list = customs;

  // ---------- 2. Состояние целей (goalsState) ----------
  try {
    const goalsRaw = localStorage.getItem('goalsStateV1');
    if (goalsRaw) {
      const goals = JSON.parse(goalsRaw);
      let goalsChanged = false;

      // abilities → muscleBest
      if (goals.abilities) {
        Object.values(goals.abilities).forEach(ab => {
          if (ab && ab.muscleBest && ab.muscleBest.delts !== undefined) {
            const v = ab.muscleBest.delts;
            delete ab.muscleBest.delts;
            if (ab.muscleBest.front_delts === undefined) ab.muscleBest.front_delts = v * 0.7;
            if (ab.muscleBest.side_delts  === undefined) ab.muscleBest.side_delts  = v * 0.5;
            goalsChanged = true;
          }
        });
      }

      // skills → normsPassed
      if (goals.skills) {
        Object.values(goals.skills).forEach(sk => {
          if (sk && sk.normsPassed && sk.normsPassed.delts !== undefined) {
            const passed = sk.normsPassed.delts;
            delete sk.normsPassed.delts;
            if (sk.normsPassed.front_delts === undefined) sk.normsPassed.front_delts = passed;
            if (sk.normsPassed.side_delts  === undefined) sk.normsPassed.side_delts  = passed;
            goalsChanged = true;
          }
        });
      }

      if (goalsChanged) localStorage.setItem('goalsStateV1', JSON.stringify(goals));
    }
  } catch(e) {}

  // ---------- 3. Отметка ----------
  try {
    localStorage.setItem(DELTS_MIGRATION_KEY, '1');
  } catch(e) {}
}

function isScheduleActive(schedule,date,startFallback){
  if(!schedule)return false;
  if(schedule.type==='none')return false;
  if(schedule.type==='delayAfterParent')return false;
  const startStr=schedule.startDate||startFallback;
  if(startStr){
    const start=new Date(startStr+'T00:00:00');
    const d=new Date(date);d.setHours(0,0,0,0);
    if(d<start)return false;
  }
  if(schedule.type==='everyday')return true;
  if(schedule.type==='days')return !!(schedule.days&&schedule.days.includes(date.getDay()));
  if(schedule.type==='even')return date.getDate()%2===0;
  if(schedule.type==='odd')return date.getDate()%2===1;
  if(schedule.type==='interval'){
    const startStr2 = schedule.startDate || '1970-01-01';
    const start=new Date(startStr2+'T00:00:00');
    const d=new Date(date);d.setHours(0,0,0,0);
    const diff=Math.floor((d-start)/86400000);
    return diff>=0&&diff%schedule.interval===0;
  }
  return false;
}
function scheduleSummary(schedule) {
  if (!schedule || schedule.type === 'none') return t('sched.none');
  if (schedule.type === 'everyday') return t('sched.everyday');
  if (schedule.type === 'even') return t('sched.even');
  if (schedule.type === 'odd') return t('sched.odd');
  if (schedule.type === 'days') {
    const names = WEEK_ORDER.filter(d => (schedule.days || []).includes(d)).map(d => dayShort(d));
    return names.length ? names.join(', ') : t('sched.none');
  }
  if (schedule.type === 'interval') return t('sched.interval', {n: schedule.interval});
  if (schedule.type === 'delayAfterParent') return t('sched.delay', {n: schedule.delayDays ?? 2});
  return t('sched.none');
}

function isDisabledOn(item, dateStr){
  if(!item || !item.disabled) return null;
  const periods = Array.isArray(item.disabled) ? item.disabled : [item.disabled];
  for(const p of periods){
    if(!p || !p.reason) continue;
    const fromOk = !p.from || dateStr >= p.from;
    const untilOk = !p.until || dateStr <= p.until;
    if(fromOk && untilOk) return p;
  }
  return null;
}
function isCurrentlyDisabled(item){
  return isDisabledOn(item, fmt(todayDate()));
}

// Дата окончания отдыха и оставшееся время
function disabledUntilLabel(until){
  if(!until) return t('disabled.noEnd');
  const [year, month, day] = until.split('-').map(Number);
  if(!year || !month || !day) return t('disabled.until', {date: escapeHtml(until)});
  const today = todayDate();
  const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const untilUTC = Date.UTC(year, month-1, day);
  const remaining = Math.max(0, Math.round((untilUTC - todayUTC)/86400000));
  const dateText = `${String(day).padStart(2,'0')}.${String(month).padStart(2,'0')}.${year}`;
  return `${t('disabled.until', {date: dateText})} · ${t('disabled.remaining', {n: remaining})} ${plural(remaining, 'day')}`;
}

// Общий HTML для отключённых упражнений и блоков
function renderDisabledInfoHtml(dis){
  if(!dis) return '';
  return `<div class="psched" style="color:#c66;line-height:1.5"> ${t('disabled.reasonLabel')} <strong>${escapeHtml(dis.reason || t('disabled.notSpecified'))}</strong> <br> ${disabledUntilLabel(dis.until)} </div>`;
}
/* ---------- Расписание подблоков: единый источник правды ---------- */
function planText(ru, en){ return getLang() === 'ru' ? ru : en; }

function parseDelayDays(value, fallback){
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(0, n) : fallback;
}

function clearBlockScheduleOverrides(blockId){
  (onbPlan.blocks || []).forEach(b => {
    (b.children || []).forEach(c => {
      if(c.type === 'block' && c.id === blockId && c.scheduleOverride){
        delete c.scheduleOverride;
      }
    });
  });
}

function countBlockUsages(blockId, blocks){
  return (blocks || onbPlan.blocks || []).reduce((n, b) =>
    n + (b.children || []).filter(c => c.type === 'block' && c.id === blockId).length, 0);
}

// Миграция: переносим старый scheduleOverride в расписание самого блока.
function migrateBlockScheduleOverrides(){
  const own = ownPlanStore.get();
  if(!own || !Array.isArray(own.blocks)) return;
  const blocks = own.blocks;
  let changed = false;
  blocks.forEach(b => {
    (b.children || []).forEach(c => {
      if(c.type !== 'block' || !c.scheduleOverride) return;
      const nested = blocks.find(x => x.id === c.id);
      if(nested){
        const cur = nested.schedule;
        const hasOwn = cur && cur.type && cur.type !== 'none';
        if(!hasOwn) nested.schedule = { ...c.scheduleOverride };
      }
      delete c.scheduleOverride;
      changed = true;
    });
  });
  if(changed) ownPlanStore.set(own);
}

/* ---------- Block helpers ---------- */
function getBlockById(blocks, id){
  return (blocks || []).find(b => b.id === id) || null;
}

function getBlockExercises(block, allBlocks, visited){
  visited = visited || new Set();
  if(!block || visited.has(block.id)) return [];
  visited.add(block.id);
  const result = [];
  (block.children || []).forEach(child => {
    if(child.type === 'exercise'){
      if(EX[child.id]) result.push(child.id);
    } else if(child.type === 'block'){
      const nested = getBlockById(allBlocks, child.id);
      if(nested) result.push(...getBlockExercises(nested, allBlocks, visited));
    }
  });
  return result;
}
function getBlockDescendantIds(blocks, blockId, visited){
  visited = visited || new Set();
  if(visited.has(blockId)) return [];
  visited.add(blockId);
  const block = getBlockById(blocks, blockId);
  if(!block) return [];
  const result = [blockId];
  (block.children || []).forEach(child => {
    if(child.type === 'block'){
      result.push(...getBlockDescendantIds(blocks, child.id, visited));
    }
  });
  return result;
}

/* =========================================================
   PLAN COMPUTATION
   ========================================================= */
function isChildEntryActive(childRef, date, parentBlock, parentActive, blocks) {
let schedule;
if (childRef.type === 'exercise') {
schedule = childRef.schedule || { type: 'none' };
} else {
const nested = getBlockById(blocks, childRef.id);
schedule = (nested && nested.schedule) || { type: 'none' };
}
const activeWithParent = childRef.activeWithParent !== false;
if (activeWithParent) {
if (!parentActive) return false;
if (schedule.type === 'delayAfterParent') return true;
}
if (schedule.type === 'delayAfterParent') {
const delay = parseDelayDays(schedule.delayDays, 1);
const past = new Date(date);
past.setDate(past.getDate() - delay);
if (!parentBlock || !parentBlock.schedule) return false;
return isScheduleActive(parentBlock.schedule, past);
}
if (schedule.startDate) {
const start = new Date(schedule.startDate + 'T00:00:00');
const d = new Date(date); d.setHours(0,0,0,0);
if (d < start) return false;
}
if (schedule.type === 'none') return true;
return isScheduleActive(schedule, date);
}

function processBlockTree(block, date, blocks, visited, ancestorDisabled, disableReason, blockActive, restCtx) {
if (!block || visited.has(block.id)) return null;
visited.add(block.id);
const dateStr = fmt(date);
const blockDis = isDisabledOn(block, dateStr);
const myDisabled = ancestorDisabled || !!blockDis;
const myReason = blockDis ? blockDis.reason : disableReason;
const node = {
type: 'block',
blockId: block.id,
name: block.name,
shuffle: !!block.shuffle,
items: [],
cancelled: [],
flatExercises: [],
exCount: 0
};
(block.children || []).forEach(child => {
const childActive = isChildEntryActive(child, date, block, blockActive, blocks);
const childDis = isDisabledOn(child, dateStr);
const childDisabled = myDisabled || !!childDis;
const childReason = childDis ? childDis.reason : myReason;
if (child.type === 'exercise') {
if (childActive) {
if (childDisabled) {
node.cancelled.push({ id: child.id, reason: childReason || 'disabled', blockName: block.name });
} else {
node.items.push({ type: 'exercise', id: child.id, sets: child.sets });
node.flatExercises.push(child.id);
node.exCount++;
}
}
} else if (child.type === 'block') {
const nested = getBlockById(blocks, child.id);
if (!nested) return;
// Вложенный блок накрыт отдыхом — собираем его упражнения в rested, не разворачиваем
if (restCtx && restCtx.ids.has(child.id)) {
getBlockExercises(nested, blocks).forEach(exId =>
restCtx.out.push({ id: exId, blockId: child.id, blockName: nested.name }));
return;
}
if (childActive) {
const childNode = processBlockTree(nested, date, blocks, visited, childDisabled, childReason, true, restCtx);
if (childNode && (childNode.items.length > 0 || childNode.cancelled.length > 0)) {
node.items.push({ type: 'block', node: childNode });
node.flatExercises.push(...childNode.flatExercises);
node.exCount += childNode.exCount;
}
}
}
});
if (node.exCount === 0 && node.cancelled.length === 0) return null;
return node;
}

function getTopLevelBlocks(){
  const own = ownPlanStore.get();
  const all = (own && own.blocks) || [];
  const referenced = new Set();
  all.forEach(b => {
    (b.children || []).forEach(c => {
      if (c.type === 'block') referenced.add(c.id);
    });
  });
  return all.filter(b => !referenced.has(b.id));
}

function getPlan(date){
const dateStr = fmt(date);
const own = ownPlanStore.get();
const main = [];
const groups = [];
const cancelled = [];
const rested = [];
const seen = new Set();
const cancelledSeen = new Set();
const restedSeen = new Set();
const dayLog = store.logs[dateStr] || {};
const skippedBlocks = dayLog._skippedBlocks || {};
const restCov = getRestCoverage(date);
const restReason = restCov ? restCov.reason : '';
const restUntil = restCov ? restCov.until : null;
const addRested = (exId, blockId, blockName) => {
if (restedSeen.has(exId) || seen.has(exId) || cancelledSeen.has(exId)) return;
restedSeen.add(exId);
seen.add(exId);
rested.push({ id: exId, reason: restReason, until: restUntil, blockId: blockId || null, blockName: blockName || null, type: 'rest' });
};
const counts = {};
const assignKey = (exId) => {
counts[exId] = (counts[exId] || 0) + 1;
return counts[exId] === 1 ? exId : exId + '~' + counts[exId];
};
const setsByKey = {};
const noteSets = (logKey, sets) => {
if(Number.isFinite(sets) && sets > 0) setsByKey[logKey] = sets;
};
if(own && own.enabled){
const allBlocks = own.blocks || [];
const restCtx = restCov ? { ids: restCov.ids, out: [] } : null;
(own.items || []).forEach(item => {
if(!EX[item.id]) return;
if(!isScheduleActive(item.schedule, date)) return;
if(restCov && restCov.all){ addRested(item.id, null, null); return; }
const dis = isDisabledOn(item, dateStr);
if(dis){
cancelled.push({ id: item.id, reason: dis.reason, type: 'disabled' });
cancelledSeen.add(item.id);
} else {
const logKey = assignKey(item.id);
noteSets(logKey, item.sets);
main.push(logKey);
seen.add(item.id);
groups.push({ type: 'exercise', id: item.id, logKey });
}
});
const topBlocks = getTopLevelBlocks();
topBlocks.forEach(block => {
if(restCov && (restCov.all || restCov.ids.has(block.id))){
groups.push({ type: 'block', blockId: block.id, name: block.name, rested: { reason: restReason, until: restUntil }, tree: null });
getBlockExercises(block, allBlocks).forEach(id => addRested(id, block.id, block.name));
return;
}
if(skippedBlocks[block.id]){
groups.push({ type: 'block', blockId: block.id, name: block.name, skipped: skippedBlocks[block.id], tree: null });
getBlockExercises(block, allBlocks).forEach(id => seen.add(id));
return;
}
const blockDis = isDisabledOn(block, dateStr);
if (blockDis) {
groups.push({ type: 'block', blockId: block.id, name: block.name, disabled: blockDis, tree: null });
getBlockExercises(block, allBlocks).forEach(id => seen.add(id));
return;
}
const blockActive = isScheduleActive(block.schedule, date);
const blockOut = processBlockTree(block, date, allBlocks, new Set(), false, null, blockActive, restCtx);
if (blockOut) {
const filterNode = (n) => {
const newItems = [];
const newCancelled = n.cancelled.filter(c => !seen.has(c.id) && !cancelledSeen.has(c.id));
newCancelled.forEach(c => cancelledSeen.add(c.id));
n.items.forEach(it => {
if (it.type === 'exercise') {
if (EX[it.id]) {
const logKey = assignKey(it.id);
noteSets(logKey, it.sets);
newItems.push({ ...it, logKey });
}
} else if (it.type === 'block') {
if (skippedBlocks[it.node.blockId]) {
it.node.flatExercises.forEach(exId => {
if(!cancelledSeen.has(exId) && !seen.has(exId)){
cancelled.push({ id: exId, reason: skippedBlocks[it.node.blockId].reason || t('train.blockSkipped'), blockName: it.node.name, type: 'skipped' });
cancelledSeen.add(exId);
seen.add(exId);
}
});
return;
}
const filteredChild = filterNode(it.node);
if (filteredChild) newItems.push({ type: 'block', node: filteredChild });
}
});
if (newItems.length === 0 && newCancelled.length === 0) return null;
let exCount = 0;
const flatExs = [];
newItems.forEach(it => {
if (it.type === 'exercise') { exCount++; flatExs.push(it.logKey); }
else { exCount += it.node.exCount; flatExs.push(...it.node.flatExercises); }
});
return { ...n, items: newItems, cancelled: newCancelled, exCount, flatExercises: flatExs };
};
const filteredBlock = filterNode(blockOut);
if (filteredBlock && filteredBlock.exCount > 0) {
filteredBlock.flatExercises.forEach(k => { main.push(k); seen.add(logBaseId(k)); });
filteredBlock.cancelled.forEach(c => { cancelledSeen.add(c.id); cancelled.push(c); });
groups.push({ type: 'block', blockId: block.id, name: block.name, tree: filteredBlock });
} else if (filteredBlock && filteredBlock.cancelled.length > 0) {
filteredBlock.cancelled.forEach(c => { cancelledSeen.add(c.id); cancelled.push(c); });
groups.push({ type: 'block', blockId: block.id, name: block.name, disabled: { reason: t('plan.allCancelled') }, tree: null });
}
}
if(restCtx){
restCtx.out.splice(0).forEach(e => addRested(e.id, e.blockId, e.blockName));
}
});
}
customStore.list.forEach(c => {
if(c.deleted || seen.has(c.id) || cancelledSeen.has(c.id)) return;
if(isCustomActive(c, date)){
if(restCov && restCov.all){ addRested(c.id, null, null); return; }
const logKey = assignKey(c.id);
main.push(logKey);
seen.add(c.id);
groups.push({ type: 'exercise', id: c.id, logKey });
}
});
Object.entries(dayLog).forEach(([id, e]) => {
if (id.startsWith('_') || !e || !e.adHoc) return;
if (main.includes(id)) return;
main.push(id);
seen.add(logBaseId(id));
groups.push({ type: 'adhoc', id, logKey: id });
});
__planSetsCache[dateStr] = setsByKey;
return {
info: [], main, groups, cancelled, rested, after: [],
rest: restCov ? { reason: restReason, until: restUntil, all: restCov.all } : null
};
}

function isCustomActive(c, date){
  if(c.deleted) return false;
  return isScheduleActive(c.schedule, date, customStartDate(c));
}

/* ---------- stats & PRs ---------- */
function getExerciseStats(log){
  let maxW=0,maxR=0,totalVol=0,totalSets=0;
  (log?.sets||[]).forEach(s=>{
    if(!s)return;
    const w=parseFloat(s.w)||0;
    const r=parseFloat(s.r)||0;
    if(w>maxW)maxW=w;
    if(r>maxR)maxR=r;
    if(r>0){totalSets++;if(w>0)totalVol+=w*r;}
  });
  return {maxW,maxR,totalVol,totalSets};
}
function getLastEntryBefore(exId, dateStr){
  const logs = store.logs;
  const dates = Object.keys(logs).filter(d => d < dateStr).sort().reverse();
  for(const d of dates){
    const day = logs[d];
    if(!day) continue;
    let best = null, bestMax = -1;
    Object.entries(day).forEach(([k,e]) => {
      if(k.startsWith('_') || !e || !e.done) return;
      if(logBaseId(k) !== exId) return;
      const m = Math.max(...(e.sets||[]).map(s=>parseFloat(s.w)||0), 0);
      if(m > bestMax){ bestMax = m; best = { date: d, ...e }; }
    });
    if(best) return best;
  }
  return null;
}

// Лучшая прошлая сессия: сначала макс. вес, при равенстве — тоннаж.
// При полном равенстве берём более свежую дату.
function getBestEntryBefore(exId, dateStr){
const logs = store.logs;
const ex = EX[exId];
if(!ex || ex.app) return null;
const mode = getWeightMode(exId);
const wMult = mode === 'one' ? 2 : 1;
let best = null, bestW = -1, bestTon = -1;
Object.keys(logs).filter(d => d < dateStr).sort().forEach(d => {
const day = logs[d];
if(!day) return;
const bwEff = getEffectiveBodyWeight(ex, exId, d);
Object.entries(day).forEach(([k, e]) => {
if(k.startsWith('_') || !e || !e.done || e._skipped) return;
if(logBaseId(k) !== exId) return;
let maxW = 0, ton = 0;
(e.sets || []).forEach(s => {
if(!s) return;
const w0 = parseFloat(s.w) || 0;
const r = repEquivalent(exId, parseFloat(s.r));
if(w0 > maxW) maxW = w0;
if(r <= 0) return;
const w = mode === 'bodyweight' ? bwEff + Math.max(w0, 0) : Math.max(w0, 0);
if(w > 0) ton += w * r * wMult;
});
if(maxW > bestW || (maxW === bestW && ton >= bestTon)){
bestW = maxW; bestTon = ton;
best = { date: d, ...e };
}
});
});
return best;
}

function getExerciseHistoryBefore(exId, dateStr){
const ck = exId + '|' + dateStr;
if(Object.prototype.hasOwnProperty.call(__exHistCache, ck)) return __exHistCache[ck];
const logs = store.logs;
let maxW = 0;
const repsByWeight = {};
Object.keys(logs).filter(d => d < dateStr).forEach(d => {
const day = logs[d];
if(!day) return;
Object.entries(day).forEach(([k,e]) => {
if(k.startsWith('_') || !e || !e.done) return;
if(logBaseId(k) !== exId) return;
(e.sets||[]).forEach(s => {
if(!s) return;
const w = parseFloat(s.w)||0;
const r = parseFloat(s.r)||0;
if(w > maxW) maxW = w;
if(r > 0){ if(repsByWeight[w] === undefined || r > repsByWeight[w]) repsByWeight[w] = r; }
});
});
});
const res = { maxW, repsByWeight };
__exHistCache[ck] = res;
return res;
}
function checkPRs(exId,log,dateStr){
  const sets=log?.sets||[];
  const hasData=sets.some(s=>s&&parseFloat(s.r)>0);
  if(!hasData)return {weightPR:null,repsPR:null};
  const prev=getExerciseHistoryBefore(exId,dateStr);
  let weightPR=null,repsPR=null;
  
  // Лучшие результаты, включая предыдущие подходы текущего дня
  let bestW = prev.maxW;
  let bestRepsByWeight = { ...prev.repsByWeight };
  
  sets.forEach(s=>{
    if(!s)return;
    const w=parseFloat(s.w)||0;
    const r=parseFloat(s.r)||0;
    if(r<=0)return;
    
    // Weight PR: строго больше лучшего веса, виденного до этого момента
    if(w>bestW){ 
      if(!weightPR||w>weightPR.w||(w===weightPR.w&&r>weightPR.r)) weightPR={w,r}; 
    }
    
    // Reps PR: больше повторений на этом весе, чем когда-либо ранее
    const prevReps=bestRepsByWeight[w];
    const isNewWeight = prevReps===undefined;
    
    if(isNewWeight || r>prevReps){
      // Проверка доминирования: не выдавать reps-PR, если ранее был более тяжёлый подход с >= повторениями
      let dominated = false;
      for(const [w2, r2] of Object.entries(bestRepsByWeight)){
        if(parseFloat(w2) >= w && r2 >= r){
          dominated = true;
          break;
        }
      }
      if(!dominated){
        if(!repsPR||r>repsPR.r||(r===repsPR.r&&w>repsPR.w)) repsPR={w,r};
      }
    }
    
    // Обновляем "лучшие на данный момент" для следующих подходов
    if(w>bestW) bestW = w;
    if(r>0){
      if(bestRepsByWeight[w]===undefined || r>bestRepsByWeight[w]) bestRepsByWeight[w] = r;
    }
  });
  return {weightPR,repsPR};
}

function getDayPRDetails(dateStr){
  const dayLog = store.logs[dateStr] || {};
  const rows = [];
  Object.entries(dayLog).forEach(([k, e]) => {
    if(k.startsWith('_') || !e || !e.done || e._skipped) return;
    const exId = logBaseId(k);
    const ex = EX[exId];
    if(!ex || ex.app) return;
    const {weightPR, repsPR} = checkPRs(exId, e, dateStr);
    const steady = checkSteadyAllSets(exId, e, dateStr, k);
    if(weightPR || repsPR || steady){
      rows.push({ exId, weightPR, repsPR, steady });
    }
  });
  return rows;
}
function getPRBadgesHtml(exId, log, dateStr){
  if(!log) return '';
  const {weightPR, repsPR} = checkPRs(exId, log, dateStr);
  let html = '';
  if(weightPR) html += `<span class="pr-badge pr-weight" title="${t('misc.newMaxW')}">🔩 ${weightPR.w}${t('common.kg')}</span>`;
  if(repsPR) html += `<span class="pr-badge pr-reps" title="${t('misc.newReps')}">💪 ${repsPR.w > 0 ? repsPR.w + t('common.kg') + '×' : ''}${repsPR.r}</span>`;
  return html;
}
function getTargetReps(exId,dateStr){
  const logs=store.logs;
  const dates=Object.keys(logs).filter(d=>d<dateStr).sort().reverse();
  for(const d of dates){
    const day = logs[d];
    if(!day) continue;
    let bestMaxW = 0, bestReps = 0;
    Object.entries(day).forEach(([k,e])=>{
      if(k.startsWith('_') || !e || !e.done) return;
      if(logBaseId(k) !== exId) return;
      let maxW=0,repsAtMaxW=0;
      (e.sets||[]).forEach(s=>{
        if(!s)return;
        const w=parseFloat(s.w)||0;
        const r=parseFloat(s.r)||0;
        if(r<=0)return;
        if(w>maxW){maxW=w;repsAtMaxW=r;}
        else if(w===maxW&&r>repsAtMaxW)repsAtMaxW=r;
      });
      if(repsAtMaxW>0 && maxW > bestMaxW){ bestMaxW = maxW; bestReps = repsAtMaxW; }
    });
    if(bestReps>0) return Math.min(bestReps+1,15);
  }
  return 15;
}
function checkSteadyAllSets(exId,log,dateStr,logKey){
const ex=EX[exId];
if(!ex||ex.app)return null;
const plannedSets=(log&&Number.isFinite(log._customSets)&&log._customSets>0)?log._customSets:getExSets(exId,logKey,dateStr);
const ck=exId+'|'+(logKey||'')+'|'+dateStr+'|'+plannedSets;
if(Object.prototype.hasOwnProperty.call(__steadyCache,ck))return __steadyCache[ck];
const res=__steadyAllSetsCore(exId,log,dateStr,plannedSets);
__steadyCache[ck]=res;
return res;
}
function __steadyAllSetsCore(exId,log,dateStr,plannedSets){
const filled=(log?.sets||[]).filter(s=>s&&parseFloat(s.r)>0);
if(filled.length<plannedSets||filled.length<2)return null;
const w0=parseFloat(filled[0].w)||0;
const r0=parseFloat(filled[0].r)||0;
const allSame=filled.every(s=>(parseFloat(s.w)||0)===w0&&(parseFloat(s.r)||0)===r0);
if(!allSame)return null;
const logs=store.logs;
let maxWBefore=0;
Object.keys(logs).filter(d=>d<dateStr).forEach(d=>{
const day=logs[d];
if(!day)return;
Object.entries(day).forEach(([k,e])=>{
if(k.startsWith('_')||!e||!e.done)return;
if(logBaseId(k)!==exId)return;
(e.sets||[]).forEach(s=>{
if(!s)return;
const w=parseFloat(s.w)||0;
if(w>maxWBefore)maxWBefore=w;
});
});
});
if(w0<maxWBefore)return null;
let maxSteadyBefore=0;
Object.keys(logs).filter(d=>d<dateStr).forEach(d=>{
const day=logs[d];
if(!day)return;
Object.entries(day).forEach(([k,e])=>{
if(k.startsWith('_')||!e||!e.done)return;
if(logBaseId(k)!==exId)return;
const wSets=(e.sets||[]).filter(s=>s&&(parseFloat(s.w)||0)===w0&&parseFloat(s.r)>0);
if(wSets.length<plannedSets)return;
const minR=Math.min(...wSets.map(s=>parseFloat(s.r)||0));
if(minR>maxSteadyBefore)maxSteadyBefore=minR;
});
});
if(r0<=maxSteadyBefore)return null;
return {count:filled.length,w:w0,r:r0};
}

function computeProgressHtml(exId, log, dateStr){
  if(!log || !log.sets) return '';

  const last = getLastEntryBefore(exId, dateStr);
  if(!last) return '';

  if(!log.sets.some(s => s && parseFloat(s.r) > 0)) return '';

  const currentStats = getExerciseStats(log);
  const previousStats = getExerciseStats(last);

  const dW = Math.round((currentStats.maxW - previousStats.maxW) * 100) / 100;
  const dR = Math.round(currentStats.maxR - previousStats.maxR);

  const parts = [];

  if(dW > 0){
    parts.push(`<span class="up">${t('misc.progressUp', {v: dW})}</span>`);
  } else if(dW < 0){
    parts.push(`<span class="down">${t('misc.progressDown', {v: dW})}</span>`);
  }

  if(dR > 0){
    parts.push(`<span class="up">${t('misc.progressRepsUp', {v: dR})}</span>`);
  } else if(dR < 0){
    parts.push(`<span class="down">${t('misc.progressRepsDown', {v: dR})}</span>`);
  }

  if(!parts.length) return '';

  return `<div class="progress-line">${parts.join(' · ')}</div>`;
}
function renderDayMetaHtml(dayLog, isToday, dateStr){
const ton = dayTonnage(dayLog, dateStr);
let html = '';
if(!isToday) html += `<button class="mini-btn" onclick="goToday()">${t('hist.today')}</button>`;
if(ton.sets > 0) html += `<span>${ton.tonnage} ${t('common.kg')} · ${ton.sets} ${t('common.setsShort')}</span>`;
return html;
}
function updateExerciseUI(logKey){
const el = document.querySelector(`.ex[data-log-key="${logKey}"]`);
if(!el) return;
const exId = logBaseId(logKey);
const dateStr = fmt(currentDate);
const log = store.logs[dateStr]?.[logKey];
const setHtml = (node, html) => { if(node && node.innerHTML !== html) node.innerHTML = html; };
setHtml(el.querySelector('[data-progress]'), computeProgressHtml(exId, log, dateStr));
const prHtml = getPRBadgesHtml(exId, log, dateStr);
setHtml(el.querySelector('[data-pr]'), prHtml ? `<div class="pr-row">${prHtml}</div>` : '');
const steady = checkSteadyAllSets(exId, log, dateStr, logKey);
setHtml(el.querySelector('[data-steady]'), steady ? `<div class="pr-row"><span class="pr-badge pr-max" title="${t('train.allSame')}">🎯 ${steady.count}×${steady.r}</span></div>` : '');
}

function updateDayMeta(){
  const el=document.getElementById('day-meta');
  if(!el)return;
  const dateStr=fmt(currentDate);
  const dayLog=store.logs[dateStr]||{};
  const isToday=dateStr===fmt(todayDate());
  const html=renderDayMetaHtml(dayLog,isToday,dateStr);
  el.innerHTML=html;
  el.style.display=html?'flex':'none';
}

function formatSets(log){
  if(!log) return t('train.noData');
  if(!log.sets || !log.sets.length) return t('train.noData');
  const parts = log.sets.filter(s => s && (s.w || s.r));
  if(!parts.length) return t('train.noData');
  const groups = [];
  parts.forEach(s => {
    const w = String(s.w || '').trim();
    const r = String(s.r || '?').trim();
    const last = groups[groups.length-1];
    if(last && last.w === w){ last.reps.push(r); }
    else { groups.push({w, reps: [r]}); }
  });
  return groups.map(g => {
    if(!g.w) return `${t('misc.ownWeight')} (${g.reps.join('+')})`;
    return `${g.w}${t('common.kg')}(${g.reps.join('+')})`;
  }).join('+');
}
function checkTonnagePR(dateStr){
const logs = store.logs;
const t = dayTonnage(logs[dateStr] || {}, dateStr).tonnage;
if(t <= 0) return null;
let maxBefore = 0;
Object.keys(logs).filter(d => d < dateStr).forEach(d => {
const dt = dayTonnage(logs[d] || {}, d).tonnage;
if(dt > maxBefore) maxBefore = dt;
});
if(maxBefore > 0 && t <= maxBefore) return null;
return { tonnage:t, prev:maxBefore };
}
function renderDayTonnageHtml(dateStr, dayLog){
  const {tonnage, sets} = dayTonnage(dayLog, dateStr);
  if(tonnage === 0 && sets === 0) return '';
  const pr = checkTonnagePR(dateStr);
  let html = '<div class="day-tonnage">';
  html += t('misc.tonnage', {ton: tonnage, sets: sets});
  if(pr){
    const title = pr.prev > 0 ? t('misc.tonnageRec', {prev: pr.prev}) : t('misc.firstTonnageRec');
    html += `<span class="pr-badge pr-tonnage" title="${title}">${t('misc.record')}</span>`;
  }
  html += '</div>';
  return html;
}
function dayTonnage(dayLog, dateStr){
let tonnage = 0;
let sets = 0;
Object.entries(dayLog || {}).forEach(([id, e]) => {
if(id.startsWith('_') || !e || !e.done) return;
const exId = logBaseId(id);
const ex = EX[exId];
if(!ex) return;
const weightMode = getWeightMode(exId);
const wMult = weightMode === 'one' ? 2 : 1;
const bwEff = getEffectiveBodyWeight(ex, exId, dateStr);
(Array.isArray(e.sets) ? e.sets : []).forEach(s => {
if(!s) return;
const w0 = parseFloat(s.w) || 0;
const r = repEquivalent(exId, parseFloat(s.r));
if(r <= 0) return;
sets++;
const w = weightMode === 'bodyweight' ? bwEff + Math.max(w0, 0) : Math.max(w0, 0);
if(w > 0) tonnage += w * r * wMult;
});
});
return { tonnage: Math.round(tonnage), sets };
}

/* ---------- Rating system ---------- */

// Старое отдельное хранилище рейтинга больше не используется
try {
  localStorage.removeItem('workoutRating');
} catch(e){}

// Очки за достигнутую отметку
function ratingPointsAtMark(kg){
  if(kg === 500 || kg === 1000) return 1;

  if(kg >= 1500 && kg <= 2500) return 2;

  if(kg >= 3000 && kg <= 4500) return 3;

  // После 5500 кг каждые 10000 кг
  // увеличивают награду на 1 очко
  if(kg >= 5500 && (kg - 5500) % 1000 === 0){
    return 5 + Math.floor((kg - 5500) / 5000);
  }

  return 0;
}

// Все достигнутые наградные отметки
function getRatingMilestones(tonnage){
  const maxMark = Math.floor(
    Math.max(0, tonnage) / 500
  ) * 500;

  const result = [];

  for(let kg = 500; kg <= maxMark; kg += 500){
    const points = ratingPointsAtMark(kg);

    if(points > 0){
      result.push({kg, points});
    }
  }

  return result;
}

// Объём одного упражнения за день.
// Учитываем максимум 1000 кг.
function getExerciseRatingVolume(exId, dayLog, dateStr){
  const ex = EX[exId];

  if(!ex || ex.app) return 0;

  const weightMode = getWeightMode(exId);
  const wMult = weightMode === 'one' ? 2 : 1;
  const bwEff = getEffectiveBodyWeight(ex, exId, dateStr);

  let total = 0;

  Object.entries(dayLog || {}).forEach(([id, e]) => {
    if(
      id.startsWith('_') ||
      logBaseId(id) !== exId ||
      !e ||
      !e.done ||
      e._skipped
    ) return;

    (Array.isArray(e.sets) ? e.sets : []).forEach(s => {
      if(!s) return;

      const w0 = parseFloat(s.w) || 0;
      const reps = repEquivalent(exId, parseFloat(s.r));

      if(reps <= 0) return;

      const weight = weightMode === 'bodyweight'
        ? bwEff + Math.max(w0, 0)
        : Math.max(w0, 0);

      if(weight > 0){
        total += weight * reps * wMult;
      }
    });
  });

  return Math.min(1000, Math.round(total));
}

// Общий объём за день с лимитом на каждое упражнение
function getDailyRatingTonnage(dayLog, dateStr){
const exerciseIds = new Set();
Object.entries(dayLog || {}).forEach(([id, e]) => {
if(id.startsWith('_') || !e || !e.done || e._skipped) return;
const exId = logBaseId(id);
if(EX[exId] && !EX[exId].app) exerciseIds.add(exId);
});
let total = 0;
exerciseIds.forEach(exId => {
total += getExerciseRatingVolume(exId, dayLog, dateStr);
});
return total;
}

// Упражнения текущего дня и их индивидуальный прогресс
function getRatingExerciseRows(plan, dayLog, dateStr){
  const exerciseIds = [];
  const seen = new Set();

  const addExercise = (logKey) => {
    const exId = logBaseId(logKey);

    if(!EX[exId] || EX[exId].app || seen.has(exId)){
      return;
    }

    seen.add(exId);
    exerciseIds.push(exId);
  };

  // Сначала упражнения из плана на выбранный день
  (plan?.main || []).forEach(addExercise);

  // Затем добавленные вручную упражнения и записи вне плана
  Object.entries(dayLog || {}).forEach(([id, e]) => {
    if(id.startsWith('_') || !e) return;

    const hasSetData = Array.isArray(e.sets) &&
      e.sets.some(s =>
        s && (
          Number.isFinite(parseFloat(s.w)) ||
          Number.isFinite(parseFloat(s.r))
        )
      );

    if(e.done || e.adHoc || hasSetData){
      addExercise(id);
    }
  });

  return exerciseIds.map(exId => {
    const tonnage = getExerciseRatingVolume(exId, dayLog, dateStr);

    return {
      exId,
      name: getExerciseName(exId),
      tonnage,
      remaining: Math.max(0, 1000 - tonnage),
      percent: Math.min(100, tonnage / 10)
    };
  });
}

// Пересчитываем рейтинг по ВСЕМ текущим записям тренировок
function getRatingSummary(dateStr){
  const logs = store.logs;
  const tournamentData = getTournamentData();

  let totalPoints = 0;
  let todayPoints = 0;
  let todayTonnage = 0;

  Object.entries(logs).forEach(([date, dayLog]) => {
    const tonnage = getDailyRatingTonnage(dayLog, date);
    const points = getRatingMilestones(tonnage)
      .reduce((sum, item) => sum + item.points, 0);

    const tournamentForDate = tournamentData.tournaments.find(item =>
      item && item.startDate && item.endDate &&
      date >= item.startDate && date <= item.endDate
    );

    // Дневную тренировку показываем и во время турнира.
    if(date === dateStr){
      todayTonnage = tonnage;
      todayPoints = points;

      // Не засчитываем в турнир очки, набранные до его запуска.
      if(tournamentForDate && date === tournamentForDate.startDate){
        todayPoints = Math.max(
          0,
          points - (tournamentForDate.playerStartPointsBaseline || 0)
        );
      }
    }

    // Турнирные даты не увеличивают личный накопительный рейтинг.
    if(tournamentForDate) return;

    totalPoints += points;
  });
  // Дополнительные очки, выданные разработчиком.
const bonusDays = tournamentReadJson(
  RATING_BONUS_STORAGE_KEY,
  {}
);

totalPoints = getLifetimeRatingPoints(
  tournamentData,
  getCreditsData()
);

todayPoints += Math.max(
  0,
  Number(bonusDays[dateStr]) || 0
);
  return {
    points: totalPoints,
    todayPoints,
    tonnage: todayTonnage
  };
}

// Дата турнира может быть сдвинута кнопкой DEV-симуляции.
// Системную дату и календарь тренировок не меняем.
function getTournamentCurrentDate(tournament) {
  const realDate = fmt(todayDate());

  if (!tournament || tournament.status !== 'active') {
    return realDate;
  }

  const simulatedDate = tournament.simulatedDate;

  if (
    typeof simulatedDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(simulatedDate) &&
    simulatedDate > realDate
  ) {
    return simulatedDate;
  }

  return realDate;
}

// Следующая наградная отметка
function getNextRatingMilestone(tonnage){
  const fixed = [
    500, 1000, 1500, 2000, 2500,
    3000, 3500, 4000, 4500, 5500
  ];

  for(const kg of fixed){
    if(kg > tonnage){
      return {
        kg,
        points: ratingPointsAtMark(kg)
      };
    }
  }

  const kg = 5500 +
    (Math.floor((tonnage - 5500) / 1000) + 1) * 1000;

  return {
    kg,
    points: ratingPointsAtMark(kg)
  };
}

// Текст с учётом языка приложения
function ratingText(key){
  return t('rating.' + key);
}
function tournamentText(key, params) {
  return t('tournament.' + key, params);
}

function tournamentDateText(value, options) {
  if (!value) return '—';

  const date = new Date(
    String(value).slice(0, 10) + 'T12:00:00'
  );

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString(
    tournamentText('dateLocale'),
    options
  );
}



/* ---------- Локальная турнирная система ---------- */

const TOURNAMENT_STORAGE_KEY = 'localTournamentV1';
const CREDITS_STORAGE_KEY = 'creditsV1';
const RATING_BONUS_STORAGE_KEY = 'ratingBonusPointsV1';


const TOURNAMENT_CONFIG = {
  botCount: 999,
  durationDays: 10,
  entryFee: 500,
  classes: ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SS+'],

  potentialWeights: [
    { className: 'F', weight: 34 },
    { className: 'E', weight: 23 },
    { className: 'D', weight: 15 },
    { className: 'C', weight: 10 },
    { className: 'B', weight: 7 },
    { className: 'A', weight: 5 },
    { className: 'S', weight: 3 },
    { className: 'SS', weight: 2 },
    { className: 'SS+', weight: 1 }
  ],

  dailyPoints: {
    F: [2, 8],
    E: [4, 12],
    D: [7, 17],
    C: [12, 25],
    B: [18, 38],
    A: [27, 55],
    S: [40, 80],
    SS: [65, 130],
    'SS+': [100, 200]
  },

  movement: {
  F:     { promote: 60, demote: 0,  eliminate: 4 },
  E:     { promote: 45, demote: 8,  eliminate: 0 },
  D:     { promote: 35, demote: 12, eliminate: 0 },
  C:     { promote: 25, demote: 16, eliminate: 0 },
  B:     { promote: 18, demote: 20, eliminate: 0 },
  A:     { promote: 12, demote: 25, eliminate: 0 },
  S:     { promote: 8,  demote: 30, eliminate: 0 },
  SS:    { promote: 5,  demote: 35, eliminate: 0 },
  'SS+': { promote: 0,  demote: 40, eliminate: 0 }
}
};

function tournamentReadJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : fallback;
  } catch (e) {
    return fallback;
  }
}

function tournamentWriteJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getTournamentData() {
  const fallback = {
    version: 1,
    player: {
      currentClass: 'F',
      bestClass: 'F',
      eliminated: false,
      lastResult: null
    },
    bots: [],
    tournaments: [],
    activeTournamentId: null,
    nextTournamentId: 1
  };

  const data = tournamentReadJson(TOURNAMENT_STORAGE_KEY, fallback);

  if (!data.player || typeof data.player !== 'object') {
    data.player = { ...fallback.player };
  }

  if (!data.player.currentClass) data.player.currentClass = 'F';
  if (!data.player.bestClass) data.player.bestClass = 'F';
  if (typeof data.player.eliminated !== 'boolean') {
    data.player.eliminated = false;
  }

  if (!Array.isArray(data.bots)) data.bots = [];
  if (!Array.isArray(data.tournaments)) data.tournaments = [];
  if (!Number.isFinite(data.nextTournamentId)) {
    data.nextTournamentId = 1;
  }

  return data;
}

function getDailyRatingPoints(dateStr, logsMap) {
  const logs = logsMap || store.logs;
  const dayLog = logs[dateStr] || {};

  return getRatingMilestones(getDailyRatingTonnage(dayLog, dateStr))
    .reduce((sum, item) => sum + item.points, 0);
}

function getDeveloperRatingBonus(dateStr) {
  const bonuses = tournamentReadJson(
    RATING_BONUS_STORAGE_KEY,
    {}
  );

  const value = Number(bonuses[dateStr]) || 0;

  return Math.max(0, value);
}


function getCreditsData() {
  const tournamentData = getTournamentData();

  let data = tournamentReadJson(CREDITS_STORAGE_KEY, null);

  if (data && Number.isFinite(data.balance)) {
    let changed = false;

    if (
      !data.creditedDailyPoints ||
      typeof data.creditedDailyPoints !== 'object'
    ) {
      data.creditedDailyPoints = {};
      changed = true;
    }

    // Отдельный учёт реально заработанных кредитов.
    if (
      !data.creditedAsCredits ||
      typeof data.creditedAsCredits !== 'object'
    ) {
      data.creditedAsCredits = {};

      Object.entries(data.creditedDailyPoints).forEach(
        ([date, value]) => {

          const tournament = tournamentData.tournaments.find(item =>
            item &&
            date >= item.startDate &&
            date <= item.endDate
          );

          let amount = Math.max(0, Number(value) || 0);

          if (tournament) {
            if (date === tournament.startDate) {
              const cap = Number(
                tournament.playerStartCreditedBaseline ??
                tournament.playerStartPointsBaseline ??
                0
              );

              amount = Math.min(
                amount,
                Math.max(0, cap)
              );
            } else {
              amount = 0;
            }
          }

          data.creditedAsCredits[date] = amount;
        }
      );

      changed = true;
    }

    if (
      !data.tournamentDebtPayments ||
      typeof data.tournamentDebtPayments !== 'object'
    ) {
      data.tournamentDebtPayments = {};
      changed = true;
    }

    if (!Number.isFinite(data.totalEarned)) {
      data.totalEarned = Math.max(0, data.balance);
      changed = true;
    }

    if (!Number.isFinite(data.totalSpent)) {
      data.totalSpent = 0;
      changed = true;
    }

    if (changed) {
      tournamentWriteJson(CREDITS_STORAGE_KEY, data);
    }

    return data;
  }

  // Первоначальное создание хранилища.
  const creditedDailyPoints = {};
  const creditedAsCredits = {};

  let initialBalance = 0;

  const logs = store.logs;

  Object.keys(logs).forEach(dateStr => {
    const points = getDailyRatingPoints(dateStr, logs);

    creditedDailyPoints[dateStr] = points;

    const tournament = tournamentData.tournaments.find(item =>
      item &&
      dateStr >= item.startDate &&
      dateStr <= item.endDate
    );

    let creditable = points;

    if (tournament) {
      if (dateStr === tournament.startDate) {
        const cap = Number(
          tournament.playerStartCreditedBaseline ??
          tournament.playerStartPointsBaseline ??
          0
        );

        creditable = Math.min(points, Math.max(0, cap));
      } else {
        creditable = 0;
      }
    }

    creditedAsCredits[dateStr] = creditable;
    initialBalance += creditable;
  });

  data = {
    version: 1,
    balance: initialBalance,
    totalEarned: initialBalance,
    totalSpent: 0,
    creditedDailyPoints,
    creditedAsCredits,
    tournamentDebtPayments: {},
    createdAt: new Date().toISOString()
  };

  tournamentWriteJson(CREDITS_STORAGE_KEY, data);

  return data;
}

function syncCreditsFromLogs() {
  const credits = getCreditsData();
  const tournamentData = getTournamentData();
  const logs = store.logs;

  let changed = false;
  let tournamentChanged = false;

    // ==========================================
  // 1. Пересчитываем заработанные кредиты
  //    и турнирные очки.
  // ==========================================

  const dates = new Set([
    ...Object.keys(logs),
    ...Object.keys(credits.creditedDailyPoints),
    ...Object.keys(credits.creditedAsCredits)
  ]);

  // Завершённый турнир учитываем только до даты
  // фактического завершения игрока.
  const findTournament = dateStr =>
    tournamentData.tournaments.find(item => {

      if (
        !item ||
        dateStr < item.startDate ||
        dateStr > item.endDate
      ) {
        return false;
      }

      if (item.status === 'active') return true;

      if (item.status === 'completed') {
        const lastDate =
          item.result?.date || item.endDate;

        return dateStr <= lastDate;
      }

      return false;
    }) || null;


  dates.forEach(dateStr => {

    const points = getDailyRatingPoints(dateStr, logs);

    const tournament = findTournament(dateStr);

    // Предыдущие очки до изменения истории.
    let previousPoints =
      Number(credits.creditedDailyPoints[dateStr]) || 0;

    // Резервный способ восстановления старых данных,
    // если прежние дневные очки ещё не были сохранены.
    const hasPreviousPoints =
      Object.prototype.hasOwnProperty.call(
        credits.creditedDailyPoints,
        dateStr
      );

    if (
      !hasPreviousPoints &&
      tournament?.days?.[dateStr]?.finalized
    ) {

      const snapshot =
        tournament.days[dateStr].snapshot?.player;

      if (snapshot) {

        const debtPaid =
          Number(credits.tournamentDebtPayments[dateStr]) || 0;

        const baseline =
          dateStr === tournament.startDate
            ? (Number(tournament.playerStartPointsBaseline) || 0)
            : 0;

        previousPoints = Math.max(
          0,
          (Number(snapshot.dailyPoints) || 0) +
            debtPaid +
            baseline -
            getDeveloperRatingBonus(dateStr)
        );
      }
    }


    // ------------------------------------------
    // 1.1. Обычные кредиты.
    // ------------------------------------------

    let creditablePoints = points;

    if (tournament) {

      if (dateStr === tournament.startDate) {

        const cap = Number(
          tournament.playerStartCreditedBaseline ??
          tournament.playerStartPointsBaseline ??
          0
        );

        creditablePoints = Math.min(
          points,
          Math.max(0, cap)
        );

      } else {

        creditablePoints = 0;

      }
    }

    const alreadyCredited =
      Number(credits.creditedAsCredits[dateStr]) || 0;

    const creditDelta =
      creditablePoints - alreadyCredited;

    if (creditDelta !== 0) {

      applySignedCreditDelta(credits, creditDelta);

      changed = true;
    }


    // ------------------------------------------
    // 1.2. Изменение турнирных очков.
    // ------------------------------------------

    const tournamentDelta = tournament

      ? (
          getTournamentEligiblePointsForDate(
            tournament,
            dateStr,
            points
          ) -
          getTournamentEligiblePointsForDate(
            tournament,
            dateStr,
            previousPoints
          )
        )

      : 0;


    if (tournament && tournamentDelta !== 0) {

      // ========================================
      // ТУРНИР УЖЕ ЗАВЕРШЁН.
      // ========================================

      if (tournament.status === 'completed') {

        // Результат завершённого турнира остаётся
        // архивным. Изменение истории отражается
        // через кредиты.
        applySignedCreditDelta(
          credits,
          tournamentDelta
        );

        changed = true;

      }


      // ========================================
      // ТУРНИР ЕЩЁ ИДЁТ.
      // ========================================

      else if (tournament.days?.[dateStr]?.finalized) {

        if (tournamentDelta < 0) {

          // Отмена упражнения.
          let loss = Math.abs(tournamentDelta);

          // Сначала уменьшаем турнирные очки.
          // Ниже нуля они уйти не могут.
          const availableTournamentPoints =
            getTournamentAccumulatedPlayerPoints(tournament);

          const fromTournament = Math.min(
            loss,
            availableTournamentPoints
          );

          tournament.playerPointPenalty =
            (Number(tournament.playerPointPenalty) || 0) +
            fromTournament;

          loss -= fromTournament;


          // Только остаток списываем с кредитов.
          // Баланс может стать отрицательным.
          if (loss > 0) {

            applySignedCreditDelta(
              credits,
              -loss
            );

            tournament.playerCreditPenalty =
              (Number(tournament.playerCreditPenalty) || 0) +
              loss;
          }

          tournamentChanged = true;
          changed = true;

        } else {

          // ------------------------------------
          // Очки восстановлены после повторного
          // добавления упражнения.
          // ------------------------------------

          let gain = tournamentDelta;

          // Сначала возвращаем ранее списанные кредиты.
          const restoreCredits = Math.min(
            gain,
            Math.max(
              0,
              Number(tournament.playerCreditPenalty) || 0
            )
          );

          if (restoreCredits > 0) {

            applySignedCreditDelta(
              credits,
              restoreCredits
            );

            tournament.playerCreditPenalty -= restoreCredits;

            gain -= restoreCredits;
          }


          // Затем восстанавливаем турнирные очки,
          // ранее списанные при отмене.
          const restoreTournament = Math.min(
            gain,
            Math.max(
              0,
              Number(tournament.playerPointPenalty) || 0
            )
          );

          if (restoreTournament > 0) {

            tournament.playerPointPenalty -= restoreTournament;

            gain -= restoreTournament;
          }


          // Если кредиты в минусе, сначала
          // погашаем задолженность.
          if (gain > 0 && credits.balance < 0) {

            const debtPayment = Math.min(
              gain,
              Math.abs(credits.balance)
            );

            applySignedCreditDelta(
              credits,
              debtPayment
            );

            credits.tournamentDebtPayments[dateStr] =
              (Number(credits.tournamentDebtPayments[dateStr]) || 0) +
              debtPayment;

            gain -= debtPayment;
          }


          // Оставшиеся новые очки идут в турнир.
          if (gain > 0) {

            tournament.totals.player =
              (Number(tournament.totals.player) || 0) +
              gain;
          }

          tournamentChanged = true;
          changed = true;
        }
      }
    }


    // Сохраняем новое состояние истории.
    if (
      Number(credits.creditedDailyPoints[dateStr]) !== points
    ) {
      credits.creditedDailyPoints[dateStr] = points;
      changed = true;
    }

    if (
      Number(credits.creditedAsCredits[dateStr]) !== creditablePoints
    ) {
      credits.creditedAsCredits[dateStr] = creditablePoints;
      changed = true;
    }

  });

  // ==========================================
  // 2. Находим незавершённые игровые дни.
  // ==========================================

  const pendingDays = [];

  const activeTournaments = tournamentData.tournaments.filter(
    item => item && item.status === 'active'
  );

  activeTournaments.forEach(tournament => {
    const currentTournamentDate =
      getTournamentCurrentDate(tournament);

    const duration =
      tournament.durationDays || TOURNAMENT_CONFIG.durationDays;

    for (let i = 0; i < duration; i++) {
      const dateStr = tournamentAddDays(
        tournament.startDate,
        i
      );

      if (
        dateStr > currentTournamentDate ||
        dateStr > tournament.endDate
      ) {
        break;
      }

      const day = tournament.days?.[dateStr];

      if (day?.finalized) continue;

      pendingDays.push({
        date: dateStr,
        tournament
      });
    }
  });

  pendingDays.sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Погашение задолженности рассчитываем только
// за первый незавершённый день каждого турнира.
const eligibleDebtDays = [];
const seenTournamentIds = new Set();

pendingDays.forEach(item => {
  const id = item.tournament.id;

  if (seenTournamentIds.has(id)) return;

  seenTournamentIds.add(id);
  eligibleDebtDays.push(item);
});

  const pendingDates = new Set(
    pendingDays.map(item => item.date)
  );

  // ==========================================
  // 3. Отменяем предыдущие временные погашения.
  // ==========================================

  pendingDates.forEach(dateStr => {
    const previousPayment =
      Number(credits.tournamentDebtPayments[dateStr]) || 0;

    if (previousPayment <= 0) return;

    credits.balance -= previousPayment;

    credits.totalEarned = Math.max(
      0,
      credits.totalEarned - previousPayment
    );

    delete credits.tournamentDebtPayments[dateStr];

    changed = true;
  });

  // ==========================================
  // 4. Сначала погашаем долг, затем начисляем
  //    оставшиеся очки в турнир.
  // ==========================================

  eligibleDebtDays.forEach(({ date, tournament }) => {
    const workoutPoints = getDailyRatingPoints(date, logs);
    const bonusPoints = getDeveloperRatingBonus(date);

    const baseline = date === tournament.startDate
      ? (
          Number(tournament.playerStartPointsBaseline) || 0
        )
      : 0;

    const availablePoints = Math.max(
      0,
      workoutPoints + bonusPoints - baseline
    );

    let debtPayment = 0;

    if (credits.balance < 0 && availablePoints > 0) {
      debtPayment = Math.min(
        availablePoints,
        Math.abs(credits.balance)
      );

      credits.balance += debtPayment;
      credits.totalEarned += debtPayment;
    }

    if (debtPayment > 0) {
      credits.tournamentDebtPayments[date] = debtPayment;
    } else {
      delete credits.tournamentDebtPayments[date];
    }

    changed = true;
  });

    if (changed) {
    tournamentWriteJson(
      CREDITS_STORAGE_KEY,
      credits
    );
  }

  // Сохраняем изменения турнирного зачёта.
  if (tournamentChanged) {
    tournamentWriteJson(
      TOURNAMENT_STORAGE_KEY,
      tournamentData
    );
  }

  return credits;
}

function tournamentAddDays(dateStr, amount) {
  const [year, month, day] = dateStr.split('-').map(Number);

  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + amount);

  return fmt(date);
}

function buildBotPotentialDeck(count) {
  const totalWeight = TOURNAMENT_CONFIG.potentialWeights
    .reduce((sum, item) => sum + item.weight, 0);

  const quotas = TOURNAMENT_CONFIG.potentialWeights.map(item => {
    const exact = count * item.weight / totalWeight;

    return {
      className: item.className,
      count: Math.floor(exact),
      remainder: exact - Math.floor(exact)
    };
  });

  let remaining =
    count - quotas.reduce((sum, item) => sum + item.count, 0);

  quotas.sort((a, b) => b.remainder - a.remainder);

  for (let i = 0; i < remaining; i++) {
    quotas[i].count++;
  }

  const deck = [];

  quotas.forEach(item => {
    for (let i = 0; i < item.count; i++) {
      deck.push(item.className);
    }
  });

  // Перемешиваем потенциалы.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}

function ensureBotPopulation(tournamentData) {
  if (!Array.isArray(tournamentData.bots)) {
    tournamentData.bots = [];
  }

  const targetCount = TOURNAMENT_CONFIG.botCount;
  const missingCount = targetCount - tournamentData.bots.length;

  // Если уже есть нужное количество, ничего не делаем.
  if (missingCount <= 0) return;

  // Создаём потенциалы только для недостающих ботов.
  const potentialDeck = buildBotPotentialDeck(missingCount);

  const usedIds = new Set(
    tournamentData.bots.map(bot => bot.id)
  );

  let nextId = 1;

  potentialDeck.forEach(potentialClass => {
    let id;

    do {
      id = 'bot-' + String(nextId++).padStart(4, '0');
    } while (usedIds.has(id));

    usedIds.add(id);

    tournamentData.bots.push({
      id,
      leagueClass: 'F',
      potentialClass,
      coefficient: Math.floor(Math.random() * 51),
      active: true
    });
  });
}

function getBotDailyPoints(bot) {
  const range =
    TOURNAMENT_CONFIG.dailyPoints[bot.potentialClass] || [1, 2];

  const min = range[0];
  const max = range[1];

  // Общий случайный выбор по диапазону.
  const randomPoints =
    min + Math.floor(Math.random() * (max - min + 1));

  // Персональный минимальный порог от 0 до 50%.
  const coefficient = Math.max(
    0,
    Math.min(50, Number(bot.coefficient) || 0)
  );

  const personalFloor =
    min + (max - min) * coefficient / 100;

  return Math.max(randomPoints, Math.ceil(personalFloor));
}

function getActiveTournament(tournamentData) {
  const data = tournamentData || getTournamentData();

  if (!data.activeTournamentId) return null;

  return data.tournaments.find(item =>
    item.id === data.activeTournamentId &&
    item.status === 'active'
  ) || null;
}

function startTournament() {
  // Сначала проверяем, не закончился ли предыдущий турнир.
  const before = getTournamentData();

  if (getActiveTournament(before)) {
    processTournamentProgress();

    if (getActiveTournament(getTournamentData())) {
      return {
        ok: false,
        reason: 'already-active'
      };
    }
  }

  const tournamentData = getTournamentData();
  const credits = syncCreditsFromLogs();

  if (credits.balance < TOURNAMENT_CONFIG.entryFee) {
    return {
      ok: false,
      reason: 'not-enough-credits',
      balance: credits.balance,
      required: TOURNAMENT_CONFIG.entryFee
    };
  }

  ensureBotPopulation(tournamentData);
  // Каждый новый турнир начинается с чистого распределения.
// Все боты возвращаются в F, включая ранее выбывших.
tournamentData.bots.forEach(bot => {
  bot.leagueClass = 'F';
  bot.active = true;
});

    // Каждый новый турнир игрок начинает в F.
  tournamentData.player.currentClass = 'F';
  tournamentData.player.eliminated = false;

  const startDate = fmt(todayDate());

  const endDate = tournamentAddDays(
    startDate,
    TOURNAMENT_CONFIG.durationDays - 1
  );

  const roster = [{
    id: 'player',
    type: 'player',
    name: 'player',
    leagueClass: tournamentData.player.currentClass || 'F'
  }];

  tournamentData.bots
    .filter(bot => bot.active)
    .forEach(bot => {
      roster.push({
        id: bot.id,
        type: 'bot',
        name: bot.id,
        leagueClass: bot.leagueClass || 'F',
        potentialClass: bot.potentialClass,
        coefficient: bot.coefficient
      });
    });

    const startDayWorkoutPoints =
  getDailyRatingPoints(startDate);

const startDayBonusPoints =
  getDeveloperRatingBonus(startDate);

const startDayCreditedPoints =
  Number(credits.creditedAsCredits?.[startDate]) || 0;

  const tournament = {
    id: 'tournament-' + tournamentData.nextTournamentId++,
    status: 'active',
    startedAt: new Date().toISOString(),
    startDate,
    endDate,
    durationDays: TOURNAMENT_CONFIG.durationDays,
    entryFee: TOURNAMENT_CONFIG.entryFee,
    playerStartClass: tournamentData.player.currentClass || 'F',



    // Не засчитываем очки, набранные до запуска турнира в этот день.
    playerStartPointsBaseline:
  startDayWorkoutPoints + startDayBonusPoints,

playerStartCreditedBaseline:
  startDayCreditedPoints,

    roster,
    totals: Object.fromEntries(
      roster.map(item => [item.id, 0])
    ),
    days: {},
    result: null
  };

  tournamentData.tournaments.push(tournament);
  tournamentData.activeTournamentId = tournament.id;

  credits.balance -= TOURNAMENT_CONFIG.entryFee;
  credits.totalSpent += TOURNAMENT_CONFIG.entryFee;

  tournamentWriteJson(CREDITS_STORAGE_KEY, credits);
  tournamentWriteJson(TOURNAMENT_STORAGE_KEY, tournamentData);

  return {
    ok: true,
    tournament
  };
}

function ensureTournamentBotScores(tournament, dateStr) {
  if (!tournament.days[dateStr]) {
    tournament.days[dateStr] = {
      botPoints: {},
      finalized: false,
      snapshot: null
    };
  }

  const day = tournament.days[dateStr];

  (tournament.roster || []).forEach(participant => {
    if (
      participant.type !== 'bot' ||
      participant.active === false
    ) return;

    // Уже начисленные очки повторно не генерируем.
    if (Number.isFinite(day.botPoints[participant.id])) return;

    day.botPoints[participant.id] =
  participant.source === 'daily-replenishment' &&
  participant.joinedDate === dateStr
    ? 0
    : getBotDailyPoints(participant);
  });

  return day;
}

function getTournamentPlayerDailyPoints(tournament, dateStr) {
  const workoutPoints = getDailyRatingPoints(dateStr);
  const bonusPoints = getDeveloperRatingBonus(dateStr);

  const baseline = dateStr === tournament.startDate
    ? (tournament.playerStartPointsBaseline || 0)
    : 0;

  const debtPayments = getCreditsData().tournamentDebtPayments || {};

  const debtPaid = Number(debtPayments[dateStr]) || 0;

  return Math.max(
    0,
    workoutPoints + bonusPoints - baseline - debtPaid
  );
}

// Сколько очков тренировки относится непосредственно к турниру.
// Очки, полученные до запуска турнира в первый день,
// исключаются из турнирного зачёта.
function getTournamentEligiblePointsForDate(
  tournament,
  dateStr,
  workoutPoints
) {
  const baseline = dateStr === tournament.startDate
    ? (Number(tournament.playerStartPointsBaseline) || 0)
    : 0;

  return Math.max(
    0,
    (Number(workoutPoints) || 0) +
      getDeveloperRatingBonus(dateStr) -
      baseline
  );
}


// Общее количество доступных турнирных очков игрока.
// Учитываем и незавершённый текущий день.
function getTournamentAccumulatedPlayerPoints(tournament) {
  const dateStr = getTournamentCurrentDate(tournament);
  const day = tournament.days?.[dateStr];

  const liveDailyPoints =
    dateStr >= tournament.startDate &&
    dateStr <= tournament.endDate &&
    !day?.finalized
      ? getTournamentPlayerDailyPoints(tournament, dateStr)
      : 0;

  const savedPoints =
    Number(tournament.totals?.player) || 0;

  const penalty = Math.max(
    0,
    Number(tournament.playerPointPenalty) || 0
  );

  return Math.max(
    0,
    savedPoints + liveDailyPoints - penalty
  );
}


// Изменение кредитов.
// Баланс может быть отрицательным.
// totalEarned не уходит ниже нуля.
function applySignedCreditDelta(credits, delta) {
  if (!Number.isFinite(delta) || delta === 0) return;

  credits.balance =
    (Number(credits.balance) || 0) + delta;

  credits.totalEarned = Math.max(
    0,
    (Number(credits.totalEarned) || 0) + delta
  );
}

// Турнирные очки за всё время.
function getLifetimeTournamentPoints(tournamentData) {

  let total = 0;

  (tournamentData.tournaments || []).forEach(tournament => {

    // Завершённые турниры.
    if (
      tournament.status === 'completed' &&
      tournament.result
    ) {

      total += Math.max(
        0,
        Number(tournament.result.points) || 0
      );

      return;
    }

    // Текущий турнир.
    if (tournament.status === 'active') {

      const dateStr = getTournamentCurrentDate(tournament);

      const day = tournament.days?.[dateStr];

      const liveDailyPoints =
        dateStr >= tournament.startDate &&
        dateStr <= tournament.endDate &&
        !day?.finalized
          ? getTournamentPlayerDailyPoints(tournament, dateStr)
          : 0;

      const savedPoints =
        Number(tournament.totals?.player) || 0;

      const penalty =
        Number(tournament.playerPointPenalty) || 0;

      total += Math.max(
        0,
        savedPoints + liveDailyPoints - penalty
      );
    }

  });

  return total;
}


// Общий показатель очков за всё время.
function getLifetimeRatingPoints(tournamentData, creditsData) {

  const data = tournamentData || getTournamentData();

  const credits = creditsData || getCreditsData();

  // Все заработанные кредиты, включая уже потраченные.
  let total =
    (Number(credits.balance) || 0) +
    (Number(credits.totalSpent) || 0);


  // Бонусные очки за пределами турниров.
  const bonusDays = tournamentReadJson(
    RATING_BONUS_STORAGE_KEY,
    {}
  );

  Object.entries(bonusDays).forEach(([dateStr, value]) => {

    const amount = Number(value);

    if (!Number.isFinite(amount)) return;

    const belongsToTournament = (data.tournaments || []).some(item => {

      if (
        !item ||
        dateStr < item.startDate ||
        dateStr > item.endDate
      ) {
        return false;
      }

      if (item.status === 'active') return true;

      if (item.status === 'completed') {
        return dateStr <= (item.result?.date || item.endDate);
      }

      return false;
    });

    if (!belongsToTournament) {
      total += Math.max(0, amount);
    }
  });


  // Добавляем очки всех завершённых и текущего турнира.
  total += getLifetimeTournamentPoints(data);

  return Math.round(total);
}

// Ежедневно пополняет каждый класс до 100 активных участников.
// Повторный вызов в течение одного дня не создаёт дубликаты.
function ensureDailyClassMinimum(tournament, dateStr) {
  if (!tournament || !Array.isArray(tournament.roster)) {
    return null;
  }

  if (tournament.days?.[dateStr]?.finalized) {
    return null;
  }

  if (
    !tournament.dailyClassReplenishment ||
    typeof tournament.dailyClassReplenishment !== 'object'
  ) {
    tournament.dailyClassReplenishment = {};
  }

  const existing =
    tournament.dailyClassReplenishment[dateStr];

  if (existing?.completed) return existing;

  const MINIMUM = 100;

  const activeRoster = () =>
    tournament.roster.filter(
      p => p && p.active !== false
    );

  const missingByClass = {};
  let totalMissing = 0;

  // Определяем нехватку участников в каждом классе.
  TOURNAMENT_CONFIG.classes.forEach(className => {
    const count = activeRoster().filter(
      p => p.leagueClass === className
    ).length;

    const missing = Math.max(0, MINIMUM - count);

    missingByClass[className] = missing;
    totalMissing += missing;
  });

  // Создаём недостающих ботов с учётом рейтинга их класса.
const usedIds = new Set(
  tournament.roster.map(p => String(p.id))
);

tournament.totals = tournament.totals || {};

const currentDay = tournament.days?.[dateStr];

let sequence = Math.max(
  1,
  Number(tournament.nextDailyFillBotSequence) || 1
);

const additions = {};

TOURNAMENT_CONFIG.classes.forEach(className => {
  const missing = missingByClass[className];

  additions[className] = missing;

  if (missing <= 0) return;

  // Берём существующих активных участников класса.
  const classMembers = activeRoster().filter(
    p => p.leagueClass === className
  );

  // Рассчитываем их текущие очки.
  const classScores = classMembers.map(participant => {
    let points =
      Number(tournament.totals[participant.id]) || 0;

    // Учитываем уже начисленные очки текущего дня.
    if (participant.type === 'bot') {
      points += Number(
        currentDay?.botPoints?.[participant.id]
      ) || 0;

    } else if (participant.type === 'player') {
      points += Number(
        getTournamentPlayerDailyPoints(tournament, dateStr)
      ) || 0;
    }

    return Math.max(0, points);
  });

  // Границы стартовых очков новых ботов.
  const minPoints = classScores.length
  ? Math.ceil(Math.min(...classScores))
  : 0;

let maxPoints = classScores.length
  ? Math.floor(Math.max(...classScores)) + 100
  : 100;

// В классе игрока новые боты не должны появляться выше него.
const playerIndex = classMembers.findIndex(
  participant => participant.id === 'player'
);

if (playerIndex !== -1) {
  const playerPoints = classScores[playerIndex];

  maxPoints = Math.min(maxPoints, Math.floor(playerPoints));
}

  for (let i = 0; i < missing; i++) {
    let id;

    do {
      id =
        `bot-fill-${tournament.id}-` +
        String(sequence++).padStart(6, '0');
    } while (usedIds.has(id));

    usedIds.add(id);

    // Случайные стартовые очки внутри диапазона класса.
    const startingPoints =
      minPoints +
      Math.floor(
        Math.random() * (maxPoints - minPoints + 1)
      );

    const bot = {
      id,
      type: 'bot',
      name: id,

      // Текущий класс.
      leagueClass: className,

      // Потенциал всегда совпадает с классом появления.
      potentialClass: className,

      coefficient: Math.floor(Math.random() * 51),

      active: true,
      source: 'daily-replenishment',
      joinedDate: dateStr
    };

    tournament.roster.push(bot);

    // Сразу присваиваем стартовые накопленные очки.
    tournament.totals[id] = startingPoints;
  }
});


  // Фиксируем результат пополнения.
  const countsAfter = {};
  const currentActive = activeRoster();

  TOURNAMENT_CONFIG.classes.forEach(className => {
    countsAfter[className] = currentActive.filter(
      p => p.leagueClass === className
    ).length;
  });

  const record = {
    completed: true,
    date: dateStr,
    minimumPerClass: MINIMUM,
    additions,
    countsAfter
  };

  tournament.dailyClassReplenishment[dateStr] = record;

  return record;
}

function calculateTournamentStandings(tournament, dateStr) {

  // Сначала пополняем все классы.
  ensureDailyClassMinimum(tournament, dateStr);

  // Затем выдаём очки всем активным ботам.
  const day = ensureTournamentBotScores(tournament, dateStr);

  // Выбывших больше не включаем в таблицу.
  const activeParticipants = (tournament.roster || [])
    .filter(participant =>
      participant && participant.active !== false
    );

  const rows = activeParticipants.map(participant => {
    const dailyPoints = participant.type === 'player'
      ? getTournamentPlayerDailyPoints(tournament, dateStr)
      : (day.botPoints[participant.id] || 0);

        const rawTotalPoints =
      (Number(tournament.totals[participant.id]) || 0) +
      dailyPoints;

    const totalPoints = participant.type === 'player'

      ? Math.max(
          0,
          rawTotalPoints -
            (Number(tournament.playerPointPenalty) || 0)
        )

      : rawTotalPoints;

    return {
      id: participant.id,
type: participant.type,
leagueClass: participant.leagueClass,

// Потенциал бота не зависит от его текущего класса.
potentialClass: participant.type === 'bot'
  ? (participant.potentialClass || 'F')
  : null,

dailyPoints,
      totalPoints,
      rank: 0,
      movement: null,
      newClass: participant.leagueClass
    };
  });

  const groups = {};

  rows.forEach(row => {
    if (!groups[row.leagueClass]) {
      groups[row.leagueClass] = [];
    }

    groups[row.leagueClass].push(row);
  });

  // Места определяются отдельно внутри каждого класса.
  Object.values(groups).forEach(group => {
    group.sort((a, b) =>
  b.totalPoints - a.totalPoints ||
  (
    a.type === 'player' ? -1 :
    b.type === 'player' ? 1 :
    a.id.localeCompare(b.id)
  )
);

    group.forEach((row, index) => {
      row.rank = index + 1;
    });
  });

  return rows;
}

// Рассчитывает предполагаемые переходы,
// не меняя сохранённые данные турнира.
function previewTournamentTransitions(rows) {
  const groups = {};

  rows.forEach(row => {
    if (!groups[row.leagueClass]) {
      groups[row.leagueClass] = [];
    }

    groups[row.leagueClass].push(row);
  });

  Object.entries(groups).forEach(([className, group]) => {
    group.sort((a, b) => a.rank - b.rank);

    const rule = TOURNAMENT_CONFIG.movement[className] || {
      promote: 0,
      demote: 0,
      eliminate: 0
    };

    const count = group.length;

    const classIndex =
      TOURNAMENT_CONFIG.classes.indexOf(className);

    const percentCount = (total, percent, minimumOne) => {
      if (total <= 0 || percent <= 0) return 0;

      const rounded = Math.round(total * percent / 100);

      return Math.min(
        total,
        minimumOne ? Math.max(1, rounded) : rounded
      );
    };

    // Сначала резервируем места для понижения и выбывания.
// Они имеют приоритет над повышением.

// Выбывание возможно исключительно в F.
// Минимум один участник при любом размере класса.
const eliminateCount =
  classIndex === 0 &&
  count > 0 &&
  rule.eliminate > 0
    ? Math.max(
        1,
        percentCount(count, rule.eliminate, false)
      )
    : 0;

// В классах выше F минимум один участник понижается.
const demoteCount =
  classIndex > 0 &&
  count > 0 &&
  rule.demote > 0
    ? Math.max(
        1,
        percentCount(count, rule.demote, false)
      )
    : 0;

// Сколько мест необходимо зарезервировать.
const reservedCount = eliminateCount + demoteCount;

// Базовое количество повышаемых участников по проценту.
const promoteBaseCount =
  classIndex < TOURNAMENT_CONFIG.classes.length - 1 &&
  rule.promote > 0
    ? percentCount(count, rule.promote, true)
    : 0;

// Дополнительно повышаем ещё 10 человек.
// Но не занимаем места, зарезервированные под понижение/вылет.
const promoteCount =
  classIndex < TOURNAMENT_CONFIG.classes.length - 1
    ? Math.min(
        Math.max(0, count - reservedCount),
        promoteBaseCount + 10
      )
    : 0;

group.forEach((row, index) => {
  let newClass = className;
  let movement = 'stay';

  // Верхняя группа переходит в следующий класс.
  if (index < promoteCount) {
    newClass = TOURNAMENT_CONFIG.classes[classIndex + 1];
    movement = 'promoted';

  // В F нижняя группа выбывает.
  } else if (
    classIndex === 0 &&
    eliminateCount > 0 &&
    index >= count - eliminateCount
  ) {
    movement = 'eliminated';

  // В E и выше нижняя группа переходит на класс ниже.
  } else if (
    classIndex > 0 &&
    demoteCount > 0 &&
    index >= count - demoteCount
  ) {
    newClass = TOURNAMENT_CONFIG.classes[classIndex - 1];
    movement = 'demoted';
  }

  row.movement = movement;
  row.newClass = newClass;
});
  });

  return rows;
}


// Фактически применяет переходы и сохраняет их.
function applyTournamentTransitions(
  tournament,
  tournamentData,
  rows,
  dateStr
) {
  // Используем тот же расчёт, что и при предварительном отображении.
  previewTournamentTransitions(rows);

  rows.forEach(row => {
    const participant = tournament.roster.find(
      item => item.id === row.id
    );

    if (participant) {
      participant.active = row.movement !== 'eliminated';

      if (participant.active) {
        participant.leagueClass = row.newClass;
      }
    }

    if (row.type === 'player') {
      tournamentData.player.lastResult = {
        tournamentId: tournament.id,
        date: dateStr || null,
        place: row.rank,
        class: row.leagueClass,
        movement: row.movement,
        newClass: row.newClass,
        points: row.totalPoints
      };

      if (row.movement === 'eliminated') {
        tournamentData.player.eliminated = true;

      } else {
        tournamentData.player.currentClass = row.newClass;

        const oldBest = TOURNAMENT_CONFIG.classes.indexOf(
          tournamentData.player.bestClass || 'F'
        );

        const newBest = TOURNAMENT_CONFIG.classes.indexOf(
          row.newClass
        );

        tournamentData.player.bestClass =
          TOURNAMENT_CONFIG.classes[
            Math.max(oldBest, newBest)
          ];
      }

    } else {
      const bot = tournamentData.bots.find(
        item => item.id === row.id
      );

      if (!bot) return;

      bot.active = row.movement !== 'eliminated';

      if (bot.active) {
        // Меняем только текущий класс.
        // Потенциал бота остаётся неизменным.
        bot.leagueClass = row.newClass;
      }
    }
  });

  return rows.find(row => row.id === 'player') || null;
}

function finalizeTournamentDay(tournament, tournamentData, dateStr) {
  const day = ensureTournamentBotScores(tournament, dateStr);

  if (day.finalized) return;

  // 1. Фиксируем очки всех участников.
  const rows = calculateTournamentStandings(
    tournament,
    dateStr
  );

    // Списанные очки уже учтены в сохранённой сумме.
  // Сбрасываем временный штраф, чтобы не вычесть его повторно.
  if (rows.some(row => row.id === 'player')) {
    tournament.playerPointPenalty = 0;
  }

  const dayNumber = Math.round(
    (new Date(dateStr + 'T12:00:00') -
     new Date(tournament.startDate + 'T12:00:00')) / 86400000
  ) + 1;

  const playerRow = rows.find(row => row.id === 'player');

  const playerClassSize = playerRow
    ? rows.filter(row =>
        row.leagueClass === playerRow.leagueClass
      ).length
    : 0;

  // 2. Рассчитываем переходы игрока и всех ботов.
  applyTournamentTransitions(
    tournament,
    tournamentData,
    rows,
    dateStr
  );

  // 3. Сохраняем результат дня для календаря.
  day.finalized = true;

  day.snapshot = {
    date: dateStr,
    dayNumber,

    player: playerRow ? {
      dailyPoints: playerRow.dailyPoints,
      totalPoints: playerRow.totalPoints,
      leagueClass: playerRow.leagueClass,
      rank: playerRow.rank,
      classSize: playerClassSize,
      movement: playerRow.movement,
      newClass: playerRow.newClass
    } : null,

    activeParticipantsAfter: tournament.roster.filter(
      item => item.active !== false
    ).length,

    classCountsAfter: TOURNAMENT_CONFIG.classes.reduce(
      (result, className) => {
        result[className] = tournament.roster.filter(
          item =>
            item.active !== false &&
            item.leagueClass === className
        ).length;

        return result;
      },
      {}
    )
  };

  const playerEliminated =
    playerRow && playerRow.movement === 'eliminated';

  const isLastDay = dateStr === tournament.endDate;

  // Если турнир продолжается, готовим составы к следующему дню.
if (!playerEliminated && !isLastDay) {

  const nextDate = tournamentAddDays(dateStr, 1);

  if (nextDate <= tournament.endDate) {

    const nextDayFill = ensureDailyClassMinimum(
      tournament,
      nextDate
    );

    if (nextDayFill) {
      day.snapshot.nextDayClassCounts =
        nextDayFill.countsAfter;

      day.snapshot.nextDayAdditions =
        nextDayFill.additions;
    }
  }
}

  // 4. Завершаем турнир при вылете игрока или окончании 10-го дня.
  if (playerEliminated || isLastDay) {
   tournament.result = {
  date: dateStr,

  // Место определяется в исходном классе.
  place: playerRow ? playerRow.rank : null,

  // Сохраняем оба класса.
  sourceClass: playerRow
    ? playerRow.leagueClass
    : tournament.playerStartClass,

  // Итоговый класс — после распределения.
  class: playerRow
    ? playerRow.newClass
    : tournament.playerStartClass,

  points: playerRow ? playerRow.totalPoints : 0,

  movement: playerRow
    ? playerRow.movement
    : 'unknown',

  newClass: playerRow
    ? playerRow.newClass
    : tournament.playerStartClass,

  completedAt: new Date().toISOString()
};

    tournament.status = 'completed';
    tournament.completedAt = new Date().toISOString();

    tournamentData.activeTournamentId = null;
  }

  tournamentWriteJson(
    TOURNAMENT_STORAGE_KEY,
    tournamentData
  );
}

function processTournamentProgress() {

  let tournamentData = getTournamentData();

  let tournament = getActiveTournament(tournamentData);

  if (!tournament) return null;

  const todayStr = getTournamentCurrentDate(tournament);

  let dateStr = tournament.startDate;


  // Последовательно закрываем прошедшие дни.
  for (let i = 0; i < tournament.durationDays; i++) {

    if (
      dateStr >= todayStr ||
      dateStr > tournament.endDate
    ) {
      break;
    }

    let existingDay = tournament.days?.[dateStr];

    if (!existingDay?.finalized) {

      // Сначала пересчитываем начисления.
      syncCreditsFromLogs();

      // Важно: загружаем свежие данные,
      // чтобы не перезаписать пересчитанные очки.
      tournamentData = getTournamentData();

      tournament = getActiveTournament(tournamentData);

      if (!tournament) return null;

      existingDay = tournament.days?.[dateStr];

      if (!existingDay?.finalized) {

        finalizeTournamentDay(
          tournament,
          tournamentData,
          dateStr
        );
      }
    }

    if (tournament.status !== 'active') {
      return tournament;
    }

    dateStr = tournamentAddDays(dateStr, 1);
  }


  // Пересчитываем текущий игровой день.
  if (
    tournament.status === 'active' &&
    todayStr >= tournament.startDate &&
    todayStr <= tournament.endDate
  ) {

    syncCreditsFromLogs();

    // Повторно загружаем актуальные данные.
    tournamentData = getTournamentData();

    tournament = getActiveTournament(tournamentData);

    if (
      tournament &&
      tournament.status === 'active'
    ) {

      ensureTournamentBotScores(
        tournament,
        todayStr
      );

      tournamentWriteJson(
        TOURNAMENT_STORAGE_KEY,
        tournamentData
      );
    }
  }

  return tournament;
}

function getTournamentLiveStandings() {
  const tournament = processTournamentProgress();

  if (!tournament || tournament.status !== 'active') {
    return null;
  }

  const todayStr = getTournamentCurrentDate(tournament);

  if (
    todayStr < tournament.startDate ||
    todayStr > tournament.endDate
  ) {
    return null;
  }

  const rows = calculateTournamentStandings(tournament, todayStr);

// Предварительно рассчитываем переходы участников.
previewTournamentTransitions(rows);

const playerRow = rows.find(row => row.id === 'player');

  if (!playerRow) return null;

  return {
  tournament,
  player: playerRow,

  // Все активные участники всех классов.
  allStandings: rows,

  // Отдельно оставляем рейтинг класса игрока.
  classStandings: rows
    .filter(row => row.leagueClass === playerRow.leagueClass)
    .sort((a, b) => a.rank - b.rank)
};
}

function getTournamentMovementColor(movement) {
  if (movement === 'promoted') return '#6ab06a';

  if (
    movement === 'demoted' ||
    movement === 'eliminated'
  ) {
    return '#e87575';
  }

  return '#d9bd79';
}

// Рассчитывает статус игрока и расстояние до границы перехода.
function getTournamentPlayerStatusInfo(live) {
  if (!live || !live.player || !live.classStandings?.length) {
    return null;
  }

  const player = live.player;

  const rows = [...live.classStandings]
    .sort((a, b) => a.rank - b.rank);

  const playerPoints = Number(player.totalPoints) || 0;
  const movement = player.movement || 'stay';

  let label = tournamentText('staysInClass', {
  className: player.leagueClass
});

let detail = '';
let color = '#d9bd79';

// Повышение.
if (movement === 'promoted') {
  label = tournamentText('promoting');
  color = '#6ab06a';

    const promotedRows = rows.filter(
      row => row.movement === 'promoted'
    );

    const promotionBoundary =
      promotedRows[promotedRows.length - 1];

    if (promotionBoundary) {
      const margin = Math.max(
        0,
        playerPoints -
          (Number(promotionBoundary.totalPoints) || 0)
      );

      detail = tournamentText('aboveDemotionBoundary', {
  points: margin.toLocaleString()
});
    } else {
      detail = tournamentText('inPromotionZone');
    }

  // Выбывание или понижение.
  } else if (
    movement === 'eliminated' ||
    movement === 'demoted'
  ) {
    const isEliminated = movement === 'eliminated';

    label = isEliminated
  ? tournamentText('eliminating')
  : tournamentText('demotingToClass', {
      className: player.newClass
    });

    color = getTournamentMovementColor(movement);

    const safeRows = rows.filter(
      row => row.movement !== movement
    );

    const lastSafeRow = safeRows[safeRows.length - 1];

    const needed = lastSafeRow
      ? Math.max(
          1,
          (Number(lastSafeRow.totalPoints) || 0) -
            playerPoints + 1
        )
      : 0;

    detail = isEliminated
  ? tournamentText('pointsToAvoidElimination', {
      points: needed.toLocaleString()
    })
  : tournamentText('pointsToAvoidDemotion', {
      points: needed.toLocaleString()
    });

  // Игрок пока остаётся в своём классе.
  } else {
    const promotedRows = rows.filter(
      row => row.movement === 'promoted'
    );

    const promotionBoundary =
      promotedRows[promotedRows.length - 1];

    if (promotionBoundary) {
      const needed = Math.max(
        1,
        (Number(promotionBoundary.totalPoints) || 0) -
          playerPoints + 1
      );

      detail = tournamentText('pointsToPromotion', {
  points: needed.toLocaleString()
});

    } else {
      const demotedRows = rows.filter(
        row => row.movement === 'demoted'
      );

      const safeRows = rows.filter(
        row => row.movement !== 'demoted'
      );

      const lastSafeRow = safeRows[safeRows.length - 1];

      if (demotedRows.length && lastSafeRow) {
        const margin = Math.max(
          0,
          playerPoints -
            (Number(lastSafeRow.totalPoints) || 0)
        );

        detail = tournamentText('aboveDemotionBoundary', {
  points: margin.toLocaleString()
});
      } else {
        detail = tournamentText('noDemotionZoneToday');
      }
    }
  }

  return {
    label,
    detail,
    color,
    className: player.leagueClass,
    rank: player.rank,
    count: rows.length,
    player
  };
}

function maybeShowTournamentDailyPopup() {
  if (document.hidden) return;

  // Не перекрываем обучение и первоначальный ввод веса.
if (
document.getElementById('bw-prompt-modal') ||
document.getElementById('changelog-modal') ||
document.getElementById('app-update-modal') ||
document.getElementById('tutorial-modal') ||
(typeof tutorialState !== 'undefined' && tutorialState.active)
) {
return;
}

  const tournamentData = getTournamentData();
  const tournament = getActiveTournament(tournamentData);

  if (!tournament || tournament.status !== 'active') {
  maybeShowTournamentFinalPopup(tournamentData);
  return;
}

  if (document.getElementById('tournament-daily-popup')) {
    return;
  }

  const live = getTournamentLiveStandings();
  const info = getTournamentPlayerStatusInfo(live);

  if (!live || !info) return;

  const tournamentDate =
    getTournamentCurrentDate(tournament);

  // Один показ на каждый игровой день.
  // DEV-симуляция тоже учитывается.
  const storageKey =
    `tournamentDailyPopupV1:${tournament.id}:${tournamentDate}`;

  try {
    if (localStorage.getItem(storageKey) === '1') {
      return;
    }
  } catch (e) {}

  const dayNumber = Math.max(
    1,
    Math.floor(
      (
        new Date(tournamentDate + 'T12:00:00') -
        new Date(tournament.startDate + 'T12:00:00')
      ) / 86400000
    ) + 1
  );

  const duration = Number(tournament.durationDays) || 10;

  try {
    localStorage.setItem(storageKey, '1');
  } catch (e) {}

  document.body.insertAdjacentHTML('beforeend', `
    <div
      id="tournament-daily-popup"
      onclick="closeTournamentDailyPopup()"
      style="
        position:fixed;
        inset:0;
        z-index:10250;
        background:rgba(0,0,0,.82);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:16px;
        box-sizing:border-box;
      "
    >
      <div
        onclick="event.stopPropagation()"
        style="
          width:100%;
          max-width:390px;
          padding:19px;
          border:1px solid #665637;
          border-radius:15px;
          background:#191919;
          color:#eee;
          box-shadow:0 15px 45px rgba(0,0,0,.5);
        "
      >
        <div style="
          font-size:11px;
          color:#d9bd79;
          text-align:center;
          letter-spacing:.08em;
        ">
          ${tournamentText('dailyHeader', { day: dayNumber, duration })}
        </div>

        <h3 style="
          text-align:center;
          margin:8px 0 15px;
        ">
          ${tournamentText('todayResult')}
        </h3>

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          padding:11px;
          border-radius:10px;
          background:#24211b;
        ">
          <div>
            <div style="font-size:11px;color:#999">
              ${tournamentText('classPlace', { className: info.className, rank: info.rank, count: info.count })}
            </div>

            <strong style="
              display:block;
              color:${info.color};
              font-size:14px;
              margin-top:5px;
            ">
              ${escapeHtml(info.label)}
            </strong>

            <div style="
              color:#c5b88f;
              font-size:11px;
              margin-top:4px;
            ">
              ${escapeHtml(info.detail)}
            </div>
          </div>

          <div style="text-align:right">
            <strong style="font-size:22px">
              ${Number(live.player.totalPoints || 0).toLocaleString()}
            </strong>

            <div style="font-size:10px;color:#999">
              ${tournamentText('totalPoints')}
            </div>

            <div style="
              font-size:11px;
              color:#d9bd79;
              margin-top:5px;
            ">
              +${Number(live.player.dailyPoints || 0).toLocaleString()}
              ${tournamentText('today')}
            </div>
          </div>
        </div>

        <div style="
          font-size:11px;
          color:#777;
          text-align:center;
          margin:12px 0;
        ">
          ${tournamentDateText(tournamentDate)}
        </div>

        <button
          class="mini-btn"
          onclick="closeTournamentDailyPopup(true)"
          style="
            width:100%;
            padding:11px;
            background:#29251c;
            border-color:#796337;
            color:#f0d17d;
          "
        >
          ${tournamentText('openTournament')}
        </button>

        <button
          class="mini-btn"
          onclick="closeTournamentDailyPopup()"
          style="width:100%;margin-top:7px"
        >
          ${tournamentText('continue')}
        </button>
      </div>
    </div>
  `);
}

function maybeShowTournamentFinalPopup(tournamentData) {
  const completed = (tournamentData.tournaments || [])
    .filter(item =>
      item.status === 'completed' && item.result
    )
    .sort((a, b) =>
      String(b.completedAt || b.startedAt)
        .localeCompare(String(a.completedAt || a.startedAt))
    );

  const tournament = completed[0];

  if (!tournament) return;

  const key = `tournamentFinalPopupV1:${tournament.id}`;

  try {
    if (localStorage.getItem(key) === '1') return;
  } catch (e) {}

  const result = tournament.result;

  const movementText =
  result.movement === 'eliminated'
    ? tournamentText('finalEliminated')
    : result.movement === 'promoted'
      ? tournamentText('finalPromoted', {
          className: result.newClass
        })
      : result.movement === 'demoted'
        ? tournamentText('finalDemoted', {
            className: result.newClass
          })
        : tournamentText('finalStayed');

  const color = getTournamentMovementColor(result.movement);

  const date = result.date || tournament.endDate || '';

  try {
    localStorage.setItem(key, '1');
  } catch (e) {}

  document.body.insertAdjacentHTML('beforeend', `
    <div id="tournament-final-popup"
      onclick="closeTournamentFinalPopup()"
      style="
        position:fixed;
        inset:0;
        z-index:10260;
        background:rgba(0,0,0,.84);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:16px;
        box-sizing:border-box;
      "
    >
      <div onclick="event.stopPropagation()" style="
        width:100%;
        max-width:370px;
        padding:20px;
        background:#191919;
        border:1px solid #665637;
        border-radius:15px;
        color:#eee;
      ">
        <div style="
          text-align:center;
          font-size:30px
        ">
          🏁
        </div>

        <h3 style="text-align:center;margin:8px 0">
          ${tournamentText('tournamentCompleted')}
        </h3>

        <div style="
          text-align:center;
          font-size:14px;
          font-weight:700;
          color:${color};
          margin-bottom:14px
        ">
          ${movementText}
        </div>

        <div style="
          background:#24211b;
          padding:12px;
          border-radius:10px;
        ">
          <div style="
            display:flex;
            justify-content:space-between;
            margin-bottom:9px;
            font-size:12px
          ">
            <span style="color:#999">${tournamentText('classLabel')}</span>
            <strong>${result.class}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            margin-bottom:9px;
            font-size:12px
          ">
            <span style="color:#999">${tournamentText('placeLabel')}</span>
            <strong>${result.place || '—'}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            margin-bottom:9px;
            font-size:12px
          ">
            <span style="color:#999">${tournamentText('pointsEarnedLabel')}</span>
            <strong>${Number(result.points || 0).toLocaleString()}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            font-size:12px
          ">
            <span style="color:#999">${tournamentText('dateLabel')}</span>
            <strong>${tournamentDateText(date)}</strong>
          </div>
        </div>

        <button class="mini-btn"
          onclick="closeTournamentFinalPopup(true)"
          style="
            width:100%;
            margin-top:13px;
            background:#29251c;
            border-color:#796337;
            color:#f0d17d
          "
        >
          ${tournamentText('viewResult')}
        </button>

        <button class="mini-btn"
          onclick="closeTournamentFinalPopup()"
          style="width:100%;margin-top:7px"
        >
          ${tournamentText('continue')}
        </button>
      </div>
    </div>
  `);
}


function closeTournamentFinalPopup(openResult = false){
const modal = document.getElementById('tournament-final-popup');
animateModalClose(modal, () => {
if(openResult){ ratingActiveTab = 'tournament'; openRatingModal(); }
else { queueChangelogCheck(400); }
});
}

function closeTournamentDailyPopup(openTournament = false){
const modal = document.getElementById('tournament-daily-popup');
animateModalClose(modal, () => {
if(openTournament){
const live = getTournamentLiveStandings();
if(live?.player) tournamentClassTab = live.player.leagueClass;
ratingActiveTab = 'tournament';
openRatingModal();
} else {
queueChangelogCheck(400);
}
});
}


// Проверяем вход обратно в приложение.
document.addEventListener('visibilitychange', () => {
if (!document.hidden) {
checkAppUpdate();
queueChangelogCheck(300);
setTimeout(() => {
if(!document.getElementById('changelog-modal')) maybeShowTournamentDailyPopup();
}, 250);
}
});


// Краткая информация для экрана тренировки.
function renderTrainingTournamentStatusHtml() {
  const live = getTournamentLiveStandings();

  // Турнир ещё идёт.
  if (live) {
    const info = getTournamentPlayerStatusInfo(live);

    if (!info) return '';

    return `
      <div style="
        margin:-5px 0 12px;
        padding:8px 10px;
        border:1px solid #3b3426;
        border-radius:9px;
        background:#211e18;
        line-height:1.4;
      ">
        <div style="
          font-size:12px;
          color:#e0c779;
          font-weight:700
        ">
          🏆 ${tournamentText('classPlace', {
  className: info.className,
  rank: info.rank,
  count: info.count
})}
        </div>

        <div style="
          font-size:11px;
          color:${info.color};
          margin-top:3px
        ">
          ${info.label} · ${info.detail}
        </div>
      </div>
    `;
  }

  // Турнир уже завершён или игрок выбыл.
  const data = getTournamentData();
  const last = data.player.lastResult;

  if (!last) return '';

  const movementText =
  last.movement === 'eliminated'
    ? tournamentText('movementEliminated')
    : last.movement === 'promoted'
      ? tournamentText('movementPromotedToClass', {
          className: last.newClass
        })
      : last.movement === 'demoted'
        ? tournamentText('movementDemotedToClass', {
            className: last.newClass
          })
        : tournamentText('tournamentCompleted');

  const color = getTournamentMovementColor(last.movement);

  return `
    <div style="
      margin:-5px 0 12px;
      padding:9px 10px;
      border:1px solid ${color}55;
      border-radius:9px;
      background:#211e18;
      line-height:1.45;
    ">
      <div style="
        font-size:12px;
        font-weight:700;
        color:${color}
      ">
        🏁 ${movementText}
      </div>

      <div style="
        font-size:11px;
        color:#ddd;
        margin-top:4px
      ">
        ${tournamentText('lastResultSummary', {
  className: last.class,
  place: last.place,
  points: Number(last.points || 0).toLocaleString()
})}
      </div>

      <div style="
        font-size:10px;
        color:#999;
        margin-top:3px
      ">
        ${tournamentText('resultDate', {
  date: tournamentDateText(last.date)
})}
      </div>
    </div>
  `;
}




// Прокручивает таблицу к строке игрока.
function scrollTournamentPlayerIntoView() {
  requestAnimationFrame(() => {
    const row = document.getElementById('tournament-player-row');

    const list = row?.closest('.tournament-standings-scroll');

    if (!row || !list) return;

    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();

    const targetTop =
      list.scrollTop +
      rowRect.top -
      listRect.top -
      list.clientHeight / 2 +
      rowRect.height / 2;

    list.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth'
    });
  });
}

// DEV: завершает текущий игровой день и переносит турнир
// на следующий день, не изменяя реальную дату.
function simulateNextTournamentDay() {
      if (!DEV_TOOLS_ENABLED) return;
  processTournamentProgress();

  const tournamentData = getTournamentData();
  const tournament = getActiveTournament(tournamentData);

  if (!tournament) {
    alert(tournamentText('noActiveTournament'));
    openRatingModal();
    return;
  }

  const dateStr = getTournamentCurrentDate(tournament);

  if (
    dateStr < tournament.startDate ||
    dateStr > tournament.endDate
  ) {
    alert(tournamentText('alreadyCompleted'));
    openRatingModal();
    return;
  }

  const dayNumber = Math.round(
    (new Date(dateStr + 'T12:00:00') -
     new Date(tournament.startDate + 'T12:00:00')) / 86400000
  ) + 1;

  if (!confirm(
    tournamentText('confirmFinishDay', {
  day: dayNumber
})
  )) return;

  const day = tournament.days && tournament.days[dateStr];

  if (day && day.finalized) {
    alert(tournamentText('dayAlreadyCompleted'));
    return;
  }

  // Полностью рассчитываем текущий день.
  finalizeTournamentDay(
    tournament,
    tournamentData,
    dateStr
  );

  // Если турнир не закончился, двигаем только его дату.
  if (tournament.status === 'active') {
    tournament.simulatedDate =
      tournamentAddDays(dateStr, 1);

    tournamentWriteJson(
      TOURNAMENT_STORAGE_KEY,
      tournamentData
    );
  }

  openRatingModal();
}

function getTournamentAchievementRecord(tournament) {
  const result = tournament?.result;

  if (!result) return null;

  const finalizedDates = Object.keys(
    tournament.days || {}
  )
    .filter(date => tournament.days[date]?.finalized)
    .sort();

  const completionDate =
    result.date ||
    finalizedDates[finalizedDates.length - 1] ||
    String(
      tournament.completedAt ||
      result.completedAt ||
      tournament.endDate ||
      tournament.startDate ||
      ''
    ).slice(0, 10);

  const finalPlayerSnapshot =
    tournament.days?.[completionDate]?.snapshot?.player || null;

  const placeNumber = Number(result.place);

  const place =
    result.place !== null &&
    result.place !== undefined &&
    Number.isFinite(placeNumber) &&
    placeNumber > 0
      ? placeNumber
      : null;

  return {
    tournamentId: tournament.id,

    // Класс, в котором игрок занял указанное место.
tournamentClass:
  result.sourceClass ||
  result.class ||
  tournament.playerStartClass ||
  'F',

// Класс после завершения распределения.
reachedClass:
  result.class ||
  result.newClass ||
  tournament.playerStartClass ||
  'F',

    date: completionDate,
    startDate: tournament.startDate || '',
    place,
    points: Number(result.points) || 0,
    movement: result.movement || 'unknown',

    classSize:
      Number(result.classSize || finalPlayerSnapshot?.classSize) || null,

    completedAt: String(
      tournament.completedAt ||
      result.completedAt ||
      completionDate
    )
  };
}


function getTournamentAchievementReward(place) {
  if (place === 1) {
    return {
      icon: '🏆',
      title: tournamentText('winnerTitle'),
      short: tournamentText('firstPlace')
    };
  }

  if (place !== null && place <= 3) {
    return {
      icon: '🥇',
      title: tournamentText('podiumTitle'),
      short: tournamentText('placeShort', { place })
    };
  }

  if (place !== null && place <= 10) {
    return {
      icon: '⭐',
      title: tournamentText('top10Title'),
      short: tournamentText('placeShort', { place })
    };
  }

  return {
    icon: '🎖️',
    title: tournamentText('participantTitle'),
    short: place
      ? tournamentText('placeShort', { place })
      : tournamentText('participation')
  };
}

function openTournamentAchievementDetails(tournamentId) {
  const tournament = (getTournamentData().tournaments || [])
    .find(item => String(item.id) === String(tournamentId));

  if (!tournament || !tournament.result) return;

  const item = getTournamentAchievementRecord(tournament);

  if (!item) return;

  const reward = getTournamentAchievementReward(item.place);

  const movementMap = {
  promoted: tournamentText('movementPromoted'),
  demoted: tournamentText('movementDemoted'),
  eliminated: tournamentText('movementEliminated'),
  stay: tournamentText('movementStay')
};

const movementText =
  movementMap[item.movement] || tournamentText('completed');

  const movementColor =
    getTournamentMovementColor(item.movement);

  const dateLabel = item.date
    ? new Date(item.date + 'T12:00:00')
        .toLocaleDateString(tournamentText('dateLocale'))
    : '—';

  const classPlace = item.classSize
    ? `${item.place || '—'} / ${item.classSize}`
    : (item.place || '—');

  const old = document.getElementById(
    'tournament-achievement-detail'
  );

  if (old) old.remove();

  document.body.insertAdjacentHTML('beforeend', `
    <div
      id="tournament-achievement-detail"
      onclick="closeTournamentAchievementDetails(event)"
      style="
        position:fixed;
        inset:0;
        z-index:10240;
        background:rgba(0,0,0,.82);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:16px;
        box-sizing:border-box;
      "
    >
      <div
        onclick="event.stopPropagation()"
        style="
          width:100%;
          max-width:390px;
          max-height:85vh;
          overflow-y:auto;
          padding:19px;
          border:1px solid #665637;
          border-radius:15px;
          background:#191919;
          color:#eee;
          box-shadow:0 15px 45px rgba(0,0,0,.5);
        "
      >
        <div style="text-align:center;font-size:36px">
          ${reward.icon}
        </div>

        <h3 style="
          text-align:center;
          margin:7px 0 4px;
        ">
          ${reward.title}
        </h3>

        <div style="
          text-align:center;
          color:#d9bd79;
          font-size:13px;
        ">
          ${tournamentText('classAndReward', { className: item.tournamentClass, reward: reward.short })}
        </div>

        <div style="margin-top:16px;border-top:1px solid #333">

          <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #2e2e2e;
          ">
            <span style="color:#999">${tournamentText('resultDateLabel')}</span>
            <strong>${dateLabel}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #2e2e2e;
          ">
            <span style="color:#999">${tournamentText('placeInClass')}</span>
            <strong>${classPlace}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #2e2e2e;
          ">
            <span style="color:#999">${tournamentText('classAfterResult')}</span>
            <strong>${escapeHtml(item.reachedClass)}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #2e2e2e;
          ">
            <span style="color:#999">${tournamentText('resultLabel')}</span>
            <strong style="color:${movementColor}">
              ${movementText}
            </strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #2e2e2e;
          ">
            <span style="color:#999">${tournamentText('pointsEarnedLabel')}</span>
            <strong>${item.points.toLocaleString()}</strong>
          </div>

          <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
          ">
            <span style="color:#999">${tournamentText('tournamentStarted')}</span>
            <strong>${item.startDate || '—'}</strong>
          </div>

        </div>

        <button
          class="mini-btn"
          onclick="closeTournamentAchievementDetails()"
          style="width:100%;margin-top:13px"
        >
          ${t('common.close')}
        </button>
      </div>
    </div>
  `);
}


function closeTournamentAchievementDetails(event){
const modal = document.getElementById('tournament-achievement-detail');
if(!modal) return;
if(event && event.target !== modal) return;
animateModalClose(modal);
}

function renderTournamentAchievementsHtml(tournamentData) {
  const results = (tournamentData.tournaments || [])
    .filter(item =>
      item.status === 'completed' && item.result
    )
    .map(getTournamentAchievementRecord)
    .filter(Boolean)
    .sort((a, b) => {
      // Главный приоритет — класс.
      const aClass = TOURNAMENT_CONFIG.classes.indexOf(
        a.tournamentClass
      );

      const bClass = TOURNAMENT_CONFIG.classes.indexOf(
        b.tournamentClass
      );

      if (aClass !== bClass) {
        return bClass - aClass;
      }

      // Внутри класса лучшее место располагается выше.
      const aPlace = a.place ?? Number.POSITIVE_INFINITY;
      const bPlace = b.place ?? Number.POSITIVE_INFINITY;

      if (aPlace !== bPlace) {
        return aPlace - bPlace;
      }

      return String(b.completedAt).localeCompare(
        String(a.completedAt)
      );
    });

  const highestClass = results.length
    ? results[0].tournamentClass
    : '—';

  const bestResult = results
    .filter(item => item.place !== null)
    .sort((a, b) =>
      a.place - b.place ||
      TOURNAMENT_CONFIG.classes.indexOf(b.tournamentClass) -
      TOURNAMENT_CONFIG.classes.indexOf(a.tournamentClass)
    )[0] || null;

  const awardsHtml = results.length
    ? results.map((item, index) => {
        const reward = getTournamentAchievementReward(item.place);

        const dateLabel = item.date
          ? new Date(item.date + 'T12:00:00')
              .toLocaleDateString(tournamentText('dateLocale'))
          : tournamentText('unknownDate');

        const id = String(item.tournamentId || '')
          .replace(/'/g, "\\'");

        return `
          <button
            type="button"
            onclick="openTournamentAchievementDetails('${id}')"
            style="
              width:100%;
              min-width:0;
              padding:13px;
              border:1px solid #665637;
              border-radius:11px;
              background:linear-gradient(145deg,#302a1d,#202020);
              color:#eee;
              text-align:left;
              cursor:pointer;
              display:flex;
              align-items:center;
              gap:11px;
              font-family:inherit;
            "
          >
            <span style="
              font-size:28px;
              flex:0 0 34px;
              text-align:center;
            ">
              ${reward.icon}
            </span>

            <span style="min-width:0;flex:1">
              <strong style="
                display:block;
                font-size:13px;
              ">
                ${reward.title}
              </strong>

              <span style="
                display:block;
                color:#d9bd79;
                font-size:11px;
                margin-top:3px;
              ">
                ${tournamentText('classAndReward', { className: item.tournamentClass, reward: reward.short })}
              </span>

              <span style="
                display:block;
                color:#999;
                font-size:10px;
                margin-top:3px;
              ">
                ${tournamentText('dateAndPoints', {
  date: dateLabel,
  points: item.points.toLocaleString()
})}
              </span>
            </span>

            <span style="
              color:#a89569;
              font-size:18px;
            ">›</span>
          </button>
        `;
      }).join('')
    : `
      <div style="
        padding:14px;
        color:#888;
        font-size:12px;
      ">
        ${tournamentText('noCompletedTournaments')}
        ${tournamentText('rewardAfterCompletion')}
      </div>
    `;

  return `
    <div class="ex" style="
      padding:14px;
      margin-bottom:12px;
    ">
      <div style="
        font-size:15px;
        font-weight:700;
        margin-bottom:7px;
      ">
        ${tournamentText('awardBoard')}
      </div>

      <div style="
        font-size:11px;
        color:#999;
        line-height:1.45;
        margin-bottom:13px;
      ">
        ${tournamentText('awardOrder')}
      </div>

      <div class="tournament-awards-board" style="
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
        gap:8px;
      ">
        ${awardsHtml}
      </div>

      <div style="
        display:flex;
        flex-wrap:wrap;
        gap:12px;
        margin-top:14px;
        padding-top:10px;
        border-top:1px solid #333;
        font-size:11px;
        color:#999;
      ">
        <span>
          	${tournamentText('completedCount')}:
          <strong style="color:#ddd">${results.length}</strong>
        </span>

        <span>
          ${tournamentText('bestPlace')}:
          <strong style="color:#ddd">
            ${bestResult
              ? `${bestResult.place} · ${escapeHtml(bestResult.tournamentClass)}`
              : '—'
            }
          </strong>
        </span>

        <span>
          ${tournamentText('highestClass')}
          <strong style="color:#d9bd79">
            ${escapeHtml(highestClass)}
          </strong>
        </span>
      </div>
    </div>
  `;
}


function renderTournamentCalendarHtml(tournamentData, live) {
  const active = getActiveTournament(tournamentData);

  const completed = tournamentData.tournaments
    .filter(item => item.status === 'completed')
    .sort((a, b) =>
      String(b.completedAt || b.startedAt)
        .localeCompare(String(a.completedAt || a.startedAt))
    );

  const tournament = active || completed[0];

  if (!tournament) {
    return `
      <div class="ex" style="padding:14px;color:#888;font-size:13px">
        ${tournamentText('calendarAfterFirstTournament')}
      </div>
    `;
  }

  const todayStr = active
  ? getTournamentCurrentDate(active)
  : fmt(todayDate());
  const duration = tournament.durationDays || 10;
  const cells = [];

  for (let i = 0; i < duration; i++) {
    const dateStr = tournamentAddDays(tournament.startDate, i);
    const day = tournament.days && tournament.days[dateStr];

    let player = day?.snapshot?.player || null;

    // Живые данные для сегодняшнего дня.
    if (
      active &&
      dateStr === todayStr &&
      live &&
      live.player
    ) {
      player = {
        dailyPoints: live.player.dailyPoints,
        totalPoints: live.player.totalPoints,
        leagueClass: live.player.leagueClass,
        rank: live.player.rank,
        classSize: live.classStandings.length,
        movement: live.player.movement,
newClass: live.player.newClass
      };
    }

    const isFuture = active && dateStr > todayStr;
    const dateLabel = tournamentDateText(dateStr, {
  day: '2-digit',
  month: '2-digit'
});

    const movementText = player?.movement === 'promoted'
  ? `${tournamentText('movementPromoted')}`
  : player?.movement === 'demoted'
    ? `${tournamentText('movementDemoted')}`
    : player?.movement === 'eliminated'
      ? `${tournamentText('movementEliminated')}`
      : '';

const movementColor = getTournamentMovementColor(
  player?.movement
);

    cells.push(`
      <div style="
        min-width:0;
        padding:9px 4px;
        border-radius:9px;
        background:${
          dateStr === todayStr && active
            ? '#293326'
            : 'var(--card2,#242424)'
        };
        border:1px solid ${
          dateStr === todayStr && active
            ? '#6a9c5d'
            : 'var(--border,#444)'
        };
        text-align:center;
        opacity:${isFuture ? .4 : 1}
      ">
        <div style="font-size:10px;color:#999">
          ${tournamentText('calendarDay', { day: i + 1 })}
        </div>

        <div style="font-size:10px;color:#777;margin-top:3px">
          ${dateLabel}
        </div>

        ${
          player
            ? `
              <strong style="display:block;font-size:18px;margin-top:7px">
                ${player.rank}
              </strong>

              <div style="font-size:10px;color:#999">${tournamentText('calendarPlace')}</div>

              <div style="font-size:12px;color:#d9bd79;margin-top:5px">
                ${player.leagueClass}
              </div>

              <div style="font-size:11px;color:#aaa;margin-top:5px">
                +${player.dailyPoints || 0}
              </div>

              <div style="font-size:9px;color:#888;margin-top:3px">
                ${tournamentText('totalPointsSuffix', { points: Number(player.totalPoints || 0).toLocaleString() })}
              </div>

              ${
                movementText
                  ? `<div style="font-size:9px;color:${movementColor};margin-top:5px">${movementText}</div>`
                  : ''
              }
            `
            : `
              <div style="font-size:20px;color:#555;margin-top:15px">
                —
              </div>
            `
        }
      </div>
    `);
  }

  return `
    <div class="ex" style="padding:14px">
      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:8px;
        margin-bottom:13px
      ">
        <strong style="font-size:14px">${tournamentText('calendarTitle')}</strong>
        <span style="font-size:11px;color:#999">
          ${active ? tournamentText('current') : tournamentText('completed')}
        </span>
      </div>

      <div style="
        display:grid;
        grid-template-columns:repeat(5,minmax(0,1fr));
        gap:6px
      ">
        ${cells.join('')}
      </div>

      <div style="font-size:10px;color:#888;margin-top:10px;line-height:1.5">
  ${tournamentText('calendarLegend')}
</div>
    </div>
  `;
}

let tournamentClassTab = null;

function switchTournamentClassTab(className) {
  tournamentClassTab = className;
  openRatingModal();
}

function renderTournamentStandingsHtml(
  allRows,
  playerClass
) {
  const availableClasses = TOURNAMENT_CONFIG.classes.filter(
    className =>
      allRows.some(row => row.leagueClass === className)
  );

  if (!availableClasses.length) {
    return `
      <div style="padding:15px;color:#888">
        ${tournamentText('noParticipants')}
      </div>
    `;
  }

  if (!availableClasses.includes(tournamentClassTab)) {
    tournamentClassTab =
      availableClasses.includes(playerClass)
        ? playerClass
        : availableClasses[0];
  }

  const activeClass = tournamentClassTab;

  const tabsHtml = availableClasses.map(className => {
    const count = allRows.filter(
      row => row.leagueClass === className
    ).length;

    const active = className === activeClass;
    const isPlayerClass = className === playerClass;

    return `
      <button
        onclick="switchTournamentClassTab('${className}')"
        style="
          flex:0 0 auto;
          min-width:65px;
          padding:9px 12px;
          border-radius:8px;
          border:1px solid ${
  active ? '#92783e' :
  isPlayerClass ? '#b79b55' :
  '#383838'
};

background:${
  active ? '#38301f' :
  isPlayerClass ? '#29251c' :
  '#242424'
};

color:${active || isPlayerClass ? '#f0d17d' : '#999'};
          font-size:12px;
          font-weight:${active ? '700' : '500'};
          cursor:pointer;
        "
      >
        ${className}${isPlayerClass ? ' ★' : ''}
        <span style="
          opacity:.65;
          font-size:10px;
          margin-left:3px
        ">${count}</span>
      </button>
    `;
  }).join('');

  const classRows = allRows
    .filter(row => row.leagueClass === activeClass)
    .sort((a, b) => a.rank - b.rank);

  const standingsHtml = classRows.map(row => {
    const isPlayer = row.id === 'player';

    const isRed =
      row.movement === 'demoted' ||
      row.movement === 'eliminated';

    const color =
      row.movement === 'promoted' ? '#6ab06a' :
      isRed ? '#e87575' :
      isPlayer ? '#e8c46d' : '#ddd';

    const movementText =
  row.movement === 'promoted'
    ? tournamentText('rowPromoted')
    : row.movement === 'eliminated'
      ? tournamentText('rowEliminated')
      : row.movement === 'demoted'
        ? tournamentText('rowDemotedTo', { className: row.newClass })
        : '';

    return `
      <div
        ${isPlayer ? 'id="tournament-player-row"' : ''}
        style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:8px;
          padding:8px 7px;
          border-bottom:1px solid var(--border,#333);
          border-radius:${isPlayer ? '6px' : '0'};
          background:${isPlayer ? '#3a321f' : 'transparent'};
          color:${color};
          font-size:12px;
        "
      >
        <span style="min-width:0;flex:1">
          <strong>${row.rank}.</strong>

          ${isPlayer
  ? tournamentText('you')
  : tournamentText('participant', { id: row.id.slice(-4) })
}

          ${movementText ? `
            <span style="
              display:block;
              font-size:10px;
              margin-top:3px;
              color:${getTournamentMovementColor(row.movement)};
            ">
              ${movementText}
            </span>
          ` : ''}
        </span>

        <span style="text-align:right;white-space:nowrap">
          <strong>${row.totalPoints.toLocaleString()}</strong>

          <small style="
            display:block;
            color:#888;
            font-size:9px;
          ">
            ${tournamentText('dailyPointsShort', { points: row.dailyPoints || 0 })}
          </small>
        </span>
      </div>
    `;
  }).join('');

  return `
    <div class="tournament-standings">

      <!-- Панель классов не входит в прокручиваемый список -->
      <div class="tournament-class-tabs" style="
        background:#191919;
        padding:7px 0 9px;
        border-bottom:1px solid #333;
      ">
        <div style="
          display:flex;
          gap:6px;
          overflow-x:auto;
          padding-bottom:3px;
          -webkit-overflow-scrolling:touch;
          scrollbar-width:thin;
        ">
          ${tabsHtml}
        </div>
      </div>

      <!-- Прокручиваются только участники -->
      <div class="tournament-standings-scroll" style="
        max-height:460px;
        overflow-y:auto;
        overscroll-behavior:contain;
        border-top:1px solid var(--border,#333);
      ">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          padding:8px 6px;
          background:#202020;
          color:#d9bd79;
          border-bottom:1px solid #444;
          font-size:11px;
          font-weight:700;
        ">
          <span>${tournamentText('classWithName', { className: activeClass })}</span>
          <span>${tournamentText('participantCount', { count: classRows.length })}</span>
        </div>

        <div>
          ${standingsHtml}
        </div>
      </div>

    </div>
  `;
}


function renderTournamentPanelHtml() {
  processTournamentProgress();

  const tournamentData = getTournamentData();
  const credits = syncCreditsFromLogs();
  const active = getActiveTournament(tournamentData);

  const playerClass = active
  ? (tournamentData.player.currentClass || 'F')
  : 'F';
  const balance = credits.balance || 0;

  // Турнир ещё не запущен
  if (!active) {
    const last = tournamentData.player.lastResult;
    const canStart = balance >= TOURNAMENT_CONFIG.entryFee;

      const lastMovementText = last
  ? (
      last.movement === 'eliminated'
        ? tournamentText('movementEliminated')
        : last.movement === 'promoted'
          ? tournamentText('movementPromotedToClass', {
              className: last.newClass
            })
          : last.movement === 'demoted'
            ? tournamentText('movementDemotedToClass', {
                className: last.newClass
              })
            : tournamentText('movementStay')
    )
  : '';

  const lastMovementColor = last
    ? getTournamentMovementColor(last.movement)
    : '#999';

    return `
      <div class="ex" style="margin-bottom:14px;padding:14px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong>	${tournamentText('panelTitle')}</strong>
          <strong style="font-size:20px">${playerClass}</strong>
        </div>

        <div style="font-size:13px;color:var(--muted,#999);margin-top:8px">
          ${tournamentText('yourClass')}
        </div>

        <div style="margin-top:12px;font-size:14px">
          ${tournamentText('balanceCredits', { balance: balance.toLocaleString() })}
        </div>

        ${last ? `
  <div style="
    margin-top:12px;
    padding:12px;
    border-radius:10px;
    background:#211e18;
    border:1px solid ${lastMovementColor}66;
  ">
    <div style="
      font-size:11px;
      color:#999;
      margin-bottom:5px
    ">
      	${tournamentText('lastTournamentResult')}
    </div>

    <strong style="
      display:block;
      font-size:14px;
      color:${lastMovementColor}
    ">
      ${lastMovementText}
    </strong>

    <div style="
      font-size:12px;
      color:#ddd;
      margin-top:7px
    ">
      ${tournamentText('classLabel')}: ${last.class}
      ${last.newClass && last.newClass !== last.class
        ? ` → ${last.newClass}`
        : ''}
    </div>

    <div style="
      font-size:12px;
      color:#ddd;
      margin-top:4px
    ">
      ${tournamentText('placeLabel')}: ${last.place}
    </div>

    <div style="
      font-size:12px;
      color:#ddd;
      margin-top:4px
    ">
      ${tournamentText('pointsEarnedLabel')}: ${Number(last.points || 0).toLocaleString()}
    </div>

    <div style="
      font-size:10px;
      color:#888;
      margin-top:6px
    ">
      ${tournamentText('dateLabel')}: ${last.date || '—'}
    </div>
  </div>
` : ''}

        <button
          class="mini-btn"
          style="width:100%;margin-top:12px;opacity:${canStart ? 1 : .45}"
          ${canStart ? 'onclick="startTournamentFromModal()"' : 'disabled'}
        >
          ${tournamentText('startTournament', { fee: TOURNAMENT_CONFIG.entryFee.toLocaleString() })}
        </button>

                ${!canStart ? `
          <div style="font-size:12px;color:#d98e65;margin-top:7px">
            ${tournamentText('missingCredits', {
  amount: (TOURNAMENT_CONFIG.entryFee - balance).toLocaleString()
})}
          </div>
        ` : ''}
        ${DEV_TOOLS_ENABLED ? `
  <button
    class="mini-btn"
    onclick="openDeveloperGrantModal()"
    style="
      width:100%;
      margin-top:9px;
      background:#29251c;
      border-color:#796337;
      color:#f0d17d;
    ">
    ${tournamentText('developerGrantButton')}
  </button>
` : ''}
      </div>
    `;
  }

  // Активный турнир
const live = getTournamentLiveStandings();

if (!live) return '';

const todayStr = getTournamentCurrentDate(active);

const dayNumber = Math.floor(
  (new Date(todayStr + 'T12:00:00') -
   new Date(active.startDate + 'T12:00:00')) / 86400000
) + 1;

const rows = live.classStandings;
const player = live.player;
const statusInfo = getTournamentPlayerStatusInfo(live);

// Полная турнирная таблица.
const standingsHtml = renderTournamentStandingsHtml(
  live.allStandings,
  player.leagueClass
);

return `
  <div class="ex" style="margin-bottom:14px;padding:14px">

    <div style="
      display:flex;
      justify-content:space-between;
      align-items:center
    ">
      <strong>${tournamentText('activeTitle', {
  className: player.leagueClass
})}</strong>

          <div style="
      margin:9px 0 12px;
      padding:9px 11px;
      border:1px solid #3b3426;
      border-radius:9px;
      background:#211e18;
    ">
      <div style="
        font-size:13px;
        font-weight:700;
        color:${statusInfo.color}
      ">
        ${statusInfo.label}
      </div>

      <div style="
        font-size:11px;
        color:#c5b88f;
        margin-top:3px
      ">
        ${statusInfo.detail}
      </div>
    </div>

      <span style="font-size:12px;color:#999">
        ${tournamentText('dayProgress', { day: dayNumber, duration: active.durationDays || 10 })}
      </span>
    </div>

    <div style="display:flex;gap:8px;margin:12px 0">

      <div style="
        flex:1;
        background:var(--card2,#222);
        padding:10px;
        border-radius:9px
      ">
        <div style="font-size:11px;color:#999">
          ${tournamentText('placeInClass')}
        </div>

        <strong style="font-size:21px">
          ${player.rank}
        </strong>

        <span style="font-size:11px;color:#999">
          / ${rows.length}
        </span>
      </div>

      <div style="
        flex:1;
        background:var(--card2,#222);
        padding:10px;
        border-radius:9px
      ">
        <div style="font-size:11px;color:#999">
          ${tournamentText('tournamentPoints')}
        </div>

        <strong style="font-size:21px">
          ${player.totalPoints.toLocaleString()}
        </strong>

        <div style="font-size:10px;color:#999;margin-top:3px">
          ${tournamentText('dailyPointsShort', {
  points: player.dailyPoints || 0
})}
        </div>
      </div>

    </div>

    <div style="font-size:13px;font-weight:600;margin:12px 0 5px">
      ${tournamentText('allParticipants')}
    </div>

    <div style="
      display:flex;
      flex-wrap:wrap;
      gap:8px 12px;
      font-size:10px;
      margin:7px 0 9px
    ">
      <span style="color:#6ab06a">
        ${tournamentText('legendPromoted')}
      </span>

      <span style="color:#e87575">
        ${tournamentText('legendEliminated')}
      </span>

      <span style="color:#e87575">
  ${tournamentText('legendDemoted')}
</span>
    </div>

        <div style="border-top:1px solid var(--border,#333)">
  ${standingsHtml}
</div>

    ${DEV_TOOLS_ENABLED ? `
  <button
    class="mini-btn"
    onclick="simulateNextTournamentDay()"
    style="
      width:100%;
      margin-top:12px;
      border-color:#796337;
      background:#29251c;
      color:#f0d17d
    "
  >
    ${tournamentText('simulateNextDay')}
  </button>

  <button
    class="mini-btn"
    onclick="openDeveloperGrantModal()"
    style="
      width:100%;
      margin-top:9px;
      background:#29251c;
      border-color:#796337;
      color:#f0d17d;
    ">
    ${tournamentText('developerGrantButton')}
  </button>

  <div style="
    font-size:10px;
    color:#888;
    margin-top:6px;
    line-height:1.45
  ">
    ${tournamentText('simulationExplanation')}
  </div>
` : ''}

  </div>
`;
}

// DEV-инструменты. false — отключены, true — включены.
const DEV_TOOLS_ENABLED = false;

let ratingActiveTab = 'tournament';

function switchRatingTab(tab) {
  const allowed = ['tournament', 'achievements', 'rating'];

  if (!allowed.includes(tab)) return;

  // При входе во вкладку турнира выбираем класс игрока.
  if (tab === 'tournament') {
    const live = getTournamentLiveStandings();

    if (live?.player) {
      tournamentClassTab = live.player.leagueClass;
    }
  }

  ratingActiveTab = tab;
  openRatingModal();
}

function renderRatingTabsHtml() {
  const tabs = [
  {
    id: 'rating',
    label: tournamentText('tabMyRating')
  },
  {
    id: 'tournament',
    label: tournamentText('tabTournament')
  },
  {
    id: 'achievements',
    label: tournamentText('tabAchievements')
  }
];

  return `
        <div class="rating-tabs" style="
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:5px;
      margin-bottom:14px;
      padding-bottom:12px;
      border-bottom:1px solid #333
    ">
      ${tabs.map(tab => {
        const active = ratingActiveTab === tab.id;

        return `
                    <button
            class="rating-main-tab"
            data-rating-tab="${tab.id}"
            onclick="switchRatingTab('${tab.id}')"
            style="
              min-width:0;
              padding:9px 3px;
              border-radius:8px;
              border:1px solid ${active ? '#92783e' : '#383838'};
              background:${active ? '#38301f' : '#242424'};
              color:${active ? '#f0d17d' : '#999'};
              font-size:11px;
              font-weight:${active ? '700' : '500'};
              cursor:pointer
            "
          >${tab.label}</button>
        `;
      }).join('')}
    </div>
  `;
}

function renderTournamentTabHtml() {
  // Сначала обрабатываем пропущенные дни.
  processTournamentProgress();

  const tournamentData = getTournamentData();
  const live = getTournamentLiveStandings();

  return `
    ${renderTournamentPanelHtml()}
    ${renderTournamentCalendarHtml(tournamentData, live)}
  `;
}


function startTournamentFromModal() {
  const result = startTournament();

  if (!result.ok) {
    if (result.reason === 'not-enough-credits') {
      alert(tournamentText('missingCredits', {
  amount: TOURNAMENT_CONFIG.entryFee.toLocaleString()
}));
    } else {
      alert(tournamentText('startFailed'));
    }
    return;
  }

    tournamentClassTab = 'F';
  ratingActiveTab = 'tournament';

  openRatingModal();
}

// Открытие окна выдачи ресурсов разработчиком.
function openDeveloperGrantModal() {
      if (!DEV_TOOLS_ENABLED) return;
  const old = document.getElementById('developer-grant-modal');
  if (old) old.remove();

  document.body.insertAdjacentHTML('beforeend', `
    <div id="developer-grant-modal"
      onclick="closeDeveloperGrantModal(event)"
      style="
        position:fixed;
        inset:0;
        z-index:10100;
        background:rgba(0,0,0,.8);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:16px;
      ">

      <div onclick="event.stopPropagation()"
        style="
          width:100%;
          max-width:380px;
          padding:18px;
          border-radius:14px;
          background:#1b1b1b;
          border:1px solid #796337;
          color:#eee;
        ">

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          margin-bottom:16px;
        ">
          <strong style="font-size:17px">
            ${tournamentText('devGrantTitle')}
          </strong>

          <button onclick="closeDeveloperGrantModal()"
            style="
              border:0;
              background:transparent;
              color:#999;
              font-size:23px;
              cursor:pointer;
            ">×</button>
        </div>

        <label style="
          display:block;
          font-size:12px;
          color:#999;
          margin-bottom:7px;
        ">
          ${tournamentText('resourceType')}
        </label>

        <select id="dev-grant-type"
          style="
            box-sizing:border-box;
            width:100%;
            padding:11px;
            margin-bottom:14px;
            background:#292929;
            border:1px solid #444;
            border-radius:8px;
            color:#eee;
            font-size:14px;
          ">

          <option value="credits">${tournamentText('creditsResource')}</option>
          <option value="ratingPoints">${tournamentText('ratingPointsResource')}</option>

        </select>

        <label style="
          display:block;
          font-size:12px;
          color:#999;
          margin-bottom:7px;
        ">
          ${tournamentText('amount')}
        </label>

        <input
          id="dev-grant-amount"
          type="number"
          min="1"
          max="1000000000"
          step="1"
          placeholder="${tournamentText('amountPlaceholder')}"
          style="
            box-sizing:border-box;
            width:100%;
            padding:11px;
            background:#292929;
            border:1px solid #444;
            border-radius:8px;
            color:#eee;
            font-size:16px;
          "
        >

        <button onclick="grantDeveloperResource()"
          style="
            width:100%;
            margin-top:16px;
            padding:12px;
            border-radius:9px;
            background:#47391e;
            border:1px solid #92783e;
            color:#f0d17d;
            font-weight:700;
            font-size:14px;
            cursor:pointer;
          ">
          ${tournamentText('grantResource')}
        </button>

        <div style="
          font-size:10px;
          color:#777;
          margin-top:9px;
          text-align:center;
        ">
          ${tournamentText('savedImmediately')}
        </div>

      </div>
    </div>
  `);

  const input = document.getElementById('dev-grant-amount');
  if (input) input.focus();
}


function closeDeveloperGrantModal(event){
const modal = document.getElementById('developer-grant-modal');
if(!modal) return;
if(event && event.target !== modal) return;
animateModalClose(modal);
}


function grantDeveloperResource() {
      if (!DEV_TOOLS_ENABLED) return;
  const type = document.getElementById('dev-grant-type')?.value;
  const input = document.getElementById('dev-grant-amount');

  if (!input) return;

  const amount = Number(input.value);

  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 1000000000
  ) {
    alert(tournamentText('invalidAmount'));
    return;
  }

  if (type === 'credits') {
    const credits = getCreditsData();

    credits.balance =
      (Number(credits.balance) || 0) + amount;

    credits.totalEarned =
      (Number(credits.totalEarned) || 0) + amount;

    tournamentWriteJson(
      CREDITS_STORAGE_KEY,
      credits
    );

    alert(tournamentText('creditsGranted', {
  amount: amount.toLocaleString()
}));

  } else if (type === 'ratingPoints') {
    const bonuses = tournamentReadJson(
      RATING_BONUS_STORAGE_KEY,
      {}
    );

    const activeTournament = getActiveTournament();

const dateStr = activeTournament
  ? getTournamentCurrentDate(activeTournament)
  : fmt(todayDate());

    bonuses[dateStr] =
      (Number(bonuses[dateStr]) || 0) + amount;

    tournamentWriteJson(
      RATING_BONUS_STORAGE_KEY,
      bonuses
    );
    syncCreditsFromLogs();

    alert(tournamentText('ratingPointsGranted', {
  amount: amount.toLocaleString()
}));

  } else {
    return;
  }

  closeDeveloperGrantModal();

  // После выдачи очков сразу открываем личный рейтинг.
  if (type === 'ratingPoints') {
  ratingActiveTab = getActiveTournament()
    ? 'tournament'
    : 'rating';
}

  openRatingModal();
}

// Открываем окно рейтинга
// Автоматически скрываем подписи, если между ними мало места
function fitRatingTickLabels(){
  const root = document.querySelector('#rating-modal .rating-ticks');
  if(!root) return;

  const ticks = Array.from(root.querySelectorAll('.rating-tick'));

  // Сначала возвращаем все подписи
  ticks.forEach(tick => {
    tick.classList.remove('rating-tick-label-hidden');
  });

  if(ticks.length <= 2) return;

  // Минимальное свободное расстояние между подписями
  const MIN_GAP = 14;

  // Получаем фактическую ширину каждой подписи
  const boxes = ticks.map(tick => {
    const labels = [
      tick.querySelector('span'),
      tick.querySelector('small')
    ].filter(Boolean);

    const rects = labels.map(el => el.getBoundingClientRect());

    return {
      left: Math.min(...rects.map(r => r.left)),
      right: Math.max(...rects.map(r => r.right))
    };
  });

  // Первая отметка всегда видима
  let lastVisibleRight = boxes[0].right;

  // Последняя отметка тоже всегда видима
  const lastIndex = ticks.length - 1;
  const lastLeft = boxes[lastIndex].left;

  // Проверяем все промежуточные отметки
  for(let i = 1; i < lastIndex; i++){

    const box = boxes[i];

    const gapFromPrevious = box.left - lastVisibleRight;
    const gapToNext = lastLeft - box.right;

    // Оставляем подпись только при достаточном расстоянии
    if(
      gapFromPrevious >= MIN_GAP &&
      gapToNext >= MIN_GAP
    ){
      lastVisibleRight = box.right;
    } else {
      ticks[i].classList.add('rating-tick-label-hidden');
    }
  }
}

// Пересчитываем при изменении размера окна
window.addEventListener('resize', fitRatingTickLabels);
function openRatingModal(){
  const existingModal = document.getElementById('rating-modal');

  // При первом открытии сразу выбираем класс игрока.
  if (!existingModal && ratingActiveTab === 'tournament') {
    const live = getTournamentLiveStandings();

    if (live?.player) {
      tournamentClassTab = live.player.leagueClass;
    }
  }

  const dateStr = fmt(currentDate);
  const dayLog = store.logs[dateStr] || {};
  const plan = getPlan(currentDate);

  const credits = syncCreditsFromLogs();
const summary = getRatingSummary(dateStr);

const tournamentData = getTournamentData();

const tournamentForDate = tournamentData.tournaments.find(
  item =>
    dateStr >= item.startDate &&
    dateStr <= item.endDate
);

const isTournamentDay = !!tournamentForDate;

const tournamentDay = tournamentForDate?.days?.[dateStr];

const displayedTodayPoints = tournamentForDate
  ? (
      tournamentDay?.finalized
        ? Number(tournamentDay.snapshot?.player?.dailyPoints) || 0
        : getTournamentPlayerDailyPoints(
            tournamentForDate,
            dateStr
          )
    )
  : summary.todayPoints;

const tonnage = summary.tonnage;

  const next = getNextRatingMilestone(tonnage);
  const scaleEnd = next.kg;

  const progress = Math.min(
    100,
    tonnage / scaleEnd * 100
  );

  const ratingMarks = [
    ...getRatingMilestones(tonnage),
    {
      kg: next.kg,
      points: next.points,
      upcoming: true
    }
  ];

  const ticksHtml = ratingMarks.map(item => {
    const upcomingClass = item.upcoming
      ? ' rating-tick-last rating-tick-upcoming'
      : '';

    return `
      <div class="rating-tick${upcomingClass}"
           style="left:${item.kg / scaleEnd * 100}%">
        <i></i>
        <span>${item.kg.toLocaleString()}</span>
        <small>+${item.points}</small>
      </div>
    `;
  }).join('');

  const exerciseRows = getRatingExerciseRows(plan, dayLog, dateStr);

  const exerciseRowsHtml = exerciseRows.length
    ? exerciseRows.map(item => `
        <div class="rating-exercise">
          <div class="rating-exercise-top">
            <strong>${escapeHtml(item.name)}</strong>

            <span>
              ${
                item.remaining > 0
                  ? `${ratingText('remaining')}: ${item.remaining} ${ratingText('kg')}`
                  : ratingText('limitReached')
              }
            </span>
          </div>

          <div class="rating-exercise-track">
            <div style="width:${item.percent}%"></div>
          </div>

          <div class="rating-exercise-bottom">
            ${item.tonnage.toLocaleString()} / 1000 ${ratingText('kg')}
          </div>
        </div>
      `).join('')
    : `<div class="rating-no-exercises">${ratingText('noExercises')}</div>`;

  // Содержимое вкладки личного рейтинга.
  const personalRatingHtml = `
    <div class="rating-total-line">
      <span>${ratingText('total')}</span>
      <strong><span data-cu="${summary.points}">${summary.points}</span></strong>
    </div>

    <div class="rating-cards">

  <div class="rating-card">
    <small>${ratingText('volume')}</small>

    <strong>
      ${tonnage.toLocaleString()} ${ratingText('kg')}
    </strong>
  </div>

  <div class="rating-card">
    <small>
      ${isTournamentDay
  ? ratingText('tournamentDayPoints')
  : ratingText('dayPoints')}
    </small>

    <strong>
      +${displayedTodayPoints}
    </strong>
  </div>

  <div class="rating-card">
    <small>${t('rating.creditBalance')}</small>

    <strong>
      ${Number(credits.balance || 0).toLocaleString()}
    </strong>
  </div>

</div>

${isTournamentDay ? `
  <div style="
    font-size:11px;
    color:#999;
    line-height:1.45;
    margin:-5px 0 10px
  ">
    ${t('rating.tournamentExplanation')}
  </div>
` : ''}

    <div class="rating-next">
      ${ratingText('next')}:
      <strong>+${next.points}</strong>
      ${ratingText('at')}
      <strong>${next.kg.toLocaleString()} ${ratingText('kg')}</strong>
    </div>

    <div class="rating-scale-scroll">
      <div class="rating-scale">
        <div class="rating-track">
          <div class="rating-progress"
               style="width:${progress}%"></div>
        </div>

        <div class="rating-ticks">
          ${ticksHtml}
        </div>
      </div>
    </div>

    <div class="rating-exercises">
      <div class="rating-exercises-title">
        ${ratingText('exercises')}
      </div>

      ${exerciseRowsHtml}
    </div>

    <p class="rating-modal-note">
      ${ratingText('note')}
    </p>
  `;

  // Выбираем только содержимое активной вкладки.
  let tabContent = '';

  if (ratingActiveTab === 'tournament') {
    tabContent = renderTournamentTabHtml();

  } else if (ratingActiveTab === 'achievements') {
    tabContent = renderTournamentAchievementsHtml(
      getTournamentData()
    );

  } else {
    tabContent = personalRatingHtml;
  }

  const modal = `
    <div id="rating-modal"
         class="rating-modal-backdrop"
         onclick="closeRatingModal(event)">

      <div class="rating-modal-panel"
           onclick="event.stopPropagation()">

        <div class="rating-modal-head">
          <div>
            <h2>${ratingText('title')}</h2>
            <span>${tournamentDateText(dateStr)}</span>
          </div>

          <button class="rating-modal-close"
                  onclick="closeRatingModal()">×</button>
        </div>

        ${renderRatingTabsHtml()}

        <div id="rating-tab-content">
          ${tabContent}
        </div>

        <button class="rating-modal-done"
                onclick="closeRatingModal()">
          ${ratingText('close')}
        </button>

      </div>
    </div>
  `;

    const old = document.getElementById('rating-modal');

  // Если окно уже открыто, меняем только содержимое.
  // Само окно и фон остаются в DOM — мигания не будет.
  if (old) {
    const content = old.querySelector('#rating-tab-content');

    if (content) {
      content.innerHTML = tabContent;
    }

    // Обновляем подсветку основных вкладок.
    const tabs = old.querySelector('.rating-tabs');

    if (tabs) {
      tabs.outerHTML = renderRatingTabsHtml();
    }

    // При смене вкладки возвращаем верхнюю часть окна.
    const panel = old.querySelector('.rating-modal-panel');

    if (panel) {
      panel.scrollTop = 0;
    }

    if (ratingActiveTab === 'rating') {
      requestAnimationFrame(() => { fitRatingTickLabels(); animateCounters(document.getElementById('rating-modal')); });

    } else if (ratingActiveTab === 'tournament') {
      scrollTournamentPlayerIntoView();
    }

    return;
  }

  // Окна ещё нет — создаём его обычным способом.
  document.body.insertAdjacentHTML('beforeend', modal);

  if (ratingActiveTab === 'rating') {
    requestAnimationFrame(() => { fitRatingTickLabels(); animateCounters(document.getElementById('rating-modal')); });

  } else if (ratingActiveTab === 'tournament') {
    scrollTournamentPlayerIntoView();
  }
}

function closeRatingModal(event){
const modal = document.getElementById('rating-modal');
if(!modal) return;
if(event && event.target !== modal) return;
animateModalClose(modal);
}

let currentDate=todayDate();
let view='today';
let selectedDate=todayDate();
let calendarMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1);
let statsExerciseId=null;
let searchQuery='';
let blockCollapseState = {}; // {blockId: 'expanded'|'collapsed'}, пусто = авто
let expandedMuscleGroups = new Set();
let schedulePreviewBlockId = null;
let moveState = null; // { fromType: 'item'|'child', fromIdx, fromBlockId? }

function toggleMuscleGroup(key){
const body = document.getElementById('mg-body-' + key);
if(!body) return;
const header = body.previousElementSibling;
if(expandedMuscleGroups.has(key)){
body.style.maxHeight = body.scrollHeight + 'px';
void body.offsetHeight;
body.style.maxHeight = '0px';
body.style.opacity = '0';
expandedMuscleGroups.delete(key);
if(header) header.classList.remove('expanded');
} else {
body.style.maxHeight = body.scrollHeight + 'px';
body.style.opacity = '1';
expandedMuscleGroups.add(key);
if(header) header.classList.add('expanded');
}
}

/* ============================================================
   ЭФФЕКТИВНЫЙ МАКСИМУМ: сила + повторения + тоннаж
   ============================================================ */
const E1RM_CONFIG = {
  linearReps: 10,     // до стольки повторений — чистый Эпли
  repTau: 15,         // затухание после (потолок = 1 + (10+15)/30)
  divisor: 30,        // знаменатель Эпли
  volumeCoef: 1.8,    // кг эквивалента на √кг тоннажа
  volumeFloor: 400,   // тоннаж ниже этого не даёт ничего
  maxRepsForVolume: 100
};

let challengeStatsCache = null;
function getChallengeStatsCached(){
  if(!challengeStatsCache) challengeStatsCache = getChallengeExerciseStats();
  return challengeStatsCache;
}

// «Сжатые» повторения
function effectiveReps(reps){
  const r = Math.max(0, Number(reps) || 0);
  const L = E1RM_CONFIG.linearReps;
  const T = E1RM_CONFIG.repTau;
  if(r <= L) return r;
  return L + T * (1 - Math.exp(-(r - L) / T));
}

// Расчётный максимум на 1 повторение
function estimate1RM(weight, reps){
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if(w <= 0 || r <= 0) return 0;
  return w * (1 + effectiveReps(r) / E1RM_CONFIG.divisor);
}

// Сколько повторений нужно с этим весом (null = недостижимо)
function repsForTarget1RM(weight, target){
  const b = Number(weight) || 0;
  const y = Number(target) || 0;
  if(b <= 0) return null;
  if(y <= b) return 0;
  const need = (y / b - 1) * E1RM_CONFIG.divisor;
  const L = E1RM_CONFIG.linearReps;
  const T = E1RM_CONFIG.repTau;
  if(need <= L) return Math.ceil(need);
  if(need >= L + T) return null;
  return Math.ceil(L - T * Math.log(1 - (need - L) / T));
}

// Тоннаж → эквивалентный максимум
function volumeTo1RM(tonnage){
  const t = Number(tonnage) || 0;
  const rest = Math.max(0, t - E1RM_CONFIG.volumeFloor);
  return E1RM_CONFIG.volumeCoef * Math.sqrt(rest);
}

// Сколько тоннажа нужно за тренировку
function tonnageForTarget1RM(target){
  const y = Number(target) || 0;
  if(y <= 0) return 0;
  return Math.pow(y / E1RM_CONFIG.volumeCoef, 2) + E1RM_CONFIG.volumeFloor;
}

// Максимальный эффективный вес по каждой мышце: max(вес_упражнения × доля мышцы)
function getMaxWeightByMuscle(exerciseIds){
  const logs = store.logs;
  const result = {};
  const allowedExercises = Array.isArray(exerciseIds) ? new Set(exerciseIds) : null;
  const sessions = {};   // 'дата|упражнение' → данные

  Object.keys(logs).forEach(d => {
    const dayLog = logs[d];
    if(!dayLog) return;
    Object.entries(dayLog).forEach(([id, e]) => {
      if(id.startsWith('_') || !e || !e.done || e._skipped) return;
      const exId = logBaseId(id);
      if(allowedExercises && !allowedExercises.has(exId)) return;
      const ex = EX[exId];
      if(!ex || ex.app) return;
      const muscles = getMusclesFromEx(ex);
      if(!muscles.length) return;

      const weightMode = getWeightMode(exId);
      const bwEff = getEffectiveBodyWeight(ex, exId, d);
      const key = d + '|' + exId;
      if(!sessions[key]){
        sessions[key] = {
          muscles,
          wMult: weightMode === 'one' ? 2 : 1,
          tonnage: 0,
          best1RM: 0
        };
      }
      const s = sessions[key];

      (e.sets || []).forEach(set => {
        if(!set) return;
        const r = repEquivalent(exId, parseFloat(set.r));
        if(r <= 0) return;
        const w0 = Math.max(0, parseFloat(set.w) || 0);
        const effW = weightMode === 'bodyweight' ? bwEff + w0 : w0;
        if(effW <= 0) return;
        s.tonnage += effW * Math.min(r, E1RM_CONFIG.maxRepsForVolume);
        const est = estimate1RM(effW, r);
        if(est > s.best1RM) s.best1RM = est;
      });
    });
  });

  Object.values(sessions).forEach(s => {
    const effectiveMax = Math.max(s.best1RM, volumeTo1RM(s.tonnage));
    if(effectiveMax <= 0) return;
    s.muscles.forEach(({ id: mid, loadFactor }) => {
      const effW = effectiveMax * s.wMult * loadFactor;
      if(!result[mid] || effW > result[mid]) result[mid] = effW;
    });
  });

  return result;
}

// ============================================================
// МЫШЕЧНЫЕ НОРМАТИВЫ НАВЫКОВ
// ============================================================

// Требуемая нагрузка на мышцу.
// requirement — доля массы тела или абсолютный вес.
function getMuscleNormTarget(requirement, bodyWeight, absolute){

  return absolute
    ? Number(requirement) || 0
    : bodyWeight * Number(requirement);

}


// Получение упражнений, с помощью которых
// можно выполнить норматив конкретной мышцы.
// Кэш упражнений, которые пользователь уже выполнял.
// Заполняется в syncGoalsState(), чтобы не сканировать логи
// заново для каждой мышцы каждого навыка.
let trainedExerciseIdsCache = null;
function getTrainedExerciseIds(){
    if(trainedExerciseIdsCache) return trainedExerciseIdsCache;
    const stats = getChallengeExerciseStats();
    trainedExerciseIdsCache = new Set(
    Object.keys(stats).filter(id =>
    (Number(stats[id]?.maxReps) || 0) > 0
    )
    );
    return trainedExerciseIdsCache;
}
function getMuscleExerciseRecommendations(muscleId, targetKg, planExerciseIds, allowedExerciseIds){
    const candidates = [];
    const planSet = new Set(planExerciseIds || []);
    const allowedSet =
    Array.isArray(allowedExerciseIds) && allowedExerciseIds.length
    ? new Set(allowedExerciseIds)
    : null;
    const trainedIds = getTrainedExerciseIds();
    const stats = getChallengeStatsCached();
    const kg = challengeText('kg');

    Object.entries(EX).forEach(([exId, ex]) => {
    if(!ex || ex.app) return;
    if(allowedSet && !allowedSet.has(exId)) return;
    const muscle = getMusclesFromEx(ex).find(item => item.id === muscleId);
    if(!muscle) return;
    const share = muscle.loadFactor;
    if(share < 0.10) return;

    const mode = getWeightMode(exId);
    const multiplier = mode === 'one' ? 2 : 1;
    const bwEff = getEffectiveBodyWeight(ex, exId);
    const requiredEff = targetKg / share;
    const requiredWeight = (mode === 'bodyweight'
    ? requiredEff - bwEff * multiplier
    : requiredEff) / multiplier;

    let displayWeight;
    if(mode === 'bodyweight'){
    displayWeight = requiredWeight > 0
    ? Math.ceil(requiredWeight) + ' ' + kg
    : gt('bodyweight');
    } else {
    displayWeight = Math.ceil(requiredWeight) + ' ' + kg;
    if(mode === 'one') displayWeight += gt('perSide');
    }

    const knownMax = Number(stats[exId]?.maxWeight) || 0;
    const availableEff = (mode === 'bodyweight' ? bwEff + knownMax : knownMax) * multiplier;
    const alt = [];
    const needReps = repsForTarget1RM(availableEff, requiredEff);
    if(needReps !== null && needReps > 0 && needReps <= 30){
    alt.push(mode === 'bodyweight' && knownMax <= 0
    ? gt('repsNoWeight', { n: needReps })
    : gt('repsWithWeight', { n: needReps, w: knownMax }));
    }
    const needTon = Math.ceil(tonnageForTarget1RM(requiredEff) / 10) * 10;
    alt.push(gt('volumePerSession', { n: needTon }));

    candidates.push({
    id: exId,
    name: getExerciseName(exId),
    share: Math.round(share * 100),
    requiredWeight,
    displayWeight,
    altText: gt('or') + alt.join(gt('orSep')),
    group: trainedIds.has(exId) ? 0 : planSet.has(exId) ? 1 : 2
    });
    });

    candidates.sort((a, b) =>
    a.group - b.group ||
    b.share - a.share ||
    a.name.localeCompare(b.name, getLang())
    );
    return candidates.slice(0, 5);
}


// Получение состояния всех нормативов навыка.
function getSkillMuscleNorms(skill, muscleMaxWeights){

  const bodyWeight = getUserBodyWeight();

  const requirements = skill.muscleRequirements || {};

  return Object.entries(requirements).map(([muscleId, ratio]) => {

    const target = getMuscleNormTarget(
      ratio,
      bodyWeight,
      false
    );

    const current = Number(
      muscleMaxWeights[muscleId]
    ) || 0;

    const percent = target > 0
      ? Math.min(100, Math.floor(current / target * 100))
      : 0;

    const recommendations =
getMuscleExerciseRecommendations(
muscleId,
target,
skill.planExercises
);

    return {

      id: muscleId,

      current,

      target,

      percent,

      passed: current >= target,

      recommendations

    };

  });

}


// Все нормативы конкретного навыка выполнены?
function areSkillNormsPassed(rows){

  return rows.length > 0 &&
    rows.every(row => row.passed);

}

/* ============================================================
   CHALLENGES
   ============================================================ */

function challengeText(key){
  return t('challenge.' + key);
}

const SKILLS = [
    {
    id: 'handstand',
    titleKey: 'handstandTitle',
    descKey: 'handstandDesc',
    prerequisites: [],
    muscleRequirements: {
  traps: 0.50, front_delts: 0.55, side_delts: 0.65, triceps: 0.60, serratus: 0.70,
  rotator_cuff: 0.40, transverse: 0.50, rectus_abdominis: 0.35,
  fcr: 0.25, fcu: 0.25
},
    planExercises: [
    'overhead_press_db', 'incline_feet_pushups', 'plank_protraction',
    'plank', 'wrist_curl', 'wrist_extension'
    ],
    stages: [
    { id:'wall_hold', titleKey:'st.wall_hold.t', descKey:'st.wall_hold.d' },
    { id:'chest_wall', titleKey:'st.chest_wall.t', descKey:'st.chest_wall.d' },
    { id:'freestanding_hold', titleKey:'st.freestanding_hold.t', descKey:'st.freestanding_hold.d' },
    { id:'freestanding_hold_30', titleKey:'st.freestanding_hold_30.t', descKey:'st.freestanding_hold_30.d' }
    ]
    },
    {
    id: 'handstandWalk',
    titleKey: 'handstandWalkTitle',
    descKey: 'handstandWalkDesc',
    prerequisites: ['handstand'],
    muscleRequirements: {
  traps: 0.55, front_delts: 0.60, side_delts: 0.70, triceps: 0.65, serratus: 0.80,
  rotator_cuff: 0.45, transverse: 0.55, rectus_abdominis: 0.40,
  obliques: 0.40, fcr: 0.30, fcu: 0.30
},
    planExercises: [
    'overhead_press_db', 'plank_protraction', 'plank',
    'handstand_pushups', 'handstand_pushups_free'
    ],
    stages: [
    { id:'weight_shift', titleKey:'st.weight_shift.t', descKey:'st.weight_shift.d' },
    { id:'first_steps', titleKey:'st.first_steps.t', descKey:'st.first_steps.d' },
    { id:'five_steps', titleKey:'st.five_steps.t', descKey:'st.five_steps.d' },
    { id:'ten_steps', titleKey:'st.ten_steps.t', descKey:'st.ten_steps.d' },
    { id:'controlled_walk', titleKey:'st.controlled_walk.t', descKey:'st.controlled_walk.d' }
    ]
    },
    {
    id: 'handstandPushups',
    titleKey: 'handstandPushupsTitle',
    descKey: 'handstandPushupsDesc',
    prerequisites: ['handstandWalk'],
    abilityId: 'handstandPushups',
    muscleRequirements: {
  traps: 0.55, front_delts: 0.65, side_delts: 0.75, triceps: 0.75, serratus: 0.75,
  rotator_cuff: 0.45, transverse: 0.55, rectus_abdominis: 0.40,
  fcr: 0.25, fcu: 0.25
},
    planExercises: [
    'overhead_press_db', 'incline_feet_pushups', 'plank_protraction',
    'handstand_pushups', 'handstand_pushups_free', 'wrist_curl', 'wrist_extension'
    ],
    stages: [
    { id:'wall_pushups_partial', titleKey:'st.wall_pushups_partial.t', descKey:'st.wall_pushups_partial.d' },
    { id:'wall_pushups_full', titleKey:'st.wall_pushups_full.t', descKey:'st.wall_pushups_full.d' },
    { id:'free_negative', titleKey:'st.free_negative.t', descKey:'st.free_negative.d' },
    { id:'free_pushup', titleKey:'st.free_pushup.t', descKey:'st.free_pushup.d' },
    { id:'free_pushups_set', titleKey:'st.free_pushups_set.t', descKey:'st.free_pushups_set.d' }
    ]
    },
    {
    id: 'frontLever',
    titleKey: 'frontLeverTitle',
    descKey: 'frontLeverDesc',
    prerequisites: [],
    abilityId: 'frontLever',
    muscleRequirements: {
    lats: 0.80, teres: 0.45, rhomboids: 0.40, biceps: 0.45,
    brachioradialis: 0.35, rear_delts: 0.30, rectus_abdominis: 0.65,
    transverse: 0.60, obliques: 0.45, iliopsoas: 0.30
    },
    planExercises: [
    'pullups', 'rows_to_waist', 'hang_bar', 'front_lever', 'l_sit_pullups'
    ],
    stages: [
    { id:'tuck', titleKey:'st.tuck.t', descKey:'st.tuck.d' },
    { id:'advanced_tuck', titleKey:'st.advanced_tuck.t', descKey:'st.advanced_tuck.d' },
    { id:'one_leg', titleKey:'st.one_leg.t', descKey:'st.one_leg.d' },
    { id:'straddle', titleKey:'st.straddle.t', descKey:'st.straddle.d' },
    { id:'full', titleKey:'st.full.t', descKey:'st.full.d' }
    ]
    },
    {
    id: 'firstPullup',
    titleKey: 'pullupLearnTitle',
    descKey: 'pullupLearnDesc',
    prerequisites: [],
    abilityId: 'pullups',
    muscleRequirements: {
    lats: 0.65, biceps: 0.45, brachialis: 0.35, brachioradialis: 0.30,
    rhomboids: 0.30, teres: 0.30, traps: 0.25, rear_delts: 0.20
    },
    planExercises: [
    'lat_pulldown', 'lat_pulldown_close_neutral', 'hang_bar',
    'rows_to_waist', 'pullups'
    ],
    stages: [
    { id:'hang', titleKey:'st.hang.t', descKey:'st.hang.d' },
    { id:'scapular', titleKey:'st.scapular.t', descKey:'st.scapular.d' },
    { id:'negative', titleKey:'st.negative.t', descKey:'st.negative.d' },
    { id:'assisted', titleKey:'st.assisted.t', descKey:'st.assisted.d' },
    { id:'first', titleKey:'st.first.t', descKey:'st.first.d' }
    ]
    },
    {
    id: 'bench100',
    titleKey: 'bench100Title',
    descKey: 'bench100Desc',
    prerequisites: [],
    abilityId: 'chest',
    muscleRequirements: {
  pectoralis_major: 0.90, triceps: 0.60, front_delts: 0.45, side_delts: 0.30,
  serratus: 0.25, coracobrachialis: 0.25
},
    planExercises: [
    'bench_press', 'incline_db_press', 'decline_press',
    'pushups', 'triceps_pushdown'
    ],
    stages: [
    { id:'technique', titleKey:'st.technique.t', descKey:'st.technique.d' },
    { id:'sixty', titleKey:'st.sixty.t', descKey:'st.sixty.d' },
    { id:'seventy_five', titleKey:'st.seventy_five.t', descKey:'st.seventy_five.d' },
    { id:'ninety', titleKey:'st.ninety.t', descKey:'st.ninety.d' },
    { id:'hundred', titleKey:'st.hundred.t', descKey:'st.hundred.d' }
    ]
    }
];

const ABILITIES = [
    {
    id: 'pullups',
    skillId: 'firstPullup',
    titleKey: 'abilityPullups',
    type: 'exercise',
    exerciseId: 'pullups',
    metric: 'reps',
    unitKey: 'unitReps'
    },
    {
    id: 'handstandPushups',
    skillId: 'handstandPushups',
    titleKey: 'abilityHandstandPushups',
    type: 'exercise',
    exerciseId: 'handstand_pushups_free',
    metric: 'reps',
    unitKey: 'unitReps'
    },
    {
    id: 'frontLever',
    skillId: 'frontLever',
    titleKey: 'abilityFrontLever',
    type: 'exercise',
    exerciseId: 'front_lever',
    metric: 'seconds',
    unitKey: 'unitSeconds'
    },
    {
    id: 'legs',
    titleKey: 'abilityLegsVolleyball',
    type: 'muscleLevels',
    alwaysAvailable: true,
    levels: 10,
    levelRequirements: {
    quads:      [25, 35, 45, 55, 65, 75, 85, 95, 105, 115],
    glutes:     [18, 25, 32, 39, 46, 53, 60, 67, 74, 81],
    hamstrings: [12, 17, 22, 27, 32, 37, 42, 47, 52, 57],
    calves:     [15, 20, 25, 30, 35, 40, 45, 50, 55, 60]
    }
    },
    {
    id: 'explosiveLegs',
    titleKey: 'abilityExplosiveLegs',
    type: 'muscleLevels',
    alwaysAvailable: true,
    levels: 10,
    sourceExerciseIds: [
    'jump_squats', 'box_jumps', 'jumping_lunges', 'broad_jumps',
    'single_leg_hops', 'pogo_jumps', 'seated_jump_squats', 'calf_jumps'
    ],
    levelRequirements: {
    quads:      [20, 25, 30, 35, 40, 45, 50, 55, 60, 65],
    glutes:     [18, 23, 28, 33, 38, 43, 48, 53, 58, 63],
    hamstrings: [10, 13, 16, 19, 22, 25, 28, 31, 34, 37],
    calves:     [18, 23, 28, 33, 38, 43, 48, 53, 58, 63],
    abductors:  [8, 11, 14, 17, 20, 23, 26, 29, 32, 35]
    }
    },
    {
    id: 'chest',
    skillId: 'bench100',
    titleKey: 'abilityChest',
    type: 'exerciseLevels',
    mainExercise: 'bench_press',
    levels: 10,
    levelTargets: [60, 70, 80, 90, 100, 110, 120, 130, 140, 150],
    supportingExercises: ['incline_db_press', 'pushups']
    }
];


const GOALS_STATE_KEY = 'goalsStateV1';

function getGoalsState(){
  try {
    return JSON.parse(
      localStorage.getItem(GOALS_STATE_KEY) || '{}'
    ) || {};
  } catch(e) {
    return {};
  }
}

function saveGoalsState(state){
  try {
    localStorage.setItem(
      GOALS_STATE_KEY,
      JSON.stringify(state || {})
    );
  } catch(e) {}
}

// ============================================================
// СИСТЕМА НАВЫКОВ И УМЕНИЙ
// ============================================================

function gt(key, params){
return t('goal.' + key, params);
}


// Проверка зависимостей между навыками.
function areSkillPrerequisitesMet(skill, state){

  return (skill.prerequisites || []).every(id => {

    const previous = state.skills?.[id];

    return previous?.everMastered === true;

  });

}


// Навык открыт?
function isSkillUnlocked(skill, state){

  return state.skills?.[skill.id]?.unlocked === true;

}


// Получение названия навыка.
function getGoalSkillTitle(skill){
return challengeText(skill.titleKey);
}


// Получение максимальных значений мышц
// с учётом того, что некоторые нормативы могли быть
// выполнены раньше.
function getSavedSkillMuscleNorms(skill, saved, currentMuscles){
  const rows = getSkillMuscleNorms(skill, currentMuscles);
  saved.normsPassed = saved.normsPassed || {};
  rows.forEach(row => {
    if(row.passed){
      saved.normsPassed[row.id] = true;
    } else {
      delete saved.normsPassed[row.id];
    }
  });
  return rows;
}


// Расчёт уровня мышечного умения.
function getMuscleAbilityLevel(ability, muscleValues){

  const requirements = ability.levelRequirements || {};

  const muscles = Object.keys(requirements);

  let level = 0;

  for(let i = 0; i < (ability.levels || 10); i++){

    const passed = muscles.every(muscleId => {

      const targets = requirements[muscleId] || [];

      const target = Number(targets[i]) || 0;

      const current = Number(muscleValues[muscleId]) || 0;

      return target > 0 && current >= target;

    });

    if(!passed) break;

    level++;

  }

  return level;

}


// Расчёт уровня умения по весу в упражнении.
function getExerciseAbilityLevel(ability, exerciseStats){
const entry = exerciseStats[ability.mainExercise] || {};
const weight = Number(entry.effectiveMax ?? entry.maxWeight) || 0;

  const targets = ability.levelTargets || [];

  return targets.filter(target => weight >= target).length;

}


// Главная синхронизация прогресса.
function syncGoalsState(){

  const state = getGoalsState();

  state.skills = state.skills || {};
  state.abilities = state.abilities || {};

  let changed = false;

  challengeStatsCache = null;
const exerciseStats = getChallengeExerciseStats();
challengeStatsCache = exerciseStats;
const allMuscles = getMaxWeightByMuscle();
// Упражнения с реальной историей — на весь текущий пересчёт.
trainedExerciseIdsCache = new Set(
Object.keys(exerciseStats).filter(id =>
(Number(exerciseStats[id]?.maxReps) || 0) > 0
)
);

  // Миграция: этапы отжиманий раньше входили в навык "Стойка на руках".
const oldHandstand = state.skills.handstand;
if(oldHandstand && !state.skills.handstandPushups){
const pushupSkill = SKILLS.find(s => s.id === 'handstandPushups');
const migrated = {
  unlocked: false,
  normsCompleted: false,
  normsPassed: {},
  stages: {},
  mastered: false,
  everMastered: false
};
['wall_pushups_partial', 'wall_pushups_full'].forEach(stageId => {
  if(oldHandstand.stages?.[stageId] === true){
    migrated.stages[stageId] = true;
  }
});
if(oldHandstand.mastered === true){
  migrated.unlocked = true;
  migrated.normsCompleted = true;
  migrated.mastered = true;
  migrated.everMastered = true;
  migrated.completedAt = oldHandstand.completedAt || fmt(todayDate());
    (pushupSkill?.stages || []).forEach(stage => {
    migrated.stages[stage.id] = true;
  });
}
state.skills.handstandPushups = migrated;
changed = true;
}

// Умения "Стойка" и "Ходьба" удалены — чистим их состояние.
if(state.abilities.handstandHold){
delete state.abilities.handstandHold;
changed = true;
}
if(state.abilities.handstandWalk){
delete state.abilities.handstandWalk;
changed = true;
}


  // ==========================================================
  // 1. СИНХРОНИЗАЦИЯ НАВЫКОВ
  // ==========================================================

  SKILLS.forEach(skill => {

    let saved = state.skills[skill.id];

    if(!saved){

      saved = {
        unlocked: false,
        normsCompleted: false,
        normsPassed: {},
        stages: {},
        mastered: false,
        everMastered: false
      };

      state.skills[skill.id] = saved;

      changed = true;

    }


    saved.normsPassed = saved.normsPassed || {};
    saved.stages = saved.stages || {};


    // Перенос старых освоенных навыков.
    if(saved.completed === true && !saved.mastered){

      saved.mastered = true;
      saved.everMastered = true;
      saved.unlocked = true;
      saved.normsCompleted = true;

      saved.stages = saved.stages || {};

      (skill.stages || []).forEach(stage => {
        saved.stages[stage.id] = true;
      });

      changed = true;

    }


    if(saved.mastered && !saved.everMastered){

      saved.everMastered = true;

      changed = true;

    }


    // Проверяем мышечные нормативы.
    const normRows = getSavedSkillMuscleNorms(
      skill,
      saved,
      allMuscles
    );

    const allNormsPassed = areSkillNormsPassed(normRows);


    if(allNormsPassed && !saved.normsCompleted){

      saved.normsCompleted = true;

      saved.normsCompletedAt = fmt(todayDate());

      changed = true;

    }


    // Если все этапы уже были выполнены,
    // но навык ещё не переведён в умение,
    // завершаем переход.
    const stages = skill.stages || [];

    const allStagesCompleted = stages.length > 0 &&
      stages.every(stage => saved.stages[stage.id] === true);


    if(
      saved.unlocked &&
      allStagesCompleted &&
      !saved.mastered
    ){

      saved.mastered = true;
      saved.everMastered = true;
      saved.completed = true;
      saved.completedAt = fmt(todayDate());

      changed = true;

    }


    // При освоении навыка активируем умение.
    const ability = ABILITIES.find(a =>
      a.id === skill.abilityId
    );

    if(saved.mastered && ability){

      const abilityState =
        state.abilities[ability.id] || {};

      if(!abilityState.active){

        state.abilities[ability.id] = {
          ...abilityState,
          active: true,
          activatedAt: fmt(todayDate())
        };

        changed = true;

      }

    }

  });


  // ==========================================================
  // 2. СИНХРОНИЗАЦИЯ УМЕНИЙ
  // ==========================================================

  ABILITIES.forEach(ability => {

    let saved = state.abilities[ability.id];

    if(!saved){

      saved = {
        active: !!ability.alwaysAvailable,
        value: 0,
        level: 0,
        muscleBest: {}
      };

      state.abilities[ability.id] = saved;

      changed = true;

    }


    saved.muscleBest = saved.muscleBest || {};


    // Постоянно доступные умения.
    if(ability.alwaysAvailable && !saved.active){

      saved.active = true;

      changed = true;

    }


    // Обычное числовое умение
    // по статистике упражнения.
    if(ability.type === 'exercise'){

      const stat = exerciseStats[ability.exerciseId] || {};

      const current = ability.metric === 'weight'
        ? Number(stat.maxWeight) || 0
        : Number(stat.maxReps) || 0;

      if(current > (Number(saved.value) || 0)){

        saved.value = current;

        changed = true;

      }

    }


    // Умение с уровнями по мышечным нормативам.
    if(ability.type === 'muscleLevels'){

      const currentMuscles = getMaxWeightByMuscle(
        ability.sourceExerciseIds
      );


      // Сохраняем лучшие показатели мышц.
      Object.entries(currentMuscles).forEach(([id, value]) => {

        const old = Number(saved.muscleBest[id]) || 0;

        if(value > old){

          saved.muscleBest[id] = value;

          changed = true;

        }

      });


      const newLevel = getMuscleAbilityLevel(
        ability,
        saved.muscleBest
      );

      if(saved.level !== newLevel){

        saved.level = newLevel;

        changed = true;

      }

    }


    // Умение с уровнями по весу упражнения.
     if(ability.type === 'exerciseLevels'){
   const stat = exerciseStats[ability.mainExercise] || {};
   const current = Math.round(
     (Number(stat.effectiveMax ?? stat.maxWeight) || 0) * 10
   ) / 10;

      if(current > (Number(saved.value) || 0)){

        saved.value = current;

        changed = true;

      }

      const level = getExerciseAbilityLevel(
        ability,
        exerciseStats
      );

      if(saved.level !== level){

        saved.level = level;

        changed = true;

      }

    }

  });


  if(changed){
    saveGoalsState(state);
  }

  return state;

}


// ============================================================
// ОТКРЫТИЕ НАВЫКА
// ============================================================

function unlockSkill(skillId){

  const state = syncGoalsState();

  const skill = SKILLS.find(s => s.id === skillId);

  if(!skill) return;

  const saved = state.skills[skillId];

  if(!areSkillPrerequisitesMet(skill, state)) return;

  if(!saved.normsCompleted) return;


  saved.unlocked = true;

  saved.unlockedAt = fmt(todayDate());

  saveGoalsState(state);

  renderChallengesModal();

}


// ============================================================
// ОТМЕТКА ЭТАПОВ ОСВОЕНИЯ
// ============================================================

function toggleSkillStage(skillId, stageId, checked){

// Запоминаем вкладку, которая открыта перед изменением этапа.
const activeTabBeforeUpdate = goalsActiveTab;
let justMasteredAbilityId = null;

  const state = syncGoalsState();

  const skill = SKILLS.find(s => s.id === skillId);

  if(!skill) return;

  const saved = state.skills[skillId];

  if(!saved || !saved.unlocked || saved.mastered) return;

  const stage = (skill.stages || []).find(s =>
    s.id === stageId
  );

  if(!stage) return;


  saved.stages = saved.stages || {};

  saved.stages[stageId] = !!checked;


  const allCompleted = skill.stages.length > 0 &&
    skill.stages.every(item =>
      saved.stages[item.id] === true
    );


  if(allCompleted){

    saved.mastered = true;

    saved.completed = true;

    saved.everMastered = true;

    saved.completedAt = fmt(todayDate());


    const ability = ABILITIES.find(a =>
      a.id === skill.abilityId
    );

    if(ability){

      const abilityState =
        state.abilities[ability.id] || {};

      state.abilities[ability.id] = {

        ...abilityState,

        active: true,

        activatedAt: fmt(todayDate())

      };

      justMasteredAbilityId = ability.id;

    }


  }


  saveGoalsState(state);

// Возвращаем ту вкладку, которая была открыта до отметки.
if(justMasteredAbilityId){
goalsActiveTab = 'abilities';
pendingGoalCardId = 'ability-' + justMasteredAbilityId;
} else {
goalsActiveTab = activeTabBeforeUpdate;
}
renderChallengesModal();

}


// ============================================================
// ВОЗВРАЩЕНИЕ УМЕНИЯ В НАВЫКИ
// ============================================================

function returnAbilityToSkill(abilityId){

  const ability = ABILITIES.find(a =>
    a.id === abilityId
  );

  if(!ability || !ability.skillId) return;


  const state = syncGoalsState();

  const skill = SKILLS.find(s =>
    s.id === ability.skillId
  );

  if(!skill) return;


  const abilityState = state.abilities[abilityId];

  const skillState = state.skills[skill.id];


  // Отключаем умение.
  // Все числовые показатели и muscleBest сохраняются.
  abilityState.active = false;

  abilityState.returnedAt = fmt(todayDate());


  // Возвращаем навык к состоянию открытия.
  skillState.unlocked = false;

  skillState.mastered = false;

  skillState.completed = false;

  skillState.normsCompleted = true;

  skillState.everMastered = true;

  // normsPassed и stages НЕ очищаем.


  saveGoalsState(state);

  goalsActiveTab = 'skills';

  renderChallengesModal();

}


// ============================================================
// РУЧНОЙ ВВОД ЧИСЛОВОГО РЕЗУЛЬТАТА
// ============================================================




function isSkillInPlan(skillId){
  const own = ownPlanStore.get();

  return !!(own?.blocks || []).some(
    block => block.skillId === skillId
  );
}


function addSkillToPlan(skillId){
  const skill = SKILLS.find(item => item.id === skillId);
  if(!skill) return;

  const own = ownPlanStore.get() || {
    enabled: true,
    items: [],
    blocks: []
  };

  own.items = Array.isArray(own.items) ? own.items : [];
  own.blocks = Array.isArray(own.blocks) ? own.blocks : [];

  const existing = own.blocks.find(
    block => block.skillId === skillId
  );

  if(existing){
    blockEditPath = [existing.id];
    closeChallengesModal();
    setView('custom');
    return;
  }

  const children = (skill.planExercises || [])
    .filter(id => EX[id] && !EX[id].app)
    .map(id => ({
      type: 'exercise',
      id,
      activeWithParent: true,
      schedule: { type: 'none' }
    }));

  if(!children.length){
    alert(challengeText('noPlanExercises'));
    return;
  }

  const blockId =
    'bc' +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 6);

  own.blocks.push({
id: blockId,
name: getGoalSkillTitle(skill),
skillId,
    schedule: { type: 'none' },
    disabled: null,
    children
  });

  own.enabled = true;

  ownPlanStore.set(own);

  localStorage.setItem('planConfigured', '1');

  blockEditPath = [blockId];

  closeChallengesModal();
  setView('custom');

  showToast(challengeText('added'));
}

/* Все упражнения, которые действительно есть в плане */
function getChallengePlanExerciseIds(){
  const own = ownPlanStore.get();
  const ids = new Set();

  if(!own) return [];

  (own.items || []).forEach(item => {
    if(item && EX[item.id]) ids.add(item.id);
  });

  const blocks = own.blocks || [];

  blocks.forEach(block => {
    getBlockExercises(block, blocks).forEach(id => {
      if(EX[id]) ids.add(id);
    });
  });

  return [...ids];
}

/* Лучшие результаты пользователя по упражнениям */
function getChallengeExerciseStats(){
  const result = {};
  const dayTonnages = {};

  Object.entries(store.logs || {}).forEach(([date, day]) => {
    Object.entries(day || {}).forEach(([logKey, entry]) => {
      if(logKey.startsWith('_') || !entry || !entry.done || entry._skipped) return;
      const exId = logBaseId(logKey);
      const ex = EX[exId];
      if(!ex || ex.app) return;

      const mode = getWeightMode(exId);
      const bwEff = getEffectiveBodyWeight(ex, exId, date);

      (entry.sets || []).forEach(set => {
        if(!set) return;
        const reps = parseFloat(set.r) || 0;
        if(reps <= 0) return;
        const weight = Math.max(0, parseFloat(set.w) || 0);

        if(!result[exId]){
          result[exId] = {
            maxWeight: 0, maxReps: 0,
            raw1RM: 0, bestDayTonnage: 0, effectiveMax: 0,
            date
          };
        }
        const s = result[exId];
        s.maxWeight = Math.max(s.maxWeight, weight);
        if(reps > s.maxReps){ s.maxReps = reps; s.date = date; }

        const effW = mode === 'bodyweight' ? bwEff + weight : weight;
        if(effW <= 0) return;
        const rEff = repEquivalent(exId, reps);
s.raw1RM = Math.max(s.raw1RM, estimate1RM(effW, rEff));
const k = exId + '|' + date;
dayTonnages[k] = (dayTonnages[k] || 0) + effW * Math.min(rEff, E1RM_CONFIG.maxRepsForVolume);
      });
    });
  });

  Object.entries(dayTonnages).forEach(([key, ton]) => {
    const exId = key.split('|')[0];
    if(result[exId]){
      result[exId].bestDayTonnage = Math.max(result[exId].bestDayTonnage, ton);
    }
  });

  Object.keys(result).forEach(exId => {
    const s = result[exId];
    const mult = getWeightMode(exId) === 'one' ? 2 : 1;
    s.effectiveMax = Math.round(
      Math.max(s.raw1RM, volumeTo1RM(s.bestDayTonnage)) * mult * 10
    ) / 10;
  });

  return result;
}


/* ===== Краткая сводка под названием карточки ===== */
function getSkillCardSummary(skill, saved, normRows){
    const stages = skill.stages || [];
    const doneStages = stages.filter(s => saved.stages?.[s.id] === true).length;

    if(saved.mastered === true){
    return gt('sumMasteredStages', { done: doneStages, total: stages.length });
    }
    if(saved.unlocked === true){
    const next = stages.find(s => saved.stages?.[s.id] !== true);
    const nextTitle = next ? gt(next.titleKey) : '';
    return gt('sumStages', { done: doneStages, total: stages.length })
    + (nextTitle ? ' · ' + gt('next') + ': ' + nextTitle : '');
    }
    const rows = normRows || [];
    const passed = rows.filter(r => r.passed).length;
    const pct = rows.length
  ? Math.min(...rows.map(r =>
      Math.min(100, Math.floor(r.current / Math.max(0.01, r.target) * 100))
    ))
  : 100;
    return gt('sumNorms', { passed, total: rows.length, pct });
}

function getAbilityCardSummary(ability, saved, exerciseStats){
    const value = Number(saved.value) || 0;
    const maxLevel = ability.levels || 10;

    if(ability.type === 'exercise' || ability.type === 'manualNumber'){
    return gt('record') + ': ' + value + ' ' + challengeText(ability.unitKey);
    }
    if(ability.type === 'muscleLevels'){
    const muscleValues = saved.muscleBest || {};
    const level = getMuscleAbilityLevel(ability, muscleValues);
    if(level >= maxLevel) return gt('sumLevelMax', { max: maxLevel });
    const requirements = ability.levelRequirements || {};
    const percents = Object.entries(requirements).map(([id, targets]) => {
    const target = Number(targets[level]) || 0;
    const current = Number(muscleValues[id]) || 0;
    return target > 0 ? Math.min(100, Math.round(current / target * 100)) : 100;
    });
    const pct = percents.length ? Math.min(...percents) : 0;
    return gt('sumLevelTo', { level, max: maxLevel, next: level + 1, pct });
    }
    if(ability.type === 'exerciseLevels'){
    const targets = ability.levelTargets || [];
    const level = getExerciseAbilityLevel(ability, exerciseStats);
    if(level >= maxLevel) return gt('sumLevelMax', { max: maxLevel });
    const nextTarget = targets[level];
    const prevTarget = level > 0 ? targets[level - 1] : 0;
    const pct = nextTarget
    ? Math.max(0, Math.min(100, Math.round((value - prevTarget) / (nextTarget - prevTarget) * 100)))
    : 100;
    return gt('sumLevelPctTo', { level, max: maxLevel, pct, target: nextTarget });
    }
    return '';
}

function renderSkillsContent(){
    const state = syncGoalsState();
    const muscleStats = getMaxWeightByMuscle();

    const skillRank = skill => {
    const saved = state.skills?.[skill.id] || {};
    if(saved.mastered === true) return 2;
    if(!areSkillPrerequisitesMet(skill, state)) return 1;
    return 0;
    };
    const skills = SKILLS.slice().sort((a, b) => skillRank(a) - skillRank(b));

    const skillsHtml = skills.map(skill => {
    const saved = state.skills[skill.id] || {};
    const prerequisitePassed = areSkillPrerequisitesMet(skill, state);
    const opened = saved.unlocked === true;
    const mastered = saved.mastered === true;

    const cardClasses = ['challenge-card'];
    if(mastered) cardClasses.push('is-mastered');
    if(!prerequisitePassed) cardClasses.push('is-locked');

    const cardClick = prerequisitePassed
    ? 'toggleGoalCard(this)'
    : `showLockedSkillHint('${skill.id}')`;

    const masteredNote = mastered ? `
    <div class="challenge-note" style="color:#8bc98b">
    ${skill.abilityId ? gt('skillMasteredAbility') : gt('skillMastered')}
    </div>` : '';

    const normRows = getSavedSkillMuscleNorms(skill, saved, muscleStats);
    const normsCompleted = saved.normsCompleted === true;
    const skillSummary = getSkillCardSummary(skill, saved, normRows);

    let status;
    if(mastered) status = gt('statusMastered');
    else if(!prerequisitePassed) status = gt('statusLocked');
    else if(!normsCompleted) status = gt('statusNorms');
    else if(!opened) status = gt('statusReady');
    else status = gt('statusProgress');

    const muscleRowsHtml = normRows.map(row => {
    const recommendations = row.recommendations || [];
    const recommendationsHtml = row.passed
    ? ''
    : recommendations.length
    ? recommendations.map(item => `
    <div class="challenge-support-row">
    <span>
    ${escapeHtml(item.name)} · ${item.share}%
    ${item.group === 0
    ? `<span style="color:#8bc98b">· ${gt('doneBefore')}</span>`
    : item.group === 1
    ? `<span style="color:#d7b76b">· ${gt('prep')}</span>`
    : ''}
    </span>
    <strong>${escapeHtml(item.displayWeight)}</strong>
    </div>
    ${item.altText ? `<div class="challenge-support-alt">${escapeHtml(item.altText)}</div>` : ''}
    `).join('')
    : `<div class="challenge-note">${gt('noSuitableExercises')}</div>`;

    const percent = Math.min(100, Math.floor(row.current / Math.max(0.01, row.target) * 100));
    return `
    <div class="challenge-muscle">
    <div class="challenge-muscle-top">
    <span>${escapeHtml(getMuscleName(row.id))}</span>
    <strong style="color:${row.passed ? '#8bc98b' : '#d7b76b'}">
    ${row.passed ? '✓ ' : ''}${percent}%
    </strong>
    </div>
    <div class="challenge-muscle-track"><div style="width:${percent}%"></div></div>
    ${!row.passed ? `
    <div class="challenge-section-title">${gt('requiredPerformance')}</div>
    <div class="challenge-support-list">${recommendationsHtml}</div>` : ''}
    </div>`;
    }).join('');

    const prerequisites = (skill.prerequisites || [])
    .map(id => SKILLS.find(s => s.id === id))
    .filter(Boolean);
    const prerequisiteHtml = !prerequisitePassed ? `
    <div class="challenge-note">
    ${gt('firstMaster')} ${prerequisites.map(getGoalSkillTitle).join(', ')}
    </div>` : '';

    const planExercises = (skill.planExercises || []).filter(id => EX[id] && !EX[id].app);
    const inPlan = isSkillInPlan(skill.id);
    const exercisesHtml = planExercises.length ? `
    <div class="challenge-section-title">${challengeText('skillPreparationExercises')}</div>
    <div class="challenge-note">
    ${planExercises.map(id => escapeHtml(getExerciseName(id))).join(' · ')}
    </div>` : '';

    const planButton = prerequisitePassed && planExercises.length ? `
    <div class="challenge-actions">
    <button class="challenge-action-btn" onclick="addSkillToPlan('${skill.id}')">
    ${inPlan ? gt('openPrepPlan') : challengeText('skillAddToPlan')}
    </button>
    </div>` : '';

    const unlockButton = prerequisitePassed && normsCompleted && !opened ? `
    <div class="challenge-actions">
    <button class="challenge-action-btn" onclick="unlockSkill('${skill.id}')">
    ${gt('unlockSkill')}
    </button>
    </div>` : '';

    let stagesHtml = '';
    if(opened){
    stagesHtml = `
    <div class="challenge-section-title">${gt('stagesTitle')}</div>
    <div style="display:flex;flex-direction:column;gap:10px">
    ${(skill.stages || []).map((stage, index) => {
    const checked = saved.stages?.[stage.id] === true;
    return `
    <label style="display:flex;align-items:flex-start;gap:10px;padding:10px;background:#292929;border:1px solid #383838;border-radius:8px;cursor:${mastered ? 'default' : 'pointer'}">
    <input type="checkbox"
    style="width:18px;height:18px;flex-shrink:0;margin-top:2px;accent-color:#80bd80"
    ${checked ? 'checked' : ''} ${mastered ? 'disabled' : ''}
    onchange="toggleSkillStage('${skill.id}','${stage.id}',this.checked)">
    <span style="min-width:0">
    <strong style="display:block;color:${checked ? '#86c586' : '#eee'};font-size:13px">
    ${index + 1}. ${escapeHtml(gt(stage.titleKey))}
    </strong>
    <span style="display:block;color:#999;font-size:11px;line-height:1.5;margin-top:4px">
    ${escapeHtml(gt(stage.descKey))}
    </span>
    </span>
    </label>`;
    }).join('')}
    </div>`;
    }

    return `
    <div class="${cardClasses.join(' ')}" data-goal-id="skill-${skill.id}">
    <div class="challenge-card-top" role="button" tabindex="0" aria-expanded="false"
    ${!prerequisitePassed ? 'aria-disabled="true"' : ''}
    onclick="${cardClick}"
    onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${cardClick};}">
    <div style="min-width:0">
    <div class="challenge-card-title">${escapeHtml(getGoalSkillTitle(skill))}</div>
    <div class="challenge-card-summary">${escapeHtml(skillSummary)}</div>
    <div class="challenge-card-desc">${escapeHtml(challengeText(skill.descKey))}</div>
    </div>
    <span class="challenge-status" style="${normsCompleted ? 'color:#8bc98b' : 'color:#d7b76b'}">
    ${escapeHtml(status)}
    </span>
    </div>
    <div class="challenge-card-body">
    ${masteredNote}
    ${prerequisiteHtml}
    <div class="challenge-section-title">${gt('normsTitle')}</div>
    ${muscleRowsHtml}
    ${exercisesHtml}
    ${planButton}
    ${unlockButton}
    ${stagesHtml}
    </div>
    </div>`;
    }).join('');

    return `
    <div class="goals-content">
    ${skillsHtml || `<div style="padding:20px;color:#999;text-align:center">${gt('allSkillsMastered')}</div>`}
    </div>`;
}

/* ============================================================
   СТАТИСТИКА УМЕНИЙ: подтягивания / отжимания в стойке
   ============================================================ */
const ABILITY_STAT_GROUPS = {
    pullups: {
    ids: ['pullups', 'chin_ups', 'neutral_pullups', 'pullup_wide', 'close_grip_pullups'],
    combinedKey: 'allVariants',
    unitKey: 'unitReps'
    },
    handstandPushups: {
    ids: ['handstand_pushups_free'],
    combinedKey: 'freeReps',
    unitKey: 'unitReps'
    }
};

const ABILITY_STAT_META = {
    __combined:             { color:'#e4c77f', dash:'',         shortKey:'shortAll' },
    pullups:                { color:'#6ab06a', dash:'',         shortKey:'shortRegular' },
    chin_ups:               { color:'#5aa9e6', dash:'7 4',      shortKey:'shortChin' },
    neutral_pullups:        { color:'#c084e0', dash:'2 4',      shortKey:'shortNeutral' },
    pullup_wide:            { color:'#e8845a', dash:'10 4 3 4', shortKey:'shortWide' },
    close_grip_pullups:     { color:'#4ec9c0', dash:'5 3',      shortKey:'shortClose' },
    handstand_pushups_free: { color:'#e0688f', dash:'',         shortKey:'shortFree' }
};

const ABILITY_STAT_METRICS = {
    week: [
    { id:'record', key:'mDayBest' },
    { id:'total',  key:'mWeekly' },
    { id:'set',    key:'mBestSet' }
    ],
    day: [
    { id:'record', key:'mPerDay' },
    { id:'set',    key:'mBestSet' }
    ]
};

const ABILITY_STAT_RANGES = {
    week: [
    { n:8,  key:'r8w' },
    { n:12, key:'r12w' },
    { n:26, key:'r26w' },
    { n:0,  key:'rAll' }
    ],
    day: [
    { n:30, key:'rMonth' },
    { n:90, key:'r3m' },
    { n:0,  key:'rAll' }
    ]
};

const ABILITY_STAT_MAX_WIDTH = 20000;

const abilityStatsUI = {};

function getAbilityStatUI(id){
  if(!abilityStatsUI[id]){
    abilityStatsUI[id] = {
      granularity: 'day',
      metric: 'record',
      range: 30,
      onlyTrained: true,
      fit: chartFitDefault(),
      hidden: {},
      data: null,
      geom: null,
      scrollLeft: null,
      atEnd: true,
      pan: null
    };
  }
  return abilityStatsUI[id];
}

function abilityStatMetrics(ui){
  return ABILITY_STAT_METRICS[ui.granularity] || ABILITY_STAT_METRICS.day;
}

function abilityStatMetricId(ui){
  const list = abilityStatMetrics(ui);
  return list.some(m => m.id === ui.metric) ? ui.metric : list[0].id;
}

function abilityStatDate(dateStr){
  if(!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if(parts.length < 3) return String(dateStr);
  const curYear = String(todayDate().getFullYear());
  return parts[2] + '.' + parts[1] + (parts[0] === curYear ? '' : '.' + parts[0].slice(2));
}

function abilityDayLabel(dateStr){
  const parts = String(dateStr).split('-');
  return parts.length < 3 ? String(dateStr) : parts[2] + '.' + parts[1];
}

function abilityNiceMax(v){
  if(v <= 4) return 4;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const steps = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 5, 6.4, 8, 10];
  for(const s of steps){ if(pow * s >= v) return pow * s; }
  return pow * 10;
}

/* ---------- Сбор данных ---------- */
function getAbilityStatData(abilityId){
  const group = ABILITY_STAT_GROUPS[abilityId];
  if(!group) return null;

  const ui = getAbilityStatUI(abilityId);
  const ids = group.ids.filter(id => EX[id]);
  const idSet = new Set(ids);
  const days = {};

  Object.entries(store.logs || {}).forEach(([date, day]) => {
    if(!day) return;
    Object.entries(day).forEach(([logKey, entry]) => {
      if(logKey.startsWith('_') || !entry || !entry.done || entry._skipped) return;
      const exId = logBaseId(logKey);
      if(!idSet.has(exId)) return;

      let reps = 0, best = 0, weight = 0;
      (entry.sets || []).forEach(s => {
        if(!s) return;
        const r = parseFloat(s.r) || 0;
        if(r <= 0) return;
        reps += r;
        if(r > best) best = r;
        const w = parseFloat(s.w) || 0;
        if(w > weight) weight = w;
      });
      if(reps <= 0) return;

      const d = days[date] || (days[date] = { total:0, bestSet:0, byId:{} });
      d.total += reps;
      if(best > d.bestSet) d.bestSet = best;
      const b = d.byId[exId] || (d.byId[exId] = { reps:0, bestSet:0, weight:0 });
      b.reps += reps;
      if(best > b.bestSet) b.bestSet = best;
      if(weight > b.weight) b.weight = weight;
    });
  });

  const dates = Object.keys(days).sort();
  const showCombined = ids.length > 1;
  const keys = (showCombined ? ['__combined'] : []).concat(ids);

  const records = {};
  keys.forEach(k => {
    records[k] = { day:0, dayDate:null, set:0, setDate:null, total:0, weight:0, days:0 };
  });

  dates.forEach(date => {
    const d = days[date];
    if(showCombined){
      const rec = records.__combined;
      rec.total += d.total;
      rec.days++;
      if(d.total > rec.day){ rec.day = d.total; rec.dayDate = date; }
      if(d.bestSet > rec.set){ rec.set = d.bestSet; rec.setDate = date; }
    }
    ids.forEach(id => {
      const b = d.byId[id];
      if(!b) return;
      const rec = records[id];
      rec.total += b.reps;
      rec.days++;
      if(b.reps > rec.day){ rec.day = b.reps; rec.dayDate = date; }
      if(b.bestSet > rec.set){ rec.set = b.bestSet; rec.setDate = date; }
      if(b.weight > rec.weight) rec.weight = b.weight;
    });
  });

  const emptyValues = () => {
    const o = {};
    keys.forEach(k => { o[k] = { record:0, total:0, set:0 }; });
    return o;
  };

  const dayValues = date => {
    const d = days[date];
    const o = {};
    keys.forEach(k => {
      if(k === '__combined'){
        o[k] = {
          record: d ? d.total : 0,
          total: d ? d.total : 0,
          set: d ? d.bestSet : 0
        };
      } else {
        const b = d && d.byId[k];
        o[k] = {
          record: b ? b.reps : 0,
          total: b ? b.reps : 0,
          set: b ? b.bestSet : 0
        };
      }
    });
    return o;
  };

  let buckets = [];

  if(dates.length){
    const firstDate = dates[0];
    const lastDate = dates[dates.length - 1];

    if(ui.granularity === 'day'){
      let list = dates.slice();
      if(!ui.onlyTrained){
        list = [];
        const cur = new Date(firstDate + 'T00:00:00');
        const end = new Date(lastDate + 'T00:00:00');
        let guard = 0;
        while(cur <= end && guard < 4000){
          list.push(fmt(cur));
          cur.setDate(cur.getDate() + 1);
          guard++;
        }
      }
      if(ui.range > 0){
        const cut = new Date(lastDate + 'T00:00:00');
        cut.setDate(cut.getDate() - (ui.range - 1));
        const cutStr = fmt(cut);
        list = list.filter(d => d >= cutStr);
      }
      buckets = list.map(date => ({
        start: date,
        end: date,
        label: abilityDayLabel(date),
        values: dayValues(date)
      }));
    } else {
      const weeksMap = {};
      dates.forEach(date => {
        const ws = fmt(weekStart(new Date(date + 'T00:00:00')));
        const w = weeksMap[ws] || (weeksMap[ws] = emptyValues());
        const d = days[date];
        keys.forEach(k => {
          const src = k === '__combined'
            ? { reps: d.total, best: d.bestSet }
            : (d.byId[k] ? { reps: d.byId[k].reps, best: d.byId[k].bestSet } : null);
          if(!src) return;
          const v = w[k];
          v.total += src.reps;
          if(src.reps > v.record) v.record = src.reps;
          if(src.best > v.set) v.set = src.best;
        });
      });
      let list = Object.keys(weeksMap).sort();
      if(!ui.onlyTrained){
        list = [];
        const cur = weekStart(new Date(firstDate + 'T00:00:00'));
        const end = weekStart(new Date(lastDate + 'T00:00:00'));
        let guard = 0;
        while(cur <= end && guard < 900){
          list.push(fmt(cur));
          cur.setDate(cur.getDate() + 7);
          guard++;
        }
      }
      if(ui.range > 0){
        const cut = weekStart(new Date(lastDate + 'T00:00:00'));
        cut.setDate(cut.getDate() - (ui.range - 1) * 7);
        const cutStr = fmt(cut);
        list = list.filter(w => w >= cutStr);
      }
      buckets = list.map(ws => {
        const s = new Date(ws + 'T00:00:00');
        const e = new Date(s);
        e.setDate(e.getDate() + 6);
        return {
          start: ws,
          end: fmt(e),
          label: abilityDayLabel(ws),
          values: weeksMap[ws] || emptyValues()
        };
      });
    }
  }

  const seriesMeta = keys.map(k => {
    const meta = ABILITY_STAT_META[k] || { color:'#9aa0a6', dash:'', shortKey:'shortAll' };
    return {
    key: k,
    color: meta.color,
    dash: meta.dash,
    short: gt(meta.shortKey),
    label: k === '__combined' ? gt(group.combinedKey) : getExerciseName(k)
    };
});

  return {
    ids, keys, showCombined, days, dates, records,
    buckets, seriesMeta,
    hasData: dates.length > 0,
    granularity: ui.granularity
  };
}

/* ---------- График ---------- */
function buildAbilityChartHtml(abilityId, width){
  const ui = getAbilityStatUI(abilityId);
  const data = ui.data;
  const metric = abilityStatMetricId(ui);
  const buckets = data.buckets;
  const n = buckets.length;

  const viewW = Math.max(230, Math.round(width || 520));
  const H = viewW < 380 ? 188 : 214;
  const padL = 34, padR = 14, padT = 16, padB = 28;
  const plotH = H - padT - padB;
  const minPlot = Math.max(60, viewW - padL - padR);
  const basePx = ui.granularity === 'day'
    ? (viewW < 380 ? 22 : 27)
    : (viewW < 380 ? 40 : 48);

  let plotW = ui.fit
? minPlot
: Math.min(Math.max(minPlot, (n - 1) * basePx), ABILITY_STAT_MAX_WIDTH - padL - padR);
  const px = n > 1 ? plotW / (n - 1) : plotW;
  const W = Math.round(plotW + padL + padR);

  const visible = data.seriesMeta.filter(s => !ui.hidden[s.key]);
  const primaryKey = data.showCombined ? '__combined' : data.keys[0];
  const primaryMeta = data.seriesMeta.find(s => s.key === primaryKey) || { color:'#e4c77f' };

  let maxV = 0;
  visible.forEach(s => buckets.forEach(b => {
    const v = b.values[s.key][metric];
    if(v > maxV) maxV = v;
  }));
  const step = Math.max(1, Math.ceil(abilityNiceMax(maxV) / 4));
  const top = step * 4;
  const xAt = i => n > 1 ? padL + i * px : padL + plotW / 2;
  const yAt = v => padT + plotH - (Math.max(0, v) / top) * plotH;

  ui.geom = { W, H, padL, padR, padT, padB, plotW, plotH, px, n, top, metric };

  let grid = '', axisTicks = '';
  for(let i = 0; i <= 4; i++){
    const v = step * i;
    const y = yAt(v);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${i === 0 ? '#3b3b3b' : '#2a2a2a'}" stroke-width="1"/>`;
    axisTicks += `<text x="${padL - 6}" y="${(y + 3.4).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#8a8a8a">${v}</text>`;
  }

  const stride = Math.max(1, Math.ceil(52 / Math.max(1, px)));
  const idxs = [];
  for(let i = 0; i < n; i += stride) idxs.push(i);
  if(n > 1 && idxs[idxs.length - 1] !== n - 1 && (n - 1 - idxs[idxs.length - 1]) >= stride * 0.5){
    idxs.push(n - 1);
  }
  const xLabels = idxs.map(i => {
    const anchor = i === n - 1 ? 'end' : (i === 0 ? 'start' : 'middle');
    const tx = i === n - 1 ? W - 2 : (i === 0 ? Math.max(2, padL - 8) : xAt(i));
    return `<text x="${tx.toFixed(1)}" y="${H - 8}" text-anchor="${anchor}" font-size="9.5" fill="#7b7b7b">${buckets[i].label}</text>`;
  }).join('');

  let area = '';
  if(visible.some(s => s.key === primaryKey) && n > 1){
    const pts = buckets.map((b, i) => `${xAt(i).toFixed(1)},${yAt(b.values[primaryKey][metric]).toFixed(1)}`).join(' L ');
    area = `<path d="M ${xAt(0).toFixed(1)},${yAt(0).toFixed(1)} L ${pts} L ${xAt(n - 1).toFixed(1)},${yAt(0).toFixed(1)} Z" fill="url(#abilityGrad-${abilityId})"/>`;
  }

  const showDots = px >= 14 && n <= 260;
let lines = '', dots = '';
const endLabels = [];
visible.slice().reverse().forEach(s => {
const isPrimary = s.key === primaryKey;
const vals = buckets.map(b => Number(b.values[s.key][metric]) || 0);
const pts = buckets.map((b, i) => `${xAt(i).toFixed(1)},${yAt(vals[i]).toFixed(1)}`).join(' ');
lines += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="${isPrimary ? 2.4 : 1.6}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} opacity="${isPrimary ? 1 : .92}"/>`;
if(showDots){
buckets.forEach((b, i) => {
if(!chartDotVisible(vals, i)) return;
dots += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(vals[i]).toFixed(1)}" r="${isPrimary ? 2.7 : 2}" fill="#1b1b1b" stroke="${s.color}" stroke-width="${isPrimary ? 1.7 : 1.3}"/>`;
});
}
endLabels.push({ y: yAt(vals[n - 1]), color: s.color, text: s.short });
});

  let endLabelsHtml = '';
  if(viewW >= 430 && visible.length <= 4 && n > 1){
    endLabels.sort((a, b) => a.y - b.y);
    let prevY = -99;
    endLabels.forEach(l => {
      let y = Math.max(l.y - 7, padT + 9);
      if(y < prevY + 11) y = prevY + 11;
      y = Math.min(y, padT + plotH - 2);
      prevY = y;
      endLabelsHtml += `<text x="${W - padR - 4}" y="${y.toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${l.color}">${escapeHtml(l.text)}</text>`;
    });
  }

  const hoverDots = visible.map(s =>
    `<circle data-chart-dot="${s.key}" cx="0" cy="0" r="4.2" fill="${s.color}" stroke="#141414" stroke-width="1.6"/>`
  ).join('');

  const navLabel = gt('chartScrollLabel');
  const footHtml = ui.fit
? `<div class="ability-chart-foot"><div class="ability-chart-nav"><span class="ability-chart-range" data-chart-range></span></div><div class="ability-chart-hint">${chartFitText('График сжат до ширины экрана — прокрутка не нужна.','Chart fits the screen width — no scrolling needed.')}</div></div>`
: `<div class="ability-chart-foot"><div class="ability-chart-nav"><button type="button" data-chart-prev onclick="abilityChartNudge('${abilityId}',-1)" title="${gt('back')}">‹</button><span class="ability-chart-range" data-chart-range></span><button type="button" data-chart-next onclick="abilityChartNudge('${abilityId}',1)" title="${gt('forward')}">›</button><button type="button" class="ability-chart-now" onclick="abilityChartToNow('${abilityId}')">${gt('latest')}</button></div><div class="ability-chart-hint">${gt('abilityHint')}</div></div>`;
return `
    <div class="ability-chart-wrap${ui.fit ? ' is-fit' : ''}" data-ability-chart="${abilityId}">
    <div class="ability-chart-axis" aria-hidden="true">
    <svg width="${padL + 2}" height="${H}" viewBox="0 0 ${padL + 2} ${H}">${axisTicks}</svg>
    </div>
    <div class="ability-chart-scroll" data-chart-scroll tabindex="0" role="group" aria-label="${navLabel}">
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">
    <defs>
    <linearGradient id="abilityGrad-${abilityId}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="${primaryMeta.color}" stop-opacity=".32"/>
    <stop offset="100%" stop-color="${primaryMeta.color}" stop-opacity="0"/>
    </linearGradient>
    </defs>
    ${grid}${area}${lines}${dots}${endLabelsHtml}${xLabels}
    <line data-chart-guide x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#8a8a8a" stroke-width="1" stroke-dasharray="3 3" opacity="0"/>
    <g data-chart-dots opacity="0">${hoverDots}</g>
    </svg>
    </div>
    <div class="ability-chart-edge" aria-hidden="true"></div>
    <div class="ability-chart-tip" data-chart-tip style="display:none"></div>
    </div>
     ${footHtml}`;
}

/* ---------- Разметка блока ---------- */
function renderAbilityStatsInner(abilityId, width){
    const group = ABILITY_STAT_GROUPS[abilityId];
    if(!group) return '';
    const ui = getAbilityStatUI(abilityId);
    const data = getAbilityStatData(abilityId);
    ui.data = data;

    const now = new Date();
    const stamp = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    const head = `
    <div class="ability-stats-head">
    <div style="min-width:0">
    <div class="ability-stats-title">${gt('recordsTrend')}</div>
    <div class="ability-stats-sub">${gt('refreshedOnOpen')} · ${stamp}</div>
    </div>
    <div class="ability-stats-tools">
    <button type="button" class="ability-tool-btn" onclick="exportAbilityStatsCsv('${abilityId}')" title="${gt('csv')}">⤓ CSV</button>
    </div>
    </div>`;

    if(!data.hasData){
    return head + `
    <div class="ability-stats-empty">
    <b>${gt('noRecordsYet')}</b>${gt('noRecordsAbilityHint')}
    </div>`;
    }

    const metric = abilityStatMetricId(ui);
    const primaryKey = data.showCombined ? '__combined' : data.keys[0];
    const rec = data.records[primaryKey];
    const buckets = data.buckets;
    const lastB = buckets[buckets.length - 1];
    const prevB = buckets[buckets.length - 2];
    const curVal = lastB ? lastB.values[primaryKey][metric] : 0;
    const prevVal = prevB ? prevB.values[primaryKey][metric] : 0;

    let deltaHtml = '';
    if(curVal > 0 || prevVal > 0){
    const d = prevVal > 0 ? Math.round((curVal - prevVal) / prevVal * 100) : 100;
    const cls = d > 0 ? ' up' : (d < 0 ? ' down' : '');
    deltaHtml = `<span class="ability-delta${cls}">${gt(ui.granularity === 'day' ? 'day' : 'week')} ${d > 0 ? '+' : ''}${d}%</span>`;
    }

    const cards = `
    <div class="ability-stat-cards">
    <div class="ability-stat-card">
    <small>${data.showCombined ? gt('dayRecordAll') : gt('dayRecord')}</small>
    <strong>${rec.day.toLocaleString()}</strong>
    <i>${abilityStatDate(rec.dayDate)}</i>
    </div>
    <div class="ability-stat-card">
    <small>${gt('bestSet')}</small>
    <strong>${rec.set.toLocaleString()}</strong>
    <i>${abilityStatDate(rec.setDate)}</i>
    </div>
    <div class="ability-stat-card">
    <small>${gt('totalReps')}</small>
    <strong>${rec.total.toLocaleString()}</strong>
    <i>${rec.days} ${gt('trainingDays')}</i>
    </div>
    </div>`;

    const granBtns = [
    { id:'day', key:'days' },
    { id:'week', key:'weeks' }
    ].map(g =>
    `<button type="button" class="ability-seg${ui.granularity === g.id ? ' active' : ''}" onclick="setAbilityStatGranularity('${abilityId}','${g.id}')">${gt(g.key)}</button>`
    ).join('');

    const metricBtns = abilityStatMetrics(ui).map(m =>
    `<button type="button" class="ability-seg${metric === m.id ? ' active' : ''}" onclick="setAbilityStatMetric('${abilityId}','${m.id}')">${gt(m.key)}</button>`
    ).join('');

    const rangeBtns = (ABILITY_STAT_RANGES[ui.granularity] || []).map(r =>
    `<button type="button" class="ability-seg${ui.range === r.n ? ' active' : ''}" onclick="setAbilityStatRange('${abilityId}',${r.n})">${gt(r.key)}</button>`
    ).join('');

    const controls = `
    <div class="ability-controls">
    <div class="ability-seg-group">${granBtns}</div>
    <div class="ability-seg-group">${metricBtns}</div>
    <div class="ability-seg-group">${rangeBtns}</div>
     <button type="button" class="ability-chip${ui.onlyTrained ? ' on' : ''}" onclick="toggleAbilityStatOnlyTrained('${abilityId}')">
 <i></i>${gt('onlyTraining')}
 </button>
 ${chartFitButtonHtml(ui.fit, `toggleAbilityStatFit('${abilityId}')`)}
 ${deltaHtml}
    </div>`;

    const chart = buckets.length
    ? buildAbilityChartHtml(abilityId, width)
    : `<div class="ability-stats-empty" style="margin-top:10px">
    <b>${gt('noPointsPeriod')}</b>${gt('pickAllOrEmpty')}
    </div>`;

    const legend = data.seriesMeta.map(s => {
    const r = data.records[s.key];
    const off = !!ui.hidden[s.key];
    return `
    <button type="button" class="ability-legend-row${off ? ' is-off' : ''}" onclick="toggleAbilityStatSeries('${abilityId}','${s.key}')">
    <span class="ability-legend-dot" style="background:${s.color};box-shadow:0 0 8px ${s.color}66"></span>
    <span class="ability-legend-name">${escapeHtml(s.label)}</span>
    <span class="ability-legend-stats">
    <span><b>${r.day}</b> ${gt('perDayShort')}<i>${abilityStatDate(r.dayDate)}</i></span>
    <span><b>${r.set}</b> ${gt('setShort')}</span>
    <span><b>${r.total.toLocaleString()}</b> ${gt('totalShort')}</span>
    ${r.weight > 0 ? `<span><b>+${r.weight}</b> ${challengeText('kg')}</span>` : ''}
    </span>
    </button>`;
    }).join('');

    return head + cards + controls + chart + `<div class="ability-legend">${legend}</div>`;
}

/* ---------- Наведение и подсказка ---------- */
function abilityStatsHover(event, abilityId){
  const ui = abilityStatsUI[abilityId];
  if(!ui || !ui.data || !ui.geom) return;
  const wrap = document.querySelector(`[data-ability-chart="${abilityId}"]`);
  if(!wrap) return;
  const sc = wrap.querySelector('[data-chart-scroll]');
  const svg = sc && sc.querySelector('svg');
  if(!svg) return;
  const rect = svg.getBoundingClientRect();
  if(!rect.width) return;

  const g = ui.geom;
  const scale = rect.width / g.W;
  const x = (event.clientX - rect.left) / scale;
  let i = g.n > 1 ? Math.round((x - g.padL) / g.px) : 0;
  i = Math.max(0, Math.min(g.n - 1, i));
  const bucket = ui.data.buckets[i];
  if(!bucket) return;

  const px = g.n > 1 ? g.padL + i * g.px : g.padL + g.plotW / 2;
  const guide = svg.querySelector('[data-chart-guide]');
  if(guide){
    guide.setAttribute('x1', px);
    guide.setAttribute('x2', px);
    guide.setAttribute('opacity', '1');
  }
  const dotsG = svg.querySelector('[data-chart-dots]');
  if(dotsG){
    dotsG.setAttribute('opacity', '1');
    ui.data.seriesMeta.forEach(s => {
      const c = dotsG.querySelector(`[data-chart-dot="${s.key}"]`);
      if(!c) return;
      const v = bucket.values[s.key][g.metric];
      c.setAttribute('cx', px);
      c.setAttribute('cy', g.padT + g.plotH - (Math.max(0, v) / g.top) * g.plotH);
    });
  }

  const tip = wrap.querySelector('[data-chart-tip]');
  if(!tip) return;
  const visible = ui.data.seriesMeta.filter(s => !ui.hidden[s.key]);
  const headLabel = ui.data.granularity === 'day'
    ? abilityStatDate(bucket.start)
    : `${abilityStatDate(bucket.start)} – ${abilityStatDate(bucket.end)}`;
  tip.innerHTML = `
    <div class="ability-tip-head">${headLabel}</div>
    ${visible.map(s => `
      <div class="ability-tip-row">
        <i style="background:${s.color}"></i>
        <span>${escapeHtml(s.short)}</span>
        <strong>${bucket.values[s.key][g.metric]}</strong>
      </div>`).join('')}`;
  tip.style.display = 'block';
  const tipW = tip.offsetWidth || 140;
  const left = Math.max(4, Math.min(sc.clientWidth - tipW - 4, px - sc.scrollLeft - tipW / 2));
  tip.style.left = left + 'px';
  tip.style.top = '4px';
}

function abilityStatsLeave(abilityId){
  const wrap = document.querySelector(`[data-ability-chart="${abilityId}"]`);
  if(!wrap) return;
  const svg = wrap.querySelector('svg');
  const guide = svg && svg.querySelector('[data-chart-guide]');
  const dots = svg && svg.querySelector('[data-chart-dots]');
  if(guide) guide.setAttribute('opacity', '0');
  if(dots) dots.setAttribute('opacity', '0');
  const tip = wrap.querySelector('[data-chart-tip]');
  if(tip) tip.style.display = 'none';
}

/* ---------- Прокрутка ---------- */
function updateAbilityChartRangeLabel(abilityId){
  const ui = abilityStatsUI[abilityId];
  if(!ui || !ui.geom || !ui.data) return;
  const node = document.querySelector(`[data-ability-stats="${abilityId}"]`);
  if(!node) return;
  const sc = node.querySelector('[data-chart-scroll]');
  const label = node.querySelector('[data-chart-range]');
  if(!sc) return;

  const g = ui.geom;
  const maxScroll = Math.max(0, sc.scrollWidth - sc.clientWidth);
  const first = Math.max(0, Math.min(g.n - 1, Math.floor((sc.scrollLeft - g.padL) / g.px)));
  const last = Math.max(0, Math.min(g.n - 1, Math.ceil((sc.scrollLeft + sc.clientWidth - g.padL) / g.px)));
  const a = ui.data.buckets[first];
  const b = ui.data.buckets[last];
  if(label && a && b){
    label.textContent = a === b
      ? abilityStatDate(a.start)
      : `${abilityStatDate(a.start)} – ${abilityStatDate(b.end)}`;
  }
  const prev = node.querySelector('[data-chart-prev]');
  const next = node.querySelector('[data-chart-next]');
  if(prev) prev.disabled = sc.scrollLeft <= 1;
  if(next) next.disabled = sc.scrollLeft >= maxScroll - 1;

  ui.scrollLeft = sc.scrollLeft;
  ui.atEnd = sc.scrollLeft >= maxScroll - 2;
}

function abilityChartNudge(abilityId, dir){
  const node = document.querySelector(`[data-ability-stats="${abilityId}"]`);
  const sc = node && node.querySelector('[data-chart-scroll]');
  if(!sc) return;
  const stepPx = Math.max(80, sc.clientWidth - 60);
  sc.scrollTo({ left: sc.scrollLeft + dir * stepPx, behavior: 'smooth' });
}

function abilityChartToNow(abilityId){
  const node = document.querySelector(`[data-ability-stats="${abilityId}"]`);
  const sc = node && node.querySelector('[data-chart-scroll]');
  if(!sc) return;
  sc.scrollTo({ left: sc.scrollWidth, behavior: 'smooth' });
}

function bindAbilityChart(abilityId){
  const node = document.querySelector(`[data-ability-stats="${abilityId}"]`);
  if(!node) return;
  const sc = node.querySelector('[data-chart-scroll]');
  const svg = sc && sc.querySelector('svg');
  if(!sc || !svg) return;
  const ui = getAbilityStatUI(abilityId);

  sc.addEventListener('scroll', () => {
    abilityStatsLeave(abilityId);
    updateAbilityChartRangeLabel(abilityId);
  }, { passive:true });

  sc.addEventListener('wheel', e => {
    if(!e.shiftKey) return;
    if(sc.scrollWidth <= sc.clientWidth) return;
    e.preventDefault();
    sc.scrollLeft += e.deltaY;
  }, { passive:false });

  sc.addEventListener('keydown', e => {
    const g = ui.geom;
    if(!g) return;
    if(e.key === 'ArrowRight'){ e.preventDefault(); sc.scrollLeft += g.px; }
    else if(e.key === 'ArrowLeft'){ e.preventDefault(); sc.scrollLeft -= g.px; }
    else if(e.key === 'Home'){ e.preventDefault(); sc.scrollLeft = 0; }
    else if(e.key === 'End'){ e.preventDefault(); sc.scrollLeft = sc.scrollWidth; }
  });

  svg.addEventListener('pointerdown', e => {
    if(!ui.fit && e.pointerType === 'mouse' && e.button === 0){
      ui.pan = { active:true, moved:false, x:e.clientX, scroll:sc.scrollLeft, id:e.pointerId };
      sc.classList.add('is-panning');
      try { svg.setPointerCapture(e.pointerId); } catch(err){}
    }
    abilityStatsHover(e, abilityId);
  });

  svg.addEventListener('pointermove', e => {
    if(ui.pan && ui.pan.active){
      const dx = e.clientX - ui.pan.x;
      if(Math.abs(dx) > 3) ui.pan.moved = true;
      sc.scrollLeft = ui.pan.scroll - dx;
      abilityStatsLeave(abilityId);
      return;
    }
    abilityStatsHover(e, abilityId);
  });

  const endPan = () => {
    if(ui.pan && ui.pan.active){
      try { svg.releasePointerCapture(ui.pan.id); } catch(err){}
      ui.pan = null;
      sc.classList.remove('is-panning');
    }
  };
  svg.addEventListener('pointerup', endPan);
  svg.addEventListener('pointercancel', endPan);
  svg.addEventListener('pointerleave', () => {
    if(ui.pan && ui.pan.active) return;
    abilityStatsLeave(abilityId);
  });
}

/* ---------- Обновление ---------- */
function refreshAbilityStats(abilityId){
  const node = document.querySelector(`[data-ability-stats="${abilityId}"]`);
  if(!node) return;
  const chart = node.querySelector('[data-ability-chart]');
  const width = (chart && chart.clientWidth) || node.clientWidth || 520;
  const ui = getAbilityStatUI(abilityId);
  const prevScroll = ui.scrollLeft;
  const wasAtEnd = ui.atEnd;

  node.innerHTML = renderAbilityStatsInner(abilityId, width);
  bindAbilityChart(abilityId);

  const sc = node.querySelector('[data-chart-scroll]');
  if(sc){
    sc.scrollLeft = (wasAtEnd || prevScroll == null)
      ? sc.scrollWidth
      : Math.min(prevScroll, Math.max(0, sc.scrollWidth - sc.clientWidth));
    updateAbilityChartRangeLabel(abilityId);
  }
}

function refreshVisibleAbilityStats(){
  document.querySelectorAll('[data-ability-stats]').forEach(node => {
    if(!node.clientWidth) return;
    const id = node.getAttribute('data-ability-stats');
    if(id) refreshAbilityStats(id);
  });
}

function setAbilityStatGranularity(id, gran){
  const ui = getAbilityStatUI(id);
  if(ui.granularity === gran) return;
  ui.granularity = gran;
  ui.range = gran === 'day' ? 30 : 12;
  ui.scrollLeft = null;
  ui.atEnd = true;
  refreshAbilityStats(id);
}

function setAbilityStatMetric(id, metric){
  const ui = getAbilityStatUI(id);
  if(ui.metric === metric) return;
  ui.metric = metric;
  refreshAbilityStats(id);
}

function setAbilityStatRange(id, range){
  const ui = getAbilityStatUI(id);
  if(ui.range === range) return;
  ui.range = range;
  ui.scrollLeft = null;
  ui.atEnd = true;
  refreshAbilityStats(id);
}

function toggleAbilityStatOnlyTrained(id){
  const ui = getAbilityStatUI(id);
  ui.onlyTrained = !ui.onlyTrained;
  ui.scrollLeft = null;
  ui.atEnd = true;
  refreshAbilityStats(id);
}

function toggleAbilityStatSeries(id, key){
  const ui = getAbilityStatUI(id);
  if(!ui.data) return;
  const visibleCount = ui.data.seriesMeta.filter(s => !ui.hidden[s.key]).length;
  if(!ui.hidden[key] && visibleCount <= 1) return;
  ui.hidden[key] = !ui.hidden[key];
  refreshAbilityStats(id);
}

function exportAbilityStatsCsv(id){
  const ui = getAbilityStatUI(id);
  const data = ui.data || getAbilityStatData(id);
  if(!data || !data.hasData || !data.buckets.length) return;
  const metric = abilityStatMetricId(ui);
  const head = ['period_start', 'period_end'].concat(data.seriesMeta.map(s => s.key));
  const lines = [head.join(',')];
  data.buckets.forEach(b => {
    lines.push([b.start, b.end].concat(data.seriesMeta.map(s => b.values[s.key][metric])).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type:'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ability-${id}-${data.granularity}-${metric}-${fmt(todayDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let __abilityStatsResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(__abilityStatsResizeTimer);
  __abilityStatsResizeTimer = setTimeout(refreshVisibleAbilityStats, 160);
});

function renderAbilitiesContent(){
    const state = syncGoalsState();
    const exerciseStats = getChallengeExerciseStats();
    const kg = challengeText('kg');
    const visibleAbilities = ABILITIES.filter(ability =>
    ability.alwaysAvailable || state.abilities?.[ability.id]?.active === true
    );

    if(!visibleAbilities.length){
    return `<div class="goals-content">
    <div style="padding:20px;text-align:center;color:#999">${gt('noAbilities')}</div>
    </div>`;
    }

    const abilitiesHtml = visibleAbilities.map(ability => {
    const saved = state.abilities[ability.id] || {};
    const title = challengeText(ability.titleKey);
    const currentValue = Number(saved.value) || 0;
    const abilitySummary = getAbilityCardSummary(ability, saved, exerciseStats);
    let progressHtml = '';

    if(ability.type === 'exercise'){
    const unit = challengeText(ability.unitKey);
    progressHtml = `
    <div style="display:flex;align-items:baseline;gap:8px;margin-top:18px">
    <strong style="font-size:36px;color:#e4c77f">${currentValue}</strong>
    <span style="font-size:13px;color:#999">${escapeHtml(unit)}</span>
    </div>
    <div class="challenge-note">${gt('bestAchieved')}</div>`;
    if(ABILITY_STAT_GROUPS[ability.id]){
    progressHtml += `
    <div class="ability-stats" data-ability-stats="${ability.id}">
    ${renderAbilityStatsInner(ability.id, 520)}
    </div>`;
    }
    }

    if(ability.type === 'manualNumber'){
    const unit = challengeText(ability.unitKey);
    progressHtml = `
    <div style="display:flex;align-items:baseline;gap:8px;margin-top:18px">
    <strong style="font-size:36px;color:#e4c77f">${currentValue}</strong>
    <span style="font-size:13px;color:#999">${escapeHtml(unit)}</span>
    </div>
    <div class="challenge-note">${gt('enterNewBest')}</div>
    <div style="display:flex;gap:7px;margin-top:10px">
    <input id="ability-input-${ability.id}" type="number" min="0" step="1" inputmode="numeric"
    placeholder="${escapeHtml(gt('newResult') + ' (' + unit + ')')}"
    style="flex:1;min-width:0;padding:10px;background:#171717;border:1px solid #444;border-radius:7px;color:#eee">
    <button class="challenge-action-btn" style="width:auto;padding:10px 15px"
    onclick="saveManualAbilityValue('${ability.id}')">${gt('save')}</button>
    </div>`;
    }

    if(ability.type === 'muscleLevels'){
    const muscleValues = saved.muscleBest || {};
    const level = getMuscleAbilityLevel(ability, muscleValues);
    const maxLevel = ability.levels || 10;
    const requirements = ability.levelRequirements || {};
    const nextRows = Object.entries(requirements).map(([id, targets]) => {
    const target = Number(targets[level]) || 0;
    const current = Number(muscleValues[id]) || 0;
    const percent = target > 0 ? Math.min(100, Math.round(current / target * 100)) : 100;
    return { id, current, target, percent, passed: target > 0 && current >= target };
    });

    const nextLevelHtml = level < maxLevel
    ? nextRows.map(row => {
    const recommendations = row.passed || row.target <= 0
    ? []
    : getMuscleExerciseRecommendations(
    row.id, row.target, ability.sourceExerciseIds, ability.sourceExerciseIds
    );
    const recommendationsHtml = recommendations.length
    ? recommendations.map(item => `
    <div class="challenge-support-row">
    <span>
    ${escapeHtml(item.name)} · ${item.share}%
    ${item.group === 0
    ? `<span style="color:#8bc98b">· ${gt('doneBefore')}</span>`
    : item.group === 1
    ? `<span style="color:#d7b76b">· ${gt('prep')}</span>`
    : ''}
    </span>
    <strong>${escapeHtml(item.displayWeight)}</strong>
    </div>
    ${item.altText ? `<div class="challenge-support-alt">${escapeHtml(item.altText)}</div>` : ''}
    `).join('')
    : `<div class="challenge-note">${gt('noSuitableExercises')}</div>`;

    return `
    <div class="challenge-muscle">
    <div class="challenge-muscle-top">
    <span>${escapeHtml(getMuscleName(row.id))}</span>
    <strong style="color:${row.passed ? '#82c982' : '#d7b76b'}">
    ${row.passed ? '✓ ' : ''}${row.percent}%
    </strong>
    </div>
    <div class="challenge-muscle-track"><div style="width:${row.percent}%"></div></div>
    ${!row.passed ? `
    <div class="challenge-section-title">${gt('requiredPerformance')}</div>
    <div class="challenge-support-list">${recommendationsHtml}</div>` : ''}
    </div>`;
    }).join('')
    : `<div class="challenge-note" style="color:#8bc98b">${gt('allLevelsDone')}</div>`;

    const levelProgress = level >= maxLevel
    ? 100
    : nextRows.length ? Math.min(...nextRows.map(r => r.percent)) : 0;

    progressHtml = `
    <div class="challenge-progress-head">
    <span>${gt('devLevel')}</span><strong>${level}/${maxLevel}</strong>
    </div>
    <div class="challenge-track">
    <div style="width:${level === maxLevel ? 100 : levelProgress}%"></div>
    </div>
    <div class="challenge-section-title">${gt('nextLevelNorms')}</div>
    ${nextLevelHtml}`;
    }

    if(ability.type === 'exerciseLevels'){
    const level = getExerciseAbilityLevel(ability, exerciseStats);
    const maxLevel = ability.levels || 10;
    const targets = ability.levelTargets || [];
    const nextTarget = targets[level];
    const previousTarget = level > 0 ? targets[level - 1] : 0;
    const levelProgress = nextTarget
    ? Math.max(0, Math.min(100, Math.round(
    (currentValue - previousTarget) / (nextTarget - previousTarget) * 100
    )))
    : 100;
    const stat = exerciseStats[ability.mainExercise] || {};

    progressHtml = `
    <div class="challenge-progress-head">
    <span>${gt('level')}</span><strong>${level}/${maxLevel}</strong>
    </div>
    <div class="challenge-track"><div style="width:${levelProgress}%"></div></div>
    <div class="challenge-note">
    ${gt('est1rm')} <strong>${currentValue} ${kg}</strong>
    <br>${gt('workingWeight')} ${Number(stat.maxWeight) || 0} ${kg}
    · ${gt('bestDayVolume')} ${Math.round(Number(stat.bestDayTonnage) || 0)} ${kg}
    ${nextTarget
    ? `<br>${gt('nextStandard')} ${nextTarget} ${kg}`
    : `<br>${gt('maxLevelReached')}`}
    </div>`;
    }

    const returnButton = ability.skillId ? `
    <div class="challenge-actions">
    <button class="challenge-action-btn" onclick="returnAbilityToSkill('${ability.id}')">
    ${gt('returnToSkills')}
    </button>
    </div>` : '';

    return `
    <div class="challenge-card" data-goal-id="ability-${ability.id}">
    <div class="challenge-card-top" role="button" tabindex="0" aria-expanded="false"
    onclick="toggleGoalCard(this)"
    onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleGoalCard(this);}">
    <div style="min-width:0">
    <div class="challenge-card-title">${escapeHtml(title)}</div>
    <div class="challenge-card-summary">${escapeHtml(abilitySummary)}</div>
    </div>
    <span class="challenge-status">
    ${ability.alwaysAvailable ? gt('alwaysAvailable') : gt('mastered')}
    </span>
    </div>
    <div class="challenge-card-body">
    ${progressHtml}
    ${returnButton}
    </div>
    </div>`;
    }).join('');

    return `<div class="goals-content">${abilitiesHtml}</div>`;
}

let goalsActiveTab = 'skills';


// Активное всплывающее окно карточки.
let activeGoalPopup = null;

let pendingGoalCardId = null;


// Закрытие всплывающего окна.
function closeGoalCardPopup(immediate){
if(!activeGoalPopup) return;
const { body, card, header, backdrop } = activeGoalPopup;
activeGoalPopup = null;
if(header) header.setAttribute('aria-expanded', 'false');
const restore = () => { if(card && body && card.isConnected) card.appendChild(body); };
if(immediate || __smReduce()){ restore(); if(backdrop) backdrop.remove(); return; }
animateModalClose(backdrop, restore);
}


// Открытие карточки во всплывающем окне.
function toggleGoalCard(header){

  const card = header.closest('.challenge-card');

  if(!card) return;

  // Если уже открыто окно этой карточки — закрываем.
  if(activeGoalPopup){

    if(activeGoalPopup.header === header){
      closeGoalCardPopup();
      return;
    }

    closeGoalCardPopup();

  }

  const body = card.querySelector(
    ':scope > .challenge-card-body'
  );

  if(!body) return;

  const title =
    card.querySelector('.challenge-card-title')?.textContent.trim()
    || '';

  const backdrop = document.createElement('div');

  backdrop.className = 'goal-detail-backdrop';

  backdrop.onclick = function(e){

    if(e.target === backdrop){
      closeGoalCardPopup();
    }

  };

  const panel = document.createElement('div');

  panel.className = 'goal-detail-panel';

  panel.innerHTML = `

    <div class="goal-detail-header">

      <strong>${escapeHtml(title)}</strong>

      <button
        type="button"
        onclick="closeGoalCardPopup()"
      >×</button>

    </div>

  `;

  // Перемещаем исходной DOM-элемент,
  // а не копируем его: так сохраняются ID и обработчики.
  panel.appendChild(body);

  backdrop.appendChild(panel);

  document.getElementById('challenges-modal')
    ?.appendChild(backdrop);

  header.setAttribute('aria-expanded', 'true');

  activeGoalPopup = {
body,
card,
header,
backdrop,
cardId: card.dataset.goalId || null
};
requestAnimationFrame(() => refreshVisibleAbilityStats());
}


// Закрытие по Escape.
document.addEventListener('keydown', function(e){

  if(e.key === 'Escape' && activeGoalPopup){
    closeGoalCardPopup();
  }

});

// Подсказка для заблокированного навыка: предлагает открыть нужный.
function showLockedSkillHint(skillId){
    const skill = SKILLS.find(s => s.id === skillId);
    if(!skill) return;
    const state = syncGoalsState();
    const missing = (skill.prerequisites || [])
    .map(id => SKILLS.find(s => s.id === id))
    .filter(prev => prev && state.skills?.[prev.id]?.everMastered !== true);

    if(!missing.length){
    renderChallengesModal();
    return;
    }

    let target = missing[0];
    const guard = new Set([skill.id]);
    while(!areSkillPrerequisitesMet(target, state) && !guard.has(target.id)){
    guard.add(target.id);
    const next = (target.prerequisites || [])
    .map(id => SKILLS.find(s => s.id === id))
    .find(prev => prev && state.skills?.[prev.id]?.everMastered !== true);
    if(!next) break;
    target = next;
    }

    const needTitle = getGoalSkillTitle(missing[0]);
    const targetTitle = getGoalSkillTitle(target);
    let message = gt('lockedMsg', {
    skill: getGoalSkillTitle(skill),
    need: needTitle
    });
    if(target.id !== missing[0].id){
    message += gt('lockedChain', { need: needTitle, target: targetTitle });
    }
    if(!areSkillPrerequisitesMet(target, state)){
    alert(message);
    return;
    }
    if(confirm(message + gt('openCardQuestion', { target: targetTitle }))){
    goalsActiveTab = 'skills';
    pendingGoalCardId = 'skill-' + target.id;
    renderChallengesModal();
}               
}

function switchGoalsTab(tab){
  if(!['skills', 'abilities'].includes(tab)){
    return;
  }

  goalsActiveTab = tab;
  renderChallengesModal();
}


function renderChallengesModal(){
    const reopenCardId = pendingGoalCardId || activeGoalPopup?.cardId || null;
    const reopenScroll = activeGoalPopup?.backdrop
    ?.querySelector('.goal-detail-panel')?.scrollTop || 0;
    pendingGoalCardId = null;
    closeGoalCardPopup(true);

  const old = document.getElementById('challenges-modal');
  if(old) old.remove();

  const tabsHtml = `
    <div class="goals-tabs">
      <button
        class="${goalsActiveTab === 'skills' ? 'active' : ''}"
        onclick="switchGoalsTab('skills')"
      >
        ${challengeText('tabSkills')}
      </button>

      <button
        class="${goalsActiveTab === 'abilities' ? 'active' : ''}"
        onclick="switchGoalsTab('abilities')"
      >
        ${challengeText('tabAbilities')}
      </button>
    </div>
  `;

  const content = goalsActiveTab === 'skills'
    ? renderSkillsContent()
    : renderAbilitiesContent();

  document.body.insertAdjacentHTML('beforeend', `
    <div
      id="challenges-modal"
      class="challenge-modal-backdrop"
      onclick="closeChallengesModal(event)"
    >
      <div
        class="challenge-modal-panel"
        onclick="event.stopPropagation()"
      >

        <div class="challenge-modal-head">
          <div>
            <h2>${challengeText('title')}</h2>
            <p>${challengeText('subtitle')}</p>
          </div>

          <button
            class="rating-modal-close"
            onclick="closeChallengesModal()"
          >×</button>
        </div>

        ${tabsHtml}

        ${content}

        ${goalsActiveTab === 'skills'
          ? `<div class="challenge-note">
              ${challengeText('planNote')}
            </div>`
          : ''}

             <button
       class="challenge-modal-done"
       onclick="closeChallengesModal()"
     >
       ${challengeText('close')}
     </button>
   </div>
 </div>
`);
if(reopenCardId){
const reopenCard = document.querySelector(
`#challenges-modal .challenge-card[data-goal-id="${reopenCardId}"]`
);
const reopenHeader = reopenCard?.querySelector('.challenge-card-top');
if(reopenHeader && !reopenCard.classList.contains('is-locked')){
toggleGoalCard(reopenHeader);
const panel = document.querySelector('#challenges-modal .goal-detail-panel');
if(panel) panel.scrollTop = reopenScroll;
}
}
requestAnimationFrame(() => refreshVisibleAbilityStats());
}





function openChallengesModal(){
  renderChallengesModal();
}



function closeChallengesModal(event){
const modal = document.getElementById('challenges-modal');
if(!modal) return;
if(event && event.target !== modal) return;
closeGoalCardPopup(true);
animateModalClose(modal);
}

function toggleBlockCollapse(blockId, currentlyCollapsed){
if(currentlyCollapsed){
blockCollapseState[blockId] = 'expanded';
__blkJustOpened = blockId;
render();
return;
}
const wrap = document.querySelector(`[data-flip-key="blk:${blockId}"]`);
const body = wrap && wrap.querySelector('.blk-body');
if(!body || __smReduce()){
blockCollapseState[blockId] = 'collapsed';
render();
return;
}
body.style.height = body.scrollHeight + 'px';
void body.offsetHeight;
body.style.transition = 'height .26s cubic-bezier(.22,1,.36,1),opacity .2s';
body.style.height = '0px';
body.style.opacity = '0';
setTimeout(() => { blockCollapseState[blockId] = 'collapsed'; render(); }, 270);
}

/* ---------- Усталость мышц в карточке упражнения ---------- */
function getFatigueLoads(){
if(!__fatigueLoadsCache){
__fatigueLoadsCache = computeAllMuscleLoads().loads;
}
return __fatigueLoadsCache;
}
function muscleFatigueLevel(load){
if(load > LOAD_ORANGE) return 3; // красный
if(load > LOAD_YELLOW) return 2; // оранжевый
if(load > LOAD_GREEN)  return 1; // жёлтый
return 0;                        // восстановлена
}
function getExerciseFatigueInfo(exId){
const ex = EX[exId];
if(!ex || ex.app) return null;
const ids = getMusclesFromEx(ex).map(m => m.id);
if(!ids.length) return null;
const loads = getFatigueLoads();
const levels = ids.map(id => muscleFatigueLevel(loads[id] || 0));
const n = levels.length;
const red = levels.filter(l => l === 3).length;
const orange = levels.filter(l => l === 2).length;
const yellow = levels.filter(l => l === 1).length;
if(red === n)    return { severity:'red' };
if(red > 0)      return { severity:'orange', reason:'hasRed' };
if(orange === n) return { severity:'orange', reason:'allOrange' };
if(orange > 0)   return { severity:'yellow', reason:'hasOrange' };
if(yellow === n) return { severity:'yellow', reason:'allYellow' };
return null;
}
function renderExerciseMusclesHtml(ex){
if(!ex || !ex.muscles) return '';
const entries = Array.isArray(ex.muscles)
? ex.muscles.map(id => [id, null])
: Object.entries(ex.muscles);
if(!entries.length) return '';
const loads = getFatigueLoads();
const parts = entries.map(([id, pct]) => {
const name = getMuscleName(id);
const label = pct != null ? `${name} ${pct}%` : name;
const lvl = muscleFatigueLevel(loads[id] || 0);
const color = lvl === 3 ? '#e85a5a' : lvl === 2 ? '#e8a860' : lvl === 1 ? '#e8c44d' : '#7a7a7a';
return `<span style="color:${color}${lvl > 0 ? ';font-weight:600' : ''}">${escapeHtml(label)}</span>`;
});
return `<div class="ex-last">${parts.join('<span style="color:#555">, </span>')}</div>`;
}
function renderMusclesColoredInline(ex, q){
if(!ex || !ex.muscles) return '';
const entries = Array.isArray(ex.muscles)
? ex.muscles.map(id => [id, null])
: Object.entries(ex.muscles);
if(!entries.length) return '';
const loads = getFatigueLoads();
const ql = q ? String(q).toLowerCase().trim() : '';
return entries.map(([id, pct]) => {
const name = getMuscleName(id);
const label = pct != null ? `${name} ${pct}%` : name;
const lvl = muscleFatigueLevel(loads[id] || 0);
const color = lvl === 3 ? '#e85a5a' : lvl === 2 ? '#e8a860' : lvl === 1 ? '#e8c44d' : '#7a7a7a';
const hit = ql && label.toLowerCase().includes(ql);
const bg = hit ? 'background:#f0c86033;border-radius:2px;padding:0 2px;' : '';
return `<span style="color:${color};${bg}${lvl > 0 ? 'font-weight:600;' : ''}">${escapeHtml(label)}</span>`;
}).join('<span style="color:#555">, </span>');
}
function renderSectionsInline(ex, q){
const ids = getMusclesFromEx(ex).map(m => m.id);
if(!ids.length) return '';
const set = new Set();
ids.forEach(mid => {
const sec = MUSCLE_SECTION[mid];
if(sec) set.add(t('muscle.' + sec.id));
});
const names = [...set];
if(!names.length) return '';
const ql = q ? String(q).toLowerCase().trim() : '';
return names.map(s => {
const hit = ql && s.toLowerCase().includes(ql);
return hit
? highlightMatch(s, q, '#c090e0')
: `<span style="color:#9a8aaa">${escapeHtml(s)}</span>`;
}).join('<span style="color:#555">, </span>');
}
function renderMusclesSectionsInline(ex, q){
const mus = renderMusclesColoredInline(ex, q);
const sec = renderSectionsInline(ex, q);
if(!mus && !sec) return '';
return mus + (mus && sec ? '<span style="color:#555"> · </span>' : '') + sec;
}
function renderFatigueWarningHtml(exId, logKey){
const info = getExerciseFatigueInfo(exId);
if(!info || info.severity === 'red') return '';
if(info.severity === 'orange'){
return `<div style="margin:4px 0 6px;padding:8px 10px;border:1px solid #8a5a2e;border-radius:8px;background:#2a1f14;color:#e8a860;font-size:11.5px;line-height:1.5">
🟠 ${bwText('Мышцы ещё не восстановились — лучше отдохнуть.','Muscles are not recovered yet — better rest.')}
<div><button class="mini-btn" style="margin-top:7px;padding:4px 11px;font-size:11px;background:#3a2a18;border-color:#8a5a2e;color:#e8a860" onclick="event.stopPropagation();cancelExerciseFatigue('${logKey}')">${bwText('Отменить упражнение','Cancel exercise')}</button></div>
</div>`;
}
const text = info.reason === 'allYellow'
? bwText('Все мышцы утомлены — сильная нагрузка им сейчас не нужна.','All muscles are tired — they do not need heavy load now.')
: bwText('Часть мышц утомлена — снизь нагрузку.','Some muscles are tired — reduce the load.');
return `<div style="margin:4px 0 6px;padding:7px 10px;border:1px solid #6d5c33;border-radius:8px;background:#26221a;color:#e8c44d;font-size:11.5px;line-height:1.5">🟡 ${text}</div>`;
}
function cancelExerciseFatigue(logKey){
const name = getExerciseName(logBaseId(logKey));
if(!confirm(bwText(`Отменить «${name}» сегодня?`,`Cancel "${name}" for today?`))) return;
const d = fmt(currentDate), logs = store.logs;
logs[d] = logs[d] || {};
logs[d][logKey] = logs[d][logKey] || {};
logs[d][logKey]._skipped = { reason: bwText('Отдых: мышцы не восстановились','Rest: muscles not recovered') };
if(logs[d][logKey].done) delete logs[d][logKey].done;
store.logs = logs;
syncCreditsFromLogs();
render();
}
// Автоотмена: все мышцы упражнения красные. Только сегодня, только невыполненные,
// максимум один раз на упражнение в день (защита от повторной отмены после ↺).
function applyFatigueAutoCancel(plan, dateStr){
if(dateStr !== fmt(todayDate())) return false;
const logs = store.logs;
if(logs[dateStr] && logs[dateStr]._skip) return false;
let changed = false;
(plan.main || []).forEach(logKey => {
const day = logs[dateStr] || {};
const entry = day[logKey];
if(entry && (entry.done || entry._skipped)) return;
if(day._fatigueAutoCancelled && day._fatigueAutoCancelled[logKey]) return;
const exId = logBaseId(logKey);
const info = getExerciseFatigueInfo(exId);
if(!info || info.severity !== 'red') return;
const name = getExerciseName(exId);
logs[dateStr] = logs[dateStr] || {};
const d = logs[dateStr];
d[logKey] = d[logKey] || {};
d[logKey]._skipped = {
reason: bwText(`«${name}» отменено в связи с перетреном`, `"${name}" cancelled due to overtraining`),
auto: 'fatigue'
};
d._fatigueAutoCancelled = d._fatigueAutoCancelled || {};
d._fatigueAutoCancelled[logKey] = true;
changed = true;
});
if(changed){
store.logs = logs;
syncCreditsFromLogs();
}
return changed;
}

/* ---------- Training view ---------- */
function renderExercise(logKey, log, depth = 0){
const exId = logBaseId(logKey);
const ex = EX[exId];
if(!ex) return '';
const dateStr = fmt(currentDate);
const isSkipped = log && log._skipped;
const done = (log?.done && !isSkipped) ? 'done' : '';
const checked = (log?.done && !isSkipped) ? 'checked' : '';
const last = getLastEntryBefore(exId, dateStr);
const best = getBestEntryBefore(exId, dateStr);
const musclesHtml = renderExerciseMusclesHtml(ex);
const fatigueHtml = (isSkipped || log?.done) ? '' : renderFatigueWarningHtml(exId, logKey);
const markersHtml = renderMarkerChipsOnly(exId);
const indentStyle = depth > 0 ? `margin-left:${depth * 16}px;` : '';
const sets = (log && Number.isFinite(log._customSets) && log._customSets > 0) ? log._customSets : getExSets(exId, logKey, dateStr);
const skipBtn = isSkipped
? `<button class="mini-btn" style="padding:2px 7px;font-size:11px;background:#2a4a2a;border-color:#3a6a3a;color:#9f9" onclick="event.stopPropagation();unskipExerciseToday('${logKey}')" title="${t('train.return')}">↺</button>`
: `<button class="mini-btn" style="padding:2px 7px;font-size:11px;background:transparent;border-color:#444;color:#888" onclick="event.stopPropagation();skipExerciseToday('${logKey}')" title="${t('train.skipEx', {name: ex.name})}">⊘</button>`;
const head = `<div class="ex-head"> <input type="checkbox" ${checked} onchange="toggleDone('${logKey}',this.checked)"> <strong>${escapeHtml(getExerciseName(exId))}</strong> <span class="meta">${ex.app ? t('train.byApp') : sets+'×'+getTargetReps(exId,dateStr)}</span> ${skipBtn} </div>`;
if(isSkipped){
return `<div class="ex ex-cancelled" data-ex-id="${exId}" data-log-key="${logKey}" data-flip-key="log:${logKey}" style="${indentStyle}"> ${head} <div class="ex-last" style="color:#c66;margin-bottom:0">${t('train.skipped')} ${escapeHtml(log._skipped.reason)}</div> </div>`;
}
if(ex.app){
return `<div class="ex ${done}" data-ex-id="${exId}" data-log-key="${logKey}" data-flip-key="log:${logKey}" style="${indentStyle}"> ${head} ${markersHtml} <div class="ex-app"><span>${log?.done ? t('train.confirmDone') : t('train.checkApp')}</span></div> <div class="ex-last">${t('train.lastTimeApp')} ${last ? last.date : t('train.noData')}</div> ${musclesHtml} </div>`;
}
const logSets = log?.sets || [];
let rows = '';
const wMode = getWeightMode(exId);
const wLabel = weightLabel(wMode);
const wHintText = weightHint(wMode, exId);
const wHint = `<div class="ex-last" style="color:#7cc0e8;font-size:11px;line-height:1.35;margin-bottom:4px">${wHintText}</div>`;
for(let i=0;i<sets;i++){
const s = logSets[i] || {};
rows += `<div class="set-row"> <span class="set-num">${i+1}</span> <input class="set-weight-input" type="text" inputmode="decimal" placeholder="${wLabel}" value="${s.w||''}" oninput="onSetInput('${logKey}',${i},'w',this)"> <input class="set-reps-input" type="text" inputmode="numeric" placeholder="${t('plan.reps')}" value="${s.r||''}" oninput="onSetInput('${logKey}',${i},'r',this)"> </div>`;
}
const setsCtrl = `<div style="display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:12px;color:#888"> <button class="mini-btn" style="padding:1px 8px;font-size:14px;line-height:1;min-width:26px" onclick="changeSets('${logKey}',-1)" title="${t('train.lessSets')}">−</button> <span>${t('train.setsLabel')} <strong style="color:#e8e8e8">${sets}</strong></span> <button class="mini-btn" style="padding:1px 8px;font-size:14px;line-height:1;min-width:26px" onclick="changeSets('${logKey}',1)" title="${t('train.moreSets')}">+</button> </div>`;
const progressHtml = computeProgressHtml(exId, log, dateStr);
const prHtml = getPRBadgesHtml(exId, log, dateStr);
const steady = checkSteadyAllSets(exId, log, dateStr, logKey);
return `<div class="ex ${done}" data-ex-id="${exId}" data-log-key="${logKey}" data-flip-key="log:${logKey}" style="${indentStyle}"> ${head} ${markersHtml} <div class="ex-last">${t('train.lastTime')} ${formatSets(last)}</div> ${best ? `<div class="ex-last" style="color:#e4c77f">🏅 ${bwText('Лучший раз','Best')} (${best.date}): ${formatSets(best)}</div>` : ''} ${musclesHtml} ${fatigueHtml} ${wHint} <div data-progress>${progressHtml}</div> <div data-pr>${prHtml ? `<div class="pr-row">${prHtml}</div>` : ''}</div> <div data-steady>${steady ? `<div class="pr-row"><span class="pr-badge pr-max" title="${t('train.allSame')}">🎯 ${steady.count}×${steady.r}</span></div>` : ''}</div> ${setsCtrl} ${rows} </div>`;
}
function renderTabs(){
  const stripStyle = [
    'display:flex',
    'flex-wrap:nowrap',
    'justify-content:flex-start',
    'gap:6px',
    'width:100%',
    'max-width:100%',
    'box-sizing:border-box',
    'overflow-x:auto',
    'overflow-y:hidden',
    'white-space:nowrap',
    '-webkit-overflow-scrolling:touch',
    'overscroll-behavior-x:contain',
    'scrollbar-width:none',
    'scroll-behavior:auto',
    'touch-action:pan-x'
  ].join(';');

  const buttonStyle = [
    'flex:0 0 auto',
    'width:auto',
    'min-width:max-content',
    'white-space:nowrap',
    'touch-action:manipulation'
  ].join(';');

  return `<div class="tabs" id="main-tabs" style="${stripStyle}">
    <button style="${buttonStyle}" class="${view==='today'?'active':''}" onclick="setView('today')">${t('tab.today')}</button>
    <button style="${buttonStyle}" class="${view==='history'?'active':''}" onclick="setView('history')">${t('tab.history')}</button>
    <button style="${buttonStyle}" class="${view==='custom'?'active':''}" onclick="setView('custom')">${t('tab.custom')}</button>
    <button style="${buttonStyle}" class="${view==='search'?'active':''}" onclick="setView('search')">${t('tab.search')}</button>
    <button style="${buttonStyle}" class="${view==='stats'||view==='stats-ex'?'active':''}" onclick="setView('stats')">${t('tab.stats')}</button>
    <button style="${buttonStyle}" class="${view==='trainer'?'active':''}" onclick="setView('trainer')">${t('tab.trainer')}</button>
    <button style="${buttonStyle}" class="${view==='settings'?'active':''}" onclick="setView('settings')" title="${t('settings.title')}">${t('tab.settings')}</button>
  </div>`;
}

function renderBlockGroup(node, dayLog, depth = 0){
const doneCount = node.flatExercises.filter(id => dayLog[id] && dayLog[id].done && !dayLog[id]._skipped).length;
const allDone = node.exCount > 0 && doneCount === node.exCount;
const state = blockCollapseState[node.blockId];
const isCollapsed = state === 'expanded' ? false : (state === 'collapsed' ? true : allDone);
const indentStyle = depth > 0 ? `margin-left:${depth * 16}px;` : '';
const headerStyle = indentStyle + (allDone ? 'opacity:0.55;' : '');
const manualOrder = dayLog._shuffledBlocks && dayLog._shuffledBlocks[node.blockId];
const isShuffled = Array.isArray(manualOrder);
const shuffleBtn = `<button class="mini-btn" style="padding:2px 6px;font-size:10px;background:transparent;border-color:#444;color:#888" onclick="event.stopPropagation();shuffleBlockToday('${node.blockId}')" title="${planText('Перемешать упражнения','Shuffle exercises')}">🔀</button>`;
const restoreBtn = `<button class="mini-btn" style="padding:2px 6px;font-size:10px;background:transparent;border-color:#444;color:${isShuffled ? '#e8c44d' : '#555'};opacity:${isShuffled ? 1 : .4}" ${isShuffled ? '' : 'disabled'} onclick="event.stopPropagation();unshuffleBlockToday('${node.blockId}')" title="${planText('Вернуть исходный порядок','Restore original order')}">↺</button>`;
const skipBtn = `<button class="mini-btn" style="padding:2px 6px;font-size:10px;background:transparent;border-color:#444;color:#888" onclick="event.stopPropagation();skipBlockToday('${node.blockId}')" title="${t('train.skipBlockToday')}">⊘</button>`;
let html = `<div class="block-header" onclick="toggleBlockCollapse('${node.blockId}', ${isCollapsed})" style="${headerStyle}">
<span class="blk-toggle">${isCollapsed ? '▸' : '▾'}</span>
<span class="blk-icon">📦</span>
${escapeHtml(node.name)}${node.shuffle ? ' <span style="font-size:10px" title="' + planText('Автоперемешивание включено','Auto-shuffle on') + '">🔀</span>' : ''}
<span style="margin-left:auto;display:flex;align-items:center;gap:6px">
${shuffleBtn}${restoreBtn}${skipBtn}
<span class="blk-count">${doneCount}/${node.exCount}${allDone ? ' ✓' : ''}</span>
</span>
</div>`;
let bodyHtml = '';
if(!isCollapsed){
const isChildDone = (item) => {
if (item.type === 'exercise') {
const lg = dayLog[item.logKey];
return !!(lg && lg.done && !lg._skipped);
}
if (item.type === 'block') {
const cn = item.node;
if (!cn || cn.exCount === 0) return false;
return cn.flatExercises.every(id => dayLog[id] && dayLog[id].done && !dayLog[id]._skipped);
}
return false;
};
// Порядок: ручное 🔀 → автоперемешивание дня → порядок плана (↺ = 'original')
let orderedItems = node.items.slice();
let order = null;
if(isShuffled && manualOrder.length){
order = manualOrder;
} else if(node.shuffle && manualOrder !== 'original'){
order = seededShuffleTokens(node.items.map(blockItemToken), fmt(currentDate) + '|' + node.blockId);
}
if(order){
const byToken = new Map(orderedItems.map(it => [blockItemToken(it), it]));
const res = [];
order.forEach(tk => {
const it = byToken.get(tk);
if(it){ res.push(it); byToken.delete(tk); }
});
byToken.forEach(it => res.push(it)); // новые элементы плана — в конец
orderedItems = res;
}
const normalItems = [];
const doneItems = [];
orderedItems.forEach(item => {
if (isChildDone(item)) doneItems.push(item);
else normalItems.push(item);
});
normalItems.concat(doneItems).forEach(item => {
if (item.type === 'exercise') {
bodyHtml += renderExercise(item.logKey, dayLog[item.logKey], depth + 1);
} else if (item.type === 'block') {
bodyHtml += renderBlockGroup(item.node, dayLog, depth + 1);
}
});
}
const justOpened = __blkJustOpened === node.blockId;
if(justOpened) __blkJustOpened = null;
const body = bodyHtml
? `<div class="blk-body${justOpened ? ' blk-open' : ''}">${bodyHtml}</div>`
: '';
return `<div data-flip-key="blk:${node.blockId}">${html}${body}</div>`;
}

/* =========================================================
   FORTUNE WHEEL — случайный выбор упражнений
   ========================================================= */

function fortuneText(key) {
  return t('fortune.' + key);
}

// Безопасное кодирование значений для onclick
function fortuneEncode(value) {
  return encodeURIComponent(String(value)).replace(/'/g, '%27');
}

// Переводы частей тела
function fortuneBodyPartName(id) {
  return t('fortune.part.' + id);
}


// Состояние окна
let fortuneState = null;


// Проверяем, не было ли упражнение уже добавлено
// в дополнительные упражнения на выбранную дату
function fortuneAlreadyAddedToday(id) {
  const dayLog = store.logs[fmt(currentDate)] || {};

  return Object.entries(dayLog).some(([key, value]) =>
    !key.startsWith('_') &&
    value &&
    value.adHoc &&
    logBaseId(key) === id
  );
}


// Проверяем соответствие упражнения выбранным признакам
function fortuneMatchesFilters(id, ex) {
  const parts = fortuneState.parts;
  const muscles = fortuneState.muscles;
  const markers = fortuneState.markers;

  const exerciseMuscles = getMusclesFromEx(ex).map(m => m.id);
  // Усталость
if (fortuneState.fatigue.size > 0) {
if (!fortuneState.fatigue.has(fortuneFatigueLevelOf(id))) return false;
}

  // Части тела
  if (parts.size > 0) {
    const matchesPart = exerciseMuscles.some(mid =>
      parts.has(MUSCLE_SECTION[mid]?.id)
    );

    if (!matchesPart) return false;
  }

  // Конкретные мышцы
  if (muscles.size > 0) {
    const matchesMuscle = exerciseMuscles.some(mid =>
      muscles.has(mid)
    );

    if (!matchesMuscle) return false;
  }

  // Маркеры
  if (markers.size > 0) {
    const exerciseMarkers = getExerciseMarkers(id);

    const matchesMarker = exerciseMarkers.some(marker =>
      markers.has(marker)
    );

    if (!matchesMarker) return false;
  }

  return true;
}


// Получаем итоговый пул
// Ручной выбор + автоматически найденные упражнения
function getFortunePoolEntries() {
if (!fortuneState) return [];
const hasFilters =
fortuneState.parts.size > 0 ||
fortuneState.muscles.size > 0 ||
fortuneState.markers.size > 0 ||
fortuneState.fatigue.size > 0;
const allByDefault = fortuneState.mode !== 'manual' && !hasFilters;
return sortedExerciseEntries().filter(([id, ex]) => {
if (!ex) return false;
if (fortuneAlreadyAddedToday(id)) return false;
if (fortuneState.excluded.has(id)) return false;
if (allByDefault) return true;
const manuallySelected = fortuneState.manualIds.has(id);
const matchedByFilters =
hasFilters && fortuneMatchesFilters(id, ex);
return manuallySelected || matchedByFilters;
});
}


// Открытие окна
function openFortunePicker() {
  fortuneState = {
    count: 1,
    allowRepeats: false,

    mode: 'manual',
    search: '',

    manualIds: new Set(),
    parts: new Set(),
    muscles: new Set(),
    markers: new Set(),
    fatigue: new Set(),

    excluded: new Set(),

    results: null
  };

  const old = document.getElementById('fortune-modal');
  if (old) old.remove();

  document.body.insertAdjacentHTML('beforeend', `
    <div id="fortune-modal"
      onclick="if(event.target===this)closeFortunePicker()"
      style="
        position:fixed;
        inset:0;
        z-index:1005;
        display:flex;
        align-items:flex-end;
        justify-content:center;
        background:rgba(0,0,0,0.8);
      ">

      <div style="
        background:#1a1a1a;
        border:1px solid #444;
        border-radius:14px 14px 0 0;
        width:100%;
        max-width:650px;
        max-height:92vh;
        display:flex;
        flex-direction:column;
        padding-bottom:env(safe-area-inset-bottom);
        color:#ddd;
      ">

        <div style="
          padding:16px;
          display:flex;
          justify-content:space-between;
          align-items:center;
          border-bottom:1px solid #333;
        ">
          <strong style="font-size:17px">
            ${fortuneText('title')}
          </strong>

          <button onclick="closeFortunePicker()"
            style="
              background:transparent;
              border:none;
              color:#888;
              font-size:23px;
              cursor:pointer;
            ">×</button>
        </div>

        <div class="fortune-scroll-container" style="
  flex:1;
  overflow-y:auto;
  padding:14px 16px 20px;
">

          <div class="ex" style="margin:0 0 12px">

            <div style="font-size:13px;margin-bottom:8px">
              ${fortuneText('count')}
            </div>

            <input
              type="number"
              id="fortune-count"
              class="form-input"
              min="1"
              max="7"
              step="1"
              value="1"
              oninput="fortuneCountChanged(this.value)"
              style="max-width:100px"
            >

            <label id="fortune-repeat-row"
              style="
                display:none;
                align-items:center;
                gap:8px;
                margin-top:12px;
                font-size:13px;
                cursor:pointer;
              ">

              <input
                type="checkbox"
                id="fortune-repeat"
                onchange="fortuneRepeatChanged(this.checked)"
              >

              ${fortuneText('repeats')}

            </label>

          </div>

          <div id="fortune-source"></div>

          <div id="fortune-pool" style="margin-top:14px"></div>

          <div id="fortune-results"></div>

          <div id="fortune-actions" style="margin-top:14px"></div>

        </div>
      </div>
    </div>
  `);

  renderFortuneContent();
}


// Закрытие
function closeFortunePicker(){
if(fortuneState && fortuneState._spinTimer) clearInterval(fortuneState._spinTimer);
const modal = document.getElementById('fortune-modal');
fortuneState = null;
animateModalClose(modal);
}


// Переключение режима добавления в пул
function fortuneSetMode(mode) {
  if (!fortuneState) return;

  fortuneState.mode = mode;
  fortuneState.results = null;

  renderFortuneContent();
}


// Выбор упражнения вручную

function fortuneToggleManual(id, checked) {
  if (!fortuneState) return;

  const list = document.getElementById('fortune-manual-list');
  const outer = document.querySelector('#fortune-modal .fortune-scroll-container');

  // Запоминаем положение обоих контейнеров прокрутки
  const listScrollTop = list ? list.scrollTop : 0;
  const outerScrollTop = outer ? outer.scrollTop : 0;

  if (checked) {
    fortuneState.manualIds.add(id);
    fortuneState.excluded.delete(id);
  } else {
    fortuneState.manualIds.delete(id);
  }

  fortuneState.results = null;

  // Обновляем только выбранную строку
  if (list) {
    const row = Array.from(list.querySelectorAll('[data-fortune-id]'))
      .find(el => el.dataset.fortuneId === id);

    if (row) {
      const selected = checked;

      row.style.background = selected ? '#1a3a1a' : '#141414';
      row.style.borderColor = selected ? '#4a7a4a' : '#262626';
      row.style.color = selected ? '#9f9' : '#ddd';

      const mark = row.querySelector('.check-mark');
      if (mark) mark.style.display = selected ? 'inline' : 'none';
    }
  }

  const pool = document.getElementById('fortune-pool');
  if (pool) pool.innerHTML = renderFortunePool();

  fortuneUpdateOutput();

  // Восстанавливаем прокрутку после обновления остальных блоков
  requestAnimationFrame(() => {
    if (list) list.scrollTop = listScrollTop;
    if (outer) outer.scrollTop = outerScrollTop;

    requestAnimationFrame(() => {
      if (list) list.scrollTop = listScrollTop;
      if (outer) outer.scrollTop = outerScrollTop;
    });
  });
}



// Выбор фильтра
function fortuneToggleFilter(type, value, checked) {
  if (!fortuneState) return;

  // Запоминаем положение прокрутки списка мышц
  const musclesScroll = document.getElementById('fortune-muscles-scroll');
  const savedMusclesScroll = musclesScroll
    ? musclesScroll.scrollTop
    : 0;

  // Запоминаем положение основного содержимого окна
  const modalContent = document.querySelector('#fortune-modal > div > div');
  const savedModalScroll = modalContent
    ? modalContent.scrollTop
    : 0;

  const set = fortuneState[type];
  if (!set) return;

  if (checked) set.add(value);
  else set.delete(value);

  fortuneState.excluded.clear();
  fortuneState.results = null;

  renderFortuneContent();

  // Возвращаем прокрутку после обновления содержимого
  requestAnimationFrame(() => {
    const newMusclesScroll = document.getElementById('fortune-muscles-scroll');
    if (newMusclesScroll) {
      newMusclesScroll.scrollTop = savedMusclesScroll;
    }

    const newModalContent = document.querySelector('#fortune-modal > div > div');
    if (newModalContent) {
      newModalContent.scrollTop = savedModalScroll;
    }
  });
}


// Очистить все фильтры
function fortuneClearFilters() {
  if (!fortuneState) return;

  fortuneState.parts.clear();
  fortuneState.muscles.clear();
  fortuneState.markers.clear();
  fortuneState.fatigue.clear();
  fortuneState.excluded.clear();

  fortuneState.results = null;

  renderFortuneContent();
}


// Удалить упражнение из пула
function fortuneRemoveFromPool(id) {
  if (!fortuneState) return;

  fortuneState.manualIds.delete(id);
  fortuneState.excluded.add(id);
  fortuneState.results = null;

  renderFortuneContent();
}


// Поиск в ручном списке
function fortuneSearchChanged(value) {
  if (!fortuneState) return;

  fortuneState.search = value;

  const list = document.getElementById('fortune-manual-list');

  if (list) {
    list.innerHTML = renderFortuneManualList();
  }
}


// Ручной список упражнений
function renderFortuneManualList() {
  if (!fortuneState) return '';

  const q = fortuneState.search.toLowerCase().trim();

  const matches = sortedExerciseEntries().filter(([id, ex]) => {
if (!ex || fortuneAlreadyAddedToday(id)) return false;
return matchExercise(id, ex, q).ok;
});

  if (!matches.length) {
    return `
      <div style="padding:14px;color:#777;text-align:center">
        ${fortuneText('notFound')}
      </div>
    `;
  }

  return matches.map(([id, ex]) => {
    const checked = fortuneState.manualIds.has(id);
    const encoded = fortuneEncode(id);

    const name = getExerciseName(id) || ex.name || id;
     const musclesInline = renderMusclesSectionsInline(ex, q);

    return `
      <label style="
        display:flex;
        gap:10px;
        align-items:flex-start;
        padding:10px;
        margin-bottom:5px;
        background:#141414;
        border:1px solid ${checked ? '#4a8a4a' : '#303030'};
        border-radius:7px;
        cursor:pointer;
      ">

        <input
          type="checkbox"
          ${checked ? 'checked' : ''}
          onchange="fortuneToggleManual(decodeURIComponent('${encoded}'),this.checked)"
          style="margin-top:3px"
        >

        <span style="flex:1;font-size:13px">
          ${fortuneFatigueDot(id)}${escapeHtml(name)}

                 ${musclesInline ? `
         <span style="display:block;font-size:11px;margin-top:3px">
           ${musclesInline}
         </span>
       ` : ''}
        </span>

      </label>
    `;
  }).join('');
}

// Уровень усталости упражнения = самая уставшая его мышца (0..3)
function fortuneFatigueLevelOf(exId){
const ex = EX[exId];
if(!ex) return 0;
const loads = getFatigueLoads();
let max = 0;
getMusclesFromEx(ex).forEach(({ id }) => {
const lvl = muscleFatigueLevel(loads[id] || 0);
if(lvl > max) max = lvl;
});
return max;
}
function fortuneFatigueDot(exId){
const lvl = fortuneFatigueLevelOf(exId);
if(!lvl) return '';
const colors = { 1:'#e8c44d', 2:'#e8a860', 3:'#e85a5a' };
const titles = {
1: bwText('Лёгкая усталость','Light fatigue'),
2: bwText('Сильная усталость','High fatigue'),
3: bwText('Перетрен','Overtrained')
};
return `<span title="${titles[lvl]}" style="color:${colors[lvl]};margin-right:5px">●</span>`;
}
// Блок выбора усталости — часть панели «Фильтры»
function renderFortuneFatigueCards(){
const defs = [
{ lvl:0, color:'#6ab06a', bd:'#3a6a3a', bg:'#162416', title:bwText('🟢 Свежие','🟢 Fresh'), hint:bwText('мышцы восстановлены — можно грузить','recovered — ready for load') },
{ lvl:1, color:'#e8c44d', bd:'#6d5c33', bg:'#26221a', title:bwText('🟡 Лёгкая усталость','🟡 Light fatigue'), hint:bwText('лучше лёгкая работа','keep it light') },
{ lvl:2, color:'#e8a860', bd:'#8a5a2e', bg:'#2a1f14', title:bwText('🟠 Сильная усталость','🟠 High fatigue'), hint:bwText('желателен отдых','rest preferred') },
{ lvl:3, color:'#e85a5a', bd:'#7a3030', bg:'#2a1616', title:bwText('🔴 Перетрен','🔴 Overtrained'), hint:bwText('тренировать не стоит','do not train') }
];
const counts = [0,0,0,0];
sortedExerciseEntries().forEach(([id, ex]) => {
if(!ex || fortuneAlreadyAddedToday(id)) return;
counts[fortuneFatigueLevelOf(id)]++;
});
const cards = defs.map(d => {
const on = fortuneState.fatigue.has(d.lvl);
return `
<label style="display:flex;align-items:center;gap:9px;padding:9px 11px;margin-bottom:6px;border-radius:8px;cursor:pointer;border:1px solid ${on ? d.bd : '#303030'};background:${on ? d.bg : '#141414'}">
<input type="checkbox" ${on ? 'checked' : ''} onchange="fortuneToggleFilter('fatigue',${d.lvl},this.checked)">
<span style="flex:1;min-width:0">
<strong style="display:block;font-size:13px;color:${on ? d.color : '#ddd'}">${d.title}</strong>
<span style="display:block;font-size:11px;color:#888;margin-top:2px">${d.hint}</span>
</span>
<span style="font-size:12px;font-weight:700;color:${d.color}">${counts[d.lvl]}</span>
</label>`;
}).join('');
return `
<div class="ex" style="margin:10px 0">
<strong>${bwText('Усталость мышц','Muscle fatigue')}</strong>
<div style="font-size:11px;color:#888;line-height:1.5;margin:6px 0 10px">
${bwText('Уровень упражнения — по самой уставшей его мышце.','Exercise level = its most fatigued muscle.')}
</div>
${cards}
</div>`;
}

// Фильтры по частям тела, мышцам и маркерам
function renderFortuneFilters() {
if (!fortuneState) return '';
const hasAny =
fortuneState.parts.size > 0 ||
fortuneState.muscles.size > 0 ||
fortuneState.markers.size > 0 ||
fortuneState.fatigue.size > 0;
const defaultNote = hasAny ? '' : `
<div style="font-size:11.5px;color:#9fd89f;line-height:1.5;margin:0 0 10px;padding:8px 10px;border:1px solid #3a6a3a;border-radius:8px;background:#162414">
${bwText('Ничего не выбрано — в пул попадают все упражнения.','Nothing selected — every exercise goes into the pool.')}
</div>`;
const partsHtml = MUSCLES.map(cat => {
const checked = fortuneState.parts.has(cat.id);
return `
  <label style="display:flex;gap:8px;padding:5px;font-size:13px">
    <input
      type="checkbox"
      ${checked ? 'checked' : ''}
      onchange="fortuneToggleFilter('parts','${cat.id}',this.checked)"
    >
    ${fortuneBodyPartName(cat.id)}
  </label>
`;
}).join('');
const musclesHtml = MUSCLES.map(cat => `
<div style="margin-bottom:12px">
<strong style="font-size:12px;color:#999">
${fortuneBodyPartName(cat.id)}
</strong>
  <div style="
     display:grid;
     grid-template-columns:repeat(auto-fit,minmax(175px,1fr));
     gap:3px 8px;
     margin-top:5px;
   ">
     ${cat.groups.map(g => `
       <label style="display:flex;gap:7px;padding:4px;font-size:12px">
         <input
           type="checkbox"
           ${fortuneState.muscles.has(g.id) ? 'checked' : ''}
           onchange="fortuneToggleFilter('muscles','${g.id}',this.checked)"
         >
         ${escapeHtml(getMuscleName(g.id))}
       </label>
     `).join('')}
   </div>
 </div>
`).join('');
const allMarkers = getAllUsedMarkers();
const markersHtml = allMarkers.length
? allMarkers.map(marker => {
const encoded = fortuneEncode(marker);
const checked = fortuneState.markers.has(marker);
    return `
       <label style="
         display:inline-flex;
         align-items:center;
         gap:6px;
         background:#222;
         border:1px solid #383838;
         border-radius:6px;
         padding:6px 9px;
         margin:3px;
         font-size:12px;
       ">
         <input
           type="checkbox"
           ${checked ? 'checked' : ''}
           onchange="fortuneToggleFilter('markers',decodeURIComponent('${encoded}'),this.checked)"
         >
         ${escapeHtml(getMarkerName(marker))}
       </label>
     `;
   }).join('')
 : `<div style="color:#777;font-size:12px">—</div>`;
return `
${defaultNote}
${renderFortuneFatigueCards()}
<div class="ex" style="margin:10px 0">
  <div style="display:flex;justify-content:space-between;align-items:center">
    <strong>${fortuneText('bodyParts')}</strong>
  </div>
  <div style="
    display:grid;
    grid-template-columns:repeat(auto-fit,minmax(130px,1fr));
    gap:2px;
    margin-top:8px;
  ">
    ${partsHtml}
  </div>
</div>
<div class="ex" style="margin:10px 0">
  <strong>${fortuneText('muscles')}</strong>
  <div
id="fortune-muscles-scroll"
style="max-height:240px;overflow-y:auto;margin-top:10px"
>
${musclesHtml}
</div>
</div>
<div class="ex" style="margin:10px 0">
  <strong>${fortuneText('markers')}</strong>
  <div style="display:flex;flex-wrap:wrap;margin-top:8px">
    ${markersHtml}
  </div>
</div>
<div style="font-size:11px;color:#888;line-height:1.5;margin-top:8px">
  ${fortuneText('filterHint')}
</div>
<button class="mini-btn"
  style="margin-top:10px"
  onclick="fortuneClearFilters()">
  ${fortuneText('clearFilters')}
</button>
`;
}


// Отображение выбранного источника
function renderFortuneSource() {
if (!fortuneState) return '';
const mode = fortuneState.mode;
const btn = (m, label) => `
<button class="mini-btn"
style="flex:1;min-width:0;background:${mode === m ? '#2a5a2a' : '#252525'};border-color:${mode === m ? '#4a8a4a' : '#444'}"
onclick="fortuneSetMode('${m}')">${label}</button>`;
const body = mode === 'manual' ? `
<div class="ex" style="margin:0 0 8px">
<strong>${fortuneText('available')}</strong>
<input type="text" class="form-input" value="${escapeHtml(fortuneState.search)}" placeholder="${fortuneText('search')}" oninput="fortuneSearchChanged(this.value)" style="margin-top:10px">
<div id="fortune-manual-list" style="max-height:260px;overflow-y:auto;margin-top:10px">
${renderFortuneManualList()}
</div>
</div>` : renderFortuneFilters();
return `
<div style="display:flex;gap:8px;margin-bottom:10px">
${btn('manual', fortuneText('manual'))}
${btn('filters', fortuneText('filters'))}
</div>
${body}`;
}


// Содержимое пула
function renderFortunePool() {
  const entries = getFortunePoolEntries();

  return `
    <div class="ex" style="margin:0">

      <div style="display:flex;align-items:center;justify-content:space-between">
        <strong>${fortuneText('pool')}</strong>
        <span style="color:#6ab06a;font-size:13px;font-weight:bold">
          ${entries.length}
        </span>
      </div>

      ${entries.length ? `
        <div style="max-height:190px;overflow-y:auto;margin-top:10px">

          ${entries.map(([id, ex]) => {
            const encoded = fortuneEncode(id);

            return `
              <div style="
                display:flex;
                align-items:center;
                gap:8px;
                padding:7px 0;
                border-bottom:1px solid #292929;
                font-size:12px;
              ">
                <span style="flex:1">
                  ${fortuneFatigueDot(id)}${escapeHtml(getExerciseName(id) || ex.name || id)}
                </span>

                <button
                  class="mini-btn"
                  style="padding:3px 7px;font-size:10px"
                  onclick="fortuneRemoveFromPool(decodeURIComponent('${encoded}'))">
                  ×
                </button>
              </div>
            `;
          }).join('')}

        </div>
      ` : `
        <div style="padding:12px 0;color:#777;font-size:12px">
          ${fortuneText('emptyPool')}
        </div>
      `}

    </div>
  `;
}


// Отображение результатов розыгрыша
function renderFortuneResults() {
  if (!fortuneState || !fortuneState.results) return '';

  return `
    <div class="ex" style="
      margin:12px 0 0;
      border:1px solid #4a7a4a;
      background:#1a2a1a;
    ">

      <strong style="color:#9f9">
        🎉 ${fortuneText('result')}
      </strong>

      <div style="margin-top:10px">

        ${fortuneState.results.map((id, i) => `
          <div class="fortune-result-row" style="animation-delay:${i * 70}ms;
            display:flex;
            gap:10px;
            padding:8px 0;
            border-bottom:1px solid #354535;
            font-size:13px;
          ">
            <span style="color:#8a8;font-weight:bold">${i + 1}.</span>
            <span>
              ${escapeHtml(getExerciseName(id) || EX[id]?.name || id)}
            </span>
          </div>
        `).join('')}

      </div>

      <button
        class="mini-btn"
        style="
          width:100%;
          margin-top:12px;
          padding:11px;
          background:#2a5a2a;
          border-color:#4a8a4a;
          color:#9f9;
        "
        onclick="fortuneAddResults()">
        ${fortuneText('addResult')}
      </button>

    </div>
  `;
}


// Кнопка розыгрыша и проверки
function renderFortuneActions() {
  const pool = getFortunePoolEntries();

  const enough = fortuneState.allowRepeats ||
    fortuneState.count <= pool.length;

  const canSpin = pool.length > 0 && enough;

  let message = '';

  if (!pool.length) {
    message = fortuneText('emptyPool');
  } else if (!enough) {
    message = fortuneText('notEnough');
  }

  return `
    ${message ? `
      <div style="
        color:#e8a860;
        font-size:12px;
        line-height:1.5;
        margin-bottom:10px;
      ">
        ${message}
      </div>
    ` : ''}

    <button
      class="mini-btn"
      ${canSpin ? '' : 'disabled'}
      style="
        width:100%;
        padding:13px;
        font-size:15px;
        background:${canSpin ? '#49351f' : '#292929'};
        border-color:${canSpin ? '#87602f' : '#444'};
        color:${canSpin ? '#f0c879' : '#777'};
        opacity:${canSpin ? '1' : '0.5'};
      "
      onclick="fortuneSpin()">
      🎰 ${fortuneState.results
        ? fortuneText('spinAgain')
        : fortuneText('spin')}
    </button>
  `;
}


// Обновление содержимого окна
function renderFortuneContent() {
  if (!fortuneState) return;

  const source = document.getElementById('fortune-source');
  const pool = document.getElementById('fortune-pool');

  if (!source || !pool) return;

  source.innerHTML = renderFortuneSource();
  pool.innerHTML = renderFortunePool();

  const repeatRow = document.getElementById('fortune-repeat-row');
  const repeatCheckbox = document.getElementById('fortune-repeat');

  if (repeatRow) {
    repeatRow.style.display =
      fortuneState.count > 1 ? 'flex' : 'none';
  }

  if (repeatCheckbox) {
    repeatCheckbox.checked = fortuneState.allowRepeats;
  }

  fortuneUpdateOutput();
}


// Обновляем результат и кнопку
function fortuneUpdateOutput() {
  if (!fortuneState) return;

  const result = document.getElementById('fortune-results');
  const actions = document.getElementById('fortune-actions');

  if (result) {
    result.innerHTML = renderFortuneResults();
  }

  if (actions) {
    actions.innerHTML = renderFortuneActions();
  }
}


// Изменение количества результатов
function fortuneCountChanged(value) {
  if (!fortuneState) return;

  const count = Math.max(
    1,
    Math.min(7, parseInt(value, 10) || 1)
  );

  fortuneState.count = count;

  if (count === 1) {
    fortuneState.allowRepeats = false;
  }

  const input = document.getElementById('fortune-count');

  if (input && input.value !== String(count)) {
    input.value = count;
  }

  fortuneState.results = null;

  const repeatRow = document.getElementById('fortune-repeat-row');

  if (repeatRow) {
    repeatRow.style.display = count > 1 ? 'flex' : 'none';
  }

  const repeatCheckbox = document.getElementById('fortune-repeat');

  if (repeatCheckbox) {
    repeatCheckbox.checked = fortuneState.allowRepeats;
  }

  fortuneUpdateOutput();
}


// Разрешение повторений
function fortuneRepeatChanged(checked) {
  if (!fortuneState) return;

  fortuneState.allowRepeats =
    fortuneState.count > 1 && checked;

  fortuneState.results = null;

  fortuneUpdateOutput();
}


// Случайный выбор
function fortuneSpin(){
if(!fortuneState) return;
const entries = getFortunePoolEntries();
const pool = entries.map(([id]) => id);
const count = fortuneState.count;
if(!pool.length) return;
if(!fortuneState.allowRepeats && count > pool.length){ fortuneUpdateOutput(); return; }
if(fortuneState._spinTimer){ clearInterval(fortuneState._spinTimer); fortuneState._spinTimer = null; }

const results = [];
if(fortuneState.allowRepeats){
for(let i = 0; i < count; i++) results.push(pool[Math.floor(Math.random() * pool.length)]);
} else {
const shuffled = [...pool];
for(let i = shuffled.length - 1; i > 0; i--){
const j = Math.floor(Math.random() * (i + 1));
[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}
results.push(...shuffled.slice(0, count));
}

const out = document.getElementById('fortune-results');
const actions = document.getElementById('fortune-actions');
if(__smReduce() || !out){ fortuneState.results = results; fortuneUpdateOutput(); return; }

fortuneState.results = null;
if(actions) actions.innerHTML = `<button class="mini-btn" disabled style="width:100%;padding:13px;opacity:.6">🎰 …</button>`;
let ticks = 0;
const timer = setInterval(() => {
if(!fortuneState || fortuneState._spinTimer !== timer){ clearInterval(timer); return; }
ticks++;
const preview = Array.from({length: count}, () => pool[Math.floor(Math.random() * pool.length)]);
out.innerHTML = `<div class="ex" style="margin:12px 0 0;border:1px solid #4a7a4a;background:#1a2a1a">
<strong style="color:#9f9">🎰 ${fortuneText('result')}</strong>
<div style="margin-top:10px">${preview.map((id, i) => `
<div class="fortune-preview-row" style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #354535;font-size:13px;opacity:.75">
<span style="color:#8a8;font-weight:bold">${i + 1}.</span>
<span>${escapeHtml(getExerciseName(id) || EX[id]?.name || id)}</span>
</div>`).join('')}</div></div>`;
if(ticks >= 10){
clearInterval(timer);
fortuneState._spinTimer = null;
fortuneState.results = results;
fortuneUpdateOutput();
}
}, 70);
fortuneState._spinTimer = timer;
}


// Добавление результатов в тренировку
function fortuneAddResults() {
  if (!fortuneState || !fortuneState.results?.length) return;

  const ids = [...fortuneState.results];

  const dateStr = fmt(currentDate);
  const logs = store.logs;

  logs[dateStr] = logs[dateStr] || {};

  ids.forEach(id => {
    if (!EX[id]) return;

    let n = 1;
    let key;

    do {
      key = id + '*' + n;
      n++;
    } while (logs[dateStr][key]);

    logs[dateStr][key] = {
      adHoc: true
    };
  });

  store.logs = logs;

  closeFortunePicker();
  render();
}


function openAdHocPicker() {
  let modal = document.getElementById('adhoc-modal');
  if (!modal) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="adhoc-modal" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:1000;align-items:flex-end;justify-content:center" onclick="if(event.target===this)closeAdHocPicker()">
        <div style="background:#1a1a1a;border:1px solid #333;border-radius:12px 12px 0 0;width:100%;max-width:600px;max-height:85vh;display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom)">
          <div style="padding:16px 16px 8px;display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:15px">${t('train.addTodayTitle')}</strong>
            <button onclick="closeAdHocPicker()" style="background:transparent;border:none;color:#888;font-size:22px;cursor:pointer;line-height:1">×</button>
          </div>
          <div style="padding:0 16px 8px">

  <button
    class="mini-btn"
    onclick="openFortunePicker()"
    style="
      width:100%;
      padding:11px;
      margin-bottom:10px;
      background:#3b2b18;
      border:1px solid #8a642e;
      color:#f5c875;
      font-size:14px;
    ">
    ${fortuneText('button')}
  </button>

  <input
    type="text"
    id="adhoc-search"
    class="form-input"
    placeholder="${t('train.searchEx')}"
    oninput="renderAdHocList()"
    style="margin-bottom:8px"
  >

</div>
          <div id="adhoc-list" style="flex:1;overflow-y:auto;padding:0 16px 16px"></div>
        </div>
      </div>
    `);
    modal = document.getElementById('adhoc-modal');
  }
  modal.style.display = 'flex';
  restartModalAnim(modal);
  document.getElementById('adhoc-search').value = '';
  renderAdHocList();
}

function closeAdHocPicker(){
const modal = document.getElementById('adhoc-modal');
if(!modal) return;
if(__smReduce()){ modal.style.display = 'none'; return; }
modal.classList.add('modal-closing');
setTimeout(() => { modal.style.display = 'none'; modal.classList.remove('modal-closing'); }, 180);
}


function renderAdHocList() {
  const input = document.getElementById('adhoc-search');
  const list = document.getElementById('adhoc-list');

  if (!input || !list) return;

  const q = input.value.trim();
  const dateStr = fmt(currentDate);
  const dayLog = store.logs[dateStr] || {};

  const matches = sortedExerciseEntries().filter(([id, ex]) => {
    const alreadyAdHoc = Object.entries(dayLog).some(([k, v]) =>
      !k.startsWith('_') &&
      v &&
      v.adHoc &&
      logBaseId(k) === id
    );

    if (alreadyAdHoc) return false;

    return matchExercise(id, ex, q).ok;
  });

  if (!matches.length) {
    list.innerHTML = `
      <div style="padding:14px;color:#666;text-align:center">
        ${t('search.notFound')}
      </div>
    `;
    return;
  }

  list.innerHTML = matches.map(([id, ex]) => {
    const match = matchExercise(id, ex, q);
    const name = getExerciseName(id);
    const info = match.info;

    const nameHtml = match.byName
      ? highlightMatch(name, q, '#f0c860')
      : escapeHtml(name);

     const muscleHtml = renderMusclesColoredInline(ex, q);

    const sectionHtml = info.sectionNames.map(s => {
      return match.bySection
        ? highlightMatch(s, q, '#c090e0')
        : escapeHtml(s);
    }).join(', ');

    let details = '';

    if (muscleHtml || sectionHtml) {
      details += `
        <div style="font-size:10.5px;color:#777;margin-top:3px;line-height:1.4">
          ${muscleHtml}
          ${muscleHtml && sectionHtml ? ' · ' : ''}
          ${sectionHtml}
        </div>
      `;
    }

    if (info.markers.length) {
      details += `
        <div style="margin-top:3px">
          ${markersChipsHtml(info.markers, q)}
        </div>
      `;
    }

    return `
      <div
        onclick="addAdHocExercise('${id}')"
        style="
          padding:9px 11px;
          background:#141414;
          border:1px solid #262626;
          border-radius:6px;
          margin-bottom:5px;
          cursor:pointer;
          font-size:13px;
          color:#ddd;
        "
      >
        <div>${nameHtml}</div>
        ${details}
      </div>
    `;
  }).join('');
}


function addAdHocExercise(id) {
  const dateStr = fmt(currentDate);
  const logs = store.logs;
  logs[dateStr] = logs[dateStr] || {};
  let n = 1, key;
  do { key = id + '*' + n; n++; } while (logs[dateStr][key]);
  logs[dateStr][key] = { adHoc: true };
  store.logs = logs;
  closeAdHocPicker();
  render();
}

function removeAdHocExercise(logKey){
  const exName = getExerciseName(logBaseId(logKey));
  if(!confirm(t('train.removeFromToday', {name: exName}))) return;
  const dateStr = fmt(currentDate);
  const logs = store.logs;
  if (logs[dateStr] && logs[dateStr][logKey]) {
    delete logs[dateStr][logKey];
    if (!Object.keys(logs[dateStr]).length) delete logs[dateStr];
    store.logs = logs;
  }
  syncCreditsFromLogs();
  render();
}

function renderAdHocExercise(logKey, log) {
    return `<div style="position:relative; border:1px dashed #4a7a4a; border-radius:8px; padding:2px; margin-bottom:8px; background:#1a2a1a">
    <div style="position:absolute;top:6px;right:6px;z-index:10">
    <button class="del-btn" style="font-size:16px;padding:4px" onclick="removeAdHocExercise('${logKey}')" title="${t('train.removeFromTodayAdHoc')}">✕</button>
    </div>
    <div style="padding:6px 6px 0 6px">
    ${renderExercise(logKey, log)}
    </div>
    </div>`;
}
function renderToday(){
  const dow=currentDate.getDay();
  const plan=getPlan(currentDate);
applyFatigueAutoCancel(plan, fmt(currentDate));
const dayLog=store.logs[fmt(currentDate)]||{};
  const skipped=!!dayLog._skip;
  const isToday=fmt(currentDate)===fmt(todayDate());
  let html=renderTabs();
  html += `<div class="header">
  <button onclick="shiftDay(-1)">←</button>
  <span>${dayShort(dow)}, ${fmt(currentDate)}</span>
  <button onclick="shiftDay(1)">→</button>
</div>`;
  html += `
    <div class="rating-open-row">

  <button class="rating-open-btn"
          onclick="openRatingModal()"
          title="${ratingText('title')}">

    <span class="rating-open-icon">🏆</span>
    <span class="rating-open-label">
      ${ratingText('title')}
    </span>

  </button>

  <button class="rating-open-btn challenge-open-btn"
          onclick="openChallengesModal()"
          title="${challengeText('title')}">

    <span class="rating-open-icon">🎯</span>
    <span class="rating-open-label">
      ${challengeText('button')}
    </span>

  </button>

</div>
  `;
    html += renderTrainingTournamentStatusHtml();
    if(plan.rest && plan.rest.all){
const left = plan.rest.until ? restDaysLeft(plan.rest.until) : 0;
html += `<div class="rest-banner">🛌 ${restText('Сегодня отдых по плану','Planned rest today')} — ${escapeHtml(plan.rest.reason)}${plan.rest.until ? ` · ${restText('до','until')} ${plan.rest.until}` : ''}${left > 0 ? ` · ${left} ${plural(left,'day')}` : ''}</div>`;
}
  if(plan.info.length)html+=`<div class="info">${plan.info.join(' · ')}</div>`;
  const dayMetaHtml=renderDayMetaHtml(dayLog,isToday,fmt(currentDate));
  html+=`<div id="day-meta" class="meta-row" style="display:${dayMetaHtml?'flex':'none'}">${dayMetaHtml}</div>`;
  
  if(skipped){
  html += `<div class="skip-banner">
    <span>${t('train.skipBanner')} ${escapeHtml(dayLog._skip.reason || t('train.noReason'))}</span>
    <button class="mini-btn" onclick="unskipDay()">${t('train.cancelSkip')}</button>
  </div>`;
} else {
  html += `<div class="skip-row"><button class="mini-btn" onclick="showSkipUI()">${t('train.skipDay')}</button></div>`;
  html += `<div id="skipForm" style="display:none" class="ex">
    <strong style="font-size:13px">${t('train.skipReason')}</strong>
    <div class="skip-reasons">
      <button onclick="quickSkip('${t('train.skipIllness')}')">${t('train.skipIllness')}</button>
      <button onclick="quickSkip('${t('train.skipNoTime')}')">${t('train.skipNoTime')}</button>
      <button onclick="quickSkip('${t('train.skipRest')}')">${t('train.skipRest')}</button>
      <button onclick="quickSkip('${t('train.skipInjury')}')">${t('train.skipInjury')}</button>
      <button onclick="customSkip()">${t('train.skipOther')}</button>
    </div>
  </div>`;
}
  
  if(!skipped){
        if(plan.groups && plan.groups.length){
      // Завершённые блоки И выполненные упражнения — в конец (относительно родителя)
      const isGroupDone = (g) => {
        if (g.type === 'block' && g.tree) {
          const node = g.tree;
          if (node.exCount === 0) return false;
          return node.flatExercises.every(id => dayLog[id] && dayLog[id].done && !dayLog[id]._skipped);
        }
        if (g.type === 'exercise' || g.type === 'adhoc') {
          const lg = dayLog[g.logKey];
          return !!(lg && lg.done && !lg._skipped);
        }
        return false;
      };
      const normalGroups = [];
const doneGroups = [];
const restGroups = [];
const skippedGroups = [];
plan.groups.forEach(g => {
if(g.type === 'block' && g.rested){
restGroups.push(g);
}
else if(g.type === 'block' && g.skipped){
skippedGroups.push(g);
}
else if(isGroupDone(g)){
doneGroups.push(g);
}
else {
normalGroups.push(g);
}
});
normalGroups.push(...doneGroups, ...restGroups, ...skippedGroups);

      html += `<h2>${t('train.main')}</h2>`;
      normalGroups.forEach(g => {
        if(g.type === 'exercise'){
          html += renderExercise(g.logKey, dayLog[g.logKey]);
        } else if(g.type === 'block'){
          if(g.rested){
const left = g.rested.until ? restDaysLeft(g.rested.until) : 0;
html += `<div class="block-header rest-block-header">
 <span class="blk-icon">🛌</span>
 <span style="flex:1;min-width:0">${escapeHtml(g.name)}</span>
 <span class="rest-block-note">❄ ${escapeHtml(g.rested.reason)}${g.rested.until ? ` · ${restText('до','until')} ${g.rested.until}` : ''}${left > 0 ? ` · ${left} ${plural(left,'day')}` : ''}</span>
</div>`;
} else if(g.skipped){
  html += `<div class="block-header" style="opacity:0.6;background:#2a1a1a;border-color:#4a2020;margin-bottom:6px;display:flex;align-items:center;gap:6px">
    <span class="blk-icon">📦</span>
    <span style="flex:1">${escapeHtml(g.name)}</span>
    <span style="color:#c66;font-size:11px">⊘ ${escapeHtml(g.skipped.reason)}</span>
    <button class="mini-btn" style="padding:3px 8px;font-size:11px"
  onclick="skipBlockToday('${g.blockId}')"
  title="${t('train.changeReason')}">✎</button>
    <button class="mini-btn" style="padding:3px 8px;font-size:11px" onclick="unskipBlockToday('${g.blockId}')">${t('train.return')}</button>
  </div>`;
} else if(g.disabled){
  html += `<div class="block-header" style="opacity:0.6;background:#2a1a1a;border-color:#4a2020;margin-bottom:6px;display:flex;align-items:center;gap:6px">
    <span class="blk-icon">📦</span>
    <span style="flex:1">${escapeHtml(g.name)}</span>
    <span style="color:#c66;font-size:11px">🚫 ${escapeHtml(g.disabled.reason || t('plan.disabled'))}${g.disabled.until ? ` ${t('train.untilDate', {date: g.disabled.until})}` : ''}</span>
  </div>`;
} else if(g.duplicateOnly){
  html += `<div class="block-header" style="opacity:0.6;background:#1a1a1a;border-color:#333;margin-bottom:6px;display:flex;align-items:center;gap:6px">
    <span class="blk-icon">📦</span>
    <span style="flex:1">${escapeHtml(g.name)}</span>
    <span style="color:#888;font-size:11px">${t('train.exercisesAbove')}</span>
  </div>`;
} else {
            html += renderBlockGroup(g.tree, dayLog);
          }
        } else if(g.type === 'adhoc'){
          html += renderAdHocExercise(g.logKey, dayLog[g.logKey]);
        }
      });
    } else if(plan.main.length) {
      plan.main.forEach(k => html += renderExercise(k, dayLog[k]));
    }

    if(plan.cancelled && plan.cancelled.length){
  html += `<h2>${t('train.cancelled')}</h2>`;
  plan.cancelled.forEach(c => {
    const ex = EX[logBaseId(c.id)];
    if(!ex) return;
    const reasonText = c.blockName ? `${c.reason} (${c.blockName})` : (c.reason || t('train.noReason'));
    const actions = c.type === 'skipped' ? `
      <button class="mini-btn" style="padding:2px 8px;font-size:11px" onclick="skipExerciseToday('${c.id}')" title="${t('train.changeReason')}">✎</button>
      <button class="mini-btn" style="padding:2px 8px;font-size:11px;background:#2a5a2a;border-color:#3a7a3a;color:#9f9" onclick="unskipExerciseToday('${c.id}')" title="${t('train.return')}">↺</button>
    ` : '';
    html += `<div class="ex ex-cancelled">
      <div class="ex-head">
        <span style="color:#c66;font-size:14px;line-height:1">⊘</span>
        <strong style="text-decoration:line-through;color:#999">${escapeHtml(getExerciseName(logBaseId(c.id)))}</strong>
        <span class="meta" style="color:#c66;margin-left:auto">${t('train.cancelledLabel')}</span>
        ${actions}
      </div>
      <div class="ex-last" style="color:#aa8;margin-bottom:0">${t('train.cancelledReason')} ${escapeHtml(reasonText)}${c.type === 'disabled' ? ` · <span style="color:#888">${t('train.cancelledLongterm')}</span>` : ''}</div>
    </div>`;
  });
}
const coveredRest = new Set((plan.groups||[]).filter(g=>g.rested).map(g=>g.blockId));
const restRows = (plan.rested||[]).filter(r=>!coveredRest.has(r.blockId));
if(restRows.length){
html += `<h2 class="rest-h">🛌 ${restText('Отдых','Rest')}</h2>`;
restRows.forEach(r=>{
const ex = EX[logBaseId(r.id)];
if(!ex) return;
html += `<div class="ex ex-rested">
 <div class="ex-head">
 <span style="color:#7cc0e8;font-size:14px;line-height:1">❄</span>
 <strong style="color:#9fc8e8">${escapeHtml(getExerciseName(logBaseId(r.id)))}</strong>
 <span class="meta" style="color:#7cc0e8;margin-left:auto">${restText('отдых','rest')}</span>
 </div>
 <div class="ex-last" style="color:#8fb8d8;margin-bottom:0">${escapeHtml(r.reason)}${r.blockName ? ' · ' + escapeHtml(r.blockName) : ''}${r.until ? ` · ${restText('до','until')} ${r.until}` : ''}</div>
</div>`;
});
}
if(!plan.groups.length && !plan.cancelled.length && !restRows.length){
  html += `<div class="ex" style="color:#777">
    ${t('train.noExercises')}
    <button class="mini-btn" style="margin-top:8px" onclick="setView('custom')">${t('train.setupPlan')}</button>
  </div>`;
}
  }
  
  html += `<h2>${t('train.additional')}</h2>`;

html += `
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">

    <button class="add-btn"
      style="width:auto;flex:1 1 210px;margin:0"
      onclick="openAdHocPicker()">
      ${t('train.addToday')}
    </button>

  </div>
`;
  html += `<h2>${t('train.note')}</h2> <textarea class="form-input" rows="2" placeholder="${t('train.notePlaceholder')}" oninput="setDayNote(this.value)">${escapeHtml(dayLog._note||'')}</textarea>`;
  document.getElementById('app').innerHTML=html;
}

/* ---------- History view ---------- */
function getHistoryStartDate(){
  const logs=store.logs;
  const dates=Object.keys(logs).filter(d=>{
    const day=logs[d];
    if(!day||!Object.keys(day).length)return false;
    if(day._skip)return true;
    return Object.entries(day).some(([k,v])=>!k.startsWith('_')&&v&&v.done);
  }).sort();
  return dates[0]||null;
}
function getDayStatus(dateStr){
const date = new Date(dateStr+'T00:00:00');
const today = todayDate();
const todayStr = fmt(today);
const isFuture = date > today;
const isToday = dateStr === todayStr;
if(isFuture) return {state:'future',isToday:false,isFuture:true,date};
const start = getHistoryStartDate();
if(!isToday && (!start || dateStr < start)){
return {state:'before',isToday:false,isFuture:false,date};
}
const dayLog = store.logs[dateStr] || {};
if(dayLog._skip) return {state:'skip',reason:dayLog._skip.reason||'',isToday,isFuture:false,dayLog,date};
const plan = getPlan(date);
const expected = [...plan.main, ...plan.after].filter(k=>EX[logBaseId(k)]);
const cancelled = plan.cancelled || [];
const doneSet = new Set();
Object.entries(dayLog).forEach(([id,e])=>{
if(id.startsWith('_')) return;
if(e && e.done && EX[logBaseId(id)]) doneSet.add(id);
});
const isDoneBase = b => [...doneSet].some(k => logBaseId(k) === b);
const rested = (plan.rested || []).filter(r => !isDoneBase(r.id));
const doneInPlan = expected.filter(id => doneSet.has(id));
const missed = expected.filter(id => !doneSet.has(id));
const cancelledIds = new Set(cancelled.map(c => c.id));
const offPlan = [...doneSet].filter(id => !expected.includes(id) && !cancelledIds.has(id));
let state;
if(expected.length === 0){
if(offPlan.length > 0) state = 'offplan';
else if(cancelled.length > 0) state = 'cancelled';
else if(rested.length > 0) state = 'restday';
else state = 'empty';
}
else if(doneInPlan.length === expected.length){state='done';}
else if(doneInPlan.length > 0){state='part';}
else{state = isToday ? 'today-none' : 'full-miss';}
if(isToday && state === 'part') state = 'today-part';
return {state, isToday, isFuture:false, dayLog, date, plan, expected, cancelled, rested, doneInPlan, missed, offPlan};
}

function renderDayCard(dateStr){
const status=getDayStatus(dateStr);
const d=new Date(dateStr+'T00:00:00');
const header = `<div class="day-card-header"> <span>${dayShort(d.getDay())}, ${dateStr}</span> ${status.state==='future'||status.state==='before' ? '' : `<button class="mini-btn" onclick="editDay('${dateStr}')">${t('hist.edit')}</button>`} </div>`;
if(status.state==='before') return `<div class="day-card">${header}<div class="ex" style="color:#666">${t('hist.before')}</div></div>`;
if(status.state==='future'){
const plan = getPlan(d);
const expected = [...plan.main,...plan.after].filter(k=>EX[logBaseId(k)]);
const restPreview = getRestCoverage(d);
const restNote = restPreview ? `<div class="rest-banner" style="margin-top:8px">🛌 ${restText('Запланирован отдых','Rest scheduled')} — ${escapeHtml(restPreview.reason)}</div>` : '';
return `<div class="day-card">${header}<div class="ex" style="color:#888">${t('hist.future', {n: expected.length})}</div>${restNote}</div>`;
}
const dayLog=status.dayLog||{};
let body='';
if(status.state==='skip'){
body+=`<div class="skip-banner"> <span>${t('train.skipBanner')} ${escapeHtml(status.reason||t('train.noReason'))}</span> <button class="mini-btn" onclick="unskipHistoryDay('${dateStr}')">${t('train.cancelSkip')}</button> </div>`;
return `<div class="day-card">${header}${body}</div>`;
}
const rested = status.rested || [];
if(rested.length){
const r0 = rested[0];
const left = r0.until ? restDaysLeft(r0.until) : 0;
body += `<div class="rest-banner">🛌 ${restText('Отдых по плану','Planned rest')} — ${escapeHtml(r0.reason)}${r0.until ? ` · ${restText('до','until')} ${r0.until}` : ''}${left > 0 ? ` · ${left} ${plural(left,'day')}` : ''}</div>`;
}
body+=renderDayTonnageHtml(dateStr,dayLog);
if(dayLog._note){
body+=`<div class="ex" style="color:#aaa;font-size:13px;white-space:pre-wrap">📝 ${escapeHtml(dayLog._note)}</div>`;
}
const plan=status.plan||getPlan(d);
if(plan.info && plan.info.length){ body+=`<div class="info">${plan.info.join(' · ')}</div>`; }
const expected=status.expected||[];
const missed=status.missed||[];
const doneInPlan=status.doneInPlan||[];
const offPlan=status.offPlan||[];
if(expected.length===0 && offPlan.length===0 && !dayLog._note && !rested.length){
body+=`<div class="ex" style="color:#666">${t('hist.noActivity')}</div>`;
}
if(doneInPlan.length){
body+=`<h2>${t('hist.done', {done: doneInPlan.length, total: expected.length})}</h2>`;
doneInPlan.forEach(id=>{
const ex=EX[logBaseId(id)];
const val=ex.app?'✓':formatSets(dayLog[id]);
const badges=getExerciseBadges(id,dayLog[id],dateStr);
body+=`<div class="ex">
<div class="hist-row">
 <div style="display:flex;flex-direction:column;align-items:flex-start;min-width:0;flex:1;gap:3px">
 <strong style="color:#9f9;cursor:pointer" onclick="openExerciseStats('${id}')">✓ ${escapeHtml(getExerciseName(logBaseId(id)))}</strong>
 <span class="ex-last">${val}</span>
 </div>
 <button class="del-btn" title="${t('hist.deleteRecord')}" onclick="deleteHistoryEntry('${id}','${dateStr}')">✕</button>
</div>
${badges?`<div class="pr-row" style="margin-top:4px;margin-bottom:0">${badges}</div>`:''}
</div>`;
});
}
const cancelled = status.cancelled || [];
if(cancelled.length){
body+=`<h2>${t('hist.cancelledCount', {n: cancelled.length})}</h2>`;
cancelled.forEach(c=>{
const ex = EX[c.id];
if(!ex) return;
const reasonText = c.blockName ? `${c.reason} (${c.blockName})` : (c.reason||t('train.noReason'));
body+=`<div class="ex ex-cancelled">
 <div class="ex-head">
 <span style="color:#c66;font-size:14px;line-height:1">⊘</span>
 <strong style="text-decoration:line-through;color:#999">${escapeHtml(getExerciseName(c.id))}</strong>
 <span class="meta" style="color:#c66">${t('train.cancelledLabel')}</span>
 </div>
 <div class="ex-last" style="color:#aa8;margin-bottom:0">${t('train.cancelledReason')} ${escapeHtml(reasonText)}</div>
</div>`;
});
}
if(rested.length){
body+=`<h2 class="rest-h">🛌 ${restText('Отдых','Rest')} (${rested.length})</h2>`;
rested.forEach(r=>{
const ex=EX[logBaseId(r.id)];
if(!ex) return;
const reasonText = r.blockName ? `${r.reason} (${r.blockName})` : r.reason;
body+=`<div class="ex ex-rested">
 <div class="ex-head">
 <span style="color:#7cc0e8;font-size:14px;line-height:1">❄</span>
 <strong style="color:#9fc8e8">${escapeHtml(getExerciseName(logBaseId(r.id)))}</strong>
 <span class="meta" style="color:#7cc0e8;margin-left:auto">${restText('отдых','rest')}</span>
 </div>
 <div class="ex-last" style="color:#8fb8d8;margin-bottom:0">${escapeHtml(reasonText)}${r.until ? ` · ${restText('до','until')} ${r.until}` : ''}</div>
</div>`;
});
}
if(missed.length){
const isT=status.isToday;
body+=`<h2>${isT ? t('hist.notDoneYet', {n: missed.length}) : t('hist.missed', {n: missed.length})}</h2>`;
missed.forEach(id=>{
const ex=EX[logBaseId(id)];
body+=`<div class="ex" style="color:${isT?'#888':'#c66'}"> <strong>${isT?'○':'✗'} ${escapeHtml(getExerciseName(logBaseId(id)))}</strong> </div>`;
});
}
if(offPlan.length){
body+=`<h2>${t('hist.offPlan', {n: offPlan.length})}</h2>`;
offPlan.forEach(id=>{
const ex=EX[logBaseId(id)];
const val=ex.app?'✓':formatSets(dayLog[id]);
const badges=getExerciseBadges(id,dayLog[id],dateStr);
body+=`<div class="ex">
 <div class="hist-row">
 <div style="display:flex;flex-direction:column;align-items:flex-start;min-width:0;flex:1;gap:3px">
 <strong>+ ${escapeHtml(getExerciseName(logBaseId(id)))}</strong>
 <span class="ex-last">${val}</span>
 </div>
 <button class="del-btn" title="${t('hist.deleteRecord')}" onclick="deleteHistoryEntry('${id}','${dateStr}')">✕</button>
 </div>
${badges?`<div class="pr-row" style="margin-top:4px;margin-bottom:0">${badges}</div>`:''}
 </div>`;
});
}
return `<div class="day-card">${header}${body}</div>`;
}


function renderHistory(){
  const y=calendarMonth.getFullYear();
  const m=calendarMonth.getMonth();
  let html=renderTabs();
  html += `<div class="header">
  <span>${t('tab.history')}</span>
  <button class="mini-btn" onclick="goHistoryToday()">${t('hist.today')}</button>
  <span><i class="lg-dot" style="background:#4a3a1a"></i>${t('hist.weightRecord')}</span>
  <span><i class="lg-dot" style="background:#1a3a4a"></i>${t('hist.repsRecord')}</span>
</div>`;
  html+=`<div class="cal-nav">
    <button onclick="shiftMonth(-1)">‹</button>
    <span>${monthName(m)} ${y}</span>
    <button onclick="shiftMonth(1)">›</button>
  </div>`;
  const calCls = __calAnimDir > 0 ? ' cal-anim-l' : (__calAnimDir < 0 ? ' cal-anim-r' : '');
__calAnimDir = 0;
html += `<div class="cal-grid${calCls}">`;
 ['mon','tue','wed','thu','fri','sat','sun'].forEach(d => { html += `<div class="cal-dow">${t('dow.'+d)}</div>`; });
  const first=new Date(y,m,1);
  const offset=(first.getDay()+6)%7;
  for(let i=0;i<offset;i++)html+=`<div class="cal-day empty-cell"></div>`;
  const dim=new Date(y,m+1,0).getDate();
  const selStr=fmt(selectedDate);
for(let day=1;day<=dim;day++){
  const dateStr=`${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const status=getDayStatus(dateStr);
  const classes=['cal-day','state-'+status.state];
  if(status.isToday)classes.push('today');
  if(dateStr===selStr)classes.push('selected');
  const clickable=status.isToday||(status.state!=='future'&&status.state!=='before');
  if(clickable)classes.push('clickable');
  const onclick=clickable?`onclick="selectDate('${dateStr}')"`:'';
  const isSkip=status.state==='skip';
  const num=isSkip?'🚫':day;

  let tonHtml='';
  if(!isSkip && status.state!=='future' && status.state!=='before'){
    const tonPR=checkTonnagePR(dateStr);
    if(tonPR){
      const title=tonPR.prev>0?t('hist.tonnageRecord',{ton:tonPR.tonnage,prev:tonPR.prev}):t('hist.firstTonnageRecord',{ton:tonPR.tonnage});
      tonHtml=`<span class="cal-tonnage-pr" title="${title}">🏆</span>`;
    }
  }

  let cancelMark='';
  if(status.cancelled && status.cancelled.length){
    cancelMark=`<span class="cal-cancelled-mark" title="${t('hist.cancelledMark',{n:status.cancelled.length})}">⊘</span>`;
  }

  let restMark='';
if(!isSkip && status.rested && status.rested.length){
restMark=`<span class="cal-rest-mark" title="${restText('Отдых','Rest')}: ${escapeHtml(status.rested[0].reason)}">❄</span>`;
}

  let prsHtml='';
if(!isSkip && (status.state==='done'||status.state==='part'||status.state==='offplan'||status.state==='today-part'||status.state==='today-none'||status.state==='full-miss')){
  const details = getDayPRDetails(dateStr);
  const wRows = details.filter(r => r.weightPR);
  const rRows = details.filter(r => r.repsPR);
  const sRows = details.filter(r => r.steady);
  if(wRows.length || rRows.length || sRows.length){
    const names = rows => escapeHtml([...new Set(rows.map(r => getExerciseName(r.exId)))].join(', '));
    prsHtml='<div class="cal-day-prs">';
    if(wRows.length) prsHtml+=`<span class="cal-pr-weight" title="${escapeHtml(t('hist.weightRecords'))}: ${names(wRows)}">🔩${wRows.length>1?wRows.length:''}</span>`;
    if(rRows.length) prsHtml+=`<span class="cal-pr-reps" title="${escapeHtml(t('hist.repsRecords'))}: ${names(rRows)}">💪${rRows.length>1?rRows.length:''}</span>`;
    if(sRows.length) prsHtml+=`<span class="cal-pr-steady" title="${escapeHtml(t('hist.steadyMax'))}: ${names(sRows)}">🎯${sRows.length>1?sRows.length:''}</span>`;
    prsHtml+='</div>';
  }
}
  html+=`<div class="${classes.join(' ')}" ${onclick}>${tonHtml}<span class="cal-day-num">${num}</span>${prsHtml}${restMark}${cancelMark}</div>`;
}
  html+=`</div>`;
html += `<div class="legend">
  <span><i class="lg-dot" style="background:#1e4d1e"></i>${t('hist.legendDone')}</span>
  <span><i class="lg-dot" style="background:#4a2020"></i>${t('hist.legendPartial')}</span>
  <span><i class="lg-dot" style="background:#8a1a1a"></i>${t('hist.legendSkip')}</span>
  <span><i class="lg-dot" style="background:#333"></i>${t('hist.legendRest')}</span>
  <span><i class="lg-dot" style="background:#1a1a1a;border:1px solid #333"></i>${t('hist.legendEmpty')}</span>
  <span><i class="lg-dot" style="background:transparent;border:1px solid #e8c44d"></i>${t('hist.legendToday')}</span>
   <span><i class="lg-dot" style="background:#1b3a52;border:1px solid #3a6a8a"></i>${restText('Отдых','Rest')}</span>
</div>`;
  html+=renderDayCard(selStr);
  document.getElementById('app').innerHTML=html;
}
function selectDate(dateStr) {
  selectedDate = new Date(dateStr + 'T00:00:00');
  render();

  // Если пользователь изучает календарь,
  // повторно показываем подсказку после обновления страницы истории
  if (
    tutorialState.active &&
    TUTORIAL_STEPS[tutorialState.step]?.manualContinue
  ) {
    setTimeout(() => showTutorialStep(), 100);
  }
}
function shiftMonth(delta){
__calAnimDir = delta;
calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + delta, 1);
render();
}
function goHistoryToday(){ selectedDate=todayDate(); calendarMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1); render(); }
function editDay(dateStr){
navRememberView(view);
currentDate = new Date(dateStr+'T00:00:00');
currentDate.setHours(0,0,0,0);
view = 'today';
render();
}
function unskipHistoryDay(dateStr){
  if(!confirm(t('hist.cancelSkipConfirm'))) return;
  const logs=store.logs;
  if(logs[dateStr]&&logs[dateStr]._skip){
    delete logs[dateStr]._skip;
    if(!Object.keys(logs[dateStr]).length)delete logs[dateStr];
    store.logs=logs;
  }
  render();
}

/* ---------- Search view ---------- */
function renderSearch(){
  let html = renderTabs();
  html += `<div class="header"><span>${t('search.title')}</span></div>`;
  html += `<input type="text" id="searchInput" class="form-input" placeholder="${t('search.placeholder')}" value="${escapeHtml(searchQuery)}" oninput="setSearchQuery(this.value)">`;
  html += `<div id="searchResults"></div>`;
  document.getElementById('app').innerHTML = html;
  renderSearchResults();
}
function renderSearchResults(){
const el = document.getElementById('searchResults');
if(!el) return;
const q = searchQuery.toLowerCase().trim();
if(!q){ el.innerHTML = `<div class="ex" style="color:#777">${t('search.enter')}</div>`; return; }
const matches = sortedExerciseEntries().filter(([id,ex]) => matchExercise(id, ex, q).ok);
if(!matches.length){
el.innerHTML = `<div style="padding:14px;color:#666;text-align:center">${t('train.notFound')}</div>`;
return;
}
const customIds = new Set(customStore.list.filter(c => !c.deleted).map(c => c.id));
const matchedIds = new Set(matches.map(([id]) => id));
const entriesByEx = {};
const logs = store.logs;
Object.keys(logs).sort().reverse().forEach(d => {
const day = logs[d];
if(!day) return;
Object.entries(day).forEach(([k,e]) => {
if(k.startsWith('_') || !e || !e.done) return;
const base = logBaseId(k);
if(!matchedIds.has(base)) return;
(entriesByEx[base] || (entriesByEx[base] = [])).push({date:d, ...e});
});
});
let html='';
matches.forEach(([id,ex])=>{
const entries = entriesByEx[id] || [];
const isCustom = customIds.has(id);
html+= `<div class="ex ex-link" onclick="openExerciseStats('${id}')">`;
html+= `<div class="hist-row" style="margin-bottom:2px"><strong style="flex:1">${escapeHtml(getExerciseName(id))}</strong>${isCustom ? `<button class="del-btn" title="${t('search.deleteEx')}" onclick="event.stopPropagation();deleteCustom('${id}')">✕</button>` : ''}</div>`;
html+= `<div onclick="event.stopPropagation()">${renderMarkerCells(id, {q: q, marginTop: false})}</div>`;
const muscInline = renderMusclesSectionsInline(ex, q);
if(muscInline){ html += `<div class="ex-last">${muscInline}</div>`; }
if(!entries.length){
html += `<div class="ex-last">${t('search.noRecords')}</div>`;
} else {
html += `<div class="ex-last" style="color:#aaa">${t('search.recordsCount', {n: entries.length, date: entries[0].date})}</div>`;
entries.slice(0,20).forEach(e=>{
const val=ex.app?'✓':formatSets(e);
const badges=getExerciseBadges(id,e,e.date);
html+= `<div class="hist-row"><span class="ex-last">${e.date}: ${val}</span>${badges?`<span>${badges}</span>`:''}</div>`;
});
if(entries.length > 20) html += `<div class="ex-last" style="color:#666">${t('search.andMore', {n: entries.length-20})}</div>`;
}
html+= `</div>`;
});
el.innerHTML=html;
}

let __searchTimer=null;
function setSearchQuery(v){
searchQuery=v;
clearTimeout(__searchTimer);
__searchTimer=setTimeout(renderSearchResults,180);
}
/* ---------- Custom view ---------- */

function deleteCustom(id){
    const name = getExerciseName(id);
    const usages = [];
    const own = ownPlanStore.get();
    if(own && own.enabled){
        if((own.items || []).some(it => it.id === id)) usages.push(t('common.inPlan'));
        let inBlock = false;
        (own.blocks || []).forEach(b => {
            if((b.children || []).some(c => c.type === 'exercise' && c.id === id)) inBlock = true;
        });
        if(inBlock) usages.push(t('common.inBlock'));
    }
    let historyCount = 0;
    const logs0 = store.logs;
    Object.keys(logs0).forEach(d => {
        if(logs0[d] && logs0[d][id] && !logs0[d][id]._skip) historyCount++;
    });
    if(historyCount > 0) usages.push(t('common.inHistory', {n: historyCount}));
    const usageWarning = usages.length ? `\n\n${t('common.usedIn')} ${usages.join(', ')}.` : '';
    if(!confirm(t('common.deleteEx', {name}) + usageWarning + '\n\n' + t('common.markersDeleted'))) return;
    let wipeHistory = false;
    if(historyCount > 0){
        wipeHistory = confirm(t('common.deleteHistory', {n: historyCount, name}));
    }
    customStore.list = customStore.list.map(c => c.id === id ? {...c, deleted: true} : c);
    setExerciseMarkers(id, []);
    delete EX[id];
    if(wipeHistory){
        const logs = store.logs;
        Object.keys(logs).forEach(d => {
            const day = logs[d];
            if(!day) return;
            Object.keys(day).forEach(k => {
                if(!k.startsWith('_') && logBaseId(k) === id) delete day[k];
            });
            if(!Object.keys(day).length) delete logs[d];
        });
        store.logs = logs;
    }
    // Почистить план от «мёртвых» ссылок (не обязательно, но убирает мусор из бэкапа)
    const own2 = ownPlanStore.get();
    if(own2){
        if(Array.isArray(own2.items)) own2.items = own2.items.filter(it => it.id !== id);
        (own2.blocks || []).forEach(b => {
            b.children = (b.children || []).filter(c => !(c.type === 'exercise' && c.id === id));
        });
        ownPlanStore.set(own2);
    }
    syncCreditsFromLogs();
    render();
}

/* ---------- Common ---------- */
function deleteHistoryEntry(exId, date){
  const name = getExerciseName(logBaseId(exId));
  if(!confirm(t('common.deleteRecord', {name, date}))) return;
  const logs=store.logs;
  if(logs[date]&&logs[date][exId]){
    delete logs[date][exId];
    const rest=Object.keys(logs[date]).filter(k=>!k.startsWith('_'));
    if(!rest.length&&!logs[date]._skip&&!logs[date]._note)delete logs[date];
    store.logs=logs;
  }
  syncCreditsFromLogs();
  render();
}
function showSkipUI(){
const el = document.getElementById('skipForm');
if(!el) return;
slideToggle(el, el.style.display === 'none');
}
function quickSkip(reason){
  const d=fmt(currentDate),logs=store.logs;
  logs[d]=logs[d]||{};
  logs[d]._skip={reason};
  store.logs=logs;
  render();
}
function customSkip(){
    const reason = prompt(t('train.skipReasonPrompt'), '');
    if(reason === null) return;
    quickSkip(reason.trim() || t('train.noReason'));
}
function unskipDay(){
    const d=fmt(currentDate),logs=store.logs;
    if(logs[d] && logs[d]._skip){
        delete logs[d]._skip;
        const rest=Object.keys(logs[d]);
        if(!rest.length)delete logs[d];
        store.logs=logs;
    }
    render();
}
function skipExerciseToday(logKey){
    const exId = logBaseId(logKey);
    const name = getExerciseName(exId);
    const d = fmt(currentDate), logs = store.logs;
    const existing = logs[d]?.[logKey]?._skipped;
    const isEdit = !!existing;
    const reason = prompt(
        isEdit ? t('train.skipExEdit', {name}) : t('train.skipEx', {name}),
        existing ? existing.reason : ''
    );
    if (reason === null) return;
    logs[d] = logs[d] || {};
    logs[d][logKey] = logs[d][logKey] || {};
    logs[d][logKey]._skipped = { reason: reason.trim() || t('train.noReason') };
    if (logs[d][logKey].done) delete logs[d][logKey].done;
    store.logs = logs;
    syncCreditsFromLogs();
    render();
}

function unskipExerciseToday(logKey) {
  const d = fmt(currentDate), logs = store.logs;
  if (logs[d] && logs[d][logKey] && logs[d][logKey]._skipped) {
    delete logs[d][logKey]._skipped;
    if (!Object.keys(logs[d][logKey]).length) delete logs[d][logKey];
    if (!Object.keys(logs[d]).length) delete logs[d];
    store.logs = logs;
  }
  render();
}

/* ---------- Перемешивание упражнений в блоке ---------- */
function toggleBlockShuffle(on){
const block = getCurrentBlock();
if(!block) return;
block.shuffle = !!on;
render();
}
function blockItemToken(it){
return it.type === 'exercise' ? it.logKey : 'blk:' + it.node.blockId;
}
function seededShuffleTokens(tokens, seedStr){
let h = 2166136261;
for(let i = 0; i < seedStr.length; i++){
h ^= seedStr.charCodeAt(i);
h = Math.imul(h, 16777619);
}
const rand = () => {
h += 0x6D2B79F5;
let t = h;
t = Math.imul(t ^ (t >>> 15), t | 1);
t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const arr = tokens.slice();
for(let i = arr.length - 1; i > 0; i--){
const j = Math.floor(rand() * (i + 1));
[arr[i], arr[j]] = [arr[j], arr[i]];
}
return arr;
}
function findBlockNodeInPlan(plan, blockId){
const walk = node => {
if(!node) return null;
if(node.blockId === blockId) return node;
for(const it of (node.items || [])){
if(it.type === 'block'){
const r = walk(it.node);
if(r) return r;
}
}
return null;
};
for(const g of (plan.groups || [])){
if(g.type === 'block' && g.tree){
const r = walk(g.tree);
if(r) return r;
}
}
return null;
}
function shuffleBlockToday(blockId){
const node = findBlockNodeInPlan(getPlan(currentDate), blockId);
if(!node || (node.items || []).length < 2) return;
const tokens = node.items.map(blockItemToken);
for(let i = tokens.length - 1; i > 0; i--){
const j = Math.floor(Math.random() * (i + 1));
[tokens[i], tokens[j]] = [tokens[j], tokens[i]];
}
const d = fmt(currentDate), logs = store.logs;
logs[d] = logs[d] || {};
logs[d]._shuffledBlocks = logs[d]._shuffledBlocks || {};
logs[d]._shuffledBlocks[blockId] = tokens;
store.logs = logs;
render();
}
function unshuffleBlockToday(blockId){
const d = fmt(currentDate), logs = store.logs;
logs[d] = logs[d] || {};
logs[d]._shuffledBlocks = logs[d]._shuffledBlocks || {};
logs[d]._shuffledBlocks[blockId] = 'original';
store.logs = logs;
render();
}

function skipBlockToday(blockId){
  const own = ownPlanStore.get();
  const block = getBlockById((own && own.blocks) || [], blockId);
  const blockName = block ? block.name : t('plan.block');

  const d = fmt(currentDate);
  const logs = store.logs;

  const existing = logs[d]?._skippedBlocks?.[blockId];
  const isEdit = !!existing;

  const reason = prompt(
    isEdit
      ? t('train.skipBlockEdit', {name: blockName})
      : t('train.skipBlock', {name: blockName}),
    existing ? existing.reason : ''
  );

  if(reason === null) return;

  logs[d] = logs[d] || {};
  logs[d]._skippedBlocks = logs[d]._skippedBlocks || {};

  logs[d]._skippedBlocks[blockId] = {
    reason: reason.trim() || t('train.noReason')
  };

  store.logs = logs;
  render();
}

function unskipBlockToday(blockId) {
  const d = fmt(currentDate), logs = store.logs;
  if (logs[d] && logs[d]._skippedBlocks && logs[d]._skippedBlocks[blockId]) {
    delete logs[d]._skippedBlocks[blockId];
    if (!Object.keys(logs[d]._skippedBlocks).length) delete logs[d]._skippedBlocks;
    if (!Object.keys(logs[d]).length) delete logs[d];
    store.logs = logs;
  }
  render();
}
function goToday(){currentDate=todayDate();render()}
function setDayNote(value){
  const d=fmt(currentDate),logs=store.logs;
  logs[d]=logs[d]||{};
  if(value)logs[d]._note=value;
  else delete logs[d]._note;
  if(!Object.keys(logs[d]).length)delete logs[d];
  store.logs=logs;
}

/* ---------- Stats ---------- */
function weekStart(d){
  const x=new Date(d); x.setHours(0,0,0,0);
  const dow=(x.getDay()+6)%7;
  x.setDate(x.getDate()-dow);
  return x;
}
function getWeeklyVolume(weeksBack=8){
    const logs=store.logs;
    const today=todayDate();
    const curWeek=weekStart(today);
    const weeks=[];
    for(let i=weeksBack-1;i>=0;i--){
        const start=new Date(curWeek);
        start.setDate(start.getDate()-i*7);
        weeks.push(start);
    }
    return weeks.map(start => {
        let tonnage=0,sets=0;
        const startStr=fmt(start);
        const end=new Date(start);end.setDate(end.getDate()+7);
        const endStr=fmt(end);
        Object.keys(logs).forEach(d=>{
            if(d>=startStr && d<endStr){
                const t=dayTonnage(logs[d], d);
                tonnage+=t.tonnage;
                sets+=t.sets;
            }
        });
        const label=String(start.getDate()).padStart(2,'0')+'.'+String(start.getMonth()+1).padStart(2,'0');
        return {
            label, value: tonnage,
            title: t('stats.weekLabel', {date: label, ton: tonnage, sets})
        };
    });
}
function getStreak(){
    const today=todayDate();
    const todayStr=fmt(today);
    const start=getHistoryStartDate();
    if(!start)return {current:0,record:0};
    let current=0;
    let d=new Date(today);
    let dStr=fmt(d);
    while(dStr>=start){
        const st=getDayStatus(dStr);
        if(st.state==='before')break;
        if(st.state==='skip'||st.state==='full-miss')break;
        if(st.state==='done'||st.state==='part'||st.state==='today-part')current++;
        d.setDate(d.getDate()-1);
        dStr=fmt(d);
    }
    let record=0,cur=0;
    let curD=new Date(start+'T00:00:00');
    let curStr=fmt(curD);
    while(curStr<=todayStr){
        const st=getDayStatus(curStr);
        if(st.state==='done'||st.state==='part'||st.state==='today-part'){
            cur++;
            if(cur>record)record=cur;
        }else if(st.state==='skip'||st.state==='full-miss'){
            cur=0;
        }
        curD.setDate(curD.getDate()+1);
        curStr=fmt(curD);
    }
    return {current,record};
}
function getMonthlyCompletion(){
    const today=todayDate();
    const y=today.getFullYear(),m=today.getMonth();
    const dim=today.getDate();
    let total=0,done=0;
    for(let day=1;day<=dim;day++){
        const dStr=`${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
        const st=getDayStatus(dStr);
        if(st.state==='before'||st.state==='skip')continue;
        const plan=st.plan||getPlan(new Date(dStr+'T00:00:00'));
        const expected=[...plan.main,...plan.after].filter(k=>EX[logBaseId(k)]);
        total+=expected.length;
        if(st.doneInPlan)done+=st.doneInPlan.length;
    }
    return {total,done,pct:total>0?Math.round(done/total*100):0};
}
function countExercisePRs(exId){
    const logs = store.logs;
    let w = 0, r = 0, s = 0;
    if(!EX[exId] || EX[exId].app) return { w, r, s };
    Object.keys(logs).sort().forEach(d => {
        const day = logs[d];
        if(!day) return;
        Object.entries(day).forEach(([k, e]) => {
            if(k.startsWith('_') || !e || !e.done) return;
            if(logBaseId(k) !== exId) return;
            const pr = checkPRs(exId, e, d);
            if(pr.weightPR) w++;
            if(pr.repsPR) r++;
            if(checkSteadyAllSets(exId, e, d, k)) s++;
        });
    });
    return { w, r, s };
}


/* ============================================================
   ГРАФИКИ СТАТИСТИКИ — общий движок
   ============================================================ */
const TRAIN_CHART_MAX_WIDTH = 20000;
const TRAIN_CHART_COLORS = ['#e4c77f','#6ab06a','#5aa9e6','#c084e0','#e8845a','#4ec9c0','#e0688f','#a3c95a'];
const TRAIN_CHART_DASHES = ['','7 4','2 4','10 4 3 4','5 3','12 5','3 3 8 3','9 3'];
const TRAIN_CHART_RANGES = {
    day: [
        { n:30,  key:'rMonth' },
        { n:90,  key:'r3m' },
        { n:365, key:'rYear' },
        { n:0,   key:'rAll' }
    ],
    week: [
        { n:8,  key:'r8w' },
        { n:12, key:'r12w' },
        { n:26, key:'r26w' },
        { n:0,  key:'rAll' }
    ]
};

const TRAIN_CHART_AGGS = [
    { id:'sum',    key:'aggSum' },
    { id:'record', key:'aggRecord' },
    { id:'avg',    key:'aggAvg' }
];

const trainChartConfigs = {};
const trainChartUI = {};

function registerTrainChart(id, config){
  trainChartConfigs[id] = config;
}

function getTrainChartUI(id){
  if(!trainChartUI[id]){
    const cfg = trainChartConfigs[id] || {};
    trainChartUI[id] = {
      gran: cfg.defaultGran || 'week',
      range: cfg.defaultRange != null ? cfg.defaultRange : 12,
      agg: cfg.defaultAgg || 'sum',
      onlyTrained: true,
      fit: chartFitDefault(),
      active: cfg.defaultSeries || null,
      hidden: {},
      initialized: false,
      data: null,
      geom: null,
      scrollLeft: null,
      atEnd: true,
      pan: null
    };
  }
  return trainChartUI[id];
}

function trainChartNum(v){
  const n = Number(v) || 0;
  if(Math.abs(n) >= 1000) return Math.round(n).toLocaleString();
  if(Number.isInteger(n)) return String(n);
  return String(Math.round(n * 10) / 10);
}

function trainChartDate(dateStr){
  if(!dateStr) return '—';
  const p = String(dateStr).split('-');
  if(p.length < 3) return String(dateStr);
  const curYear = String(todayDate().getFullYear());
  return p[2] + '.' + p[1] + (p[0] === curYear ? '' : '.' + p[0].slice(2));
}

function trainChartDayLabel(dateStr){
  const p = String(dateStr).split('-');
  return p.length < 3 ? String(dateStr) : p[2] + '.' + p[1];
}

function trainChartNiceMax(v){
  if(v <= 4) return 4;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const steps = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 5, 6.4, 8, 10];
  for(const s of steps){ if(pow * s >= v) return pow * s; }
  return pow * 10;
}

function trainChartSpan(fromStr, toStr, step, guard){
  const out = [];
  const cur = new Date(fromStr + 'T00:00:00');
  const end = new Date(toStr + 'T00:00:00');
  let i = 0;
  while(cur <= end && i < guard){
    out.push(fmt(cur));
    cur.setDate(cur.getDate() + step);
    i++;
  }
  return out;
}

/* Маркеры на графике: середина «плато» не получает точку —
   значение совпадает с соседями слева и справа, линия там прямая. */
function chartDotVisible(values, i){
const n = values.length;
if(n < 3 || i <= 0 || i >= n - 1) return true;
const v  = Number(values[i]) || 0;
const p  = Number(values[i - 1]) || 0;
const nx = Number(values[i + 1]) || 0;
return !(Math.abs(v - p) < 1e-6 && Math.abs(v - nx) < 1e-6);
}

/* ---------- Режим «Вписать в экран» для всех графиков ---------- */
const CHART_FIT_KEY = 'chartsFitWidthV1';
function chartFitDefault(){
try{ return localStorage.getItem(CHART_FIT_KEY) === '1'; }catch(e){ return false; }
}
function saveChartFitDefault(on){
try{ localStorage.setItem(CHART_FIT_KEY, on ? '1' : '0'); }catch(e){}
}
function chartFitText(ru, en){ return getLang() === 'ru' ? ru : en; }
function chartFitButtonHtml(on, onclick){
return `<button type="button" class="ability-chip ability-fit-chip${on ? ' on' : ''}" onclick="${onclick}" title="${chartFitText('Сжать график до ширины экрана — без полосы прокрутки','Squeeze the chart to screen width — no scrollbar')}"><i></i>${chartFitText('Вписать','Fit width')}</button>`;
}
function toggleTrainChartFit(id){
const ui = getTrainChartUI(id);
ui.fit = !ui.fit;
saveChartFitDefault(ui.fit);
ui.scrollLeft = null;
ui.atEnd = true;
refreshTrainChart(id);
}
function toggleAbilityStatFit(id){
const ui = getAbilityStatUI(id);
ui.fit = !ui.fit;
saveChartFitDefault(ui.fit);
ui.scrollLeft = null;
ui.atEnd = true;
refreshAbilityStats(id);
}

/* ---------- Данные ---------- */
function getTrainChartData(id){
  const cfg = trainChartConfigs[id];
  if(!cfg) return null;
  const ui = getTrainChartUI(id);
  const raw = cfg.collect() || {};
  const days = raw.days || {};
  const dates = (raw.dates || Object.keys(days)).slice().sort();

  const series = (raw.series || [])
.filter(s => !s.granOnly || s.granOnly === ui.gran)
.map(s => {
const label = s.labelKey ? gt(s.labelKey) : (s.label || s.labelRu || s.key);
const short = (s.shortKey || s.labelKey)
? gt(s.shortKey || s.labelKey)
: (s.short || s.shortRu || label);
const unit = s.unitKey ? gt(s.unitKey) : (s.unit || s.unitRu || '');
return { ...s, label, short, unit };
});

  const records = {};
  series.forEach(s => {
    records[s.key] = { best:0, bestDate:null, total:0, days:0 };
  });
  dates.forEach(date => {
    const row = days[date] || {};
    series.forEach(s => {
      const v = Number(row[s.key]) || 0;
      if(v <= 0) return;
      const rec = records[s.key];
      rec.total += v;
      rec.days++;
      if(v > rec.best){ rec.best = v; rec.bestDate = date; }
    });
  });

  let list = [];
  if(dates.length){
    const first = dates[0];
    const last = dates[dates.length - 1];
    if(ui.gran === 'day'){
      list = ui.onlyTrained ? dates.slice() : trainChartSpan(first, last, 1, 4000);
      if(ui.range > 0){
        const cut = new Date(last + 'T00:00:00');
        cut.setDate(cut.getDate() - (ui.range - 1));
        const cutStr = fmt(cut);
        list = list.filter(d => d >= cutStr);
      }
    } else {
      const map = {};
      dates.forEach(d => { map[fmt(weekStart(new Date(d + 'T00:00:00')))] = true; });
      list = ui.onlyTrained
        ? Object.keys(map).sort()
        : trainChartSpan(
            fmt(weekStart(new Date(first + 'T00:00:00'))),
            fmt(weekStart(new Date(last + 'T00:00:00'))),
            7, 900
          );
      if(ui.range > 0){
        const cut = weekStart(new Date(last + 'T00:00:00'));
        cut.setDate(cut.getDate() - (ui.range - 1) * 7);
        const cutStr = fmt(cut);
        list = list.filter(w => w >= cutStr);
      }
    }
  }

  const isDay = ui.gran === 'day';
  const buckets = list.map(start => {
    const startDate = new Date(start + 'T00:00:00');
    const endDate = new Date(startDate);
    if(!isDay) endDate.setDate(endDate.getDate() + 6);
    const values = {};
    series.forEach(s => {
      let sum = 0, max = 0, count = 0;
      const steps = isDay ? 1 : 7;
      for(let i = 0; i < steps; i++){
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        const v = Number((days[fmt(d)] || {})[s.key]) || 0;
        if(v > 0){
          sum += v;
          count++;
          if(v > max) max = v;
        }
      }
      let value;
      if(s.agg === 'max') value = max;
      else if(!isDay && ui.agg === 'record') value = max;
      else if(!isDay && ui.agg === 'avg') value = count ? sum / count : 0;
      else value = sum;
      values[s.key] = value;
    });
    return { start, end: fmt(endDate), label: trainChartDayLabel(start), values };
  });

  return { series, dates, days, records, buckets, gran: ui.gran };
}

function trainChartVisibleSeries(id, data, ui){
  const cfg = trainChartConfigs[id] || {};
  if(cfg.mode === 'single'){
    const key = ui.active && data.series.some(s => s.key === ui.active)
      ? ui.active
      : (data.series[0] || {}).key;
    ui.active = key || null;
    return data.series.filter(s => s.key === key);
  }
  return data.series.filter(s => !ui.hidden[s.key]);
}

/* ---------- SVG ---------- */
function buildTrainChartHtml(id, width, data, visible){
  const ui = getTrainChartUI(id);
  const buckets = data.buckets;
  const n = buckets.length;

  const viewW = Math.max(230, Math.round(width || 520));
  const H = viewW < 380 ? 188 : 216;
  const padL = 38, padR = 14, padT = 16, padB = 28;
  const plotH = H - padT - padB;
  const minPlot = Math.max(60, viewW - padL - padR);
  const basePx = ui.gran === 'day'
    ? (viewW < 380 ? 22 : 27)
    : (viewW < 380 ? 40 : 48);

  let plotW = ui.fit
? minPlot
: Math.min(Math.max(minPlot, (n - 1) * basePx), TRAIN_CHART_MAX_WIDTH - padL - padR);
  const px = n > 1 ? plotW / (n - 1) : plotW;
  const W = Math.round(plotW + padL + padR);

  const primary = visible[0] || { key:null, color:'#e4c77f', unit:'' };
  let maxV = 0;
  visible.forEach(s => buckets.forEach(b => {
    const v = b.values[s.key];
    if(v > maxV) maxV = v;
  }));
  const step = Math.max(1, Math.ceil(trainChartNiceMax(maxV) / 4));
  const top = step * 4;
  const xAt = i => n > 1 ? padL + i * px : padL + plotW / 2;
  const yAt = v => padT + plotH - (Math.max(0, v) / top) * plotH;

  ui.geom = { W, H, padL, padR, padT, padB, plotW, plotH, px, n, top };

  let grid = '', axisTicks = '';
  for(let i = 0; i <= 4; i++){
    const v = step * i;
    const y = yAt(v);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${i === 0 ? '#3b3b3b' : '#2a2a2a'}" stroke-width="1"/>`;
    axisTicks += `<text x="${padL - 6}" y="${(y + 3.4).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#8a8a8a">${trainChartNum(v)}</text>`;
  }

  const stride = Math.max(1, Math.ceil(52 / Math.max(1, px)));
  const idxs = [];
  for(let i = 0; i < n; i += stride) idxs.push(i);
  if(n > 1 && idxs[idxs.length - 1] !== n - 1 && (n - 1 - idxs[idxs.length - 1]) >= stride * 0.5){
    idxs.push(n - 1);
  }
  const xLabels = idxs.map(i => {
    const anchor = i === n - 1 ? 'end' : (i === 0 ? 'start' : 'middle');
    const tx = i === n - 1 ? W - 2 : (i === 0 ? Math.max(2, padL - 10) : xAt(i));
    return `<text x="${tx.toFixed(1)}" y="${H - 8}" text-anchor="${anchor}" font-size="9.5" fill="#7b7b7b">${buckets[i].label}</text>`;
  }).join('');

  let area = '';
  if(primary.key && n > 1){
    const pts = buckets.map((b, i) => `${xAt(i).toFixed(1)},${yAt(b.values[primary.key]).toFixed(1)}`).join(' L ');
    area = `<path d="M ${xAt(0).toFixed(1)},${yAt(0).toFixed(1)} L ${pts} L ${xAt(n - 1).toFixed(1)},${yAt(0).toFixed(1)} Z" fill="url(#tcGrad-${id})"/>`;
  }

  const showDots = px >= 14 && n <= 260;
let lines = '', dots = '';
const endLabels = [];
visible.slice().reverse().forEach(s => {
const isPrimary = s.key === primary.key;
const vals = buckets.map(b => Number(b.values[s.key]) || 0);
const pts = buckets.map((b, i) => `${xAt(i).toFixed(1)},${yAt(vals[i]).toFixed(1)}`).join(' ');
lines += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="${isPrimary ? 2.4 : 1.6}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} opacity="${isPrimary ? 1 : .92}"/>`;
if(showDots){
buckets.forEach((b, i) => {
if(!chartDotVisible(vals, i)) return;
dots += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(vals[i]).toFixed(1)}" r="${isPrimary ? 2.7 : 2}" fill="#1b1b1b" stroke="${s.color}" stroke-width="${isPrimary ? 1.7 : 1.3}"/>`;
});
}
endLabels.push({ y: yAt(vals[n - 1]), color: s.color, text: s.short });
});

  let endLabelsHtml = '';
  if(viewW >= 430 && visible.length <= 4 && n > 1){
    endLabels.sort((a, b) => a.y - b.y);
    let prevY = -99;
    endLabels.forEach(l => {
      let y = Math.max(l.y - 7, padT + 9);
      if(y < prevY + 11) y = prevY + 11;
      y = Math.min(y, padT + plotH - 2);
      prevY = y;
      endLabelsHtml += `<text x="${W - padR - 4}" y="${y.toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${l.color}">${escapeHtml(l.text)}</text>`;
    });
  }

  const hoverDots = visible.map(s =>
    `<circle data-tc-dot="${s.key}" cx="0" cy="0" r="4.2" fill="${s.color}" stroke="#141414" stroke-width="1.6"/>`
  ).join('');
  const footHtml = ui.fit
? `<div class="ability-chart-foot"><div class="ability-chart-nav"><span class="ability-chart-range" data-tc-range></span></div><div class="ability-chart-hint">${chartFitText('График сжат до ширины экрана — прокрутка не нужна.','Chart fits the screen width — no scrolling needed.')}</div></div>`
: `<div class="ability-chart-foot"><div class="ability-chart-nav"><button type="button" data-tc-prev onclick="trainChartNudge('${id}',-1)" title="${gt('back')}">‹</button><span class="ability-chart-range" data-tc-range></span><button type="button" data-tc-next onclick="trainChartNudge('${id}',1)" title="${gt('forward')}">›</button><button type="button" class="ability-chart-now" onclick="trainChartToNow('${id}')">${gt('latest')}</button></div><div class="ability-chart-hint">${gt('trainHint')}</div></div>`;
  return `
    <div class="ability-chart-wrap${ui.fit ? ' is-fit' : ''}" data-tc-chart="${id}">
    <div class="ability-chart-axis" aria-hidden="true">
    <svg width="${padL + 2}" height="${H}" viewBox="0 0 ${padL + 2} ${H}">${axisTicks}</svg>
    </div>
    <div class="ability-chart-scroll" data-tc-scroll tabindex="0" role="group" aria-label="${gt('chartScrollLabel')}">
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">
    <defs>
    <linearGradient id="tcGrad-${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="${primary.color}" stop-opacity=".32"/>
    <stop offset="100%" stop-color="${primary.color}" stop-opacity="0"/>
    </linearGradient>
    </defs>
    ${grid}${area}${lines}${dots}${endLabelsHtml}${xLabels}
    <line data-tc-guide x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#8a8a8a" stroke-width="1" stroke-dasharray="3 3" opacity="0"/>
    <g data-tc-dots opacity="0">${hoverDots}</g>
    </svg>
    </div>
    <div class="ability-chart-edge" aria-hidden="true"></div>
    <div class="ability-chart-tip" data-tc-tip style="display:none"></div>
    </div>
     ${footHtml}`;
}

/* ---------- Панель ---------- */
function renderTrainChartPanel(id, width){
    const cfg = trainChartConfigs[id];
    if(!cfg) return '';
    const ui = getTrainChartUI(id);
    const data = getTrainChartData(id);
    ui.data = data;
    if(!data) return '';

    if(!ui.initialized){
    ui.initialized = true;
    if(cfg.mode === 'multi'){
    const ranked = data.series.slice().sort((a, b) =>
    (data.records[b.key]?.total || 0) - (data.records[a.key]?.total || 0)
    );
    const keep = new Set(ranked.slice(0, cfg.defaultVisible || 4).map(s => s.key));
    data.series.forEach(s => { if(!keep.has(s.key)) ui.hidden[s.key] = true; });
    }
    }

    const now = new Date();
    const stamp = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    const head = `
    <div class="ability-stats-head">
    <div style="min-width:0">
    <div class="ability-stats-title">${escapeHtml(cfg.title || gt(cfg.titleKey))}</div>
<div class="ability-stats-sub">${escapeHtml(cfg.sub || gt(cfg.subKey))} · ${stamp}</div>
    </div>
    <div class="ability-stats-tools">
    <button type="button" class="ability-tool-btn" onclick="exportTrainChartCsv('${id}')" title="${gt('csv')}">⤓ CSV</button>
    </div>
    </div>`;

    if(!data.dates.length || !data.series.length){
    return head + `
    <div class="ability-stats-empty">
    <b>${escapeHtml(cfg.emptyTitle || gt('noRecordsYet'))}</b>${escapeHtml(cfg.emptyHint || gt('noRecordsTrainHint'))}
    </div>`;
    }

    const visible = trainChartVisibleSeries(id, data, ui);
    const primary = visible[0];
    const buckets = data.buckets;
    const lastB = buckets[buckets.length - 1];
    const prevB = buckets[buckets.length - 2];
    const curVal = lastB && primary ? lastB.values[primary.key] : 0;
    const prevVal = prevB && primary ? prevB.values[primary.key] : 0;

    let deltaHtml = '';
    if(curVal > 0 || prevVal > 0){
    const d = prevVal > 0 ? Math.round((curVal - prevVal) / prevVal * 100) : 100;
    const cls = d > 0 ? ' up' : (d < 0 ? ' down' : '');
    deltaHtml = `<span class="ability-delta${cls}">${gt(ui.gran === 'day' ? 'day' : 'week')} ${d > 0 ? '+' : ''}${d}%</span>`;
    }

    let cardsHtml = '';
    if(typeof cfg.cards === 'function'){
    const cards = cfg.cards(data, ui) || [];
    if(cards.length){
    cardsHtml = `<div class="ability-stat-cards">` + cards.map(c => `
    <div class="ability-stat-card">
    <small>${escapeHtml(c.label)}</small>
    <strong class="${c.text ? 'is-text' : ''}">${escapeHtml(String(c.value))}</strong>
    <i>${escapeHtml(c.note || '')}</i>
    </div>`).join('') + `</div>`;
    }
    }

    const granBtns = [
    { id:'day', key:'days' },
    { id:'week', key:'weeks' }
    ].map(g =>
    `<button type="button" class="ability-seg${ui.gran === g.id ? ' active' : ''}" onclick="setTrainChartGran('${id}','${g.id}')">${gt(g.key)}</button>`
    ).join('');

    const aggLocked = visible.length > 0 && visible.every(s => s.agg === 'max');
    const aggHtml = ui.gran === 'week'
    ? `<div class="ability-seg-group${aggLocked ? ' is-disabled' : ''}">` +
    (cfg.aggs || TRAIN_CHART_AGGS).map(a =>
    `<button type="button" class="ability-seg${ui.agg === a.id ? ' active' : ''}" ${aggLocked ? 'disabled' : ''} onclick="setTrainChartAgg('${id}','${a.id}')">${gt(a.key)}</button>`
    ).join('') + `</div>`
    : '';

    const rangeBtns = (TRAIN_CHART_RANGES[ui.gran] || []).map(r =>
    `<button type="button" class="ability-seg${ui.range === r.n ? ' active' : ''}" onclick="setTrainChartRange('${id}',${r.n})">${gt(r.key)}</button>`
    ).join('');

    const controls = `
    <div class="ability-controls">
    <div class="ability-seg-group">${granBtns}</div>
    ${aggHtml}
    <div class="ability-seg-group">${rangeBtns}</div>
     <button type="button" class="ability-chip${ui.onlyTrained ? ' on' : ''}" onclick="toggleTrainChartOnlyTrained('${id}')">
 <i></i>${gt('onlyTraining')}
 </button>
 ${chartFitButtonHtml(ui.fit, `toggleTrainChartFit('${id}')`)}
 ${deltaHtml}
    </div>`;

    const chart = buckets.length
    ? buildTrainChartHtml(id, width, data, visible)
    : `<div class="ability-stats-empty" style="margin-top:10px">
    <b>${gt('noPointsPeriod')}</b>${gt('pickAllOrEmpty')}
    </div>`;

    const legend = data.series.map(s => {
    const r = data.records[s.key];
    const isSingle = cfg.mode === 'single';
    const off = isSingle ? ui.active !== s.key : !!ui.hidden[s.key];
    const cls = isSingle ? (off ? '' : ' is-active') : (off ? ' is-off' : '');
    const totalLabel = cfg.totalLabel || (s.agg === 'max' ? gt('sessions') : gt('totalShort'));
const totalValue = (cfg.totalMode === 'days' || s.agg === 'max') ? r.days : trainChartNum(r.total);
    return `
    <button type="button" class="ability-legend-row${cls}" onclick="selectTrainChartSeries('${id}','${s.key}')">
    <span class="ability-legend-dot" style="background:${s.color};box-shadow:0 0 8px ${s.color}66"></span>
    <span class="ability-legend-name">${escapeHtml(s.label)}</span>
    <span class="ability-legend-stats">
    <span><b>${trainChartNum(r.best)}</b> ${escapeHtml(s.unit)}<i>${trainChartDate(r.bestDate)}</i></span>
    <span><b>${totalValue}</b> ${totalLabel}</span>
    </span>
    </button>`;
    }).join('');

    return head + cardsHtml + controls + chart +
    `<div class="ability-legend-title">${gt(cfg.mode === 'single' ? 'pickMeasure' : 'toggleLines')}</div>` +
    `<div class="ability-legend">${legend}</div>`;          
}

/* ---------- Наведение ---------- */
function trainChartHover(event, id){
  const ui = trainChartUI[id];
  if(!ui || !ui.data || !ui.geom) return;
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  if(!panel) return;
  const sc = panel.querySelector('[data-tc-scroll]');
  const svg = sc && sc.querySelector('svg');
  if(!svg) return;
  const rect = svg.getBoundingClientRect();
  if(!rect.width) return;

  const g = ui.geom;
  const scale = rect.width / g.W;
  const x = (event.clientX - rect.left) / scale;
  let i = g.n > 1 ? Math.round((x - g.padL) / g.px) : 0;
  i = Math.max(0, Math.min(g.n - 1, i));
  const bucket = ui.data.buckets[i];
  if(!bucket) return;

  const px = g.n > 1 ? g.padL + i * g.px : g.padL + g.plotW / 2;
  const guide = svg.querySelector('[data-tc-guide]');
  if(guide){
    guide.setAttribute('x1', px);
    guide.setAttribute('x2', px);
    guide.setAttribute('opacity', '1');
  }
  const dotsG = svg.querySelector('[data-tc-dots]');
  const visible = trainChartVisibleSeries(id, ui.data, ui);
  if(dotsG){
    dotsG.setAttribute('opacity', '1');
    visible.forEach(s => {
      const c = dotsG.querySelector(`[data-tc-dot="${s.key}"]`);
      if(!c) return;
      const v = bucket.values[s.key];
      c.setAttribute('cx', px);
      c.setAttribute('cy', g.padT + g.plotH - (Math.max(0, v) / g.top) * g.plotH);
    });
  }

  const tip = panel.querySelector('[data-tc-tip]');
  if(!tip) return;
  const headLabel = ui.gran === 'day'
    ? trainChartDate(bucket.start)
    : `${trainChartDate(bucket.start)} – ${trainChartDate(bucket.end)}`;
  tip.innerHTML = `
    <div class="ability-tip-head">${headLabel}</div>
    ${visible.map(s => `
      <div class="ability-tip-row">
        <i style="background:${s.color}"></i>
        <span>${escapeHtml(s.short)}</span>
        <strong>${trainChartNum(bucket.values[s.key])} ${escapeHtml(s.unit)}</strong>
      </div>`).join('')}`;
  tip.style.display = 'block';
  const tipW = tip.offsetWidth || 150;
  tip.style.left = Math.max(4, Math.min(sc.clientWidth - tipW - 4, px - sc.scrollLeft - tipW / 2)) + 'px';
  tip.style.top = '4px';
}

function trainChartLeave(id){
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  if(!panel) return;
  const svg = panel.querySelector('[data-tc-scroll] svg');
  const guide = svg && svg.querySelector('[data-tc-guide]');
  const dots = svg && svg.querySelector('[data-tc-dots]');
  if(guide) guide.setAttribute('opacity', '0');
  if(dots) dots.setAttribute('opacity', '0');
  const tip = panel.querySelector('[data-tc-tip]');
  if(tip) tip.style.display = 'none';
}

/* ---------- Прокрутка ---------- */
function updateTrainChartRange(id){
  const ui = trainChartUI[id];
  if(!ui || !ui.geom || !ui.data) return;
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  if(!panel) return;
  const sc = panel.querySelector('[data-tc-scroll]');
  if(!sc) return;
  const g = ui.geom;
  const maxScroll = Math.max(0, sc.scrollWidth - sc.clientWidth);
  const first = Math.max(0, Math.min(g.n - 1, Math.floor((sc.scrollLeft - g.padL) / g.px)));
  const last = Math.max(0, Math.min(g.n - 1, Math.ceil((sc.scrollLeft + sc.clientWidth - g.padL) / g.px)));
  const a = ui.data.buckets[first];
  const b = ui.data.buckets[last];
  const label = panel.querySelector('[data-tc-range]');
  if(label && a && b){
    label.textContent = a === b
      ? trainChartDate(a.start)
      : `${trainChartDate(a.start)} – ${trainChartDate(b.end)}`;
  }
  const prev = panel.querySelector('[data-tc-prev]');
  const next = panel.querySelector('[data-tc-next]');
  if(prev) prev.disabled = sc.scrollLeft <= 1;
  if(next) next.disabled = sc.scrollLeft >= maxScroll - 1;
  ui.scrollLeft = sc.scrollLeft;
  ui.atEnd = sc.scrollLeft >= maxScroll - 2;
}

function trainChartNudge(id, dir){
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  const sc = panel && panel.querySelector('[data-tc-scroll]');
  if(!sc) return;
  sc.scrollTo({ left: sc.scrollLeft + dir * Math.max(80, sc.clientWidth - 60), behavior:'smooth' });
}

function trainChartToNow(id){
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  const sc = panel && panel.querySelector('[data-tc-scroll]');
  if(!sc) return;
  sc.scrollTo({ left: sc.scrollWidth, behavior:'smooth' });
}

function bindTrainChart(id){
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  if(!panel) return;
  const sc = panel.querySelector('[data-tc-scroll]');
  const svg = sc && sc.querySelector('svg');
  if(!sc || !svg) return;
  const ui = getTrainChartUI(id);

  sc.addEventListener('scroll', () => {
    trainChartLeave(id);
    updateTrainChartRange(id);
  }, { passive:true });

  sc.addEventListener('wheel', e => {
    if(!e.shiftKey) return;
    if(sc.scrollWidth <= sc.clientWidth) return;
    e.preventDefault();
    sc.scrollLeft += e.deltaY;
  }, { passive:false });

  sc.addEventListener('keydown', e => {
    const g = ui.geom;
    if(!g) return;
    if(e.key === 'ArrowRight'){ e.preventDefault(); sc.scrollLeft += g.px; }
    else if(e.key === 'ArrowLeft'){ e.preventDefault(); sc.scrollLeft -= g.px; }
    else if(e.key === 'Home'){ e.preventDefault(); sc.scrollLeft = 0; }
    else if(e.key === 'End'){ e.preventDefault(); sc.scrollLeft = sc.scrollWidth; }
  });

  svg.addEventListener('pointerdown', e => {
    if(!ui.fit && e.pointerType === 'mouse' && e.button === 0){
      ui.pan = { active:true, x:e.clientX, scroll:sc.scrollLeft, id:e.pointerId };
      sc.classList.add('is-panning');
      try { svg.setPointerCapture(e.pointerId); } catch(err){}
    }
    trainChartHover(e, id);
  });

  svg.addEventListener('pointermove', e => {
    if(ui.pan && ui.pan.active){
      sc.scrollLeft = ui.pan.scroll - (e.clientX - ui.pan.x);
      trainChartLeave(id);
      return;
    }
    trainChartHover(e, id);
  });

  const endPan = () => {
    if(ui.pan && ui.pan.active){
      try { svg.releasePointerCapture(ui.pan.id); } catch(err){}
      ui.pan = null;
      sc.classList.remove('is-panning');
    }
  };
  svg.addEventListener('pointerup', endPan);
  svg.addEventListener('pointercancel', endPan);
  svg.addEventListener('pointerleave', () => {
    if(ui.pan && ui.pan.active) return;
    trainChartLeave(id);
  });
}

/* ---------- Обновление ---------- */
function refreshTrainChart(id){
  const panel = document.querySelector(`[data-tc-panel="${id}"]`);
  if(!panel) return;
  const chart = panel.querySelector('[data-tc-chart]');
  const width = (chart && chart.clientWidth) || panel.clientWidth || 520;
  const ui = getTrainChartUI(id);
  const prevScroll = ui.scrollLeft;
  const wasAtEnd = ui.atEnd;

  panel.innerHTML = renderTrainChartPanel(id, width);
  bindTrainChart(id);

  const sc = panel.querySelector('[data-tc-scroll]');
  if(sc){
    sc.scrollLeft = (wasAtEnd || prevScroll == null)
      ? sc.scrollWidth
      : Math.min(prevScroll, Math.max(0, sc.scrollWidth - sc.clientWidth));
    updateTrainChartRange(id);
  }
}

function refreshVisibleTrainCharts(){
  document.querySelectorAll('[data-tc-panel]').forEach(panel => {
    if(!panel.clientWidth) return;
    const id = panel.getAttribute('data-tc-panel');
    if(id) refreshTrainChart(id);
  });
}

function setTrainChartGran(id, gran){
  const ui = getTrainChartUI(id);
  if(ui.gran === gran) return;
  ui.gran = gran;
  ui.range = gran === 'day' ? 30 : 12;
  ui.scrollLeft = null;
  ui.atEnd = true;
  refreshTrainChart(id);
}

function setTrainChartAgg(id, agg){
  const ui = getTrainChartUI(id);
  if(ui.agg === agg) return;
  ui.agg = agg;
  refreshTrainChart(id);
}

function setTrainChartRange(id, range){
  const ui = getTrainChartUI(id);
  if(ui.range === range) return;
  ui.range = range;
  ui.scrollLeft = null;
  ui.atEnd = true;
  refreshTrainChart(id);
}

function toggleTrainChartOnlyTrained(id){
  const ui = getTrainChartUI(id);
  ui.onlyTrained = !ui.onlyTrained;
  ui.scrollLeft = null;
  ui.atEnd = true;
  refreshTrainChart(id);
}

function selectTrainChartSeries(id, key){
  const cfg = trainChartConfigs[id];
  const ui = getTrainChartUI(id);
  if(!cfg || !ui.data) return;
  if(cfg.mode === 'single'){
    if(ui.active === key) return;
    ui.active = key;
  } else {
    const count = ui.data.series.filter(s => !ui.hidden[s.key]).length;
    if(!ui.hidden[key] && count <= 1) return;
    ui.hidden[key] = !ui.hidden[key];
  }
  refreshTrainChart(id);
}

function exportTrainChartCsv(id){
  const ui = getTrainChartUI(id);
  const data = ui.data || getTrainChartData(id);
  if(!data || !data.buckets.length) return;
  const head = ['period_start','period_end'].concat(data.series.map(s => s.key));
  const lines = [head.join(',')];
  data.buckets.forEach(b => {
    lines.push([b.start, b.end].concat(
      data.series.map(s => Math.round((b.values[s.key] || 0) * 100) / 100)
    ).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type:'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stats-${id}-${data.gran}-${fmt(todayDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Сбор данных ---------- */
function collectVolumeChartData(){
  const logs = store.logs || {};
  const days = {};
  Object.keys(logs).forEach(date => {
    const dayLog = logs[date];
    if(!dayLog || dayLog._skip) return;
    const ton = dayTonnage(dayLog, date);
    let reps = 0;
    Object.entries(dayLog).forEach(([k, e]) => {
      if(k.startsWith('_') || !e || !e.done || e._skipped) return;
      const exId = logBaseId(k);
      const ex = EX[exId];
      if(!ex || ex.app) return;
      (e.sets || []).forEach(s => {
        if(!s) return;
        const rRaw = parseFloat(s.r) || 0;
        if(rRaw <= 0) return;
        reps += repEquivalent(exId, rRaw);
      });
    });
    if(ton.sets <= 0 && reps <= 0) return;
    days[date] = {
      tonnage: ton.tonnage,
      sets: ton.sets,
      reps: Math.round(reps),
      training: 1
    };
  });
  return {
    dates: Object.keys(days).sort(),
    days,
    series: [
      { key:'tonnage', agg:'sum', color:TRAIN_CHART_COLORS[0], dash:TRAIN_CHART_DASHES[0],
        labelKey:'sTonnage', unitKey:'uKg' },
      { key:'sets', agg:'sum', color:TRAIN_CHART_COLORS[1], dash:TRAIN_CHART_DASHES[1],
        labelKey:'sSets', unitKey:'uSets' },
      { key:'reps', agg:'sum', color:TRAIN_CHART_COLORS[2], dash:TRAIN_CHART_DASHES[2],
        labelKey:'sReps', unitKey:'uReps' },
      { key:'training', agg:'sum', granOnly:'week', color:TRAIN_CHART_COLORS[3], dash:TRAIN_CHART_DASHES[3],
        labelKey:'sTrainingDays', shortKey:'sDaysShort', unitKey:'uDays' }
    ]
  };
}

function collectMuscleChartData(){
  const logs = store.logs || {};
  const days = {};
  const used = new Set();
  Object.keys(logs).forEach(date => {
    const dayLog = logs[date];
    if(!dayLog || dayLog._skip) return;
    const row = {};
    Object.entries(dayLog).forEach(([k, e]) => {
      if(k.startsWith('_') || !e || !e.done || e._skipped) return;
      const exId = logBaseId(k);
      const ex = EX[exId];
      if(!ex || ex.app) return;
      const muscles = getMusclesFromEx(ex);
      if(!muscles.length) return;
      const mode = getWeightMode(exId);
      const wMult = mode === 'one' ? 2 : 1;
      const bwEff = getEffectiveBodyWeight(ex, exId, date);
      (e.sets || []).forEach(s => {
        if(!s) return;
        const r = parseFloat(s.r) || 0;
        if(r <= 0) return;
        const w0 = Math.max(0, parseFloat(s.w) || 0);
        const effW = mode === 'bodyweight' ? bwEff + w0 : w0;
        if(effW <= 0) return;
        const vol = effW * r * wMult;
        muscles.forEach(({ id, loadFactor }) => {
          const sec = (typeof MUSCLE_SECTION !== 'undefined' && MUSCLE_SECTION[id])
            ? MUSCLE_SECTION[id].id
            : null;
          if(!sec) return;
          row[sec] = (row[sec] || 0) + vol * loadFactor;
          used.add(sec);
        });
      });
    });
    const keys = Object.keys(row);
    if(!keys.length) return;
    keys.forEach(k => { row[k] = Math.round(row[k]); });
    days[date] = row;
  });

  const series = [];
  (typeof MUSCLES !== 'undefined' ? MUSCLES : []).forEach((c, i) => {
if(!used.has(c.id)) return;
const name = t('muscle.' + c.id);
series.push({
key: c.id, agg:'sum',
color: TRAIN_CHART_COLORS[i % TRAIN_CHART_COLORS.length],
dash: TRAIN_CHART_DASHES[i % TRAIN_CHART_DASHES.length],
label: name,
short: name,
unit: t('common.kg')
});
});
  return { dates: Object.keys(days).sort(), days, series };
}

function collectExerciseChartData(exId){
  const logs = store.logs || {};
  const ex = EX[exId];
  const mode = getWeightMode(exId);
  const wMult = mode === 'one' ? 2 : 1;
  const isBW = mode === 'bodyweight';
  const days = {};
  let anyWeight = false;
  Object.keys(logs).forEach(date => {
    const dayLog = logs[date];
    if(!dayLog) return;
    // Вес тела берём на дату тренировки, а не один раз на весь график
    const bwEff = getEffectiveBodyWeight(ex, exId, date);
    let maxW = 0, bestReps = 0, ton = 0, sets = 0, e1rm = 0;
    Object.entries(dayLog).forEach(([k, e]) => {
      if(k.startsWith('_') || !e || !e.done || e._skipped) return;
      if(logBaseId(k) !== exId) return;
      (e.sets || []).forEach(s => {
        if(!s) return;
        const r = parseFloat(s.r) || 0;
        if(r <= 0) return;
        const w = Math.max(0, parseFloat(s.w) || 0);
        sets++;
        if(w > maxW) maxW = w;
        if(w > 0) anyWeight = true;
        if(r > bestReps) bestReps = r;
        const effW = isBW ? bwEff + w : w;
        ton += effW * r * wMult;
        const est = typeof estimate1RM === 'function'
          ? estimate1RM(effW, r) * wMult
          : effW * (1 + Math.min(r, 30) / 30) * wMult;
        // Для своего веса показываем 1ПМ в дополнительном весе:
        // вычитаем долю веса тела, действовавшую на эту дату.
        const shown = isBW ? Math.max(0, est - bwEff) : est;
        if(shown > e1rm) e1rm = shown;
      });
    });
    if(sets <= 0) return;
    days[date] = {
      weight: Math.round(maxW * 10) / 10,
      e1rm: Math.round(e1rm * 10) / 10,
      tonnage: Math.round(ton),
      reps: bestReps,
      sets
    };
  });
  const series = [];
  if(anyWeight){
    series.push({
      key:'weight', agg:'max', color:TRAIN_CHART_COLORS[0], dash:TRAIN_CHART_DASHES[0],
      labelKey: isBW ? 'sMaxAdded' : 'sMaxWeight',
      shortKey:'sWeightShort', unitKey:'uKg'
    });
  }
  series.push(
    isBW
      ? { key:'e1rm', agg:'max', color:TRAIN_CHART_COLORS[4], dash:TRAIN_CHART_DASHES[1],
          label: bwText('1ПМ (доп. вес)','1RM (added weight)'),
          short: bwText('1ПМ доп.','1RM added'), unitKey:'uKg' }
      : { key:'e1rm', agg:'max', color:TRAIN_CHART_COLORS[4], dash:TRAIN_CHART_DASHES[1],
          labelKey:'s1rm', shortKey:'s1rmShort', unitKey:'uKg' },
    { key:'tonnage', agg:'sum', color:TRAIN_CHART_COLORS[1], dash:TRAIN_CHART_DASHES[2],
      labelKey:'sTonnage', unitKey:'uKg' },
    { key:'reps', agg:'max', color:TRAIN_CHART_COLORS[2], dash:TRAIN_CHART_DASHES[3],
      labelKey:'sBestSet', shortKey:'mBestSet', unitKey:'uReps' },
    { key:'sets', agg:'sum', color:TRAIN_CHART_COLORS[3], dash:TRAIN_CHART_DASHES[4],
      labelKey:'sSetsPerSession', shortKey:'sSets', unitKey:'uSets' }
  );
  return { dates: Object.keys(days).sort(), days, series };
}

/* ---------- Панели для экранов ---------- */
function trainChartInitialWidth(){
  const card = document.querySelector('#app .ex');
  if(card && card.clientWidth) return Math.max(240, card.clientWidth - 28);
  const app = document.getElementById('app');
  return Math.max(240, (app ? app.clientWidth : 360) - 40);
}

function renderStatsChartsHtml(){
    registerTrainChart('stats-volume', {
    mode:'single',
    defaultGran:'week',
    defaultRange:12,
    defaultSeries:'tonnage',
    titleKey:'volumeTitle',
    subKey:'volumeSub',
    collect: collectVolumeChartData
    });

    registerTrainChart('stats-muscles', {
    mode:'multi',
    defaultGran:'week',
    defaultRange:12,
    defaultVisible:4,
    titleKey:'muscleTitle',
    subKey:'muscleSub',
    collect: collectMuscleChartData,
    cards: (data) => {
    const ranked = data.series.slice().sort((a, b) =>
    (data.records[b.key]?.total || 0) - (data.records[a.key]?.total || 0)
    );
    const lead = ranked[0];
    let best = { v:0, date:null, key:null };
    data.dates.forEach(d => {
    data.series.forEach(s => {
    const v = Number((data.days[d] || {})[s.key]) || 0;
    if(v > best.v) best = { v, date:d, key:s.key };
    });
    });
    const total = data.series.reduce((sum, s) => sum + (data.records[s.key]?.total || 0), 0);
    return [
    {
    label: gt('volumeLeader'),
    value: lead ? t('muscle.' + lead.key) : '—',
    note: lead ? trainChartNum(data.records[lead.key].total) + ' ' + gt('uKg') : '',
    text: true
    },
    {
    label: gt('dayRecord'),
    value: trainChartNum(best.v) + ' ' + gt('uKg'),
    note: (best.key ? t('muscle.' + best.key) + ' · ' : '') + trainChartDate(best.date)
    },
    {
    label: gt('totalTonnage'),
    value: trainChartNum(total),
    note: gt('kgAllTime')
    }
    ];
    }
    });

    const w = trainChartInitialWidth();
    return `
    <h2>${gt('progressCharts')}</h2>
    <div class="ex stats-chart-card">
    <div class="ability-stats is-standalone" data-tc-panel="stats-volume">
    ${renderTrainChartPanel('stats-volume', w)}
    </div>
    </div>
    <div class="ex stats-chart-card">
    <div class="ability-stats is-standalone" data-tc-panel="stats-muscles">
    ${renderTrainChartPanel('stats-muscles', w)}
    </div>
    </div>`;
}

function renderExerciseChartHtml(exId){
    const safeId = 'ex-' + String(exId).replace(/[^a-zA-Z0-9_-]/g, '');
    const mode = getWeightMode(exId);
    registerTrainChart(safeId, {
    mode:'single',
    defaultGran:'day',
    defaultRange:30,
    defaultSeries: mode === 'bodyweight' ? 'reps' : 'weight',
    titleKey:'exTrendTitle',
    subKey:'exTrendSub',
    collect: () => collectExerciseChartData(exId)
    });
    const w = trainChartInitialWidth();
    return `
    <h2>${gt('progressChart')}</h2>
    <div class="ex stats-chart-card">
    <div class="ability-stats is-standalone" data-tc-panel="${safeId}">
    ${renderTrainChartPanel(safeId, w)}
    </div>
    </div>`;
}

let __trainChartResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(__trainChartResizeTimer);
  __trainChartResizeTimer = setTimeout(refreshVisibleTrainCharts, 160);
});

(function injectTrainChartStyles(){
  if(document.getElementById('train-chart-styles')) return;
  const s = document.createElement('style');
  s.id = 'train-chart-styles';
  s.textContent = `
.stats-chart-card { padding:13px; }
.ability-stats.is-standalone { margin-top:0; padding-top:0; border-top:0; }
.ability-stats { margin-top:16px; padding-top:14px; border-top:1px solid #303030; }
.ability-stats-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; margin-bottom:11px; }
.ability-stats-title { font-size:13px; font-weight:700; color:#e4c77f; }
.ability-stats-sub { font-size:10.5px; color:#8a8a8a; margin-top:3px; line-height:1.4; }
.ability-stats-tools { display:flex; gap:6px; flex-shrink:0; }
.ability-tool-btn { padding:5px 9px; border-radius:7px; border:1px solid #4a4433; background:#262218; color:#cbb277; font-size:10.5px; font-family:inherit; cursor:pointer; transition:background .15s, border-color .15s, transform .12s; }
.ability-tool-btn:hover { background:#332c1e; border-color:#806b3c; }
.ability-tool-btn:active { transform:scale(.94); }
.ability-stat-cards { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; margin-bottom:4px; }
.ability-stat-card { min-width:0; padding:9px 10px; border-radius:10px; border:1px solid #3a3324; background:linear-gradient(155deg,#272217,#1f1f1f 70%); }
.ability-stat-card small { display:block; font-size:9.5px; color:#9a9280; line-height:1.3; margin-bottom:5px; }
.ability-stat-card strong { display:block; font-size:21px; font-weight:800; color:#f0d17d; line-height:1.1; overflow-wrap:anywhere; }
.ability-stat-card strong.is-text { font-size:15px; line-height:1.25; }
.ability-stat-card i { display:block; font-style:normal; font-size:9.5px; color:#7f7f7f; margin-top:5px; overflow-wrap:anywhere; }
.ability-controls { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin:12px 0 2px; }
.ability-seg-group { display:flex; gap:3px; padding:3px; border-radius:9px; background:#1c1c1c; border:1px solid #303030; }
.ability-seg-group.is-disabled { opacity:.4; }
.ability-seg { padding:5px 9px; border:0; border-radius:6px; background:transparent; color:#9a9a9a; font-size:10.5px; font-family:inherit; cursor:pointer; white-space:nowrap; transition:background .15s, color .15s; }
.ability-seg:hover:not(:disabled) { color:#ddd; background:#242424; }
.ability-seg:disabled { cursor:default; }
.ability-seg.active { background:linear-gradient(160deg,#3b3220,#2c2519); color:#f0d17d; box-shadow:inset 0 0 0 1px #6d5c33; }
.ability-chip { display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:20px; border:1px solid #3a3a3a; background:#1c1c1c; color:#9a9a9a; font-size:10.5px; font-family:inherit; cursor:pointer; transition:border-color .15s, color .15s, background .15s; }
.ability-chip i { width:8px; height:8px; border-radius:50%; background:#4a4a4a; transition:background .15s, box-shadow .15s; }
.ability-chip:hover { color:#ddd; border-color:#5a5133; }
.ability-chip.on { color:#f0d17d; border-color:#6d5c33; background:#2b2418; }
.ability-chip.on i { background:#8bc98b; box-shadow:0 0 7px #8bc98b99; }
.ability-delta { margin-left:auto; font-size:10px; padding:4px 8px; border-radius:20px; border:1px solid #3a3a3a; color:#9a9a9a; }
.ability-delta.up { color:#8bc98b; border-color:#3f6b45; background:#1e2c20; }
.ability-delta.down { color:#e08a8a; border-color:#6b3f3f; background:#2c1e1e; }
.ability-chart-wrap { position:relative; margin-top:9px; background:#1b1b1b; border:1px solid #2e2e2e; border-radius:10px; overflow:hidden; }
.ability-chart-axis { position:absolute; left:0; top:0; z-index:2; pointer-events:none; background:linear-gradient(90deg,#1b1b1b 62%,rgba(27,27,27,0)); }
.ability-chart-edge { position:absolute; right:0; top:0; bottom:0; width:22px; z-index:2; pointer-events:none; background:linear-gradient(270deg,#1b1b1b,rgba(27,27,27,0)); }
.ability-chart-scroll { overflow-x:auto; overflow-y:hidden; touch-action:pan-x pan-y; cursor:grab; outline:none; scrollbar-width:thin; scrollbar-color:#a78a4c #141414; }
.ability-chart-scroll.is-panning { cursor:grabbing; }
.ability-chart-scroll:focus-visible { box-shadow:inset 0 0 0 2px #806b3c; }
.ability-chart-scroll::-webkit-scrollbar { height:9px; }
.ability-chart-scroll::-webkit-scrollbar-track { background:#141414; border-top:1px solid #2b2b2b; }
.ability-chart-scroll::-webkit-scrollbar-thumb { background:linear-gradient(90deg,#6d5c33,#a78a4c); border-radius:8px; border:2px solid #141414; }
.ability-chart-scroll::-webkit-scrollbar-thumb:hover { background:linear-gradient(90deg,#8a7440,#d7b76b); }
.ability-chart-tip { position:absolute; z-index:5; min-width:126px; padding:8px 9px; border-radius:9px; background:rgba(18,18,18,.96); border:1px solid #4a4433; box-shadow:0 8px 24px rgba(0,0,0,.5); pointer-events:none; }
.ability-tip-head { font-size:10px; color:#cbb277; margin-bottom:5px; white-space:nowrap; }
.ability-tip-row { display:flex; align-items:center; gap:6px; font-size:10.5px; color:#bbb; padding:2px 0; white-space:nowrap; }
.ability-tip-row i { width:7px; height:7px; border-radius:50%; flex-shrink:0; }
.ability-tip-row span { flex:1; }
.ability-tip-row strong { color:#eee; }
.ability-chart-foot { display:flex; align-items:center; justify-content:space-between; gap:9px; flex-wrap:wrap; margin-top:8px; }
.ability-chart-nav { display:flex; align-items:center; gap:5px; }
.ability-chart-nav button { width:26px; height:26px; flex-shrink:0; border-radius:7px; border:1px solid #4a4433; background:#262218; color:#cbb277; font-size:14px; line-height:1; font-family:inherit; cursor:pointer; transition:background .15s, border-color .15s, opacity .15s; }
.ability-chart-nav button:hover:not(:disabled) { background:#332c1e; border-color:#806b3c; }
.ability-chart-nav button:disabled { opacity:.32; cursor:default; }
.ability-chart-nav .ability-chart-now { width:auto; padding:0 9px; font-size:10.5px; }
.ability-chart-range { font-size:10.5px; color:#cbb277; min-width:106px; text-align:center; white-space:nowrap; }
.ability-chart-hint { font-size:9.5px; color:#6f6f6f; line-height:1.45; flex:1; min-width:150px; }
.ability-legend-title { font-size:10px; color:#7f7f7f; margin:12px 0 6px; text-transform:uppercase; letter-spacing:.06em; }
.ability-legend { display:flex; flex-direction:column; gap:5px; max-height:280px; overflow-y:auto; padding-right:3px; scrollbar-width:thin; scrollbar-color:#4a4130 #161616; }
.ability-legend-row { display:flex; align-items:center; gap:8px; width:100%; text-align:left; padding:7px 9px; border-radius:9px; border:1px solid #333; background:#1e1e1e; color:#ddd; font-family:inherit; cursor:pointer; transition:border-color .15s, background .15s, opacity .15s; }
.ability-legend-row:hover { border-color:#5a5133; background:#232019; }
.ability-legend-row.is-off { opacity:.42; }
.ability-legend-row.is-active { border-color:#806b3c; background:linear-gradient(150deg,#2e2718,#201d17); }
.ability-legend-dot { width:9px; height:9px; border-radius:50%; flex-shrink:0; }
.ability-legend-name { flex:1; min-width:0; font-size:11.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ability-legend-stats { display:flex; gap:9px; flex-shrink:0; font-size:9.5px; color:#8a8a8a; }
.ability-legend-stats b { color:#e4c77f; font-size:11px; }
.ability-legend-stats i { font-style:normal; color:#6f6f6f; margin-left:3px; }
.ability-stats-empty { padding:18px 14px; border:1px dashed #3a3a3a; border-radius:11px; text-align:center; color:#8a8a8a; font-size:11.5px; line-height:1.6; background:#1c1c1c; }
.ability-stats-empty b { display:block; color:#cbb277; font-size:13px; margin-bottom:5px; }
.ability-legend::-webkit-scrollbar { width:8px; }
.ability-legend::-webkit-scrollbar-track { background:#161616; border-radius:8px; }
.ability-legend::-webkit-scrollbar-thumb { background:#4a4130; border-radius:8px; border:2px solid #161616; }
.ability-legend::-webkit-scrollbar-thumb:hover { background:#7a6738; }
html, body, #app { scrollbar-width:thin; scrollbar-color:#5c4f31 #121212; }
html::-webkit-scrollbar, body::-webkit-scrollbar, #app::-webkit-scrollbar { width:10px; height:10px; }
html::-webkit-scrollbar-track, body::-webkit-scrollbar-track, #app::-webkit-scrollbar-track { background:#121212; }
html::-webkit-scrollbar-thumb, body::-webkit-scrollbar-thumb, #app::-webkit-scrollbar-thumb { background:linear-gradient(180deg,#5c4f31,#8a7440); border-radius:8px; border:2px solid #121212; }
html::-webkit-scrollbar-thumb:hover, body::-webkit-scrollbar-thumb:hover, #app::-webkit-scrollbar-thumb:hover { background:linear-gradient(180deg,#8a7440,#d7b76b); }
@media(max-width:430px) {
  .ability-stat-cards { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .ability-stat-card:last-child { grid-column:1 / -1; }
  .ability-legend-row { flex-wrap:wrap; }
  .ability-legend-stats { width:100%; padding-left:17px; flex-wrap:wrap; gap:7px; }
  .ability-chart-hint { min-width:100%; }
  .ability-chart-range { min-width:96px; }
  .ability-delta { margin-left:0; }
}
`;
  document.head.appendChild(s);
})();

function renderStats(){
  let html = renderTabs();
  html += `<div class="header"><span>${t('stats.title')}</span></div>`;
  const streak = getStreak();
  const monthly = getMonthlyCompletion();
  const weekly = getWeeklyVolume(8);
  const totalTonnage = weekly.reduce((s,w)=>s+w.value,0);
  html += `<div class="stats-summary">
<div class="stat-card"><div class="stat-val"><span data-cu="${streak.current}">${streak.current}</span></div><div class="stat-lbl">${t('stats.daysStreak')}</div></div>
<div class="stat-card"><div class="stat-val"><span data-cu="${streak.record}">${streak.record}</span></div><div class="stat-lbl">${t('stats.streakRecord')}</div></div>
<div class="stat-card"><div class="stat-val"><span data-cu="${monthly.pct}">${monthly.pct}</span>%</div><div class="stat-lbl">${t('stats.month', {done: monthly.done, total: monthly.total})}</div></div>
<div class="stat-card"><div class="stat-val"><span data-cu="${totalTonnage}">${totalTonnage}</span> ${t('common.kg')}</div><div class="stat-lbl">${t('stats.tonnage8w')}</div></div>
 </div>`;
 html += renderStatsChartsHtml();
  html += `<h2>${t('stats.exercises')}</h2>`;
  const logs=store.logs;
    const exStats=Object.entries(EX).map(([id,ex])=>{
    let sessions=0,totalSets=0;
    Object.keys(logs).forEach(d=>{
      const day = logs[d];
      if(!day) return;
      Object.entries(day).forEach(([k,e]) => {
        if(k.startsWith('_') || !e || !e.done) return;
        if(logBaseId(k) !== id) return;
        sessions++;
        totalSets += (e.sets||[]).filter(s=>s&&parseFloat(s.r)>0).length;
      });
    });
    return {id,ex,sessions,totalSets};
  }).filter(x=>x.sessions>0).sort((a,b)=>b.sessions-a.sessions);
  if(!exStats.length){
    html += `<div class="ex" style="color:#666">${t('stats.noTraining')}</div>`;
  } else {
    exStats.forEach(s => {
      html += `<div class="ex ex-link" onclick="openExerciseStats('${s.id}')">
  <div class="hist-row">
    <div style="display:flex;flex-direction:column;align-items:flex-start;min-width:0;flex:1;gap:3px">
      <strong>${escapeHtml(getExerciseName(s.id))}</strong>
      <span class="ex-last">${t('stats.sessions', {n: s.sessions, sets: s.totalSets})}</span>
    </div>
    <span style="color:#666">›</span>
  </div>
</div>`;
    });
  }
  html+=renderInstallSection();
  html+=renderDataSection();
  document.getElementById('app').innerHTML=html;
  animateCounters(document.getElementById('app'));
}
function openExerciseStats(logKey){
navRememberView(view);
statsExerciseId = logBaseId(logKey);
view = 'stats-ex';
render();
}
function renderExerciseStats(){
    const exId=statsExerciseId;
    const ex=EX[exId];
    if(!ex){view='stats';render();return}
    let html=renderTabs();
    html += `<div class="header">
     <button onclick="setView('stats')">${t('stats.back')}</button>
     <span style="font-size:13px;text-align:right">${escapeHtml(getExerciseName(exId))}</span>
     </div>`;
    const logs=store.logs;
    const sessions = [];
    Object.keys(logs).sort().forEach(d => {
        const day = logs[d];
        if(!day) return;
        Object.entries(day).forEach(([k, e]) => {
            if(k.startsWith('_') || !e || !e.done) return;
            if(logBaseId(k) !== exId) return;
            sessions.push({ date: d, log: e });
        });
    });
    const msum = muscleSummary(ex.muscles);
    if(msum){ html += `<div class="ex"><div class="ex-last" style="color:#999">${t('stats.muscles')} ${escapeHtml(msum)}</div></div>`; }
    html+=`<div class="ex">${renderMarkerCells(exId, {marginTop: false})}</div>`;
    if(!sessions.length){
        html += `<div class="ex" style="color:#666">${t('stats.noRecordsEx')}</div>`;
        document.getElementById('app').innerHTML=html;
        return;
    }
    if(ex.app){
        html += `<div class="ex"><strong>${t('stats.byApp')}</strong><div class="ex-last">${t('stats.lastSession', {n: sessions.length, date: sessions[sessions.length-1].date})}</div></div>`;
        html += `<h2>${t('stats.allRecords')}</h2>`;
        sessions.slice().reverse().forEach(s=>{
            html+=`<div class="ex"><div class="hist-row"><strong>${s.date}</strong><span class="ex-last" style="margin-left:auto">✓</span></div></div>`;
        });
        document.getElementById('app').innerHTML=html;
        return;
    }
    let maxW=0,maxR=0,totalTonnage=0,totalSets=0;
    sessions.forEach(s=>{
        (s.log.sets||[]).forEach(set=>{
            if(!set)return;
            const w=parseFloat(set.w)||0,r=parseFloat(set.r)||0;
            if(w>maxW)maxW=w;
            if(r>maxR)maxR=r;
            if(r>0){totalSets++;if(w>0)totalTonnage+=w*r;}
        });
    });
    const prs=countExercisePRs(exId);
    html += `<div class="stats-summary">
     <div class="stat-card"><div class="stat-val">${maxW} ${t('common.kg')}</div><div class="stat-lbl">${t('stats.maxWeight')}</div></div>
     <div class="stat-card"><div class="stat-val">${maxR}</div><div class="stat-lbl">${t('stats.maxReps')}</div></div>
     <div class="stat-card"><div class="stat-val">${sessions.length}</div><div class="stat-lbl">${t('stats.sessionsCount')}</div></div>
     <div class="stat-card"><div class="stat-val">${Math.round(totalTonnage)} ${t('common.kg')}</div><div class="stat-lbl">${t('stats.totalTonnage')}</div></div>
     </div>`;
    html+=`<div class="ex"><div class="pr-row" style="margin-bottom:0">
     <span class="pr-badge pr-weight">🔩 ${prs.w}</span>
     <span class="pr-badge pr-reps">💪 ${prs.r}</span>
     <span class="pr-badge pr-max">🎯 ${prs.s}</span>
     </div></div>`;
   html += renderExerciseChartHtml(exId);
    html += `<h2>${t('stats.allRecords')}</h2>`;
    sessions.slice().reverse().slice(0,30).forEach(s=>{
        const val=formatSets(s.log);
        const badges=getExerciseBadges(exId,s.log,s.date);
        html+=`<div class="ex">
         <div class="hist-row">
         <strong>${s.date}</strong>
         <span class="ex-last" style="margin-left:auto">${val}</span>
         </div>
        ${badges?`<div class="pr-row" style="margin-top:4px;margin-bottom:0">${badges}</div>`:''}
         </div>`;
    });
    document.getElementById('app').innerHTML=html;
}

/* ---------- Data backup ---------- */
function exportData(){
  let exerciseMarkers = {};
  try{ exerciseMarkers = JSON.parse(localStorage.getItem('exerciseMarkers')||'{}'); }catch(e){}
  const data={
  version:1,
  exportedAt:new Date().toISOString(),
  logs:store.logs,
  customEx:customStore.list,
  ownPlan:ownPlanStore.get(),
  planConfigured:localStorage.getItem('planConfigured')==='1',
  exerciseMarkers:exerciseMarkers,
  tournamentData:localStorage.getItem('localTournamentV1'),
  creditsData:localStorage.getItem('creditsV1'),
  bodyWeight:localStorage.getItem('bodyWeight'),
bodyWeightHistory:localStorage.getItem(BW_HISTORY_KEY),
};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  const d=new Date();
  const fname=`trainer-backup-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
  a.href=url;
  a.download=fname;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  localStorage.setItem('lastBackupDate',fmt(todayDate()));
  showToast(getLang() === 'ru' ? 'Резервная копия скачана' : 'Backup downloaded');
  render();
}
function importData(){
  const input=document.getElementById('import-file');
  if(!input)return;
  input.value='';
  input.click();
}
function handleImportFile(ev){
const file = ev.target.files && ev.target.files[0];
if(!file) return;
const reader = new FileReader();
reader.onload = () => {
try{
const data = JSON.parse(reader.result);
if(!data || typeof data !== 'object') throw new Error(t('misc.fileNotJson'));
if(!data.logs || typeof data.logs !== 'object') throw new Error(t('misc.noLogsField'));
const logsCount = Object.keys(data.logs).length;
const customCount = Array.isArray(data.customEx) ? data.customEx.length : 0;
if(!confirm(t('settings.importConfirm', {logs: logsCount, custom: customCount}))) return;
store.logs = data.logs;
if(Array.isArray(data.customEx)){
  customStore.list = data.customEx;
  try{ localStorage.removeItem(DELTS_MIGRATION_KEY); }catch(e){}
  migrateDeltsToSubparts();
  syncCustomEx();
}
if(data.ownPlan){ ownPlanStore.set(data.ownPlan); }
if(data.planConfigured){ localStorage.setItem('planConfigured','1'); }
if(data.exerciseMarkers && typeof data.exerciseMarkers === 'object'){
localStorage.setItem('exerciseMarkers', JSON.stringify(data.exerciseMarkers));
}
if(typeof data.tournamentData === 'string' && data.tournamentData){
localStorage.setItem('localTournamentV1', data.tournamentData);
}
if(typeof data.creditsData === 'string' && data.creditsData){
localStorage.setItem('creditsV1', data.creditsData);
}
if(typeof data.bodyWeight === 'string' && data.bodyWeight){
localStorage.setItem('bodyWeight', data.bodyWeight);
}
if(typeof data.bodyWeightHistory === 'string' && data.bodyWeightHistory){
localStorage.setItem(BW_HISTORY_KEY, data.bodyWeightHistory);
}
__bwHistCache = null;
migrateBodyWeightHistory();
loadOnbPlanFromStore();
syncCreditsFromLogs();
showToast(t('settings.importSuccess'));
render();
} catch(err){
alert(t('settings.importError') + ' ' + err.message);
}
};
reader.readAsText(file);
}

function resetAll(){
    if(!confirm(t('settings.resetConfirm'))) return;
    if(!confirm(t('settings.resetConfirm2'))) return;
    localStorage.removeItem(DELTS_MIGRATION_KEY);   // ← добавить
    localStorage.removeItem('logs');
    localStorage.removeItem('customEx');
    localStorage.removeItem('lastBackupDate');
    localStorage.removeItem('ownPlan');
    localStorage.removeItem('planConfigured');
    localStorage.removeItem('exerciseMarkers');
    localStorage.removeItem('defaultMarkersSeeded_v1');
    localStorage.removeItem('localTournamentV1');
localStorage.removeItem('creditsV1');
    localStorage.removeItem('bodyWeight'); // <-- ДОБАВЛЕНО: удаляем вес
    localStorage.removeItem('bodyWeightHistoryV1');
    location.reload();
}
function renderInstallSection(){
  if(!deferredPrompt) return '';
  return `<h2>${t('pwa.title')}</h2>
  <div class="ex">
    <div class="ex-last">${t('pwa.installDesc')}</div>
    <button class="mini-btn" style="margin-top:8px;background:#2a4a5a;border-color:#3a6a7a" onclick="installPWA()">${t('pwa.install')}</button>
  </div>`;
}
function installPWA(){
  if(!deferredPrompt)return;
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then(()=>{deferredPrompt=null;render();});
}
function renderDataSection(){
    const last = localStorage.getItem('lastBackupDate');
    let lastLine;
    let warn = '';
    if(last){
        const days = Math.floor((todayDate()-new Date(last+'T00:00:00'))/86400000);
        lastLine = `${t('settings.lastBackup')} ${last} (${days === 0 ? t('settings.today') : t('settings.daysAgo', {n: days})})`;
        if (days >= 14) warn = `<div class="ex-last" style="color:#e8a860">${t('settings.backupWarning')}</div>`;
    } else {
        lastLine = t('settings.noBackup');
        warn = `<div class="ex-last" style="color:#e8a860">${t('settings.noBackupWarn')}</div>`;
    }
    return `<h2>${t('settings.data')}</h2>
     <div class="ex">
     <div class="ex-last">${lastLine}</div>
    ${warn}
     <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
     <button class="mini-btn" style="background:#2a5a2a;border-color:#3a7a3a" onclick="exportData()">${t('settings.download')}</button>
     <button class="mini-btn" onclick="importData()">${t('settings.upload')}</button>
     <button class="mini-btn" style="background:#5a2a2a;border-color:#7a3a3a" onclick="resetAll()">${t('settings.reset')}</button>
     </div>
     <input type="file" id="import-file" accept=".json,application/json" style="display:none" onchange="handleImportFile(event)">
     </div>`;
}
/* ---------- Настройки и Вес тела ---------- */
// ============ ИНТЕРАКТИВНОЕ ОБУЧЕНИЕ ============
let tutorialState = {
  active: false,
  step: 0,
  backupLogs: null,
  backupPlan: null,
  backupCustom: null,
  backupMarkers: null,
  backupBW: null,
  backupPlanConfigured: null,
  backupView: null, // <-- ДОБАВЛЕНО
};

// Защита от двойного advanceTutorial: клик по <label> + синтетический клик по <input>
let __tutorialAdvanceTimer = null;

function cancelTutorialAdvance(){
  if (__tutorialAdvanceTimer !== null){
    clearTimeout(__tutorialAdvanceTimer);
    __tutorialAdvanceTimer = null;
  }
}

function scheduleTutorialAdvance(step, delay, before){
  if (!tutorialState.active || !step) return;
  if (__tutorialAdvanceTimer !== null) return;   // переход уже запланирован
  const idx = tutorialState.step;
  __tutorialAdvanceTimer = setTimeout(() => {
    __tutorialAdvanceTimer = null;
    if (!tutorialState.active) return;
    if (tutorialState.step !== idx) return;      // шаг уже сменился
    if (TUTORIAL_STEPS[idx] !== step) return;
    if (typeof before === 'function') before();
    advanceTutorial();
  }, delay);
}

const TUTORIAL_STEPS = [
    {
    title: t('tutorial.welcome'),
    text: t('tutorial.welcomeText'),
    selector: null,
    action: "click",
    buttonText: t('tutorial.start'),
    },
    {
    id: 's1',
    title: t('tutorial.s1_title'),
    text: t('tutorial.s1_text'),
    selector: ".tabs button:nth-child(3)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's2',
    title: t('tutorial.s2_title'),
    text: t('tutorial.s2_text'),
    selector: ".add-btn",
    action: "click",
    arrow: "top",
    },
    {
    id: 's3',
    title: t('tutorial.s3_title'),
    text: t('tutorial.s3_text'),
    selector: "#addExistingSearch",
    action: "custom",
    arrow: "bottom",
    validate: () => addExistingSelectedId === "pushups",
    },
    {
    id: 's4',
    title: t('tutorial.s4_title'),
    text: t('tutorial.s4_text'),
    selector: ".add-day[value=\"1\"]",
    action: "click",
    arrow: "right",
    validate: () => document.querySelector('.add-day:checked') !== null,
    },
    {
    id: 's5',
    title: t('tutorial.s5_title'),
    text: t('tutorial.s5_text'),
    selector: "button[onclick=\"onbConfirmAdd()\"]",
    action: "click",
    arrow: "right",
    },
    {
    id: 's6',
    title: t('tutorial.s6_title'),
    text: t('tutorial.s6_text'),
    selector: ".pdel[onclick*=\"onbShowEdit\"]",
    action: "click",
    arrow: "right",
    },
    {
    id: 's7',
    title: t('tutorial.s7_title'),
    text: t('tutorial.s7_text'),
    selector: "#peSets",
    action: "custom",
    arrow: "right",
    noRender: true,
    validate: () => {
    const input = document.getElementById('peSets');
    return input && input.value === '3';
    },
    },
    {
    id: 's8',
    title: t('tutorial.s8_title'),
    text: t('tutorial.s8_text'),
    selector: "button[onclick*='onbSaveEdit']",
    action: "click",
    arrow: "top",
    },
    {
    id: 's9',
    title: t('tutorial.s9_title'),
    text: t('tutorial.s9_text'),
    selector: ".onb-actions .primary",
    action: "click",
    arrow: "top",
    afterAction: () => {
    const today = todayDate();
    const trainingDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
    );
    currentDate = new Date(trainingDate);
    selectedDate = new Date(trainingDate);
    calendarMonth = new Date(
    trainingDate.getFullYear(),
    trainingDate.getMonth(),
    1
    );
    const tutorialItem = onbPlan.items.find(
    item => item.id === 'pushups'
    );
    if (tutorialItem) {
    tutorialItem.schedule = tutorialItem.schedule || {};
    tutorialItem.schedule.startDate = fmt(trainingDate);
    if (tutorialItem.schedule.type === 'days') {
      const days = tutorialItem.schedule.days || [];
      if (!days.includes(trainingDate.getDay())) {
        tutorialItem.schedule.days = [
          ...days,
          trainingDate.getDay()
        ];
      }
    }
    saveOnbPlanToStore();
    }
    render();
    },
    },
    {
    id: 's10',
    title: t('tutorial.s10_title'),
    text: t('tutorial.s10_text'),
    selector: ".tabs button:nth-child(1)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's11',
    title: t('tutorial.s11_title'),
    text: t('tutorial.s11_text'),
    selector: '.ex[data-ex-id="pushups"] .set-row .set-reps-input',
    action: "custom",
    arrow: "right",
    validate: () => {
    const input = document.querySelector('.ex[data-ex-id="pushups"] .set-row .set-reps-input');
    return !!input && Number(input.value) > 0;
    },
    },
    {
    id: 's12',
    title: t('tutorial.s12_title'),
    text: t('tutorial.s12_text'),
    selector: '.ex[data-ex-id="pushups"] .set-row .set-weight-input',
    action: "custom",
    arrow: "right",
    validate: () => {
    const input = document.querySelector('.ex[data-ex-id="pushups"] .set-row .set-weight-input');
    return !!input &&
      input.value.trim() !== '' &&
      Number.isFinite(Number(input.value)) &&
      Number(input.value) >= 0;
    },
    },
    {
    id: 's13',
    title: t('tutorial.s13_title'),
    text: t('tutorial.s13_text'),
    selector: ".ex-head input[type=\"checkbox\"]",
    action: "click",
    arrow: "right",
    },
    {
    id: 's14',
    title: t('tutorial.s14_title'),
    text: t('tutorial.s14_text'),
    selector: ".tabs button:nth-child(2)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's15',
    title: t('tutorial.s15_title'),
    text: t('tutorial.s15_text'),
    selector: ".cal-grid",
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's16',
    title: t('tutorial.s16_title'),
    text: t('tutorial.s16_text'),
    selector: ".tabs button:nth-child(5)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's17',
    title: t('tutorial.s17_title'),
    text: t('tutorial.s17_text'),
    selector: ".stats-summary",
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's18',
    title: t('tutorial.s18_title'),
    text: t('tutorial.s18_text'),
    selector: ".tabs button:nth-child(3)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's19',
    title: t('tutorial.s19_title'),
    text: t('tutorial.s19_text'),
    selector: ".tabs button:nth-child(4)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's20',
    title: t('tutorial.s20_title'),
    text: t('tutorial.s20_text'),
    selector: "#searchInput",
    action: "inspect",
    arrow: "bottom",
    manualContinue: true,
    },
    {
    id: 's21',
    title: t('tutorial.s21_title'),
    text: t('tutorial.s21_text'),
    selector: ".tabs button:nth-child(1)",
    action: "click",
    arrow: "top",
    },
    {
    id: 's22',
    title: t('tutorial.s22_title'),
    text: t('tutorial.s22_text'),
    selector: ".skip-row button",
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's23',
    title: t('tutorial.s23_title'),
    text: t('tutorial.s23_text'),
    selector: ".tabs button:nth-child(6)",
    action: "click",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's24',
    title: t('tutorial.s24_title'),
    text: t('tutorial.s24_text'),
    selector: '.muscle-group[data-trainer-group="ready"] .muscle-group-header',
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's25',
    title: t('tutorial.s25_title'),
    text: t('tutorial.s25_text'),
    selector: '.muscle-group[data-trainer-group="moderate"] .muscle-group-header',
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's26',
    title: t('tutorial.s26_title'),
    text: t('tutorial.s26_text'),
    selector: '.muscle-group[data-trainer-group="high"] .muscle-group-header',
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's27',
    title: t('tutorial.s27_title'),
    text: t('tutorial.s27_text'),
    selector: '.muscle-group[data-trainer-group="rest"] .muscle-group-header',
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's28',
    title: t('tutorial.s28_title'),
    text: t('tutorial.s28_text'),
    selector: "#trainer-recommendations",
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's29',
    title: t('tutorial.s29_title'),
    text: t('tutorial.s29_text'),
    selector: "#trainer-tips",
    action: "inspect",
    arrow: "top",
    manualContinue: true,
    },
    {
    id: 's30',
    title: t('tutorial.s30_title'),
    text: t('tutorial.s30_text'),
    selector: ".tabs button:nth-child(7)",
    action: "click",
    arrow: "top",
    manualContinue: true,
    },
    {
    title: t('tutorial.congrats'),
    text: t('tutorial.congratsText'),
    selector: null,
    action: "finish",
    buttonText: t('tutorial.finish'),
    },
];
const LANG_STATE_KEY = 'trainerLangRestore';

function changeLanguagePreservingState(lang) {
  const snapshot = {
    view,
    prevView,

    currentDate: currentDate.toISOString(),
    selectedDate: selectedDate.toISOString(),
    calendarMonth: calendarMonth.toISOString(),

    tutorialState: JSON.parse(JSON.stringify(tutorialState)),
    onbPlan: JSON.parse(JSON.stringify(onbPlan)),
    wizardState: JSON.parse(JSON.stringify(wizardState)),

    onbAdding,
    onbAddType,
    onbAddSchedType,
    onbEditingIdx,
    onbAddingBlock,
    blockEditPath: [...blockEditPath],
    editingChildIdx,
    addExistingSelectedId
  };

  sessionStorage.setItem(
    LANG_STATE_KEY,
    JSON.stringify(snapshot)
  );

  setLang(lang);
}
function restoreLanguageState() {
  let snapshot = null;

  try {
    snapshot = JSON.parse(
      sessionStorage.getItem(LANG_STATE_KEY) || 'null'
    );
  } catch(e) {}

  if (!snapshot) return false;

  sessionStorage.removeItem(LANG_STATE_KEY);

  // Восстанавливаем вкладку
  view = snapshot.view || 'today';
  prevView = snapshot.prevView ?? null;

  // Восстанавливаем даты
  if (snapshot.currentDate) {
    currentDate = new Date(snapshot.currentDate);
  }

  if (snapshot.selectedDate) {
    selectedDate = new Date(snapshot.selectedDate);
  }

  if (snapshot.calendarMonth) {
    calendarMonth = new Date(snapshot.calendarMonth);
  }

  // Восстанавливаем обучение
  if (snapshot.tutorialState) {
    Object.assign(tutorialState, snapshot.tutorialState);

    // Сбрасываем только временные блокировки
    tutorialState.tries = 0;
    tutorialState.inputAdvancePending = false;
  }

  // Восстанавливаем текущий план обучения
  if (snapshot.onbPlan) {
    onbPlan = snapshot.onbPlan;
  }

  if (snapshot.wizardState) {
    Object.assign(wizardState, snapshot.wizardState);
  }

  // Восстанавливаем состояние редактора
  onbAdding = !!snapshot.onbAdding;
  onbAddType = snapshot.onbAddType || 'existing';
  onbAddSchedType = snapshot.onbAddSchedType || 'days';
  onbEditingIdx = snapshot.onbEditingIdx ?? null;
  onbAddingBlock = !!snapshot.onbAddingBlock;

  blockEditPath = Array.isArray(snapshot.blockEditPath)
    ? snapshot.blockEditPath
    : [];

  editingChildIdx = snapshot.editingChildIdx ?? null;
  addExistingSelectedId = snapshot.addExistingSelectedId || '';
  // Если обучение активно — возвращаем блокировку интерфейса
if (tutorialState.active) {
  applyTutorialBlockStyle();
}
  return true;
}

// Повторное включение блокировки интерфейса во время обучения
function applyTutorialBlockStyle() {
    document.body.classList.add('tutorial-active');
  if (document.getElementById('tutorial-block-style')) return;

  const style = document.createElement('style');
  style.id = 'tutorial-block-style';

  style.textContent = `
    #app input:not(.tutorial-highlight):not(#addExistingSearch),
    #app button:not(.tutorial-highlight),
    #app textarea:not(.tutorial-highlight) {
      pointer-events: none !important;
      opacity: 0.5;
    }

    #addExistingList,
    #addExistingList > div {
      pointer-events: auto !important;
      cursor: pointer !important;
    }
  `;

  document.head.appendChild(style);
}


function startInteractiveTutorial() {
  // Бэкап снимается ТОЛЬКО один раз. Если он уже есть (обучение перезапущено
  // после смены языка / перезагрузки) — восстанавливаем исходный, а не текущий.
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('tutorialBackup') || 'null'); } catch(e){}

  if (saved) {
    Object.assign(tutorialState, saved);
  } else {
    const backup = {
      backupLogs:           localStorage.getItem('logs'),
      backupPlan:           localStorage.getItem('ownPlan'),
      backupCustom:         localStorage.getItem('customEx'),
      backupMarkers:        localStorage.getItem('exerciseMarkers'),
      backupBW:             localStorage.getItem('bodyWeight'),
      backupPlanConfigured: localStorage.getItem('planConfigured'),
      backupView:           view
    };
    Object.assign(tutorialState, backup);
    localStorage.setItem('tutorialBackup', JSON.stringify(backup));
  }

  applyTutorialBlockStyle();

  // Дальше — как было: очистка данных и запуск
  localStorage.removeItem('logs');
  localStorage.removeItem('ownPlan');
  localStorage.setItem('planConfigured', '1');

  tutorialState.active = true;
  tutorialState.step = 0;
  view = 'custom';

  loadOnbPlanFromStore();
  syncCustomEx();
  render();
  setTimeout(() => showTutorialStep(), 300);
}


/* ---------- Плавное перемещение блоков обучения ---------- */

let tutorialStepStartRect = null;

// Запоминаем положение предыдущего блока
function rememberTutorialStepPosition(element) {
  if (!element || __reduceMotion) return;

  const rect = element.getBoundingClientRect();

  tutorialStepStartRect = {
    top: rect.top,
    left: rect.left
  };
}

// Перемещаем новый блок из старой позиции в новую
function moveTutorialStepBlock(element, targetTop, targetLeft, animate = true) {
  if (!element) return;

  const start = tutorialStepStartRect;
  tutorialStepStartRect = null;

  // Если нет предыдущего положения или отключена анимация
  if (!animate || !start || __reduceMotion) {
    element.style.transition = 'none';
    element.style.top = `${targetTop}px`;
    element.style.left = `${targetLeft}px`;

    requestAnimationFrame(() => {
      if (element.isConnected) {
        element.style.transition = '';
      }
    });

    return;
  }

  // Сначала помещаем блок в старую позицию
  element.style.position = 'fixed';
  element.style.right = 'auto';
  element.style.bottom = 'auto';
  element.style.margin = '0';

  element.style.transition = 'none';
  element.style.top = `${start.top}px`;
  element.style.left = `${start.left}px`;

  // Фиксируем начальное положение
  void element.offsetWidth;

  // Включаем плавное перемещение
  element.style.transition =
    'top 450ms cubic-bezier(0.22, 1, 0.36, 1), ' +
    'left 450ms cubic-bezier(0.22, 1, 0.36, 1)';

  requestAnimationFrame(() => {
    if (!element.isConnected) return;

    element.style.top = `${targetTop}px`;
    element.style.left = `${targetLeft}px`;
  });
}


// Создаём SVG для линии и стрелки
function ensureTutorialConnectorSvg() {
  let svg = document.getElementById('tutorial-connector-svg');

  if (!svg) {
    svg = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'svg'
    );

    svg.id = 'tutorial-connector-svg';
    svg.classList.add('tutorial-connector-svg');

    document.body.appendChild(svg);
  }

  return svg;
}


// Рисуем линию от карточки подсказки к целевому элементу
function updateTutorialConnector(card, target) {
  if (!card || !target || !card.isConnected || !target.isConnected) return;

  const svg = ensureTutorialConnectorSvg();

  const w = window.innerWidth;
  const h = window.innerHeight;

  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

  const a = card.getBoundingClientRect();
  const b = target.getBoundingClientRect();

  const targetX = b.left + b.width / 2;
  const targetY = b.top + b.height / 2;

  const cardX = a.left + a.width / 2;
  const cardY = a.top + a.height / 2;

  let startX;
  let startY;

  // Выбираем ту сторону карточки, которая ближе к элементу
  if (Math.abs(targetX - cardX) > Math.abs(targetY - cardY)) {
    startX = targetX > cardX ? a.right : a.left;
    startY = Math.max(a.top + 12, Math.min(targetY, a.bottom - 12));
  } else {
    startY = targetY > cardY ? a.bottom : a.top;
    startX = Math.max(a.left + 12, Math.min(targetX, a.right - 12));
  }

  const controlX = (startX + targetX) / 2;
  const controlY = (startY + targetY) / 2;

  svg.innerHTML = `
    <defs>
      <marker
        id="tutorial-arrowhead"
        markerWidth="10"
        markerHeight="10"
        refX="9"
        refY="5"
        orient="auto"
        markerUnits="userSpaceOnUse">
        <path d="M0 0 L10 5 L0 10 Z" fill="#6ab06a"/>
      </marker>
    </defs>

    <path
      d="M ${startX} ${startY} Q ${controlX} ${controlY} ${targetX} ${targetY}"
      fill="none"
      stroke="#6ab06a"
      stroke-width="2.5"
      stroke-linecap="round"
      marker-end="url(#tutorial-arrowhead)"
      opacity="0.95"
    />
  `;
}


// Размещаем карточку максимально далеко от элемента
function positionTutorialCallout(tooltip, target, step, animate = true) {
  const w = window.innerWidth;
  const h = window.innerHeight;

  const controls = document.querySelector('.tutorial-controls');
  const controlsTop = controls
    ? controls.getBoundingClientRect().top
    : h - 12;

  const safeTop = 12;
  const safeBottom = Math.max(safeTop + 130, controlsTop - 14);

  tooltip.style.position = 'fixed';
  tooltip.style.right = 'auto';
  tooltip.style.bottom = 'auto';
  tooltip.style.transform = 'none';

  tooltip.style.width = 'min(360px, calc(100vw - 24px))';
  tooltip.style.maxWidth = '360px';
  tooltip.style.maxHeight = Math.max(
    120,
    Math.min(Math.round(h * 0.42), safeBottom - safeTop - 12)
  ) + 'px';

  tooltip.style.boxSizing = 'border-box';
  tooltip.style.overflowY = 'auto';
  tooltip.style.margin = '0';
  tooltip.style.zIndex = '10001';

  // Ознакомительным подсказкам оставляем возможность нажать Продолжить
  tooltip.style.pointerEvents =
    step.manualContinue && step.action === 'inspect'
      ? 'auto'
      : 'none';

  const cardWidth = Math.min(360, w - 24);
  let left = Math.max(12, (w - cardWidth) / 2);

  const cardHeight = tooltip.offsetHeight;
  const topPosition = safeTop;
  const bottomPosition = Math.max(
    safeTop,
    safeBottom - cardHeight
  );

  const targetRect = target.getBoundingClientRect();
  const targetCenterY = targetRect.top + targetRect.height / 2;

  // Если элемент сверху — подсказка снизу, и наоборот
  let top = targetCenterY < h / 2
    ? bottomPosition
    : topPosition;

  const overlapsTarget = (candidateTop, candidateLeft) => {
    return (
      candidateLeft < targetRect.right + 12 &&
      candidateLeft + cardWidth > targetRect.left - 12 &&
      candidateTop < targetRect.bottom + 12 &&
      candidateTop + cardHeight > targetRect.top - 12
    );
  };

  // Если первая позиция пересекается с элементом, пробуем противоположную
  if (overlapsTarget(top, left)) {
    top = top === topPosition ? bottomPosition : topPosition;
  }

  // В крайнем случае ставим карточку сбоку
  if (overlapsTarget(top, left)) {
    left = targetRect.left > w / 2
      ? 12
      : Math.max(12, w - cardWidth - 12);

    top = Math.max(
      safeTop,
      Math.min(
        targetCenterY - cardHeight / 2,
        safeBottom - cardHeight
      )
    );
  }

  moveTutorialStepBlock(tooltip, top, left, animate);

  // Следим за стрелкой, пока карточка плавно перемещается
  const started = Date.now();

  const track = () => {
    if (!tooltip.isConnected || !target.isConnected) return;

    updateTutorialConnector(tooltip, target);

    if (Date.now() - started < 520) {
      requestAnimationFrame(track);
    }
  };

  requestAnimationFrame(track);
}


function showTutorialStep() {
  if (!tutorialState.active) return;
  cancelTutorialAdvance();          // <-- добавить
  applyTutorialBlockStyle();
  const step = TUTORIAL_STEPS[tutorialState.step];
  if (!step) return;
  
  // Сохраняем положение предыдущей подсказки
const oldTooltip = document.querySelector('.tutorial-tooltip');

if (oldTooltip && !tutorialStepStartRect) {
  rememberTutorialStepPosition(oldTooltip);
}


// Убираем старые подсказки, стрелки и нижнюю панель
document.querySelectorAll(
  '.tutorial-tooltip, .tutorial-controls, .tutorial-skip-btn, .tutorial-connector-svg'
).forEach(el => el.remove());

document.querySelectorAll('.tutorial-highlight')
  .forEach(el => el.classList.remove('tutorial-highlight'));

// Нижняя панель управления обучением
const controls = document.createElement('div');
controls.className = 'tutorial-controls';

// Кнопка пропуска обучения
const skipBtn = document.createElement('button');
skipBtn.className = 'tutorial-skip-btn';
skipBtn.textContent = t('common.skipTutorial');

skipBtn.onclick = (e) => {
  e.stopPropagation();
  finishTutorial();
};

controls.appendChild(skipBtn);

// Переключение языка
const langBtn = document.createElement('button');
langBtn.className = 'tutorial-skip-btn';

langBtn.style.background = '#2a4a5a';
langBtn.style.borderColor = '#3a6a7a';
langBtn.style.color = '#9cf';

const curLang = getLang();
langBtn.textContent = curLang === 'en' ? '🌐 English' : '🌐 Русский';

langBtn.onclick = (e) => {
  e.stopPropagation();

  const newLang = getLang() === 'ru' ? 'en' : 'ru';
  changeLanguagePreservingState(newLang);
};

controls.appendChild(langBtn);
document.body.appendChild(controls);


  if (!step.selector) {
    showTutorialModal(step);
    return;
  }

  setTimeout(() => {
        const el = document.querySelector(step.selector);
    if (!el) {
      tutorialState.tries = (tutorialState.tries || 0) + 1;
      // Если элемент не появился за 10 попыток (~2 сек) — пропускаем шаг, а не зависаем
      if (tutorialState.tries > 50) { // Увеличили с 10 до 50 (~10 сек ожидания)
  console.warn('Обучение: элемент не найден, пропускаю шаг', step.title, step.selector);
  tutorialState.tries = 0;
  advanceTutorial();
  return;
}
      setTimeout(() => showTutorialStep(), 200);
      return;
    }
    tutorialState.tries = 0;
    el.classList.add('tutorial-highlight');

    // Создаем подсказку
    const tooltip = document.createElement('div');
    tooltip.className = 'tutorial-tooltip';
    tooltip.innerHTML = `<strong style="color:#9f9">${step.title}</strong><br>${step.text}`;
    // Кнопка ручного продолжения для ознакомительных шагов
if (step.manualContinue && step.action === "inspect") {
  const continueBtn = document.createElement('button');

  continueBtn.type = 'button';
  continueBtn.textContent = t('common.continue');

  continueBtn.style.cssText = `
    display:block;
    width:100%;
    margin-top:12px;
    padding:9px;
    background:#2a5a2a;
    border:1px solid #3a7a3a;
    border-radius:7px;
    color:#9f9;
    cursor:pointer;
    font-size:14px;
  `;
  continueBtn.style.pointerEvents = 'auto';

  continueBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    advanceTutorial();
  });

  tooltip.appendChild(continueBtn);
}
    document.body.appendChild(tooltip);

    
// Позиционируем подсказку в свободной области и рисуем стрелку
const updateTooltipPos = (animate = true) => {
  positionTutorialCallout(tooltip, el, step, animate);
};



    updateTooltipPos();

    // Обновляем позицию при скролле и изменении размера окна
    if (window.tutorialTooltipHandler) {
      window.removeEventListener('scroll', window.tutorialTooltipHandler, true);
      window.removeEventListener('resize', window.tutorialTooltipHandler);
    }
    window.tutorialTooltipHandler = () => updateTooltipPos(false);
    window.addEventListener('scroll', window.tutorialTooltipHandler, true);
    window.addEventListener('resize', window.tutorialTooltipHandler);

    // Для шага с поиском — автофокус и авто-ввод
if (step.selector === "#addExistingSearch") {
  el.focus();
  el.value = '';
  setTimeout(() => {
    el.value = getLang() === 'ru' ? 'отжим' : 'push';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, 300);
}

// Выполняем кастомное действие, если оно есть
if (step.customAction) {
  setTimeout(() => step.customAction(), 300);
}

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 100);
}

function showTutorialModal(step) {
  const old = document.getElementById('tutorial-modal');
  if (old) old.remove();
  
  const isLast = step.action === 'finish';
  const isFirst = tutorialState.step === 0;
  
  const html = `
    <div id="tutorial-modal" style="position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:10000;display:flex;align-items:center;justify-content:center">
      <div style="background:#1a1a1a;border:2px solid #6ab06a;border-radius:16px;width:90%;max-width:420px;padding:24px;text-align:center">
        <div style="font-size:14px;color:#6ab06a;margin-bottom:8px">${t('tutorial.step',{n:tutorialState.step+1,total:TUTORIAL_STEPS.length})}</div>
        <h2 style="margin:0 0 12px;color:#e8e8e8;font-size:20px">${step.title}</h2>
        <p style="color:#ccc;font-size:14px;line-height:1.6;margin-bottom:24px;white-space:pre-line;text-align:left">${step.text}</p>
        <button class="mini-btn" style="width:100%;padding:12px;font-size:15px;background:#2a5a2a;border-color:#3a7a3a" onclick="onTutorialModalAction()">
          ${step.buttonText || (isFirst ? t('tutorial.gotIt') : t('common.continue'))}
        </button>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);

// Если есть предыдущий шаг — плавно перемещаем окно
const modal = document.getElementById('tutorial-modal');
const card = modal?.firstElementChild;

if (card && tutorialStepStartRect) {
  const target = card.getBoundingClientRect();

  moveTutorialStepBlock(
    card,
    target.top,
    target.left
  );
}
}

function onTutorialModalAction() {
  const step = TUTORIAL_STEPS[tutorialState.step];
  if (step.action === 'finish') {
    finishTutorial();
    return;
  }
  tutorialState.step++;
  const modal = document.getElementById('tutorial-modal');

// Сохраняем положение центрального окна обучения
if (modal && modal.firstElementChild) {
  rememberTutorialStepPosition(modal.firstElementChild);
}

if (modal) modal.remove();
  render();
  setTimeout(() => showTutorialStep(), 200);
}


function advanceTutorial() {
  if (!tutorialState.active) return;
  cancelTutorialAdvance();          // <-- добавить
  const step = TUTORIAL_STEPS[tutorialState.step];

  if (step.validate && !step.validate()) return;

  tutorialState.step++;
  tutorialState.tries = 0;

  if (tutorialState.step >= TUTORIAL_STEPS.length) {
    finishTutorial();
    return;
  }

  // Запоминаем положение текущего блока перед переходом
const currentTooltip = document.querySelector('.tutorial-tooltip');

if (currentTooltip) {
  rememberTutorialStepPosition(currentTooltip);
}

// Убираем только выделение элемента
document.querySelectorAll('.tutorial-highlight')
  .forEach(el => el.classList.remove('tutorial-highlight'));

// Сам блок подсказки пока удаляем:
// следующая подсказка появится в его старом положении

  const nextStep = TUTORIAL_STEPS[tutorialState.step];

  // Если у текущего или следующего шага стоит noRender — не перерисовываем интерфейс,
  // иначе введённые в форму значения сбросятся
  const skipRender = (step && step.noRender) || (nextStep && nextStep.noRender)
    || (nextStep && (nextStep.id === 's4' || nextStep.id === 's5'));

  if (skipRender) {
    setTimeout(() => showTutorialStep(), 200);
  } else {
    render();
    setTimeout(() => showTutorialStep(), 200);
  }
}

function finishTutorial() {
  cancelTutorialAdvance();          // <-- добавить
  tutorialState.active = false;

  // Убираем все элементы обучения
  document.querySelectorAll(
  '.tutorial-highlight, .tutorial-tooltip, .tutorial-controls, .tutorial-skip-btn, .tutorial-connector-svg, #tutorial-modal'
).forEach(el => el.remove());

document.body.classList.remove('tutorial-active');

  // Убираем слушатели скролла/ресайза
  if (window.tutorialTooltipHandler) {
    window.removeEventListener('scroll', window.tutorialTooltipHandler, true);
    window.removeEventListener('resize', window.tutorialTooltipHandler);
    window.tutorialTooltipHandler = null;
  }

  // Убираем стиль блокировки лишних кнопок
  const blockStyle = document.getElementById('tutorial-block-style');
  if (blockStyle) blockStyle.remove();

  // Восстанавливаем данные
  if (tutorialState.backupLogs !== null) localStorage.setItem('logs', tutorialState.backupLogs);
  else localStorage.removeItem('logs');
  if (tutorialState.backupPlan !== null) localStorage.setItem('ownPlan', tutorialState.backupPlan);
  else localStorage.removeItem('ownPlan');
  if (tutorialState.backupCustom !== null) localStorage.setItem('customEx', tutorialState.backupCustom);
  else localStorage.removeItem('customEx');
  if (tutorialState.backupMarkers !== null) localStorage.setItem('exerciseMarkers', tutorialState.backupMarkers);
  else localStorage.removeItem('exerciseMarkers');
  if (tutorialState.backupBW !== null) localStorage.setItem('bodyWeight', tutorialState.backupBW);
  else localStorage.removeItem('bodyWeight');
  if (tutorialState.backupPlanConfigured !== null) localStorage.setItem('planConfigured', tutorialState.backupPlanConfigured);
  else localStorage.removeItem('planConfigured');

    // Бэкап больше не нужен
  const needsMasterSetup = (tutorialState.backupPlanConfigured === null);
  localStorage.removeItem('tutorialBackup');

  if (needsMasterSetup) {
    wizardState.mode = null;
    wizardState.step = 0;
    view = 'onboarding';
  } else {
    view = tutorialState.backupView || 'today';
  }

  localStorage.setItem('tutorialSeen', '1');
  loadOnbPlanFromStore();
  syncCustomEx();
  render();
  if (!needsMasterSetup && !localStorage.getItem('bodyWeight')) {
  setTimeout(showBodyWeightPrompt, 300);
} else if (!needsMasterSetup) {
  setTimeout(maybeShowTournamentDailyPopup, 400);
}

  if (!needsMasterSetup && !localStorage.getItem('bodyWeight')) {
    setTimeout(showBodyWeightPrompt, 300);
  }
  queueChangelogCheck(700);
}

function showTutorial() {
  startInteractiveTutorial();
}

function renderSettings(){
  const currentBW = parseFloat(localStorage.getItem('bodyWeight')) || 75;
  const last = localStorage.getItem('lastBackupDate');
  let lastLine, warn = '';
  if(last){
    const days = Math.floor((todayDate() - new Date(last+'T00:00:00'))/86400000);
    lastLine = `${t('settings.lastBackup')} ${last} (${days === 0 ? t('settings.today') : t('settings.daysAgo', {n: days})})`;
    if(days >= 14) warn = `<div class="ex-last" style="color:#e8a860">${t('settings.backupWarning')}</div>`;
  } else {
    lastLine = t('settings.noBackup');
    warn = `<div class="ex-last" style="color:#e8a860">${t('settings.noBackupWarn')}</div>`;
  }
  const currentLang = getLang();
  let html = renderTabs();
  html += `<div class="header"><span>${t('settings.title')}</span></div>
  <div class="ex" style="margin-top:12px">
    <h3>${t('settings.language')}</h3>
    <p style="font-size:13px;color:#888;margin-bottom:8px">${t('settings.languageDesc')}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
<button class="mini-btn"
  style="${currentLang==='ru'?'background:#2a5a2a;border-color:#3a7a3a;color:#9f9':''}"
  onclick="changeLanguagePreservingState('ru')">
  Русский
</button>
<button class="mini-btn"
  style="${currentLang==='en'?'background:#2a5a2a;border-color:#3a7a3a;color:#9f9':''}"
  onclick="changeLanguagePreservingState('en')">
  English
</button>	</div>
  </div>
  <div class="ex" style="margin-top:12px">
    <h3>${t('settings.bodyWeight')}</h3>
<p style="font-size:13px;color:#888;margin-bottom:8px">${t('settings.bodyWeightDesc')}</p>
<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
<input type="number" id="settings-bodyweight" value="${currentBW}" min="30" max="250" step="0.5" style="width:100px;padding:8px;border-radius:6px;border:1px solid #ccc">
<span>${t('common.kg')}</span>
<button class="mini-btn" onclick="saveBodyWeight()">${t('settings.save')}</button>
</div>
<div style="font-size:11px;color:#777;margin-bottom:4px">${bwText(
'Сохранение записывает вес на сегодня. Прошлые тренировки считаются по весу, действовавшему в их дату.',
'Saving records today’s weight. Past workouts are calculated with the weight in effect on their date.'
)}</div>
${renderBodyWeightHistoryHtml()}
  </div>
  <h2>${t('settings.tutorial')}</h2>
  <div class="ex">
    <div class="ex-last">${t('settings.tutorialDesc')}</div>
    <button class="mini-btn" style="margin-top:8px;background:#2a4a5a;border-color:#3a6a7a" onclick="showTutorial()">${t('settings.startTutorial')}</button>
  </div>
  <h2>${t('settings.about')}</h2>
  <div class="ex">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div>
        <div style="color:#e8e8e8;font-size:14px">${t('settings.version')} <strong>${APP_VERSION}</strong></div>
        <div style="color:#888;font-size:12px;margin-top:2px">${t('settings.changelogCount', {n: CHANGELOG.length})}</div>
      </div>
            <button class="mini-btn" onclick="openChangelogAll()" style="padding:8px 14px;background:#2a4a5a;border-color:#3a6a7a">${t('settings.changelog')}</button>
    </div>

    <a
      href="https://t.me/hodxd"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="${getLang() === 'ru' ? 'Связаться с разработчиком в Telegram' : 'Contact the developer on Telegram'}"
      style="
        display:flex;
        align-items:center;
        gap:10px;
        margin-top:12px;
        padding:11px 12px;
        border:1px solid #31536a;
        border-radius:9px;
        background:#182a35;
        color:#e8f5fb;
        text-decoration:none;
      "
    >
      <svg
        viewBox="0 0 24 24"
        width="26"
        height="26"
        style="flex-shrink:0"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="12" fill="#229ED9"/>
        <path
          fill="#fff"
          d="M18.9 6.3 16.8 17c-.16.76-.6.95-1.22.59l-3.4-2.5-1.64 1.58c-.18.18-.33.33-.67.33l.24-3.45 6.28-5.67c.27-.24-.06-.37-.42-.13L8.2 12.7 4.83 11.65c-.73-.23-.75-.73.15-1.08L18.15 5.5c.61-.23 1.14.14.94.8z"
        />
      </svg>

      <span style="display:flex;flex-direction:column;gap:3px;min-width:0">
        <strong style="font-size:14px">
          ${t('settings.developerContact')}
        </strong>
        <span style="font-size:12px;color:#9bb8c8">
          ${t('settings.developerContactDesc')}
        </span>
      </span>

      <span style="margin-left:auto;color:#8cb4ca;font-size:18px">↗</span>
    </a>
  </div>
  <h2>${t('settings.data')}</h2>
  <div class="ex">
    <div class="ex-last">${lastLine}</div>
    ${warn}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
      <button class="mini-btn" style="background:#2a5a2a;border-color:#3a7a3a" onclick="exportData()">${t('settings.download')}</button>
      <button class="mini-btn" onclick="importData()">${t('settings.upload')}</button>
      <button class="mini-btn" style="background:#5a2a2a;border-color:#7a3a3a" onclick="resetAll()">${t('settings.reset')}</button>
    </div>
    <input type="file" id="import-file" accept=".json,application/json" style="display:none" onchange="handleImportFile(event)">
  </div>`;
  document.getElementById('app').innerHTML = html;
}

function saveBodyWeight(){
const input = document.getElementById('settings-bodyweight');
if(!input) return;
const val = parseFloat(input.value);
if(val >= 30 && val <= 250){
setBodyWeightEntry(fmt(todayDate()), val);
syncCreditsFromLogs();
showToast(t('settings.weightSaved'));
render();
} else {
alert(t('settings.weightInvalid'));
}
}

function showBodyWeightPrompt(){
    if(localStorage.getItem('bodyWeight')) return;
    const modal = document.createElement('div');
    modal.id = 'bw-prompt-modal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:9999';
    modal.innerHTML = `<div style="background:#1e1e1e;padding:24px;border-radius:12px;max-width:320px;width:90%;text-align:center;border:1px solid #333">
     <h3 style="margin-top:0;color:#fff">${t('bw.welcome')}</h3>
     <p style="color:#ccc;font-size:14px;margin-bottom:16px">${t('bw.prompt')}</p>
     <input type="number" id="onboard-bodyweight" value="75" min="30" max="250" step="0.5" style="width:100%;padding:10px;border-radius:6px;border:1px solid #444;background:#2a2a2a;color:#fff;font-size:16px;margin-bottom:16px;text-align:center">
     <button class="mini-btn" style="width:100%;padding:10px;font-size:16px;background:#2a5a2a;border-color:#3a7a3a" onclick="saveOnboardBodyWeight()">${t('bw.start')}</button>
    </div>`;
    document.body.appendChild(modal);
}

function saveOnboardBodyWeight(){
const input = document.getElementById('onboard-bodyweight');
const val = parseFloat(input.value);
if(val >= 30 && val <= 250){
setBodyWeightEntry(fmt(todayDate()), val);
const modal = document.getElementById('bw-prompt-modal');
animateModalClose(modal);
syncCreditsFromLogs();
render();
setTimeout(() => {
if(!maybeShowChangelogPopup()) maybeShowTournamentDailyPopup();
}, 350);
} else {
alert(t('settings.weightInvalid'));
}
}

/* ============================================================
   ПРОПОРЦИОНАЛЬНОСТЬ ТЕЛА
   ------------------------------------------------------------
   Погрешность зафиксирована: 40% (порог нормы = 60% от лидера).
   Коэффициенты получены из стандартных силовых нормативов
   (средний мужчина 75 кг) × доля мышцы из exercises.js × режим веса.

   Примеры расчёта:
     Подтягивания обратным хватом 75+10=85: бицепс 70% → 59.5, широчайшие 90% → 76.5
     Брусья 75×0.95+20=91: трицепс 70% → 63.7, грудь 75% → 68.3
     Приседания 100: квадрицепс 70% → 70
     Румынская тяга 90: бицепс бедра 75% → 67.5
     Ягодичный мост 100: ягодицы 78% → 78
     Подъём на носки 71+40=111: икры 85% → 94
     Шраги 100: трапеции 90% → 90
     Становая 130: разгибатели спины 65% → 84.5
     Тяга к поясу сидя 70: ромбовидные 75% → 52.5
     Сведение ног 65: приводящие 90% → 58.5
     Разведение ног 55: отводящие 82% → 45
     Обратные разведения 40: задние дельты 85% → 34
     Тяга к подбородку 45: средняя дельта 60% → 27
     Жим лёжа 80: передняя дельта 60% → 48
     Отжимания с протракцией 49: зубчатая 85% → 41
     Наклон в сторону 25×2=50: косые 70% → 35, квадратная 80% → 40
     Скручивания на блоке 40: прямая живота 85% → 34
     Фермерская 32×2=64: сгибатели запястья 55% → 35
     Толстая рукоятка 60: сгибатели пальцев 75% → 45

   k = 60 / (типичное значение мышцы). Общий множитель сокращается
   при сравнении — важна только пропорция между мышцами.
   tier 'small' — мелкие мышцы: калиброваны по изоляции,
   лидером не становятся.
============================================================ */
const PROPORTION_COEF = {
  // Руки
  biceps:{k:1.00,tier:'main'},          // S 1.00
  triceps:{k:0.90,tier:'main'},         // S 1.10
  brachialis:{k:1.30,tier:'main'},      // S 0.77  (было 1.50 — ложный лидер)
  brachioradialis:{k:1.60,tier:'main'}, // S 0.63  (было 2.15 — ложный лидер)
  coracobrachialis:{k:2.60,tier:'small'},
  // Спина
  lats:{k:0.78,tier:'main'},            // S 1.28
  traps:{k:0.67,tier:'main'},           // S 1.50
  rhomboids:{k:1.15,tier:'main'},       // S 0.87
  levator_scapulae:{k:1.35,tier:'main'},// S 0.74
  erectors:{k:0.74,tier:'main'},        // S 1.35 (тяга 1.25× приседа)
  ql:{k:1.50,tier:'main'},              // S 0.67
  teres:{k:1.40,tier:'main'},           // S 0.71  (было 1.65 — ложный лидер)
  // Грудь
  pectoralis_major:{k:0.90,tier:'main'},// S 1.11 (жим 0.78 приседа)
  pectoralis_minor:{k:2.20,tier:'small'},
  serratus:{k:1.45,tier:'main'},        // S 0.69
  intercostals:{k:5.00,tier:'small'},
  // Плечи
  front_delts:{k:1.28,tier:'main'},     // S 0.78
  side_delts:{k:2.20,tier:'main'},      // S 0.45
  rear_delts:{k:1.75,tier:'main'},      // S 0.57
  rotator_cuff:{k:5.90,tier:'small'},   // ER ≈ 0.1 жима
  // Ноги
  quads:{k:0.86,tier:'main'},           // S 1.16
  glutes:{k:0.77,tier:'main'},          // S 1.30
  hamstrings:{k:0.90,tier:'main'},      // S 1.11 (РТ, не сгибание колена)
  adductors:{k:1.05,tier:'main'},       // S 0.95
  abductors:{k:1.35,tier:'main'},       // S 0.74 (ABD/ADD≈0.75)
  calves:{k:0.64,tier:'main'},          // S 1.56
  foot:{k:1.40,tier:'small'},
  // Кор
  rectus_abdominis:{k:1.70,tier:'main'},// S 0.59
  obliques:{k:1.70,tier:'main'},        // S 0.59
  iliopsoas:{k:3.50,tier:'main'},       // S 0.29
  transverse:{k:3.75,tier:'small'},
  pelvic_floor:{k:4.00,tier:'small'},
  // Предплечья и кисть (мелкие — без изменений)
  fcr:{k:1.70,tier:'main'}, fcu:{k:1.70,tier:'main'},
  fds:{k:1.35,tier:'main'}, fdp:{k:1.35,tier:'main'},
  ecrl:{k:5.60,tier:'small'}, ecrb:{k:6.10,tier:'small'}, ecu:{k:5.00,tier:'small'},
  supinator:{k:5.00,tier:'small'}, pronators:{k:4.70,tier:'small'},
  fpl:{k:6.70,tier:'small'}, finger_extensors:{k:4.80,tier:'small'},
  ei:{k:11.0,tier:'small'}, edm:{k:16.5,tier:'small'},
  apl:{k:15.0,tier:'small'}, thumb_extensors:{k:12.0,tier:'small'},
  fpb:{k:3.60,tier:'small'}, apb:{k:11.0,tier:'small'},
  opponens_pollicis:{k:11.0,tier:'small'}, adductor_pollicis:{k:8.30,tier:'small'},
  adm:{k:18.0,tier:'small'}, fdm:{k:18.0,tier:'small'},
  opponens_digiti_minimi:{k:15.0,tier:'small'},
  lumbricals:{k:20.0,tier:'small'}, interossei:{k:13.0,tier:'small'},
  // Шея
  scm:{k:9.00,tier:'small'},
  scalenes:{k:7.50,tier:'small'},
  neck_extensors:{k:6.50,tier:'small'}, // разгиб/сгиб шеи ≈ 1.4 (было 1.2)
};

// Фиксированная погрешность модели. Не настраивается пользователем.
const PROPORTION_TOLERANCE = 0.40;
const PROPORTION_SMALL_KEY = 'proportionShowSmallV1';
const PROPORTION_TARGET_REPS = 12;

// Старая настройка погрешности больше не используется
try{ localStorage.removeItem('proportionToleranceV1'); }catch(e){}


let proportionShowSmall = (function(){
  try{ return localStorage.getItem(PROPORTION_SMALL_KEY)==='1'; }catch(e){ return false; }
})();
let proportionOpen = { lagging:true, ok:false, nodata:false };

function propText(ru,en){ return getLang()==='ru' ? ru : en; }
function propNum(v){ return String(Math.round((Number(v)||0)*10)/10); }

function propRoundWeight(w){
  const n = Number(w) || 0;
  if(n >= 20) return Math.ceil(n/2.5)*2.5;
  if(n >= 5)  return Math.ceil(n);
  return Math.ceil(n*2)/2;
}

function propColor(ratio, th){
  if(ratio >= th)        return '#6ab06a';
  if(ratio >= th - 0.15) return '#e8c44d';
  if(ratio >= th - 0.30) return '#e8a860';
  return '#e85a5a';
}

function proportionRerender(){
  const y = window.scrollY || 0;
  render();
  requestAnimationFrame(() => window.scrollTo(0, y));
}
function toggleProportionSmall(){
  proportionShowSmall = !proportionShowSmall;
  try{ localStorage.setItem(PROPORTION_SMALL_KEY, proportionShowSmall?'1':'0'); }catch(e){}
  proportionRerender();
}
function toggleProportionSection(key){
  const el = document.getElementById('prop-body-'+key);
  if(!el) return;
  const header = el.previousElementSibling;
  const hidden = el.style.display === 'none';
  proportionOpen[key] = hidden;
  slideToggle(el, hidden);
  if(header) header.classList.toggle('open', hidden);
}

function addProportionExercise(exId){
  if(!EX[exId]) return;
  const dateStr = fmt(todayDate());
  const dayLog = store.logs[dateStr] || {};
  const inLog = Object.entries(dayLog).some(([k,v]) =>
    !k.startsWith('_') && v && logBaseId(k) === exId);
  const plan = getPlan(todayDate());
  const inPlan = (plan.main || []).some(k => logBaseId(k) === exId);
  if(inLog || inPlan){
    showToast(propText('Уже есть в сегодняшней тренировке','Already in today’s workout'), 'warn');
    return;
  }
  const logs = store.logs;
  logs[dateStr] = logs[dateStr] || {};
  let n = 1, key;
  do { key = exId + '*' + n; n++; } while(logs[dateStr][key]);
  logs[dateStr][key] = { adHoc:true };
  store.logs = logs;
  showToast(propText('Добавлено сегодня: ','Added for today: ') + getExerciseName(exId));
  proportionRerender();
}

/* ---------- Подбор упражнений с конкретным весом ---------- */
function buildProportionExIndex(){
const stats = getChallengeExerciseStats();
const own = ownPlanStore.get();
const planIds = new Set();
if(own && own.enabled){
(own.items || []).forEach(it => planIds.add(it.id));
(own.blocks || []).forEach(b =>
getBlockExercises(b, own.blocks || []).forEach(id => planIds.add(id)));
}
const index = [];
Object.entries(EX).forEach(([id, ex]) => {
if(!ex || ex.app) return;
const muscles = getMusclesFromEx(ex);
if(!muscles.length) return;
const mode = getWeightMode(id);
const st = stats[id] || null;
index.push({
id, name:getExerciseName(id), mode, muscles,
mult: mode === 'one' ? 2 : 1,
bwEff: mode === 'bodyweight' ? getEffectiveBodyWeight(ex, id) : 0,
group: (st && st.maxReps > 0) ? 0 : (planIds.has(id) ? 1 : 2),
knownW: st ? Number(st.maxWeight) || 0 : 0,
knownR: st ? Number(st.maxReps) || 0 : 0,
time: isTimeExercise(id)
});
});
return index;
}

function getProportionTargets(index, muscleId, needKg, limit, minShare){
const reps = PROPORTION_TARGET_REPS;
const factor = 1 + effectiveReps(reps) / E1RM_CONFIG.divisor;
const kg = t('common.kg');
const minS = minShare || 0.35;
const out = [];
index.forEach(item => {
const m = item.muscles.find(x => x.id === muscleId);
if(!m) return;
const done = item.group === 0;
if(m.loadFactor < minS && !done) return;
const needBase1RM = needKg / (m.loadFactor * item.mult);
if(!(needBase1RM > 0)) return;
const workBase = needBase1RM / factor;
const unit = item.time ? propText('сек','sec') : t('common.reps');
const perUnit = item.time ? SECONDS_PER_REP : 1;
let now = '';
if(item.knownR > 0){
const w = item.knownW > 0 ? propNum(item.knownW) + ' ' + kg : t('misc.ownWeight');
now = propText('рекорд ','best ') + w + ' · ' + propNum(item.knownR) + ' ' + unit;
}
let text = '', note = '', repsOut = reps;
if(item.mode === 'bodyweight'){
const added = workBase - item.bwEff;
if(added >= 1){
text = '+' + propNum(propRoundWeight(added)) + ' ' + kg + ' × ' + (reps * perUnit) + ' ' + unit;
note = propText('доп. вес','added weight');
} else {
let nr = repsForTarget1RM(item.bwEff, needBase1RM);
if(nr === null || nr > 30){
if(!done) return;
nr = 30;
}
nr = Math.max(2, Math.min(30, nr));
repsOut = nr;
text = t('misc.ownWeight') + ' × ' + (nr * perUnit) + ' ' + unit;
}
} else {
text = propNum(propRoundWeight(workBase)) + ' ' + kg + ' × ' + (reps * perUnit) + ' ' + unit;
if(item.mode === 'one') note = propText('на сторону','per side');
}
out.push({
id:item.id, name:item.name, text, reps:repsOut,
sub:[note, now].filter(Boolean).join(' · '),
group:item.group, share:m.loadFactor
});
});
out.sort((a,b) =>
b.share - a.share ||
a.name.localeCompare(b.name, getLang()));
const result = [];
const bestDone = out.find(x => x.group === 0);
if(bestDone) result.push(bestDone);
for(const cand of out){
if(result.length >= (limit || 3)) break;
if(result.some(r => r.id === cand.id)) continue;
result.push(cand);
}
return result;
}

/* ---------- Расчёт ---------- */
function computeBodyProportion(){
  const values = getMaxWeightByMuscle();
  const rows = [];
  Object.entries(PROPORTION_COEF).forEach(([id,cfg]) => {
    if(!(id in MUSCLE_BY_ID)) return;
    const value = Number(values[id]) || 0;
    rows.push({
      id, name:getMuscleName(id), tier:cfg.tier, k:cfg.k,
      value, vp:value*cfg.k, hasData:value>0
    });
  });

  const withData = rows.filter(r => r.hasData);
  const mainPool = withData.filter(r => r.tier === 'main');
  const refPool  = mainPool.length ? mainPool : withData;
  const leader = refPool.reduce((b,r) => (!b || r.vp > b.vp) ? r : b, null);

  const th = 1 - PROPORTION_TOLERANCE;
  const compared = withData.filter(r => proportionShowSmall || r.tier === 'main');

  const list = compared.map(r => {
    const ratio  = leader ? r.vp / leader.vp : 0;
    const needVp = leader ? th * leader.vp : 0;
    return { ...r, ratio, needKg: needVp / r.k };
  });

  const lagging = list
    .filter(r => leader && r.id !== leader.id && r.ratio < th)
    .sort((a,b) => a.ratio - b.ratio);
  const ok = list
    .filter(r => !leader || r.id === leader.id || r.ratio >= th)
    .sort((a,b) => b.ratio - a.ratio);
  const noData = rows.filter(r => !r.hasData && (proportionShowSmall || r.tier === 'main'));

  if(lagging.length){
const index = buildProportionExIndex();
lagging.forEach(r => {
r.targets = getProportionTargets(index, r.id, r.needKg, 3);
if(!r.targets.length){
r.targets = getProportionTargets(index, r.id, r.needKg, 3, 0.15);
}
});
}

  return { leader, lagging, ok, noData, th, total:list.length };
}

/* ---------- Отрисовка ---------- */
function propBarHtml(r, th, isLeader){
  const pct   = Math.round(r.ratio * 100);
  const color = isLeader ? '#e4c77f' : propColor(r.ratio, th);
  const width = Math.max(2, Math.min(100, pct));
  return `<div class="prop-row-top">
      <span>${escapeHtml(r.name)}${isLeader ? ' <em class="prop-crown">★</em>' : ''}</span>
      <strong style="color:${color}">${pct}%</strong>
    </div>
    <div class="prop-track">
      <div class="prop-fill" style="width:${width}%;background:${color}"></div>
      <i class="prop-limit" style="left:${Math.round(th*100)}%"></i>
    </div>`;
}

function renderProportionLagRow(r, th){
  const targets = r.targets || [];
  const list = targets.length
    ? targets.map(tg => `
      <div class="prop-target">
        <span class="prop-target-name">${escapeHtml(tg.name)}</span>
        <strong class="prop-target-val">${escapeHtml(tg.text)}</strong>
        <button type="button" class="prop-add" title="${propText('Добавить в сегодняшнюю тренировку','Add to today’s workout')}"
          onclick="addProportionExercise('${tg.id}')">＋</button>
        ${tg.sub ? `<i class="prop-target-sub">${escapeHtml(tg.sub)}</i>` : ''}
      </div>`).join('')
    : `<div class="prop-empty">${gt('noSuitableExercises')}</div>`;

  return `<div class="prop-row">
    ${propBarHtml(r, th, false)}
    <div class="prop-meta">${propText(
      `Дотянуть до ${Math.round(th*100)}% — подойдёт:`,
      `Reach ${Math.round(th*100)}% with:`)}</div>
    <div class="prop-targets">${list}</div>
  </div>`;
}

function renderProportionOkRow(r, th, isLeader){
  return `<div class="prop-row">
    ${propBarHtml(r, th, isLeader)}
    ${isLeader ? `<div class="prop-meta">${propText('Ваша самая развитая мышца','Your most developed muscle')}</div>` : ''}
  </div>`;
}

function renderProportionSection(prop){
  const thPct  = Math.round(prop.th * 100);
  const tolPct = Math.round(PROPORTION_TOLERANCE * 100);
  let html = `<h2>${propText('⚖️ Пропорции тела','⚖️ Body proportions')}</h2>`;

  if(!prop.leader){
    return html + `<div class="ex" style="color:#888;font-size:13px">${propText(
      'Запишите несколько подходов с весом — и здесь появится сравнение мышц и подбор упражнений.',
      'Log a few sets — muscle comparison and exercise targets will appear here.')}</div>`;
  }

  html += `<div class="ex" style="padding:13px">
    <div class="prop-ref">
      <small>${propText('Самая развитая мышца','Most developed muscle')}</small>
      <strong>${escapeHtml(prop.leader.name)}</strong>
      <i>${propText(
        `Остальные мышцы сравниваются с ней с поправкой на их природную силу. Отстаёт та, что ниже ${thPct}%.`,
        `Other muscles are compared with it, adjusted for their natural strength. Below ${thPct}% counts as lagging.`)}</i>
    </div>
    <div class="prop-controls">
      <span class="prop-fixed" title="${propText('Значение фиксированное','Fixed value')}">
        ${propText('Погрешность','Tolerance')} <b>${tolPct}%</b>
      </span>
      <button type="button" class="prop-chip${proportionShowSmall?' on':''}" onclick="toggleProportionSmall()">
        <i></i>${propText('Мелкие мышцы','Small muscles')}
      </button>
    </div>`;

  if(prop.lagging.length){
html += `<div class="prop-group-header${proportionOpen.lagging?' open':''}" onclick="toggleProportionSection('lagging')"> <span class="prop-arrow">▸</span> <span>${propText('Отстают','Lagging')}</span> <span class="prop-count">${prop.lagging.length}</span> </div> <div id="prop-body-lagging" style="display:${proportionOpen.lagging?'block':'none'}"> ${prop.lagging.map(r => renderProportionLagRow(r, prop.th)).join('')} </div>`;
} else {
html += `<div class="prop-empty">${propText(`Ни одна мышца не проседает ниже ${thPct}%.`,`No muscle falls below ${thPct}%.`)}</div>`;
}

  html += `<div class="prop-group-header${proportionOpen.ok?' open':''}" onclick="toggleProportionSection('ok')">
      <span class="prop-arrow">▸</span>
      <span>${propText('В норме','Within norm')}</span>
      <span class="prop-count">${prop.ok.length}</span>
    </div>
    <div id="prop-body-ok" style="display:${proportionOpen.ok?'block':'none'}">
      ${prop.ok.length
        ? prop.ok.map(r => renderProportionOkRow(r, prop.th, r.id === prop.leader.id)).join('')
        : `<div class="prop-empty">—</div>`}
    </div>`;

  if(prop.noData.length){
    html += `<div class="prop-group-header${proportionOpen.nodata?' open':''}" onclick="toggleProportionSection('nodata')">
        <span class="prop-arrow">▸</span>
        <span>${propText('Нет данных','No data')}</span>
        <span class="prop-count">${prop.noData.length}</span>
      </div>
      <div id="prop-body-nodata" style="display:${proportionOpen.nodata?'block':'none'}">
        <div class="prop-tags">${prop.noData.map(r =>
          `<span class="prop-tag">${escapeHtml(r.name)}</span>`).join('')}</div>
      </div>`;
  }

  html += `<div class="prop-note">${propText(
    `Ноги и спина от природы тянут больше, пальцы и шея — меньше, поэтому перед сравнением вес каждой мышцы приводится к общей шкале. Веса в подсказках — рабочие, на ${PROPORTION_TARGET_REPS} повторений: с ними мышца дотянет до порога. Коэффициенты приблизительные, поэтому сравнение учитывает погрешность ${tolPct}%.`,
    `Legs and back are naturally stronger than fingers or neck, so every muscle is brought to a common scale before comparison. The weights shown are working sets of ${PROPORTION_TARGET_REPS} reps that bring the muscle up to the threshold. Coefficients are approximate, so the comparison allows a ${tolPct}% margin.`)}</div>
  </div>`;

  return html;
}

(function injectProportionStyles(){
  const old = document.getElementById('proportion-styles');
  if(old) old.remove();
  const s = document.createElement('style');
  s.id = 'proportion-styles';
  s.textContent = `
.prop-ref{padding:10px 12px;border:1px solid #6d5c33;border-radius:10px;background:linear-gradient(150deg,#2a2418,#1c1c1c 65%);margin-bottom:10px}
.prop-ref small{display:block;font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:#9a9280}
.prop-ref strong{display:block;font-size:15px;color:#f0d17d;margin-top:4px}
.prop-ref i{display:block;font-style:normal;font-size:10.5px;color:#8a8a8a;margin-top:5px;line-height:1.5}
.prop-controls{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-bottom:6px}
.prop-fixed{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:20px;border:1px dashed #3a3a3a;background:#191919;color:#8a8a8a;font-size:10.5px;cursor:default}
.prop-fixed b{color:#cbb277;font-size:11px}
.prop-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:20px;border:1px solid #3a3a3a;background:#1c1c1c;color:#9a9a9a;font-size:10.5px;font-family:inherit;cursor:pointer}
.prop-chip i{width:8px;height:8px;border-radius:50%;background:#4a4a4a}
.prop-chip.on{color:#f0d17d;border-color:#6d5c33;background:#2b2418}
.prop-chip.on i{background:#8bc98b;box-shadow:0 0 7px #8bc98b99}
.prop-sub{font-size:11px;color:#c9a24a;margin:12px 0 2px;font-weight:700}
.prop-row{padding:9px 0;border-top:1px solid #2a2a2a}
.prop-row-top{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;margin-bottom:5px;color:#ddd}
.prop-crown{font-style:normal;color:#e4c77f}
.prop-track{position:relative;height:6px;border-radius:6px;background:#333}
.prop-fill{height:100%;border-radius:6px;animation:smGrowW .6s var(--sm-ease,cubic-bezier(.22,1,.36,1))}
.prop-limit{position:absolute;top:-3px;width:2px;height:12px;background:#e8e8e8;opacity:.5}
.prop-meta{font-size:10.5px;color:#8a8a8a;margin-top:6px;line-height:1.4}
.prop-targets{display:flex;flex-direction:column;gap:5px;margin-top:6px}
.prop-target{display:grid;grid-template-columns:1fr auto auto;gap:3px 8px;align-items:center;padding:7px 9px;border:1px solid #333;border-radius:8px;background:#1e1e1e}
.prop-target-name{min-width:0;font-size:11.5px;color:#ddd;overflow-wrap:anywhere}
.prop-target-val{font-size:11.5px;color:#f0d17d;white-space:nowrap}
.prop-target-sub{grid-column:1/-1;font-style:normal;font-size:9.5px;color:#7f7f7f}
.prop-add{width:24px;height:24px;flex:0 0 auto;border-radius:7px;border:1px solid #4a4433;background:#262218;color:#cbb277;font-size:13px;line-height:1;font-family:inherit;cursor:pointer;transition:background .15s,transform .12s}
.prop-add:hover{background:#332c1e;border-color:#806b3c}
.prop-add:active{transform:scale(.9)}
.prop-group-header{display:flex;align-items:center;gap:8px;padding:9px 11px;margin-top:8px;border:1px solid #333;border-radius:9px;background:#1e1e1e;color:#ddd;font-size:12.5px;cursor:pointer}
.prop-arrow{display:inline-block;transition:transform .28s var(--sm-ease,cubic-bezier(.22,1,.36,1))}
.prop-group-header.open .prop-arrow{transform:rotate(90deg)}
.prop-count{margin-left:auto;color:#888;font-size:11px}
.prop-empty{color:#777;font-size:11.5px;padding:9px 0}
.prop-tags{display:flex;flex-wrap:wrap;gap:5px;padding:8px 0}
.prop-tag{font-size:10.5px;color:#9a9a9a;background:#1c1c1c;border:1px solid #333;border-radius:20px;padding:4px 9px}
.prop-note{font-size:10.5px;color:#888;line-height:1.55;margin-top:11px;padding-top:9px;border-top:1px solid #2a2a2a}
@media(max-width:380px){
  .prop-target{grid-template-columns:1fr auto}
  .prop-target-val{grid-column:1/-1;justify-self:start}
  .prop-add{grid-row:1;grid-column:2}
}
`;
  document.head.appendChild(s);
})();

/* ---------- Тренер ---------- */
function renderTrainer(){
  const { loads, days, dailyDeltas } = computeAllMuscleLoads();
  const prop = computeBodyProportion();

  const planMuscles = new Set();
  const allPlanExIds = new Set();
  const own = ownPlanStore.get();
  
  if(own && own.enabled){
    (own.items || []).forEach(it => {
      allPlanExIds.add(it.id);
      const ex = EX[it.id];
      if(ex) getMusclesFromEx(ex).forEach(({ id }) => planMuscles.add(id));
    });
    (own.blocks || []).forEach(block => {
      getBlockExercises(block, own.blocks).forEach(exId => {
        allPlanExIds.add(exId);
        if(EX[exId]) getMusclesFromEx(EX[exId]).forEach(({ id }) => planMuscles.add(id));
      });
    });
  }

  let html = renderTabs();
  html += `<div class="header"><span>${t('trainer.title')}</span></div>`;
if(allPlanExIds.size === 0 && days === 0){
  html += `<div class="ex" style="color:#888;font-size:13px">${t('trainer.addFirst')}</div>`;
  html += renderTrainerAbout();
    document.getElementById('app').innerHTML = html;
    return;
  }

  const ready=[], moderate=[], high=[], rest=[];
  if (days > 0) {
    Object.entries(loads).forEach(([m, l]) => {
      if(!(m in MUSCLE_BY_ID)) return;
      if(l <= LOAD_GREEN) ready.push(m);
      else if(l <= LOAD_YELLOW) moderate.push(m);
      else if(l <= LOAD_ORANGE) high.push(m);
      else rest.push(m);
    });
  }

  if(days === 0){
  html += `<div class="ex" style="color:#e8a860;font-size:13px;margin-bottom:12px;background:#2a1a1a;border-color:#4a2020;">${t('trainer.noData')}</div>`;
} else {
  const groupDefs = [
    {key:'ready',    label: t('trainer.ready'),       color:'#6ab06a', muscles: ready},
    {key:'moderate', label: t('trainer.moderate'),    color:'#e8c44d', muscles: moderate},
    {key:'high',     label: t('trainer.high'),        color:'#e8a860', muscles: high},
    {key:'rest',     label: t('trainer.rest'),        color:'#e85a5a', muscles: rest},
  ];
    groupDefs.forEach(g => g.muscles.sort((a,b) => (loads[b]||0) - (loads[a]||0)));

    html += `<div class="info">${t('trainer.dataDays', {n: days})}</div>`;

    groupDefs.forEach(group => {
      const isExpanded = expandedMuscleGroups.has(group.key);
      const n = group.muscles.length;
       const countLabel = n === 0 ? t('trainer.empty') : (n === 1 ? t('trainer.muscle1') : (n < 5 ? t('trainer.muscles2', {n}) : t('trainer.muscles5', {n})));

      html += `<div class="muscle-group" data-trainer-group="${group.key}">
        <div class="muscle-group-header ${isExpanded?'expanded':''}"
             style="border-left-color:${group.color}"
             onclick="toggleMuscleGroup('${group.key}')">
          <span class="mg-arrow">▸</span>
          <span>${group.label}</span>
          <span class="mg-count">${countLabel}</span>
        </div>
        <div class="muscle-group-body" id="mg-body-${group.key}"
             style="max-height:${isExpanded?'5000px':'0'}">
          ${n === 0
            ? `<div class="muscle-item" style="justify-content:center;color:#666;font-size:12px">${t('trainer.noMuscles')}</div>`
            : group.muscles.map(mid => {
                const load = loads[mid] || 0;
const pct = Math.round(load * 100);
const color = getLoadColor(load);
const name = getMuscleName(mid);
const delta = (dailyDeltas && dailyDeltas[mid]) || 0;
const deltaPct = Math.round(delta * 100);
const deltaStr = deltaPct === 0 ? '±0%' : (deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`);
const deltaColor = deltaPct > 0 ? '#6ab06a' : (deltaPct < 0 ? '#e85a5a' : '#888');
const inPlan = planMuscles.has(mid);
return `<div class="muscle-item">
  <div class="mi-info">
    <span class="mi-name">${escapeHtml(name)}${!inPlan ? ` <span style="color:#e8a860;font-size:10.5px">${t('trainer.notInPlan')}</span>` : ''}</span>
  <span class="mi-weight" style="color:${deltaColor}">${t('trainer.today')} ${deltaStr}</span>
    <div class="mi-bar"><div class="mi-bar-fill" style="width:${Math.min(pct,100)}%;background:${color}"></div></div>
  </div>
  <span class="mi-pct" style="color:${color}">${pct}%</span>
</div>`;
              }).join('')
          }
        </div>
      </div>`;
    });
  }

  html += renderProportionSection(prop);
  html += `<h2>${t('trainer.recommendations')}</h2>`;
html += `<div id="trainer-recommendations">`;
const recs = [];
// Отдых, готовность к нагрузке и отстающие пропорции уже показаны
// отдельными блоками выше — здесь только то, чего нет в других секциях.
const pairs = [['biceps','triceps'],['pectoralis_major','lats'],['fcr','finger_extensors'],['quads','hamstrings']];
pairs.forEach(([a,b]) => {
if(!(a in loads) || !(b in loads)) return;
const diff = Math.abs(loads[a] - loads[b]);
if(diff > 0.30){
const big = loads[a] > loads[b] ? a : b;
const small = loads[a] > loads[b] ? b : a;
recs.push(t('trainer.imbalance', {big: getMuscleName(big), small: getMuscleName(small)}));
}
});
const notInPlan = [];
MUSCLES.forEach(cat => cat.groups.forEach(g => {
if(g.id in MUSCLE_COEF && !planMuscles.has(g.id)) notInPlan.push(g);
}));
if(notInPlan.length){
recs.push(`${t('trainer.notUsed')} ${notInPlan.map(g => getMuscleName(g.id)).join(', ')}`);
}
if(!recs.length) recs.push(t('trainer.balanced'));
recs.forEach(r => {
html += `<div class="ex" style="font-size:13px;line-height:1.5">${r}</div>`;
});
html += `</div>`;

  // ==========================================
  // БЛОК: Подбор упражнений для легкого дня
  // ==========================================
  if (notInPlan.length) {
    // Считаем загруженность дней по плану (включая блоки)
    const dayCounts = {0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0};
    if (own && own.enabled) {
      const addSched = (sched) => {
        if (!sched) return;
        if (sched.type === 'days') sched.days.forEach(d => dayCounts[d]++);
        else if (sched.type === 'everyday') [0,1,2,3,4,5,6].forEach(d => dayCounts[d]++);
        else if (sched.type === 'interval') [0,1,2,3,4,5,6].forEach(d => dayCounts[d] += 7 / (sched.interval || 7));
        else if (sched.type === 'even') [0,2,4,6].forEach(d => dayCounts[d] += 1.5);
        else if (sched.type === 'odd') [1,3,5].forEach(d => dayCounts[d] += 1.5);
      };

      (own.items || []).forEach(it => addSched(it.schedule));
      (own.blocks || []).forEach(block => addSched(block.schedule));
    }
    
    // Находим самый легкий день
    const daysSorted = Object.entries(dayCounts).sort((a,b) => a[1] - b[1]);
    const lightestDayIdx = parseInt(daysSorted[0][0]);
    const lightestDayName = dayFull(lightestDayIdx);

    let suggestionHtml = `<h2>${t('trainer.hint')}</h2>`;
suggestionHtml += `<div class="ex" style="font-size:12.5px;color:#aaa;line-height:1.55;margin-bottom:10px">${t('trainer.hintDesc', {day: lightestDayName})}</div>`;


    let hasSuggestions = false;
    notInPlan.forEach(g => {
  const validExs = Object.entries(EX)
    .map(([id, ex]) => ({ id, ex,share: (ex.muscles && ex.muscles[g.id]) || 0 }))
    .filter(item => item.share >= 30 && !allPlanExIds.has(item.id))
    .sort((a,b) => b.share - a.share);
  
  const suggestions = [];
  const bestOverall = validExs[0];
  if (bestOverall) suggestions.push(bestOverall);
  
  const bestNoEq = validExs.find(item => {
    const markers = getExerciseMarkers(item.id);
    return !markers.includes('Тренажер') && !markers.includes('Резинка');
  });
  
  if (bestNoEq && (!bestOverall || bestNoEq.id !== bestOverall.id)) {
    suggestions.push(bestNoEq);
  }
  
  if (suggestions.length) {
    hasSuggestions = true;
    suggestionHtml += `<div class="ex" style="font-size:13px;margin-bottom:6px">
      <strong style="color:#ccc">${escapeHtml(getMuscleName(g.id))}:</strong>
      ${suggestions.map(e => {
        const markers = getExerciseMarkers(e.id);
        const isEq = markers.includes('Тренажер') || markers.includes('Резинка');
        const note = isEq ? ` <span style="color:#e8a860;font-size:10px">${t('trainer.withEquipment')}</span>` : ` <span style="color:#6ab06a;font-size:10px">${t('trainer.freeWeight')}</span>`;
        return `• ${escapeHtml(getExerciseName(e.id))} <span style="color:#6ab06a">(${e.share}%)</span>${note}`;
      }).join('<br>')}
    </div>`;
  }
});

    if (hasSuggestions) {
      html += suggestionHtml;
    }
  }
  html += `<h2>${t('trainer.howToUse')}</h2>
<div id="trainer-tips" class="ex" style="font-size:13px;color:#aaa;line-height:1.55">
${t('trainer.howToUseDesc')}<br><br>
<strong style="color:#ccc">${t('trainer.howFormed')}</strong><br>
${t('trainer.how1')}<br>${t('trainer.how2')}<br>${t('trainer.how3')}<br>${t('trainer.how4')}
</div>`;
  html += renderTrainerAbout();
  document.getElementById('app').innerHTML = html;
}

function renderTrainerAbout(){
  return `<h2>${t('trainer.about')}</h2>
  <div class="ex" style="font-size:12.5px;color:#aaa;line-height:1.55">
    <p style="margin:0 0 8px"><strong style="color:#ccc">${t('trainer.loadDesc')}</strong></p>
    <p style="margin:0 0 8px"><strong style="color:#ccc">${t('trainer.formula')}</strong><br>
    <code>increase = weight_ratio × tonnage_ratio × ${LOAD_FACTOR}</code><br>
    <span style="color:#888;font-size:11.5px">${t('trainer.formulaNote')}</span><br>
    ${t('trainer.formulaNote2')}</p>
    <p style="margin:0 0 8px"><strong style="color:#ccc">${t('trainer.recovery')}</strong><br>
    <code>load = max(0, load × recovery_rate − daily_subtraction)</code></p>
    <p style="margin:0 0 8px"><strong style="color:#ccc">${t('trainer.threshold')}</strong> ${t('trainer.thresholdDesc', {n: Math.round(LOAD_THRESHOLD*100)})}</p>
    <p style="margin:0 0 8px"><strong style="color:#ccc">${t('trainer.setsFormula')}</strong> <code>tonnage = Σ(weight × reps)</code>. ${t('trainer.setsFormulaDesc', {threshold: LOAD_THRESHOLD})}</p>
    <p style="margin:0"><strong style="color:#ccc">${t('trainer.colors')}</strong><br>
    🟢 0–${Math.round(LOAD_GREEN*100)}% — ${t('trainer.colorGreen')}<br>
    🟡 ${Math.round(LOAD_GREEN*100)}–${Math.round(LOAD_YELLOW*100)}% — ${t('trainer.colorYellow')}<br>
    🟠 ${Math.round(LOAD_YELLOW*100)}–${Math.round(LOAD_ORANGE*100)}% — ${t('trainer.colorOrange')}<br>
    🔴 &gt;${Math.round(LOAD_ORANGE*100)}% — ${t('trainer.colorRed')}</p>
  </div>`;
}

/* ---------- Онбординг / конструктор плана ---------- */
let onbPlan = {items: [], blocks: []};
let onbAdding = false;
let onbAddType = 'existing';
let onbAddSchedType = 'days';
let onbEditingIdx = null;
let onbAddingBlock = false;
let blockEditPath = [];
let prevView = null;
let addExistingSelectedId = '';
let editingChildIdx = null;
let wizardState = {
  step: 0, // 0 - выбор режима, 1 - инвентарь, 2 - дни, 3 - мышцы
  mode: null, // 'manual' или 'auto'
  equipment: [],
  days: [1, 3, 5], // По умолчанию Пн, Ср, Пт
  parts: []
};

function needsOnboarding(){
  if(localStorage.getItem('planConfigured')) return false;
  return Object.keys(store.logs).length === 0;
}
function markLogsAsAdHoc(exId){
  const logs = store.logs;
  let changed = false;
  Object.keys(logs).forEach(d => {
    const day = logs[d];
    if(!day) return;
    Object.keys(day).forEach(k => {
      if(k.startsWith('_')) return;
      if(logBaseId(k) !== exId) return;
      const e = day[k];
      if(e && e.done && !e.adHoc && !e._skipped){
        e.adHoc = true;
        changed = true;
      }
    });
  });
  if(changed) store.logs = logs;
}

// Одноразовая миграция: если в плане остались _removedFrom — вычищаем их
// и помечаем логи как adHoc, чтобы данные не «пропали» в прошлых днях
function migrateRemovedFromItems(){
  const own = ownPlanStore.get();
  if(!own) return;
  const removedIds = new Set();

  if(Array.isArray(own.items)){
    own.items.forEach(it => {
      if(it._removedFrom) removedIds.add(it.id);
    });
    own.items = own.items.filter(it => !it._removedFrom);
  }
  (own.blocks || []).forEach(b => {
    if(Array.isArray(b.children)){
      b.children.forEach(c => {
        if(c._removedFrom && c.type === 'exercise') removedIds.add(c.id);
      });
      b.children = b.children.filter(c => !c._removedFrom);
    }
  });

  if(removedIds.size > 0){
    const logs = store.logs;
    let logsChanged = false;
    Object.keys(logs).forEach(d => {
      const day = logs[d];
      if(!day) return;
      Object.keys(day).forEach(k => {
        if(k.startsWith('_')) return;
        if(!removedIds.has(logBaseId(k))) return;
        const e = day[k];
        if(e && e.done && !e.adHoc && !e._skipped){
          e.adHoc = true;
          logsChanged = true;
        }
      });
    });
    if(logsChanged) store.logs = logs;
    ownPlanStore.set(own);
  }
}

function loadOnbPlanFromStore(){
  migrateRemovedFromItems();
  migrateBlockScheduleOverrides();
  const own = ownPlanStore.get();
    let items = (own && own.items) ? JSON.parse(JSON.stringify(own.items)).filter(it => EX[it.id]) : [];
    let blocks = (own && own.blocks) ? JSON.parse(JSON.stringify(own.blocks)) : [];
    if(items.length === 0 && blocks.length === 0){
        items = customStore.list
        .filter(c => !c.deleted && c.schedule && c.schedule.type !== 'none')
        .map(c => ({ id: c.id, schedule: { ...c.schedule }, disabled: null }));
    }
    onbPlan = { items, blocks };
    onbEditingIdx = null;
    onbAdding = false;
    onbAddingBlock = false;
    editingChildIdx = null;
    const validPath = [];
    for (const id of blockEditPath) {
        if (blocks.some(b => b.id === id)) validPath.push(id);
        else break;
    }
    blockEditPath = validPath;
}
function saveOnbPlanToStore(){
const prev = ownPlanStore.get();
ownPlanStore.set({
enabled: true,
items: onbPlan.items,
blocks: onbPlan.blocks || [],
restBlocks: (prev && Array.isArray(prev.restBlocks)) ? prev.restBlocks : []
});
localStorage.setItem('planConfigured', '1');
}

function isCustomDirty(){
  const stored = ownPlanStore.get();
  const currItemsStr = JSON.stringify(onbPlan.items || []);
  const currBlocksStr = JSON.stringify(onbPlan.blocks || []);
  if(!stored) return (onbPlan.items||[]).length > 0 || (onbPlan.blocks||[]).length > 0;
  const storedItemsStr = JSON.stringify(stored.items || []);
  const storedBlocksStr = JSON.stringify(stored.blocks || []);
  return storedItemsStr !== currItemsStr || storedBlocksStr !== currBlocksStr;
}

function hasPendingAddData(){
  if(!onbAdding) return false;
  if(onbAddType === 'existing'){
    return !!addExistingSelectedId;
  }else{
    const nameEl = document.getElementById('addNewName');
    if(nameEl && nameEl.value.trim()) return true;
    const anyMuscle = document.querySelector('.addNewMuscle-chk:checked');
    return !!anyMuscle;
  }
}

/* ---------- Block helpers ---------- */
function getCurrentBlock() {
  if (!blockEditPath.length) return null;
  const id = blockEditPath[blockEditPath.length - 1];
  return (onbPlan.blocks || []).find(b => b.id === id) || null;
}

function isTopLevelBlockLocal(blockId){
  return !(onbPlan.blocks || []).some(b =>
    b.id !== blockId && (b.children || []).some(c => c.type === 'block' && c.id === blockId)
  );
}

function getTopLevelBlocksLocal() {
  const all = onbPlan.blocks || [];
  const referenced = new Set();
  all.forEach(b => {
    (b.children || []).forEach(c => {
      if (c.type === 'block') referenced.add(c.id);
    });
  });
  return all.filter(b => !referenced.has(b.id));
}

function enterBlock(blockId) {
  blockEditPath.push(blockId);
  editingChildIdx = null;
  render();
}

function goToBreadcrumb(index) {
  blockEditPath = blockEditPath.slice(0, index);
  editingChildIdx = null;
  render();
}

function blockNameExists(name, excludeId){
  return (onbPlan.blocks || []).some(b => b.id !== excludeId && b.name === name);
}

function createBlockInCurrent(){
  let n = 1;
  let name;
  do {
    name = t('plan.blockN', {n});
    n++;
  } while(blockNameExists(name));
  const newBlock = {
    id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    schedule: { type: 'none' },
    disabled: null,
    children: []
  };
  if (!onbPlan.blocks) onbPlan.blocks = [];
  onbPlan.blocks.push(newBlock);
  if (blockEditPath.length) {
    const current = getCurrentBlock();
    if (current) {
      current.children = current.children || [];
      current.children.push({ type: 'block', id: newBlock.id, activeWithParent: true });
    }
  }
  enterBlock(newBlock.id);
}

function deleteBlockById(blockId){
  const block = (onbPlan.blocks || []).find(b => b.id === blockId);
  if(!block) return;
  const childCount = (block.children || []).length;
  const extra = childCount > 0 ? t('plan.deleteBlockWith', {n: childCount}) : '';
    if(!confirm(t('plan.deleteBlock', {name: block.name}) + extra)) return;

  // Сохраняем выполненные упражнения из удаляемого блока
  // как дополнительные, включая упражнения во вложенных блоках.
  const removedExerciseIds = [
    ...new Set(getBlockExercises(block, onbPlan.blocks || []))
  ];

  removedExerciseIds.forEach(exId => markLogsAsAdHoc(exId));

  const toDelete = new Set([blockId]);
  const collect = (id) => {
    const b = (onbPlan.blocks || []).find(x => x.id === id);
    if (!b) return;
    (b.children || []).forEach(c => {
      if (c.type === 'block') {
        toDelete.add(c.id);
        collect(c.id);
      }
    });
  };
  collect(blockId);
  const restList = getRestBlocks();
let restChanged = false;
restList.forEach(r => {
if(Array.isArray(r.targets)){
const kept = r.targets.filter(id => !toDelete.has(id));
if(kept.length !== r.targets.length){ r.targets = kept; restChanged = true; }
}
});
if(restChanged) saveRestBlocks(restList);
  (onbPlan.blocks || []).forEach(b => {
    b.children = (b.children || []).filter(c => !(c.type === 'block' && toDelete.has(c.id)));
  });
  const remainingRefs = new Set();
  (onbPlan.blocks || []).forEach(b => {
    if (toDelete.has(b.id)) return;
    (b.children || []).forEach(c => {
      if (c.type === 'block') remainingRefs.add(c.id);
    });
  });
  onbPlan.blocks = (onbPlan.blocks || []).filter(b => {
    if (!toDelete.has(b.id)) return true;
    return remainingRefs.has(b.id);
  });
  const idx = blockEditPath.findIndex(id => toDelete.has(id));
  if (idx >= 0) {
    blockEditPath = blockEditPath.slice(0, idx);
  }
  editingChildIdx = null;
  render();
}

function removeChildAt(idx){
  const block = getCurrentBlock();
  if(!block) return;
  const child = block.children[idx];
  if(!child) return;
  let name = t('plan.exercise');
  if(child.type === 'exercise'){
    name = EX[child.id]?.name ? `«${EX[child.id].name}»` : t('plan.exercise');
  } else if(child.type === 'block'){
    const nested = (onbPlan.blocks || []).find(b => b.id === child.id);
    name = nested ? `${t('plan.block')} «${nested.name}»` : t('plan.block');
  }
  if(!confirm(t('plan.deleteFromBlock', {name}))) return;

  if (child.type === 'exercise') {
    markLogsAsAdHoc(child.id);
  }

  block.children = (block.children || []).filter((_, i) => i !== idx);
  editingChildIdx = null;
  render();
}

function getEligibleBlocksForCurrent() {
  const currentBlock = getCurrentBlock();
  if (!currentBlock) return [];
  const ancestors = new Set(blockEditPath);
  const allBlocks = onbPlan.blocks || [];
  return allBlocks.filter(b => {
    if (ancestors.has(b.id)) return false;
    const descendants = getBlockDescendantIds(allBlocks, b.id);
    if (descendants.includes(currentBlock.id)) return false;
    return true;
  });
}

function showAddExistingBlock() {
  onbAddingBlock = true;
  render();
}
function cancelAddExistingBlock() {
  onbAddingBlock = false;
  render();
}
function addExistingBlockToCurrent(blockId) {
  const current = getCurrentBlock();
  if (!current) return;
  if (!current.children) current.children = [];
  current.children.push({ type: 'block', id: blockId, activeWithParent: true });
  onbAddingBlock = false;
  render();
}

function renameCurrentBlock(value) {
  const block = getCurrentBlock();
  if (!block) return;
  block.name = value;
  const warnEl = document.getElementById('blkNameWarn');
  if (warnEl) {
    const dup = value.trim() && blockNameExists(value.trim(), block.id);
    warnEl.style.display = dup ? 'block' : 'none';
  }
}

function updateCurrentBlockDisable() {
  const block = getCurrentBlock();
  if (!block) return;
  if (saveDisableState(block, 'blk')) {
    render();
  }
}

function updateCurrentBlockSchedule() {
  const block = getCurrentBlock();
  if (!block) return;
  const schedType = document.querySelector('input[name="blkSched"]:checked').value;
  const startDate = document.getElementById('blkStart').value || fmt(todayDate());
  const isTop = isTopLevelBlockLocal(block.id);
  let schedule;
  if (schedType === 'delayAfterParent' && isTop) {
    schedule = { type: 'none', startDate };
  } else if (schedType === 'days') {
    const days = [...document.querySelectorAll('.blk-day:checked')].map(el => parseInt(el.value));
    schedule = { type: 'days', days, startDate };
  } else if (schedType === 'interval') {
    const interval = parseInt(document.getElementById('blkIntervalVal').value) || 3;
    schedule = { type: 'interval', interval, startDate };
  } else if (schedType === 'delayAfterParent') {
    const delayDays = parseDelayDays(document.getElementById('blkDelayVal').value, 2);
    schedule = { type: 'delayAfterParent', delayDays, startDate };
  } else {
    schedule = { type: schedType, startDate };
  }
  block.schedule = schedule;
  clearBlockScheduleOverrides(block.id);
  render();
}

/* ---------- Child schedule editor ---------- */
function renderChildScheduleEditor(child, prefix, isBlock){
  const nestedBlock = isBlock ? (onbPlan.blocks || []).find(b => b.id === child.id) : null;
  const schedule = isBlock
    ? ((nestedBlock && nestedBlock.schedule) || { type: 'none' })
    : (child.schedule || { type: 'none' });
  const activeWithParent = child.activeWithParent !== false;
  const days = schedule.days || [];
  const interval = schedule.interval || 3;
  const delayDays = schedule.delayDays ?? 2;
  const schedType = schedule.type || 'none';
  const startDate = schedule.startDate || fmt(todayDate());
  const scheduleOptions = [
    ['none', t('plan.schedNone')],
    ['days', t('plan.schedDays')],
    ['interval', t('plan.schedInterval')],
    ['even', t('plan.schedEven')],
    ['odd', t('plan.schedOdd')],
    ['everyday', t('plan.schedEveryday')],
    ['delayAfterParent', t('plan.schedDelay')]
  ];
  const sharedNote = isBlock ? `
    <div style="font-size:11px;color:#7cc0e8;line-height:1.45;margin:0 0 8px">
      ${planText(
        'Расписание принадлежит самому блоку — правка здесь обновит его во всех родительских блоках.',
        'The schedule belongs to the block itself — editing it here updates it in every parent block.'
      )}
    </div>` : '';
  const startField = `<div style="font-size:12px;color:#888;margin:8px 0 4px">${t('plan.startingFrom')}</div><input type="date" id="${prefix}-start" class="form-input" value="${startDate}">`;
  return `${sharedNote}
    <label class="day-chk" style="margin:0 0 8px">
      <input type="checkbox" class="${prefix}-awp" ${activeWithParent ? 'checked' : ''}> ${t('plan.activeWithParent')}
    </label>
    <div style="font-size:12px;color:#888;margin:4px 0">${t('plan.schedule')}</div>
    <div class="form-row" style="gap:8px">
      ${scheduleOptions.map(([val, lbl]) => `
        <label><input type="radio" name="${prefix}-sched" value="${val}" ${schedType === val ? 'checked' : ''}
          onchange="updateChildSchedUI('${prefix}','${val}')"> ${lbl}</label>
      `).join('')}
    </div>
    <div id="${prefix}-days" style="display:${schedType === 'days' ? 'block' : 'none'}">
      ${WEEK_ORDER.map(d => `
        <label class="day-chk"><input type="checkbox" class="${prefix}-day" value="${d}" ${days.includes(d) ? 'checked' : ''}> ${dayShort(d)}</label>
      `).join('')}
    </div>
    <div id="${prefix}-interval" style="display:${schedType === 'interval' ? 'block' : 'none'};margin-top:6px">
      <input type="number" class="${prefix}-interval-val" value="${interval}" min="1"
        placeholder="${t('sched.interval', {n: 'N'})}"
        style="width:100%;background:#111;border:1px solid #333;color:#e8e8e8;padding:6px 9px;border-radius:6px;font-size:13px">
    </div>
    <div id="${prefix}-delay" style="display:${schedType === 'delayAfterParent' ? 'block' : 'none'};margin-top:6px">
      <input type="number" class="${prefix}-delay-val" value="${delayDays}" min="0"
        placeholder="${planText('Через N дней','After N days')}"
        style="width:100%;background:#111;border:1px solid #333;color:#e8e8e8;padding:6px 9px;border-radius:6px;font-size:13px">
    </div>
    ${startField}`;
}

function updateChildSchedUI(prefix, type) {
  const d = document.getElementById(prefix + '-days');
  const i = document.getElementById(prefix + '-interval');
  const dl = document.getElementById(prefix + '-delay');
  if (d) d.style.display = type === 'days' ? 'block' : 'none';
  if (i) i.style.display = type === 'interval' ? 'block' : 'none';
  if (dl) dl.style.display = type === 'delayAfterParent' ? 'block' : 'none';
}

function readChildSchedule(prefix) {
  const typeEl = document.querySelector(`input[name="${prefix}-sched"]:checked`);
  const type = typeEl ? typeEl.value : 'none';
  const awpEl = document.querySelector(`.${prefix}-awp`);
  const activeWithParent = awpEl ? awpEl.checked : true;
  const startEl = document.getElementById(prefix + '-start');
  let schedule = { type };
  if (startEl) schedule.startDate = startEl.value || fmt(todayDate());
  if (type === 'days') {
    schedule.days = [...document.querySelectorAll(`.${prefix}-day:checked`)].map(el => parseInt(el.value));
  } else if (type === 'interval') {
    const el = document.querySelector(`.${prefix}-interval-val`);
    schedule.interval = parseInt(el && el.value) || 3;
  } else if (type === 'delayAfterParent') {
    const el = document.querySelector(`.${prefix}-delay-val`);
    schedule.delayDays = parseDelayDays(el && el.value, 2);
  }
  return { schedule, activeWithParent };
}

/* ---------- Child edit handlers ---------- */
function onEditChild(idx) { editingChildIdx = idx; render(); }
function onCancelChildEdit() { editingChildIdx = null; render(); }
function schedulesMatch(a, b){
  if(!a || !b) return false;
  const at = a.type || 'none';
  const bt = b.type || 'none';
  if(at !== bt) return false;
  if(at === 'days'){
    const ad = (a.days || []).slice().sort().join(',');
    const bd = (b.days || []).slice().sort().join(',');
    return ad === bd;
  }
  if(at === 'interval') return a.interval === b.interval;
  if(at === 'delayAfterParent') return a.delayDays === b.delayDays;
  return true;
}
function onSaveChildEdit(idx){
  const block = getCurrentBlock();
  if (!block) return;
  const child = block.children[idx];
  if (!child) return;
  const prefix = 'ce' + idx;
  const { schedule, activeWithParent } = readChildSchedule(prefix);
  if (!saveDisableState(child, prefix)) return;

  if(child.type === 'exercise'){
    const setsEl = document.getElementById(prefix + 'Sets');
    if(setsEl){
      const raw = setsEl.value.trim();
      if(raw === ''){
        delete child.sets;
      } else {
        const val = parseInt(raw, 10);
        if(Number.isFinite(val) && val >= 1 && val <= 20){
          child.sets = val;
        } else {
          alert(t('plan.setsRange'));
          return;
        }
      }
    }
  }

  child.activeWithParent = activeWithParent;

  if (child.type === 'exercise') {
    child.schedule = schedule;
  } else {
    const nested = (onbPlan.blocks || []).find(b => b.id === child.id);
    if (nested) {
      if (schedule.type === 'delayAfterParent' && isTopLevelBlockLocal(nested.id)) {
        nested.schedule = { type: 'none', startDate: schedule.startDate };
      } else {
        nested.schedule = schedule;
      }
    }
    delete child.scheduleOverride;
    clearBlockScheduleOverrides(child.id);
  }

  editingChildIdx = null;
  render();
}
function renderDisableSection(prefix, item, isBlock){
    const currentDis = isCurrentlyDisabled(item);
    const isDis = !!currentDis;
    const disReason = currentDis ? (currentDis.reason || '') : '';
    const disUntil = currentDis ? (currentDis.until || '') : '';
    const disFrom = currentDis ? currentDis.from : '';
    const toggle = `var f=document.getElementById('${prefix}DisFields');f.style.display=this.checked?'block':'none';`;
    return `${isDis ?`<div class="dis-info">
    ${t('plan.disabledFrom')} <strong>${disFrom}</strong>${disUntil ? ` ${t('plan.until')} <strong>${disUntil}</strong>` : ` ${t('plan.indefinitely')}`}<br>
    ${t('plan.reasonLabel')} <strong>${escapeHtml(disReason)}</strong><br>
    ${t('plan.remaining')} ${disabledUntilLabel(disUntil)}
    </div>` : ''}
     <div style="font-size:13px;color:#ccc;margin:12px 0 6px;padding-top:10px;border-top:1px solid #2a2a2a">
     <label><input type="checkbox" id="${prefix}DisChk" ${isDis?'checked':''} onchange="${toggle}">
    ${isDis ? t('plan.manageDisable') : (isBlock ? t('plan.cancelBlock') : t('plan.cancelEx'))}
     </label>
     </div>
     <div id="${prefix}DisFields" style="display:${isDis?'block':'none'}">
     <input type="text" id="${prefix}DisReason" class="form-input" placeholder="${t('plan.reason')}" value="${escapeHtml(disReason)}">
     <div style="font-size:12px;color:#888;margin:4px 0">${t('plan.disableUntil')}</div>
     <input type="date" id="${prefix}DisUntil" class="form-input" value="${disUntil}">
     </div>`;
}

function saveDisableState(item, prefix){
  const willBeDisabled = document.getElementById(`${prefix}DisChk`).checked;
  const reason = document.getElementById(`${prefix}DisReason`).value.trim();
  const until = document.getElementById(`${prefix}DisUntil`).value || null;
  const today = fmt(todayDate());
  const yesterday = fmt(new Date(todayDate().getTime() - 86400000));

  const wasDisabled = !!isCurrentlyDisabled(item);

  let disabled = item.disabled ? JSON.parse(JSON.stringify(item.disabled)) : null;

  if(willBeDisabled && !wasDisabled){
    if(!reason){ alert(t('plan.specifyReason')); return false; }
    if(until && until < today){ alert(t('plan.dateNotBefore')); return false; }
    const entry = { reason, from: today, until: until };
    if(!disabled) disabled = [];
    if(!Array.isArray(disabled)) disabled = [disabled];
    disabled.push(entry);
  }else if(!willBeDisabled && wasDisabled){
    const arr = Array.isArray(disabled) ? disabled : [disabled];
    disabled = arr.map(p => {
      if(p.from <= today && (!p.until || p.until >= today)){
        if(p.from > yesterday) return null;
        return { ...p, until: yesterday };
      }
      return p;
    }).filter(Boolean);
    if(!disabled.length) disabled = null;
  } else if(willBeDisabled && wasDisabled){
    if(!reason){ alert(t('plan.specifyReason')); return false; }
    if(until && until < today){ alert(t('plan.dateNotBefore')); return false; }
    const arr = Array.isArray(disabled) ? disabled : [disabled];
    disabled = arr.map(p => {
      if(p.from <= today && (!p.until || p.until >= today)){
        return { ...p, reason, until };
      }
      return p;
    });
  }
  item.disabled = disabled;
  return true;
}
function renderChildEditForm(child, idx){
    const isBlock = child.type === 'block';
    const name = isBlock ? ((onbPlan.blocks || []).find(b => b.id === child.id)?.name || t('plan.block')) : (getExerciseName(child.id) || t('plan.exercise'));
    let setsInput = '';
    if(!isBlock){
        const ex = EX[child.id];
        if(!ex || !ex.app){
            const defaultSets = ex ? (ex.sets || 4) : 4;
            const currentSets = (Number.isFinite(child.sets) && child.sets > 0) ? child.sets : defaultSets;
            setsInput = `<div style="font-size:12px;color:#888;margin:10px 0 4px">${t('plan.setsDefault', {n: defaultSets})}</div><input type="number" id="ce${idx}Sets" class="form-input" min="1" max="20" value="${currentSets}" placeholder="${defaultSets}">`;
        }
    }
    return `<div class="child-settings" data-form-anim>
     <div style="font-size:13px;color:#9f9;margin-bottom:8px;font-weight:600">${t('plan.settings')}: ${escapeHtml(name)}</div>
    ${renderChildScheduleEditor(child, 'ce' + idx, isBlock)}
    ${setsInput}
    ${renderDisableSection('ce' + idx, child, isBlock)}
     <div style="display:flex;gap:8px;margin-top:10px">
     <button class="mini-btn" style="flex:1" onclick="onCancelChildEdit()">${t('plan.cancel')}</button>
     <button class="mini-btn" style="flex:2;background:#2a5a2a;border-color:#3a7a3a" onclick="onSaveChildEdit(${idx})">${t('plan.save')}</button>
     </div>
    </div>`;
}

/* ---------- Add exercise logic ---------- */
function attemptAddExercise(){
  let id, newEx = null;
  let overrideSets = null;
  let newMarkers = [];

  if(onbAddType === 'existing'){
    id = addExistingSelectedId;
    if(!id){ alert(t('plan.selectExercise')); return false; }
  const selectedEx = EX[id];
  if(!selectedEx || !selectedEx.app){
    const setsEl = document.getElementById('addExistingSets');
    const setsVal = setsEl ? parseInt(setsEl.value) : NaN;
    if(Number.isFinite(setsVal) && setsVal > 0) overrideSets = setsVal;
  }
} else {
    const nameEl = document.getElementById('addNewName');
    if(!nameEl){ return false; }
    const name = nameEl.value.trim();
    if(!name){ alert(t('plan.enterName')); return false; }

    const app = document.querySelector('input[name="addNewType"]:checked').value === 'app';
    const loads = getMuscleLoads('addNewMuscle');
    if(!app && Object.keys(loads).length === 0){
      alert(t('plan.selectMuscle'));
      return false;
    }
    const muscles = computePercents(loads);

    const setsEl = document.getElementById('addNewSets');
    const repsEl = document.getElementById('addNewReps');
    const sets = setsEl ? (parseInt(setsEl.value)||4) : 4;
    const reps = repsEl ? (repsEl.value.trim()||'12-15') : '12-15';
    const markersEl = document.getElementById('addNewMarkers');
    newMarkers = parseMarkers(markersEl ? markersEl.value : '');
    id = 'c' + Date.now().toString(36);
    const wModeEl = document.querySelector('input[name="addNewWeightMode"]:checked');
const weightMode = wModeEl ? wModeEl.value : 'total';
newEx = {
  id,
  name,
  app,
  sets,
  reps,
  muscles,
  loads: muscles,
  muscleModelVersion: 2,
  schedule: { type: 'none' },
  weightMode
};
  }

  // Подтверждение только если дубликат в ТОМ ЖЕ контейнере
  if(blockEditPath.length){
    const block = getCurrentBlock();
    if(!block) return false;
    const dup = (block.children || []).some(c => c.type === 'exercise' && c.id === id);
    if(dup && !confirm(t('plan.dupInBlock'))) return false;
  } else {
    if(onbPlan.items.some(it => it.id === id) && !confirm(t('plan.dupInPlan'))) return false;
  }

  // Создать кастомное упражнение при необходимости
  if (newEx) {
    const list = customStore.list;
    list.push(newEx);
    customStore.list = list;
    syncCustomEx();
    if (newMarkers.length) setExerciseMarkers(id, newMarkers);
  }

  // Добавить в план
  if (blockEditPath.length) {
    const block = getCurrentBlock();
    if (block) {
      block.children = block.children || [];
      const child = { type: 'exercise', id, activeWithParent: true, schedule: { type: 'none' } };
      if (overrideSets) child.sets = overrideSets;
      try {
        const { schedule, activeWithParent } = readChildSchedule('addChildSched');
        child.schedule = schedule;
        child.activeWithParent = activeWithParent;
      } catch(e) {}
      block.children.push(child);
    }
  } else {
    const startEl = document.getElementById('addStart');
    const startDate = (startEl && startEl.value) || fmt(todayDate());
    let schedule;
    if(onbAddSchedType === 'days'){
    const days = [...document.querySelectorAll('.add-day:checked')].map(el => parseInt(el.value));
    if(!days.length){ alert(t('plan.selectDay')); return false; }
    schedule = { type: 'days', days, startDate };
  } else if (onbAddSchedType === 'interval') {
      const intEl = document.getElementById('addInterval');
      schedule = { type: 'interval', interval: parseInt(intEl && intEl.value) || 3, startDate };
    } else {
      schedule = { type: onbAddSchedType, startDate };
    }
    const newItem = { id, schedule, disabled: null };
    if (overrideSets) newItem.sets = overrideSets;
    onbPlan.items.push(newItem);
  }

  return true;
}

function onbShowAdd(){
  onbAdding = true;
  onbEditingIdx = null;
  onbAddingBlock = false;
  editingChildIdx = null;
  onbAddType = 'existing';
  onbAddSchedType = 'days';
  addExistingSelectedId = '';
  render();
  setTimeout(() => {
    const s = document.getElementById('addExistingSearch');
    if(s) s.focus();
  }, 50);
}
function onbCancelAdd(){onbAdding = false;render()}
function onbSetAddType(t){
  onbAddType = t;
  document.getElementById('addExistingBlock').style.display = t === 'existing' ? 'block' : 'none';
  document.getElementById('addNewBlock').style.display = t === 'new' ? 'block' : 'none';
  if(t === 'existing'){
    updateAddExistingPreview();
  }
}
function onbSetSched(t){
  onbAddSchedType = t;
  document.getElementById('addDaysBlock').style.display = t === 'days' ? 'block' : 'none';
  document.getElementById('addIntervalBlock').style.display = t === 'interval' ? 'block' : 'none';
}

function getExSearchInfo(exId, ex){
  const muscleNames = [];
  const sectionSet = new Set();
  Object.keys(ex.muscles || {}).forEach(mid => {
    const m = MUSCLE_BY_ID[mid];
    if(m) muscleNames.push(getMuscleName(mid));
const sec = MUSCLE_SECTION[mid];
if(sec) sectionSet.add(t('muscle.'+sec.id));
  });
  const markers = exId ? getExerciseMarkers(exId) : [];
  return { muscleNames, sectionNames: [...sectionSet], markers };
}

function matchExercise(exId, ex, q){
  const info = getExSearchInfo(exId, ex);
  if(!q) return { ok: true, byName: false, byMuscle: false, bySection: false, byMarker: false, info };
  const ql = q.toLowerCase();
  const byName = getExerciseName(exId).toLowerCase().includes(ql);
  const byMuscle = info.muscleNames.some(m => m.toLowerCase().includes(ql));
  const bySection = info.sectionNames.some(s => s.toLowerCase().includes(ql));
  const byMarker = info.markers.some(m => m.toLowerCase().includes(ql));
  return { ok: byName || byMuscle || bySection || byMarker, byName, byMuscle, bySection, byMarker, info };
}

function highlightMatch(text, q, color){
  if(!q) return escapeHtml(text);
  const ql = q.toLowerCase();
  const lower = text.toLowerCase();
  let result = '';
  let i = 0;
  while(true){
    const idx = lower.indexOf(ql, i);
    if(idx < 0){ result += escapeHtml(text.slice(i)); break; }
    result += escapeHtml(text.slice(i, idx));
    result += `<span style="background:${color}33;color:${color};border-radius:2px;padding:0 1px">${escapeHtml(text.slice(idx, idx + ql.length))}</span>`;
    i = idx + ql.length;
  }
  return result;
}


function renderAddExistingRow(id, name, isSel, q, match, clickAction, rowClass, extraAttrs){
  const bg = isSel ? '#1a3a1a' : '#141414';
  const bd = isSel ? '#4a7a4a' : '#262626';
  const fg = isSel ? '#9f9' : '#ddd';
  const nameHtml = (match && match.byName)
    ? highlightMatch(name, q, '#f0c860')
    : escapeHtml(name);

  let infoLine = '';

  if(match && match.info){
    const { muscleNames, sectionNames, markers } = match.info;
    const ql = q ? q.toLowerCase() : '';
    const parts = [];

     if(muscleNames.length){
   parts.push(renderMusclesColoredInline(EX[id], ql));
 }

    if(sectionNames.length){
      const secHtml = sectionNames.map(sn => {
        if(ql && match.bySection && sn.toLowerCase().includes(ql)){
          return `<span style="background:#c090e033;color:#c090e0;border-radius:2px;padding:0 2px">${escapeHtml(sn)}</span>`;
        }
        return escapeHtml(sn);
      }).join(', ');

      parts.push(`<span style="color:#555">·</span> ${secHtml}`);
    }

    if(parts.length){
      infoLine += `<div style="font-size:10.5px;color:#6a6a6a;margin-top:3px;line-height:1.35">${parts.join(' ')}</div>`;
    }

    if(markers && markers.length){
      infoLine += `<div style="margin-top:3px">${markersChipsHtml(markers, q)}</div>`;
    }
  }

  const action = clickAction || `selectAddExisting('${id}')`;

  return `<div
    class="${rowClass || ''}"
    onclick="${action}"
    data-id="${escapeHtml(id)}"
    ${extraAttrs || ''}
    style="padding:8px 11px;background:${bg};border:1px solid ${bd};border-radius:5px;margin-bottom:4px;cursor:pointer;font-size:13px;line-height:1.3;color:${fg}">
    <div>
      <span class="check-mark" style="display:${isSel ? 'inline' : 'none'}">✓ </span>${nameHtml}
    </div>
    ${infoLine}
  </div>`;
}


function updateAddExistingPreview(){
  const el = document.getElementById('addExistingPreview');
  if(!el) return;
  const ex = addExistingSelectedId ? EX[addExistingSelectedId] : null;
  const summary = ex ? muscleSummary(ex.muscles) : '';
  const markers = addExistingSelectedId ? getExerciseMarkers(addExistingSelectedId) : [];
  let html = '';
  if(summary) html += '✓ ' + escapeHtml(summary);
  if(markers.length){
    if(html) html += '<br>';
    html += markersChipsHtml(markers);
  }
  el.innerHTML = html;
  el.style.color = ex ? '#6ab06a' : '#888';
  const setsWrapper = document.getElementById('addExistingSetsWrapper');
if(setsWrapper){
  setsWrapper.style.display = (ex && ex.app) ? 'none' : 'block';
}
}

function filterAddExistingList(){
  const search = document.getElementById('addExistingSearch');
  const list   = document.getElementById('addExistingList');
  const count  = document.getElementById('addExistingCount');
  if(!search || !list) return;

  const q = search.value.trim();
  const results = [];
  sortedExerciseEntries().forEach(([id, ex]) => {
    const m = matchExercise(id, ex, q);
    if(m.ok) results.push({ id, ex, match: m });
  });

  if(count){
    if(!q) count.textContent = t('add.totalExercises', {n: results.length});
    else if(!results.length) count.textContent = t('add.matches', {n: 0}).replace('{n}', t('search.notFound'));
    else if(results.length === 1) count.textContent = t('add.match1');
    else count.textContent = t('add.matches', {n: results.length});
  }
  if(!results.length){
    list.innerHTML = `<div style="padding:14px;color:#666;font-size:13px;text-align:center">${t('search.notFound')}</div>`;
    addExistingSelectedId = '';
    updateAddExistingPreview();
    return;
  }

  if(results.length === 1){
    addExistingSelectedId = results[0].id;
  } else if(addExistingSelectedId && !results.some(r => r.id === addExistingSelectedId)){
    addExistingSelectedId = '';
  }

  list.innerHTML = results.map(r =>
  renderAddExistingRow(r.id, getExerciseName(r.id), r.id === addExistingSelectedId, q, r.match)
).join('');

  updateAddExistingPreview();
}

function selectAddExisting(id){
  addExistingSelectedId = id;
  const list = document.getElementById('addExistingList');
  if(list){
    list.querySelectorAll('div[data-id]').forEach(row => {
      const rowId = row.dataset.id;
      const isSel = rowId === id;
      row.style.background = isSel ? '#1a3a1a' : '#141414';
      row.style.borderColor = isSel ? '#4a7a4a' : '#262626';
      row.style.color = isSel ? '#9f9' : '#ddd';
      const check = row.querySelector('.check-mark');
      if(check) check.style.display = isSel ? 'inline' : 'none';
    });
  }
  updateAddExistingPreview();
}
function movePlanItem(idx, dir){
  const j = idx + dir;
  if(j < 0 || j >= onbPlan.items.length) return;
  const tmp = onbPlan.items[idx];
  onbPlan.items[idx] = onbPlan.items[j];
  onbPlan.items[j] = tmp;
  render();
}

function moveChild(idx, dir){
  const block = getCurrentBlock();
  if(!block || !block.children) return;
  const j = idx + dir;
  if(j < 0 || j >= block.children.length) return;
  const tmp = block.children[idx];
  block.children[idx] = block.children[j];
  block.children[j] = tmp;
  render();
}
function startMoveItem(itemIdx){
  moveState = { fromType: 'item', fromIdx: itemIdx };
  renderMoveModal();
}

function startMoveChild(childIdx){
  const block = getCurrentBlock();
  if(!block) return;
  moveState = { fromType: 'child', fromIdx: childIdx, fromBlockId: block.id };
  renderMoveModal();
}

function renderMoveModal(){
  if(!moveState) return;
  const old = document.getElementById('move-modal');
  if(old) old.remove();
  const allBlocks = onbPlan.blocks || [];
  let movingBlockId = null;
  if(moveState.fromType === 'child'){
    const src = allBlocks.find(b => b.id === moveState.fromBlockId);
    const c = src && (src.children || [])[moveState.fromIdx];
    if(c && c.type === 'block') movingBlockId = c.id;
  }
  const forbidden = movingBlockId
    ? new Set(getBlockDescendantIds(allBlocks, movingBlockId))
    : new Set();
  const targets = [{ id:'top', name: t('plan.moveToTop') }];
  allBlocks.forEach(b => {
    if(forbidden.has(b.id)) return;
    if(moveState.fromType === 'child' && b.id === moveState.fromBlockId) return;
    targets.push({ id: b.id, name: '📦 ' + b.name });
  });
  document.body.insertAdjacentHTML('beforeend', `
    <div id="move-modal" onclick="if(event.target===this)closeMoveModal()"
      style="position:fixed;inset:0;z-index:1050;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box">
      <div onclick="event.stopPropagation()"
        style="width:100%;max-width:420px;max-height:80vh;overflow-y:auto;padding:16px;border:1px solid #444;border-radius:14px;background:#1b1b1b;color:#eee">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <strong style="font-size:15px">${t('plan.moveTo')}</strong>
          <button onclick="closeMoveModal()"
            style="border:0;background:transparent;color:#999;font-size:22px;line-height:1;cursor:pointer">×</button>
        </div>
        ${targets.map(tgt => `
          <button onclick="doMove('${tgt.id}')"
            style="display:block;width:100%;text-align:left;padding:10px;margin-bottom:6px;background:#141414;border:1px solid #262626;border-radius:8px;color:#ddd;font-size:13px;font-family:inherit;cursor:pointer">
            ${escapeHtml(tgt.name)}
          </button>`).join('')}
        <button class="mini-btn" style="width:100%;margin-top:6px" onclick="closeMoveModal()">${t('common.cancel')}</button>
      </div>
    </div>`);
}

function closeMoveModal(){
const m = document.getElementById('move-modal');
moveState = null;
animateModalClose(m);
}

function doMove(targetId){
  if(!moveState) return;
  const allBlocks = onbPlan.blocks || [];
  const src = moveState.fromType === 'child'
    ? allBlocks.find(b => b.id === moveState.fromBlockId)
    : null;
  const child = moveState.fromType === 'item'
    ? onbPlan.items[moveState.fromIdx]
    : (src && (src.children || [])[moveState.fromIdx]);
  if(!child){ closeMoveModal(); return; }

  if(targetId === 'top'){
    if(moveState.fromType !== 'item'){
      alert(t('plan.noBlockMove'));
      closeMoveModal();
      return;
    }
  } else {
    const target = allBlocks.find(b => b.id === targetId);
    if(!target){ closeMoveModal(); return; }
    if(moveState.fromType === 'child' && moveState.fromBlockId === targetId){
      alert(t('plan.alreadyHere'));
      closeMoveModal();
      return;
    }
    if(moveState.fromType === 'child' && child.type === 'block'){
      if(getBlockDescendantIds(allBlocks, child.id).includes(targetId)){
        alert(planText('Нельзя вложить блок в самого себя или в свой подблок.','A block cannot be nested into itself or its own sub-block.'));
        closeMoveModal();
        return;
      }
    } else {
      const exId = child.id;
      if((target.children || []).some(c => c.type === 'exercise' && c.id === exId)){
        alert(t('plan.dupInTarget'));
        closeMoveModal();
        return;
      }
    }
  }

  if(moveState.fromType === 'item') onbPlan.items.splice(moveState.fromIdx, 1);
  else src.children.splice(moveState.fromIdx, 1);

  if(targetId === 'top'){
    const item = { id: child.id, schedule: child.schedule || { type: 'none' }, disabled: child.disabled || null };
    if(child.sets) item.sets = child.sets;
    onbPlan.items.push(item);
  } else {
    const target = allBlocks.find(b => b.id === targetId);
    target.children = target.children || [];
    if(moveState.fromType === 'child' && child.type === 'block'){
      target.children.push({
        type: 'block',
        id: child.id,
        activeWithParent: child.activeWithParent !== false
      });
    } else if(moveState.fromType === 'child'){
      target.children.push(child);
    } else {
      const newChild = {
        type: 'exercise',
        id: child.id,
        activeWithParent: true,
        schedule: child.schedule || { type: 'none' }
      };
      if(child.sets) newChild.sets = child.sets;
      if(child.disabled) newChild.disabled = child.disabled;
      target.children.push(newChild);
    }
  }
  closeMoveModal();
  render();
}
function onbRemoveItem(idx){
  const item = onbPlan.items[idx];
  if(!item) return;
  const ex = EX[item.id];
  const name = getExerciseName(item.id) || t('plan.exercise');

  const logs = store.logs;
  const hasHistory = Object.keys(logs).some(d => {
    const day = logs[d];
    if(!day) return false;
    return Object.entries(day).some(([k, e]) =>
      !k.startsWith('_') && e && e.done && !e.adHoc && logBaseId(k) === item.id
    );
  });

  const msg = hasHistory
    ? t('plan.removeEx', {name}) + '\n\n' + t('plan.removeExHistNote')
    : t('plan.removeEx', {name});
  if(!confirm(msg)) return;

  markLogsAsAdHoc(item.id);

  onbPlan.items.splice(idx, 1);
  onbEditingIdx = null;
  render();
}
function onbShowEdit(idx){
  onbEditingIdx = idx;
  onbAdding = false;
  onbAddingBlock = false;
  editingChildIdx = null;
  render();
}
function onbCancelEdit(){
  onbEditingIdx = null;
  render();
}
function onbSaveEdit(idx){
  const item = onbPlan.items[idx];
  if(!item) return;

  const schedType = document.querySelector('input[name="peSched"]:checked').value;
  const startDate = document.getElementById('peStart').value || fmt(todayDate());
  let schedule;
  if(schedType === 'days'){
    const days = [...document.querySelectorAll('.pe-day:checked')].map(el => parseInt(el.value));
    if(!days.length){ alert(t('plan.selectDay')); return; }
    schedule = { type: 'days', days, startDate };
  }else if(schedType === 'interval'){
    schedule = { type:'interval', interval: parseInt(document.getElementById('peIntervalVal').value)||3, startDate };
  }else{
    schedule = { type:schedType, startDate };
  }

  const wasDisabled = !!isCurrentlyDisabled(item);
  const willBeDisabled = document.getElementById('peDisChk').checked;
  const reason = document.getElementById('peDisReason').value.trim();
  const until = document.getElementById('peDisUntil').value || null;
  const today = fmt(todayDate());
  const yesterday = fmt(new Date(todayDate().getTime() - 86400000));

  let disabled = item.disabled ? JSON.parse(JSON.stringify(item.disabled)) : null;

 if(willBeDisabled && !wasDisabled){
    if(!reason){ alert(t('plan.specifyReason')); return; }
    if(until && until < today){ alert(t('plan.dateNotBefore')); return; }
    const entry = { reason, from: today, until: until };
    if(!disabled) disabled = [];
    disabled.push(entry);
  }else if(!willBeDisabled && wasDisabled){
    const arr = Array.isArray(disabled) ? disabled : [disabled];
    disabled = arr.map(p => {
      if(p.from <= today && (!p.until || p.until >= today)){
        if(p.from > yesterday) return null;
        return { ...p, until: yesterday };
      }
      return p;
    }).filter(Boolean);
    if(!disabled.length) disabled = null;
  } else if(willBeDisabled && wasDisabled){
    if(!reason){ alert(t('plan.specifyReason')); return; }
    if(until && until < today){ alert(t('plan.dateNotBefore')); return; }
    const arr = Array.isArray(disabled) ? disabled : [disabled];
    disabled = arr.map(p => {
      if(p.from <= today && (!p.until || p.until >= today)){
        return { ...p, reason, until };
      }
      return p;
    });
  }

  const setsEl = document.getElementById('peSets');
  const setsVal = setsEl ? parseInt(setsEl.value) : NaN;
  const newItem = { ...item, schedule, disabled };
  if(Number.isFinite(setsVal) && setsVal > 0) newItem.sets = setsVal;
  else delete newItem.sets;
  onbPlan.items[idx] = newItem;
  onbEditingIdx = null;
  render();
}
function updateAddNewMuscleLabel(){
  const typeEl = document.querySelector('input[name="addNewType"]:checked');
  const labelEl = document.getElementById('addNewMusclesLabel');
  if(typeEl && labelEl){
    labelEl.textContent = (typeEl.value === 'app') ? t('add.musclesOptional') : t('add.musclesRequired');
  }
}
function renderAddForm(){
  const isBlockContext = blockEditPath.length > 0;
  const daysChecks = WEEK_ORDER.map(d =>
    `<label class="day-chk"><input type="checkbox" class="add-day" value="${d}"> ${dayShort(d)}</label>`
  ).join('');

  let childScheduleSection = '';
  if(isBlockContext){
    childScheduleSection = `
      <div style="font-size:12px;color:#888;margin:10px 0 4px;padding-top:8px;border-top:1px solid #2a2a2a">${t('plan.inBlockSettings')}</div>
      ${renderChildScheduleEditor({type:'exercise', id:'', activeWithParent:true, schedule:{type:'none'}}, 'addChildSched', false)}
    `;
  }

  const scheduleSection = isBlockContext ? '' : `<div style="font-size:13px;color:#ccc;margin:10px 0 6px">${t('plan.schedule')}</div>
    <div class="form-row">
      <label><input type="radio" name="addSched" value="days" ${onbAddSchedType==='days'?'checked':''} onchange="onbSetSched('days')"> ${t('add.weekDays')}</label>
      <label><input type="radio" name="addSched" value="interval" ${onbAddSchedType==='interval'?'checked':''} onchange="onbSetSched('interval')"> ${t('plan.schedInterval')}</label>
      <label><input type="radio" name="addSched" value="even" ${onbAddSchedType==='even'?'checked':''} onchange="onbSetSched('even')"> ${t('plan.schedEven')}</label>
      <label><input type="radio" name="addSched" value="odd" ${onbAddSchedType==='odd'?'checked':''} onchange="onbSetSched('odd')"> ${t('plan.schedOdd')}</label>
      <label><input type="radio" name="addSched" value="everyday" ${onbAddSchedType==='everyday'?'checked':''} onchange="onbSetSched('everyday')"> ${t('plan.schedEveryday')}</label>
    </div>
    <div id="addDaysBlock" style="display:${onbAddSchedType==='days'?'block':'none'}">${daysChecks}</div>
    <div id="addIntervalBlock" style="display:${onbAddSchedType==='interval'?'block':'none'}">
      <input type="number" id="addInterval" class="form-input" value="3" min="1" placeholder="${t('sched.interval', {n: 'N'})}">
    </div>
    <div style="font-size:12px;color:#888;margin:6px 0 4px">${t('plan.startingFrom')}</div>
    <input type="date" id="addStart" class="form-input" value="${fmt(todayDate())}">`;
  return `
  <div class="ex" data-form-anim style="margin-top:10px">
    <div class="form-row">
      <label><input type="radio" name="addType" value="existing" ${onbAddType==='existing'?'checked':''} onchange="onbSetAddType('existing')"> ${t('add.existing')}</label>
      <label><input type="radio" name="addType" value="new" ${onbAddType==='new'?'checked':''} onchange="onbSetAddType('new')"> ${t('add.new')}</label>
    </div>
    <div id="addExistingBlock" style="display:${onbAddType==='existing'?'block':'none'}">
      <input type="text" id="addExistingSearch" class="form-input" placeholder="${t('add.searchPlaceholder')}" autocomplete="off" oninput="filterAddExistingList()">
      <div id="addExistingCount" style="color:#6ab0ff;font-size:12px;margin:-2px 0 6px"></div>
      <div id="addExistingList" style="max-height:320px;overflow-y:auto;margin-bottom:8px">
        ${sortedExerciseEntries().map(([id, ex]) => {
          const m = matchExercise(id, ex, '');
          return renderAddExistingRow(id, getExerciseName(id), id === addExistingSelectedId, '', m);
        }).join('')}
      </div>
      <div id="addExistingPreview" class="ex-last" style="margin-top:-4px;color:#888"></div>
      <div id="addExistingSetsWrapper" style="margin-top:8px;display:${(EX[addExistingSelectedId] && EX[addExistingSelectedId].app) ? 'none' : 'block'}">
        <div style="font-size:12px;color:#888;margin:6px 0 4px">${t('plan.setsEmpty')}</div>
        <input type="number" id="addExistingSets" class="form-input" min="1" max="20" placeholder="${t('add.example', {v: 4})}">
      </div>
    </div>
    <div id="addNewBlock" style="display:${onbAddType==='new'?'block':'none'}">
      <input type="text" id="addNewName" class="form-input" placeholder="${t('add.exName')}">
      <div class="form-row">
        <label><input type="radio" name="addNewType" value="sets" checked onchange="document.getElementById('addNewSetsBlock').style.display='block'; updateAddNewMuscleLabel()"> ${t('add.bySets')}</label>
        <label><input type="radio" name="addNewType" value="app" onchange="document.getElementById('addNewSetsBlock').style.display='none'; updateAddNewMuscleLabel()"> ${t('add.byApp')}</label>
      </div>
      <div id="addNewSetsBlock">
        <input type="number" id="addNewSets" class="form-input" value="4" min="1" placeholder="${t('add.setsCount')}">
        <input type="text" id="addNewReps" class="form-input" value="12-15" placeholder="${t('add.reps')}">
        <div style="font-size:12px;color:#888;margin:8px 0 4px">${t('weight.howInput')}</div>
        <div class="form-row" style="flex-direction:column;gap:6px;align-items:flex-start">
          <label><input type="radio" name="addNewWeightMode" value="total" checked> ${t('weight.totalShort')}</label>
          <label><input type="radio" name="addNewWeightMode" value="both"> ${t('weight.bothShort')}</label>
          <label><input type="radio" name="addNewWeightMode" value="one"> ${t('weight.oneShort')}</label>
          <label><input type="radio" name="addNewWeightMode" value="bodyweight"> ${t('weight.bwShort')}</label>
        </div>
        <div style="font-size:11px;color:#777;margin-top:4px">${t('weight.oneMult')}</div>
      </div>
      <div style="font-size:12px;color:#888;margin:8px 0 4px">${t('add.markers')}</div>
      <input type="text" id="addNewMarkers" class="form-input" placeholder="${t('add.markersPlaceholder')}">
      <div id="addNewMusclesLabel" style="font-size:12px;color:#888;margin:8px 0 4px">${t('add.musclesRequired')}</div>
      ${renderMusclePicker({}, 'addNewMuscle')}
    </div>
    ${childScheduleSection}
    ${scheduleSection}
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="mini-btn" style="flex:1" onclick="onbCancelAdd()">${t('plan.cancel')}</button>
      <button class="mini-btn" style="flex:2;background:#2a5a2a;border-color:#3a7a3a" onclick="onbConfirmAdd()">${t('common.add')}</button>
    </div>
  </div>`;
}
function onbConfirmAdd(){
  if(attemptAddExercise()){
    onbAdding = false;
    render();
  }
}

function renderPlanEditForm(item, idx){
  const ex = EX[item.id];
  if(!ex) return '';
  const sched = item.schedule || {};
  const schedType = sched.type || 'days';
  const days = sched.days || [];
  const interval = sched.interval || 3;
  const startDate = sched.startDate || fmt(todayDate());
  const plannedSets = (Number.isFinite(item.sets) && item.sets > 0) ? item.sets : (ex.sets || 4);
  const currentDis = isCurrentlyDisabled(item);
  const isDis = !!currentDis;
  const disReason = currentDis ? (currentDis.reason || '') : '';
  const disUntil = currentDis ? (currentDis.until || '') : '';
  const disFrom = currentDis ? currentDis.from : '';
  const msum = muscleSummary(ex.muscles);

  const toggle = `var f=document.getElementById('peDisFields');f.style.display=this.checked?'block':'none';`;
  const schedToggle = `var d=document.getElementById('peDays'),i=document.getElementById('peInterval');`;

    return `<div class="ex" data-form-anim style="border-color:#3a5a3a;background:#152515;margin-top:6px;margin-bottom:8px">
    <div style="font-size:13px;color:#9f9;margin-bottom:8px;font-weight:600">${t('plan.editingEx', {name: escapeHtml(getExerciseName(item.id))})}</div>
    ${msum ? `<div class="psched" style="color:#666;margin-bottom:8px;font-size:11.5px">${escapeHtml(msum)}</div>` : ''}
    ${renderMarkerCells(item.id, {marginTop: false})}
    <div style="font-size:12px;color:#888;margin:8px 0 4px">${t('plan.schedule')}</div>
    <div class="form-row">
      <label><input type="radio" name="peSched" value="days" ${schedType==='days'?'checked':''} onchange="${schedToggle}d.style.display='block';i.style.display='none'"> ${t('plan.schedDays')}</label>
      <label><input type="radio" name="peSched" value="interval" ${schedType==='interval'?'checked':''} onchange="${schedToggle}d.style.display='none';i.style.display='block'"> ${t('plan.schedInterval')}</label>
      <label><input type="radio" name="peSched" value="even" ${schedType==='even'?'checked':''} onchange="${schedToggle}d.style.display='none';i.style.display='none'"> ${t('plan.schedEven')}</label>
      <label><input type="radio" name="peSched" value="odd" ${schedType==='odd'?'checked':''} onchange="${schedToggle}d.style.display='none';i.style.display='none'"> ${t('plan.schedOdd')}</label>
      <label><input type="radio" name="peSched" value="everyday" ${schedType==='everyday'?'checked':''} onchange="${schedToggle}d.style.display='none';i.style.display='none'"> ${t('plan.schedEveryday')}</label>
    </div>
    <div id="peDays" style="display:${schedType==='days'?'block':'none'}">
      ${WEEK_ORDER.map(d => `<label class="day-chk"><input type="checkbox" class="pe-day" value="${d}" ${days.includes(d)?'checked':''}> ${dayShort(d)}</label>`).join('')}
    </div>
    <div id="peInterval" style="display:${schedType==='interval'?'block':'none'}">
      <input type="number" id="peIntervalVal" class="form-input" value="${interval}" min="1">
    </div>
    ${ex.app ? '' : `<div style="font-size:12px;color:#888;margin:6px 0 4px">${t('plan.sets')}</div>
      <input type="number" id="peSets" class="form-input" min="1" max="20" value="${plannedSets}">`}
    <div style="font-size:12px;color:#888;margin:6px 0 4px">${t('plan.startingFrom')}</div>
    <input type="date" id="peStart" class="form-input" value="${startDate}">
    ${isDis ? `<div class="dis-info">
      ${t('plan.disabledFrom')} <strong>${disFrom}</strong>${disUntil ? ` ${t('plan.until')} <strong>${disUntil}</strong>` : ` ${t('plan.indefinitely')}`}<br>
      ${t('plan.reasonLabel')} <strong>${escapeHtml(disReason)}</strong><br>
      ${t('plan.remaining')} ${disabledUntilLabel(disUntil)}
    </div>` : ''}
    <div style="font-size:13px;color:#ccc;margin:12px 0 6px;padding-top:10px;border-top:1px solid #2a2a2a">
      <label><input type="checkbox" id="peDisChk" ${isDis?'checked':''} onchange="${toggle}">
        ${isDis ? t('plan.manageDisable') : t('plan.cancelEx')}
      </label>
    </div>
    <div id="peDisFields" style="display:${isDis?'block':'none'}">
      <input type="text" id="peDisReason" class="form-input" placeholder="${t('plan.reason')}" value="${escapeHtml(disReason)}">
      <div style="font-size:12px;color:#888;margin:4px 0">${t('plan.disableUntil')}</div>
      <input type="date" id="peDisUntil" class="form-input" value="${disUntil}">
    </div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="mini-btn" style="flex:1" onclick="onbCancelEdit()">${t('plan.cancel')}</button>
      <button class="mini-btn" style="flex:2;background:#2a5a2a;border-color:#3a7a3a" onclick="onbSaveEdit(${idx})">${t('plan.save')}</button>
    </div>
  </div>`;
}

/* ---------- Render helpers ---------- */
function renderBreadcrumb(){
  if(!blockEditPath.length) return '';
  let html = '<div class="breadcrumb">';
  html += `<span class="bc-item" onclick="goToBreadcrumb(0)">${t('misc.plan')}</span>`;
  for (let i = 0; i < blockEditPath.length; i++) {
    const id = blockEditPath[i];
    const block = (onbPlan.blocks || []).find(b => b.id === id);
    if (!block) continue;
    html += ` <span class="bc-sep">›</span> `;
    if (i === blockEditPath.length - 1) {
      html += `<span class="bc-current">${escapeHtml(block.name)}</span>`;
    } else {
      html += `<span class="bc-item" onclick="goToBreadcrumb(${i + 1})">${escapeHtml(block.name)}</span>`;
    }
  }
  html += '</div>';
  return html;
}

function renderPlanItems(){
  const items = onbPlan.items;
  if(!items.length){
    return `<div class="ex" style="color:#777;font-size:13px">${t('plan.empty')}</div>`;
  }
    let html = '';
  const occ = {};
  items.forEach((item, idx) => {
    const ex = EX[item.id];
    if(!ex) return;
    occ[item.id] = (occ[item.id] || 0) + 1;
    const flipKey = `plan:${item.id}:${occ[item.id]}`;
    if(onbEditingIdx === idx){
      html += renderPlanEditForm(item, idx);
      return;
    }
    const dis = isCurrentlyDisabled(item);
    const plannedSets = (Number.isFinite(item.sets) && item.sets > 0) ? item.sets : (ex.sets || 4);
const setsLabel = ex.app ? t('train.byApp') : `${plannedSets} ${plural(plannedSets, 'set')}`;
  const badge = dis ? `<span class="pbadge">${t('plan.disabled')}</span>` : '';
    const msum = muscleSummary(ex.muscles);
    const mus = msum ? `<div class="psched" style="color:#666">${escapeHtml(msum)}</div>` : '';
    const extra = renderDisabledInfoHtml(dis);
         html += `<div class="plan-item ${dis?'disabled':''}" data-flip-key="${flipKey}">
    <div style="flex:1;min-width:0">
      <div class="pname">${escapeHtml(getExerciseName(item.id))}${badge}</div>
      <div class="psched">${scheduleSummary(item.schedule)} · ${setsLabel}</div>
      ${mus} ${renderMarkerChipsOnly(item.id)} ${extra}
    </div>
    <button class="pdel" onclick="startMoveItem(${idx})" title="${t('plan.move')}">⇄</button>
    <button class="pdel" onclick="movePlanItem(${idx},-1)" ${idx===0?'disabled style="opacity:0.3"':''} title="${t('plan.moveUp')}">↑</button>
    <button class="pdel" onclick="movePlanItem(${idx},1)" ${idx===items.length-1?'disabled style="opacity:0.3"':''} title="${t('plan.moveDown')}">↓</button>
    <button class="pdel" style="color:#6ab0ff" onclick="onbShowEdit(${idx})" title="${t('plan.edit')}">✎</button>
    <button class="pdel" onclick="onbRemoveItem(${idx})" title="${t('plan.delete')}">✕</button>
  </div>`;
});
  return html;
}

function renderPlanBlocks(){
  const topBlocks = getTopLevelBlocksLocal();
  if(!topBlocks.length){
    return `<div class="ex" style="color:#777;font-size:13px">${t('plan.emptyBlocks')}</div>`;
  }
  const ps = getPlanSearchState();
  let html = `<h2>${t('plan.blocks', {n: topBlocks.length})}</h2>`;
  topBlocks.forEach(block => {
    const dis = isCurrentlyDisabled(block);
    const badge = dis ? `<span class="pbadge">${t('plan.disabled')}</span>` : '';
    const exCount = getBlockExercises(block, onbPlan.blocks || []).length;
    const countLabel = `${exCount} ${plural(exCount, 'exercise')}`;
    const inside = ps ? ps.matches.filter(m => m.path[0] === block.id).length : 0;
    const searchBadge = inside ? `<span class="plan-search-badge" title="${planText('Совпадений внутри: ','Matches inside: ')}${inside}">🔍 ${inside}</span>` : '';
    html += `<div class="plan-item ${dis?'disabled':''}">
      <div style="flex:1;min-width:0">
        <div class="pname">📦 ${escapeHtml(block.name)}${badge}${searchBadge}</div>
        <div class="psched">${scheduleSummary(block.schedule)} · ${countLabel}${block.shuffle ? ' · 🔀' : ''}</div>
        ${renderDisabledInfoHtml(dis)}
      </div>
      <button class="pdel" style="color:#6ab0ff" onclick="enterBlock('${block.id}')" title="${t('plan.open')}">✎</button>
      <button class="pdel" onclick="deleteBlockById('${block.id}')" title="${t('plan.delete')}">✕</button>
    </div>`;
  });
  return html;
}

function toggleBlockSchedulePreview(blockId){
  schedulePreviewBlockId = (schedulePreviewBlockId === blockId) ? null : blockId;
  render();
}
function blockHasExercisesOn(block, date, allBlocks, visited, forceActive){
  if(!block) return false;
  visited = visited || new Set();
  if(visited.has(block.id)) return false;
  visited.add(block.id);

  const dateStr = fmt(date);
  if(isDisabledOn(block, dateStr)) return false;

  const blockActive = forceActive ? true : isScheduleActive(block.schedule, date);

  for(const child of (block.children || [])){
    const childActive = isChildEntryActive(child, date, block, blockActive, allBlocks);
    if(!childActive) continue;
    if(isDisabledOn(child, dateStr)) continue;

    if(child.type === 'exercise'){
      if(EX[child.id]) return true;
    } else if(child.type === 'block'){
      const nested = getBlockById(allBlocks, child.id);
      if(!nested) continue;
      if(blockHasExercisesOn(nested, date, allBlocks, visited, true)) return true;
    }
  }
  return false;
}
function renderBlockSchedulePreview(block){
  if(!block) return '';
  const weeksToShow = 2;
  const dayShortArr = ['mon','tue','wed','thu','fri','sat','sun'].map(d => t('dow.'+d));
  const today = todayDate();
  const todayStr = fmt(today);
  const dow = (today.getDay() + 6) % 7;
  const monday = new Date(today);
  monday.setDate(monday.getDate() - dow);

  const allBlocks = onbPlan.blocks || [];

  // Компактная рамка вокруг всей сетки
  let html = `<div style="margin-top:8px;padding:8px;background:#111;border:1px solid #262626;border-radius:8px;max-width:340px">`;

  // Шапка
  html += `<div style="display:grid;grid-template-columns:30px repeat(7,1fr);gap:2px;margin-bottom:2px">`;
  html += `<div></div>`;
  dayShortArr.forEach(d => {
    html += `<div style="text-align:center;font-size:10px;color:#888;font-weight:600">${d}</div>`;
  });
  html += `</div>`;

  for(let w = 0; w < weeksToShow; w++){
    const rowStart = new Date(monday);
    rowStart.setDate(rowStart.getDate() + w * 7);
    const label = rowStart.getDate() + '.' + String(rowStart.getMonth()+1).padStart(2,'0');

    html += `<div style="display:grid;grid-template-columns:30px repeat(7,1fr);gap:2px;margin-bottom:2px">`;
    html += `<div style="font-size:9.5px;color:#666;align-self:center">${label}</div>`;

    for(let d = 0; d < 7; d++){
      const cur = new Date(monday);
      cur.setDate(cur.getDate() + w * 7 + d);
      const curStr = fmt(cur);

      const blockDis = isDisabledOn(block, curStr);
      const blockActive = !blockDis && isScheduleActive(block.schedule, cur);
      const hasEx = blockHasExercisesOn(block, cur, allBlocks, new Set(), false);
      const isToday = curStr === todayStr;

      let bg, fg, bd;
      if(blockActive && hasEx){
        // Блок работает — упражнения есть
        bg = '#2a5a2a'; fg = '#9f9'; bd = '1px solid #3a7a3a';
      } else if(blockActive && !hasEx){
        // Блок работает, но упражнений в этот день нет
        bg = '#1a2a1a'; fg = '#5a8a5a'; bd = '1px solid #2a4a2a';
      } else if(!blockActive && hasEx){
        // Блок сам не работает, но независимые дети активны
        bg = '#1a3a5a'; fg = '#7cc0e8'; bd = '1px solid #3a7ac0';
      } else {
        // Тишина
        bg = '#1a1a1a'; fg = '#555'; bd = '1px solid #262626';
      }

      if(isToday) bd = '2px solid #e8c44d';

      html += `<div style="padding:3px 1px;text-align:center;background:${bg};color:${fg};border:${bd};border-radius:3px;font-size:11px;${isToday?'font-weight:600':''}" title="${curStr}">${cur.getDate()}</div>`;
    }

    html += `</div>`;
  }

  // Компактная легенда
  html += `<div style="display:flex;gap:10px;flex-wrap:wrap;font-size:10px;color:#888;margin-top:6px;padding-top:6px;border-top:1px solid #222">
    <span><span style="display:inline-block;width:10px;height:10px;background:#2a5a2a;border:1px solid #3a7a3a;border-radius:2px;vertical-align:middle"></span> ${t('plan.blockWorks')}</span>
    <span><span style="display:inline-block;width:10px;height:10px;background:#1a3a5a;border:1px solid #3a7ac0;border-radius:2px;vertical-align:middle"></span> ${t('plan.childrenOnly')}</span>
    <span><span style="display:inline-block;width:10px;height:10px;background:#1a2a1a;border:1px solid #2a4a2a;border-radius:2px;vertical-align:middle"></span> ${t('plan.planEmpty')}</span>
  </div>`;

  html += `</div>`;
  return html;
}
function renderBlockSettings(block){
  const sched = block.schedule || {};
  let schedType = sched.type || 'none';
  const isTop = isTopLevelBlockLocal(block.id);
  if (schedType === 'delayAfterParent' && isTop) schedType = 'none';
  const days = sched.days || [];
  const interval = sched.interval || 3;
  const delayDays = sched.delayDays ?? 2;
  const startDate = sched.startDate || fmt(todayDate());
  const usages = countBlockUsages(block.id);
  const sharedNote = usages > 0 ? `
    <div style="font-size:11px;color:#7cc0e8;line-height:1.45;margin:0 0 8px">
      ${planText(
        `Расписание общее для всех вложений блока (используется: ${usages}). Правки сразу видны в родительских блоках.`,
        `This schedule is shared by every nesting of the block (used: ${usages}). Edits appear in parent blocks immediately.`
      )}
    </div>` : '';
  return `<div class="ex" style="border-color:#3a5a3a;background:#152515;margin-bottom:10px">
    ${sharedNote}
    <div style="font-size:12px;color:#888;margin-bottom:4px">${t('plan.blockName')}</div>
    <input type="text" id="blkName" class="form-input" value="${escapeHtml(block.name)}" oninput="renameCurrentBlock(this.value)">
    <div id="blkNameWarn" class="warn-text" style="display:none">${t('plan.blockNameWarn')}</div>
    <label class="day-chk" style="margin:8px 0 0">
<input type="checkbox" id="blkShuffle" ${block.shuffle ? 'checked' : ''} onchange="toggleBlockShuffle(this.checked)">
${planText('Перемешивать упражнения каждый день','Shuffle exercises every day')}
</label>
    <div style="font-size:12px;color:#888;margin:8px 0 4px">${t('plan.scheduleBlock')}</div>
    <div class="form-row">
      <label><input type="radio" name="blkSched" value="none" ${schedType==='none'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedNone')}</label>
      <label><input type="radio" name="blkSched" value="days" ${schedType==='days'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedDays')}</label>
      <label><input type="radio" name="blkSched" value="interval" ${schedType==='interval'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedInterval')}</label>
      <label><input type="radio" name="blkSched" value="even" ${schedType==='even'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedEven')}</label>
      <label><input type="radio" name="blkSched" value="odd" ${schedType==='odd'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedOdd')}</label>
      <label><input type="radio" name="blkSched" value="everyday" ${schedType==='everyday'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedEveryday')}</label>
      ${isTop ? '' : `<label><input type="radio" name="blkSched" value="delayAfterParent" ${schedType==='delayAfterParent'?'checked':''} onchange="updateCurrentBlockSchedule()"> ${t('plan.schedDelay')}</label>`}
    </div>
    <div id="blkDays" style="display:${schedType==='days'?'block':'none'}">
      ${WEEK_ORDER.map(d => `<label class="day-chk"><input type="checkbox" class="blk-day" value="${d}" ${days.includes(d)?'checked':''} onchange="updateCurrentBlockSchedule()"> ${dayShort(d)}</label>`).join('')}
    </div>
    <div id="blkInterval" style="display:${schedType==='interval'?'block':'none'}">
      <input type="number" id="blkIntervalVal" class="form-input" value="${interval}" min="1" onchange="updateCurrentBlockSchedule()">
    </div>
    ${isTop ? '' : `<div id="blkDelay" style="display:${schedType==='delayAfterParent'?'block':'none'}">
      <input type="number" id="blkDelayVal" class="form-input" value="${delayDays}" min="0" onchange="updateCurrentBlockSchedule()" placeholder="${planText('Через N дней','After N days')}">
    </div>`}
    <div style="font-size:12px;color:#888;margin:6px 0 4px">${t('plan.startingFrom')}</div>
    <input type="date" id="blkStart" class="form-input" value="${startDate}" onchange="updateCurrentBlockSchedule()">
    <div style="margin-top:8px">
      <button class="mini-btn" onclick="toggleBlockSchedulePreview('${block.id}')" style="padding:4px 10px;font-size:12px">
        ${schedulePreviewBlockId === block.id ? '▼' : '▶'} ${t('plan.schedulePreview')}
      </button>
      ${schedulePreviewBlockId === block.id ? renderBlockSchedulePreview(block) : ''}
    </div>
    ${renderDisableSection('blk', block, true)}
    <button class="mini-btn" style="margin-top:8px;background:#2a5a2a;border-color:#3a7a3a" onclick="updateCurrentBlockDisable()">${t('plan.applyDisable')}</button>
  </div>`;
}

function renderBlockChildren(block){
  const children = block.children || [];
  if(!children.length){
    return `<div class="ex" style="color:#777;font-size:13px">${t('plan.blockEmpty')}</div>`;
  }
  const ps = getPlanSearchState();
  let html = '';
  const seen = {};
  children.forEach((child, idx) => {
    const key = child.type + ':' + child.id;
    seen[key] = (seen[key] || 0) + 1;
    const flipKey = `child:${key}:${seen[key]}`;
    if (editingChildIdx === idx) {
      html += renderChildEditForm(child, idx);
      return;
    }
    if (child.type === 'exercise' && EX[child.id]) {
      const ex = EX[child.id];
      const schedType = child.schedule?.type || 'none';
      const awp = child.activeWithParent !== false;
      let schedLabel = scheduleSummary(child.schedule);
      if (awp && (schedType === 'none' || schedType === 'delayAfterParent')) {
        schedLabel = t('plan.asParent');
      } else if (schedType === 'none') {
        schedLabel = t('plan.everyDay');
      }
      const defaultSets = ex.sets || 4;
      const effectiveSets = (Number.isFinite(child.sets) && child.sets > 0) ? child.sets : defaultSets;
      const setsInfo = ex.app ? t('train.byApp') : `${effectiveSets} ${t('common.setsShort')}`;
      const dis = isCurrentlyDisabled(child);
      const badge = dis ? `<span class="pbadge">${t('plan.disabled')}</span>` : '';
      const hit = ps ? ps.matches.find(m => !m.isItem && m.childIdx === idx && planSearchSamePath(m.path, blockEditPath)) : null;
      const isTarget = !!(ps && ps.current && !ps.current.isItem && ps.current.childIdx === idx && planSearchSamePath(ps.current.path, blockEditPath));
      const nameHtml = hit && hit.match.byName
        ? highlightMatch(getExerciseName(child.id), ps.q, '#f0c860')
        : escapeHtml(getExerciseName(child.id));
      html += `<div class="plan-item ${dis ? 'disabled' : ''}${hit ? ' plan-search-hit' : ''}" ${isTarget ? 'id="plan-search-target"' : ''} data-flip-key="${flipKey}">
        <div style="flex:1;min-width:0">
          <div class="pname">${nameHtml}${badge}</div>
          <div class="psched">${awp ? '' : t('plan.independently') + ' · '}${schedLabel}${child.schedule && child.schedule.startDate ? ' · ' + planText('с','from') + ' ' + child.schedule.startDate : ''} · ${setsInfo}</div>
          ${renderMarkerChipsOnly(child.id)} ${renderDisabledInfoHtml(dis)}
        </div>
        <button class="pdel" onclick="startMoveChild(${idx})" title="${t('plan.move')}">⇄</button>
        <button class="pdel" onclick="moveChild(${idx},-1)" ${idx===0?'disabled style="opacity:0.3"':''} title="${t('plan.moveUp')}">↑</button>
        <button class="pdel" onclick="moveChild(${idx},1)" ${idx===children.length-1?'disabled style="opacity:0.3"':''} title="${t('plan.moveDown')}">↓</button>
        <button class="pdel" style="color:#6ab0ff" onclick="onEditChild(${idx})" title="${t('plan.settings')}">✎</button>
        <button class="pdel" onclick="removeChildAt(${idx})" title="${t('plan.delete')}">✕</button>
      </div>`;
    } else if (child.type === 'block') {
      const nested = (onbPlan.blocks || []).find(b => b.id === child.id);
      if (!nested) return;
      const awp = child.activeWithParent !== false;
      const exCount = getBlockExercises(nested, onbPlan.blocks || []).length;
      const sched = nested.schedule || { type: 'none' };
      let schedLabel = scheduleSummary(sched);
      if (awp && (!sched.type || sched.type === 'none' || sched.type === 'delayAfterParent')) {
        schedLabel = t('plan.byParentSched');
      } else if (!sched.type || sched.type === 'none') {
        schedLabel = t('plan.everyDay');
      }
      const dis = isCurrentlyDisabled(child) || isCurrentlyDisabled(nested);
      const badge = dis ? `<span class="pbadge">${t('plan.disabled')}</span>` : '';
      const inside = ps ? ps.matches.filter(m => planSearchSamePath(m.path.slice(0, blockEditPath.length + 1), blockEditPath.concat(nested.id))).length : 0;
      const searchBadge = inside ? `<span class="plan-search-badge" title="${planText('Совпадений внутри: ','Matches inside: ')}${inside}">🔍 ${inside}</span>` : '';
      html += `<div class="plan-item ${dis ? 'disabled' : ''}" data-flip-key="${flipKey}">
        <div style="flex:1;min-width:0">
          <div class="pname">📦 ${escapeHtml(nested.name)}${badge}${searchBadge}</div>
          <div class="psched">${awp ? t('plan.withParent') : t('plan.independently')} · ${schedLabel} · ${exCount} ${plural(exCount, 'exercise')}${nested.shuffle ? ' · 🔀' : ''}</div>
          ${renderDisabledInfoHtml(dis)}
        </div>
        <button class="pdel" onclick="startMoveChild(${idx})" title="${t('plan.move')}">⇄</button>
        <button class="pdel" onclick="moveChild(${idx},-1)" ${idx===0?'disabled style="opacity:0.3"':''} title="${t('plan.moveUp')}">↑</button>
        <button class="pdel" onclick="moveChild(${idx},1)" ${idx===children.length-1?'disabled style="opacity:0.3"':''} title="${t('plan.moveDown')}">↓</button>
        <button class="pdel" style="color:#6ab0ff" onclick="onEditChild(${idx})" title="${t('plan.settings')}">✎</button>
        <button class="pdel" style="color:#6ab0ff" onclick="enterBlock('${nested.id}')" title="${t('plan.open')}">↗</button>
        <button class="pdel" onclick="removeChildAt(${idx})" title="${t('plan.delete')}">✕</button>
      </div>`;
    }
  });
  return html;
}

function renderAddExistingBlockList(){
  const eligible = getEligibleBlocksForCurrent();
  let inner = '';
  if(!eligible.length){
    inner = `<div style="padding:14px;color:#666;font-size:13px;text-align:center">${t('plan.noBlocksAvail')}</div>`;
  } else {
    inner = eligible.map(b => `<div onclick="addExistingBlockToCurrent('${b.id}')" style="padding:8px 11px;background:#141414;border:1px solid #262626;border-radius:5px;margin-bottom:4px;cursor:pointer;font-size:13px;line-height:1.3;color:#ddd">
      <div>📦 ${escapeHtml(b.name)}</div>
      <div style="font-size:10.5px;color:#6a6a6a;margin-top:3px">${scheduleSummary(b.schedule)}</div>
    </div>`).join('');
  }
  return `<div class="ex" data-form-anim style="margin-top:10px">
    <div style="font-size:13px;color:#9f9;margin-bottom:8px;font-weight:600">${t('plan.addExistingBlockTitle')}</div>
    <div style="max-height:320px;overflow-y:auto;margin-bottom:8px">${inner}</div>
    <button class="mini-btn" style="width:100%" onclick="cancelAddExistingBlock()">${t('plan.cancel')}</button>
  </div>`;
}

/* ---------- Поиск по плану («Свои») ---------- */
let planSearchQuery = '';
let planSearchMatchIdx = 0;

function planSearchSamePath(a, b){
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
function getPlanSearchMatches(q){
  const out = [];
  const ql = String(q || '').trim().toLowerCase();
  if(!ql) return out;
  (onbPlan.items || []).forEach((item, idx) => {
    const ex = EX[item.id];
    if(!ex) return;
    const m = matchExercise(item.id, ex, ql);
    if(m.ok) out.push({ path: [], childIdx: idx, isItem: true, exId: item.id, match: m, trail: [] });
  });
  const blocks = onbPlan.blocks || [];
  const walk = (block, path, trail, guard) => {
    if(guard.has(block.id)) return;
    const nextGuard = new Set(guard);
    nextGuard.add(block.id);
    (block.children || []).forEach((child, idx) => {
      if(child.type === 'exercise'){
        const ex = EX[child.id];
        if(!ex) return;
        const m = matchExercise(child.id, ex, ql);
        if(m.ok) out.push({
          path: path.concat(block.id), childIdx: idx, isItem: false,
          exId: child.id, match: m, trail: trail.concat(block.name)
        });
      } else if(child.type === 'block'){
        const nested = blocks.find(b => b.id === child.id);
        if(nested) walk(nested, path.concat(block.id), trail.concat(block.name), nextGuard);
      }
    });
  };
  getTopLevelBlocksLocal().forEach(b => walk(b, [], [], new Set()));
  return out;
}
function getPlanSearchState(){
  if(view !== 'custom') return null;
  const q = planSearchQuery.trim();
  if(!q) return null;
  const matches = getPlanSearchMatches(q);
  if(!matches.length) return { q, matches, idx: 0, current: null };
  const idx = Math.max(0, Math.min(planSearchMatchIdx, matches.length - 1));
  return { q, matches, idx, current: matches[idx] };
}
function planSearchFocusInput(caret){
  const inp = document.getElementById('plan-search-input');
  if(!inp) return;
  inp.focus();
  const pos = caret == null ? inp.value.length : caret;
  try{ inp.setSelectionRange(pos, pos); }catch(e){}
}
function planSearchScrollToTarget(){
  const el = document.getElementById('plan-search-target');
  if(!el) return;
  el.scrollIntoView({ behavior: __smReduce() ? 'auto' : 'smooth', block: 'center' });
  el.classList.remove('plan-search-flash');
  void el.offsetWidth;
  el.classList.add('plan-search-flash');
}
function planSearchChanged(value){
  const old = document.getElementById('plan-search-input');
  const caret = old ? old.selectionStart : null;
  planSearchQuery = value;
  planSearchMatchIdx = 0;
  const st = getPlanSearchState();
  // Материнские блоки первого совпадения раскрываются автоматически
  if(st && st.current){
    blockEditPath = st.current.path.slice();
    editingChildIdx = null;
  }
  render();
  requestAnimationFrame(() => {
    planSearchFocusInput(caret);
    planSearchScrollToTarget();
  });
}
function planSearchStep(dir){
  const st = getPlanSearchState();
  if(!st || !st.matches.length) return;
  planSearchMatchIdx = (st.idx + dir + st.matches.length) % st.matches.length;
  const m = st.matches[planSearchMatchIdx];
  blockEditPath = m.path.slice();
  editingChildIdx = null;
  render();
  requestAnimationFrame(() => {
    planSearchFocusInput();
    planSearchScrollToTarget();
  });
}
function planSearchKey(e){
  if(e.key === 'Enter'){ e.preventDefault(); planSearchStep(e.shiftKey ? -1 : 1); }
  else if(e.key === 'Escape'){ e.preventDefault(); clearPlanSearch(); }
}
function clearPlanSearch(){
  planSearchQuery = '';
  planSearchMatchIdx = 0;
  render();
  requestAnimationFrame(() => planSearchFocusInput());
}
function renderPlanSearchBar(){
  if(view !== 'custom' || tutorialState.active) return '';
  if(onbAdding || onbAddingBlock || onbEditingIdx !== null || editingChildIdx !== null) return '';
  const st = getPlanSearchState();
  const n = st ? st.matches.length : 0;
  const hasQ = !!planSearchQuery.trim();
  const status = !hasQ ? '' : (n
    ? `<span class="plan-search-count-chip">${st.idx + 1} / ${n}</span>`
    : `<span class="plan-search-count-chip is-empty">${planText('Не найдено','Not found')}</span>`);
  return `
  <div class="plan-search-bar">
    <div class="plan-search-row">
      <span class="plan-search-ico">🔍</span>
      <input type="text" id="plan-search-input" class="form-input" autocomplete="off"
        placeholder="${planText('Поиск упражнения в плане…','Search exercises in plan…')}"
        value="${escapeHtml(planSearchQuery)}"
        oninput="planSearchChanged(this.value)"
        onkeydown="planSearchKey(event)">
      ${status}
      <button class="mini-btn plan-search-nav" onclick="planSearchStep(-1)" ${n < 2 ? 'disabled' : ''}
        title="${planText('Предыдущее совпадение (Shift+Enter)','Previous match (Shift+Enter)')}">‹</button>
      <button class="mini-btn plan-search-nav" onclick="planSearchStep(1)" ${n < 2 ? 'disabled' : ''}
        title="${planText('Следующее совпадение (Enter)','Next match (Enter)')}">›</button>
      ${hasQ ? `<button class="mini-btn plan-search-nav" onclick="clearPlanSearch()" title="${planText('Сбросить поиск (Esc)','Clear search (Esc)')}">✕</button>` : ''}
    </div>
  </div>`;
}
(function injectPlanSearchStyles(){
  if(document.getElementById('plan-search-styles')) return;
  const s = document.createElement('style');
  s.id = 'plan-search-styles';
  s.textContent = `
  .plan-search-bar{margin:10px 0 4px;padding:9px 10px;border:1px solid #3a3324;border-radius:11px;background:linear-gradient(155deg,#232017,#1b1b1b 70%)}
  .plan-search-row{display:flex;align-items:center;gap:6px}
  .plan-search-ico{flex:0 0 auto;font-size:13px;opacity:.8}
  .plan-search-row .form-input{flex:1;min-width:0;margin:0}
  .plan-search-count-chip{flex:0 0 auto;padding:3px 8px;border-radius:20px;border:1px solid #6d5c33;background:#2b2418;color:#f0d17d;font-size:10.5px;white-space:nowrap}
  .plan-search-count-chip.is-empty{border-color:#6b3f3f;background:#2c1e1e;color:#e08a8a}
  .plan-search-nav{flex:0 0 auto;padding:4px 9px;font-size:13px;line-height:1}
  .plan-search-nav:disabled{opacity:.35}
  .plan-item.plan-search-hit{border-color:#806b3c;background:linear-gradient(150deg,#2a2416,#1e1e1e 70%)}
  .plan-item#plan-search-target{border-color:#e8c44d;box-shadow:0 0 0 1px #e8c44d55}
  .plan-search-flash{animation:planSearchFlash .9s var(--sm-ease,cubic-bezier(.22,1,.36,1))}
  @keyframes planSearchFlash{0%{box-shadow:0 0 0 0 rgba(232,196,77,.55)}100%{box-shadow:0 0 0 14px rgba(232,196,77,0)}}
  .plan-search-badge{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:20px;border:1px solid #6d5c33;background:#2b2418;color:#f0d17d;font-size:10px;vertical-align:middle}
  @media(max-width:430px){ .plan-search-row{flex-wrap:wrap} .plan-search-row .form-input{flex:1 1 100%} }
  `;
  document.head.appendChild(s);
})();

function renderPlanBuilderContent(){
const isCustomMode = view === 'custom';
const title = isCustomMode ? t('plan.myPlan') : t('plan.buildPlan');
const subtitle = isCustomMode ? t('plan.addEditDisable') : t('plan.chooseExSched');
const btnText = isCustomMode ? t('plan.save') : t('plan.start');
const currentBlock = getCurrentBlock();
const breadcrumbHtml = renderBreadcrumb();
let contentHtml = '';
if (currentBlock) {
contentHtml += renderBlockSettings(currentBlock);
contentHtml += renderBlockChildren(currentBlock);
} else {
contentHtml += renderPlanItems();
contentHtml += renderPlanBlocks();
}
const restActiveCount = getActiveRestBlocks(todayDate()).length;
const addButtonsHtml = onbAdding || onbAddingBlock || editingChildIdx !== null ? '' :
 `<button class="add-btn" onclick="onbShowAdd()">${t('plan.addExercise')}</button>
  ${currentBlock ? `<button class="add-btn" onclick="showAddExistingBlock()">${t('plan.addExistingBlock')}</button>` : ''}
  <button class="add-btn" onclick="createBlockInCurrent()">${t('plan.createBlock')}</button>
  <button class="add-btn rest-open-btn" onclick="openRestModal()">🛌 ${restText('Отдых','Rest')}${restActiveCount ? ` <span class="rest-open-badge">${restActiveCount}</span>` : ''}</button>`;
const addingFormHtml = onbAdding ? renderAddForm() : '';
const addingBlockHtml = onbAddingBlock ? renderAddExistingBlockList() : '';
const planConfigured = !!localStorage.getItem('planConfigured');
const formOpen = onbAdding || onbEditingIdx !== null || onbAddingBlock || editingChildIdx !== null;
let btnDisabled = false;
if(tutorialState.active){
btnDisabled = false;
} else if(formOpen){
btnDisabled = true;
} else if(isCustomMode && planConfigured && !isCustomDirty()){
btnDisabled = true;
}
const btnAttr = btnDisabled ? 'disabled style="opacity:0.5;cursor:not-allowed"' : '';
const heroHtml = currentBlock ? '' : `<div class="onb-hero" style="padding-bottom:10px"> <div class="ico">🏋️</div> <h1>${title}</h1> <p>${subtitle}</p> </div>`;
return `${heroHtml} ${breadcrumbHtml} ${renderPlanSearchBar()} ${contentHtml} ${addButtonsHtml} ${addingFormHtml} ${addingBlockHtml} <div class="onb-actions"> <button class="primary" onclick="onbSave()" ${btnAttr}>${btnText}</button> </div>`;
}

function renderOnboarding(){
  if (localStorage.getItem('planConfigured') && wizardState.mode === null && !tutorialState.active) {
    wizardState.mode = 'manual';
  }
  if (localStorage.getItem('planConfigured') && wizardState.mode === null) {
    wizardState.mode = 'manual';
  }
  if (wizardState.mode === 'manual') {
    document.getElementById('app').innerHTML = renderPlanBuilderContent();
    return;
  }

  // === Кнопка переключения языка в шапке онбординга ===
  const currentLang = getLang();
  const langBtnHtml = `
    <div style="display:flex;justify-content:flex-end;padding:10px 16px 0">
      <button class="mini-btn" style="background:#2a4a5a;border-color:#3a6a7a;color:#9cf;font-size:12px;padding:6px 12px"
              onclick="setLang(getLang()==='ru'?'en':'ru');render()">
        🌐 ${currentLang === 'en' ? 'English' : 'Русский'}
      </button>
    </div>`;

  const s = wizardState.step;
  let html = langBtnHtml;
  html += `<div class="onb-hero">
    <div class="ico">${s === 0 ? '⚙️' : '🤖'}</div>
    <h1>${s === 0 ? t('onb.createPlan') : t('onb.autoPlan')}</h1>
    <p>${s === 0 ? t('onb.chooseMode') : t('onb.answerQuestions')}</p>
  </div>`;
if(s === 0){
  html += `
    <h2>${t('onb.chooseMode')}</h2>
    <div class="ex" style="display:flex;flex-direction:column;gap:10px">
      <button class="mini-btn" style="padding:14px;font-size:15px;background:#2a4a5a;border-color:#3a6a7a;color:#9cf"
              onclick="wizardSetMode('auto')">
        🤖 ${t('onb.autoPlan')}
      </button>
      <button class="mini-btn" style="padding:14px;font-size:15px;background:#2a5a2a;border-color:#3a7a3a;color:#9f9"
              onclick="wizardSetMode('manual')">
        ⚙️ ${t('onb.manualBtn')}
      </button>
      <button class="mini-btn" style="padding:10px;font-size:13px;background:#333;border-color:#444;color:#ccc;margin-top:6px"
              onclick="showTutorial()">
        🎓 ${t('settings.startTutorial')}
      </button>
    </div>`;
}
if(s === 1){
html += `<h2>${t('onb.equipment')}</h2><div class="ex">`;
EQUIPMENT_OPTIONS.forEach(opt => {
const checked = wizardState.equipment.includes(opt.id) ? 'checked' : '';
html += `<label class="day-chk" style="display:flex;margin-bottom:8px;font-size:14px">
<input type="checkbox" ${checked} onchange="toggleWizardEq('${opt.id}', this.checked)"> ${t(opt.labelKey)}
</label>`;
});
html += `</div>`;
} else if(s === 2){
  html += `<h2>${t('onb.days')}</h2>
    <p style="font-size:12px;color:#888;margin-top:-5px;margin-bottom:10px">${t('onb.daysDesc')}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px">`;
  WEEK_ORDER.forEach(d => {
    const isActive = wizardState.days.includes(d);
    html += `<button class="mini-btn" style="flex:1;min-width:40px;padding:10px;font-size:13px;${isActive?'background:#2a5a2a;border-color:#4a7a4a;color:#9f9':''}" onclick="toggleWizardDay(${d})">${dayShort(d)}</button>`;
  });
  html += `</div>`;
} else if(s === 3){
  html += `<h2>${t('onb.muscles')}</h2><div class="ex">`;
  MUSCLES.forEach(cat => {
    const checked = wizardState.parts.includes(cat.id) ? 'checked' : '';
    html += `<label class="day-chk" style="display:flex;margin-bottom:8px;font-size:14px">
      <input type="checkbox" ${checked} onchange="toggleWizardPart('${cat.id}', this.checked)"> ${t('muscle.'+cat.id)}
    </label>`;
  });
  html += `</div>`;
}
html += `<div class="onb-actions" style="margin-top:20px">`;
if(s > 0){
  html += `<button class="secondary" onclick="wizardPrev()">${t('onb.back')}</button>`;
}
const isValid = checkWizardValid(s);
const btnStyle = isValid ? '' : 'opacity:0.5;';
if(s < 3 && s > 0){
  html += `<button class="primary" onclick="wizardNext()" style="${btnStyle}">${t('onb.next')}</button>`;
} else if(s > 0){
  html += `<button class="primary" onclick="generateAutoPlan()" style="${btnStyle}">${t('onb.create')}</button>`;
}
html += `</div>`;
  
  document.getElementById('app').innerHTML = html;
}




function checkWizardValid(step) {
  if (step === 1) return wizardState.equipment.length > 0;
  if (step === 2) return wizardState.days.length > 0;
  if (step === 3) return wizardState.parts.length > 0;
  return true;
}

function wizardSetMode(mode) {
  wizardState.mode = mode;
  wizardState.step = 1;
  renderOnboarding();
}
function toggleWizardEq(eq, checked) {
  if (checked) { if (!wizardState.equipment.includes(eq)) wizardState.equipment.push(eq); }
  else { wizardState.equipment = wizardState.equipment.filter(e => e !== eq); }
  renderOnboarding();
}
function toggleWizardDay(d) {
  if (wizardState.days.includes(d)) wizardState.days = wizardState.days.filter(x => x !== d);
  else wizardState.days.push(d);
  renderOnboarding();
}
function toggleWizardPart(id, checked) {
  if (checked) { if (!wizardState.parts.includes(id)) wizardState.parts.push(id); }
  else { wizardState.parts = wizardState.parts.filter(p => p !== id); }
  renderOnboarding();
}
function wizardNext() {
  if (!checkWizardValid(wizardState.step)) return;
  wizardState.step++; 
  renderOnboarding(); 
}
function wizardPrev() { 
  if (wizardState.step === 1) { wizardState.mode = null; wizardState.step = 0; }
  else { wizardState.step--; }
  renderOnboarding(); 
}


function renderCustom(){ document.getElementById('app').innerHTML = renderTabs() + renderPlanBuilderContent(); }

function validateAllBlockNames(){
  const names = new Set();
  for(const b of (onbPlan.blocks || [])){
    const trimmed = (b.name || '').trim();
    if(!trimmed){ alert(t('plan.emptyName')); return false; }
    if(names.has(trimmed)){ alert(t('plan.dupName', {name: trimmed})); return false; }
    names.add(trimmed);
  }
  return true;
}

function onbSave(){
  if(!validateAllBlockNames()) return;
  if(onbPlan.items.length === 0 && (onbPlan.blocks||[]).length === 0 && !localStorage.getItem('planConfigured')){
    if(!confirm(t('plan.emptyConfirm'))) return;
  }
  if(onbAdding && hasPendingAddData()){
    if(confirm(t('plan.addBeforeSave'))){
      if(!attemptAddExercise()) return;
    }
    onbAdding = false;
  }
  onbAddingBlock = false;
  editingChildIdx = null;

  saveOnbPlanToStore();
  showToast(getLang() === 'ru' ? 'План сохранён' : 'Plan saved');
  if(view === 'custom'){
    loadOnbPlanFromStore();
    render();
  }else{
    view = 'today';
    currentDate = todayDate();
    showBodyWeightPrompt(); // <-- ДОБАВЛЕНО: запрашиваем вес при старте
    render();
  }
}

function editOwnPlan(){ setView('custom'); }
function generateAutoPlan(){
  if(!checkWizardValid(3)){
    alert(t('plan.selectMuscleGroup'));
    return;
  }

  const selectedEquipment = wizardState.equipment;
  const targetMuscles = [];
  
  // Собираем ID всех мышц из выбранных категорий
  MUSCLES.forEach(cat => {
    if (wizardState.parts.includes(cat.id)) {
      cat.groups.forEach(g => targetMuscles.push(g.id));
    }
  });

  let pool = [];
  const used = new Set();
  
  // Для каждой мышцы ищем лучшее упражнение под инвентарь
  targetMuscles.forEach(mId => {
    const bestEx = Object.entries(EX)
      .map(([id, ex]) => ({ id, ex, share: (ex.muscles && ex.muscles[mId]) || 0 }))
      .filter(item => item.share >= 20) 
      .filter(item => {
        if (used.has(item.id)) return false;
        const markers = getExerciseMarkers(item.id);
        return markers.some(m => selectedEquipment.includes(m));
      })
      .sort((a,b) => b.share - a.share)[0];
      
    if (bestEx) {
      pool.push(bestEx.id);
      used.add(bestEx.id);
    }
  });

  if(pool.length === 0){
    alert(t('plan.noEquipMatch'));
    return;
  }

  // === РАСЧЕТ СМЕЩЕНИЙ (DELAY) ДЛЯ 14-ДНЕВНОГО ЦИКЛА ===
  const startDateObj = todayDate();
  const startDate = fmt(startDateObj);
  const startDow = startDateObj.getDay(); // Текущий день недели (0 - вс, 1 - пн...)
  
  // Сортируем выбранные дни по порядку недели
  const sortedDays = [...wizardState.days].sort((a,b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b));
  const numTrainingDays = sortedDays.length * 2; 
  
  const offsets = [];
  let currentOffset = 0;
  
  // 1. Высчитываем задержку до ПЕРВОГО выбранного дня
  const firstDayIdx = WEEK_ORDER.indexOf(sortedDays[0]);
  const startDayIdx = WEEK_ORDER.indexOf(startDow);
  
  let firstDiff = firstDayIdx - startDayIdx;
  if (firstDiff < 0) firstDiff += 7; // Если день на этой неделе уже прошел, ждем до следующей
  currentOffset = firstDiff;
  offsets.push(currentOffset);
  
  // 2. Высчитываем задержки для остальных дней ПЕРВОЙ недели
  for (let i = 1; i < sortedDays.length; i++) {
    const prevDayIdx = WEEK_ORDER.indexOf(sortedDays[i-1]);
    const dayIdx = WEEK_ORDER.indexOf(sortedDays[i]);
    let diff = dayIdx - prevDayIdx;
    if (diff <= 0) diff += 7; // Переход через воскресенье
    currentOffset += diff;
    offsets.push(currentOffset);
  }
  
  // 3. Высчитываем задержки для ВТОРОЙ недели
  for (let i = 0; i < sortedDays.length; i++) {
    const prevDayIdx = (i === 0) ? WEEK_ORDER.indexOf(sortedDays[sortedDays.length-1]) : WEEK_ORDER.indexOf(sortedDays[i-1]);
    const dayIdx = WEEK_ORDER.indexOf(sortedDays[i]);
    let diff = dayIdx - prevDayIdx;
    if (diff <= 0) diff += 7;
    currentOffset += diff;
    offsets.push(currentOffset);
  }

  // === РАСПРЕДЕЛЕНИЕ УПРАЖНЕНИЙ (МАКС 10 В ДЕНЬ) ===
  const daysExercises = Array.from({ length: numTrainingDays }, () => []);
  let dayCounter = 0;
  pool.forEach(exId => {
    // Если в текущем дне уже 10 упражнений, переходим к следующему
    if (daysExercises[dayCounter].length >= 10) {
      dayCounter = (dayCounter + 1) % numTrainingDays;
    }
    daysExercises[dayCounter].push(exId);
    dayCounter = (dayCounter + 1) % numTrainingDays;
  });

  // === ГЕНЕРАЦИЯ СТРУКТУРЫ ===
  const rootBlockId = 'b' + Date.now().toString(36) + 'root';
  
  const rootBlock = {
    id: rootBlockId,
    name: t('plan.mesocycle'),
    schedule: { type: 'interval', interval: 14, startDate: startDate },
    disabled: null,
    children: []
  };
  
  const newBlocks = [rootBlock];
  
  daysExercises.forEach((exList, i) => {
    if(exList.length === 0) return;
    const subBlockId = 'b' + Date.now().toString(36) + i;
    const dayName = t('plan.trainingN', {n: i+1, day: dayShort(sortedDays[i % sortedDays.length])});
    const children = exList.map(exId => ({
      type: 'exercise',
      id: exId,
      activeWithParent: false,
      schedule: { type: 'none' }
    }));
    newBlocks.push({
      id: subBlockId,
      name: dayName,
      schedule: { type: 'delayAfterParent', delayDays: offsets[i], startDate: startDate },
      disabled: null,
      children: children
    });
    rootBlock.children.push({
      type: 'block',
      id: subBlockId,
      activeWithParent: false
    });
  });

  onbPlan.blocks = newBlocks;
  onbPlan.items = [];
  const validBlockIds = new Set(newBlocks.map(b => b.id));
const restList2 = getRestBlocks();
let restChanged2 = false;
restList2.forEach(r => {
if(Array.isArray(r.targets)){
const kept = r.targets.filter(id => validBlockIds.has(id));
if(kept.length !== r.targets.length){ r.targets = kept; restChanged2 = true; }
}
});
if(restChanged2) saveRestBlocks(restList2);
  saveOnbPlanToStore();
  localStorage.setItem('planConfigured', '1');
  
    view = 'today';
  currentDate = todayDate();
  showBodyWeightPrompt(); // <-- ДОБАВЛЕНО
  render();
}
function render(){
  // Запоминаем горизонтальное положение вкладок
  const oldTabs = document.querySelector('.tabs');
  const tabsScrollLeft = oldTabs ? oldTabs.scrollLeft : null;

  const before = flipCapture();
  renderInner();

  // Возвращаем прокрутку после перерисовки DOM
  if (tabsScrollLeft !== null) {
    requestAnimationFrame(() => {
      const newTabs = document.querySelector('.tabs');

      if (newTabs) {
        newTabs.scrollLeft = Math.min(
          tabsScrollLeft,
          Math.max(0, newTabs.scrollWidth - newTabs.clientWidth)
        );
      }
    });
  }

  flipPlay(before);

  const rm = (typeof __reduceMotion !== 'undefined')
    ? __reduceMotion
    : (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const app = document.getElementById('app');
  if (app && !rm) {
    /* --- Смена вкладки: затухание всего контента --- */
    if (__animState.view !== null && __animState.view !== view) {
      const oldV = __animState.view === 'stats-ex' ? 'stats' : __animState.view;
      const newV = view === 'stats-ex' ? 'stats' : view;
      if (oldV !== newV) {
clearTimeout(__appAnimTimer);
const cls = __navBackAnim ? 'app-back' : 'app-anim';
__navBackAnim = false;
app.classList.remove('app-anim', 'app-back');
void app.offsetWidth;
app.classList.add(cls);
__appAnimTimer = setTimeout(() => app.classList.remove('app-anim', 'app-back'), 320);
}
    }
    __animState.view = view;

    /* --- Открытие формы редактирования: выезд сверху --- */
    const inBlock = blockEditPath.length > 0;
    const curForm = [
      inBlock ? 'B' : 'T',
      onbEditingIdx !== null ? 'e' + onbEditingIdx : '-',
      editingChildIdx !== null ? 'c' + editingChildIdx : '-',
      onbAdding ? 'a' : '-',
      onbAddingBlock ? 'ab' : '-',
    ].join('|');
    if (curForm !== __animState.form) {
      const formEl = app.querySelector('[data-form-anim]');
      if (formEl) {
        formEl.classList.remove('form-anim');
        void formEl.offsetWidth;
        formEl.classList.add('form-anim');
        setTimeout(() => formEl.classList.remove('form-anim'), 280);
      }
    }
    __animState.form = curForm;
  } else {
__animState.view = view;
__animState.form = null;
}
requestAnimationFrame(() => refreshVisibleTrainCharts());
navSyncBackEntry();
}

function renderInner(){
  if(needsOnboarding() || view === 'onboarding'){
    renderOnboarding();
    return;
  }
  if(view === 'history') renderHistory();
  else if(view === 'custom') renderCustom();
  else if(view === 'search') renderSearch();
  else if(view === 'stats') renderStats();
  else if(view === 'stats-ex') renderExerciseStats();
  else if(view === 'trainer') renderTrainer();
  else if(view === 'settings') renderSettings();
  else renderToday();
}

function setView(v){
  if(view === 'custom' && v !== 'custom'){
    const hasPending = onbAdding || onbEditingIdx !== null || onbAddingBlock || editingChildIdx !== null;
    const hasUnsaved = isCustomDirty();
    if(hasPending || hasUnsaved){
      if(confirm(t('plan.saveBeforeLeave'))){
        onbAdding = false;
        onbEditingIdx = null;
        onbAddingBlock = false;
        editingChildIdx = null;
        if (validateAllBlockNames()) saveOnbPlanToStore();
      } else {
        loadOnbPlanFromStore();
      }
    }
  }
  if(v !== 'custom'){
    planSearchQuery = '';
    planSearchMatchIdx = 0;
  }
  if(v !== view && !__navSuppressViewPush) navRememberView(view);
  if(v === 'custom' && prevView !== 'custom'){
    blockEditPath = [];
    planSearchQuery = '';
    planSearchMatchIdx = 0;
    loadOnbPlanFromStore();
  }
  prevView = v;
  view = v;
  if(v === 'stats') statsExerciseId = null;
  render();
}

function shiftDay(d){
const app = document.getElementById('app');
if(__smReduce() || !app){
currentDate.setDate(currentDate.getDate() + d);
render();
return;
}
app.style.transition = 'transform .15s ease-in,opacity .15s ease-in';
app.style.transform = `translateX(${d > 0 ? -18 : 18}px)`;
app.style.opacity = '0';
setTimeout(() => {
currentDate.setDate(currentDate.getDate() + d);
app.style.transition = 'none';
app.style.transform = `translateX(${d > 0 ? 18 : -18}px)`;
render();
requestAnimationFrame(() => {
app.style.transition = 'transform .22s cubic-bezier(.22,1,.36,1),opacity .22s';
app.style.transform = '';
app.style.opacity = '';
});
}, 150);
}
function toggleDone(logKey, checked){
const exId = logBaseId(logKey);
const ex = EX[exId];
if(!ex) return;
const d = fmt(currentDate), logs = store.logs;
// Нельзя отметить выполнение, если во всех подходах повторения пустые или 0.
// Упражнения «через приложение» подтверждаются диалогом — подходы им не нужны.
if(checked && !ex.app){
const sets = logs[d]?.[logKey]?.sets || [];
const hasReps = sets.some(s => s && parseFloat(s.r) > 0);
if(!hasReps){
showToast(bwText('Сначала заполни повторения хотя бы в одном подходе','Enter reps in at least one set first'), 'warn');
render(); // возвращаем галочку в неотмеченное состояние
requestAnimationFrame(() => {
const card = document.querySelector(`.ex[data-log-key="${logKey}"]`);
if(!card) return;
card.classList.add('flash-invalid');
setTimeout(() => card.classList.remove('flash-invalid'), 750);
});
return;
}
}
if(checked && ex.app){
if(!confirm(t('train.confirmApp', {name: ex.name}))){ render(); return; }
}
logs[d] = logs[d] || {};
logs[d][logKey] = logs[d][logKey] || {};
if(checked && logs[d][logKey]._skipped) delete logs[d][logKey]._skipped;
logs[d][logKey].done = checked;
if(!checked){
const sets = logs[d][logKey].sets;
const hasSets = sets && sets.some(x => x && (x.w || x.r));
if(!hasSets && !logs[d][logKey]._skipped) delete logs[d][logKey];
}
if(logs[d]){
const nonMeta = Object.keys(logs[d]).filter(k => !k.startsWith('_'));
if(!nonMeta.length && !logs[d]._skip && !logs[d]._note && !logs[d]._skippedBlocks) delete logs[d];
}
store.logs = logs;
// Немедленно пересчитываем кредиты после отмены или выполнения.
syncCreditsFromLogs();
render();
const card = document.querySelector(`.ex[data-log-key="${logKey}"]`);
if(card && !__smReduce()){
card.classList.add(checked ? 'flash-done' : 'flash-undo');
setTimeout(() => card.classList.remove('flash-done', 'flash-undo'), 750);
}
}

function onSetInput(logKey, idx, field, el){
  let v = el.value;
  if(field === 'w'){
    v = v.replace(',', '.').replace(/[^\d.]/g,'');
    const parts = v.split('.');
    if(parts.length > 2) v = parts[0] + '.' + parts.slice(1).join('');
  } else {
    v = v.replace(/,/g, '.').split('.')[0].replace(/\D/g,'');
  }
  if(v !== el.value) el.value = v;
  setSet(logKey, idx, field, v);
}
function changeSets(logKey, delta){
    const dateStr = fmt(currentDate);
    const logs = store.logs;
    logs[dateStr] = logs[dateStr] || {};
    logs[dateStr][logKey] = logs[dateStr][logKey] || {};
    const log = logs[dateStr][logKey];
    const exId = logBaseId(logKey);
    const current = (Number.isFinite(log._customSets) && log._customSets > 0) ? log._customSets : getExSets(exId, logKey, dateStr);
    const next = current + delta;
    if (next < 1 || next > 20) return;
    if (delta < 0) {
        const sets = log.sets || [];
        const removingIdx = current - 1;
        const setToRemove = sets[removingIdx];
        const hasData = setToRemove && (setToRemove.w || setToRemove.r);
        const msg = hasData
        ? t('train.decreaseSetsData', {from: current, to: next, n: current, w: setToRemove.w || '—', r: setToRemove.r || '—'})
        : t('train.decreaseSets', {from: current, to: next});
        if(!confirm(msg)) return;
        if (sets.length > removingIdx) sets.splice(removingIdx, 1);
    }
    log._customSets = next;
    store.logs = logs;
    syncCreditsFromLogs();
    render();
}
function setSet(logKey, idx, field, value){
    const d = fmt(currentDate), logs = store.logs;
    logs[d] = logs[d] || {}; logs[d][logKey] = logs[d][logKey] || {};
    const arr = logs[d][logKey].sets || (logs[d][logKey].sets = []);
    arr[idx] = arr[idx] || {};
    arr[idx][field] = value;
    store.logs = logs;
    syncCreditsFromLogs();
    updateExerciseUI(logKey);
    updateDayMeta();
}
function getExerciseBadges(logKey, log, dateStr){
    const exId = logBaseId(logKey);
    const pr = getPRBadgesHtml(exId, log, dateStr);
    const steady = EX[exId] && !EX[exId].app ? checkSteadyAllSets(exId, log, dateStr, logKey) : null;
    const steadyHtml = steady ? `<span class="pr-badge pr-max" title="${t('misc.allSameMax')}">🎯 ${steady.count}×${steady.r}</span>` : '';
    return pr + steadyHtml;
}

/* ============================================================
СИСТЕМНАЯ КНОПКА «НАЗАД» = НАВИГАЦИЯ ВНУТРИ ПРИЛОЖЕНИЯ
============================================================ */
let __navReady = false;
let __navPushed = false;
let __navObserver = null;
let __navViewStack = [];
let __navSuppressViewPush = false;
let __navBackAnim = false;

const APP_BACK_OVERLAYS = [
  ['#app-update-modal',              () => dismissAppUpdateModal()],
  ['.goal-detail-backdrop',          () => closeGoalCardPopup()],
  ['#tournament-final-popup',        () => closeTournamentFinalPopup()],
  ['#tournament-daily-popup',        () => closeTournamentDailyPopup()],
  ['#tournament-achievement-detail', () => closeTournamentAchievementDetails()],
  ['#developer-grant-modal',         () => closeDeveloperGrantModal()],
  ['#rating-modal',                  () => closeRatingModal()],
  ['#move-modal',                    () => closeMoveModal()],
  ['#rest-modal',                    () => closeRestModal()],
  ['#fortune-modal',                 () => closeFortunePicker()],
  ['#challenges-modal',              () => closeChallengesModal()],
  ['#adhoc-modal',                   () => closeAdHocPicker()],
  ['#marker-modal',                  () => closeMarkerModal()],
  ['#changelog-modal',               () => closeChangelogModal()]
];

function navRememberView(v){
  if(!v || v === 'onboarding') return;
  if(__navViewStack[__navViewStack.length - 1] === v) return;
  __navViewStack.push(v);
  if(__navViewStack.length > 30) __navViewStack.shift();
}

function appBackAction(){
  if(document.getElementById('bw-prompt-modal')) return null;
  if(document.getElementById('tutorial-modal')) return null;
  if(typeof tutorialState !== 'undefined' && tutorialState.active) return null;

  for(const [sel, close] of APP_BACK_OVERLAYS){
    const el = document.querySelector(sel);
    if(!el || el.classList.contains('modal-closing')) continue;
    if(sel === '#adhoc-modal' && el.style.display === 'none') continue;
    return close;
  }

  if(view === 'stats-ex'){
    return () => { __navBackAnim = true; __navSuppressViewPush = true; setView('stats'); __navSuppressViewPush = false; };
  }
  if(view === 'custom'){
    if(editingChildIdx !== null) return () => onCancelChildEdit();
    if(onbAddingBlock)           return () => cancelAddExistingBlock();
    if(onbAdding)                return () => onbCancelAdd();
    if(onbEditingIdx !== null)   return () => onbCancelEdit();
    if(blockEditPath.length)     return () => goToBreadcrumb(blockEditPath.length - 1);
  }
  if(view === 'onboarding' && wizardState.mode && wizardState.step > 0){
    return () => wizardPrev();
  }
  if(view === 'search' && searchQuery){
    return () => { searchQuery = ''; render(); };
  }

  if(__navViewStack.length){
    return () => {
      const v = __navViewStack.pop();
      __navBackAnim = true;
      __navSuppressViewPush = true;
      setView(v);
      __navSuppressViewPush = false;
    };
  }

  // Возвращаться некуда → открываем «Тренировку»
  if(view !== 'today' && view !== 'onboarding' && !needsOnboarding()){
    return () => {
      __navBackAnim = true;
      __navSuppressViewPush = true;
      setView('today');
      __navSuppressViewPush = false;
    };
  }
  return null;
}

function navEnsureGuard(){
  if(!__navReady || __navPushed) return;
  __navPushed = true;
  try { history.pushState({ __appBack: 1 }, ''); }
  catch(e){ __navPushed = false; }
}

function navSyncBackEntry(){
  navEnsureGuard();
}

function onAppBackPop(){
  __navPushed = false;
  const action = appBackAction();
  if(action) action();
  navEnsureGuard();
}

function initAppBackNavigation(){
  if(__navReady) return;
  __navReady = true;
  try{ history.scrollRestoration = 'manual'; }catch(e){}
  window.addEventListener('popstate', onAppBackPop);

  // Всегда создаём защитную запись, даже если состояние уже есть
  navEnsureGuard();

  if(!__navObserver && typeof MutationObserver !== 'undefined'){
    __navObserver = new MutationObserver(list => {
      const relevant = list.some(m =>
        [...m.addedNodes, ...m.removedNodes].some(n =>
          n.nodeType === 1 && n.id !== 'sm-toasts'
        )
      );
      if(relevant) navSyncBackEntry();
    });
    __navObserver.observe(document.body, { childList: true });
  }
}

/* ============================================================
БЛОКИ ОТДЫХА — разгрузка, отпуск, восстановление.
Хранятся в ownPlan.restBlocks → автоматически в бэкапе.
============================================================ */
const REST_COLORS = ['#5aa9e6','#7cc0e8','#4ec9c0','#6a8fe8','#8fd0f0','#4a7fb5'];
let restModalEditing = null;   // null | 'new' | id
let restCalMonth = null;
let restCalFilter = 'all';
function restText(ru, en){ return getLang() === 'ru' ? ru : en; }
function restColor(idx){ return REST_COLORS[idx % REST_COLORS.length]; }
function restDuration(r){ return Math.max(1, Math.min(60, parseInt(r.duration, 10) || 1)); }
function getRestBlocks(){
const own = ownPlanStore.get();
return (own && Array.isArray(own.restBlocks)) ? own.restBlocks : [];
}
function saveRestBlocks(list){
const own = ownPlanStore.get() || { enabled: true, items: [], blocks: [] };
own.restBlocks = list;
ownPlanStore.set(own);
}
function restDaysLeft(untilStr){
if(!untilStr) return 0;
const [uy, um, ud] = untilStr.split('-').map(Number);
const t0 = todayDate();
return Math.max(0, Math.round((Date.UTC(uy, um-1, ud) - Date.UTC(t0.getFullYear(), t0.getMonth(), t0.getDate())) / 86400000) + 1);
}
function isRestTriggerOn(rest, date){
const s = rest.schedule || {};
if(s.type === 'once') return !!s.startDate && fmt(date) === s.startDate;
return isScheduleActive(s, date, s.startDate);
}
// Отдых активен, если где-то в окне [date-duration+1 .. date] был старт по расписанию
function getActiveRestBlocks(date){
const out = [];
const d0 = new Date(date); d0.setHours(0,0,0,0);
getRestBlocks().forEach((r, idx) => {
const dur = restDuration(r);
for(let back = 0; back < dur; back++){
const d = new Date(d0); d.setDate(d.getDate() - back);
if(isRestTriggerOn(r, d)){
const end = new Date(d); end.setDate(end.getDate() + dur - 1);
const until = fmt(end);
out.push({ ...r, _idx: idx, _color: restColor(idx), _start: fmt(d), _until: until, _left: restDaysLeft(until) });
break;
}
}
});
return out;
}
function getNextRestStart(r){
const today = todayDate();
for(let i = 0; i <= 400; i++){
const d = new Date(today); d.setDate(d.getDate() + i);
if(isRestTriggerOn(r, d)) return { date: fmt(d), inDays: i };
}
return null;
}
function getRestCoverage(date){
const active = getActiveRestBlocks(date);
if(!active.length) return null;
const own = ownPlanStore.get();
const blocks = (own && own.blocks) || [];
const ids = new Set();
let all = false;
let until = null;
const names = [];
active.forEach(r => {
names.push(r.name);
if(!until || r._until > until) until = r._until;
if(r.targets === 'all'){ all = true; return; }
(r.targets || []).forEach(id => getBlockDescendantIds(blocks, id).forEach(x => ids.add(x)));
});
return { active, all, ids, reason: names.join(' + '), until };
}
function restScheduleLabel(r){
const s = r.schedule || {};
return s.type === 'once' ? restText('Разово','One-time') : scheduleSummary(s);
}
function restTargetsLabel(r){
if(r.targets === 'all') return restText('Весь план','Whole plan');
const blocks = (ownPlanStore.get() || {}).blocks || [];
const names = (r.targets || []).map(id => { const b = getBlockById(blocks, id); return b ? b.name : null; }).filter(Boolean);
return names.length ? names.join(', ') : restText('Цели не выбраны','No targets selected');
}
/* ---------- Модалка ---------- */
function openRestModal(){
restModalEditing = null;
if(!restCalMonth){ const n = todayDate(); restCalMonth = new Date(n.getFullYear(), n.getMonth(), 1); }
const old = document.getElementById('rest-modal');
if(old) old.remove();
document.body.insertAdjacentHTML('beforeend', renderRestModal());
}
function closeRestModal(){
animateModalClose(document.getElementById('rest-modal'));
}
function refreshRestModal(){
const old = document.getElementById('rest-modal');
const scroll = old ? (old.querySelector('.rest-panel') || {}).scrollTop || 0 : 0;
if(old) old.remove();
document.body.insertAdjacentHTML('beforeend', renderRestModal());
const root = document.getElementById('rest-modal');
if(root){
root.classList.add('modal-no-anim');
const p = root.querySelector('.rest-panel');
if(p) p.scrollTop = scroll;
}
}
function restStartEdit(id){ restModalEditing = id; refreshRestModal(); }
function restCancelEdit(){ restModalEditing = null; refreshRestModal(); }
function restSchedUI(){
const type = (document.querySelector('input[name="restSched"]:checked') || {}).value;
const d = document.getElementById('rest-days-box');
const i = document.getElementById('rest-interval-box');
if(d) d.style.display = type === 'days' ? 'block' : 'none';
if(i) i.style.display = type === 'interval' ? 'block' : 'none';
}
function restSetDuration(n){
const el = document.getElementById('rest-duration');
if(el) el.value = n;
}
function restTargetsUI(){
const all = document.getElementById('rest-target-all').checked;
const box = document.getElementById('rest-targets-list');
if(box){
box.style.opacity = all ? '.35' : '1';
box.querySelectorAll('input').forEach(i => i.disabled = all);
}
}
function restFormSave(id){
const name = document.getElementById('rest-name').value.trim() || restText('Отдых','Rest');
const type = (document.querySelector('input[name="restSched"]:checked') || {}).value || 'interval';
const startDate = document.getElementById('rest-start').value || fmt(todayDate());
const duration = Math.max(1, Math.min(60, parseInt(document.getElementById('rest-duration').value, 10) || 1));
const schedule = { type, startDate };
if(type === 'days'){
const days = [...document.querySelectorAll('.rest-day:checked')].map(e => parseInt(e.value));
if(!days.length){ alert(restText('Выбери хотя бы один день недели','Pick at least one weekday')); return; }
schedule.days = days;
}
if(type === 'interval'){
schedule.interval = Math.max(1, parseInt(document.getElementById('rest-interval').value, 10) || 28);
}
let targets = 'all';
if(!document.getElementById('rest-target-all').checked){
targets = [...document.querySelectorAll('.rest-target:checked')].map(e => e.value);
if(!targets.length){ alert(restText('Выбери блоки плана или отметь «Весь план»','Select plan blocks or check "Whole plan"')); return; }
}
const list = getRestBlocks();
if(id === 'new'){
list.push({ id: 'rest' + Date.now().toString(36) + Math.random().toString(36).slice(2,5), name, schedule, duration, targets });
} else {
const i = list.findIndex(x => x.id === id);
if(i >= 0) list[i] = { ...list[i], name, schedule, duration, targets };
}
saveRestBlocks(list);
restModalEditing = null;
refreshRestModal();
render();
showToast(restText('Отдых сохранён','Rest saved'));
}
function restDelete(id){
const r = getRestBlocks().find(x => x.id === id);
if(!r) return;
if(!confirm(restText(`Удалить блок отдыха «${r.name}»?`,`Delete rest block "${r.name}"?`))) return;
saveRestBlocks(getRestBlocks().filter(x => x.id !== id));
if(restCalFilter === id) restCalFilter = 'all';
if(restModalEditing === id) restModalEditing = null;
refreshRestModal();
render();
}
function shiftRestMonth(d){
restCalMonth = new Date(restCalMonth.getFullYear(), restCalMonth.getMonth() + d, 1);
refreshRestModal();
}
function restCalSetFilter(v){ restCalFilter = v; refreshRestModal(); }
/* ---------- Календарь отдыха ---------- */
function renderRestCalendar(){
const m = restCalMonth;
const y = m.getFullYear(), mo = m.getMonth();
const rests = getRestBlocks();
const todayStr = fmt(todayDate());
const offset = (new Date(y, mo, 1).getDay() + 6) % 7;
const dim = new Date(y, mo + 1, 0).getDate();
let cells = '';
['mon','tue','wed','thu','fri','sat','sun'].forEach(d => { cells += `<div class="rest-cal-dow">${t('dow.'+d)}</div>`; });
for(let i = 0; i < offset; i++) cells += '<div class="rest-cal-cell empty"></div>';
for(let day = 1; day <= dim; day++){
const ds = `${y}-${String(mo+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
const act = getActiveRestBlocks(new Date(ds+'T00:00:00')).filter(r => restCalFilter === 'all' || r.id === restCalFilter);
const isToday = ds === todayStr;
const bg = act.length ? act[0]._color + '26' : 'transparent';
const bd = isToday ? '#e8c44d' : (act.length ? act[0]._color + '66' : '#2a2a2a');
const dots = act.map(r => `<i style="background:${r._color}"></i>`).join('');
cells += `<div class="rest-cal-cell${isToday ? ' today' : ''}${act.length ? ' has-rest' : ''}" style="background:${bg};border-color:${bd}" title="${escapeHtml(act.map(r => r.name).join(', '))}">${day}<span class="rest-cal-dots">${dots}</span></div>`;
}
const filterOpts = [`<option value="all"${restCalFilter==='all'?' selected':''}>${restText('Все блоки отдыха','All rest blocks')}</option>`]
.concat(rests.map(r => `<option value="${r.id}"${restCalFilter===r.id?' selected':''}>${escapeHtml(r.name)}</option>`)).join('');
const legend = rests.map((r, idx) => `<span class="rest-legend-item"><i style="background:${restColor(idx)}"></i>${escapeHtml(r.name)}</span>`).join('');
return `
<div class="rest-cal">
 <div class="rest-cal-head">
   <strong>📅 ${restText('Календарь отдыха','Rest calendar')}</strong>
   <select class="rest-cal-filter" onchange="restCalSetFilter(this.value)">${filterOpts}</select>
 </div>
 <div class="rest-cal-nav">
   <button class="mini-btn" onclick="shiftRestMonth(-1)">‹</button>
   <span>${monthName(mo)} ${y}</span>
   <button class="mini-btn" onclick="shiftRestMonth(1)">›</button>
 </div>
 <div class="rest-cal-grid">${cells}</div>
 ${legend ? `<div class="rest-legend">${legend}</div>` : ''}
</div>`;
}
/* ---------- Форма ---------- */
function renderRestForm(r){
const isNew = !r;
const id = isNew ? 'new' : r.id;
const s = (r && r.schedule) || { type: 'interval', interval: 28, startDate: fmt(todayDate()) };
const type = s.type || 'interval';
const days = s.days || [];
const duration = r ? restDuration(r) : 7;
const targets = r ? r.targets : 'all';
const selected = new Set(Array.isArray(targets) ? targets : []);
const blocks = (ownPlanStore.get() || {}).blocks || [];
const schedOpts = [
['interval', t('plan.schedInterval')],
['days', t('plan.schedDays')],
['everyday', t('plan.schedEveryday')],
['even', t('plan.schedEven')],
['odd', t('plan.schedOdd')],
['once', restText('Разово (отпуск)','One-time (vacation)')]
];
const targetsHtml = blocks.length
? blocks.map(b => `<label class="day-chk" style="margin:0"><input type="checkbox" class="rest-target" value="${b.id}" ${selected.has(b.id)?'checked':''} ${targets==='all'?'disabled':''}> 📦 ${escapeHtml(b.name)}</label>`).join('')
: `<div style="color:#777;font-size:12px">${restText('В плане пока нет блоков — можно выбрать «Весь план».','No blocks in the plan yet — you can pick "Whole plan".')}</div>`;
return `
<div class="rest-form">
 <strong style="color:#bfe4f7">${isNew ? restText('Новый блок отдыха','New rest block') : restText('Настройка отдыха','Edit rest block')}</strong>
 <div class="rest-form-label">${restText('Название','Name')}</div>
 <input type="text" id="rest-name" class="form-input" value="${escapeHtml(r ? r.name : '')}" placeholder="${restText('Разгрузочная неделя','Deload week')}">
 <div class="rest-form-label">${restText('Расписание стартов','Start schedule')}</div>
 <div class="form-row">
   ${schedOpts.map(([v, lbl]) => `<label><input type="radio" name="restSched" value="${v}" ${type===v?'checked':''} onchange="restSchedUI()"> ${lbl}</label>`).join('')}
 </div>
 <div id="rest-days-box" style="display:${type==='days'?'block':'none'}">
   ${WEEK_ORDER.map(d => `<label class="day-chk"><input type="checkbox" class="rest-day" value="${d}" ${days.includes(d)?'checked':''}> ${dayShort(d)}</label>`).join('')}
 </div>
 <div id="rest-interval-box" style="display:${type==='interval'?'block':'none'}">
   <input type="number" id="rest-interval" class="form-input" min="1" value="${s.interval || 28}">
 </div>
 <div class="rest-form-label">${restText('Дата старта','Start date')}</div>
 <input type="date" id="rest-start" class="form-input" value="${s.startDate || fmt(todayDate())}">
 <div class="rest-form-label">${restText('Длительность, дней','Duration, days')}</div>
 <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
   <input type="number" id="rest-duration" class="form-input" min="1" max="60" value="${duration}" style="width:90px;flex:0 0 90px">
   ${[1,3,7,14].map(n => `<button type="button" class="mini-btn" style="padding:5px 10px" onclick="restSetDuration(${n})">${n}</button>`).join('')}
 </div>
 <div style="font-size:11px;color:#8fb8d8;margin-top:5px;line-height:1.45">${restText('Отдых идёт столько дней подряд от каждого старта расписания. «Разово» — один период от даты старта.','Rest runs this many consecutive days from each schedule start. "One-time" is a single period from the start date.')}</div>
 <div class="rest-form-label">${restText('На что действует','Applies to')}</div>
 <label class="day-chk" style="margin:0 0 6px"><input type="checkbox" id="rest-target-all" ${targets==='all'?'checked':''} onchange="restTargetsUI()"> ${restText('Весь план (включая отдельные упражнения)','Whole plan (including loose exercises)')}</label>
 <div id="rest-targets-list" class="rest-targets-list" style="opacity:${targets==='all'?'.35':'1'}">${targetsHtml}</div>
 <div style="font-size:11px;color:#8fb8d8;margin-top:5px">${restText('Вложенные блоки учитываются автоматически.','Nested blocks are included automatically.')}</div>
 <div style="display:flex;gap:8px;margin-top:12px">
   <button class="mini-btn" style="flex:1" onclick="restCancelEdit()">${t('plan.cancel')}</button>
   <button class="mini-btn" style="flex:2;background:#1b3a52;border-color:#3a6a8a;color:#bfe4f7" onclick="restFormSave('${id}')">${t('plan.save')}</button>
 </div>
</div>`;
}
function renderRestCard(r, idx){
const color = restColor(idx);
const active = getActiveRestBlocks(todayDate()).find(a => a.id === r.id);
let statusHtml;
if(active){
statusHtml = `<span class="rest-badge is-active">❄ ${restText('Идёт сейчас','Active now')} · ${restText('осталось','left')} ${active._left} ${plural(active._left,'day')}</span>`;
} else {
const next = getNextRestStart(r);
statusHtml = next
? `<span class="rest-badge">${restText('Старт','Starts')} ${next.date}${next.inDays === 0 ? '' : ` · ${restText('через','in')} ${next.inDays} ${plural(next.inDays,'day')}`}</span>`
: `<span class="rest-badge is-off">${restText('Не запланирован','Not scheduled')}</span>`;
}
return `
<div class="rest-card" style="border-left:3px solid ${color}">
 <div style="flex:1;min-width:0">
   <div class="rest-card-name"><i style="background:${color}"></i>${escapeHtml(r.name)}</div>
   <div class="rest-card-meta">${restScheduleLabel(r)} · ${restDuration(r)} ${plural(restDuration(r),'day')} · ${escapeHtml(restTargetsLabel(r))}</div>
   ${statusHtml}
 </div>
 <button class="pdel" style="color:#6ab0ff" onclick="restStartEdit('${r.id}')" title="${t('plan.edit')}">✎</button>
 <button class="pdel" onclick="restDelete('${r.id}')" title="${t('plan.delete')}">✕</button>
</div>`;
}
function renderRestModal(){
const rests = getRestBlocks();
const active = getActiveRestBlocks(todayDate());
const editing = restModalEditing === 'new'
? renderRestForm(null)
: restModalEditing
? renderRestForm(rests.find(r => r.id === restModalEditing) || null)
: '';
const listHtml = restModalEditing ? '' : (rests.length
? rests.map((r, idx) => renderRestCard(r, idx)).join('')
: `<div class="rest-empty">${restText('Блоков отдыха пока нет. Добавь разгрузочную неделю или отпуск — план сам подсветит и заблокирует нужные дни.','No rest blocks yet. Add a deload week or a vacation — the plan will mark and block the right days automatically.')}</div>`);
const activeStrip = active.length
? `<div class="rest-active-strip">❄ ${restText('Сейчас отдыхает','Resting now')}: ${active.map(r => `<span style="color:${r._color}">${escapeHtml(r.name)}</span>`).join(', ')} · ${restText('до','until')} ${active.reduce((m, r) => r._until > m ? r._until : m, active[0]._until)}</div>`
: '';
return `
<div id="rest-modal" onclick="if(event.target===this)closeRestModal()">
 <div class="rest-panel">
   <div class="rest-head">
     <div style="min-width:0;flex:1">
       <h2>🛌 ${restText('Отдых','Rest')}</h2>
       <p>${restText('Плановые паузы: разгрузка, отпуск, восстановление. В дни отдыха блоки плана блокируются и уходят вниз списка.','Planned pauses: deload, vacation, recovery. On rest days plan blocks are locked and move to the bottom.')}</p>
     </div>
     <button class="rating-modal-close" onclick="closeRestModal()">×</button>
   </div>
   ${activeStrip}
   ${listHtml}
   ${editing}
   ${restModalEditing ? '' : `<button class="add-btn" style="margin-top:10px;background:#1b3a52;border-color:#3a6a8a;color:#bfe4f7" onclick="restStartEdit('new')">＋ ${restText('Добавить блок отдыха','Add rest block')}</button>`}
   ${renderRestCalendar()}
   <button class="rest-done" onclick="closeRestModal()">${t('common.close')}</button>
 </div>
</div>`;
}
document.addEventListener('keydown', e => {
if(e.key === 'Escape' && document.getElementById('rest-modal')) closeRestModal();
});
/* ---------- Стили ---------- */
(function injectRestStyles(){
if(document.getElementById('rest-styles')) return;
const s = document.createElement('style');
s.id = 'rest-styles';
s.textContent = `
#rest-modal{position:fixed;inset:0;z-index:10060;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;animation:smFadeIn var(--sm-med) var(--sm-ease);}
.rest-panel{width:100%;max-width:560px;max-height:90vh;overflow-y:auto;padding:16px;box-sizing:border-box;background:linear-gradient(165deg,#16222c,#171717 55%);border:1px solid #2e4a5e;border-radius:15px;color:#eee;animation:smPopIn var(--sm-med) var(--sm-ease);scrollbar-width:thin;scrollbar-color:#3a6a8a #121a20;}
.rest-panel::-webkit-scrollbar{width:9px;}
.rest-panel::-webkit-scrollbar-track{background:#121a20;border-radius:8px;}
.rest-panel::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#2e4a5e,#5aa9e6);border-radius:8px;border:2px solid #121a20;}
.rest-panel::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#3a6a8a,#7cc0e8);}
.rest-head{display:flex;gap:10px;align-items:flex-start;margin-bottom:12px;}
.rest-head h2{margin:0 0 4px;font-size:19px;color:#bfe4f7;}
.rest-head p{margin:0;font-size:11.5px;color:#8fb8d8;line-height:1.5;}
.rest-active-strip{padding:9px 11px;margin-bottom:10px;border:1px solid #3a6a8a;border-radius:9px;background:#14242f;color:#bfe4f7;font-size:12px;line-height:1.5;}
.rest-card{display:flex;gap:6px;align-items:flex-start;padding:11px 10px;margin-bottom:8px;background:#1b242c;border:1px solid #2a3a46;border-radius:10px;}
.rest-card-name{font-size:14px;font-weight:700;color:#dceefb;display:flex;align-items:center;gap:7px;}
.rest-card-name i{width:9px;height:9px;border-radius:50%;flex:0 0 auto;}
.rest-card-meta{font-size:11px;color:#8fb8d8;margin-top:4px;line-height:1.45;}
.rest-badge{display:inline-block;margin-top:7px;padding:3px 9px;border-radius:20px;border:1px solid #3a4a56;background:#1a2530;color:#9ab8cc;font-size:10.5px;}
.rest-badge.is-active{border-color:#3a6a8a;background:#1b3a52;color:#bfe4f7;}
.rest-badge.is-off{opacity:.6;}
.rest-empty{padding:14px;border:1px dashed #2e4a5e;border-radius:10px;color:#8fb8d8;font-size:12px;line-height:1.6;background:#141d24;}
.rest-form{padding:13px;border:1px solid #3a6a8a;border-radius:11px;background:#14242f;}
.rest-form-label{font-size:12px;color:#8fb8d8;margin:11px 0 5px;}
.rest-targets-list{display:flex;flex-direction:column;gap:4px;max-height:180px;overflow-y:auto;padding:8px;border:1px solid #2a3a46;border-radius:8px;background:#121c24;scrollbar-width:thin;scrollbar-color:#3a6a8a #121a20;}
.rest-targets-list::-webkit-scrollbar{width:8px;}
.rest-targets-list::-webkit-scrollbar-track{background:#121a20;}
.rest-targets-list::-webkit-scrollbar-thumb{background:#3a6a8a;border-radius:8px;}
.rest-cal{margin-top:14px;padding:12px;border:1px solid #2a3a46;border-radius:11px;background:#141d24;}
.rest-cal-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;}
.rest-cal-head strong{font-size:13px;color:#bfe4f7;}
.rest-cal-filter{background:#121c24;border:1px solid #2e4a5e;color:#bfe4f7;border-radius:7px;padding:5px 8px;font-size:11.5px;font-family:inherit;max-width:200px;}
.rest-cal-nav{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;color:#dceefb;font-size:13px;}
.rest-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;}
.rest-cal-dow{text-align:center;font-size:9.5px;color:#7f9cb0;padding:2px 0;text-transform:uppercase;}
.rest-cal-cell{position:relative;min-height:34px;padding:4px 2px 10px;text-align:center;border:1px solid #2a2a2a;border-radius:6px;font-size:11.5px;color:#cfe3f2;box-sizing:border-box;}
.rest-cal-cell.empty{border-color:transparent;}
.rest-cal-cell.today{font-weight:700;color:#e8c44d;}
.rest-cal-cell.has-rest{color:#eaf6ff;}
.rest-cal-dots{position:absolute;left:0;right:0;bottom:3px;display:flex;justify-content:center;gap:2px;}
.rest-cal-dots i{width:5px;height:5px;border-radius:50%;}
.rest-legend{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:9px;font-size:10.5px;color:#9ab8cc;}
.rest-legend-item{display:inline-flex;align-items:center;gap:5px;}
.rest-legend-item i{width:8px;height:8px;border-radius:50%;}
.rest-done{width:100%;margin-top:13px;padding:11px;border-radius:9px;border:1px solid #3a4a56;background:#1a2530;color:#dceefb;font-size:13px;font-family:inherit;cursor:pointer;}
.rest-open-btn{background:#1b3a52 !important;border-color:#3a6a8a !important;color:#bfe4f7 !important;}
.rest-open-badge{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:20px;background:#5aa9e6;color:#0e1a24;font-size:11px;font-weight:800;}
.rest-banner{margin:0 0 10px;padding:9px 12px;border:1px solid #3a6a8a;border-radius:9px;background:linear-gradient(150deg,#16283a,#14202c);color:#bfe4f7;font-size:12.5px;line-height:1.5;}
.rest-block-header{background:#16232e !important;border-color:#2e4a5e !important;color:#9fc8e8 !important;cursor:default !important;opacity:.9;}
.rest-block-note{font-size:10.5px;color:#7cc0e8;text-align:right;line-height:1.4;}
.ex-rested{border-color:#2e4a5e !important;background:#141f28 !important;}
.rest-h{color:#7cc0e8;}
.cal-rest-mark{position:absolute;top:2px;left:3px;font-size:9px;color:#7cc0e8;line-height:1;}
.cal-day.state-restday{background:#1b3a52;border-color:#3a6a8a;}
@media(max-width:430px){
.rest-panel{padding:12px;}
.rest-cal-cell{min-height:30px;font-size:10.5px;}
.rest-block-note{max-width:45%;}
}
`;
document.head.appendChild(s);
})();

/* ---------- PWA ---------- */
let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',(e)=>{
  e.preventDefault();
  deferredPrompt=e;
  if(view==='stats')render();
});
window.addEventListener('appinstalled',()=>{deferredPrompt=null;});
if('serviceWorker' in navigator){
window.addEventListener('load',()=>{
navigator.serviceWorker.register('sw.js')
.then(reg => initAppUpdateWatcher(reg))
.catch(err=>console.warn('SW:',err));
});
}
// Отслеживаем изменение значения в поле подходов на шаге 7
document.addEventListener('input', function(e) {
    if (!tutorialState.active) return;
    const step = TUTORIAL_STEPS[tutorialState.step];
    if (!step || step.id !== 's7') return;
    if (e.target.matches("#peSets")) {
        // Проверяем валидацию
        if (step.validate && step.validate()) {
            // Блокируем поле
            e.target.readOnly = true;
            e.target.style.pointerEvents = 'none';
            // Записываем значение непосредственно в редактируемое упражнение
            const item = onbPlan.items[onbEditingIdx];
            const val = parseInt(e.target.value, 10);
            if (item && Number.isFinite(val) && val >= 1 && val <= 20) {
                item.sets = val;
            }
            scheduleTutorialAdvance(step, 300);
        }
    }
}, true);
// Переход на следующий шаг после завершения ввода повторений или веса
// Автоматический переход после ввода повторений или веса
document.addEventListener('input', function(e) {
  if (!tutorialState.active) return;

  const step = TUTORIAL_STEPS[tutorialState.step];
  if (!step) return;

  const isRepsStep = step.id === 's11';
const isWeightStep = step.id === 's12';

  if (!isRepsStep && !isWeightStep) return;
  if (!e.target.matches(step.selector)) return;

  const value = e.target.value.trim().replace(',', '.');
  const number = Number(value);

  // На шаге 10 ждём ровно 10 повторений
  if (isRepsStep && number !== 10) return;

  // На шаге 11 принимаем 5 кг или 0 кг
  if (isWeightStep && number !== 5 && number !== 0) return;

  if (step.validate && !step.validate()) return;

  // Защита от повторного перехода
  if (tutorialState.inputAdvancePending) return;
  tutorialState.inputAdvancePending = true;

  setTimeout(() => {
    tutorialState.inputAdvancePending = false;

    if (!tutorialState.active) return;
    if (TUTORIAL_STEPS[tutorialState.step] !== step) return;
    if (step.validate && !step.validate()) return;

    advanceTutorial();
  }, 100);
}, true);
// Перехват кликов в режиме обучения
document.addEventListener('click', function(e) {
  if (!tutorialState.active) return;
  const step = TUTORIAL_STEPS[tutorialState.step];
  if (!step || !step.selector) return;

  const target = e.target.closest(step.selector);

  if (target && target.classList.contains('tutorial-highlight')) {
    if (step.manualContinue && step.action === "inspect") return;
    if (target.tagName === 'INPUT' && target.type === 'number') target.focus();
    if (step.id === 's7' || step.id === 's11' || step.id === 's12') return;

    if (step.afterAction) {
      scheduleTutorialAdvance(step, 300, step.afterAction);
    } else {
      scheduleTutorialAdvance(step, step.id === 's6' ? 400 : 200);
    }
    return;
  }

  const isSearchList = step.selector === "#addExistingSearch" && e.target.closest('#addExistingList');
  if (isSearchList) {
    scheduleTutorialAdvance(step, 500);   // validate проверит сам advanceTutorial
    return;
  }

  const isDayCheckbox = step.id === 's4' && (
    e.target.closest('.add-day[value="1"]') ||
    e.target.closest('.day-chk')?.querySelector('.add-day[value="1"]')
  );
  if (isDayCheckbox) {
    scheduleTutorialAdvance(step, 300);
    return;
  }

  if (!e.target.closest('.tutorial-tooltip') &&
      !e.target.closest('.tutorial-skip-btn') &&
      !e.target.closest('#tutorial-modal')) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

// Проверяем, восстанавливаем ли состояние после смены языка
const restoredAfterLangChange = restoreLanguageState();
syncCustomEx();
migrateBodyWeightHistory();
migrateBlockScheduleOverrides();
migrateDeltsToSubparts();    
initAppBackNavigation();
if (restoredAfterLangChange && tutorialState.active) {

  // ВАЖНО: не загружаем план заново,
  // иначе потеряется текущий прогресс обучения

  render();

  // Возвращаем подсказку на том же шаге
  setTimeout(() => showTutorialStep(), 300);

} else {

  loadOnbPlanFromStore();

  if (!localStorage.getItem('tutorialSeen')) {
    showTutorial();
  } else if (!restoredAfterLangChange) {
    showBodyWeightPrompt();
  }

    render();

  if (
!tutorialState.active &&
!document.getElementById('bw-prompt-modal')
) {
setTimeout(() => {
if(!maybeShowChangelogPopup()) maybeShowTournamentDailyPopup();
}, 400);
} else {
queueChangelogCheck(900);
}
}
(function injectChallengeStyles(){

  if(document.getElementById('challenge-styles')) return;

  const style = document.createElement('style');
  style.id = 'challenge-styles';

  style.textContent = `

    .challenge-open-btn {
      background:#1d2933;
      border-color:#47647d;
      color:#c0d8ec;
    }

    .challenge-open-btn .rating-open-label {
      font-size:8px;
    }

    .challenge-modal-backdrop {
      position:fixed;
      inset:0;
      z-index:1001;
      background:rgba(0,0,0,.78);
      display:flex;
      align-items:center;
      justify-content:center;
      padding:12px;
      box-sizing:border-box;
    }

    .challenge-modal-panel {
      width:100%;
      max-width:560px;
      max-height:88vh;
      overflow-y:auto;
      background:#171717;
      border:1px solid #333;
      border-radius:14px;
      padding:16px;
      box-sizing:border-box;
      color:#eee;
      animation:challengeAppear .22s ease;
    }

    @keyframes challengeAppear {
      from {
        opacity:0;
        transform:translateY(12px);
      }
      to {
        opacity:1;
        transform:translateY(0);
      }
    }

    .challenge-modal-head {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:10px;
      margin-bottom:18px;
    }

    .challenge-modal-head h2 {
      font-size:20px;
      margin:0 0 5px;
    }

    .challenge-modal-head p {
      font-size:12px;
      color:#888;
      margin:0;
    }

    .goals-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 15px;
}



.goals-tabs button {
  width: 100%;
  padding: 10px 8px;
  border: 1px solid #444;
  border-radius: 8px;
  background: #242424;
  color: #aaa;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.goals-tabs button.active {
  background: #332c1e;
  border-color: #806b3c;
  color: #e4c77f;
}

    .challenge-card {
      background:#202020;
      border:1px solid #353535;
      border-radius:11px;
      padding:13px;
      margin-bottom:12px;
    }

    .challenge-card-top {
      display:flex;
      justify-content:space-between;
      align-items:flex-start;
      gap:10px;
    }

    .challenge-card-title {
      font-size:16px;
      font-weight:700;
      margin-bottom:5px;
    }

     .challenge-card-desc {
   font-size:12px;
   color:#999;
   line-height:1.45;
 }
 .challenge-card-summary {
   font-size:11.5px;
   font-weight:600;
   color:#d7b76b;
   line-height:1.4;
   margin:-2px 0 5px;
 }
 .challenge-card.is-mastered .challenge-card-summary { color:#9fd89f; }
 .challenge-card.is-locked .challenge-card-summary { color:#9a9a9a; }

    .challenge-status {
      flex-shrink:0;
      color:#9bc99b;
      background:#263b2b;
      border:1px solid #426349;
      border-radius:20px;
      padding:4px 8px;
      font-size:10px;
    }

    .challenge-progress-head {
      display:flex;
      justify-content:space-between;
      align-items:center;
      margin-top:15px;
      font-size:12px;
      color:#aaa;
    }

    .challenge-progress-head strong {
      color:#d7b76b;
      font-size:22px;
    }

    .challenge-track,
    .challenge-muscle-track {
      height:7px;
      background:#363636;
      border-radius:10px;
      overflow:hidden;
    }

    .challenge-track {
      margin:7px 0 12px;
    }

    .challenge-track > div {
      height:100%;
      background:linear-gradient(90deg,#8b7138,#d6b66c);
      border-radius:10px;
      transition:width .3s;
    }

    .challenge-section-title {
      font-size:12px;
      font-weight:700;
      color:#ccc;
      margin:16px 0 9px;
    }

    .challenge-muscle {
      padding:9px 0;
      border-top:1px solid #303030;
    }

    .challenge-muscle-top {
      display:flex;
      justify-content:space-between;
      font-size:12px;
      margin-bottom:6px;
    }

    .challenge-muscle-top strong {
      color:#d7b76b;
    }

    .challenge-muscle-track {
      height:5px;
    }

    .challenge-muscle-track > div {
      height:100%;
      background:#a78a4c;
      border-radius:10px;
    }

    .challenge-support-list {
      margin-top:7px;
    }

    .challenge-support-row {
      display:flex;
      justify-content:space-between;
      gap:8px;
      font-size:11px;
      padding:4px 0;
      color:#aaa;
    }

    .challenge-support-row strong {
      color:#ddd;
      white-space:nowrap;
      font-size:11px;
    }

     .challenge-support-alt {
   font-size:10px;
   color:#8fbf8f;
   line-height:1.4;
   margin:-1px 0 5px;
 }

    .challenge-note {
      color:#888;
      font-size:11px;
      line-height:1.5;
      margin-top:9px;
    }

    .challenge-actions {
      margin-top:13px;
    }
    /* ==================================================
   КОМПАКТНЫЕ СВОРАЧИВАЮЩИЕСЯ КАРТОЧКИ ЦЕЛЕЙ
   ================================================== */


.goal-card-body .challenge-actions {
  margin-top: 12px;
}
    .challenge-action-btn,
    .challenge-modal-done {
      width:100%;
      padding:11px;
      border-radius:8px;
      border:1px solid #806b3c;
      background:#332c1e;
      color:#e4c77f;
      font-size:13px;
      font-weight:600;
      cursor:pointer;
    }

    .challenge-action-btn:disabled {
      opacity:.5;
      cursor:default;
    }

    .challenge-modal-done {
      margin-top:15px;
      background:#252525;
      border-color:#444;
      color:#ddd;
    }

    @media(max-width:420px) {
      .challenge-modal-panel {
        padding:12px;
      }

      .challenge-card {
        padding:11px;
      }

      .challenge-support-row {
        font-size:10px;
      }
    }
    /* Сворачивание карточек навыков и умений */

/* Сворачивание карточек навыков и умений */

.challenge-card-body {
  display: none;
}


/* Всплывающее окно карточки цели */

.goal-detail-backdrop {
  position: fixed;
  inset: 0;
  z-index: 11000;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: 16px;
  box-sizing: border-box;

  background: rgba(0,0,0,0.82);
}

.goal-detail-panel {
  width: 100%;
  max-width: 560px;
  max-height: 85vh;

  overflow-y: auto;

  padding: 16px;

  box-sizing: border-box;

  background: #1b1b1b;
  border: 1px solid #444;
  border-radius: 14px;

  color: #eee;
}

.goal-detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  gap: 12px;

  margin-bottom: 12px;
  padding-bottom: 12px;

  border-bottom: 1px solid #383838;
}

.goal-detail-header strong {
  font-size: 16px;
}

.goal-detail-header button {
  flex-shrink: 0;

  width: 34px;
  height: 34px;

  border-radius: 50%;
  border: 1px solid #444;

  background: #292929;
  color: #eee;

  font-size: 22px;
  cursor: pointer;
}

/* Показываем содержимое карточки после переноса в popup */
.goal-detail-panel > .challenge-card-body {
  display: block !important;
}

.challenge-card > .challenge-card-top {
  cursor: pointer;
  user-select: none;
}

.challenge-card > .challenge-card-top:focus-visible {
  outline: 2px solid #80bd80;
  outline-offset: 3px;
  border-radius: 6px;
}

/* Освоенные навыки — зелёная подсветка, внизу списка */
.challenge-card.is-mastered {
border-color: #3f6b45;
background: linear-gradient(160deg, #1e2c20, #202020 60%);
box-shadow: 0 0 0 1px rgba(106,176,106,.12), 0 4px 18px rgba(60,140,80,.10);
}
.challenge-card.is-mastered .challenge-card-title {
color: #9fd89f;
}
.challenge-card.is-mastered .challenge-status {
color: #a9e2a9 !important;
background: #26402b;
border-color: #4b7a52;
}
/* Заблокированные навыки — тусклые, не открываются */
.challenge-card.is-locked {
opacity: .5;
filter: saturate(.6);
}
.challenge-card.is-locked .challenge-card-top {
cursor: not-allowed;
}
.challenge-card.is-locked .challenge-status {
color: #9a9a9a !important;
background: #2a2a2a;
border-color: #3d3d3d;
}
/* ===== Статистика умений ===== */
.ability-stats-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; margin-bottom:11px; }
.ability-stats-title { font-size:13px; font-weight:700; color:#e4c77f; }
.ability-stats-sub { font-size:10.5px; color:#8a8a8a; margin-top:3px; line-height:1.4; }
.ability-stats-tools { display:flex; gap:6px; flex-shrink:0; }
.ability-tool-btn { padding:5px 9px; border-radius:7px; border:1px solid #4a4433; background:#262218; color:#cbb277; font-size:10.5px; font-family:inherit; cursor:pointer; transition:background .15s, border-color .15s, transform .12s; }
.ability-tool-btn:hover { background:#332c1e; border-color:#806b3c; }
.ability-tool-btn:active { transform:scale(.94); }
.ability-stat-cards { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; }
.ability-stat-card { min-width:0; padding:9px 10px; border-radius:10px; border:1px solid #3a3324; background:linear-gradient(155deg,#272217,#1f1f1f 70%); }
.ability-stat-card small { display:block; font-size:9.5px; color:#9a9280; line-height:1.3; margin-bottom:5px; }
.ability-stat-card strong { display:block; font-size:21px; font-weight:800; color:#f0d17d; line-height:1; }
.ability-stat-card i { display:block; font-style:normal; font-size:9.5px; color:#7f7f7f; margin-top:5px; }
.ability-controls { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin:12px 0 2px; }
.ability-seg-group { display:flex; gap:3px; padding:3px; border-radius:9px; background:#1c1c1c; border:1px solid #303030; }
.ability-seg { padding:5px 9px; border:0; border-radius:6px; background:transparent; color:#9a9a9a; font-size:10.5px; font-family:inherit; cursor:pointer; white-space:nowrap; transition:background .15s, color .15s; }
.ability-seg:hover { color:#ddd; background:#242424; }
.ability-seg.active { background:linear-gradient(160deg,#3b3220,#2c2519); color:#f0d17d; box-shadow:inset 0 0 0 1px #6d5c33; }
.ability-delta { margin-left:auto; font-size:10px; padding:4px 8px; border-radius:20px; border:1px solid #3a3a3a; color:#9a9a9a; }
.ability-delta.up { color:#8bc98b; border-color:#3f6b45; background:#1e2c20; }
.ability-delta.down { color:#e08a8a; border-color:#6b3f3f; background:#2c1e1e; }
.ability-chip { display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:20px; border:1px solid #3a3a3a; background:#1c1c1c; color:#9a9a9a; font-size:10.5px; font-family:inherit; cursor:pointer; transition:border-color .15s, color .15s, background .15s; }
.ability-chip i { width:8px; height:8px; border-radius:50%; background:#4a4a4a; transition:background .15s, box-shadow .15s; }
.ability-chip:hover { color:#ddd; border-color:#5a5133; }
.ability-chip.on { color:#f0d17d; border-color:#6d5c33; background:#2b2418; }
.ability-chip.on i { background:#8bc98b; box-shadow:0 0 7px #8bc98b99; }
@media(max-width:430px) {
  .ability-chart-hint { min-width:100%; }
  .ability-chart-range { min-width:96px; }
}
.ability-tip-head { font-size:10px; color:#cbb277; margin-bottom:5px; white-space:nowrap; }
.ability-tip-row { display:flex; align-items:center; gap:6px; font-size:10.5px; color:#bbb; padding:2px 0; white-space:nowrap; }
.ability-tip-row i { width:7px; height:7px; border-radius:50%; flex-shrink:0; }
.ability-tip-row span { flex:1; }
.ability-tip-row strong { color:#eee; }
.ability-legend { margin-top:10px; display:flex; flex-direction:column; gap:5px; max-height:250px; overflow-y:auto; padding-right:3px; }
.ability-legend-row { display:flex; align-items:center; gap:8px; width:100%; text-align:left; padding:7px 9px; border-radius:9px; border:1px solid #333; background:#1e1e1e; color:#ddd; font-family:inherit; cursor:pointer; transition:border-color .15s, background .15s, opacity .15s; }
.ability-legend-row:hover { border-color:#5a5133; background:#232019; }
.ability-legend-row.is-off { opacity:.42; }
.ability-legend-dot { width:9px; height:9px; border-radius:50%; flex-shrink:0; }
.ability-legend-name { flex:1; min-width:0; font-size:11.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ability-legend-stats { display:flex; gap:9px; flex-shrink:0; font-size:9.5px; color:#8a8a8a; }
.ability-legend-stats b { color:#e4c77f; font-size:11px; }
.ability-legend-stats i { font-style:normal; color:#6f6f6f; margin-left:3px; }
.ability-stats-empty { padding:18px 14px; border:1px dashed #3a3a3a; border-radius:11px; text-align:center; color:#8a8a8a; font-size:11.5px; line-height:1.6; background:#1c1c1c; }
.ability-stats-empty b { display:block; color:#cbb277; font-size:13px; margin-bottom:5px; }
@media(max-width:430px) {
  .ability-stat-cards { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .ability-stat-card:last-child { grid-column:1 / -1; }
  .ability-legend-row { flex-wrap:wrap; }
  .ability-legend-stats { width:100%; padding-left:17px; flex-wrap:wrap; gap:7px; }
  .ability-delta { margin-left:0; }
}
.challenge-modal-panel::-webkit-scrollbar,
.goal-detail-panel::-webkit-scrollbar,
.ability-legend::-webkit-scrollbar { width:8px; height:8px; }
.challenge-modal-panel::-webkit-scrollbar-track,
.goal-detail-panel::-webkit-scrollbar-track,
.ability-legend::-webkit-scrollbar-track { background:#161616; border-radius:8px; }
.challenge-modal-panel::-webkit-scrollbar-thumb,
.goal-detail-panel::-webkit-scrollbar-thumb,
.ability-legend::-webkit-scrollbar-thumb { background:#4a4130; border-radius:8px; border:2px solid #161616; }
.challenge-modal-panel::-webkit-scrollbar-thumb:hover,
.goal-detail-panel::-webkit-scrollbar-thumb:hover,
.ability-legend::-webkit-scrollbar-thumb:hover { background:#7a6738; }
.challenge-modal-panel, .goal-detail-panel, .ability-legend { scrollbar-width:thin; scrollbar-color:#4a4130 #161616; }
`;

  document.head.appendChild(style);

})();

/* ---------- Smooth animations ---------- */
(function injectSmoothStyles(){
if(document.getElementById('smooth-styles')) return;
const s=document.createElement('style');
s.id='smooth-styles';
s.textContent=`
:root{--sm-fast:.16s;--sm-med:.28s;--sm-ease:cubic-bezier(.22,1,.36,1);--sm-spring:cubic-bezier(.34,1.56,.64,1);}
@keyframes smFadeIn{from{opacity:0}to{opacity:1}}
@keyframes smFadeOut{from{opacity:1}to{opacity:0}}
@keyframes smPopIn{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
@keyframes smPopOut{from{opacity:1;transform:none}to{opacity:0;transform:translateY(10px) scale(.97)}}
@keyframes smSheetIn{from{opacity:.4;transform:translateY(56px)}to{opacity:1;transform:none}}
@keyframes smSheetOut{from{opacity:1;transform:none}to{opacity:0;transform:translateY(56px)}}
@keyframes smRowIn{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
@keyframes smCardIn{from{opacity:0;transform:translateY(8px)}to{transform:none}}
@keyframes smBadgePop{0%{opacity:0;transform:scale(.4)}100%{opacity:1;transform:scale(1)}}
@keyframes smChipOut{to{opacity:0;transform:scale(.6)}}
@keyframes smGrowW{from{width:0}}
@keyframes smGrowH{from{height:0}}
@keyframes smChartReveal{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes smFlashDone{0%{box-shadow:0 0 0 0 rgba(106,176,106,.55);border-color:#6ab06a}70%{box-shadow:0 0 0 12px rgba(106,176,106,0)}100%{box-shadow:0 0 0 0 rgba(106,176,106,0)}}
@keyframes smFlashUndo{0%{box-shadow:0 0 0 0 rgba(170,170,170,.4)}100%{box-shadow:0 0 0 10px rgba(170,170,170,0)}}
@keyframes smFlashInvalid{0%{box-shadow:0 0 0 0 rgba(232,90,90,.5);border-color:#e85a5a}70%{box-shadow:0 0 0 12px rgba(232,90,90,0)}100%{box-shadow:0 0 0 0 rgba(232,90,90,0)}}
@keyframes smSlideL{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
@keyframes smSlideR{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
@keyframes smToastIn{from{opacity:0;transform:translateY(12px) scale(.95)}to{opacity:1;transform:none}}
@keyframes smToastOut{to{opacity:0;transform:translateY(8px) scale(.96)}}
@keyframes smBlkOpen{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
@keyframes appFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

/* --- Модалки: открытие --- */
#marker-modal,#changelog-modal,#fortune-modal,#adhoc-modal,#move-modal,
#bw-prompt-modal,#developer-grant-modal,#tournament-daily-popup,
#tournament-final-popup,#tournament-achievement-detail,
.goal-detail-backdrop,.challenge-modal-backdrop,.rating-modal-backdrop{
  animation:smFadeIn var(--sm-med) var(--sm-ease);
}
#changelog-modal>div,#move-modal>div,#bw-prompt-modal>div,
#developer-grant-modal>div,#tournament-daily-popup>div,
#tournament-final-popup>div,#tournament-achievement-detail>div,
.goal-detail-panel,.rating-modal-panel,.challenge-modal-panel{
  animation:smPopIn var(--sm-med) var(--sm-ease);
}
#marker-modal>div,#adhoc-modal>div,#fortune-modal>div{
  animation:smSheetIn var(--sm-med) var(--sm-ease);
}
/* --- Модалки: закрытие (класс вешает animateModalClose) --- */
.modal-closing{animation:smFadeOut var(--sm-fast) ease-in forwards !important;pointer-events:none;}
.modal-closing>div{animation:smPopOut var(--sm-fast) ease-in forwards !important;}
#marker-modal.modal-closing>div,#adhoc-modal.modal-closing>div,#fortune-modal.modal-closing>div{
  animation:smSheetOut var(--sm-fast) ease-in forwards !important;
}
.modal-no-anim,.modal-no-anim>div{animation:none !important;}

/* --- Кнопки: отклик на нажатие --- */
button{-webkit-tap-highlight-color:transparent;}
.mini-btn,.add-btn,.pdel,.del-btn,.preset-btn,.challenge-action-btn,
.rating-open-btn,.rating-modal-close,.rating-modal-done,.challenge-modal-done,
.goals-tabs button,.rating-main-tab,.ability-seg,.ability-chip,.ability-tool-btn,
.ability-chart-nav button,.ability-legend-row,.skip-reasons button{
  transition:transform var(--sm-fast) var(--sm-ease),background var(--sm-med),
    border-color var(--sm-med),color var(--sm-med),box-shadow var(--sm-med),opacity var(--sm-med);
}
.mini-btn:active:not(:disabled),.add-btn:active:not(:disabled),.pdel:active:not(:disabled),
.del-btn:active,.preset-btn:active,.challenge-action-btn:active:not(:disabled),
.goals-tabs button:active,.rating-main-tab:active,.ability-seg:active:not(:disabled),
.ability-chip:active,.ability-tool-btn:active,.ability-legend-row:active,
.skip-reasons button:active{transform:scale(.95);}
.mini-btn:hover:not(:disabled),.add-btn:hover:not(:disabled){filter:brightness(1.12);}

/* --- Вкладки: скользящее подчёркивание --- */
.tabs button{position:relative;overflow:hidden;}
.tabs button::after{content:'';position:absolute;left:10px;right:10px;bottom:3px;height:2px;border-radius:2px;
  background:linear-gradient(90deg,#6ab06a,#e8c44d);transform:scaleX(0);transform-origin:left center;
  transition:transform .3s var(--sm-ease);opacity:.9;}
.tabs button.active::after{transform:scaleX(1);}

/* --- Карточки --- */
.ex,.plan-item,.stat-card,.day-card,.challenge-card,.rating-card{
  transition:border-color var(--sm-med),background var(--sm-med),box-shadow var(--sm-med),opacity var(--sm-med);
}
.ex-link:hover,.plan-item:hover,.stat-card:hover{border-color:#3f5a3f;box-shadow:0 6px 18px rgba(0,0,0,.28);}
.ex-link:hover{transform:translateY(-1px);}
.ex.flash-done{animation:smFlashDone .7s var(--sm-ease);}
.ex.flash-undo{animation:smFlashUndo .5s var(--sm-ease);}
.ex.flash-invalid{animation:smFlashInvalid .7s var(--sm-ease);}
.ex.flash-invalid .set-reps-input{border-color:#e85a5a !important;box-shadow:0 0 0 2px rgba(232,90,90,.18);}
.day-card{animation:smCardIn .32s var(--sm-ease);}
.flip-enter{animation:smCardIn .28s var(--sm-ease);}

/* --- Инпуты --- */
.form-input,.set-weight-input,.set-reps-input,
input[type=text],input[type=number],input[type=date],textarea{
  transition:border-color var(--sm-med),box-shadow var(--sm-med),background var(--sm-med);
}
.form-input:focus,.set-weight-input:focus,.set-reps-input:focus,
input[type=text]:focus,input[type=number]:focus,input[type=date]:focus,textarea:focus{
  outline:none;border-color:#6ab06a !important;box-shadow:0 0 0 3px rgba(106,176,106,.16);
}
input[type=checkbox],input[type=radio]{accent-color:#6ab06a;transition:transform var(--sm-fast);}
input[type=checkbox]:active{transform:scale(.82);}

/* --- Календарь --- */
.cal-day{transition:transform var(--sm-fast) var(--sm-ease),background var(--sm-med),border-color var(--sm-med),box-shadow var(--sm-med);}
.cal-day.clickable:hover{transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,.3);}
.cal-day.clickable:active{transform:scale(.92);}
.cal-day.selected{box-shadow:0 0 0 2px rgba(106,176,106,.4);}
.cal-grid.cal-anim-l{animation:smSlideL .3s var(--sm-ease);}
.cal-grid.cal-anim-r{animation:smSlideR .3s var(--sm-ease);}

/* --- Бары, графики, рекорды --- */
.bar{animation:smGrowH .6s var(--sm-ease);}
.mi-bar-fill,.challenge-track>div,.challenge-muscle-track>div,
.rating-exercise-track>div,.rating-progress{animation:smGrowW .7s var(--sm-ease);}
.pr-badge{animation:smBadgePop .32s var(--sm-spring);}
.ability-chart-scroll svg>polyline,.ability-chart-scroll svg>path{animation:smChartReveal .55s var(--sm-ease);}
.ability-chart-scroll svg>circle{animation:smFadeIn .5s ease-out;}
.marker-chip.chip-out{animation:smChipOut .18s ease-in forwards;}

/* --- Блоки тренировки / группы мышц --- */
.blk-body{overflow:hidden;}
.blk-body.blk-open{animation:smBlkOpen .3s var(--sm-ease);}
.muscle-group-body{overflow:hidden;opacity:1;transition:max-height .38s var(--sm-ease),opacity .3s ease;}
.mg-arrow,.fa-arrow{display:inline-block;transition:transform .28s var(--sm-ease);}
.muscle-group-header.expanded .mg-arrow{transform:rotate(90deg);}
.forearm-header.open .fa-arrow{transform:rotate(90deg);}

/* --- Стаггер строк турнирной таблицы --- */
.tournament-standings-scroll>div:last-child>div{animation:smRowIn .3s var(--sm-ease) both;}
.tournament-standings-scroll>div:last-child>div:nth-child(2){animation-delay:.03s}
.tournament-standings-scroll>div:last-child>div:nth-child(3){animation-delay:.06s}
.tournament-standings-scroll>div:last-child>div:nth-child(4){animation-delay:.09s}
.tournament-standings-scroll>div:last-child>div:nth-child(5){animation-delay:.12s}
.tournament-standings-scroll>div:last-child>div:nth-child(6){animation-delay:.15s}
.tournament-standings-scroll>div:last-child>div:nth-child(7){animation-delay:.18s}
.tournament-standings-scroll>div:last-child>div:nth-child(8){animation-delay:.21s}
.tournament-standings-scroll>div:last-child>div:nth-child(9){animation-delay:.24s}
.tournament-standings-scroll>div:last-child>div:nth-child(10){animation-delay:.27s}
.tournament-standings-scroll>div:last-child>div:nth-child(n+11){animation-delay:.3s}

/* --- Колесо фортуны --- */
.fortune-preview-row{animation:smRowIn .12s ease-out;}
.fortune-result-row{animation:smRowIn .35s var(--sm-ease) both;}

/* --- Тосты --- */
#sm-toasts{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);
  z-index:11000;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;
  width:min(420px,calc(100vw - 24px));}
.sm-toast{pointer-events:auto;cursor:pointer;max-width:100%;padding:11px 16px;border-radius:10px;
  background:#1e2c20;border:1px solid #3f6b45;color:#c9e6c9;font-size:13px;
  box-shadow:0 8px 26px rgba(0,0,0,.45);animation:smToastIn .3s var(--sm-spring);}
.sm-toast.warn{background:#2c2418;border-color:#8a642e;color:#f0d17d;}
.sm-toast.err{background:#2c1e1e;border-color:#6b3f3f;color:#e8a8a8;}
.sm-toast.out{animation:smToastOut .22s ease-in forwards;}

/* --- Скроллбары модалок в палитре приложения --- */
.rating-modal-panel,.challenge-modal-panel,.goal-detail-panel,
#marker-modal>div,#fortune-modal .fortune-scroll-container,#adhoc-list,
#fortune-manual-list,#fortune-muscles-scroll,.tournament-standings-scroll{
  scrollbar-width:thin;scrollbar-color:#5c4f31 #161616;
}
.rating-modal-panel::-webkit-scrollbar,.challenge-modal-panel::-webkit-scrollbar,
.goal-detail-panel::-webkit-scrollbar,#marker-modal>div::-webkit-scrollbar,
#fortune-modal .fortune-scroll-container::-webkit-scrollbar,#adhoc-list::-webkit-scrollbar,
#fortune-manual-list::-webkit-scrollbar,#fortune-muscles-scroll::-webkit-scrollbar,
.tournament-standings-scroll::-webkit-scrollbar{width:8px;height:8px;}
.rating-modal-panel::-webkit-scrollbar-track,.challenge-modal-panel::-webkit-scrollbar-track,
.goal-detail-panel::-webkit-scrollbar-track,#marker-modal>div::-webkit-scrollbar-track,
#fortune-modal .fortune-scroll-container::-webkit-scrollbar-track,#adhoc-list::-webkit-scrollbar-track,
#fortune-manual-list::-webkit-scrollbar-track,#fortune-muscles-scroll::-webkit-scrollbar-track,
.tournament-standings-scroll::-webkit-scrollbar-track{background:#161616;border-radius:8px;}
.rating-modal-panel::-webkit-scrollbar-thumb,.challenge-modal-panel::-webkit-scrollbar-thumb,
.goal-detail-panel::-webkit-scrollbar-thumb,#marker-modal>div::-webkit-scrollbar-thumb,
#fortune-modal .fortune-scroll-container::-webkit-scrollbar-thumb,#adhoc-list::-webkit-scrollbar-thumb,
#fortune-manual-list::-webkit-scrollbar-thumb,#fortune-muscles-scroll::-webkit-scrollbar-thumb,
.tournament-standings-scroll::-webkit-scrollbar-thumb{
  background:linear-gradient(180deg,#5c4f31,#8a7440);border-radius:8px;border:2px solid #161616;}
.rating-modal-panel::-webkit-scrollbar-thumb:hover,.challenge-modal-panel::-webkit-scrollbar-thumb:hover,
.goal-detail-panel::-webkit-scrollbar-thumb:hover,.tournament-standings-scroll::-webkit-scrollbar-thumb:hover{
  background:linear-gradient(180deg,#8a7440,#d7b76b);}

@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;}
}
`;
document.head.appendChild(s);
})();
(function injectChangelogStyles(){
if(document.getElementById('changelog-styles')) return;
const s = document.createElement('style');
s.id = 'changelog-styles';
s.textContent = `
#changelog-modal{padding:16px;box-sizing:border-box;}
.cl-panel{display:flex;flex-direction:column;width:min(540px,100%);max-height:86vh;overflow:hidden;
  color:#e8e8e8;border:1px solid #4a4130;border-radius:16px;
  background:linear-gradient(165deg,#211d15,#171717 55%);
  box-shadow:0 18px 50px rgba(0,0,0,.55);}
.cl-head{display:flex;gap:12px;align-items:flex-start;padding:16px 16px 13px;border-bottom:1px solid #332e22;
  background:radial-gradient(120% 140% at 0% 0%,rgba(228,199,127,.10),transparent 60%);}
.cl-kicker{display:inline-block;font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:#8bc98b;margin-bottom:6px;}
.cl-kicker.is-history{color:#cbb277;}
.cl-head h2{margin:0;font-size:19px;line-height:1.2;}
.cl-head-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:9px;}
.cl-version-pill{padding:3px 9px;border-radius:20px;border:1px solid #806b3c;background:#332c1e;color:#f0d17d;font-size:11px;font-weight:700;}
.cl-date{font-size:11px;color:#8a8a8a;}
.cl-since{font-size:11px;color:#7cc0e8;}
.cl-close{flex:0 0 auto;width:32px;height:32px;border-radius:50%;border:1px solid #444;background:#252525;color:#ccc;font-size:21px;line-height:1;cursor:pointer;
  transition:transform .14s var(--sm-ease),background .2s,border-color .2s;}
.cl-close:hover{background:#2f2f2f;border-color:#6d5c33;}
.cl-close:active{transform:scale(.92);}
.cl-body{flex:1;overflow-y:auto;padding:14px 16px;scrollbar-width:thin;scrollbar-color:#5c4f31 #161616;}
.cl-body::-webkit-scrollbar{width:8px;}
.cl-body::-webkit-scrollbar-track{background:#161616;border-radius:8px;}
.cl-body::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#5c4f31,#8a7440);border-radius:8px;border:2px solid #161616;}
.cl-body::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#8a7440,#d7b76b);}
.cl-version{padding:12px 13px;margin-bottom:10px;border:1px solid #302b20;border-radius:12px;background:#1c1c1c;}
.cl-version:last-child{margin-bottom:0;}
.cl-version.is-latest{border-color:#6d5c33;background:linear-gradient(150deg,#2a2418,#1c1c1c 65%);
  box-shadow:0 0 0 1px rgba(228,199,127,.06),0 6px 20px rgba(0,0,0,.3);}
.cl-version-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px;}
.cl-version-head strong{font-size:14px;color:#f0d17d;}
.cl-badge{padding:2px 7px;border-radius:10px;background:#26402b;border:1px solid #4b7a52;color:#a9e2a9;font-size:9.5px;}
.cl-version-date{margin-left:auto;font-size:10.5px;color:#7f7f7f;}
.cl-changes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;}
.cl-changes li{display:flex;gap:9px;align-items:flex-start;font-size:12.5px;line-height:1.55;color:#cfcfcf;
  animation:clRowIn .32s var(--sm-ease) both;}
.cl-changes li i{flex:0 0 auto;width:6px;height:6px;margin-top:7px;border-radius:2px;transform:rotate(45deg);
  background:linear-gradient(135deg,#e4c77f,#6ab06a);}
.cl-foot{display:flex;gap:8px;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid #332e22;background:#191919;}
.cl-btn{flex:1;padding:11px;border-radius:10px;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;
  border:1px solid #444;background:#252525;color:#ddd;
  transition:transform .14s var(--sm-ease),background .2s,border-color .2s,opacity .2s;}
.cl-btn:hover:not(:disabled){background:#2f2f2f;border-color:#5a5133;}
.cl-btn:active:not(:disabled){transform:scale(.97);}
.cl-btn.primary{border-color:#806b3c;background:linear-gradient(160deg,#3b3220,#2c2519);color:#f0d17d;}
.cl-btn.primary:hover:not(:disabled){border-color:#a78a4c;background:linear-gradient(160deg,#463a24,#332b1c);}
.cl-btn:disabled{opacity:.6;cursor:default;}
.cl-update-icon{font-size:30px;text-align:center;margin-bottom:8px;}
.cl-update-text{font-size:12.5px;color:#aaa;line-height:1.6;text-align:center;padding:0 4px 4px;}
#app-update-modal{animation:smFadeIn var(--sm-med) var(--sm-ease);}
#app-update-modal>div{animation:smPopIn var(--sm-med) var(--sm-ease);}
@keyframes clRowIn{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
@media(max-width:430px){
  .cl-panel{max-height:90vh;}
  .cl-head{padding:14px;}
  .cl-body{padding:12px 14px;}
  .cl-foot{flex-direction:column-reverse;}
}
@media(prefers-reduced-motion:reduce){
  .cl-changes li,#app-update-modal,#app-update-modal>div{animation:none !important;}
}
`;
document.head.appendChild(s);
})();
(function injectChartFitStyles(){
if(document.getElementById('chart-fit-styles')) return;
const s = document.createElement('style');
s.id = 'chart-fit-styles';
s.textContent = `
.ability-chart-wrap.is-fit .ability-chart-edge{display:none;}
.ability-chart-wrap.is-fit .ability-chart-scroll{overflow-x:hidden;cursor:default;}
.ability-chart-wrap.is-fit .ability-chart-scroll.is-panning{cursor:default;}
.ability-fit-chip i{border-radius:2px;transform:rotate(45deg);}
.ability-fit-chip:hover{border-color:#3a6a86;color:#bfe4f7;}
.ability-fit-chip.on{color:#bfe4f7;border-color:#3a6a86;background:#1b2b35;}
.ability-fit-chip.on i{background:#7cc0e8;box-shadow:0 0 7px #7cc0e899;}
`;
document.head.appendChild(s);
})();
(function injectBackNavStyles(){
if(document.getElementById('back-nav-styles')) return;
const s = document.createElement('style');
s.id = 'back-nav-styles';
s.textContent = `
@keyframes appBackIn{
  from{opacity:0;transform:translateX(-24px)}
  to{opacity:1;transform:none}
}
#app.app-back{animation:appBackIn .28s cubic-bezier(.22,1,.36,1);}
@media (prefers-reduced-motion:reduce){
  #app.app-back{animation:none !important;}
}
`;
document.head.appendChild(s);
})();
