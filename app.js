/* ═══════════════════════════════════════════════════════════════════════
   Garden Planner – app.js
   ═══════════════════════════════════════════════════════════════════════ */

const CELL = 60; // px per foot at zoom 1

// ── State ─────────────────────────────────────────────────────────────────
let state = {
  beds: [],
  selectedPlantId: null,
  activeTool: 'place',
  zoom: 1,
  filterCat: 'all',
  searchQ: '',
  bedCounter: 0,
  instCounter: 0,
  selectedInsts: new Set(),
  timelineDate: null,
  plantOverrides: {},  // plantId → { plantSpacing, rowSpacing }
};

// ── Undo Stack ────────────────────────────────────────────────────────────
const undoStack = [];
const UNDO_LIMIT = 50;

function pushUndo() {
  undoStack.push(JSON.stringify({
    beds: state.beds,
    bedCounter: state.bedCounter,
    instCounter: state.instCounter,
    plantOverrides: state.plantOverrides,
  }));
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
}

function undo() {
  if (!undoStack.length) { toast('Nothing to undo'); return; }
  const snap = JSON.parse(undoStack.pop());
  state.beds = snap.beds;
  state.bedCounter = snap.bedCounter;
  state.instCounter = snap.instCounter;
  state.plantOverrides = snap.plantOverrides || {};
  state.selectedInsts.clear();
  migrateBedPositions();
  saveState();
  renderAll();
  buildSidebar();
  toast('↩ Undone');
}

// ── Plant Override Lookup ─────────────────────────────────────────────────
// Returns base plant merged with any global spacing override from state.plantOverrides
function getPlantWithOverrides(id) {
  const base = getPlant(id);
  if (!base) return null;
  const ov = state.plantOverrides[id];
  return ov ? Object.assign({}, base, ov) : base;
}

// ── Drag State ────────────────────────────────────────────────────────────
const drag = {
  active: false,
  type: null,       // 'fill' | 'box' | 'move' | 'group-move' | 'bed'
  bedId: null,
  bedEl: null,
  wrapEl: null,
  sx: 0, sy: 0,
  cx: 0, cy: 0,
  moved: false,
  justMoved: false,
  mouseStartX: 0, mouseStartY: 0,
  instId: null,
  offsetX: 0, offsetY: 0,
  dragEl: null,
  groupStartPositions: null,
};

const bedElMap = new Map();
const $ = id => document.getElementById(id);

// Canvas-level selection rect (persists across renders, lives in #garden-canvas)
let canvasSelRect = null;
function getCanvasSelRect() {
  const canvas = $('garden-canvas');
  if (!canvas) return null;
  if (!canvasSelRect || !document.contains(canvasSelRect)) {
    canvasSelRect = document.createElement('div');
    canvasSelRect.className = 'sel-rect canvas-sel-rect';
    canvasSelRect.style.display = 'none';
    canvas.appendChild(canvasSelRect);
  }
  return canvasSelRect;
}
function hideCanvasSelRect() {
  if (canvasSelRect) canvasSelRect.style.display = 'none';
}

// ── Boot ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  buildSidebar();
  renderAll();
  bindEvents();
});

// ── Persistence ───────────────────────────────────────────────────────────
function saveState() {
  try {
    localStorage.setItem('gp_v2', JSON.stringify({
      beds: state.beds,
      bedCounter: state.bedCounter,
      instCounter: state.instCounter,
      plantOverrides: state.plantOverrides,
    }));
  } catch(e) {}
}

function loadState() {
  try {
    const d = JSON.parse(localStorage.getItem('gp_v2') || localStorage.getItem('gp_state') || 'null');
    if (d) {
      state.beds = d.beds || [];
      state.bedCounter = d.bedCounter || 0;
      state.instCounter = d.instCounter || 0;
      state.plantOverrides = d.plantOverrides || {};
    }
  } catch(e) {}
  migrateBedPositions();
}

function migrateBedPositions() {
  let x = 40, y = 40, rowMaxH = 0;
  state.beds.forEach(bed => {
    if (bed.x == null) {
      bed.x = x;
      bed.y = y;
    }
    const bedH = bed.height * CELL + 60;
    rowMaxH = Math.max(rowMaxH, bedH);
    x += bed.width * CELL + 32;
    if (x > 1800) { x = 40; y += rowMaxH + 40; rowMaxH = 0; }
  });
}

function nextBedPosition() {
  if (!state.beds.length) return { x: 40, y: 40 };
  let maxRight = 40;
  let minY = 40;
  state.beds.forEach(b => {
    const right = (b.x || 40) + b.width * CELL + 32;
    maxRight = Math.max(maxRight, right);
    minY = Math.min(minY, b.y || 40);
  });
  if (maxRight > 1800) {
    let maxBottom = 40;
    state.beds.forEach(b => {
      const bottom = (b.y || 40) + b.height * CELL + 60;
      maxBottom = Math.max(maxBottom, bottom);
    });
    return { x: 40, y: maxBottom + 40 };
  }
  return { x: maxRight, y: minY };
}

// ── Sidebar ───────────────────────────────────────────────────────────────
function buildSidebar() {
  const list = $('plant-list');
  list.innerHTML = '';
  const q = state.searchQ.toLowerCase();
  const plants = PLANTS.filter(p =>
    (state.filterCat === 'all' || p.category === state.filterCat) &&
    (!q || p.name.toLowerCase().includes(q))
  );
  const groups = {};
  plants.forEach(p => { (groups[p.category] = groups[p.category] || []).push(p); });

  Object.entries(groups).forEach(([cat, ps]) => {
    if (state.filterCat === 'all') {
      const catDef = CATEGORIES.find(c => c.id === cat);
      const h = document.createElement('div');
      h.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);padding:10px 4px 4px;font-weight:600;';
      h.textContent = catDef ? `${catDef.icon} ${catDef.label}` : cat;
      list.appendChild(h);
    }
    ps.forEach(p => {
      const sel = state.selectedPlantId === p.id;
      const eff = getPlantWithOverrides(p.id);
      const hasOv = !!state.plantOverrides[p.id];
      const card = document.createElement('div');
      card.className = 'plant-card' + (sel ? ' selected' : '');
      card.dataset.id = p.id;
      card.innerHTML = `
        <div class="plant-icon" style="background:${p.color}22;color:${p.color}">${p.emoji}</div>
        <div class="plant-info">
          <div class="plant-name">${p.name}</div>
          <div class="plant-meta">${eff.plantSpacing}" × ${eff.rowSpacing}"${hasOv ? ' <span class="ov-tag">custom</span>' : ''}</div>
        </div>
        <div class="plant-card-right">
          <span class="plant-spacing-badge">${eff.plantSpacing}"</span>
          <button class="plant-edit-btn" title="Edit default spacing for all ${p.name}">⚙</button>
        </div>
      `;
      card.addEventListener('click', () => selectPlant(p.id));
      const editBtn = card.querySelector('.plant-edit-btn');
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showPlantOverrideModal(p.id);
      });
      list.appendChild(card);
    });
  });

  if (!plants.length) {
    list.innerHTML = '<div style="color:var(--text-muted);padding:20px;text-align:center;font-size:13px;">No plants found</div>';
  }
}

function selectPlant(id) {
  state.selectedPlantId = state.selectedPlantId === id ? null : id;
  if (state.selectedPlantId && state.activeTool !== 'place') setTool('place');
  buildSidebar();
  updateInfoPanel();
}

// ── Plant Override Modal (sidebar) ────────────────────────────────────────
function showPlantOverrideModal(plantId) {
  const base = getPlant(plantId);
  if (!base) return;
  const ov = state.plantOverrides[plantId];
  const curPS = ov ? ov.plantSpacing : base.plantSpacing;
  const curRS = ov ? ov.rowSpacing : base.rowSpacing;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal">
      <h2>${base.emoji} ${base.name} Spacing</h2>
      <p class="sub">Override default spacing for all ${base.name} plants in every bed. Individual instances can still have their own custom spacing.</p>
      <div class="dim-row">
        <div class="form-row">
          <label>Between plants ↕ (in)</label>
          <input id="po-plant" type="number" value="${curPS}" min="1" max="120" step="0.5" />
          <div class="form-hint">Default: ${base.plantSpacing}"</div>
        </div>
        <div class="form-row">
          <label>Between rows ↔ (in)</label>
          <input id="po-row" type="number" value="${curRS}" min="1" max="120" step="0.5" />
          <div class="form-hint">Default: ${base.rowSpacing}"</div>
        </div>
      </div>
      <div class="modal-actions">
        ${ov ? '<button class="btn btn-ghost" id="po-reset">↩ Reset to default</button>' : ''}
        <button class="btn btn-ghost" id="po-cancel">Cancel</button>
        <button class="btn btn-primary" id="po-ok">Apply to all</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  $('po-cancel').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });

  if (ov) {
    $('po-reset').addEventListener('click', () => {
      pushUndo();
      delete state.plantOverrides[plantId];
      saveState();
      backdrop.remove();
      renderAll();
      buildSidebar();
      toast(`↩ ${base.name} spacing reset to default`);
    });
  }

  function applyOverride() {
    const ps = parseFloat($('po-plant').value) || base.plantSpacing;
    const rs = parseFloat($('po-row').value)   || base.rowSpacing;
    pushUndo();
    state.plantOverrides[plantId] = { plantSpacing: ps, rowSpacing: rs };
    saveState();
    backdrop.remove();
    renderAll();
    buildSidebar();
    toast(`${base.emoji} ${base.name}: ${ps}" × ${rs}" (all instances)`);
  }

  $('po-ok').addEventListener('click', applyOverride);
  backdrop.addEventListener('keydown', e => {
    if (e.key === 'Enter') applyOverride();
    if (e.key === 'Escape') backdrop.remove();
  });
}

// ── Info Panel ────────────────────────────────────────────────────────────
function updateInfoPanel() {
  const el = $('info-content');
  const p = state.selectedPlantId ? getPlantWithOverrides(state.selectedPlantId) : null;
  if (!p) {
    el.innerHTML = '<p class="info-empty">Select a plant from the library, then <strong>click</strong> to place one or <strong>drag</strong> to fill an area.</p>';
    return;
  }
  const sqFt = ((p.plantSpacing / 12) * (p.rowSpacing / 12)).toFixed(2);
  const hasOv = !!state.plantOverrides[p.id];
  el.innerHTML = `
    <div class="info-plant-header">
      <div class="info-plant-icon" style="background:${p.color}22;color:${p.color}">${p.emoji}</div>
      <div><div class="info-plant-name">${p.name}</div><div class="info-plant-cat">${p.category}${hasOv ? ' · custom spacing' : ''}</div></div>
    </div>
    <div class="info-stat"><span class="info-stat-label">Between plants ↕</span><span class="info-stat-value">${p.plantSpacing}"</span></div>
    <div class="info-stat"><span class="info-stat-label">Between rows ↔</span><span class="info-stat-value">${p.rowSpacing}"</span></div>
    <div class="info-stat"><span class="info-stat-label">Area per plant</span><span class="info-stat-value">${sqFt} sq ft</span></div>
    <div class="info-stat"><span class="info-stat-label">Days to harvest</span><span class="info-stat-value">${p.daysToHarvest}d</span></div>
    <div class="info-tip"><strong>Tip:</strong> ${p.tip}</div>
  `;
}

// ── Harvest Panel ─────────────────────────────────────────────────────────
let activeTab = 'info';

function computeHarvest() {
  const counts = {};
  state.beds.forEach(bed => {
    bed.plants.forEach(inst => {
      counts[inst.plantId] = (counts[inst.plantId] || 0) + 1;
    });
  });
  return Object.entries(counts).map(([plantId, instances]) => {
    const plant = getPlant(plantId);
    if (!plant) return null;
    const { vegetables, weightG } = harvestEntry(plant, instances);
    return { plant, instances, vegetables, weightG };
  }).filter(Boolean).sort((a, b) => b.weightG - a.weightG);
}

function renderHarvestPanel() {
  const el = $('harvest-content');
  const items = computeHarvest();
  if (!items.length) {
    el.innerHTML = '<p class="info-empty">No plants placed yet.</p>';
    return;
  }
  const totalWeightG = items.reduce((s, i) => s + i.weightG, 0);
  const maxWeightG   = Math.max(...items.map(i => i.weightG));
  const fmtWeight = g => g >= 1000 ? (g / 1000).toFixed(1) + ' kg' : g + ' g';

  let html = '<div class="harvest-list">';
  items.forEach(item => {
    const pct = Math.round((item.weightG / maxWeightG) * 100);
    const multiBadge = item.plant.yieldMultiplier > 1
      ? `<span class="multi-badge">×${item.plant.yieldMultiplier}</span>` : '';
    html += `
      <div class="harvest-item">
        <div class="harvest-row">
          <span class="h-emoji">${item.plant.emoji}</span>
          <span class="h-name">${item.plant.name}${multiBadge}</span>
          <span class="h-weight">${fmtWeight(item.weightG)}</span>
        </div>
        <div class="harvest-row harvest-sub">
          <span class="h-count">${item.instances} plant${item.instances > 1 ? 's' : ''}${item.plant.yieldMultiplier > 1 ? ` → ${item.vegetables} harvested` : ''}</span>
          <div class="h-bar-wrap"><div class="h-bar" style="width:${pct}%;background:${item.plant.color}88"></div></div>
        </div>
      </div>`;
  });
  html += `</div>
    <div class="harvest-total">
      <span>Total estimated yield</span>
      <span class="h-total-weight">${fmtWeight(totalWeightG)}</span>
    </div>`;
  el.innerHTML = html;
}

function switchTab(tab) {
  activeTab = tab;
  $('tab-info').classList.toggle('active', tab === 'info');
  $('tab-harvest').classList.toggle('active', tab === 'harvest');
  $('info-content').classList.toggle('hidden', tab !== 'info');
  $('harvest-content').classList.toggle('hidden', tab !== 'harvest');
  $('legend').classList.toggle('hidden', tab !== 'info');
  if (tab === 'harvest') renderHarvestPanel();
}

// ── Timeline Visibility ───────────────────────────────────────────────────
function isPlantVisible(inst, plant) {
  if (!state.timelineDate) return true;
  if (!inst.plantedDate) return true;
  const planted = new Date(inst.plantedDate);
  const harvestEnd = new Date(planted);
  harvestEnd.setDate(harvestEnd.getDate() + (plant.daysToHarvest || 90));
  return state.timelineDate <= harvestEnd;
}

// ── Full Re-render ─────────────────────────────────────────────────────────
function renderAll() {
  hideCtxMenu();
  bedElMap.clear();
  const canvas = $('garden-canvas');
  canvas.querySelectorAll('.bed-wrapper').forEach(el => el.remove());

  $('empty-state').classList.toggle('hidden', state.beds.length > 0);
  state.beds.forEach(bed => canvas.appendChild(buildBedEl(bed)));

  canvas.style.transform = `scale(${state.zoom})`;
  canvas.style.transformOrigin = '0 0';

  updateToolbar();
  updateSelectionBar();
  if (activeTab === 'harvest') renderHarvestPanel();
}

// ── Build Bed Element ──────────────────────────────────────────────────────
function buildBedEl(bed) {
  const w = bed.width  * CELL;
  const h = bed.height * CELL;

  const wrapper = document.createElement('div');
  wrapper.className = 'bed-wrapper';
  wrapper.dataset.bedId = bed.id;
  wrapper.style.left = (bed.x || 40) + 'px';
  wrapper.style.top  = (bed.y || 40) + 'px';

  // Label bar
  const labelBar = document.createElement('div');
  labelBar.className = 'bed-label-bar';
  labelBar.style.width = w + 'px';
  const wIn = Math.round(bed.width * 12);
  const hIn = Math.round(bed.height * 12);
  labelBar.innerHTML = `
    <div class="bed-label-row1">
      <div class="bed-drag-handle" title="Drag to reposition">⠿</div>
      <div class="bed-name">${escHtml(bed.name)}</div>
    </div>
    <div class="bed-actions">
      <button class="bed-action-btn" title="Rotate bed 90°" data-action="rotate" data-bed="${bed.id}">🔄</button>
      <button class="bed-action-btn" title="Rename" data-action="rename" data-bed="${bed.id}">✏️</button>
      <button class="bed-action-btn danger" title="Clear plants" data-action="clear" data-bed="${bed.id}">🧹</button>
      <button class="bed-action-btn danger" title="Delete bed" data-action="delete" data-bed="${bed.id}">🗑️</button>
    </div>
    <div class="bed-dims">${bed.width}′ × ${bed.height}′ (${wIn}" × ${hIn}")</div>
  `;

  // Bed drag — mousedown on label bar (not on action buttons)
  labelBar.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.bed-actions')) return;
    e.preventDefault();
    e.stopPropagation(); // prevent canvas-wrap from starting a box-select
    const wrapRect = wrapper.getBoundingClientRect();
    drag.active      = true;
    drag.type        = 'bed';
    drag.bedId       = bed.id;
    drag.wrapEl      = wrapper;
    drag.moved       = false;
    drag.justMoved   = false;
    drag.mouseStartX = e.clientX;
    drag.mouseStartY = e.clientY;
    drag.offsetX     = (e.clientX - wrapRect.left) / state.zoom;
    drag.offsetY     = (e.clientY - wrapRect.top)  / state.zoom;
  });

  wrapper.appendChild(labelBar);

  // Bed surface
  const bedEl = document.createElement('div');
  bedEl.className = 'bed';
  bedEl.dataset.bedId = bed.id;
  bedEl.style.width  = w + 'px';
  bedEl.style.height = h + 'px';
  bedEl.style.setProperty('--cell', CELL + 'px');

  if (state.activeTool === 'erase') bedEl.classList.add('erase-mode');
  else if (state.activeTool === 'select') bedEl.classList.add('select-mode');

  const grid = document.createElement('div');
  grid.className = 'bed-grid';
  bedEl.appendChild(grid);

  const rh = document.createElement('div');
  rh.className = 'bed-ruler-h';
  for (let i = 0; i < bed.width; i++) {
    const t = document.createElement('div');
    t.className = 'ruler-cell';
    t.style.width = CELL + 'px';
    t.textContent = (i + 1) + '′';
    rh.appendChild(t);
  }
  bedEl.appendChild(rh);

  const rv = document.createElement('div');
  rv.className = 'bed-ruler-v';
  for (let i = 0; i < bed.height; i++) {
    const t = document.createElement('div');
    t.className = 'ruler-cell';
    t.style.height = CELL + 'px';
    t.textContent = (i + 1) + '′';
    rv.appendChild(t);
  }
  bedEl.appendChild(rv);

  bed.plants.forEach(inst => {
    const plant = getPlantWithOverrides(inst.plantId);
    if (!plant) return;
    const el = buildInstEl(inst, plant, bed);
    if (el) bedEl.appendChild(el);
  });

  const overlay = document.createElement('div');
  overlay.className = 'bed-overlay';
  bedEl.appendChild(overlay);

  bedEl.addEventListener('mousedown', (e) => onBedMousedown(e, bed, bedEl));
  bedEl.addEventListener('contextmenu', (e) => onBedRightClick(e, bed));

  wrapper.appendChild(bedEl);
  bedElMap.set(bed.id, bedEl);
  return wrapper;
}

// ── Bed Rotation ──────────────────────────────────────────────────────────
// Rotates 90° CW: new_x = old_y, new_y = old_width - old_x
// New dimensions: width ↔ height swap
function rotateBed(bedId) {
  pushUndo();
  const bed = getBed(bedId);
  if (!bed) return;
  const W = bed.width;
  bed.plants.forEach(inst => {
    const nx = inst.y;
    const ny = W - inst.x;
    inst.x = nx;
    inst.y = ny;
  });
  const tmp = bed.width;
  bed.width = bed.height;
  bed.height = tmp;
  saveState();
  renderAll();
  toast('🔄 Bed rotated 90°');
}

// ── Build Plant Instance Element ───────────────────────────────────────────
function buildInstEl(inst, plant, bed, preview = false) {
  if (!preview && !isPlantVisible(inst, plant)) return null;

  const { pw, ph } = instFootprint(inst, plant);
  const wPx = Math.max(16, pw * CELL);
  const hPx = Math.max(16, ph * CELL);
  const leftPx = inst.x * CELL - wPx / 2;
  const topPx  = inst.y * CELL - hPx / 2;

  const oob = isOutOfBounds(inst, plant, bed);
  const selKey = `${bed.id}:${inst.id}`;
  const selected = !preview && state.selectedInsts.has(selKey);

  const el = document.createElement('div');
  el.className = ['plant-inst', oob ? 'oob' : '', selected ? 'multi-sel' : '', preview ? 'preview' : ''].filter(Boolean).join(' ');
  el.dataset.instId = inst.id;
  el.dataset.bedId  = bed.id;
  el.style.cssText = `
    left:${leftPx}px; top:${topPx}px;
    width:${wPx}px; height:${hPx}px;
    ${oob ? '' : `background:${plant.color}30; border-color:${plant.color}88;`}
  `;

  const emojiSize = Math.max(10, Math.min(wPx, hPx) * 0.55);
  let inner = `<span style="font-size:${emojiSize}px;line-height:1;pointer-events:none">${plant.emoji}</span>
    <span class="inst-label">${plant.name}</span>`;
  if (!preview && inst.plantedDate)  inner += `<span class="inst-date-dot" title="Planted: ${inst.plantedDate}"></span>`;
  if (!preview && inst.customSpacing) inner += `<span class="inst-custom-dot" title="Custom spacing"></span>`;
  el.innerHTML = inner;

  if (!preview) {
    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const bedElClosest = e.target.closest('.bed');
      if (!bedElClosest) return;
      e.stopPropagation();
      e.preventDefault();

      const pos = bedPos(e, bedElClosest);
      const isSelected = state.selectedInsts.has(selKey);
      const isGroupMove = state.activeTool === 'select' && isSelected && state.selectedInsts.size > 1;

      drag.active      = true;
      drag.bedId       = bed.id;
      drag.bedEl       = bedElClosest;
      drag.sx          = pos.x;
      drag.sy          = pos.y;
      drag.cx          = pos.x;
      drag.cy          = pos.y;
      drag.moved       = false;
      drag.justMoved   = false;
      drag.mouseStartX = e.clientX;
      drag.mouseStartY = e.clientY;

      if (isGroupMove) {
        drag.type = 'group-move';
        drag.groupStartPositions = new Map();
        state.selectedInsts.forEach(key => {
          const [bId, iId] = key.split(':');
          const b = getBed(parseInt(bId));
          const i = b && b.plants.find(p => p.id === parseInt(iId));
          if (i) drag.groupStartPositions.set(key, { x: i.x, y: i.y });
        });
      } else {
        drag.type    = 'move';
        drag.instId  = inst.id;
        drag.offsetX = pos.x - inst.x;
        drag.offsetY = pos.y - inst.y;
        drag.dragEl  = el;
      }
    });

    el.addEventListener('click', (e) => {
      if (drag.justMoved) { drag.justMoved = false; return; }
      e.stopPropagation();
      onInstClick(e, inst, bed);
    });

    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showCtxMenu(e, inst.id, bed.id);
    });
  }
  return el;
}

function isOutOfBounds(inst, plant, bed) {
  // Centre is outside the bed boundary
  if (inst.x < 0 || inst.x > bed.width || inst.y < 0 || inst.y > bed.height) return true;

  // Centre sits inside another plant's footprint (overlap)
  return bed.plants.some(other => {
    if (other.id === inst.id) return false;
    const op = getPlantWithOverrides(other.plantId);
    if (!op) return false;
    const { pw: opw, ph: oph } = instFootprint(other, op);
    return inst.x >= (other.x - opw / 2) && inst.x <= (other.x + opw / 2) &&
           inst.y >= (other.y - oph / 2) && inst.y <= (other.y + oph / 2);
  });
}

function onInstClick(e, inst, bed) {
  if (state.activeTool === 'erase') {
    removePlants(bed.id, [inst.id]);
    return;
  }
  if (state.activeTool === 'select') {
    const key = `${bed.id}:${inst.id}`;
    if (e.shiftKey) {
      state.selectedInsts.has(key) ? state.selectedInsts.delete(key) : state.selectedInsts.add(key);
    } else {
      state.selectedInsts.clear();
      state.selectedInsts.add(key);
    }
    updateSelectionHighlights();
  }
}

// ── Grid Snap ─────────────────────────────────────────────────────────────
function snapToGrid(xFt, yFt, plant) {
  const { pw, ph } = plantFootprint(plant);
  const col = Math.round((xFt - pw / 2) / pw);
  const row = Math.round((yFt - ph / 2) / ph);
  return { x: col * pw + pw / 2, y: row * ph + ph / 2 };
}

// ── Fill Placements ────────────────────────────────────────────────────────
function computeFill(plant, x1, y1, x2, y2, existingPlants) {
  const { pw, ph } = plantFootprint(plant);
  const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);

  const colStart = Math.floor(minX / pw);
  const colEnd   = Math.ceil(maxX  / pw);
  const rowStart = Math.floor(minY / ph);
  const rowEnd   = Math.ceil(maxY  / ph);

  const placements = [];
  for (let row = rowStart; row < rowEnd; row++) {
    for (let col = colStart; col < colEnd; col++) {
      const cx = col * pw + pw / 2;
      const cy = row * ph + ph / 2;
      if (cx < minX || cx > maxX || cy < minY || cy > maxY) continue;
      if (wouldOverlap(existingPlants, plant, cx, cy)) continue;
      placements.push({ x: cx, y: cy });
    }
  }
  return placements;
}

function wouldOverlap(existing, newPlant, cx, cy) {
  const { pw: npw, ph: nph } = plantFootprint(newPlant);
  return existing.some(inst => {
    const ep = getPlantWithOverrides(inst.plantId);
    if (!ep) return false;
    const { pw: epw, ph: eph } = instFootprint(inst, ep);
    return Math.abs(inst.x - cx) < (npw + epw) / 2 &&
           Math.abs(inst.y - cy) < (nph + eph) / 2;
  });
}

// ── Mouse Event Handlers ───────────────────────────────────────────────────
function onBedMousedown(e, bed, bedEl) {
  if (e.button !== 0) return;
  // Select mode: handled at canvas level — let event bubble up
  if (state.activeTool === 'select') return;

  if (state.activeTool === 'place' && state.selectedPlantId) {
    const pos = bedPos(e, bedEl);
    drag.active      = true;
    drag.type        = 'fill';
    drag.bedId       = bed.id;
    drag.bedEl       = bedEl;
    drag.sx = drag.cx = pos.x;
    drag.sy = drag.cy = pos.y;
    drag.moved       = false;
    drag.mouseStartX = e.clientX;
    drag.mouseStartY = e.clientY;
    e.preventDefault();
    e.stopPropagation(); // don't bubble to canvas-wrap
  }
}

// Update selection highlights without re-rendering the DOM
function updateSelectionHighlights() {
  document.querySelectorAll('.plant-inst').forEach(el => {
    const key = `${el.dataset.bedId}:${el.dataset.instId}`;
    el.classList.toggle('multi-sel', state.selectedInsts.has(key));
  });
  updateSelectionBar();
}

document.addEventListener('mousemove', (e) => {
  if (!drag.active) return;

  if (!drag.moved) {
    const dx = e.clientX - drag.mouseStartX;
    const dy = e.clientY - drag.mouseStartY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
  }

  if (drag.type === 'bed') {
    if (!drag.moved) return;
    const canvasRect = $('garden-canvas').getBoundingClientRect();
    drag.cx = Math.max(0, (e.clientX - canvasRect.left) / state.zoom - drag.offsetX);
    drag.cy = Math.max(0, (e.clientY - canvasRect.top)  / state.zoom - drag.offsetY);
    drag.wrapEl.style.left = drag.cx + 'px';
    drag.wrapEl.style.top  = drag.cy + 'px';
    return;
  }

  if (drag.type === 'canvas-box') {
    const canvasRect = $('garden-canvas').getBoundingClientRect();
    drag.cx = (e.clientX - canvasRect.left) / state.zoom;
    drag.cy = (e.clientY - canvasRect.top)  / state.zoom;
    if (drag.moved) {
      const r = getCanvasSelRect();
      if (r) {
        const minX = Math.min(drag.sx, drag.cx);
        const minY = Math.min(drag.sy, drag.cy);
        const w = Math.abs(drag.cx - drag.sx);
        const h = Math.abs(drag.cy - drag.sy);
        Object.assign(r.style, {
          display: 'block',
          left: minX + 'px', top: minY + 'px',
          width: w + 'px',   height: h + 'px',
        });
      }
    }
    return;
  }

  if (!drag.bedEl || !drag.bedEl.isConnected) return;
  const pos = bedPos(e, drag.bedEl);

  if (drag.type === 'move') {
    drag.cx = pos.x - drag.offsetX;
    drag.cy = pos.y - drag.offsetY;
    if (drag.moved && drag.dragEl) drag.dragEl.style.opacity = '0.25';
  } else if (drag.type === 'group-move') {
    const dx = pos.x - drag.sx;
    const dy = pos.y - drag.sy;
    drag.cx = pos.x;
    drag.cy = pos.y;
    if (drag.moved) {
      state.selectedInsts.forEach(key => {
        const startPos = drag.groupStartPositions && drag.groupStartPositions.get(key);
        if (!startPos) return;
        const [bId, iId] = key.split(':');
        const b = getBed(parseInt(bId));
        const inst = b && b.plants.find(p => p.id === parseInt(iId));
        if (!inst) return;
        const plant = getPlantWithOverrides(inst.plantId);
        if (!plant) return;
        const { pw, ph } = instFootprint(inst, plant);
        const wPx = Math.max(16, pw * CELL);
        const hPx = Math.max(16, ph * CELL);
        const instEl = document.querySelector(`.plant-inst[data-inst-id="${iId}"]`);
        if (instEl) {
          instEl.style.left = ((startPos.x + dx) * CELL - wPx / 2) + 'px';
          instEl.style.top  = ((startPos.y + dy) * CELL - hPx / 2) + 'px';
          instEl.style.opacity = '0.7';
        }
      });
    }
  } else {
    drag.cx = pos.x;
    drag.cy = pos.y;
  }

  if (drag.moved) updateOverlay();
});

document.addEventListener('mouseup', (e) => {
  if (!drag.active) return;
  drag.active = false;

  if (drag.type === 'bed') {
    if (drag.moved) {
      const bed = getBed(drag.bedId);
      if (bed) { bed.x = Math.round(drag.cx); bed.y = Math.round(drag.cy); saveState(); }
    }
    return;
  }

  if (drag.type === 'canvas-box') {
    hideCanvasSelRect();
    if (drag.moved) {
      commitCanvasBoxSelect();
    } else {
      updateSelectionHighlights();
    }
    return;
  }

  if (drag.type === 'fill') {
    if (drag.moved) {
      commitFill();
    } else {
      const plant = getPlantWithOverrides(state.selectedPlantId);
      if (plant) {
        const bed = getBed(drag.bedId);
        const snapped = snapToGrid(drag.sx, drag.sy, plant);
        if (!wouldOverlap(bed.plants, plant, snapped.x, snapped.y)) {
          placePlants(drag.bedId, [{ plantId: state.selectedPlantId, x: snapped.x, y: snapped.y }]);
        }
      }
    }
  } else if (drag.type === 'box') {
    if (drag.moved) {
      commitBoxSelect();
    } else {
      updateSelectionHighlights();
    }
  } else if (drag.type === 'move') {
    if (drag.dragEl) drag.dragEl.style.opacity = '';
    if (drag.moved) {
      pushUndo();
      const bed = getBed(drag.bedId);
      const inst = bed && bed.plants.find(p => p.id === drag.instId);
      if (inst) { inst.x = drag.cx; inst.y = drag.cy; saveState(); drag.justMoved = true; }
      renderAll();
    }
  } else if (drag.type === 'group-move') {
    if (drag.moved) {
      pushUndo();
      const dx = drag.cx - drag.sx;
      const dy = drag.cy - drag.sy;
      state.selectedInsts.forEach(key => {
        const startPos = drag.groupStartPositions && drag.groupStartPositions.get(key);
        if (!startPos) return;
        const [bId, iId] = key.split(':');
        const b = getBed(parseInt(bId));
        const inst = b && b.plants.find(p => p.id === parseInt(iId));
        if (inst) { inst.x = startPos.x + dx; inst.y = startPos.y + dy; }
      });
      saveState();
      drag.justMoved = true;
      renderAll();
    }
  }

  clearOverlay(drag.bedEl);
});

function updateOverlay() {
  const bedEl = drag.bedEl;
  if (!bedEl || !bedEl.isConnected) return;
  const overlay = bedEl.querySelector('.bed-overlay');
  if (!overlay) return;
  overlay.innerHTML = '';

  if (drag.type === 'fill') {
    const plant = getPlantWithOverrides(state.selectedPlantId);
    const bed   = getBed(drag.bedId);
    if (!plant || !bed) return;
    const placements = computeFill(plant, drag.sx, drag.sy, drag.cx, drag.cy, bed.plants);
    placements.forEach(pos => {
      const ghost = { id: 0, plantId: plant.id, x: pos.x, y: pos.y };
      overlay.appendChild(buildInstEl(ghost, plant, bed, true));
    });
  } else if (drag.type === 'move') {
    const bed  = getBed(drag.bedId);
    const orig = bed && bed.plants.find(p => p.id === drag.instId);
    if (!orig) return;
    const plant = getPlantWithOverrides(orig.plantId);
    if (!plant) return;
    const ghost = { id: 0, plantId: orig.plantId, x: drag.cx, y: drag.cy };
    overlay.appendChild(buildInstEl(ghost, plant, bed, true));
  } else if (drag.type === 'box') {
    const minX = Math.min(drag.sx, drag.cx) * CELL;
    const minY = Math.min(drag.sy, drag.cy) * CELL;
    const w    = Math.abs(drag.cx - drag.sx) * CELL;
    const h    = Math.abs(drag.cy - drag.sy) * CELL;
    if (w < 2 && h < 2) return; // too small, skip drawing
    const rect = document.createElement('div');
    rect.className = 'sel-rect';
    rect.style.cssText = `left:${minX}px;top:${minY}px;width:${w}px;height:${h}px`;
    overlay.appendChild(rect);
  }
}

function clearOverlay(bedEl) {
  if (!bedEl) return;
  const o = bedEl.querySelector('.bed-overlay');
  if (o) o.innerHTML = '';
}

function commitFill() {
  const plant = getPlantWithOverrides(state.selectedPlantId);
  const bed   = getBed(drag.bedId);
  if (!plant || !bed) return;
  const placements = computeFill(plant, drag.sx, drag.sy, drag.cx, drag.cy, bed.plants);
  if (placements.length) {
    placePlants(drag.bedId, placements.map(p => ({ plantId: plant.id, x: p.x, y: p.y })));
    toast(`🌱 Placed ${placements.length} ${plant.name}`);
  }
}

// Selection by footprint intersection (not just center point)
function commitBoxSelect() {
  const bed = getBed(drag.bedId);
  if (!bed) return;
  const minX = Math.min(drag.sx, drag.cx);
  const maxX = Math.max(drag.sx, drag.cx);
  const minY = Math.min(drag.sy, drag.cy);
  const maxY = Math.max(drag.sy, drag.cy);

  bed.plants.forEach(inst => {
    const plant = getPlantWithOverrides(inst.plantId);
    if (!plant) return;
    const { pw, ph } = instFootprint(inst, plant);
    // Select if plant footprint intersects selection rect
    if ((inst.x + pw / 2) >= minX && (inst.x - pw / 2) <= maxX &&
        (inst.y + ph / 2) >= minY && (inst.y - ph / 2) <= maxY) {
      state.selectedInsts.add(`${bed.id}:${inst.id}`);
    }
  });
  renderAll();
}

// Canvas-level box select: checks all plants across all beds using canvas coords
function commitCanvasBoxSelect() {
  const minX = Math.min(drag.sx, drag.cx);
  const maxX = Math.max(drag.sx, drag.cx);
  const minY = Math.min(drag.sy, drag.cy);
  const maxY = Math.max(drag.sy, drag.cy);

  const canvasRect = $('garden-canvas').getBoundingClientRect();

  state.beds.forEach(bed => {
    const bedEl = bedElMap.get(bed.id);
    if (!bedEl) return;
    // Bed surface origin in canvas-local px
    const bedRect = bedEl.getBoundingClientRect();
    const bedOriginX = (bedRect.left - canvasRect.left) / state.zoom;
    const bedOriginY = (bedRect.top  - canvasRect.top)  / state.zoom;

    bed.plants.forEach(inst => {
      const plant = getPlantWithOverrides(inst.plantId);
      if (!plant) return;
      const { pw, ph } = instFootprint(inst, plant);
      const cx = bedOriginX + inst.x * CELL;
      const cy = bedOriginY + inst.y * CELL;
      const hw = pw * CELL / 2, hh = ph * CELL / 2;
      if ((cx + hw) >= minX && (cx - hw) <= maxX &&
          (cy + hh) >= minY && (cy - hh) <= maxY) {
        state.selectedInsts.add(`${bed.id}:${inst.id}`);
      }
    });
  });
  renderAll();
}

// ── Plant Placement / Removal ──────────────────────────────────────────────
function placePlants(bedId, items) {
  pushUndo();
  const bed = getBed(bedId);
  if (!bed) return;
  items.forEach(item => {
    bed.plants.push({ id: ++state.instCounter, plantId: item.plantId, x: item.x, y: item.y });
  });
  saveState();
  renderAll();
}

function removePlants(bedId, instIds) {
  pushUndo();
  const bed = getBed(bedId);
  if (!bed) return;
  const idSet = new Set(instIds.map(String));
  const removed = bed.plants.filter(p => idSet.has(String(p.id)));
  bed.plants = bed.plants.filter(p => !idSet.has(String(p.id)));
  removed.forEach(p => state.selectedInsts.delete(`${bedId}:${p.id}`));
  saveState();
  renderAll();
}

function removeSelectedPlants() {
  const byBed = {};
  state.selectedInsts.forEach(key => {
    const [bedId, instId] = key.split(':');
    (byBed[bedId] = byBed[bedId] || []).push(parseInt(instId));
  });
  // Single pushUndo before all removals
  pushUndo();
  Object.entries(byBed).forEach(([bedId, ids]) => {
    const bed = getBed(parseInt(bedId));
    if (!bed) return;
    const idSet = new Set(ids.map(String));
    bed.plants.filter(p => idSet.has(String(p.id))).forEach(p => state.selectedInsts.delete(`${bedId}:${p.id}`));
    bed.plants = bed.plants.filter(p => !idSet.has(String(p.id)));
  });
  saveState();
  renderAll();
  toast('🗑️ Deleted selected plants');
}

function clearBed(bedId) {
  const bed = getBed(bedId);
  if (!bed || !confirm(`Clear all plants from "${bed.name}"?`)) return;
  pushUndo();
  bed.plants = [];
  state.selectedInsts.forEach(key => { if (key.startsWith(bedId + ':')) state.selectedInsts.delete(key); });
  saveState();
  renderAll();
}

function deleteBed(bedId) {
  const bed = getBed(bedId);
  if (!bed || !confirm(`Delete bed "${bed.name}"? This cannot be undone.`)) return;
  pushUndo();
  state.beds = state.beds.filter(b => b.id !== bedId);
  state.selectedInsts.forEach(key => { if (key.startsWith(bedId + ':')) state.selectedInsts.delete(key); });
  saveState();
  renderAll();
}

function renameBed(bedId) {
  const bed = getBed(bedId);
  if (!bed) return;
  const name = prompt('Bed name:', bed.name);
  if (name && name.trim()) {
    pushUndo();
    bed.name = name.trim();
    saveState();
    renderAll();
  }
}

// ── Add Bed Modal ──────────────────────────────────────────────────────────
function showAddBedModal() {
  let unitMode = 'ft';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" id="bed-modal">
      <h2>🌿 New Garden Bed</h2>
      <p class="sub">Set the name and dimensions of your bed.</p>
      <div class="form-row">
        <label>Bed Name</label>
        <input id="m-name" type="text" value="Bed ${state.bedCounter + 1}" />
      </div>
      <div class="unit-toggle-row">
        <span style="font-size:12px;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:.05em">Measure in</span>
        <div class="unit-toggle">
          <button class="unit-btn active" id="u-ft">Feet</button>
          <button class="unit-btn" id="u-in">Inches</button>
        </div>
      </div>
      <div class="dim-row">
        <div class="form-row">
          <label id="lbl-w">Width (feet)</label>
          <input id="m-w" type="number" value="4" min="1" />
        </div>
        <div class="form-row">
          <label id="lbl-h">Length (feet)</label>
          <input id="m-h" type="number" value="8" min="1" />
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="m-cancel">Cancel</button>
        <button class="btn btn-primary" id="m-confirm">Create Bed</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const wInput = $('m-w'), hInput = $('m-h');
  $('m-name').focus();

  function switchUnit(unit) {
    if (unit === unitMode) return;
    const prevW = parseFloat(wInput.value) || 0;
    const prevH = parseFloat(hInput.value) || 0;
    if (unit === 'in') {
      wInput.value = Math.round(prevW * 12);
      hInput.value = Math.round(prevH * 12);
      $('lbl-w').textContent = 'Width (inches)';
      $('lbl-h').textContent = 'Length (inches)';
      wInput.min = '12'; hInput.min = '12';
    } else {
      wInput.value = +(prevW / 12).toFixed(2);
      hInput.value = +(prevH / 12).toFixed(2);
      $('lbl-w').textContent = 'Width (feet)';
      $('lbl-h').textContent = 'Length (feet)';
      wInput.min = '1'; hInput.min = '1';
    }
    unitMode = unit;
    $('u-ft').classList.toggle('active', unit === 'ft');
    $('u-in').classList.toggle('active', unit === 'in');
  }

  $('u-ft').addEventListener('click', () => switchUnit('ft'));
  $('u-in').addEventListener('click', () => switchUnit('in'));
  $('m-cancel').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });

  function confirmCreate() {
    const name = $('m-name').value.trim() || `Bed ${state.bedCounter + 1}`;
    let w = parseFloat(wInput.value) || (unitMode === 'ft' ? 4 : 48);
    let h = parseFloat(hInput.value) || (unitMode === 'ft' ? 8 : 96);
    if (unitMode === 'in') { w = w / 12; h = h / 12; }
    w = Math.min(50, Math.max(0.5, Math.round(w * 4) / 4));
    h = Math.min(50, Math.max(0.5, Math.round(h * 4) / 4));
    pushUndo();
    const pos = nextBedPosition();
    state.beds.push({ id: ++state.bedCounter, name, width: w, height: h, plants: [], x: pos.x, y: pos.y });
    saveState();
    backdrop.remove();
    renderAll();
    const wIn = Math.round(w * 12), hIn = Math.round(h * 12);
    toast(`🌿 "${name}" — ${w}′ × ${h}′`);
  }

  $('m-confirm').addEventListener('click', confirmCreate);
  backdrop.addEventListener('keydown', e => {
    if (e.key === 'Enter') confirmCreate();
    if (e.key === 'Escape') backdrop.remove();
  });
}

// ── Context Menu ──────────────────────────────────────────────────────────
function onBedRightClick(e, bed) {
  e.preventDefault();
  const instEl = e.target.closest('.plant-inst');
  if (instEl) showCtxMenu(e, instEl.dataset.instId, bed.id);
}

function showCtxMenu(e, instId, bedId) {
  const menu = $('ctx-menu');
  menu.innerHTML = `
    <div class="ctx-item" id="ctx-spacing">📐 Edit spacing</div>
    <div class="ctx-item" id="ctx-date">📅 Set planting date</div>
    <div class="ctx-item danger" id="ctx-delete">🗑️ Remove plant</div>
  `;
  menu.style.left = e.clientX + 'px';
  menu.style.top  = e.clientY + 'px';
  menu.classList.add('visible');

  $('ctx-spacing').addEventListener('click', () => { hideCtxMenu(); showSpacingModal(parseInt(instId), parseInt(bedId)); });
  $('ctx-date').addEventListener('click',    () => { hideCtxMenu(); showDateModal(parseInt(instId), parseInt(bedId)); });
  $('ctx-delete').addEventListener('click',  () => { removePlants(parseInt(bedId), [parseInt(instId)]); hideCtxMenu(); });
}

function hideCtxMenu() {
  const m = $('ctx-menu');
  if (m) m.classList.remove('visible');
}

// ── Per-Instance Spacing Modal ────────────────────────────────────────────
function showSpacingModal(instId, bedId) {
  const bed = getBed(bedId);
  const inst = bed && bed.plants.find(p => p.id === instId);
  if (!inst) return;
  const plant = getPlantWithOverrides(inst.plantId);
  if (!plant) return;

  const cur = inst.customSpacing || { plantSpacing: plant.plantSpacing, rowSpacing: plant.rowSpacing };

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal">
      <h2>📐 Edit Spacing</h2>
      <p class="sub">${plant.emoji} ${plant.name} — this instance only</p>
      <div class="dim-row">
        <div class="form-row">
          <label>Between plants ↕ (in)</label>
          <input id="sp-plant" type="number" value="${cur.plantSpacing}" min="1" max="120" step="0.5" />
        </div>
        <div class="form-row">
          <label>Between rows ↔ (in)</label>
          <input id="sp-row" type="number" value="${cur.rowSpacing}" min="1" max="120" step="0.5" />
        </div>
      </div>
      <div class="modal-actions">
        ${inst.customSpacing ? '<button class="btn btn-ghost" id="sp-reset">↩ Reset</button>' : ''}
        <button class="btn btn-ghost" id="sp-cancel">Cancel</button>
        <button class="btn btn-primary" id="sp-ok">Apply</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  $('sp-cancel').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });

  if (inst.customSpacing) {
    $('sp-reset').addEventListener('click', () => {
      pushUndo();
      delete inst.customSpacing;
      saveState(); backdrop.remove(); renderAll();
      toast('↩ Reset to default spacing');
    });
  }

  function apply() {
    const ps = parseFloat($('sp-plant').value) || plant.plantSpacing;
    const rs = parseFloat($('sp-row').value)   || plant.rowSpacing;
    pushUndo();
    inst.customSpacing = { plantSpacing: ps, rowSpacing: rs };
    saveState(); backdrop.remove(); renderAll();
    toast(`📐 ${ps}" × ${rs}"`);
  }
  $('sp-ok').addEventListener('click', apply);
  backdrop.addEventListener('keydown', e => { if (e.key === 'Enter') apply(); if (e.key === 'Escape') backdrop.remove(); });
}

// ── Planting Date Modal ───────────────────────────────────────────────────
function showDateModal(instId, bedId) {
  const bed = getBed(bedId);
  const inst = bed && bed.plants.find(p => p.id === instId);
  if (!inst) return;
  const plant = getPlant(inst.plantId);
  if (!plant) return;

  const today = new Date().toISOString().split('T')[0];
  const curDate = inst.plantedDate || today;
  const calcHarvest = d => {
    const dt = new Date(d);
    dt.setDate(dt.getDate() + (plant.daysToHarvest || 90));
    return dt.toISOString().split('T')[0];
  };

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal">
      <h2>📅 Planting Date</h2>
      <p class="sub">${plant.emoji} ${plant.name} — ${plant.daysToHarvest} days to harvest</p>
      <div class="form-row">
        <label>Date planted</label>
        <input id="dt-date" type="date" value="${curDate}" />
      </div>
      <div class="date-harvest-preview">
        Harvest ready: <strong id="dt-harvest" style="color:var(--accent)">${calcHarvest(curDate)}</strong>
      </div>
      <div class="modal-actions">
        ${inst.plantedDate ? '<button class="btn btn-ghost" id="dt-clear">Clear date</button>' : ''}
        <button class="btn btn-ghost" id="dt-cancel">Cancel</button>
        <button class="btn btn-primary" id="dt-ok">Save</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  $('dt-date').addEventListener('input', () => { $('dt-harvest').textContent = calcHarvest($('dt-date').value); });
  $('dt-cancel').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });

  if (inst.plantedDate) {
    $('dt-clear').addEventListener('click', () => {
      pushUndo(); delete inst.plantedDate; saveState(); backdrop.remove(); renderAll();
    });
  }

  function saveDate() {
    const date = $('dt-date').value;
    if (date) { pushUndo(); inst.plantedDate = date; saveState(); backdrop.remove(); renderAll(); toast(`📅 Planted: ${date}`); }
  }
  $('dt-ok').addEventListener('click', saveDate);
  backdrop.addEventListener('keydown', e => { if (e.key === 'Enter') saveDate(); if (e.key === 'Escape') backdrop.remove(); });
}

// ── Selection Bar ─────────────────────────────────────────────────────────
function updateSelectionBar() {
  const bar = $('sel-bar');
  const n = state.selectedInsts.size;
  if (n > 0) {
    bar.classList.remove('hidden');
    $('sel-count').textContent = `${n} plant${n > 1 ? 's' : ''} selected`;
  } else {
    bar.classList.add('hidden');
  }
}

// ── Toolbar ────────────────────────────────────────────────────────────────
function setTool(tool) {
  state.activeTool = tool;
  if (tool !== 'select') state.selectedInsts.clear();
  updateToolbar();
  renderAll();
}

function updateToolbar() {
  ['place','erase','select'].forEach(t => {
    const btn = $('tool-' + t);
    if (btn) btn.classList.toggle('active', state.activeTool === t);
  });
  const undoBtn = $('btn-undo');
  if (undoBtn) undoBtn.disabled = undoStack.length === 0;
}

// ── Global Events ─────────────────────────────────────────────────────────
function bindEvents() {
  $('btn-add-bed').addEventListener('click', showAddBedModal);
  $('btn-undo').addEventListener('click', undo);
  $('tab-info').addEventListener('click',    () => switchTab('info'));
  $('tab-harvest').addEventListener('click', () => switchTab('harvest'));
  $('tool-place').addEventListener('click',  () => setTool('place'));
  $('tool-erase').addEventListener('click',  () => setTool('erase'));
  $('tool-select').addEventListener('click', () => setTool('select'));

  $('zoom-range').addEventListener('input', (e) => {
    state.zoom = parseFloat(e.target.value);
    $('zoom-label').textContent = Math.round(state.zoom * 100) + '%';
    const canvas = $('garden-canvas');
    canvas.style.transform = `scale(${state.zoom})`;
    canvas.style.transformOrigin = '0 0';
  });

  document.querySelectorAll('.cat-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.filterCat = tab.dataset.cat;
      document.querySelectorAll('.cat-tab').forEach(t => t.classList.toggle('active', t === tab));
      buildSidebar();
    });
  });

  $('search').addEventListener('input', e => { state.searchQ = e.target.value; buildSidebar(); });

  // Canvas-level box selection — fires for clicks on empty space AND on bed surfaces in select mode
  $('canvas-wrap').addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (state.activeTool !== 'select') return;
    // Ignore if clicking on a plant (it handles its own drag) or bed actions
    if (e.target.closest('.plant-inst')) return;
    if (e.target.closest('[data-action]')) return;

    if (!e.shiftKey) state.selectedInsts.clear();
    updateSelectionHighlights();

    const canvasRect = $('garden-canvas').getBoundingClientRect();
    const startX = (e.clientX - canvasRect.left) / state.zoom;
    const startY = (e.clientY - canvasRect.top)  / state.zoom;

    drag.active      = true;
    drag.type        = 'canvas-box';
    drag.sx = drag.cx = startX;
    drag.sy = drag.cy = startY;
    drag.moved       = false;
    drag.mouseStartX = e.clientX;
    drag.mouseStartY = e.clientY;
    drag.bedEl       = null;
    e.preventDefault();
  });

  // Delegated bed action buttons
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) {
      const { action, bed: bedId } = btn.dataset;
      if (action === 'delete') deleteBed(parseInt(bedId));
      if (action === 'rename') renameBed(parseInt(bedId));
      if (action === 'clear')  clearBed(parseInt(bedId));
      if (action === 'rotate') rotateBed(parseInt(bedId));
    }
    if (!e.target.closest('#ctx-menu')) hideCtxMenu();
  });

  $('sel-delete-btn').addEventListener('click', removeSelectedPlants);
  $('sel-clear-btn').addEventListener('click', () => { state.selectedInsts.clear(); renderAll(); });

  // Timeline slider
  const tlRange   = $('tl-range');
  const tlDisplay = $('tl-date-display');
  const todayMs   = new Date().setHours(0, 0, 0, 0);

  function updateTimeline(days) {
    if (days === 0) {
      state.timelineDate = null;
      tlDisplay.textContent = 'All time';
      tlDisplay.style.color = 'var(--text-muted)';
    } else {
      const d = new Date(todayMs);
      d.setDate(d.getDate() + days);
      state.timelineDate = d;
      tlDisplay.textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      tlDisplay.style.color = 'var(--accent)';
    }
    renderAll();
  }

  tlRange.addEventListener('input', (e) => updateTimeline(parseInt(e.target.value)));
  $('tl-reset').addEventListener('click', () => { tlRange.value = 0; updateTimeline(0); });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    // Undo: Ctrl+Z / Cmd+Z
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
    if (e.key === 'Escape') {
      state.selectedPlantId = null;
      state.selectedInsts.clear();
      buildSidebar(); updateInfoPanel(); renderAll();
    }
    if (e.key === 'p') setTool('place');
    if (e.key === 'e') setTool('erase');
    if (e.key === 's') setTool('select');
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedInsts.size) removeSelectedPlants();
    }
  });
}

// ── Utilities ─────────────────────────────────────────────────────────────
function getBed(id) { return state.beds.find(b => b.id == id); }
function escHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function bedPos(e, bedEl) {
  const rect = bedEl.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left)  / (CELL * state.zoom),
    y: (e.clientY - rect.top)   / (CELL * state.zoom),
  };
}

function toast(msg, type = '') {
  const c = $('toast-container');
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transition = 'opacity .3s';
    setTimeout(() => t.remove(), 300);
  }, 2400);
}
