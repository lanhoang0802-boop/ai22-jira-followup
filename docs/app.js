const JIRA_BROWSE_BASE = 'https://kolbiss.jira.com/browse/';
const DEFAULT_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxm26S7N94kqVnDFa2h0gBavzGj_yX5JuX8uXYdeHNO97y5k_2i-RVdKcFQjEa7wxfXDg/exec';

const DEMO_TASKS = [
  {
    Key: 'IN-508197',
    Summary: 'Botn 85 - Professional standard',
    Status: 'In Progress',
    'Assessment point': 'unassessed..',
    'Client TAG': 'Megler1',
    Client: 'Megler1 Oslo',
    Company: 'Megler1',
    'RE-Photo-HDR': 0,
    'RE-Photo-basic': 50,
    Labels: 'Standard, Priority',
    Created: '2026-08-22T09:09:03.860+0200',
    'Deadline, Post-production': '2026-08-22T18:00:00+0200',
  },
  {
    Key: 'IN-508196',
    Summary: 'Vikens Gate 18 - Professional standard',
    Status: 'Scheduled for Processing',
    'Assessment point': 'Approved',
    'Client TAG': 'Krogsveen',
    Client: 'Krogsveen Vest',
    Company: 'Krogsveen',
    'RE-Photo-HDR': 12,
    'RE-Photo-basic': 10,
    Labels: 'HDR, Re-edit',
    Created: '2026-08-22T09:09:00.400+0200',
    'Deadline, Post-production': '2026-08-22T17:00:00+0200',
  },
  {
    Key: 'IN-508195',
    Summary: 'Gvelvasen 10 Blefjell - XO editing',
    Status: 'Done',
    'Assessment point': 'Approved',
    'Client TAG': 'PrivatMegleren',
    Client: 'PrivatMegleren Drammen',
    Company: 'PrivatMegleren',
    'RE-Photo-HDR': 24,
    'RE-Photo-basic': 0,
    Labels: 'XO, HDR',
    Created: '2026-08-20T09:04:26.551+0200',
    'Deadline, Post-production': '2026-08-20T16:00:00+0200',
  },
  {
    Key: 'IN-508194',
    Summary: 'Batch 628 - Professional standard',
    Status: 'Done',
    'Assessment point': 'Correction A',
    'Client TAG': 'Brent B',
    Client: 'Brent B',
    Company: 'ImageDesk',
    'RE-Photo-HDR': 0,
    'RE-Photo-basic': 8,
    Labels: 'Standard, QC-Note',
    Created: '2026-08-19T08:58:17.670+0200',
    'Deadline, Post-production': '2026-08-19T19:00:00+0200',
  },
];

const state = {
  allTasks: [],
  filteredTasks: [],
  dateRange: 'all',
  searchField: 'all',
  searchQuery: '',
  drilldown: null, // { type: 'status' | 'assessment' | 'label' | 'client' | 'kpi', value: string }
  groupBy: 'Client_Combined',
  expandedKeys: new Set(),
  sort: { key: 'Created', dir: 'descending' },
  webappUrl: '',
  appPin: '',
  isLive: false,
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

document.addEventListener('DOMContentLoaded', () => {
  loadSavedConfig();
  setupTabs();
  setupFilters();
  setupFetchDialog();
  setupSettingsDialog();
  setupActions();
  initializeData();
});

function loadSavedConfig() {
  try {
    state.webappUrl = localStorage.getItem('ai22-webapp-url') || DEFAULT_WEBAPP_URL;
    state.appPin = localStorage.getItem('ai22-app-pin') || '';
    const savedTheme = localStorage.getItem('ai22-color-scheme') || 'light dark';
    updateThemeButtons(savedTheme);
  } catch (_) {}

  document.getElementById('input-webapp-url').value = state.webappUrl;
  document.getElementById('input-app-pin').value = state.appPin;
}

async function initializeData() {
  if (state.webappUrl) {
    await fetchFromAppsScript('read');
  } else {
    loadDemoData();
  }
}

function loadDemoData() {
  state.allTasks = DEMO_TASKS.map(normalizeTask);
  state.isLive = false;
  updateConnectionBadge('Demo Data · Connect Apps Script in Settings', false);
  applyFiltersAndRender();
}

async function fetchFromAppsScript(action, startStr = '', endStr = '') {
  if (!state.webappUrl) {
    showToast('Please set your Google Apps Script Web App URL in Settings.');
    document.getElementById('settings-dialog').showModal();
    return;
  }

  const url = new URL(state.webappUrl);
  url.searchParams.set('action', action);
  if (state.appPin) url.searchParams.set('pin', state.appPin);

  if (action === 'sync') {
    const now = new Date();
    const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    url.searchParams.set('start', startStr || formatDateForJql(past, true));
    url.searchParams.set('end', endStr || formatDateForJql(now, false));
  }

  const btn = action === 'sync' ? document.getElementById('btn-open-fetch') : document.getElementById('btn-refresh');
  btn.disabled = true;
  showToast(action === 'sync' ? 'Syncing Jira into Google Sheet...' : 'Loading rows from Google Sheet...');

  try {
    const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Apps Script returned an error.');
    }
    state.allTasks = (data.tasks || []).map(normalizeTask);
    state.isLive = true;
    const syncLabel = data.lastSync ? ` · Synced ${new Date(data.lastSync).toLocaleString()}` : '';
    updateConnectionBadge(`Google Sheet Connected (${state.allTasks.length.toLocaleString()} tasks)${syncLabel}`, true);
    applyFiltersAndRender();
    showToast(
      action === 'sync'
        ? `Synced ${data.syncedCount ?? 0} tasks from Jira into Google Sheet.`
        : `Loaded ${state.allTasks.length.toLocaleString()} tasks from Google Sheet.`
    );
  } catch (err) {
    showToast(`Connection error: ${err.message}`);
    updateConnectionBadge('Connection Error · Check Settings', false);
  } finally {
    btn.disabled = false;
  }
}

function normalizeTask(raw) {
  const hdr = Number(raw['RE-Photo-HDR']) || 0;
  const basic = Number(raw['RE-Photo-basic']) || 0;
  const clientTag = String(raw['Client TAG'] || 'Unassigned').trim();
  const client = String(raw['Client'] || clientTag || 'Unassigned').trim();
  const clientCombined = client !== 'Unassigned' ? client : clientTag;
  const labelsRaw = String(raw['Labels'] || '').trim();
  const labelList = labelsRaw
    ? labelsRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : ['No Label'];

  return {
    Key: String(raw.Key || '').trim(),
    Summary: String(raw.Summary || '').trim(),
    Status: String(raw.Status || 'Unknown').trim(),
    Assessment: String(raw['Assessment point'] || 'unassessed..').trim(),
    ClientTAG: clientTag,
    Client: client,
    Client_Combined: clientCombined,
    Company: String(raw.Company || 'Unassigned').trim(),
    HDR: hdr,
    Basic: basic,
    Output: hdr + basic,
    Labels: labelsRaw || 'No Label',
    LabelList: labelList,
    Created: String(raw.Created || ''),
    CreatedMs: raw.Created ? Date.parse(raw.Created) || 0 : 0,
    Deadline: String(raw['Deadline, Post-production'] || ''),
  };
}

function updateConnectionBadge(text, connected) {
  const subtitle = document.getElementById('connection-status');
  subtitle.classList.toggle('connected', connected);
  document.getElementById('connection-label').textContent = text;
}

function applyFiltersAndRender() {
  const now = Date.now();
  const startVal = document.getElementById('date-start').value;
  const endVal = document.getElementById('date-end').value;
  const q = state.searchQuery.toLowerCase();

  state.filteredTasks = state.allTasks.filter((t) => {
    if (state.dateRange === '7d' && t.CreatedMs < now - 7 * 86400000) return false;
    if (state.dateRange === '30d' && t.CreatedMs < now - 30 * 86400000) return false;
    if (state.dateRange === 'custom') {
      if (startVal && t.CreatedMs < Date.parse(startVal + 'T00:00:00')) return false;
      if (endVal && t.CreatedMs > Date.parse(endVal + 'T23:59:59')) return false;
    }

    if (q) {
      const hay =
        state.searchField === 'all'
          ? `${t.Key} ${t.Summary} ${t.Status} ${t.Assessment} ${t.Client_Combined} ${t.Company} ${t.Labels}`.toLowerCase()
          : String(t[state.searchField === 'Client' ? 'Client_Combined' : state.searchField] || '').toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (state.drilldown) {
      const d = state.drilldown;
      if (d.type === 'status' && t.Status !== d.value) return false;
      if (d.type === 'assessment' && t.Assessment !== d.value) return false;
      if (d.type === 'label' && !t.LabelList.includes(d.value)) return false;
      if (d.type === 'client' && t[state.groupBy] !== d.value) return false;
      if (d.type === 'kpi' && d.value === 'done' && !isDoneStatus(t.Status)) return false;
      if (d.type === 'kpi' && d.value === 'active' && isDoneStatus(t.Status)) return false;
    }

    return true;
  });

  renderFilterBanner();
  renderKPIs();
  renderStatusAndAssessment();
  renderLabels();
  renderClientCompany();
  renderTasksTables();
}

function isDoneStatus(status) {
  return /done|closed|resolved|deliver|completed/i.test(status);
}

function renderFilterBanner() {
  const banner = document.getElementById('active-filter-banner');
  const clearBtn = document.getElementById('btn-clear-filters');
  clearBtn.hidden = !(state.searchQuery || state.dateRange !== 'all' || state.drilldown);

  if (!state.drilldown) {
    banner.hidden = true;
    return;
  }
  banner.hidden = false;
  document.getElementById('active-filter-text').textContent =
    `Filtered by ${state.drilldown.type}: "${state.drilldown.value}" (${state.filteredTasks.length} tasks)`;
}

function renderKPIs() {
  const tasks = state.filteredTasks;
  const total = tasks.length;
  const done = tasks.filter((t) => isDoneStatus(t.Status)).length;
  const active = total - done;
  const photos = tasks.reduce((acc, t) => acc + t.Output, 0);

  document.getElementById('kpi-total').textContent = total.toLocaleString();
  document.getElementById('kpi-done').textContent = done.toLocaleString();
  document.getElementById('kpi-done-meta').textContent = `${total ? ((done / total) * 100).toFixed(1) : 0}% of total`;
  document.getElementById('kpi-active').textContent = active.toLocaleString();
  document.getElementById('kpi-photos').textContent = photos.toLocaleString();
}

function renderStatusAndAssessment() {
  renderExpandSummary('status-accordion', groupCounts(state.filteredTasks, (t) => t.Status), 'status');
  renderExpandSummary('assessment-accordion', groupCounts(state.filteredTasks, (t) => t.Assessment), 'assessment');
}

function renderLabels() {
  const countsMap = new Map();
  for (const t of state.filteredTasks) {
    for (const lbl of t.LabelList) {
      const entry = countsMap.get(lbl) || { name: lbl, count: 0, output: 0 };
      entry.count += 1;
      entry.output += t.Output;
      countsMap.set(lbl, entry);
    }
  }
  const items = [...countsMap.values()].sort((a, b) => b.count - a.count);

  const cloud = document.getElementById('labels-chip-cloud');
  cloud.replaceChildren(
    ...items.slice(0, 24).map((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm3-chip';
      const active = state.drilldown?.type === 'label' && state.drilldown.value === item.name;
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = `${item.name} (${item.count})`;
      btn.addEventListener('click', () => toggleDrilldown('label', item.name));
      return btn;
    })
  );

  renderExpandSummary('labels-list', items, 'label');
}

function renderClientCompany() {
  const items = groupCounts(state.filteredTasks, (t) => t[state.groupBy]);
  renderExpandSummary('client-company-list', items, 'client');
}

function groupCounts(tasks, keyFn) {
  const map = new Map();
  for (const t of tasks) {
    const k = keyFn(t) || 'Unassigned';
    const entry = map.get(k) || { name: k, count: 0, output: 0 };
    entry.count += 1;
    entry.output += t.Output;
    map.set(k, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

function renderExpandSummary(containerId, items, drillType) {
  const container = document.getElementById(containerId);
  const total = Math.max(1, state.filteredTasks.length);
  const totalOutput = Math.max(1, state.filteredTasks.reduce((s, t) => s + t.Output, 0));

  if (items.length === 0) {
    container.innerHTML = '<p class="card-hint">No matching records.</p>';
    return;
  }

  const nodes = items.map((item) => {
    const pct = ((item.count / total) * 100).toFixed(1);
    const outPct = ((item.output / totalOutput) * 100).toFixed(1);

    const wrap = document.createElement('div');
    wrap.className = 'expand-item';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'expand-trigger';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `
      <span class="expand-title">${escapeHtml(item.name)}</span>
      <span class="expand-metrics">${item.count.toLocaleString()} tasks (${pct}%) · ${item.output.toLocaleString()} photos</span>
      <svg class="expand-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    `;

    const bar = document.createElement('div');
    bar.className = 'progress-track';
    bar.innerHTML = `<div class="progress-fill" style="width:${pct}%"></div>`;

    const body = document.createElement('div');
    body.className = 'expand-body';
    body.innerHTML = `
      <div class="expand-body-inner">
        <div class="expand-detail-pad">
          <span>Share: <strong>${pct}%</strong> of tasks · <strong>${outPct}%</strong> of photo output</span>
          <button type="button" class="m3-btn m3-btn-tonal filter-action-btn">Filter matching tasks</button>
        </div>
      </div>
    `;

    trigger.addEventListener('click', () => {
      const open = wrap.classList.toggle('open');
      trigger.setAttribute('aria-expanded', String(open));
    });

    body.querySelector('.filter-action-btn').addEventListener('click', () => {
      toggleDrilldown(drillType, item.name);
    });

    wrap.append(trigger, bar, body);
    return wrap;
  });

  container.replaceChildren(...nodes);
}

function toggleDrilldown(type, value) {
  if (state.drilldown && state.drilldown.type === type && state.drilldown.value === value) {
    state.drilldown = null;
  } else {
    state.drilldown = { type, value };
  }
  applyFiltersAndRender();
}

function renderTasksTables() {
  const countEl = document.getElementById('shared-tasks-count');
  countEl.textContent = `${state.filteredTasks.length.toLocaleString()} tasks (showing up to 200)`;

  const sorted = [...state.filteredTasks].sort((a, b) => compareTasks(a, b, state.sort.key, state.sort.dir));
  const slice = sorted.slice(0, 200);

  renderTableInto('shared-tasks-container', 'shared-tasks-table', slice);
  renderTableInto('tasks-table-container', 'full-tasks-table', slice);
}

function compareTasks(a, b, key, dir) {
  const factor = dir === 'ascending' ? 1 : -1;
  if (key === 'Output' || key === 'CreatedMs') {
    return factor * ((a[key] || 0) - (b[key] || 0));
  }
  return factor * collator.compare(String(a[key] || ''), String(b[key] || ''));
}

function renderTableInto(containerId, tableId, rows) {
  const container = document.getElementById(containerId);
  const cols = [
    { key: 'Key', label: 'Key', type: 'text' },
    { key: 'Summary', label: 'Summary', type: 'text' },
    { key: 'Status', label: 'Status', type: 'text' },
    { key: 'Assessment', label: 'Assessment', type: 'text' },
    { key: 'Client_Combined', label: 'Client', type: 'text' },
    { key: 'Output', label: 'Photos', type: 'number' },
    { key: 'CreatedMs', label: 'Created', type: 'number' },
  ];

  const wrapper = document.createElement('div');
  wrapper.className = 'table-wrapper';
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', 'Jira tasks table');

  const table = document.createElement('table');
  table.className = 'm3-table';
  table.id = tableId;

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const col of cols) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.dataset.type = col.type;
    th.dataset.sortKey = col.key;
    if (state.sort.key === col.key) {
      th.setAttribute('aria-sort', state.sort.dir);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('commandfor', tableId);
    btn.setAttribute('command', '--sort');
    btn.setAttribute('aria-description', 'Sortable');
    btn.innerHTML = `<span>${col.label}</span><span class="sort-indicator" aria-hidden="true"></span>`;
    th.appendChild(btn);
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);

  const tbody = document.createElement('tbody');
  for (const t of rows) {
    const tr = document.createElement('tr');
    tr.className = 'task-row';
    const statusClass = isDoneStatus(t.Status) ? 'done' : 'active';
    const createdDisplay = t.Created ? new Date(t.Created).toLocaleDateString() : '—';

    tr.innerHTML = `
      <td data-label="Key" data-value="${escapeHtml(t.Key)}">
        <a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(t.Key)}" target="_blank" rel="noopener">${escapeHtml(t.Key)}</a>
      </td>
      <td data-label="Summary">${escapeHtml(t.Summary)}</td>
      <td data-label="Status"><span class="status-pill ${statusClass}">${escapeHtml(t.Status)}</span></td>
      <td data-label="Assessment">${escapeHtml(t.Assessment)}</td>
      <td data-label="Client">${escapeHtml(t.Client_Combined)}</td>
      <td data-label="Photos" data-value="${t.Output}">${t.Output.toLocaleString()}</td>
      <td data-label="Created" data-value="${t.CreatedMs}">${createdDisplay}</td>
    `;

    const detailTr = document.createElement('tr');
    detailTr.className = 'detail-row';
    detailTr.hidden = !state.expandedKeys.has(t.Key);
    detailTr.innerHTML = `
      <td colspan="${cols.length}">
        <div class="detail-grid">
          <div class="detail-kv"><strong>Company</strong><span>${escapeHtml(t.Company)}</span></div>
          <div class="detail-kv"><strong>Client TAG</strong><span>${escapeHtml(t.ClientTAG)}</span></div>
          <div class="detail-kv"><strong>HDR / Basic</strong><span>${t.HDR} HDR · ${t.Basic} Basic</span></div>
          <div class="detail-kv"><strong>Labels</strong><span>${escapeHtml(t.Labels)}</span></div>
          <div class="detail-kv"><strong>Deadline</strong><span>${t.Deadline ? escapeHtml(t.Deadline) : '—'}</span></div>
        </div>
      </td>
    `;

    tr.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      if (state.expandedKeys.has(t.Key)) {
        state.expandedKeys.delete(t.Key);
        detailTr.hidden = true;
      } else {
        state.expandedKeys.add(t.Key);
        detailTr.hidden = false;
      }
    });

    tbody.append(tr, detailTr);
  }

  table.append(thead, tbody);

  const handleSort = (button) => {
    const th = button.closest('th');
    const key = th.dataset.sortKey;
    const nextDir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    state.sort = { key, dir: nextDir };

    for (const header of table.tHead.rows[0].cells) header.removeAttribute('aria-sort');
    th.setAttribute('aria-sort', nextDir);

    const pairs = [];
    const bodyRows = [...tbody.rows];
    for (let i = 0; i < bodyRows.length; i += 2) {
      pairs.push([bodyRows[i], bodyRows[i + 1]]);
    }

    const colIdx = th.cellIndex;
    const type = th.dataset.type;
    const factor = nextDir === 'ascending' ? 1 : -1;
    const val = (row) => row.cells[colIdx].dataset.value ?? row.cells[colIdx].textContent.trim();

    pairs.sort((a, b) =>
      factor * (type === 'number' ? Number(val(a[0])) - Number(val(b[0])) : collator.compare(val(a[0]), val(b[0])))
    );

    const move = typeof tbody.moveBefore === 'function'
      ? (node) => tbody.moveBefore(node, null)
      : (node) => tbody.appendChild(node);

    for (const [mainRow, detRow] of pairs) {
      move(mainRow);
      if (detRow) move(detRow);
    }

    document.getElementById('sr-status').textContent = `Sorted by ${button.textContent.trim()}, ${nextDir}`;
  };

  table.addEventListener('command', (event) => {
    if (event.command === '--sort') handleSort(event.source);
  });

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    for (const button of table.tHead.querySelectorAll('button[command="--sort"]')) {
      button.addEventListener('click', () => handleSort(button));
    }
  }

  wrapper.appendChild(table);
  container.replaceChildren(wrapper);
}

function setupTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const panels = [...document.querySelectorAll('[role="tabpanel"]')];

  const selectTab = (selected) => {
    for (const tab of tabs) {
      const isSelected = tab === selected;
      tab.setAttribute('aria-selected', String(isSelected));
    }
    for (const panel of panels) {
      const match = panel.getAttribute('aria-labelledby') === selected.id;
      if (match) {
        panel.hidden = false;
        panel.tabIndex = 0;
      } else {
        panel.setAttribute('hidden', 'until-found');
        panel.removeAttribute('tabindex');
      }
    }
    document.getElementById('shared-tasks-section').hidden = selected.id === 'tab-tasks';
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (e) => {
      const idx = tabs.indexOf(tab);
      if (e.key === 'ArrowRight') {
        const next = tabs[(idx + 1) % tabs.length];
        next.focus();
        selectTab(next);
      } else if (e.key === 'ArrowLeft') {
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        prev.focus();
        selectTab(prev);
      }
    });
  }

  for (const panel of panels) {
    panel.addEventListener('beforematch', () => {
      const tab = document.getElementById(panel.getAttribute('aria-labelledby'));
      if (tab) selectTab(tab);
    });
  }
}

function setupFilters() {
  const rangeBtns = document.querySelectorAll('[data-range]');
  const customDates = document.getElementById('custom-dates');

  for (const btn of rangeBtns) {
    btn.addEventListener('click', () => {
      for (const b of rangeBtns) b.setAttribute('aria-pressed', String(b === btn));
      state.dateRange = btn.dataset.range;
      customDates.hidden = state.dateRange !== 'custom';
      applyFiltersAndRender();
    });
  }

  document.getElementById('date-start').addEventListener('change', applyFiltersAndRender);
  document.getElementById('date-end').addEventListener('change', applyFiltersAndRender);
  document.getElementById('search-field').addEventListener('change', (e) => {
    state.searchField = e.target.value;
    applyFiltersAndRender();
  });
  document.getElementById('search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    applyFiltersAndRender();
  });

  document.getElementById('btn-clear-filters').addEventListener('click', () => {
    state.searchQuery = '';
    state.dateRange = 'all';
    state.drilldown = null;
    document.getElementById('search-input').value = '';
    for (const b of rangeBtns) b.setAttribute('aria-pressed', String(b.dataset.range === 'all'));
    customDates.hidden = true;
    applyFiltersAndRender();
  });

  document.getElementById('btn-reset-drilldown').addEventListener('click', () => {
    state.drilldown = null;
    applyFiltersAndRender();
  });

  for (const kpiBtn of document.querySelectorAll('button.m3-kpi-card')) {
    kpiBtn.addEventListener('click', () => {
      const val = kpiBtn.dataset.kpi;
      if (val === 'all') {
        state.drilldown = null;
        applyFiltersAndRender();
      } else {
        toggleDrilldown('kpi', val);
      }
    });
  }

  const groupBtns = document.querySelectorAll('[data-groupby]');
  for (const btn of groupBtns) {
    btn.addEventListener('click', () => {
      for (const b of groupBtns) b.setAttribute('aria-pressed', String(b === btn));
      state.groupBy = btn.dataset.groupby;
      renderClientCompany();
    });
  }
}

function setupSettingsDialog() {
  const dialog = document.getElementById('settings-dialog');
  const openBtn = document.getElementById('btn-settings');

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    openBtn.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('[command="close"]')?.addEventListener('click', () => dialog.close());
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e)) dialog.close(); });
  }

  for (const btn of document.querySelectorAll('.theme-btn')) {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme;
      document.querySelector('meta[name="color-scheme"]').content = theme;
      try {
        if (theme === 'light dark') localStorage.removeItem('ai22-color-scheme');
        else localStorage.setItem('ai22-color-scheme', theme);
      } catch (_) {}
      updateThemeButtons(theme);
    });
  }

  document.getElementById('btn-load-demo').addEventListener('click', () => {
    loadDemoData();
    dialog.close();
    showToast('Loaded demo dataset.');
  });

  dialog.addEventListener('close', async () => {
    const val = dialog.returnValue;
    dialog.returnValue = '';
    if (val === 'save') {
      state.webappUrl = document.getElementById('input-webapp-url').value.trim();
      state.appPin = document.getElementById('input-app-pin').value.trim();
      try {
        localStorage.setItem('ai22-webapp-url', state.webappUrl);
        localStorage.setItem('ai22-app-pin', state.appPin);
      } catch (_) {}
      await initializeData();
    }
  });
}

function updateThemeButtons(activeTheme) {
  for (const btn of document.querySelectorAll('.theme-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.theme === activeTheme));
  }
}

function setupFetchDialog() {
  const dialog = document.getElementById('fetch-dialog');
  const openBtn = document.getElementById('btn-open-fetch');
  const startInput = document.getElementById('fetch-start');
  const endInput = document.getElementById('fetch-end');

  const setLast30Days = () => {
    const now = new Date();
    const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    startInput.value = toLocalInputString(past, true);
    endInput.value = toLocalInputString(now, false);
  };
  setLast30Days();

  document.getElementById('btn-fetch-30d').addEventListener('click', setLast30Days);

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    openBtn.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('[command="close"]')?.addEventListener('click', () => dialog.close());
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e)) dialog.close(); });
  }

  dialog.addEventListener('close', async () => {
    const val = dialog.returnValue;
    dialog.returnValue = '';
    if (val === 'fetch') {
      const s = startInput.value.replace('T', ' ');
      const e = endInput.value.replace('T', ' ');
      if (s && e) {
        await fetchFromAppsScript('sync', s, e);
      }
    }
  });
}

function toLocalInputString(date, isStart) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  return `${y}-${m}-${d}T${isStart ? '00:00' : '23:59'}`;
}

function setupActions() {
  document.getElementById('btn-refresh').addEventListener('click', () => fetchFromAppsScript('read'));
  document.getElementById('btn-export').addEventListener('click', exportCsv);
}

function exportCsv() {
  if (!state.filteredTasks.length) {
    showToast('No tasks to export.');
    return;
  }
  const cols = ['Key', 'Summary', 'Status', 'Assessment', 'ClientTAG', 'Client', 'Company', 'HDR', 'Basic', 'Labels', 'Created', 'Deadline'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.join(',')];
  for (const t of state.filteredTasks) {
    lines.push(cols.map((c) => esc(t[c])).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ai22_jira_followup_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(`Exported ${state.filteredTasks.length} tasks to CSV.`);
}

function formatDateForJql(date, isStart) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${isStart ? '00:00' : '23:59'}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3500);
}
