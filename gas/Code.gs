/**
 * AI22 - Deviation Follow-Up Jira Filter | Google Apps Script Backend
 *
 * Stores Jira Email & API Token securely in Script Properties (never in frontend code).
 * Connects to a Google Sheet as the persistent database and exposes a JSON Web App API
 * for the Material 3 GitHub Pages frontend.
 */

const DEFAULTS = {
  JIRA_BASE_URL: 'https://kolbiss.jira.com',
  SPREADSHEET_ID: '', // Set in Project Settings -> Script Properties (or leave blank if bound to Sheet)
  SHEET_NAME: 'Jira_Tasks',
  SUB_SHEET_NAME: 'Sub_Tasks',
  LOG_SHEET_NAME: 'Sync_Logs',
  EXECUTION_BUDGET_MS: 240000,
};

const HEADERS = [
  'Key',
  'Summary',
  'Status',
  'Assessment point',
  'Client TAG',
  'Client',
  'Company',
  'RE-Photo-HDR',
  'RE-Photo-basic',
  'Labels',
  'Created',
  'Deadline, Post-production',
  'Synced_At',
  'Linked Sub-tasks',
  'Subtask Count',
];

const SUB_HEADERS = [
  'Key',
  'Parent Key',
  'Summary',
  'Status',
  'Assessment point',
  'Team',
  'Responsible Operator',
  'Quality Controller',
  'Assignee',
  'Client TAG',
  'Client',
  'Labels',
  'Created',
  'Synced_At',
  'Linked Main Task(s)',
  'CPP',
];

const LOG_HEADERS = [
  'Timestamp',
  'Action',
  'Status',
  'Range / Detail',
  'Main Count',
  'Sub Count',
  'Duration (s)',
  'Message',
];

const TEAM_PREFIX_MAP = {
  e: 'Earth',
  f: 'Fire',
  m: 'Metal',
  wa: 'Water',
  wo: 'Wood',
  wi: 'Wind',
  l: 'Light',
  sky: 'Sky',
  stt: 'Stone',
};

/**
 * Run this ONCE from the Apps Script Editor, then set JIRA_EMAIL,
 * JIRA_API_TOKEN, and APP_PIN in Project Settings -> Script Properties.
 */
function setupScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    JIRA_BASE_URL: DEFAULTS.JIRA_BASE_URL,
    JIRA_EMAIL: '',
    JIRA_API_TOKEN: 'PASTE_YOUR_JIRA_API_TOKEN_HERE', // <-- replace before running
    SPREADSHEET_ID: DEFAULTS.SPREADSHEET_ID,
    SHEET_NAME: DEFAULTS.SHEET_NAME,
  }, false);
  Logger.log('Script properties initialized. Set JIRA_EMAIL, JIRA_API_TOKEN, and APP_PIN in Project Settings -> Script Properties.');
}

/**
 * Optional: Run once to auto-sync the last 30 days from Jira every hour.
 */
function installHourlySyncTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    if (t.getHandlerFunction() === 'scheduledSyncLast30Days') {
      ScriptApp.deleteTrigger(t);
    }
  }
  ScriptApp.newTrigger('scheduledSyncLast30Days')
    .timeBased()
    .everyHours(1)
    .create();
  Logger.log('Hourly sync trigger installed.');
}

function scheduledSyncLast30Days() {
  const now = new Date();
  const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  syncJiraToSheet(formatJiraDate(past, true), formatJiraDate(now, false));
}

/**
 * Web App GET entrypoint.
 * Supports:
 *   ?action=status
 *   ?action=read
 *   ?action=sync&start=YYYY-MM-DD%20HH:mm&end=YYYY-MM-DD%20HH:mm
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const props = PropertiesService.getScriptProperties();
    const requiredPin = (props.getProperty('APP_PIN') || '').trim();

    if (!requiredPin) {
      return jsonResponse({
        ok: false,
        error: 'APP_PIN is not configured. Set it in Script Properties before using the dashboard.',
        pinRequired: true,
      });
    }

    if ((params.pin || '').trim() !== requiredPin) {
      return jsonResponse({
        ok: false,
        error: 'Unauthorized: Invalid or missing APP_PIN.',
        pinRequired: true,
      });
    }

    const action = (params.action || 'read').toLowerCase();

    if (action === 'status') {
      const email = (props.getProperty('JIRA_EMAIL') || '').trim();
      const token = (props.getProperty('JIRA_API_TOKEN') || '').trim();
      return jsonResponse({
        ok: true,
        configured: Boolean(email && token && token !== 'PASTE_YOUR_JIRA_API_TOKEN_HERE'),
        jiraBaseUrl: props.getProperty('JIRA_BASE_URL') || DEFAULTS.JIRA_BASE_URL,
        sheetName: props.getProperty('SHEET_NAME') || DEFAULTS.SHEET_NAME,
        lastSync: props.getProperty('LAST_SYNC_AT') || null,
        pinRequired: Boolean(requiredPin),
      });
    }

    if (action === 'logs') {
      const logs = readSheetRows(getSheetName('LOG_SHEET_NAME', DEFAULTS.LOG_SHEET_NAME), LOG_HEADERS);
      return jsonResponse({
        ok: true,
        count: logs.length,
        logs: logs.slice(-100).reverse(),
      });
    }

    if (action === 'sync') {
      const now = new Date();
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const start = params.start || formatJiraDate(past, true);
      const end = params.end || formatJiraDate(now, false);
      const result = syncJiraToSheet(start, end);
      return jsonResponse(result);
    }

    // Default: read from Google Sheet
    const tasks = readSheetRows(getSheetName('SHEET_NAME', DEFAULTS.SHEET_NAME), HEADERS);
    const subTasks = readSheetRows(getSheetName('SUB_SHEET_NAME', DEFAULTS.SUB_SHEET_NAME), SUB_HEADERS);
    appendSyncLog('read', 'OK', 'Sheet read', tasks.length, subTasks.length, 0, 'Loaded Sheet rows');
    return jsonResponse({
      ok: true,
      lastSync: props.getProperty('LAST_SYNC_AT') || null,
      count: tasks.length,
      subCount: subTasks.length,
      tasks: tasks,
      subTasks: subTasks,
    });
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    appendSyncLog('doGet', 'ERROR', '', 0, 0, 0, msg);
    return jsonResponse({
      ok: false,
      error: msg,
    });
  }
}

function appendSyncLog(action, status, detail, mainCount, subCount, durationSec, message) {
  try {
    const sheet = getTargetSheet(getSheetName('LOG_SHEET_NAME', DEFAULTS.LOG_SHEET_NAME), LOG_HEADERS);
    sheet.appendRow([
      new Date().toISOString(),
      String(action || ''),
      String(status || ''),
      String(detail || ''),
      Number(mainCount) || 0,
      Number(subCount) || 0,
      Number(durationSec) || 0,
      String(message || '').slice(0, 2000),
    ]);
    const lastRow = sheet.getLastRow();
    if (lastRow > 501) {
      sheet.deleteRows(2, lastRow - 501);
    }
  } catch (_) {}
}

function getSheetName(propKey, fallbackName) {
  const props = PropertiesService.getScriptProperties();
  return (props.getProperty(propKey) || fallbackName).trim();
}

function getTargetSheet(sheetName, headers) {
  const props = PropertiesService.getScriptProperties();
  const ssId = (props.getProperty('SPREADSHEET_ID') || DEFAULTS.SPREADSHEET_ID).trim();
  const targetName = sheetName || getSheetName('SHEET_NAME', DEFAULTS.SHEET_NAME);
  const targetHeaders = headers || HEADERS;

  const ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(targetName);
  if (!sheet) {
    sheet = ss.insertSheet(targetName);
    sheet.getRange(1, 1, 1, targetHeaders.length).setValues([targetHeaders]);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0 || sheet.getLastColumn() < targetHeaders.length) {
    sheet.getRange(1, 1, 1, targetHeaders.length).setValues([targetHeaders]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readSheetRows(sheetName, headers) {
  const sheet = getTargetSheet(sheetName, headers);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const values = sheet.getRange(1, 1, lastRow, headers.length).getValues();
  const sheetHeaders = values[0];
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue;
    const obj = {};
    for (let c = 0; c < sheetHeaders.length; c++) {
      obj[sheetHeaders[c]] = row[c] instanceof Date ? row[c].toISOString() : row[c];
    }
    rows.push(obj);
  }
  return rows;
}

function syncJiraToSheet(startDate, endDate) {
  const startMs = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) {
    const msg = 'Another user is syncing new data, currently unable to sync. Please wait a moment and try again.';
    appendSyncLog('sync', 'LOCKED', `${startDate} -> ${endDate}`, 0, 0, 0, msg);
    return {
      ok: false,
      locked: true,
      error: msg,
    };
  }

  try {
    const props = PropertiesService.getScriptProperties();
    const lastSyncAt = props.getProperty('LAST_SYNC_AT');
    const lastSyncRange = props.getProperty('LAST_SYNC_RANGE');
    const currentRange = `${startDate}|${endDate}`;
    const mainSheetName = getSheetName('SHEET_NAME', DEFAULTS.SHEET_NAME);
    const subSheetName = getSheetName('SUB_SHEET_NAME', DEFAULTS.SUB_SHEET_NAME);

    if (lastSyncAt && lastSyncRange === currentRange) {
      const ageMs = Date.now() - Date.parse(lastSyncAt);
      if (!isNaN(ageMs) && ageMs < 60000) {
        const allTasks = readSheetRows(mainSheetName, HEADERS);
        const allSubTasks = readSheetRows(subSheetName, SUB_HEADERS);
        appendSyncLog('sync', 'COOLDOWN', currentRange, allTasks.length, allSubTasks.length, 0, 'Returned cached Sheet within 60s cooldown');
        return {
          ok: true,
          syncedCount: 0,
          appendedCount: 0,
          totalCount: allTasks.length,
          subSyncedCount: 0,
          subAppendedCount: 0,
          subTotalCount: allSubTasks.length,
          lastSync: lastSyncAt,
          cachedCooldown: true,
          tasks: allTasks,
          subTasks: allSubTasks,
        };
      }
    }

    const baseUrl = (props.getProperty('JIRA_BASE_URL') || DEFAULTS.JIRA_BASE_URL).replace(/\/+$/, '');
    const email = (props.getProperty('JIRA_EMAIL') || '').trim();
    const token = (props.getProperty('JIRA_API_TOKEN') || '').trim();

    if (!email || !token || token === 'PASTE_YOUR_JIRA_API_TOKEN_HERE') {
      throw new Error('JIRA_EMAIL or JIRA_API_TOKEN is not configured in Script Properties.');
    }

    const authHeader = 'Basic ' + Utilities.base64Encode(email + ':' + token);
    const syncTimestamp = new Date().toISOString();

    const mainJql = `created >= "${startDate}" and created <= "${endDate}" and type = Assignment`;
    const mainFields = [
      'summary',
      'status',
      'created',
      'labels',
      'subtasks',
      'issuelinks',
      'customfield_14300',
      'customfield_10602',
      'customfield_15717',
      'customfield_10701',
      'customfield_12000',
      'customfield_15663',
      'customfield_15722',
      'customfield_15653',
      'customfield_15652',
    ];
    const fetchedMain = fetchJiraIssues(baseUrl, authHeader, mainJql, mainFields, startMs)
      .map((issue) => mapIssueToRow(issue, syncTimestamp));
    const mainAppended = upsertRowsByKey(mainSheetName, HEADERS, fetchedMain);

    const subJql = `created >= "${startDate}" and created <= "${endDate}" and project = "Internal Production"`;
    const subFields = [
      'summary',
      'status',
      'created',
      'labels',
      'assignee',
      'parent',
      'issuelinks',
      'customfield_14300',
      'customfield_10800',
      'customfield_14302',
      'customfield_14500',
      'customfield_15674',
      'customfield_10602',
      'customfield_15717',
      'customfield_15300',
      'customfield_15101',
    ];
    const fetchedSub = fetchJiraIssues(baseUrl, authHeader, subJql, subFields, startMs)
      .map((issue) => mapSubIssueToRow(issue, syncTimestamp));
    const subAppended = upsertRowsByKey(subSheetName, SUB_HEADERS, fetchedSub);

    props.setProperty('LAST_SYNC_AT', syncTimestamp);
    props.setProperty('LAST_SYNC_RANGE', currentRange);
    const allTasks = readSheetRows(mainSheetName, HEADERS);
    const allSubTasks = readSheetRows(subSheetName, SUB_HEADERS);
    const durationSec = Number(((Date.now() - startMs) / 1000).toFixed(1));
    appendSyncLog(
      'sync',
      'OK',
      `${startDate} -> ${endDate}`,
      fetchedMain.length,
      fetchedSub.length,
      durationSec,
      `Main: ${fetchedMain.length} (${mainAppended} new), Sub: ${fetchedSub.length} (${subAppended} new)`
    );

    return {
      ok: true,
      syncedCount: fetchedMain.length,
      appendedCount: mainAppended,
      totalCount: allTasks.length,
      subSyncedCount: fetchedSub.length,
      subAppendedCount: subAppended,
      subTotalCount: allSubTasks.length,
      durationSec: durationSec,
      lastSync: syncTimestamp,
      tasks: allTasks,
      subTasks: allSubTasks,
    };
  } catch (err) {
    const durationSec = Number(((Date.now() - startMs) / 1000).toFixed(1));
    const msg = err && err.message ? err.message : String(err);
    appendSyncLog('sync', 'ERROR', `${startDate} -> ${endDate}`, 0, 0, durationSec, msg);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function fetchJiraIssues(baseUrl, authHeader, jql, fields, startMs) {
  const issuesOut = [];
  let nextToken = null;

  while (true) {
    if (startMs && (Date.now() - startMs) > DEFAULTS.EXECUTION_BUDGET_MS) {
      break;
    }
    const payload = {
      jql: jql,
      maxResults: 100,
      fields: fields,
    };
    if (nextToken) payload.nextPageToken = nextToken;

    const response = UrlFetchApp.fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    const code = response.getResponseCode();
    const bodyText = response.getContentText();
    if (code < 200 || code >= 300) {
      throw new Error(`Jira API returned HTTP ${code}: ${bodyText.slice(0, 300)}`);
    }

    const data = JSON.parse(bodyText);
    const issues = data.issues || [];
    for (const issue of issues) {
      issuesOut.push(issue);
    }

    if (data.isLast !== false || !data.nextPageToken || issues.length === 0) {
      break;
    }
    nextToken = data.nextPageToken;
  }

  return issuesOut;
}

function upsertRowsByKey(sheetName, headers, rows) {
  const sheet = getTargetSheet(sheetName, headers);
  const lastRow = sheet.getLastRow();
  const existingMap = new Map();

  if (lastRow >= 2) {
    const existingKeys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < existingKeys.length; i++) {
      const k = String(existingKeys[i][0] || '').trim();
      if (k) existingMap.set(k, i + 2);
    }
  }

  const rowsToAppend = [];
  for (const row of rows) {
    const key = row[0];
    const rowNum = existingMap.get(key);
    if (rowNum) {
      sheet.getRange(rowNum, 1, 1, headers.length).setValues([row]);
    } else {
      rowsToAppend.push(row);
    }
  }

  if (rowsToAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, headers.length).setValues(rowsToAppend);
  }
  return rowsToAppend.length;
}

function mapIssueToRow(issue, syncTimestamp) {
  const f = issue.fields || {};
  const key = issue.key || '';
  const summary = f.summary || '';
  const status = (f.status && f.status.name) ? f.status.name : '';
  const assessment = extractVal(f.customfield_14300) || 'unassessed..';
  const clientTag = extractVal(f.customfield_10602) || 'Unassigned';
  const client = extractVal(f.customfield_15717) || clientTag || 'Unassigned';
  const company =
    extractVal(f.customfield_15722) ||
    extractVal(f.customfield_12000) ||
    extractVal(f.customfield_15663) ||
    'Unassigned';

  const hdr = f.customfield_15653 != null && f.customfield_15653 !== '' ? Number(f.customfield_15653) : '';
  const basic = f.customfield_15652 != null && f.customfield_15652 !== '' ? Number(f.customfield_15652) : '';
  const labels = Array.isArray(f.labels) ? f.labels.join(', ') : String(f.labels || '');
  const created = f.created || '';
  const deadline = f.customfield_10701 || '';

  const linkedKeys = extractLinkedKeys(f, key);

  return [
    key,
    summary,
    status,
    assessment,
    clientTag,
    client,
    company,
    hdr,
    basic,
    labels,
    created,
    deadline,
    syncTimestamp,
    linkedKeys.join(', '),
    linkedKeys.length,
  ];
}

function extractLinkedKeys(f, selfKey) {
  const keys = [];
  const add = (k) => {
    const clean = String(k || '').trim();
    if (clean && clean !== selfKey && !keys.includes(clean)) keys.push(clean);
  };
  if (f.parent && f.parent.key) add(f.parent.key);
  if (Array.isArray(f.subtasks)) {
    for (const s of f.subtasks) {
      if (s && s.key) add(s.key);
    }
  }
  if (Array.isArray(f.issuelinks)) {
    for (const l of f.issuelinks) {
      if (l.inwardIssue && l.inwardIssue.key) add(l.inwardIssue.key);
      if (l.outwardIssue && l.outwardIssue.key) add(l.outwardIssue.key);
    }
  }
  return keys;
}

function mapSubIssueToRow(issue, syncTimestamp) {
  const f = issue.fields || {};
  const key = issue.key || '';
  const linkedKeys = extractLinkedKeys(f, key);
  const parentKey = (f.parent && f.parent.key) ? f.parent.key : (linkedKeys[0] || '');

  const summary = f.summary || '';
  const status = (f.status && f.status.name) ? f.status.name : '';
  const assessment = extractVal(f.customfield_14300) || 'unassessed..';
  const respOp = extractVal(f.customfield_10800);
  const qc = extractVal(f.customfield_14302);
  const assignee = extractVal(f.assignee) || 'Unassigned';
  const explicitTeam = extractVal(f.customfield_14500) || extractVal(f.customfield_15674);
  const team = resolveTeamFromSubFields(explicitTeam, respOp, qc, assignee);
  const clientTag = extractVal(f.customfield_10602) || 'Unassigned';
  const client = extractVal(f.customfield_15717) || clientTag || 'Unassigned';
  const labels = Array.isArray(f.labels) ? f.labels.join(', ') : String(f.labels || '');
  const created = f.created || '';
  const cppRaw = extractVal(f.customfield_15300) || extractVal(f.customfield_15101);
  const cpp = cppRaw !== '' && !isNaN(Number(cppRaw)) ? Number(cppRaw) : '';

  return [
    key,
    parentKey,
    summary,
    status,
    assessment,
    team,
    respOp || 'Unassigned',
    qc || 'Unassigned',
    assignee,
    clientTag,
    client,
    labels,
    created,
    syncTimestamp,
    linkedKeys.join(', '),
    cpp,
  ];
}

function resolveTeamFromSubFields(explicitTeam, respOp, qc, assignee) {
  if (explicitTeam) {
    const low = explicitTeam.trim().toLowerCase();
    for (const prefix in TEAM_PREFIX_MAP) {
      if (TEAM_PREFIX_MAP[prefix].toLowerCase() === low) {
        return TEAM_PREFIX_MAP[prefix];
      }
    }
    return explicitTeam.trim();
  }

  const candidates = [respOp, assignee, qc];
  for (const name of candidates) {
    if (!name || name === 'Unassigned') continue;
    const m = String(name).trim().match(/^([A-Za-z]+)\s*-/);
    if (m) {
      const mapped = TEAM_PREFIX_MAP[m[1].toLowerCase()];
      if (mapped) return mapped;
    }
  }

  return candidates.some((c) => c && c !== 'Unassigned') ? 'Other / Non-Team' : 'Unassigned';
}

function extractVal(obj) {
  if (obj === null || obj === undefined) return '';
  if (typeof obj === 'string') return obj.trim();
  if (typeof obj === 'number' || typeof obj === 'boolean') return String(obj);
  if (Array.isArray(obj)) {
    return obj.map(extractVal).filter(Boolean).join(', ');
  }
  if (typeof obj === 'object') {
    const v = obj.value ?? obj.name ?? obj.displayName ?? '';
    return String(v).trim();
  }
  return String(obj).trim();
}

function formatJiraDate(date, isStart) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  return `${y}-${m}-${d} ${isStart ? '00:00' : '23:59'}`;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
