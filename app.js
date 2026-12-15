'use strict';
/* =========================================================
   Tâches — to-do list par dossiers (PWA, 100 % hors-ligne)
   Données : localStorage de l'appareil (clé KEY)
   ========================================================= */
{
const KEY = 'taches.v1';
const COLORS = ['#0a84ff','#ff3b30','#ff9500','#ffcc00','#34c759','#00c7be','#5e5ce6','#af52de','#ff2d55','#8e8e93'];
const ICON = {
  folder:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4l2 2.5h7A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>',
  all:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="3.5" cy="6" r="1" fill="currentColor"/><circle cx="3.5" cy="12" r="1" fill="currentColor"/><circle cx="3.5" cy="18" r="1" fill="currentColor"/></svg>',
  grip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8h16M4 12h16M4 16h16"/></svg>'
};

/* ---------- Utilitaires ---------- */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HEX = /^#[0-9a-f]{6}$/i;

/* ---------- Données ---------- */
let db = load();
const ui = { folder: null, showDone: false, lastFolder: null };

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) return sanitize(d);
  } catch (e) { /* données absentes ou illisibles : on repart à zéro */ }
  return { v: 1, folders: [
    { id: uid(), name: 'Perso', color: COLORS[0] },
    { id: uid(), name: 'Travail', color: COLORS[2] }
  ], tasks: [] };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { toast('Enregistrement impossible sur cet appareil'); }
}
// Nettoie des données importées ou relues (types, couleurs, liens dossier ↔ tâche)
function sanitize(d) {
  if (!d || !Array.isArray(d.folders) || !Array.isArray(d.tasks)) throw new Error('format');
  const folders = d.folders.filter(f => f && f.id != null && f.name)
    .map(f => ({ id: String(f.id), name: String(f.name).slice(0, 40), color: HEX.test(f.color) ? f.color : COLORS[0] }));
  if (!folders.length) throw new Error('vide');
  const ids = new Set(folders.map(f => f.id));
  const tasks = d.tasks.filter(t => t && t.id != null && t.title && ids.has(String(t.folderId)))
    .map(t => ({ id: String(t.id), folderId: String(t.folderId), title: String(t.title).slice(0, 500),
      note: t.note ? String(t.note).slice(0, 2000) : '', done: !!t.done, created: +t.created || Date.now() }));
  return { v: 1, folders, tasks };
}
const folderOf = id => db.folders.find(f => f.id === id);
const openCount = fid => db.tasks.filter(t => !t.done && (fid === 'all' || t.folderId === fid)).length;

/* ---------- Navigation (#all, #f-<id>, sinon accueil) ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'all') return 'all';
  if (h.startsWith('f-') && folderOf(h.slice(2))) return h.slice(2);
  return null;
}
let fromHome = false; // vrai si on est arrivé sur l'écran courant depuis l'accueil
const goHome = () => { fromHome ? history.back() : (location.hash = ''); };

function render() {
  ui.folder = route();
  const home = ui.folder === null;
  $('#back').hidden = home;
  $('#add').hidden = home;
  home ? renderHome() : renderList();
}

/* ---------- Écran d'accueil : liste des dossiers ---------- */
function renderHome() {
  const title = $('#title');
  title.textContent = 'Dossiers';
  title.style.color = '';
  $('#view').innerHTML = `
    <a class="row card" href="#all">
      <span class="dot" style="background:#636366">${ICON.all}</span>
      <span class="name">Toutes les tâches</span><span class="count">${openCount('all')}</span>
    </a>
    <h2>Mes dossiers</h2>
    <ul class="list" id="folders">${db.folders.map(f => `
      <li class="row" data-id="${esc(f.id)}">
        <a class="link" href="#f-${encodeURIComponent(f.id)}">
          <span class="dot" style="background:${f.color}">${ICON.folder}</span>
          <span class="name">${esc(f.name)}</span><span class="count">${openCount(f.id)}</span>
        </a>
        <span class="handle" aria-label="Déplacer">${ICON.grip}</span>
      </li>`).join('')}
    </ul>
    <button class="ghost" id="newFolder">+ Nouveau dossier</button>
    <p class="hint">Tes tâches sont enregistrées sur cet appareil uniquement. Pense à exporter une sauvegarde de temps en temps (menu •••).</p>`;
  $('#newFolder').onclick = () => folderSheet();
  sortable($('#folders'), ids => { db.folders = ids.map(folderOf); save(); });
}

/* ---------- Écran d'un dossier (ou « Toutes ») ---------- */
function renderList() {
  const all = ui.folder === 'all';
  const f = all ? null : folderOf(ui.folder);
  const title = $('#title');
  title.textContent = all ? 'Toutes les tâches' : f.name;
  title.style.color = all ? '' : f.color;

  // Sélecteur de dossier pour l'ajout, uniquement dans « Toutes »
  const sel = $('#addFolder');
  sel.hidden = !all;
  if (all) {
    const cur = folderOf(ui.lastFolder) ? ui.lastFolder : db.folders[0].id;
    sel.innerHTML = db.folders.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  }

  const mine = db.tasks.filter(t => all || t.folderId === f.id);
  const todo = mine.filter(t => !t.done), done = mine.filter(t => t.done);
  $('#view').innerHTML = `
    ${todo.length ? '' : `<p class="empty">${done.length ? 'Tout est fait.' : 'Aucune tâche pour l’instant.'}</p>`}
    <ul class="list" id="todo">${todo.map(taskRow).join('')}</ul>
    ${done.length ? `
      <div class="bar">
        <button class="ghost small" id="toggleDone">${ui.showDone ? 'Masquer' : 'Afficher'} les terminées (${done.length})</button>
        ${ui.showDone ? '<button class="ghost small danger" id="clearDone">Effacer</button>' : ''}
      </div>
      ${ui.showDone ? `<ul class="list">${done.map(taskRow).join('')}</ul>` : ''}` : ''}`;

  sortable($('#todo'), reorderTasks);
  const tg = $('#toggleDone');
  if (tg) tg.onclick = () => { ui.showDone = !ui.showDone; render(); };
  const cd = $('#clearDone');
  if (cd) cd.onclick = () => clearDone();
}

function taskRow(t) {
  const f = folderOf(t.folderId);
  return `<li class="row task${t.done ? ' is-done' : ''}" data-id="${esc(t.id)}">
    <button class="check" style="--c:${f.color}" aria-label="${t.done ? 'Marquer à faire' : 'Marquer comme faite'}"></button>
    <div class="txt">
      <span class="t">${esc(t.title)}</span>
      ${t.note ? `<span class="n">${esc(t.note)}</span>` : ''}
      ${ui.folder === 'all' ? `<span class="tag" style="color:${f.color}">${esc(f.name)}</span>` : ''}
    </div>
    ${t.done ? '' : `<span class="handle" aria-label="Déplacer">${ICON.grip}</span>`}
  </li>`;
}

/* ---------- Actions sur les tâches ---------- */
const taskById = id => db.tasks.find(t => t.id === id);

$('#view').addEventListener('click', e => {
  const li = e.target.closest('.task');
  if (!li) return;
  const t = taskById(li.dataset.id);
  if (e.target.closest('.check')) {
    t.done = !t.done;
    save();
    li.classList.toggle('is-done', t.done);   // retour visuel immédiat
    setTimeout(render, 250);
  } else if (e.target.closest('.txt')) {
    taskSheet(t);
  }
});

$('#add').addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('#addInput');
  const title = inp.value.trim();
  if (!title) return;
  const folderId = ui.folder === 'all' ? $('#addFolder').value : ui.folder;
  ui.lastFolder = folderId;
  db.tasks.push({ id: uid(), folderId, title, note: '', done: false, created: Date.now() });
  save();
  inp.value = '';
  render();
});
$('#addFolder').addEventListener('change', e => { ui.lastFolder = e.target.value; });

// Réordonne : les tâches visibles reprennent leurs places dans le tableau global, dans le nouvel ordre
function reorderTasks(ids) {
  const set = new Set(ids), slots = [];
  db.tasks.forEach((t, i) => { if (set.has(t.id)) slots.push(i); });
  const byId = new Map(db.tasks.map(t => [t.id, t]));
  ids.forEach((id, k) => { db.tasks[slots[k]] = byId.get(id); });
  save();
}

function deleteTask(t) {
  const i = db.tasks.indexOf(t);
  db.tasks.splice(i, 1);
  save(); render();
  toast('Tâche supprimée', () => { db.tasks.splice(i, 0, t); save(); render(); });
}

function clearDone() {
  const all = ui.folder === 'all';
  const before = db.tasks.slice();
  db.tasks = db.tasks.filter(t => !(t.done && (all || t.folderId === ui.folder)));
  const n = before.length - db.tasks.length;
  save(); render();
  toast(`${n} tâche${n > 1 ? 's' : ''} effacée${n > 1 ? 's' : ''}`, () => { db.tasks = before; save(); render(); });
}

/* ---------- Glisser-déposer (poignée ≡) ---------- */
function sortable(ul, onEnd) {
  if (!ul) return;
  ul.addEventListener('pointerdown', e => {
    const h = e.target.closest('.handle');
    if (!h) return;
    e.preventDefault();
    const li = h.closest('li');
    li.classList.add('drag');
    try { h.setPointerCapture(e.pointerId); } catch (err) { /* pas grave */ }
    if (navigator.vibrate) navigator.vibrate(10);
    const move = ev => {
      // défilement automatique près des bords
      if (ev.clientY < 90) scrollBy(0, -8); else if (ev.clientY > innerHeight - 60) scrollBy(0, 8);
      for (const c of ul.children) {
        if (c === li) continue;
        const r = c.getBoundingClientRect();
        if (ev.clientY > r.top && ev.clientY < r.bottom) {
          ul.insertBefore(li, ev.clientY < r.top + r.height / 2 ? c : c.nextSibling);
          break;
        }
      }
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      li.classList.remove('drag');
      onEnd([...ul.children].map(c => c.dataset.id));
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  });
}

/* ---------- Feuilles modales ---------- */
let sheetTimer;
function openSheet(html, setup) {
  clearTimeout(sheetTimer);
  const s = $('#sheet');
  $('#panel').innerHTML = html;
  s.hidden = false;
  if (setup) setup($('#panel'));
  requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('on')));
}
function closeSheet() {
  const s = $('#sheet');
  s.classList.remove('on');
  document.activeElement && document.activeElement.blur();
  sheetTimer = setTimeout(() => { s.hidden = true; }, 220);
}
$('#sheet').addEventListener('click', e => {
  if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeSheet();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

// Menu d'actions : [{label, fn, danger}]
function actionSheet(title, actions) {
  openSheet(`${title ? `<h3>${esc(title)}</h3>` : ''}
    <div class="actions">${actions.map((a, i) => `<button data-i="${i}" class="${a.danger ? 'danger' : ''}">${esc(a.label)}</button>`).join('')}</div>
    <div class="actions"><button data-close style="text-align:center;font-weight:600">Annuler</button></div>`, p => {
    p.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeSheet(); actions[+b.dataset.i].fn(); });
  });
}

function confirmSheet(title, text, label, fn) {
  openSheet(`<h3>${esc(title)}</h3><p>${esc(text)}</p>
    <div class="btns"><button class="ghost" data-close>Annuler</button><button class="primary" id="ok" style="background:var(--danger)">${esc(label)}</button></div>`,
    p => { p.querySelector('#ok').onclick = () => { closeSheet(); fn(); }; });
}

function folderSheet(f) {
  let color = f ? f.color : COLORS[db.folders.length % COLORS.length];
  openSheet(`<h3>${f ? 'Modifier le dossier' : 'Nouveau dossier'}</h3>
    <form id="ff">
      <input class="field" id="fn" maxlength="40" placeholder="Nom du dossier" value="${f ? esc(f.name) : ''}" autocomplete="off" enterkeyhint="done">
      <span class="label">Couleur</span>
      <div class="swatches">${COLORS.map(c => `<button type="button" class="sw${c === color ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')}</div>
      <div class="btns"><button type="button" class="ghost" data-close>Annuler</button><button class="primary">${f ? 'Enregistrer' : 'Créer'}</button></div>
    </form>`, p => {
    const inp = p.querySelector('#fn');
    inp.focus();
    p.querySelector('.swatches').onclick = e => {
      const b = e.target.closest('.sw');
      if (!b) return;
      color = b.dataset.c;
      p.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
    };
    p.querySelector('#ff').onsubmit = e => {
      e.preventDefault();
      const name = inp.value.trim();
      if (!name) { inp.focus(); return; }
      if (f) { f.name = name; f.color = color; }
      else db.folders.push({ id: uid(), name, color });
      save(); closeSheet(); render();
    };
  });
}

function taskSheet(t) {
  openSheet(`<h3>Modifier la tâche</h3>
    <form id="tf">
      <input class="field" id="tt" maxlength="500" value="${esc(t.title)}" autocomplete="off">
      <textarea class="field" id="tn" maxlength="2000" placeholder="Note (facultatif)">${esc(t.note)}</textarea>
      <span class="label">Dossier</span>
      <select class="field" id="tfo">${db.folders.map(f => `<option value="${esc(f.id)}"${f.id === t.folderId ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
      <div class="btns"><button type="button" class="ghost danger" id="del">Supprimer</button><button class="primary">Enregistrer</button></div>
    </form>`, p => {
    p.querySelector('#del').onclick = () => { closeSheet(); deleteTask(t); };
    p.querySelector('#tf').onsubmit = e => {
      e.preventDefault();
      const title = p.querySelector('#tt').value.trim();
      if (!title) return;
      t.title = title;
      t.note = p.querySelector('#tn').value.trim();
      t.folderId = p.querySelector('#tfo').value;
      save(); closeSheet(); render();
    };
  });
}

/* ---------- Menu ••• ---------- */
$('#menu').onclick = () => {
  const backup = [
    { label: 'Exporter une sauvegarde', fn: exportData },
    { label: 'Importer une sauvegarde', fn: () => $('#file').click() }
  ];
  if (ui.folder === null) return actionSheet('', [{ label: 'Nouveau dossier', fn: () => folderSheet() }, ...backup]);
  if (ui.folder === 'all') return actionSheet('', [{ label: 'Effacer les tâches terminées', fn: clearDone }, ...backup]);
  const f = folderOf(ui.folder);
  actionSheet(f.name, [
    { label: 'Renommer / couleur', fn: () => folderSheet(f) },
    { label: 'Effacer les tâches terminées', fn: clearDone },
    { label: 'Supprimer le dossier', danger: true, fn: () => deleteFolder(f) }
  ]);
};
$('#back').onclick = goHome;

function deleteFolder(f) {
  if (db.folders.length === 1) return toast('Garde au moins un dossier');
  const n = db.tasks.filter(t => t.folderId === f.id).length;
  confirmSheet(`Supprimer « ${f.name} » ?`,
    n ? `Ses ${n} tâche${n > 1 ? 's' : ''} seront aussi supprimée${n > 1 ? 's' : ''}.` : 'Le dossier est vide.',
    'Supprimer', () => {
      db.folders = db.folders.filter(x => x !== f);
      db.tasks = db.tasks.filter(t => t.folderId !== f.id);
      save();
      location.hash = '';
      render();
    });
}

/* ---------- Sauvegarde : export / import JSON ---------- */
async function exportData() {
  const name = `taches-${new Date().toLocaleDateString('fr-CA')}.json`; // AAAA-MM-JJ, date locale
  const file = new File([JSON.stringify(db, null, 2)], name, { type: 'application/json' });
  // iPhone : feuille de partage (Fichiers, AirDrop, mail…) ; sinon téléchargement classique
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

$('#file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try { data = sanitize(JSON.parse(await file.text())); }
  catch (err) { return toast('Fichier de sauvegarde invalide'); }
  confirmSheet('Importer cette sauvegarde ?',
    `${data.folders.length} dossier(s) et ${data.tasks.length} tâche(s). Les données actuelles seront remplacées.`,
    'Importer', () => { db = data; save(); location.hash = ''; render(); toast('Sauvegarde importée'); });
});

/* ---------- Notification avec « Annuler » ---------- */
let toastTimer;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Annuler</button>' : ''}`;
  el.hidden = false;
  if (undo) el.querySelector('button').onclick = () => { el.hidden = true; undo(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
}

/* ---------- Démarrage ---------- */
addEventListener('hashchange', () => { fromHome = ui.folder === null; ui.showDone = false; render(); });
render();
save();
// Demande au navigateur de ne pas purger le stockage
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// Mode hors-ligne
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
