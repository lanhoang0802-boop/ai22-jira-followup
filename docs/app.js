const JIRA_BROWSE_BASE = 'https://kolbiss.jira.com/browse/';
const DEFAULT_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxm26S7N94kqVnDFa2h0gBavzGj_yX5JuX8uXYdeHNO97y5k_2i-RVdKcFQjEa7wxfXDg/exec';

const DEMO_TASKS = [
  { Key: 'IN-508197', Summary: 'Botn 85 - Professional standard', Status: 'In Progress', 'Assessment point': 'unassessed..', 'Client TAG': 'Megler1', Client: 'Megler1 Oslo', Company: 'Megler1', 'RE-Photo-HDR': 0, 'RE-Photo-basic': 50, Labels: 'Standard, Priority', Created: '2026-08-22T09:09:03.860+0200', 'Deadline, Post-production': '2026-08-22T18:00:00+0200' },
  { Key: 'IN-508196', Summary: 'Vikens Gate 18 - Professional standard', Status: 'Scheduled for Processing', 'Assessment point': 'Approved', 'Client TAG': 'Krogsveen', Client: 'Krogsveen Vest', Company: 'Krogsveen', 'RE-Photo-HDR': 12, 'RE-Photo-basic': 10, Labels: 'HDR, Re-edit', Created: '2026-08-22T09:09:00.400+0200', 'Deadline, Post-production': '2026-08-22T17:00:00+0200' },
  { Key: 'IN-508195', Summary: 'Gvelvasen 10 Blefjell - XO editing', Status: 'Done', 'Assessment point': 'Approved', 'Client TAG': 'PrivatMegleren', Client: 'PrivatMegleren Drammen', Company: 'PrivatMegleren', 'RE-Photo-HDR': 24, 'RE-Photo-basic': 0, Labels: 'XO, HDR', Created: '2026-08-20T09:04:26.551+0200', 'Deadline, Post-production': '2026-08-20T16:00:00+0200' },
  { Key: 'IN-508194', Summary: 'Batch 628 - Professional standard', Status: 'Done', 'Assessment point': 'Correction A', 'Client TAG': 'Brent B', Client: 'Brent B', Company: 'ImageDesk', 'RE-Photo-HDR': 0, 'RE-Photo-basic': 8, Labels: 'Standard, QC-Note', Created: '2026-08-19T08:58:17.670+0200', 'Deadline, Post-production': '2026-08-19T19:00:00+0200' },
];

const DEMO_SUB_TASKS = [
  { Key: 'IN-523351', 'Parent Key': 'URC-32460', Summary: 'Photo HDR + Window pull', Status: 'Done', 'Assessment point': 'Deviation Production and QC, I', Team: 'Sky', 'Responsible Operator': 'Sky- Nguyen Chi Thong (Athur) JO', 'Quality Controller': 'Sky- Tran Thien Loc (Leo) TL QS', Assignee: 'Sky- Nguyen Chi Thong (Athur)', 'Client TAG': 'Krogsveen', Client: 'Krogsveen Vest', Labels: 'HDR, LostDetail', Created: '2026-08-22T09:15:00+0200', CPP: -1 },
  { Key: 'IN-523347', 'Parent Key': 'URC-32459', Summary: 'Virtual staging living room', Status: 'Quality Control 2', 'Assessment point': 'Approved', Team: 'Earth', 'Responsible Operator': 'E- Minh Duc (Finn) TL', 'Quality Controller': 'E- Khong Tu QS', Assignee: 'E- Khong Tu QS', 'Client TAG': 'Megler1', Client: 'Megler1 Oslo', Labels: 'VS, Standard', Created: '2026-08-22T08:40:00+0200', CPP: 0 },
  { Key: 'IN-523348', 'Parent Key': 'URC-32458', Summary: 'Twilight exterior retouch', Status: 'Done', 'Assessment point': 'Correction A', Team: 'Stone', 'Responsible Operator': 'STT- Minh Hieu', 'Quality Controller': 'STT- Anh Tu (Ryan) TL QS', Assignee: 'STT- Minh Hieu', 'Client TAG': 'PrivatMegleren', Client: 'PrivatMegleren Drammen', Labels: 'Twilight, ColorCast', Created: '2026-08-21T14:20:00+0200', CPP: -2 },
];

const TEAM_ORDER = ['Earth', 'Fire', 'Metal', 'Water', 'Wood', 'Wind', 'Light', 'Sky', 'Stone', 'Other / Non-Team', 'Unassigned'];

const state = {
  viewMode: 'main',
  allTasks: [],
  filteredTasks: [],
  allSubTasks: [],
  filteredSubTasks: [],
  dateMode: 'all',
  teamFilter: 'ALL',
  assessmentFilter: 'ALL',
  searchField: 'all',
  searchQuery: '',
  t1GroupBy: 'Status',
  t1CardFilter: null,
  t1RowFilter: null,
  t2LabelFilter: 'ALL',
  t2WordSearch: '',
  t3GroupBy: 'Client_Combined',
  t3RowFilter: null,
  subT1CardFilter: null,
  subT1TeamFilter: null,
  subT2RoleFilter: 'ALL',
  subT2OpFilter: null,
  subT2DevOnly: false,
  subT3RoleFilter: 'ALL',
  subT3QcFilter: null,
  subT3DevOnly: false,
  subT4LabelWord: '',
  subT4LabelSelect: 'ALL',
  subT4Expanded: new Set(),
  subT5LabelWord: '',
  subT5LabelSelect: 'ALL',
  subT5Expanded: new Set(),
  expandedKeys: new Set(),
  webappUrl: '',
  appPin: '',
  activeTabId: 'tab-status',
  actionLogs: [],
  serverLogs: [],
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

document.addEventListener('DOMContentLoaded', () => {
  loadSavedConfig();
  setupModeSwitcher();
  setupTabs('#main-workspace');
  setupTabs('#sub-workspace');
  setupGlobalFilters();
  setupTabControls();
  setupSubTabControls();
  setupFetchDialog();
  setupSettingsDialog();
  setupActions();
  setupTableFullscreen();
  setupColumnResizeObserver();
  initializeData();
});

function loadSavedConfig() {
  try {
    state.webappUrl = localStorage.getItem('ai22-webapp-url') || DEFAULT_WEBAPP_URL;
    state.appPin = localStorage.getItem('ai22-app-pin') || '';
    updateThemeButtons(localStorage.getItem('ai22-color-scheme') || 'dark');
  } catch (_) {
    state.webappUrl = DEFAULT_WEBAPP_URL;
  }
  document.getElementById('input-webapp-url').value = state.webappUrl;
  document.getElementById('input-app-pin').value = state.appPin;
}

async function initializeData() {
  if (state.webappUrl) await fetchFromAppsScript('read');
  else loadDemoData();
}

function loadDemoData() {
  state.allTasks = DEMO_TASKS.map(normalizeTask);
  state.allSubTasks = DEMO_SUB_TASKS.map(normalizeSubTask);
  updateConnectionBadge('Demo Data · Connect Apps Script in Settings', false);
  populateAssessmentCombo();
  applyGlobalFilters();
}

let syncProgressTimer = null;
let syncHideTimer = null;

function setSyncButtonsDisabled(disabled) {
  for (const id of ['btn-open-fetch', 'btn-refresh', 'btn-dm-fetch-30d', 'btn-dm-reload']) {
    const el = document.getElementById(id);
    if (el) el.disabled = disabled;
  }
}

function startSyncProgress(action) {
  clearInterval(syncProgressTimer);
  clearTimeout(syncHideTimer);
  const banner = document.getElementById('sync-progress-banner');
  const titleEl = document.getElementById('sync-progress-title');
  const detailEl = document.getElementById('sync-progress-detail');
  const timerEl = document.getElementById('sync-progress-timer');
  const fillEl = document.getElementById('sync-progress-fill');
  const trackEl = document.getElementById('sync-progress-track');

  banner.classList.remove('done', 'error');
  banner.hidden = false;
  titleEl.textContent = action === 'sync' ? 'Fetching & Merging Jira Data...' : 'Loading Google Sheet...';
  detailEl.textContent = action === 'sync'
    ? 'Querying Jira Main Tasks & Sub-Tasks and merging into Sheet...'
    : 'Reading Main Tasks & Sub-Tasks from Sheet...';
  timerEl.textContent = '00:00';
  let pct = 12;
  fillEl.style.width = `${pct}%`;
  trackEl.setAttribute('aria-valuenow', String(pct));

  const startedAt = Date.now();
  syncProgressTimer = setInterval(() => {
    const sec = Math.floor((Date.now() - startedAt) / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    timerEl.textContent = `${mm}:${ss}`;
    if (pct < 88) {
      pct = Math.min(88, pct + (action === 'sync' ? 3 : 8));
      fillEl.style.width = `${pct}%`;
      trackEl.setAttribute('aria-valuenow', String(pct));
    }
    if (action === 'sync' && sec >= 8 && sec < 20) {
      detailEl.textContent = 'Still syncing from Jira & upserting rows into Google Sheet...';
    } else if (action === 'sync' && sec >= 20) {
      detailEl.textContent = 'Merging sub-tasks & rebuilding dataset (almost done)...';
    }
  }, 1000);
}

function finishSyncProgress(status, titleText, detailText) {
  clearInterval(syncProgressTimer);
  const banner = document.getElementById('sync-progress-banner');
  const titleEl = document.getElementById('sync-progress-title');
  const detailEl = document.getElementById('sync-progress-detail');
  const fillEl = document.getElementById('sync-progress-fill');
  const trackEl = document.getElementById('sync-progress-track');

  banner.classList.remove('done', 'error');
  banner.classList.add(status);
  titleEl.textContent = titleText;
  detailEl.textContent = detailText;
  fillEl.style.width = '100%';
  trackEl.setAttribute('aria-valuenow', '100');

  syncHideTimer = setTimeout(() => {
    banner.hidden = true;
  }, status === 'error' ? 6000 : 4000);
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

  setSyncButtonsDisabled(true);
  startSyncProgress(action);
  logAction('Client', 'INFO', action, action === 'sync' ? `${url.searchParams.get('start')} -> ${url.searchParams.get('end')}` : 'Requesting Sheet data');
  showToast(action === 'sync' ? 'Fetching from Jira & merging into Google Sheet...' : 'Loading rows from Google Sheet...');

  try {
    const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
    const data = await res.json();
    if (!data.ok) {
      if (data.locked) {
        logAction('Server', 'LOCKED', action, data.error);
        finishSyncProgress('error', 'Sync Busy', data.error);
        showToast(data.error);
        return;
      }
      throw new Error(data.error || 'Apps Script error.');
    }
    state.allTasks = (data.tasks || []).map(normalizeTask);
    state.allSubTasks = (data.subTasks || [])
      .filter((r) => String(r.Key || '').trim().startsWith('IN-'))
      .map(normalizeSubTask);
    const syncLabel = data.lastSync ? `Last Sync: ${new Date(data.lastSync).toLocaleString()}` : 'Connected';
    updateConnectionBadge(
      `${syncLabel} · ${state.allTasks.length.toLocaleString()} main · ${state.allSubTasks.length.toLocaleString()} sub-tasks`,
      true
    );
    populateAssessmentCombo();
    syncInputsFromDateMode();
    applyGlobalFilters();
    const summaryMsg = action === 'sync'
      ? `Fetched ${data.syncedCount ?? 0} main & ${data.subSyncedCount ?? 0} sub-tasks.`
      : `Loaded ${state.allTasks.length.toLocaleString()} main & ${state.allSubTasks.length.toLocaleString()} sub-tasks.`;
    logAction('Server', 'OK', action, summaryMsg);
    finishSyncProgress('done', action === 'sync' ? 'Fetch & Merge Complete' : 'Sheet Loaded', summaryMsg);
    showToast(summaryMsg);
  } catch (err) {
    logAction('Client', 'ERROR', action, err.message);
    finishSyncProgress('error', 'Sync Failed', err.message);
    showToast(`Connection error: ${err.message}`);
    updateConnectionBadge('Connection Error · Check Settings', false);
  } finally {
    setSyncButtonsDisabled(false);
  }
}

const COMMA_ASSESSMENT_OPTIONS = [
  'Expectation, communication, presentation',
  'Deviation Production and QC, I',
];

function parseAssessmentList(rawStr) {
  let work = String(rawStr || 'unassessed..').trim() || 'unassessed..';
  const found = [];

  for (const phrase of COMMA_ASSESSMENT_OPTIONS) {
    const re = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
    if (re.test(work)) {
      found.push(phrase);
      work = work.replace(re, ' ');
    }
  }

  for (const part of work.split(/[,;]/)) {
    const clean = part.trim();
    if (clean && !found.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      found.push(clean);
    }
  }

  return found.length ? found : ['unassessed..'];
}

function normalizeTask(raw) {
  const hdr = Number(raw['RE-Photo-HDR']) || 0;
  const basic = Number(raw['RE-Photo-basic']) || 0;
  const clientTag = String(raw['Client TAG'] || 'Unassigned').trim() || 'Unassigned';
  const client = String(raw['Client'] || 'Unassigned').trim() || 'Unassigned';
  const isInvalid = (v) => !v || ['unassigned', 'nan', 'none', ''].includes(v.toLowerCase());
  const ctagValid = !isInvalid(clientTag);
  const cvalValid = !isInvalid(client);
  let clientCombined = 'Unassigned';
  if (ctagValid && cvalValid) {
    clientCombined = clientTag.toLowerCase() === client.toLowerCase() ? clientTag : `${clientTag} - ${client}`;
  } else if (cvalValid) {
    clientCombined = client;
  } else if (ctagValid) {
    clientCombined = clientTag;
  }
  const labelsRaw = String(raw['Labels'] || '').trim();
  const labelList = labelsRaw
    ? labelsRaw.split(/[,;]/).map((s) => s.trim()).filter(Boolean)
    : ['No Label'];
  const createdMs = raw.Created ? Date.parse(raw.Created) || 0 : 0;

  const assessmentRaw = String(raw['Assessment point'] || 'unassessed..').trim() || 'unassessed..';
  const assessmentList = parseAssessmentList(assessmentRaw);

  return {
    Key: String(raw.Key || '').trim(),
    Summary: String(raw.Summary || '').trim(),
    Status: String(raw.Status || 'Unknown').trim(),
    Assessment: assessmentRaw,
    AssessmentList: assessmentList.length ? assessmentList : ['unassessed..'],
    ClientTAG: clientTag,
    Client: client,
    Client_Combined: clientCombined,
    Company: String(raw.Company || 'Unassigned').trim() || 'Unassigned',
    HDR: hdr,
    Basic: basic,
    Output: hdr + basic,
    Labels: labelsRaw || 'No Label',
    LabelList: labelList,
    Created: String(raw.Created || ''),
    CreatedMs: createdMs,
    CreatedOslo: createdMs ? toOsloString(createdMs) : '',
    Deadline: String(raw['Deadline, Post-production'] || ''),
    LinkedSubtasks: String(raw['Linked Sub-tasks'] || '').trim(),
    SubtaskCount: Number(raw['Subtask Count']) || 0,
  };
}

function combineClientFields(rawTag, rawClient) {
  const clientTag = String(rawTag || 'Unassigned').trim() || 'Unassigned';
  const client = String(rawClient || 'Unassigned').trim() || 'Unassigned';
  const isInvalid = (v) => !v || ['unassigned', 'nan', 'none', ''].includes(v.toLowerCase());
  const ctagValid = !isInvalid(clientTag);
  const cvalValid = !isInvalid(client);
  let combined = 'Unassigned';
  if (ctagValid && cvalValid) {
    combined = clientTag.toLowerCase() === client.toLowerCase() ? clientTag : `${clientTag} - ${client}`;
  } else if (cvalValid) {
    combined = client;
  } else if (ctagValid) {
    combined = clientTag;
  }
  return { clientTag, client, combined };
}

function normalizeSubTask(raw) {
  const { clientTag, client, combined } = combineClientFields(raw['Client TAG'], raw['Client']);
  const labelsRaw = String(raw['Labels'] || '').trim();
  const labelList = labelsRaw
    ? labelsRaw.split(/[,;]/).map((s) => s.trim()).filter(Boolean)
    : ['No Label'];
  const createdMs = raw.Created ? Date.parse(raw.Created) || 0 : 0;
  const assessmentRaw = String(raw['Assessment point'] || 'unassessed..').trim() || 'unassessed..';
  const assessmentList = parseAssessmentList(assessmentRaw);

  const cppRaw = raw.CPP !== undefined && raw.CPP !== null && raw.CPP !== '' ? Number(raw.CPP) : null;
  const cpp = cppRaw !== null && !Number.isNaN(cppRaw) ? cppRaw : null;

  return {
    Key: String(raw.Key || '').trim(),
    ParentKey: String(raw['Parent Key'] || '').trim(),
    LinkedMainTasks: String(raw['Linked Main Task(s)'] || raw['Parent Key'] || '').trim(),
    Summary: String(raw.Summary || '').trim(),
    Status: String(raw.Status || 'Unknown').trim(),
    Assessment: assessmentRaw,
    AssessmentList: assessmentList.length ? assessmentList : ['unassessed..'],
    Team: String(raw.Team || 'Unassigned').trim() || 'Unassigned',
    Operator: String(raw['Responsible Operator'] || 'Unassigned').trim() || 'Unassigned',
    QC: String(raw['Quality Controller'] || 'Unassigned').trim() || 'Unassigned',
    Assignee: String(raw.Assignee || 'Unassigned').trim() || 'Unassigned',
    ClientTAG: clientTag,
    Client: client,
    Client_Combined: combined,
    Labels: labelsRaw || 'No Label',
    LabelList: labelList,
    Created: String(raw.Created || ''),
    CreatedMs: createdMs,
    CreatedOslo: createdMs ? toOsloString(createdMs) : '',
    CPP: cpp,
    SubAssessment: (cpp !== null && cpp < 0)
      ? 'CPP < 0 (Sub task with deviation)'
      : 'CPP >= 0 (Sub task with no deviation)',
  };
}

function isSubDeviation(t) {
  return t.CPP !== null && t.CPP < 0;
}

function hasValidOperator(t) {
  const op = String(t.Operator || '').trim();
  return Boolean(op) && op.toLowerCase() !== 'unassigned';
}

function updateConnectionBadge(text, connected) {
  document.getElementById('connection-status').classList.toggle('connected', connected);
  document.getElementById('connection-label').textContent = text;
}

function populateAssessmentCombo(tasksSource) {
  const select = document.getElementById('assessment-filter');
  const prev = select.value;
  if (state.viewMode === 'sub') {
    const subOpts = [
      'CPP < 0 (Sub task with deviation)',
      'CPP >= 0 (Sub task with no deviation)',
    ];
    select.replaceChildren(
      new Option('All Assessment Points', 'ALL'),
      ...subOpts.map((v) => new Option(v, v))
    );
    if ([...select.options].some((o) => o.value === prev)) {
      select.value = prev;
    } else {
      select.value = 'ALL';
      state.assessmentFilter = 'ALL';
    }
    return;
  }

  const source = tasksSource || state.allTasks;
  const set = new Set();
  for (const t of source) {
    for (const val of t.AssessmentList) set.add(val);
  }
  const unique = [...set].sort((a, b) => collator.compare(a, b));
  select.replaceChildren(
    new Option('All Assessment Points', 'ALL'),
    ...unique.map((v) => new Option(v, v))
  );
  if ([...select.options].some((o) => o.value === prev)) {
    select.value = prev;
  } else {
    select.value = 'ALL';
    state.assessmentFilter = 'ALL';
  }
}

const osloFmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Oslo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function toOsloString(ms) {
  return osloFmt.format(new Date(ms)).replace(' 24:', ' 00:');
}

function getOsloTodayYmd() {
  return toOsloString(Date.now()).slice(0, 10);
}

function shiftYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getDateWindow() {
  if (state.dateMode === 'all') return ['', '\uffff'];
  if (state.dateMode === 'custom') {
    const s = document.getElementById('date-start').value;
    const e = document.getElementById('date-end').value;
    return [s ? `${s} 00:00:00` : '', e ? `${e} 23:59:59` : '\uffff'];
  }

  const today = getOsloTodayYmd();
  const [y, m, d] = today.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Mon=0..Sun=6

  if (state.dateMode === 'this_week') {
    return [`${shiftYmd(today, -dow)} 00:00:00`, `${today} 23:59:59`];
  }
  if (state.dateMode === 'last_week') {
    const mon = shiftYmd(today, -dow - 7);
    const sun = shiftYmd(mon, 6);
    return [`${mon} 00:00:00`, `${sun} 23:59:59`];
  }
  if (state.dateMode === 'this_month') {
    return [`${today.slice(0, 7)}-01 00:00:00`, `${today} 23:59:59`];
  }
  if (state.dateMode === 'last_month') {
    const firstThis = new Date(Date.UTC(y, m - 1, 1));
    const lastPrev = new Date(Date.UTC(y, m - 1, 0));
    const prevStart = new Date(Date.UTC(lastPrev.getUTCFullYear(), lastPrev.getUTCMonth(), 1)).toISOString().slice(0, 10);
    const prevEnd = lastPrev.toISOString().slice(0, 10);
    return [`${prevStart} 00:00:00`, `${prevEnd} 23:59:59`];
  }
  return ['', '\uffff'];
}

function applyGlobalFilters() {
  const [minOslo, maxOslo] = getDateWindow();
  const q = state.searchQuery.trim().toLowerCase();

  const filterByDate = (list) => list.filter((t) => {
    if (state.dateMode !== 'all') {
      if (!t.CreatedOslo || t.CreatedOslo < minOslo || t.CreatedOslo > maxOslo) return false;
    }
    return true;
  });

  const dateFilteredMain = filterByDate(state.allTasks);
  const dateFilteredSub = filterByDate(state.allSubTasks).filter(hasValidOperator);

  populateAssessmentCombo(state.viewMode === 'sub' ? dateFilteredSub : dateFilteredMain);

  const matchesSearch = (t, isSub) => {
    if (state.assessmentFilter !== 'ALL') {
      if (isSub) {
        if (t.SubAssessment !== state.assessmentFilter) return false;
      } else if (!t.AssessmentList.includes(state.assessmentFilter)) {
        return false;
      }
    }
    if (isSub && state.teamFilter !== 'ALL' && t.Team !== state.teamFilter) return false;
    if (q) {
      const hay =
        state.searchField === 'all'
          ? (isSub
              ? `${t.Key} ${t.ParentKey} ${t.Summary} ${t.Status} ${t.Assessment} ${t.Team} ${t.Operator} ${t.QC} ${t.ClientTAG} ${t.Client} ${t.Labels}`.toLowerCase()
              : `${t.Key} ${t.Summary} ${t.Status} ${t.Assessment} ${t.ClientTAG} ${t.Client} ${t.Company} ${t.Labels}`.toLowerCase())
          : String(t[state.searchField] || '').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  state.filteredTasks = dateFilteredMain.filter((t) => matchesSearch(t, false));
  state.filteredSubTasks = dateFilteredSub.filter((t) => matchesSearch(t, true));

  document.getElementById('btn-clear-filters').hidden =
    state.dateMode === 'all' && state.assessmentFilter === 'ALL' && state.teamFilter === 'ALL' && !q;

  if (state.viewMode === 'sub') {
    renderSubTab1();
    renderSubTab2();
    renderSubTab3();
    renderSubTab4();
    renderSubTab5();
  } else {
    renderTab1();
    renderTab2();
    renderTab3();
    renderTab4();
  }
}

function isDoneStatus(s) {
  return /done|closed|resolved|deliver|completed/i.test(s);
}

function isDeviation(t) {
  return /correction|deviation|reject/i.test(t.Assessment) || /correction|deviation|re-edit/i.test(t.Labels);
}

/* ---------------- TAB 1: Status Analysis ---------------- */
function renderTab1() {
  const tasks = state.filteredTasks;
  const resolvedCount = tasks.filter((t) => isDoneStatus(t.Status)).length;
  const devCount = tasks.filter(isDeviation).length;

  document.getElementById('t1-total').textContent = tasks.length.toLocaleString();
  document.getElementById('t1-resolved').textContent = resolvedCount.toLocaleString();
  document.getElementById('t1-resolved-meta').textContent = `${tasks.length ? ((resolvedCount / tasks.length) * 100).toFixed(1) : 0}% resolved`;
  document.getElementById('t1-deviations').textContent = devCount.toLocaleString();

  let base = tasks;
  if (state.t1CardFilter === 'resolved') base = base.filter((t) => isDoneStatus(t.Status));
  else if (state.t1CardFilter === 'deviations') base = base.filter(isDeviation);

  const isStatusMode = state.t1GroupBy === 'Status';
  document.getElementById('t1-left-title').textContent =
    isStatusMode ? 'Task Count per Jira Status' : 'Task Count per Assessment Point';

  let summary;
  if (isStatusMode) {
    summary = groupCounts(base, (t) => t.Status);
  } else {
    const map = new Map();
    for (const t of base) {
      for (const a of t.AssessmentList) map.set(a, (map.get(a) || 0) + 1);
    }
    summary = [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }

  renderSummaryTable('t1-summary-container', summary, base.length, state.t1RowFilter, (name) => {
    state.t1RowFilter = state.t1RowFilter === name ? null : name;
    renderTab1();
  });

  const rightRows = state.t1RowFilter
    ? base.filter((t) => (isStatusMode ? t.Status === state.t1RowFilter : t.AssessmentList.includes(state.t1RowFilter)))
    : base;
  const parts = [];
  if (state.t1CardFilter) parts.push(`Card: ${state.t1CardFilter}`);
  if (state.t1RowFilter) parts.push(`${state.t1GroupBy}: ${state.t1RowFilter}`);
  document.getElementById('t1-filter-status').textContent = parts.length ? `Active Filter: ${parts.join(' · ')}` : '';
  document.getElementById('t1-right-count').textContent = `${rightRows.length.toLocaleString()} tasks (showing up to 250)`;

  renderTaskDetailTable('t1-tasks-container', 't1-tasks-table', rightRows.slice(0, 250), [
    { key: 'CreatedMs', label: 'Created Date', type: 'number' },
    { key: 'Key', label: 'Key', type: 'text' },
    { key: 'Summary', label: 'Summary', type: 'text' },
    { key: 'Labels', label: 'Labels', type: 'text' },
    { key: 'Status', label: 'Status', type: 'text' },
    { key: 'Assessment', label: 'Assessment Point', type: 'text' },
    { key: 'Client_Combined', label: 'Client', type: 'text' },
    { key: 'Company', label: 'Company', type: 'text' },
    { key: 'HDR', label: 'RE-Photo-HDR', type: 'number' },
    { key: 'Basic', label: 'RE-Photo-basic', type: 'number' },
  ]);
}

/* ---------------- TAB 2: Filter Labels ---------------- */
function renderTab2() {
  const exploded = [];
  for (const t of state.filteredTasks) {
    for (const lbl of t.LabelList) exploded.push({ label: lbl, task: t });
  }

  const word = state.t2WordSearch.trim().toLowerCase();
  const countsMap = new Map();
  for (const row of exploded) {
    if (word && !row.label.toLowerCase().includes(word)) continue;
    countsMap.set(row.label, (countsMap.get(row.label) || 0) + 1);
  }
  const summary = [...countsMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const select = document.getElementById('label-select');
  const prev = state.t2LabelFilter;
  select.replaceChildren(
    new Option('All Labels', 'ALL'),
    ...summary.map((s) => new Option(`${s.name} (${s.count})`, s.name))
  );
  select.value = summary.some((s) => s.name === prev) ? prev : 'ALL';
  state.t2LabelFilter = select.value;

  renderSummaryTable('t2-labels-container', summary, Math.max(1, state.filteredTasks.length), state.t2LabelFilter === 'ALL' ? null : state.t2LabelFilter, (name) => {
    state.t2LabelFilter = state.t2LabelFilter === name ? 'ALL' : name;
    renderTab2();
  }, 'Label Name');

  const seen = new Set();
  const matchingTasks = [];
  for (const r of exploded) {
    if (word && !r.label.toLowerCase().includes(word)) continue;
    if (state.t2LabelFilter !== 'ALL' && r.label !== state.t2LabelFilter) continue;
    if (!seen.has(r.task.Key)) {
      seen.add(r.task.Key);
      matchingTasks.push(r.task);
    }
  }

  document.getElementById('t2-right-count').textContent = `${matchingTasks.length.toLocaleString()} tasks (up to 250)`;
  renderLabelsTaskTable('t2-tasks-container', matchingTasks.slice(0, 250));
}

/* ---------------- TAB 3: Client / Client TAG ---------------- */
function renderTab3() {
  const tasks = state.filteredTasks;
  const field = state.t3GroupBy;
  document.getElementById('t3-left-title').textContent =
    field === 'Client_Combined' ? 'Breakdown by Client / Client TAG' : 'Breakdown by Company';

  const map = new Map();
  let unassigned = 0;
  for (const t of tasks) {
    const k = t[field] || 'Unassigned';
    if (k === 'Unassigned') unassigned += 1;
    const cur = map.get(k) || { name: k, count: 0, output: 0 };
    cur.count += 1;
    cur.output += t.Output;
    map.set(k, cur);
  }
  const items = [...map.values()].sort((a, b) => b.count - a.count);

  document.getElementById('t3-entities').textContent = items.length.toLocaleString();
  document.getElementById('t3-top-entity').textContent = items[0] ? items[0].name : '-';
  document.getElementById('t3-top-meta').textContent = items[0] ? `${items[0].count.toLocaleString()} tasks` : 'Highest volume';
  document.getElementById('t3-unassigned').textContent = unassigned.toLocaleString();

  renderClientSummaryTable('t3-summary-container', items, tasks.length, tasks.reduce((s, t) => s + t.Output, 0));

  const rightRows = state.t3RowFilter ? tasks.filter((t) => t[field] === state.t3RowFilter) : tasks;
  document.getElementById('t3-filter-status').textContent = state.t3RowFilter ? `Selected: ${state.t3RowFilter}` : '';
  document.getElementById('t3-right-count').textContent = `${rightRows.length.toLocaleString()} tasks (showing up to 250)`;

  renderTaskDetailTable('t3-tasks-container', 't3-tasks-table', rightRows.slice(0, 250), [
    { key: 'CreatedMs', label: 'Created', type: 'number' },
    { key: 'Key', label: 'Key', type: 'text' },
    { key: 'Summary', label: 'Summary', type: 'text' },
    { key: 'Labels', label: 'Labels', type: 'text' },
    { key: 'Assessment', label: 'Assessment Point', type: 'text' },
    { key: 'Client_Combined', label: 'Client', type: 'text' },
    { key: 'Company', label: 'Company', type: 'text' },
    { key: 'HDR', label: 'RE-Photo-HDR', type: 'number' },
    { key: 'Basic', label: 'RE-Photo-basic', type: 'number' },
    { key: 'Status', label: 'Status', type: 'text' },
  ]);
}

/* ---------------- TAB 4: Data Management ---------------- */
function renderTab4() {
  const total = state.allTasks.length;
  const photos = state.allTasks.reduce((s, t) => s + t.Output, 0);
  document.getElementById('dm-stats').innerHTML = `
    <strong>Total Stored Tasks:</strong> ${total.toLocaleString()}<br>
    <strong>Total Photo Output:</strong> ${photos.toLocaleString()}<br>
    <strong>Currently Filtered View:</strong> ${state.filteredTasks.length.toLocaleString()} tasks
  `;

  const monthMap = new Map();
  for (const t of state.allTasks) {
    const ym = t.CreatedOslo ? t.CreatedOslo.slice(0, 7) : 'Unknown';
    const cur = monthMap.get(ym) || { name: ym, count: 0, output: 0 };
    cur.count += 1;
    cur.output += t.Output;
    monthMap.set(ym, cur);
  }
  const months = [...monthMap.values()].sort((a, b) => collator.compare(b.name, a.name));

  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Monthly breakdown');
  wrap.innerHTML = `
    <table class="m3-table">
      <thead><tr><th>Month</th><th>Task Count</th><th>Total Photos</th><th>Share (%)</th></tr></thead>
      <tbody>
        ${months.map((m) => `<tr><td>${escapeHtml(m.name)}</td><td>${m.count.toLocaleString()}</td><td>${m.output.toLocaleString()}</td><td>${total ? ((m.count / total) * 100).toFixed(1) : 0}%</td></tr>`).join('')}
      </tbody>
    </table>
  `;
  addTableFullscreenControl(wrap, 'Monthly database breakdown', 'dm-monthly-container');
  document.getElementById('dm-monthly-container').replaceChildren(wrap);
}

/* ---------------- Shared Table Renderers ---------------- */
function addTableFullscreenControl(wrap, label, containerId) {
  const card = document.getElementById(containerId).closest('.pane-card');
  const header = card?.querySelector('.card-header');
  if (!card || !header) return;

  card.classList.add('fullscreen-table');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'table-fullscreen-button';
  button.setAttribute('aria-label', `Open ${label} in fullscreen`);
  button.title = `Open ${label} in fullscreen`;
  button.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" />
    </svg>
  `;

  const hint = header.querySelector('.card-hint');
  let actions;
  if (hint) {
    actions = hint.parentElement.classList.contains('table-header-actions')
      ? hint.parentElement
      : document.createElement('div');
    actions.classList.add('table-header-actions');
    if (!hint.parentElement.classList.contains('table-header-actions')) {
      hint.after(actions);
      actions.appendChild(hint);
    }
  } else {
    actions = header.querySelector('.btn-row') || header;
  }
  actions.querySelector('.table-fullscreen-button')?.remove();
  actions.appendChild(button);
}

function setupTableFullscreen() {
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('.table-fullscreen-button');
    if (!button) return;

    const wrap = button.closest('.fullscreen-table');
    if (!wrap) return;
    try {
      if (document.fullscreenElement === wrap) {
        await document.exitFullscreen();
      } else {
        await wrap.requestFullscreen();
      }
    } catch (err) {
      showToast(`Could not change table fullscreen: ${err.message || String(err)}`);
    }
  });

  document.addEventListener('fullscreenchange', () => {
    for (const button of document.querySelectorAll('.table-fullscreen-button')) {
      const active = button.closest('.fullscreen-table') === document.fullscreenElement;
      button.setAttribute('aria-label', active ? 'Exit fullscreen view' : 'Open table in fullscreen');
      button.title = active ? 'Exit fullscreen' : 'Open table in fullscreen';
      button.innerHTML = active
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v5H3m18 0h-5V3M3 16h5v5m8 0v-5h5" /></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" /></svg>`;
    }
  });
}

function groupCounts(tasks, keyFn) {
  const map = new Map();
  for (const t of tasks) {
    const k = keyFn(t) || 'Unknown';
    map.set(k, (map.get(k) || 0) + 1);
  }
  return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

function renderSummaryTable(containerId, items, totalCount, selectedName, onRowClick, firstColLabel = 'Status / Category') {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', firstColLabel);

  const table = document.createElement('table');
  table.className = 'm3-table';
  table.innerHTML = `<thead><tr><th>${firstColLabel}</th><th>Task Count</th><th>Share (%)</th></tr></thead>`;
  const tbody = document.createElement('tbody');

  for (const item of items) {
    const tr = document.createElement('tr');
    if (selectedName === item.name) tr.className = 'selected-row';
    const pct = totalCount ? ((item.count / totalCount) * 100).toFixed(1) : '0.0';
    tr.innerHTML = `<td>${escapeHtml(item.name)}</td><td>${item.count.toLocaleString()}</td><td>${pct}%</td>`;
    tr.addEventListener('click', () => onRowClick(item.name));
    tbody.appendChild(tr);
  }

  const tfoot = document.createElement('tfoot');
  tfoot.innerHTML = `<tr><td>Total</td><td>${items.reduce((s, i) => s + i.count, 0).toLocaleString()}</td><td>100.0%</td></tr>`;
  table.append(tbody, tfoot);
  wrap.appendChild(table);
  document.getElementById(containerId).replaceChildren(wrap);
}

function renderClientSummaryTable(containerId, items, totalTasks, totalOutput) {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Client or Company summary');

  const table = document.createElement('table');
  table.className = 'm3-table';
  const col1 = state.t3GroupBy === 'Client_Combined' ? 'Client / Client TAG' : 'Company';
  table.innerHTML = `<thead><tr><th>${col1}</th><th>Task Count</th><th>% Task Share</th><th>Total Output</th><th>% Output Share</th></tr></thead>`;
  const tbody = document.createElement('tbody');

  for (const item of items) {
    const tr = document.createElement('tr');
    if (state.t3RowFilter === item.name) tr.className = 'selected-row';
    const tPct = totalTasks ? ((item.count / totalTasks) * 100).toFixed(1) : '0.0';
    const oPct = totalOutput ? ((item.output / totalOutput) * 100).toFixed(1) : '0.0';
    tr.innerHTML = `<td>${escapeHtml(item.name)}</td><td>${item.count.toLocaleString()}</td><td>${tPct}%</td><td>${item.output.toLocaleString()}</td><td>${oPct}%</td>`;
    tr.addEventListener('click', () => {
      state.t3RowFilter = state.t3RowFilter === item.name ? null : item.name;
      renderTab3();
    });
    tbody.appendChild(tr);
  }

  const tfoot = document.createElement('tfoot');
  tfoot.innerHTML = `<tr><td>Total</td><td>${totalTasks.toLocaleString()}</td><td>100.0%</td><td>${totalOutput.toLocaleString()}</td><td>100.0%</td></tr>`;
  table.append(tbody, tfoot);
  wrap.appendChild(table);
  document.getElementById(containerId).replaceChildren(wrap);
}

function renderLabelsTaskTable(containerId, rows) {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Tasks matching label');

  const table = document.createElement('table');
  table.className = 'm3-table wide-table';
  table.innerHTML = `<thead><tr><th>Created Date</th><th>Key</th><th>Summary</th><th>Labels</th><th>Status</th><th>Client</th></tr></thead>`;
  const tbody = document.createElement('tbody');

  for (const t of rows) {
    const tr = document.createElement('tr');
    tr.className = 'task-row';
    const stClass = isDoneStatus(t.Status) ? 'done' : 'active';
    const createdStr = t.CreatedOslo ? t.CreatedOslo.slice(0, 16) : '—';
    tr.innerHTML = `
      <td data-label="Created Date">${createdStr}</td>
      <td data-label="Key"><a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(t.Key)}" target="_blank" rel="noopener">${escapeHtml(t.Key)}</a></td>
      <td data-label="Summary">${escapeHtml(t.Summary)}</td>
      <td data-label="Labels">${escapeHtml(t.Labels)}</td>
      <td data-label="Status"><span class="status-pill ${stClass}">${escapeHtml(t.Status)}</span></td>
      <td data-label="Client">${escapeHtml(t.Client_Combined)}</td>
    `;
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  document.getElementById(containerId).replaceChildren(wrap);
  addTableFullscreenControl(wrap, 'tasks matching label', containerId);
}

function renderTaskDetailTable(containerId, tableId, rows, cols) {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Detailed assignments list');

  const table = document.createElement('table');
  table.className = 'm3-table wide-table';
  table.id = tableId;

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const col of cols) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.dataset.type = col.type;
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
    const stClass = isDoneStatus(t.Status) ? 'done' : 'active';
    const createdStr = t.CreatedOslo ? t.CreatedOslo.slice(0, 16) : '—';

    tr.innerHTML = cols.map((c) => {
      if (c.key === 'Key') {
        return `<td data-label="Key" data-value="${escapeHtml(t.Key)}"><a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(t.Key)}" target="_blank" rel="noopener">${escapeHtml(t.Key)}</a></td>`;
      }
      if (c.key === 'Status') {
        return `<td data-label="Status"><span class="status-pill ${stClass}">${escapeHtml(t.Status)}</span></td>`;
      }
      if (c.key === 'CreatedMs') {
        return `<td data-label="${c.label}" data-value="${t.CreatedMs}">${createdStr}</td>`;
      }
      if (c.type === 'number') {
        return `<td data-label="${c.label}" data-value="${t[c.key]}">${t[c.key]}</td>`;
      }
      return `<td data-label="${c.label}">${escapeHtml(t[c.key])}</td>`;
    }).join('');

    const detailTr = document.createElement('tr');
    detailTr.className = 'detail-row';
    detailTr.hidden = !state.expandedKeys.has(t.Key);
    detailTr.innerHTML = `
      <td colspan="${cols.length}">
        <div class="detail-grid">
          <div class="detail-kv"><strong>Labels</strong><span>${escapeHtml(t.Labels)}</span></div>
          <div class="detail-kv"><strong>Total Photos</strong><span>${t.Output} (${t.HDR} HDR + ${t.Basic} Basic)</span></div>
          <div class="detail-kv"><strong>Deadline, Post-production</strong><span>${t.Deadline ? escapeHtml(t.Deadline) : '—'}</span></div>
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

  attachTableSort(table, true);

  wrap.appendChild(table);
  document.getElementById(containerId).replaceChildren(wrap);
  addTableFullscreenControl(wrap, 'detailed assignments', containerId);
}

function sortableTh(label, type = 'text') {
  return `<th scope="col" data-type="${type}"><button type="button" class="sort-hdr-btn" data-sort="1" aria-description="Sortable"><span>${escapeHtml(label)}</span><span class="sort-indicator" aria-hidden="true"></span></button></th>`;
}

function attachTableSort(table, hasDetailRows = false) {
  const tbody = table.tBodies[0];
  if (!tbody || !table.tHead) return;

  const handleSort = (button) => {
    const th = button.closest('th');
    const nextDir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    for (const h of table.tHead.rows[0].cells) h.removeAttribute('aria-sort');
    th.setAttribute('aria-sort', nextDir);

    const pairs = [];
    const bodyRows = [...tbody.rows];
    if (hasDetailRows) {
      for (let i = 0; i < bodyRows.length; i += 2) pairs.push([bodyRows[i], bodyRows[i + 1]]);
    } else {
      for (let i = 0; i < bodyRows.length; i++) pairs.push([bodyRows[i], null]);
    }

    const idx = th.cellIndex;
    const type = th.dataset.type || 'text';
    const factor = nextDir === 'ascending' ? 1 : -1;
    const val = (row) => row.cells[idx]?.dataset.value ?? row.cells[idx]?.textContent.trim() ?? '';

    pairs.sort((a, b) => factor * (type === 'number' ? Number(val(a[0])) - Number(val(b[0])) : collator.compare(val(a[0]), val(b[0]))));

    const move = typeof tbody.moveBefore === 'function' ? (n) => tbody.moveBefore(n, null) : (n) => tbody.appendChild(n);
    for (const [m, d] of pairs) { move(m); if (d) move(d); }
    const sr = document.getElementById('sr-status');
    if (sr) sr.textContent = `Sorted by ${button.textContent.trim()}, ${nextDir}`;
  };

  table.addEventListener('command', (e) => { if (e.command === '--sort') handleSort(e.source); });
  for (const b of table.tHead.querySelectorAll('button[data-sort], button[command="--sort"]')) {
    if (b.dataset.sortWired) continue;
    b.dataset.sortWired = '1';
    if (b.dataset.sort || !('commandForElement' in HTMLButtonElement.prototype)) {
      b.addEventListener('click', () => handleSort(b));
    }
  }
}

/* ---------------- Controls & Wiring ---------------- */
function setupModeSwitcher() {
  const mainBtn = document.getElementById('mode-main-btn');
  const subBtn = document.getElementById('mode-sub-btn');
  const mainWs = document.getElementById('main-workspace');
  const subWs = document.getElementById('sub-workspace');
  const teamWrap = document.getElementById('team-filter-wrap');
  const titleEl = document.getElementById('app-title');

  const setMode = (mode) => {
    state.viewMode = mode;
    const isSub = mode === 'sub';
    mainBtn.setAttribute('aria-pressed', String(!isSub));
    subBtn.setAttribute('aria-pressed', String(isSub));
    mainWs.hidden = isSub;
    subWs.hidden = !isSub;
    teamWrap.hidden = !isSub;
    titleEl.textContent = isSub
      ? 'Jira Sub-Task Deviation Follow-Up Analyzer'
      : 'Jira Main Task Deviation Follow-Up Analyzer';
    syncInputsFromDateMode();
    applyGlobalFilters();
    logAction('Client', 'INFO', 'modeSwitch', `Switched to ${isSub ? 'Sub-Tasks' : 'Main Tasks'}`);
  };

  mainBtn.addEventListener('click', () => setMode('main'));
  subBtn.addEventListener('click', () => setMode('sub'));
}

function setupTabs(rootSelector) {
  const root = document.querySelector(rootSelector);
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];

  const selectTab = (selected) => {
    state.activeTabId = selected.id;
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab === selected));
    for (const panel of panels) {
      if (panel.getAttribute('aria-labelledby') === selected.id) {
        panel.hidden = false;
        panel.tabIndex = 0;
      } else {
        panel.setAttribute('hidden', 'until-found');
        panel.removeAttribute('tabindex');
      }
    }
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (e) => {
      const idx = tabs.indexOf(tab);
      if (e.key === 'ArrowRight') { const n = tabs[(idx + 1) % tabs.length]; n.focus(); selectTab(n); }
      else if (e.key === 'ArrowLeft') { const p = tabs[(idx - 1 + tabs.length) % tabs.length]; p.focus(); selectTab(p); }
    });
  }
  for (const panel of panels) {
    panel.addEventListener('beforematch', () => {
      const t = document.getElementById(panel.getAttribute('aria-labelledby'));
      if (t) selectTab(t);
    });
  }
}

function syncInputsFromDateMode() {
  const startEl = document.getElementById('date-start');
  const endEl = document.getElementById('date-end');
  if (state.dateMode === 'custom') return;

  if (state.dateMode === 'all') {
    const src = state.viewMode === 'sub' ? state.allSubTasks : state.allTasks;
    const dates = src.map((t) => t.CreatedOslo?.slice(0, 10)).filter(Boolean).sort();
    startEl.value = dates[0] || '';
    endEl.value = dates[dates.length - 1] || getOsloTodayYmd();
    return;
  }

  const [minOslo, maxOslo] = getDateWindow();
  startEl.value = minOslo ? minOslo.slice(0, 10) : '';
  endEl.value = maxOslo && maxOslo !== '\uffff' ? maxOslo.slice(0, 10) : '';
}

function setupGlobalFilters() {
  const dateMode = document.getElementById('date-mode');
  const startEl = document.getElementById('date-start');
  const endEl = document.getElementById('date-end');
  const searchInput = document.getElementById('search-input');

  dateMode.addEventListener('change', () => {
    state.dateMode = dateMode.value;
    syncInputsFromDateMode();
    if (state.dateMode !== 'custom') {
      applyGlobalFilters();
    }
  });

  const onManualDateEdit = () => {
    state.dateMode = 'custom';
    dateMode.value = 'custom';
  };
  startEl.addEventListener('change', onManualDateEdit);
  endEl.addEventListener('change', onManualDateEdit);

  document.getElementById('team-filter').addEventListener('change', (e) => {
    state.teamFilter = e.target.value;
    applyGlobalFilters();
  });
  document.getElementById('assessment-filter').addEventListener('change', (e) => {
    state.assessmentFilter = e.target.value;
    applyGlobalFilters();
  });
  document.getElementById('search-field').addEventListener('change', (e) => {
    state.searchField = e.target.value;
    applyGlobalFilters();
  });

  const runSearch = () => {
    state.searchQuery = searchInput.value;
    applyGlobalFilters();
  };
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  });
  document.getElementById('btn-search-go').addEventListener('click', runSearch);

  document.getElementById('btn-clear-filters').addEventListener('click', () => {
    state.dateMode = 'all';
    state.teamFilter = 'ALL';
    state.assessmentFilter = 'ALL';
    state.searchQuery = '';
    dateMode.value = 'all';
    document.getElementById('team-filter').value = 'ALL';
    document.getElementById('assessment-filter').value = 'ALL';
    searchInput.value = '';
    syncInputsFromDateMode();
    applyGlobalFilters();
  });
}

function setupTabControls() {
  for (const btn of document.querySelectorAll('[data-t1-kpi]')) {
    btn.addEventListener('click', () => {
      const val = btn.dataset.t1Kpi;
      if (val === 'all') { state.t1CardFilter = null; state.t1RowFilter = null; }
      else { state.t1CardFilter = state.t1CardFilter === val ? null : val; state.t1RowFilter = null; }
      renderTab1();
    });
  }
  for (const btn of document.querySelectorAll('[data-t1-group]')) {
    btn.addEventListener('click', () => {
      state.t1GroupBy = btn.dataset.t1Group;
      state.t1RowFilter = null;
      updatePressed('[data-t1-group]', state.t1GroupBy, 't1Group');
      renderTab1();
    });
  }
  document.getElementById('label-word-search').addEventListener('input', (e) => {
    state.t2WordSearch = e.target.value;
    renderTab2();
  });
  document.getElementById('label-select').addEventListener('change', (e) => {
    state.t2LabelFilter = e.target.value;
    renderTab2();
  });
  for (const btn of document.querySelectorAll('[data-t3-group]')) {
    btn.addEventListener('click', () => {
      state.t3GroupBy = btn.dataset.t3Group;
      state.t3RowFilter = null;
      updatePressed('[data-t3-group]', state.t3GroupBy, 't3Group');
      renderTab3();
    });
  }
}

function updatePressed(selector, activeVal, datasetKey) {
  for (const b of document.querySelectorAll(selector)) {
    b.setAttribute('aria-pressed', String(b.dataset[datasetKey] === activeVal));
  }
}

function setupFetchDialog() {
  const dialog = document.getElementById('fetch-dialog');
  const startInput = document.getElementById('fetch-start');
  const endInput = document.getElementById('fetch-end');
  const set30d = () => {
    const now = new Date();
    const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    startInput.value = toLocalInputString(past, true);
    endInput.value = toLocalInputString(now, false);
  };
  set30d();
  document.getElementById('btn-fetch-30d').addEventListener('click', set30d);
  wireDialogPolyfills(dialog, document.getElementById('btn-open-fetch'));
  dialog.addEventListener('close', async () => {
    const v = dialog.returnValue;
    dialog.returnValue = '';
    if (v === 'fetch' && startInput.value && endInput.value) {
      await fetchFromAppsScript('sync', startInput.value.replace('T', ' '), endInput.value.replace('T', ' '));
    }
  });
}

function setupSettingsDialog() {
  const dialog = document.getElementById('settings-dialog');
  wireDialogPolyfills(dialog, document.getElementById('btn-settings'));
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
  document.getElementById('btn-load-demo').addEventListener('click', () => { loadDemoData(); dialog.close(); });
  dialog.addEventListener('close', async () => {
    const v = dialog.returnValue;
    dialog.returnValue = '';
    if (v === 'save') {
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

function wireDialogPolyfills(dialog, openBtn) {
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    openBtn?.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('[command="close"]')?.addEventListener('click', () => dialog.close());
  }
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressed = false;
    dialog.addEventListener('pointerdown', (e) => { pressed = outside(e); });
    dialog.addEventListener('pointerup', (e) => { if (pressed && outside(e)) dialog.close(); });
  }
}

function updateThemeButtons(activeTheme) {
  for (const b of document.querySelectorAll('.theme-btn')) {
    b.setAttribute('aria-pressed', String(b.dataset.theme === activeTheme));
  }
}

function setupActions() {
  document.getElementById('btn-refresh').addEventListener('click', () => fetchFromAppsScript('read'));
  document.getElementById('btn-dm-reload').addEventListener('click', () => fetchFromAppsScript('read'));
  document.getElementById('btn-dm-fetch-30d').addEventListener('click', () => fetchFromAppsScript('sync'));
  document.getElementById('btn-dm-load-logs').addEventListener('click', loadServerLogs);
  document.getElementById('btn-dm-clear-logs').addEventListener('click', () => {
    state.actionLogs = [];
    state.serverLogs = [];
    renderActionLogs();
  });
  document.getElementById('btn-export').addEventListener('click', exportCsv);
  document.getElementById('btn-copy').addEventListener('click', copyActiveTable);

  const backToTop = document.getElementById('btn-back-to-top');
  window.addEventListener('scroll', () => {
    backToTop.hidden = window.scrollY < 280;
  }, { passive: true });
  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

async function copyActiveTable() {
  const ws = document.getElementById(state.viewMode === 'sub' ? 'sub-workspace' : 'main-workspace');
  const panel = ws?.querySelector('[role="tabpanel"]:not([hidden])');
  const table = panel?.querySelector('table.wide-table') || panel?.querySelector('table');
  if (!table) return showToast('No table to copy.');
  const lines = [...table.rows].filter((r) => !r.hidden).map((r) => [...r.cells].map((c) => c.textContent.trim()).join('\t'));
  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    showToast('Copied table to clipboard!');
  } catch {
    showToast('Clipboard permission blocked.');
  }
}

function exportCsv() {
  const isSub = state.viewMode === 'sub';
  const rows = isSub ? state.filteredSubTasks : state.filteredTasks;
  if (!rows.length) return showToast('No tasks to export.');
  const cols = isSub
    ? ['Key', 'ParentKey', 'LinkedMainTasks', 'Summary', 'Status', 'Assessment', 'Team', 'Operator', 'QC', 'CPP', 'Assignee', 'ClientTAG', 'Client', 'Labels', 'Created']
    : ['Key', 'Summary', 'Status', 'Assessment', 'ClientTAG', 'Client', 'Company', 'HDR', 'Basic', 'Labels', 'Created', 'Deadline'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.join(','), ...rows.map((t) => cols.map((c) => esc(t[c])).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ai22_${isSub ? 'subtasks' : 'maintasks'}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(`Exported ${rows.length} ${isSub ? 'sub-tasks' : 'tasks'} to CSV.`);
}

/* ---------------- SUB-TASK WORKSPACE (5 TABS) ---------------- */
function setupSubTabControls() {
  for (const btn of document.querySelectorAll('[data-sub-t1-kpi]')) {
    btn.addEventListener('click', () => {
      const val = btn.dataset.subT1Kpi;
      if (val === 'all') { state.subT1CardFilter = null; state.subT1TeamFilter = null; }
      else { state.subT1CardFilter = state.subT1CardFilter === val ? null : val; }
      renderSubTab1();
    });
  }
  for (const btn of document.querySelectorAll('[data-sub-op-role]')) {
    btn.addEventListener('click', () => {
      state.subT2RoleFilter = btn.dataset.subOpRole;
      state.subT2OpFilter = null;
      updatePressed('[data-sub-op-role]', state.subT2RoleFilter, 'subOpRole');
      renderSubTab2();
    });
  }
  for (const btn of document.querySelectorAll('[data-sub-qc-role]')) {
    btn.addEventListener('click', () => {
      state.subT3RoleFilter = btn.dataset.subQcRole;
      state.subT3QcFilter = null;
      updatePressed('[data-sub-qc-role]', state.subT3RoleFilter, 'subQcRole');
      renderSubTab3();
    });
  }
  document.getElementById('sub-t4-label-word').addEventListener('input', (e) => {
    state.subT4LabelWord = e.target.value;
    renderSubTab4();
  });
  document.getElementById('sub-t4-label-select').addEventListener('change', (e) => {
    state.subT4LabelSelect = e.target.value;
    renderSubTab4();
  });
  document.getElementById('sub-t5-label-word').addEventListener('input', (e) => {
    state.subT5LabelWord = e.target.value;
    renderSubTab5();
  });
  document.getElementById('sub-t5-label-select').addEventListener('change', (e) => {
    state.subT5LabelSelect = e.target.value;
    renderSubTab5();
  });
}

function getPersonRoleBadges(name) {
  const s = String(name || '');
  let html = '';
  if (/\bTL\b/i.test(s)) html += '<span class="role-badge tl">TL</span>';
  if (/\bQS\b/i.test(s)) html += '<span class="role-badge qs">QS</span>';
  return html;
}

function matchesRoleFilter(name, roleFilter) {
  if (roleFilter === 'ALL') return true;
  const s = String(name || '');
  const isTl = /\bTL\b/i.test(s);
  const isQs = /\bQS\b/i.test(s);
  if (roleFilter === 'TL') return isTl;
  if (roleFilter === 'QS') return isQs;
  if (roleFilter === 'OP') return !isTl && !isQs;
  return true;
}

function renderRatePill(dev, total) {
  const pct = total ? (dev / total) * 100 : 0;
  const cls = pct <= 5 ? 'low' : pct <= 15 ? 'mid' : '';
  return `<span class="rate-pill ${cls}">${pct.toFixed(1)}%</span>`;
}

function topLabelsText(labelCounts, limit = 3) {
  return [...labelCounts.entries()]
    .filter(([lbl]) => lbl !== 'No Label')
    .sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]))
    .slice(0, limit)
    .map(([lbl, cnt]) => `${lbl} (${cnt})`)
    .join(', ') || 'No Label';
}

function aggregateSubByPerson(list, fieldKey) {
  const map = new Map();
  for (const t of list) {
    const name = t[fieldKey] || 'Unassigned';
    if (!map.has(name)) {
      map.set(name, { name, team: t.Team || 'Unassigned', total: 0, dev: 0, devLabels: new Map(), allLabels: new Map() });
    }
    const entry = map.get(name);
    entry.total++;
    const dev = isSubDeviation(t);
    if (dev) entry.dev++;
    for (const lbl of t.LabelList) {
      entry.allLabels.set(lbl, (entry.allLabels.get(lbl) || 0) + 1);
      if (dev) entry.devLabels.set(lbl, (entry.devLabels.get(lbl) || 0) + 1);
    }
  }
  return [...map.values()].sort((a, b) => b.dev - a.dev || b.total - a.total || collator.compare(a.name, b.name));
}

function renderSubTab1() {
  const list = state.filteredSubTasks;
  const devList = list.filter(isSubDeviation);
  const rate = list.length ? ((devList.length / list.length) * 100).toFixed(1) : '0.0';

  document.getElementById('sub-t1-total').textContent = list.length.toLocaleString();
  document.getElementById('sub-t1-deviations').textContent = devList.length.toLocaleString();
  document.getElementById('sub-t1-rate-meta').textContent = `${rate}% deviation rate (CPP < 0) · Click to filter`;

  const teamMap = new Map();
  const devLabelMap = new Map();
  for (const t of list) {
    const tm = t.Team || 'Unassigned';
    if (!teamMap.has(tm)) teamMap.set(tm, { team: tm, total: 0, dev: 0, devLabels: new Map() });
    const entry = teamMap.get(tm);
    entry.total++;
    const dev = isSubDeviation(t);
    if (dev) {
      entry.dev++;
      for (const lbl of t.LabelList) {
        if (lbl !== 'No Label') {
          entry.devLabels.set(lbl, (entry.devLabels.get(lbl) || 0) + 1);
          devLabelMap.set(lbl, (devLabelMap.get(lbl) || 0) + 1);
        }
      }
    }
  }

  const teamRows = [...teamMap.values()].sort((a, b) => {
    const ia = TEAM_ORDER.indexOf(a.team);
    const ib = TEAM_ORDER.indexOf(b.team);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return b.dev - a.dev;
  });

  const topTeam = [...teamRows].sort((a, b) => b.dev - a.dev)[0];
  document.getElementById('sub-t1-top-team').textContent = topTeam ? topTeam.team : '-';
  document.getElementById('sub-t1-top-team-meta').textContent = topTeam
    ? `${topTeam.dev} dev / ${topTeam.total} (${topTeam.total ? ((topTeam.dev / topTeam.total) * 100).toFixed(1) : 0}%)`
    : 'No data';

  const topLbl = [...devLabelMap.entries()].sort((a, b) => b[1] - a[1])[0];
  document.getElementById('sub-t1-top-label').textContent = topLbl ? topLbl[0] : '-';
  document.getElementById('sub-t1-top-label-meta').textContent = topLbl ? `${topLbl[1]} deviation sub-tasks` : 'No deviation labels';

  const leftEl = document.getElementById('sub-t1-teams-container');
  const tbodyRows = teamRows.map((r) => {
    const selected = state.subT1TeamFilter === r.team ? 'selected-row' : '';
    const pct = r.total ? ((r.dev / r.total) * 100).toFixed(1) : '0.0';
    return `<tr class="${selected}" data-team="${escapeHtml(r.team)}">
      <td><span class="team-pill">${escapeHtml(r.team)}</span></td>
      <td data-value="${r.total}">${r.total.toLocaleString()}</td>
      <td class="dev-num-cell" data-value="${r.dev}" data-dev-team="${escapeHtml(r.team)}" title="Click to filter deviations for ${escapeHtml(r.team)}"><span class="dev-click-pill ${r.dev > 0 ? 'has-dev' : ''}">${r.dev.toLocaleString()}</span></td>
      <td data-value="${pct}">${renderRatePill(r.dev, r.total)}</td>
    </tr>`;
  }).join('');

  leftEl.innerHTML = `<div class="table-wrapper"><table class="m3-table">
    <thead><tr>${sortableTh('Team')}${sortableTh('Total', 'number')}${sortableTh('Dev', 'number')}${sortableTh('Rate', 'number')}</tr></thead>
    <tbody>${tbodyRows || '<tr><td colspan="4">No sub-tasks in range</td></tr>'}</tbody>
    <tfoot><tr><td>Total</td><td>${list.length.toLocaleString()}</td><td>${devList.length.toLocaleString()}</td><td>${renderRatePill(devList.length, list.length)}</td></tr></tfoot>
  </table></div>`;
  attachTableSort(leftEl.querySelector('table'), false);

  for (const cell of leftEl.querySelectorAll('td[data-dev-team]')) {
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      const tm = cell.dataset.devTeam;
      const already = state.subT1TeamFilter === tm && state.subT1CardFilter === 'deviations';
      if (already) {
        state.subT1CardFilter = null;
      } else {
        state.subT1TeamFilter = tm;
        state.subT1CardFilter = 'deviations';
      }
      renderSubTab1();
    });
  }

  for (const tr of leftEl.querySelectorAll('tbody tr[data-team]')) {
    tr.addEventListener('click', () => {
      const tm = tr.dataset.team;
      if (state.subT1TeamFilter === tm && !state.subT1CardFilter) {
        state.subT1TeamFilter = null;
      } else {
        state.subT1TeamFilter = tm;
        state.subT1CardFilter = null;
      }
      renderSubTab1();
    });
  }

  let detailed = state.subT1CardFilter === 'deviations' ? devList : list;
  if (state.subT1TeamFilter) detailed = detailed.filter((t) => t.Team === state.subT1TeamFilter);

  const hints = [];
  if (state.subT1CardFilter === 'deviations') hints.push('Deviations only');
  if (state.subT1TeamFilter) hints.push(`Team: ${state.subT1TeamFilter}`);
  document.getElementById('sub-t1-filter-status').textContent = hints.length ? `Active: ${hints.join(' · ')}` : '';

  renderSubTasksTable('sub-t1-tasks-container', detailed, 'sub-t1-right-count');
}

function renderSubTab2() {
  const list = state.filteredSubTasks.filter((t) => matchesRoleFilter(t.Operator, state.subT2RoleFilter));
  const rows = aggregateSubByPerson(list, 'Operator');
  const leftEl = document.getElementById('sub-t2-ops-container');

  leftEl.innerHTML = `<div class="table-wrapper"><table class="m3-table">
    <thead><tr>${sortableTh('Responsible Operator')}${sortableTh('Team')}${sortableTh('Total', 'number')}${sortableTh('Dev', 'number')}${sortableTh('Rate', 'number')}${sortableTh('Top Relevant Labels')}</tr></thead>
    <tbody>${rows.map((r) => {
      const sel = state.subT2OpFilter === r.name ? 'selected-row' : '';
      const pct = r.total ? ((r.dev / r.total) * 100).toFixed(1) : '0.0';
      const lbls = topLabelsText(r.devLabels.size ? r.devLabels : r.allLabels, 3);
      return `<tr class="${sel}" data-person="${escapeHtml(r.name)}">
        <td data-value="${escapeHtml(r.name)}"><strong>${escapeHtml(r.name)}</strong>${getPersonRoleBadges(r.name)}</td>
        <td data-value="${escapeHtml(r.team)}"><span class="team-pill">${escapeHtml(r.team)}</span></td>
        <td data-value="${r.total}">${r.total.toLocaleString()}</td>
        <td class="dev-num-cell" data-value="${r.dev}" data-dev-op="${escapeHtml(r.name)}" title="Click to show only deviations for ${escapeHtml(r.name)}"><span class="dev-click-pill ${r.dev > 0 ? 'has-dev' : ''}">${r.dev.toLocaleString()}</span></td>
        <td data-value="${pct}">${renderRatePill(r.dev, r.total)}</td>
        <td class="wrap-cell">${escapeHtml(lbls)}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="6">No operators found</td></tr>'}</tbody>
  </table></div>`;
  attachTableSort(leftEl.querySelector('table'), false);

  for (const cell of leftEl.querySelectorAll('td[data-dev-op]')) {
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = cell.dataset.devOp;
      const already = state.subT2OpFilter === p && state.subT2DevOnly;
      if (already) state.subT2DevOnly = false;
      else { state.subT2OpFilter = p; state.subT2DevOnly = true; }
      renderSubTab2();
    });
  }

  for (const tr of leftEl.querySelectorAll('tbody tr[data-person]')) {
    tr.addEventListener('click', () => {
      const p = tr.dataset.person;
      if (state.subT2OpFilter === p && !state.subT2DevOnly) state.subT2OpFilter = null;
      else { state.subT2OpFilter = p; state.subT2DevOnly = false; }
      renderSubTab2();
    });
  }

  let detailed = state.subT2OpFilter ? list.filter((t) => t.Operator === state.subT2OpFilter) : list;
  if (state.subT2DevOnly) detailed = detailed.filter(isSubDeviation);
  document.getElementById('sub-t2-filter-status').textContent = state.subT2OpFilter
    ? `Operator: ${state.subT2OpFilter}${state.subT2DevOnly ? ' · Deviations only' : ''}`
    : '';
  renderSubTasksTable('sub-t2-tasks-container', detailed, 'sub-t2-right-count');
}

function renderSubTab3() {
  const list = state.filteredSubTasks.filter((t) => matchesRoleFilter(t.QC, state.subT3RoleFilter));
  const rows = aggregateSubByPerson(list, 'QC');
  const leftEl = document.getElementById('sub-t3-qc-container');

  leftEl.innerHTML = `<div class="table-wrapper"><table class="m3-table">
    <thead><tr>${sortableTh('Quality Controller')}${sortableTh('Team')}${sortableTh('Checked', 'number')}${sortableTh('Dev', 'number')}${sortableTh('Rate', 'number')}${sortableTh('Top Relevant Labels')}</tr></thead>
    <tbody>${rows.map((r) => {
      const sel = state.subT3QcFilter === r.name ? 'selected-row' : '';
      const pct = r.total ? ((r.dev / r.total) * 100).toFixed(1) : '0.0';
      const lbls = topLabelsText(r.devLabels.size ? r.devLabels : r.allLabels, 3);
      return `<tr class="${sel}" data-person="${escapeHtml(r.name)}">
        <td data-value="${escapeHtml(r.name)}"><strong>${escapeHtml(r.name)}</strong>${getPersonRoleBadges(r.name)}</td>
        <td data-value="${escapeHtml(r.team)}"><span class="team-pill">${escapeHtml(r.team)}</span></td>
        <td data-value="${r.total}">${r.total.toLocaleString()}</td>
        <td class="dev-num-cell" data-value="${r.dev}" data-dev-qc="${escapeHtml(r.name)}" title="Click to show only deviations for ${escapeHtml(r.name)}"><span class="dev-click-pill ${r.dev > 0 ? 'has-dev' : ''}">${r.dev.toLocaleString()}</span></td>
        <td data-value="${pct}">${renderRatePill(r.dev, r.total)}</td>
        <td class="wrap-cell">${escapeHtml(lbls)}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="6">No quality controllers found</td></tr>'}</tbody>
  </table></div>`;
  attachTableSort(leftEl.querySelector('table'), false);

  for (const cell of leftEl.querySelectorAll('td[data-dev-qc]')) {
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = cell.dataset.devQc;
      const already = state.subT3QcFilter === p && state.subT3DevOnly;
      if (already) state.subT3DevOnly = false;
      else { state.subT3QcFilter = p; state.subT3DevOnly = true; }
      renderSubTab3();
    });
  }

  for (const tr of leftEl.querySelectorAll('tbody tr[data-person]')) {
    tr.addEventListener('click', () => {
      const p = tr.dataset.person;
      if (state.subT3QcFilter === p && !state.subT3DevOnly) state.subT3QcFilter = null;
      else { state.subT3QcFilter = p; state.subT3DevOnly = false; }
      renderSubTab3();
    });
  }

  let detailed = state.subT3QcFilter ? list.filter((t) => t.QC === state.subT3QcFilter) : list;
  if (state.subT3DevOnly) detailed = detailed.filter(isSubDeviation);
  document.getElementById('sub-t3-filter-status').textContent = state.subT3QcFilter
    ? `QC: ${state.subT3QcFilter}${state.subT3DevOnly ? ' · Deviations only' : ''}`
    : '';
  renderSubTasksTable('sub-t3-tasks-container', detailed, 'sub-t3-right-count');
}

function renderSubLabelBreakdownTab({
  personField,
  personColLabel,
  wordSearch,
  selectedLabel,
  expandedSet,
  selectId,
  labelsContainerId,
  peopleContainerId,
  countId,
  statusId,
  onSelectLabel,
  rerender,
}) {
  // Always only count labels from sub-tasks with CPP < 0
  const devList = state.filteredSubTasks.filter(isSubDeviation);
  const labelMap = new Map();
  let totalMatches = 0;

  for (const t of devList) {
    for (const lbl of t.LabelList) {
      labelMap.set(lbl, (labelMap.get(lbl) || 0) + 1);
      totalMatches++;
    }
  }

  const selectEl = document.getElementById(selectId);
  const sortedLabels = [...labelMap.entries()].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]));
  selectEl.replaceChildren(
    new Option('All Deviation Labels', 'ALL'),
    ...sortedLabels.map(([lbl, cnt]) => new Option(`${lbl} (${cnt})`, lbl))
  );
  if ([...selectEl.options].some((o) => o.value === selectedLabel)) {
    selectEl.value = selectedLabel;
  } else {
    selectEl.value = 'ALL';
    onSelectLabel('ALL');
  }

  const activeLabel = selectEl.value;
  const word = wordSearch.trim().toLowerCase();
  const visibleLabels = sortedLabels.filter(([lbl]) => !word || lbl.toLowerCase().includes(word));

  const leftEl = document.getElementById(labelsContainerId);
  leftEl.innerHTML = `<div class="table-wrapper"><table class="m3-table">
    <thead><tr>${sortableTh('Label')}${sortableTh('Dev Tasks', 'number')}${sortableTh('Share %', 'number')}</tr></thead>
    <tbody>${visibleLabels.map(([lbl, cnt]) => {
      const sel = activeLabel === lbl ? 'selected-row' : '';
      const pct = totalMatches ? ((cnt / totalMatches) * 100).toFixed(1) : '0.0';
      return `<tr class="${sel}" data-lbl="${escapeHtml(lbl)}">
        <td data-value="${escapeHtml(lbl)}"><span class="team-pill">${escapeHtml(lbl)}</span></td>
        <td data-value="${cnt}">${cnt.toLocaleString()}</td>
        <td data-value="${pct}">${pct}%</td>
      </tr>`;
    }).join('') || '<tr><td colspan="3">No deviation labels (CPP &lt; 0)</td></tr>'}</tbody>
  </table></div>`;
  attachTableSort(leftEl.querySelector('table'), false);

  for (const tr of leftEl.querySelectorAll('tbody tr[data-lbl]')) {
    tr.addEventListener('click', () => {
      const lbl = tr.dataset.lbl;
      onSelectLabel(activeLabel === lbl ? 'ALL' : lbl);
      rerender();
    });
  }

  const matchingTasks = devList.filter((t) => {
    if (activeLabel !== 'ALL' && !t.LabelList.includes(activeLabel)) return false;
    if (word && !t.LabelList.some((l) => l.toLowerCase().includes(word))) return false;
    return true;
  });

  const personMap = new Map();
  for (const t of matchingTasks) {
    const person = t[personField] || 'Unassigned';
    if (!personMap.has(person)) {
      personMap.set(person, { person, team: t.Team, tasks: [], labelCounts: new Map() });
    }
    const g = personMap.get(person);
    g.tasks.push(t);
    for (const lbl of t.LabelList) {
      if (activeLabel !== 'ALL' && lbl !== activeLabel) continue;
      if (word && !lbl.toLowerCase().includes(word)) continue;
      g.labelCounts.set(lbl, (g.labelCounts.get(lbl) || 0) + 1);
    }
  }

  const groups = [...personMap.values()].sort((a, b) => b.tasks.length - a.tasks.length || collator.compare(a.person, b.person));
  document.getElementById(countId).textContent = `${groups.length} ${personColLabel.toLowerCase()}s · ${matchingTasks.length} deviation tasks · Click row to expand`;
  document.getElementById(statusId).textContent = activeLabel !== 'ALL' ? `Label: ${activeLabel}` : '';

  const rightEl = document.getElementById(peopleContainerId);
  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  const table = document.createElement('table');
  table.className = 'm3-table wide-table';
  table.innerHTML = `<thead><tr>
    ${sortableTh(personColLabel)}
    ${sortableTh('Team')}
    ${sortableTh('Count', 'number')}
    ${sortableTh('Matched Labels')}
  </tr></thead>`;

  const tbody = document.createElement('tbody');
  if (!groups.length) {
    tbody.innerHTML = '<tr><td colspan="4">No matching CPP &lt; 0 tasks</td></tr>';
  } else {
    for (const g of groups) {
      const isExpanded = expandedSet.has(g.person);
      const chevron = isExpanded ? '▼' : '▶';
      const labelsSummary = topLabelsText(g.labelCounts, 5);

      const tr = document.createElement('tr');
      tr.className = 'group-row';
      tr.innerHTML = `
        <td data-value="${escapeHtml(g.person)}"><span class="expand-chevron">${chevron}</span><strong>${escapeHtml(g.person)}</strong>${getPersonRoleBadges(g.person)}</td>
        <td data-value="${escapeHtml(g.team)}"><span class="team-pill">${escapeHtml(g.team)}</span></td>
        <td data-value="${g.tasks.length}"><span class="dev-click-pill has-dev">${g.tasks.length.toLocaleString()}</span></td>
        <td class="wrap-cell">${escapeHtml(labelsSummary)}</td>
      `;

      const nestedTr = document.createElement('tr');
      nestedTr.className = 'group-nested-row';
      nestedTr.hidden = !isExpanded;
      nestedTr.innerHTML = `<td colspan="4">
        <div class="nested-subtable-wrap">
          <table class="m3-table">
            <thead><tr><th>Created Date</th><th>Key</th><th>Summary</th><th>Labels</th><th>CPP</th><th>Client</th><th>Parent / Linked IPG</th></tr></thead>
            <tbody>${g.tasks.map((t) => {
              const linkedRaw = t.LinkedMainTasks || t.ParentKey || '';
              const linkedArr = linkedRaw ? linkedRaw.split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [];
              const parentLink = linkedArr.length
                ? linkedArr.map((k) => `<a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(k)}" target="_blank" rel="noopener">${escapeHtml(k)}</a>`).join(', ')
                : '-';
              return `<tr>
                <td style="white-space:nowrap;">${escapeHtml(t.CreatedOslo ? t.CreatedOslo.slice(0, 16) : '')}</td>
                <td><a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(t.Key)}" target="_blank" rel="noopener">${escapeHtml(t.Key)}</a></td>
                <td class="wrap-cell">${escapeHtml(t.Summary)}</td>
                <td class="wrap-cell">${escapeHtml(t.Labels)}</td>
                <td><span class="rate-pill">${escapeHtml(String(t.CPP))}</span></td>
                <td>${escapeHtml(t.Client_Combined)}</td>
                <td>${parentLink}</td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>
      </td>`;

      tr.addEventListener('click', (e) => {
        if (e.target.closest('a')) return;
        if (expandedSet.has(g.person)) {
          expandedSet.delete(g.person);
          nestedTr.hidden = true;
          tr.querySelector('.expand-chevron').textContent = '▶';
        } else {
          expandedSet.add(g.person);
          nestedTr.hidden = false;
          tr.querySelector('.expand-chevron').textContent = '▼';
        }
      });

      tbody.append(tr, nestedTr);
    }
  }

  table.appendChild(tbody);
  if (groups.length) attachTableSort(table, true);
  wrap.appendChild(table);
  rightEl.replaceChildren(wrap);
  addTableFullscreenControl(wrap, 'people and matching tasks', peopleContainerId);
}

function renderSubTab4() {
  renderSubLabelBreakdownTab({
    personField: 'Operator',
    personColLabel: 'Responsible Operator',
    wordSearch: state.subT4LabelWord,
    selectedLabel: state.subT4LabelSelect,
    expandedSet: state.subT4Expanded,
    selectId: 'sub-t4-label-select',
    labelsContainerId: 'sub-t4-labels-container',
    peopleContainerId: 'sub-t4-ops-container',
    countId: 'sub-t4-right-count',
    statusId: 'sub-t4-filter-status',
    onSelectLabel: (v) => { state.subT4LabelSelect = v; },
    rerender: renderSubTab4,
  });
}

function renderSubTab5() {
  renderSubLabelBreakdownTab({
    personField: 'QC',
    personColLabel: 'Quality Controller',
    wordSearch: state.subT5LabelWord,
    selectedLabel: state.subT5LabelSelect,
    expandedSet: state.subT5Expanded,
    selectId: 'sub-t5-label-select',
    labelsContainerId: 'sub-t5-labels-container',
    peopleContainerId: 'sub-t5-qc-container',
    countId: 'sub-t5-right-count',
    statusId: 'sub-t5-filter-status',
    onSelectLabel: (v) => { state.subT5LabelSelect = v; },
    rerender: renderSubTab5,
  });
}

function renderSubTasksTable(containerId, tasks, countId) {
  const el = document.getElementById(containerId);
  const maxShow = 250;
  const shown = tasks.slice(0, maxShow);
  if (countId) {
    document.getElementById(countId).textContent = tasks.length > maxShow
      ? `${tasks.length.toLocaleString()} sub-tasks (showing ${maxShow})`
      : `${tasks.length.toLocaleString()} sub-tasks · Click header to sort · Click row to expand`;
  }

  const wrap = document.createElement('div');
  wrap.className = 'table-wrapper';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Detailed sub-tasks list');

  const table = document.createElement('table');
  table.className = 'm3-table wide-table';
  table.innerHTML = `<thead><tr>
    ${sortableTh('Created Date', 'number')}
    ${sortableTh('Key')}
    ${sortableTh('Summary')}
    ${sortableTh('Labels')}
    ${sortableTh('Responsible Operator')}
    ${sortableTh('Quality Controller')}
    ${sortableTh('CPP', 'number')}
    ${sortableTh('Client')}
    ${sortableTh('Status')}
    ${sortableTh('Assessment Point')}
    ${sortableTh('Team')}
    ${sortableTh('Parent / Linked IPG')}
  </tr></thead>`;

  const tbody = document.createElement('tbody');
  if (!shown.length) {
    tbody.innerHTML = '<tr><td colspan="12">No matching sub-tasks</td></tr>';
  } else {
    for (const t of shown) {
      const done = isDoneStatus(t.Status);
      const pillClass = done ? 'status-pill done' : 'status-pill active';
      const createdShort = t.CreatedOslo ? t.CreatedOslo.slice(0, 16) : '';
      const linkedRaw = t.LinkedMainTasks || t.ParentKey || '';
      const linkedArr = linkedRaw ? linkedRaw.split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [];
      const parentLink = linkedArr.length
        ? linkedArr.map((k) => `<a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(k)}" target="_blank" rel="noopener">${escapeHtml(k)}</a>`).join(', ')
        : '-';
      const cppDisp = t.CPP !== null ? String(t.CPP) : '—';
      const cppVal = t.CPP !== null ? t.CPP : 0;
      const cppHtml = t.CPP !== null && t.CPP < 0
        ? `<span class="rate-pill">${escapeHtml(cppDisp)}</span>`
        : escapeHtml(cppDisp);

      const tr = document.createElement('tr');
      tr.className = 'task-row';
      tr.dataset.key = t.Key;
      tr.innerHTML = `
        <td data-label="Created Date" data-value="${t.CreatedMs}">${escapeHtml(createdShort)}</td>
        <td data-label="Key" data-value="${escapeHtml(t.Key)}"><a class="jira-link" href="${JIRA_BROWSE_BASE}${encodeURIComponent(t.Key)}" target="_blank" rel="noopener">${escapeHtml(t.Key)}</a></td>
        <td data-label="Summary" class="wrap-cell">${escapeHtml(t.Summary)}</td>
        <td data-label="Labels" class="wrap-cell">${escapeHtml(t.Labels)}</td>
        <td data-label="Responsible Operator" data-value="${escapeHtml(t.Operator)}" class="wrap-cell">${escapeHtml(t.Operator)}${getPersonRoleBadges(t.Operator)}</td>
        <td data-label="Quality Controller" data-value="${escapeHtml(t.QC)}" class="wrap-cell">${escapeHtml(t.QC)}${getPersonRoleBadges(t.QC)}</td>
        <td data-label="CPP" data-value="${cppVal}">${cppHtml}</td>
        <td data-label="Client">${escapeHtml(t.Client_Combined)}</td>
        <td data-label="Status" data-value="${escapeHtml(t.Status)}"><span class="${pillClass}">${escapeHtml(t.Status)}</span></td>
        <td data-label="Assessment Point" class="wrap-cell">${escapeHtml(t.Assessment)}</td>
        <td data-label="Team" data-value="${escapeHtml(t.Team)}"><span class="team-pill">${escapeHtml(t.Team)}</span></td>
        <td data-label="Parent / Linked IPG" data-value="${escapeHtml(linkedRaw)}">${parentLink}</td>
      `;

      const detailTr = document.createElement('tr');
      detailTr.className = 'detail-row';
      detailTr.hidden = !state.expandedKeys.has(t.Key);
      detailTr.innerHTML = `<td colspan="12">
        <div class="detail-grid">
          <div class="detail-kv"><strong>Parent / Linked IPG</strong><span>${parentLink}</span></div>
          <div class="detail-kv"><strong>Responsible Operator</strong><span>${escapeHtml(t.Operator)}</span></div>
          <div class="detail-kv"><strong>Quality Controller</strong><span>${escapeHtml(t.QC)}</span></div>
          <div class="detail-kv"><strong>CPP</strong><span>${escapeHtml(cppDisp)}</span></div>
          <div class="detail-kv"><strong>Assignee</strong><span>${escapeHtml(t.Assignee)}</span></div>
          <div class="detail-kv"><strong>Labels</strong><span>${escapeHtml(t.Labels)}</span></div>
          <div class="detail-kv"><strong>Assessment Point</strong><span>${escapeHtml(t.Assessment)}</span></div>
          <div class="detail-kv"><strong>Client</strong><span>${escapeHtml(t.Client_Combined)}</span></div>
        </div>
      </td>`;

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
  }

  table.appendChild(tbody);
  if (shown.length) attachTableSort(table, true);
  wrap.appendChild(table);
  el.replaceChildren(wrap);
  addTableFullscreenControl(wrap, 'detailed sub-tasks', containerId);
}

function formatDateForJql(date, isStart) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${isStart ? '00:00' : '23:59'}`;
}

function toLocalInputString(date, isStart) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${isStart ? '00:00' : '23:59'}`;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

function logAction(source, status, action, detail) {
  state.actionLogs.unshift({
    ts: new Date().toISOString(),
    source,
    status,
    action,
    detail: String(detail || ''),
  });
  if (state.actionLogs.length > 200) state.actionLogs.length = 200;
  renderActionLogs();
}

async function loadServerLogs() {
  if (!state.webappUrl) return showToast('Apps Script URL not configured.');
  try {
    const url = new URL(state.webappUrl);
    url.searchParams.set('action', 'logs');
    if (state.appPin) url.searchParams.set('pin', state.appPin);
    const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Failed to load server logs');
    state.serverLogs = (data.logs || []).map((r) => ({
      ts: r.Timestamp || '',
      source: 'Sync_Logs',
      status: r.Status || '',
      action: r.Action || '',
      detail: [r['Range / Detail'], r.Message, r['Duration (s)'] ? `${r['Duration (s)']}s` : ''].filter(Boolean).join(' · '),
    }));
    renderActionLogs();
    showToast(`Loaded ${state.serverLogs.length} server log entries.`);
  } catch (err) {
    logAction('Client', 'ERROR', 'logs', err.message);
    showToast(`Failed to load server logs: ${err.message}`);
  }
}

function renderActionLogs() {
  const el = document.getElementById('dm-logs-container');
  if (!el) return;
  const combined = [...state.actionLogs, ...state.serverLogs]
    .sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
    .slice(0, 120);

  el.innerHTML = `<div class="table-wrapper"><table class="m3-table">
    <thead><tr><th>Timestamp</th><th>Source</th><th>Status</th><th>Action</th><th>Details</th></tr></thead>
    <tbody>${combined.map((l) => `<tr>
      <td style="white-space:nowrap;font-family:'JetBrains Mono',monospace;font-size:0.74rem;">${escapeHtml(String(l.ts).slice(0, 19).replace('T', ' '))}</td>
      <td><span class="team-pill">${escapeHtml(l.source)}</span></td>
      <td><span class="status-pill ${l.status === 'OK' ? 'done' : 'active'}">${escapeHtml(l.status)}</span></td>
      <td>${escapeHtml(l.action)}</td>
      <td class="wrap-cell">${escapeHtml(l.detail)}</td>
    </tr>`).join('') || '<tr><td colspan="5">No actions logged yet</td></tr>'}</tbody>
  </table></div>`;
  addTableFullscreenControl(el.querySelector('.table-wrapper'), 'action and sync logs', 'dm-logs-container');
}

function setupColumnResizeObserver() {
  const applyAll = () => {
    for (const table of document.querySelectorAll('table.m3-table')) {
      enableColumnResizing(table);
    }
  };
  applyAll();
  const obs = new MutationObserver(() => applyAll());
  for (const id of ['main-workspace', 'sub-workspace']) {
    const el = document.getElementById(id);
    if (el) obs.observe(el, { childList: true, subtree: true });
  }
}

function enableColumnResizing(table) {
  if (!table || !table.tHead || !table.tHead.rows[0]) return;
  const ths = [...table.tHead.rows[0].cells];
  for (const th of ths) {
    if (th.querySelector('.col-resizer')) continue;
    const handle = document.createElement('span');
    handle.className = 'col-resizer';
    handle.setAttribute('aria-hidden', 'true');
    handle.addEventListener('click', (e) => e.stopPropagation());
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startW = th.getBoundingClientRect().width;
      if (table.style.tableLayout !== 'fixed') {
        for (const h of ths) {
          const w = h.getBoundingClientRect().width;
          h.style.width = `${w}px`;
        }
        table.style.tableLayout = 'fixed';
      }
      handle.classList.add('resizing');
      document.body.style.cursor = 'col-resize';

      const onMove = (ev) => {
        const nextW = Math.max(52, startW + (ev.clientX - startX));
        th.style.width = `${nextW}px`;
        th.style.minWidth = `${nextW}px`;
      };
      const onUp = () => {
        handle.classList.remove('resizing');
        document.body.style.cursor = '';
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
    th.appendChild(handle);
  }
}
