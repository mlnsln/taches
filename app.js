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
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  grip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8h16M4 12h16M4 16h16"/></svg>'
};

/* ---------- Utilitaires ---------- */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HEX = /^#[0-9a-f]{6}$/i;
const MAX_DEPTH = 4; // niveaux de dossiers maximum (racine = niveau 1)
// Priorités : 1 = la plus importante. Critère unique = QUAND ça doit être fait, pour ne jamais hésiter.
// Couleurs foncées : texte blanc lisible (contraste ≥ 4,5:1) en mode clair comme sombre.
const PRIOS = {
  1: { label: 'Urgent',    sub: 'Aujourd’hui', c: '#d70015' },
  2: { label: 'Important', sub: 'Cette semaine',   c: '#c93400' },
  3: { label: 'Normal',    sub: 'Ce mois-ci',             c: '#0060df' },
  4: { label: 'Plus tard', sub: 'Sans date',     c: '#3f7468' },
  5: { label: 'Un jour',   sub: 'Idée',                             c: '#6e6e73' }
};
const LEVELS = [1, 2, 3, 4, 5];
const DEF_PRIO = 3;
const prioOf = v => (Number.isInteger(+v) && PRIOS[+v]) ? +v : DEF_PRIO;

/* ---------- Données ---------- */
let db = load();
const ui = { folder: null, showDone: false, lastFolder: null, selecting: false, sel: new Set(), addPrio: DEF_PRIO, filter: new Set() };

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) return sanitize(d);
  } catch (e) { /* données absentes ou illisibles : on repart à zéro */ }
  return { v: 3, allSort: 'manual', folders: [
    { id: uid(), name: 'Perso', color: COLORS[0], parentId: null },
    { id: uid(), name: 'Travail', color: COLORS[2], parentId: null }
  ], tasks: [] };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { toast('Enregistrement impossible sur cet appareil'); }
}
// Nettoie des données importées ou relues (types, couleurs, liens dossier ↔ tâche)
// v1 (sans sous-dossiers) → v2 : parentId ajouté, les anciens dossiers deviennent des dossiers racine
// v2 → v3 : priorité par tâche (1 à 5, Normal par défaut) + mode de tri par dossier (manuel / priorité)
function sanitize(d) {
  if (!d || !Array.isArray(d.folders) || !Array.isArray(d.tasks)) throw new Error('format');
  const folders = d.folders.filter(f => f && f.id != null && f.name)
    .map(f => ({ id: String(f.id), name: String(f.name).slice(0, 40), color: HEX.test(f.color) ? f.color : COLORS[0],
      parentId: f.parentId != null ? String(f.parentId) : null, sort: f.sort === 'prio' ? 'prio' : 'manual' }));
  if (!folders.length) throw new Error('vide');
  const ids = new Set(folders.map(f => f.id));
  const byId = new Map(folders.map(f => [f.id, f]));
  // Parent inexistant ou boucle (A dans B dans A) : le dossier repasse à la racine
  for (const f of folders) {
    if (f.parentId !== null && !ids.has(f.parentId)) f.parentId = null;
    const seen = new Set([f.id]);
    for (let p = f.parentId; p !== null; p = byId.get(p).parentId) {
      if (seen.has(p)) { f.parentId = null; break; }
      seen.add(p);
    }
  }
  const tasks = d.tasks.filter(t => t && t.id != null && t.title && ids.has(String(t.folderId)))
    .map(t => ({ id: String(t.id), folderId: String(t.folderId), title: String(t.title).slice(0, 500),
      note: t.note ? String(t.note).slice(0, 2000) : '', done: !!t.done, created: +t.created || Date.now(),
      priority: prioOf(t.priority) }));
  return { v: 3, allSort: d.allSort === 'prio' ? 'prio' : 'manual', folders, tasks };
}
const folderOf = id => db.folders.find(f => f.id === id);
const childrenOf = pid => db.folders.filter(f => f.parentId === pid);
// Chemin depuis la racine : [racine, …, f]
function pathOf(f) {
  const p = [];
  for (let x = f; x; x = folderOf(x.parentId)) p.unshift(x);
  return p;
}
const depthOf = f => pathOf(f).length;
// Ids du dossier et de tous ses sous-dossiers
function subtreeIds(f) {
  const ids = new Set([f.id]);
  for (const x of treeOrder(f.id)) ids.add(x.f.id);
  return ids;
}
// Hauteur du sous-arbre (1 = pas de sous-dossier)
const heightOf = f => 1 + Math.max(0, ...childrenOf(f.id).map(heightOf));
// Tous les dossiers dans l'ordre de l'arbre, avec leur niveau (0 = racine)
function treeOrder(pid = null, lvl = 0, out = []) {
  for (const f of childrenOf(pid)) { out.push({ f, lvl }); treeOrder(f.id, lvl + 1, out); }
  return out;
}
// Tâches à faire du dossier ET de ses sous-dossiers
function openCount(fid) {
  if (fid === 'all') return db.tasks.filter(t => !t.done).length;
  const ids = subtreeIds(folderOf(fid));
  return db.tasks.filter(t => !t.done && ids.has(t.folderId)).length;
}
const pathLabel = f => pathOf(f).map(x => x.name).join(' › ');
// <option> indentées selon le niveau, pour les listes déroulantes
const folderOptions = (cur, list = treeOrder()) => list.map(({ f, lvl }) =>
  `<option value="${esc(f.id)}"${f.id === cur ? ' selected' : ''}>${'\u00a0\u00a0\u00a0'.repeat(lvl)}${esc(f.name)}</option>`).join('');

/* ---------- Navigation (#all, #f-<id>, sinon accueil) ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'all') return 'all';
  if (h.startsWith('f-') && folderOf(h.slice(2))) return h.slice(2);
  return null;
}
let cameFrom; // écran précédent (undefined au lancement)
const hashOf = r => r === null ? '' : r === 'all' ? 'all' : 'f-' + encodeURIComponent(r);
// Retour : vers le dossier parent (ou l'accueil) ; history.back() si on en vient, pour ne pas empiler l'historique
function goBack() {
  const f = folderOf(ui.folder);
  const target = f && f.parentId ? f.parentId : null;
  if (cameFrom === target) history.back(); else location.hash = hashOf(target);
}

function render() {
  ui.folder = route();
  const home = ui.folder === null;
  if (!home) ui.selecting = false;
  $('#back').hidden = home;
  $('#select').hidden = !home;
  $('#select').textContent = ui.selecting ? 'OK' : 'Sélectionner';
  $('#select').style.fontWeight = ui.selecting ? '600' : '';
  $('#menu').hidden = ui.selecting;
  $('#selbar').hidden = !ui.selecting;
  document.body.classList.toggle('selecting', ui.selecting);
  $('#add').hidden = home;
  $('#kicker').hidden = !home || ui.selecting;
  if (home) { const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); $('#kicker').textContent = d[0].toUpperCase() + d.slice(1); }
  if (!home) {
    const f = folderOf(ui.folder);
    const parent = f && folderOf(f.parentId);
    $('#back').textContent = '‹ ' + (parent ? parent.name : 'Dossiers');
  }
  home ? renderHome() : renderList();
}

// Ligne d'un dossier (accueil et sous-dossiers) : balayer vers la gauche révèle « Supprimer »
const folderRow = f => {
  const n = openCount(f.id);
  return `
      <li class="frow" data-id="${esc(f.id)}">
        <button class="swipe-del" tabindex="-1">${ICON.trash}<span>Supprimer</span></button>
        <div class="row slide">
          <a class="link" href="#f-${encodeURIComponent(f.id)}" draggable="false">
            <span class="dot" style="background:${f.color}">${ICON.folder}</span>
            <span class="name">${esc(f.name)}</span><span class="pill${n ? '' : ' zero'}" style="--c:${f.color}">${n}</span><span class="chev">›</span>
          </a>
          <span class="handle" aria-label="Déplacer">${ICON.grip}</span>
        </div>
      </li>`;
};
// Réordonne des dossiers frères : ils reprennent leurs places dans le tableau global
function reorderIn(arr, ids) {
  const set = new Set(ids), slots = [];
  arr.forEach((x, i) => { if (set.has(x.id)) slots.push(i); });
  const byId = new Map(arr.map(x => [x.id, x]));
  ids.forEach((id, k) => { arr[slots[k]] = byId.get(id); });
  save();
}

/* ---------- Écran d'accueil : liste des dossiers ---------- */
function renderHome() {
  const title = $('#title');
  title.style.color = '';
  if (ui.selecting) return renderSelect();
  const now = new Date(), h = now.getHours();
  title.textContent = h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour';
  const open = db.tasks.filter(t => !t.done);
  const nP = l => open.filter(t => t.priority === l).length;
  const done = db.tasks.length - open.length;
  const pct = db.tasks.length ? Math.round(done / db.tasks.length * 100) : 0;
  const roots = childrenOf(null);
  // Phrase de résumé (texte principal, pas de petite écriture)
  const u = nP(1);
  const lead = !db.tasks.length ? 'Rien de prévu. Ajoute ta première tâche.'
    : !open.length ? 'Tout est fait, bravo.'
    : `${open.length} tâche${open.length > 1 ? 's' : ''} à faire${u ? `, dont ${u} urgente${u > 1 ? 's' : ''}` : ''}.`;
  const tile = (key, label, n, color, icon) => `
    <a class="tile" href="#all" data-go="${key}" style="--c:${color}">
      <span class="tdot">${icon}</span><span class="tn">${n}</span><span class="tl">${label}</span>
    </a>`;
  $('#view').innerHTML = `
    <p class="lead">${lead}</p>
    ${db.tasks.length ? `<div class="progress" role="img" aria-label="${pct} % des tâches terminées"><span style="width:${pct}%"></span></div>` : ''}
    <div class="tiles">
      ${tile('all', 'À faire', open.length, '#0a84ff', ICON.all)}
      ${tile('p1', 'Urgent', u, PRIOS[1].c, '<b>1</b>')}
      ${tile('p2', 'Important', nP(2), PRIOS[2].c, '<b>2</b>')}
      ${tile('done', 'Terminées', done, '#34c759', ICON.check)}
    </div>
    <h2>Mes dossiers</h2>
    ${roots.length ? `<ul class="list" id="folders">${roots.map(folderRow).join('')}</ul>`
      : `<div class="empty-home"><span class="big-dot">${ICON.folder}</span><p>Crée un dossier pour ranger tes tâches.</p></div>`}
    <button class="cta" id="newFolder">＋ Nouveau dossier</button>`;
  $('#newFolder').onclick = () => folderSheet(null, null);
  sortable($('#folders'), ids => reorderIn(db.folders, ids));
}
// Tuiles de l'accueil : ouvrent « Toutes les tâches » avec le bon filtre
let nextView = null;
$('#view').addEventListener('click', e => {
  const a = e.target.closest('.tile');
  if (!a) return;
  nextView = a.dataset.go;
  if (location.hash === '#all') { e.preventDefault(); applyNextView(); render(); }
});
function applyNextView() {
  if (nextView === 'p1') ui.filter.add(1);
  else if (nextView === 'p2') ui.filter.add(2);
  else if (nextView === 'done') ui.showDone = true;
  nextView = null;
}

/* ---------- Mode Sélection : supprimer plusieurs dossiers ---------- */
// Un dossier est coché s'il est sélectionné ou si l'un de ses parents l'est (il part avec lui)
const inheritedSel = f => pathOf(f).slice(0, -1).some(x => ui.sel.has(x.id));
// Ids de tous les dossiers qui seront supprimés (sélection + sous-dossiers)
function selectionIds() {
  const ids = new Set();
  for (const id of ui.sel) { const f = folderOf(id); if (f) subtreeIds(f).forEach(x => ids.add(x)); }
  return ids;
}
function setSelecting(on) {
  ui.selecting = on;
  ui.sel.clear();
  closeSwipe();
  scrollTo(0, 0);
  render();
}
function renderSelect() {
  const n = selectionIds().size;
  $('#title').textContent = n ? `${n} sélectionné${n > 1 ? 's' : ''}` : 'Sélectionner';
  $('#view').innerHTML = `
    <ul class="list" id="pick">${treeOrder().map(({ f, lvl }) => {
      const inh = inheritedSel(f), on = inh || ui.sel.has(f.id);
      const t = db.tasks.filter(x => x.folderId === f.id).length;
      return `<li class="row pick${on ? ' on' : ''}${inh ? ' inh' : ''}" data-id="${esc(f.id)}" style="padding-left:${14 + lvl * 22}px" role="checkbox" aria-checked="${on}">
        <span class="tick"></span>
        <span class="dot" style="background:${f.color}">${ICON.folder}</span>
        <span class="name">${esc(f.name)}</span><span class="pill${t ? '' : ' zero'}" style="--c:${f.color}">${t}</span>
      </li>`;
    }).join('')}</ul>`;
  const all = db.folders.length && childrenOf(null).every(f => ui.sel.has(f.id));
  $('#selAll').textContent = all ? 'Tout désélectionner' : 'Tout sélectionner';
  const del = $('#selDel');
  del.disabled = !n;
  del.textContent = n ? `Supprimer (${n})` : 'Supprimer';
}
$('#view').addEventListener('click', e => {
  const li = e.target.closest('.pick');
  if (!li || !ui.selecting) return;
  const f = folderOf(li.dataset.id);
  if (!f || inheritedSel(f)) return;  // déjà emporté par un parent coché
  if (ui.sel.has(f.id)) ui.sel.delete(f.id);
  else {
    ui.sel.add(f.id);
    // Les sous-dossiers déjà cochés sont désormais inclus via ce parent
    subtreeIds(f).forEach(id => { if (id !== f.id) ui.sel.delete(id); });
  }
  renderSelect();
});
$('#select').onclick = () => setSelecting(!ui.selecting);
$('#selAll').onclick = () => {
  const roots = childrenOf(null);
  const all = roots.every(f => ui.sel.has(f.id));
  ui.sel.clear();
  if (!all) roots.forEach(f => ui.sel.add(f.id));
  renderSelect();
};
$('#selDel').onclick = () => {
  const roots = db.folders.filter(f => ui.sel.has(f.id) && !inheritedSel(f));
  if (roots.length) deleteFolders(roots, () => setSelecting(false));
};

/* ---------- Balayage vers la gauche sur un dossier → bouton Supprimer ---------- */
const SWIPE = 96;   // largeur du bouton révélé (px)
let openRow = null, swipedAt = 0;
function closeSwipe(except) {
  if (openRow && openRow !== except) { openRow.querySelector('.slide').style.transform = ''; openRow.classList.remove('open'); openRow = null; }
}
$('#view').addEventListener('pointerdown', e => {
  const li = e.target.closest('.frow');
  if (!li || e.target.closest('.handle') || e.target.closest('.swipe-del') || ui.selecting) { if (!e.target.closest('.swipe-del')) closeSwipe(); return; }
  closeSwipe(li);
  const slide = li.querySelector('.slide');
  const x0 = e.clientX, y0 = e.clientY, base = li.classList.contains('open') ? -SWIPE : 0;
  let mode = null, dx = 0;
  const move = ev => {
    dx = ev.clientX - x0;
    const dy = ev.clientY - y0;
    if (!mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll';
      if (mode === 'swipe') { slide.style.transition = 'none'; li.classList.add('swiping'); try { li.setPointerCapture(ev.pointerId); } catch (err) { /* pas grave */ } }
    }
    if (mode !== 'swipe') return;
    ev.preventDefault();
    slide.style.transform = `translateX(${Math.max(-SWIPE * 1.6, Math.min(0, base + dx))}px)`;
  };
  const up = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', up);
    if (mode !== 'swipe') return;
    swipedAt = Date.now();
    li.classList.remove('swiping');
    slide.style.transition = '';
    const open = base + dx < -SWIPE / 2;
    slide.style.transform = open ? `translateX(${-SWIPE}px)` : '';
    li.classList.toggle('open', open);
    openRow = open ? li : null;
  };
  document.addEventListener('pointermove', move, { passive: false });
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
});
// Après un balayage, le « clic » qui suit ne doit pas ouvrir le dossier ; un toucher sur une ligne ouverte la referme
$('#view').addEventListener('click', e => {
  const del = e.target.closest('.swipe-del');
  if (del) {
    const f = folderOf(del.closest('.frow').dataset.id);
    closeSwipe();
    if (f) deleteFolders([f]);
    return;
  }
  const li = e.target.closest('.frow');
  if (li && (Date.now() - swipedAt < 400 || li.classList.contains('open'))) {
    e.preventDefault();
    if (Date.now() - swipedAt >= 400) closeSwipe();
  }
}, true);

/* ---------- Écran d'un dossier (ou « Toutes ») ---------- */
function renderList() {
  const all = ui.folder === 'all';
  const f = all ? null : folderOf(ui.folder);
  const title = $('#title');
  title.textContent = all ? 'Toutes les tâches' : f.name;
  title.style.color = all ? '' : f.color;
  const subs = all ? [] : childrenOf(f.id);
  const canSub = !all && depthOf(f) < MAX_DEPTH;

  // Sélecteur de dossier pour l'ajout, uniquement dans « Toutes »
  const sel = $('#addFolder');
  sel.hidden = !all;
  if (all) {
    const cur = folderOf(ui.lastFolder) ? ui.lastFolder : treeOrder()[0].f.id;
    sel.innerHTML = folderOptions(cur);
  }

  const mine = db.tasks.filter(t => all || t.folderId === f.id);
  const open = mine.filter(t => !t.done), done = mine.filter(t => t.done);
  const byPrio = (all ? db.allSort : f.sort) === 'prio';
  const fil = ui.filter;
  let todo = fil.size ? open.filter(t => fil.has(t.priority)) : open;
  if (byPrio) todo = todo.slice().sort((a, b) => a.priority - b.priority); // tri stable : l'ordre manuel est gardé dans chaque niveau
  const shownDone = fil.size ? done.filter(t => fil.has(t.priority)) : done;
  const cnt = l => open.filter(t => t.priority === l).length;
  const tools = open.length ? `
    <div class="ptools">
      <div class="chips" role="group" aria-label="Filtrer par priorité">${LEVELS.map(l => `<button class="chip${fil.has(l) ? ' on' : ''}" data-l="${l}" style="--p:${PRIOS[l].c}" aria-pressed="${fil.has(l)}" aria-label="${PRIOS[l].label} (${cnt(l)})"><b>${l}</b>${cnt(l)}</button>`).join('')}</div>
      <button class="ghost small" id="sortMode">${byPrio ? '⇅ Tri : priorité' : '⇅ Tri : manuel'}</button>
    </div>
    ${fil.size ? '<button class="ghost small ftxt" id="clearFil">✕ Retirer le filtre</button>' : ''}` : '';
  $('#view').innerHTML = `
    ${all ? '' : `${subs.length ? `<h2>Sous-dossiers</h2><ul class="list" id="subs">${subs.map(folderRow).join('')}</ul>` : ''}
      ${canSub ? '<button class="ghost small" id="newSub">+ Nouveau sous-dossier</button>' : ''}
      ${subs.length || canSub ? '<h2>Tâches</h2>' : ''}`}
    ${tools}
    ${todo.length ? '' : `<p class="empty${subs.length ? ' compact' : ''}">${fil.size && open.length ? 'Aucune tâche à ce niveau.' : done.length ? 'Tout est fait.' : 'Aucune tâche pour l’instant.'}</p>`}
    <ul class="list${byPrio ? ' sorted' : ''}" id="todo">${todo.map(t => taskRow(t, !byPrio)).join('')}</ul>
    ${done.length ? `
      <div class="bar">
        <button class="ghost small" id="toggleDone">${ui.showDone ? 'Masquer' : 'Afficher'} les terminées (${done.length})</button>
        ${ui.showDone ? '<button class="ghost small danger" id="clearDone">Effacer</button>' : ''}
      </div>
      ${ui.showDone ? `<ul class="list">${shownDone.map(t => taskRow(t, false)).join('')}</ul>` : ''}` : ''}`;

  if (!byPrio) sortable($('#todo'), reorderTasks);
  const sm = $('#sortMode');
  if (sm) sm.onclick = () => {
    const v = byPrio ? 'manual' : 'prio';
    if (all) db.allSort = v; else f.sort = v;
    save(); render();
    toast(v === 'prio' ? 'Tri par priorité (1 en haut)' : 'Ordre manuel : glisse les tâches avec ≡');
  };
  $('#view').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    const l = +b.dataset.l;
    fil.has(l) ? fil.delete(l) : fil.add(l);
    render();
  });
  const cf = $('#clearFil');
  if (cf) cf.onclick = () => { fil.clear(); render(); };
  sortable($('#subs'), ids => reorderIn(db.folders, ids));
  const ns = $('#newSub');
  if (ns) ns.onclick = () => folderSheet(null, f.id);
  const tg = $('#toggleDone');
  if (tg) tg.onclick = () => { ui.showDone = !ui.showDone; render(); };
  const cd = $('#clearDone');
  if (cd) cd.onclick = () => clearDone();
}

// Pastille de priorité : couleur + chiffre (jamais la couleur seule)
const prioBadge = l => `<span class="pb" style="background:${PRIOS[l].c}" title="${PRIOS[l].label}" aria-label="Priorité ${l}, ${PRIOS[l].label}">${l}</span>`;
function taskRow(t, drag = true) {
  const f = folderOf(t.folderId);
  return `<li class="row task p${t.priority}${t.done ? ' is-done' : ''}" data-id="${esc(t.id)}" style="--p:${PRIOS[t.priority].c}">
    <button class="check" style="--c:${f.color}" aria-label="${t.done ? 'Marquer à faire' : 'Marquer comme faite'}"></button>
    <div class="txt">
      <span class="t">${prioBadge(t.priority)}${esc(t.title)}</span>
      ${t.note ? `<span class="n">${esc(t.note)}</span>` : ''}
      ${ui.folder === 'all' ? `<span class="tag" style="color:${f.color}">${esc(pathLabel(f))}</span>` : ''}
    </div>
    ${drag && !t.done ? `<span class="handle" aria-label="Déplacer">${ICON.grip}</span>` : ''}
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
  db.tasks.push({ id: uid(), folderId, title, note: '', done: false, created: Date.now(), priority: ui.addPrio });
  save();
  inp.value = '';
  render();
});
$('#addFolder').addEventListener('change', e => { ui.lastFolder = e.target.value; });
// Bouton priorité de la saisie rapide : ouvre le choix des 5 niveaux
function paintAddPrio() {
  const b = $('#addPrio'), l = ui.addPrio;
  b.textContent = l;
  b.style.background = PRIOS[l].c;
  b.setAttribute('aria-label', `Priorité de la nouvelle tâche : ${l}, ${PRIOS[l].label}`);
}
$('#addPrio').onclick = () => openSheet(`<h3>Priorité de la tâche</h3>${prioPicker(ui.addPrio)}
  <div class="actions"><button data-close style="text-align:center;font-weight:600">Annuler</button></div>`, p => {
  p.querySelectorAll('.popt').forEach(b => b.onclick = () => {
    ui.addPrio = +b.dataset.l; paintAddPrio(); closeSheet(); $('#addInput').focus();
  });
});
// Liste des 5 niveaux, avec la définition de chacun
const prioPicker = cur => `<div class="popts" role="radiogroup" aria-label="Priorité">${LEVELS.map(l => `
  <button type="button" class="popt${l === cur ? ' on' : ''}" data-l="${l}" role="radio" aria-checked="${l === cur}" style="--p:${PRIOS[l].c}">
    <span class="pb big" style="background:${PRIOS[l].c}">${l}</span>
    <span class="ptxt"><b>${PRIOS[l].label}</b> · ${PRIOS[l].sub.toLowerCase()}</span>
  </button>`).join('')}</div>`;

// Réordonne : les tâches visibles reprennent leurs places dans le tableau global, dans le nouvel ordre
const reorderTasks = ids => reorderIn(db.tasks, ids);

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
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#sheet').hidden) closeSheet(); else if (ui.selecting) setSelecting(false);
});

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

// f : dossier à modifier, ou null pour en créer un dans parentId (null = racine)
function folderSheet(f, parentId = null) {
  const parent = folderOf(parentId);
  let color = f ? f.color : parent ? parent.color : COLORS[db.folders.length % COLORS.length];
  openSheet(`<h3>${f ? 'Modifier le dossier' : parent ? `Nouveau sous-dossier dans « ${esc(parent.name)} »` : 'Nouveau dossier'}</h3>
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
      else db.folders.push({ id: uid(), name, color, parentId: parent ? parent.id : null });
      save(); closeSheet(); render();
    };
  });
}

function taskSheet(t) {
  openSheet(`<h3>Modifier la tâche</h3>
    <form id="tf">
      <input class="field" id="tt" maxlength="500" value="${esc(t.title)}" autocomplete="off">
      <textarea class="field" id="tn" maxlength="2000" placeholder="Note (facultatif)">${esc(t.note)}</textarea>
      <span class="label">Priorité</span>
      ${prioPicker(t.priority)}
      <span class="label">Dossier</span>
      <select class="field" id="tfo">${folderOptions(t.folderId)}</select>
      <div class="btns"><button type="button" class="ghost danger" id="del">Supprimer</button><button class="primary">Enregistrer</button></div>
    </form>`, p => {
    let prio = t.priority;
    p.querySelectorAll('.popt').forEach(b => b.onclick = () => {
      prio = +b.dataset.l;
      p.querySelectorAll('.popt').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    });
    p.querySelector('#del').onclick = () => { closeSheet(); deleteTask(t); };
    p.querySelector('#tf').onsubmit = e => {
      e.preventDefault();
      const title = p.querySelector('#tt').value.trim();
      if (!title) return;
      t.title = title;
      t.note = p.querySelector('#tn').value.trim();
      t.folderId = p.querySelector('#tfo').value;
      t.priority = prio;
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
  if (ui.folder === null) return actionSheet('', [{ label: 'Nouveau dossier', fn: () => folderSheet(null, null) },
    { label: 'Supprimer des dossiers…', danger: true, fn: () => setSelecting(true) }, ...backup]);
  if (ui.folder === 'all') return actionSheet('', [{ label: 'Effacer les tâches terminées', fn: clearDone }, ...backup]);
  const f = folderOf(ui.folder);
  actionSheet(pathLabel(f), [
    { label: 'Renommer / couleur', fn: () => folderSheet(f) },
    ...(depthOf(f) < MAX_DEPTH ? [{ label: 'Nouveau sous-dossier', fn: () => folderSheet(null, f.id) }] : []),
    { label: 'Déplacer le dossier…', fn: () => moveFolderSheet(f) },
    { label: 'Effacer les tâches terminées', fn: clearDone },
    { label: 'Supprimer le dossier', danger: true, fn: () => deleteFolder(f) }
  ]);
};
$('#back').onclick = goBack;

// Destinations possibles : racine + dossiers qui ne sont ni f ni l'un de ses sous-dossiers (anti-boucle)
// et où la profondeur totale reste ≤ MAX_DEPTH
function moveTargets(f) {
  const banned = subtreeIds(f), h = heightOf(f);
  return treeOrder().filter(({ f: x, lvl }) => !banned.has(x.id) && lvl + 1 + h <= MAX_DEPTH);
}
function moveFolder(f, parentId) {
  if (parentId !== null && (subtreeIds(f).has(parentId) || !folderOf(parentId))) return false;
  if (parentId !== null && depthOf(folderOf(parentId)) + heightOf(f) > MAX_DEPTH) return false;
  f.parentId = parentId;
  // Placé en dernier parmi ses nouveaux frères
  db.folders.splice(db.folders.indexOf(f), 1);
  db.folders.push(f);
  save();
  return true;
}
function moveFolderSheet(f) {
  const targets = moveTargets(f);
  const actions = [];
  if (f.parentId !== null) actions.push({ label: '⌂ Dossiers (racine)', fn: () => doMove(null) });
  for (const { f: x, lvl } of targets) {
    if (x.id === f.parentId) continue;
    actions.push({ label: '\u00a0\u00a0\u00a0'.repeat(lvl) + x.name, fn: () => doMove(x.id) });
  }
  function doMove(pid) {
    const old = { parentId: f.parentId, folders: db.folders.slice() };
    if (!moveFolder(f, pid)) return toast('Déplacement impossible');
    render();
    toast(`« ${f.name} » déplacé dans ${pid ? `« ${folderOf(pid).name} »` : 'Dossiers'}`,
      () => { f.parentId = old.parentId; db.folders = old.folders; save(); render(); });
  }
  if (!actions.length) return toast('Aucune destination possible (profondeur max ' + MAX_DEPTH + ' niveaux)');
  actionSheet(`Déplacer « ${f.name} » dans…`, actions);
}

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
// Supprime un ou plusieurs dossiers (avec leurs sous-dossiers et tâches), après confirmation, avec « Annuler »
function deleteFolders(list, after) {
  const ids = new Set();
  list.forEach(f => subtreeIds(f).forEach(id => ids.add(id)));
  if (ids.size >= db.folders.length) return toast('Garde au moins un dossier');
  const n = db.tasks.filter(t => ids.has(t.folderId)).length, s = ids.size - list.length;
  const parts = [];
  if (s) parts.push(plural(s, 'sous-dossier'));
  if (n) parts.push(plural(n, 'tâche'));
  const one = list.length === 1 ? list[0] : null;
  const title = one ? `Supprimer « ${one.name} » ?` : `Supprimer ${list.length} dossiers ?`;
  const text = parts.length ? `${one ? 'Ses' : 'Leurs'} ${parts.join(' et ')} seront aussi supprimés.`
    : one ? 'Le dossier est vide.' : 'Les dossiers sont vides.';
  confirmSheet(title, text, 'Supprimer', () => {
    const before = { folders: db.folders.slice(), tasks: db.tasks.slice() };
    const here = ui.folder;
    db.folders = db.folders.filter(x => !ids.has(x.id));
    db.tasks = db.tasks.filter(t => !ids.has(t.folderId));
    ui.sel.clear();
    save();
    if (after) after();
    // Si on était dans un dossier supprimé, on remonte au premier parent restant
    if (here && here !== 'all' && ids.has(here)) {
      let p = before.folders.find(x => x.id === here);
      while (p && ids.has(p.id)) p = before.folders.find(x => x.id === p.parentId);
      location.hash = hashOf(p ? p.id : null);
    }
    render();
    toast(one ? `Dossier « ${one.name} » supprimé` : `${list.length} dossiers supprimés`, () => {
      db.folders = before.folders; db.tasks = before.tasks; save();
      if (here && location.hash !== '#' + hashOf(here)) location.hash = hashOf(here);
      render();
    });
  });
}
const deleteFolder = f => deleteFolders([f]);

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
addEventListener('hashchange', () => { cameFrom = ui.folder; ui.showDone = false; openRow = null; ui.filter.clear(); ui.addPrio = DEF_PRIO; if (nextView && route() === 'all') applyNextView(); nextView = null; paintAddPrio(); render(); });
paintAddPrio();
render();
save();
// Demande au navigateur de ne pas purger le stockage
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// Mode hors-ligne
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
