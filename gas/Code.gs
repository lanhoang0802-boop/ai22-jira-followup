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
];

/**
 * Run this ONCE from the Apps Script Editor after filling in your details,
 * OR set JIRA_EMAIL and JIRA_API_TOKEN in Project Settings -> Script Properties.
 */
function setupScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    JIRA_BASE_URL: DEFAULTS.JIRA_BASE_URL,
    JIRA_EMAIL: 'lanhoang0802@gmail.com', // <-- verify or replace
    JIRA_API_TOKEN: 'PASTE_YOUR_JIRA_API_TOKEN_HERE', // <-- replace before running
    SPREADSHEET_ID: DEFAULTS.SPREADSHEET_ID,
    SHEET_NAME: DEFAULTS.SHEET_NAME,
    APP_PIN: '', // Optional: set e.g. '1234' to require a PIN on the web dashboard
  }, false);
  Logger.log('Script properties initialized. Remember to replace JIRA_API_TOKEN in Project Settings -> Script Properties.');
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

    if (requiredPin && (params.pin || '').trim() !== requiredPin) {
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

    if (action === 'sync') {
      const now = new Date();
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const start = params.start || formatJiraDate(past, true);
      const end = params.end || formatJiraDate(now, false);
      const result = syncJiraToSheet(start, end);
      return jsonResponse(result);
    }

    // Default: read from Google Sheet
    const tasks = readTasksFromSheet();
    return jsonResponse({
      ok: true,
      lastSync: props.getProperty('LAST_SYNC_AT') || null,
      count: tasks.length,
      tasks: tasks,
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function getTargetSheet() {
  const props = PropertiesService.getScriptProperties();
  const ssId = (props.getProperty('SPREADSHEET_ID') || DEFAULTS.SPREADSHEET_ID).trim();
  const sheetName = (props.getProperty('SHEET_NAME') || DEFAULTS.SHEET_NAME).trim();

  const ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readTasksFromSheet() {
  const sheet = getTargetSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const values = sheet.getRange(1, 1, lastRow, HEADERS.length).getValues();
  const headers = values[0];
  const tasks = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] instanceof Date ? row[c].toISOString() : row[c];
    }
    tasks.push(obj);
  }
  return tasks;
}

function syncJiraToSheet(startDate, endDate) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) {
    return {
      ok: false,
      locked: true,
      error: 'Another user is syncing new data, currently unable to sync. Please wait a moment and try again.',
    };
  }

  try {
    const props = PropertiesService.getScriptProperties();
    const lastSyncAt = props.getProperty('LAST_SYNC_AT');
    const lastSyncRange = props.getProperty('LAST_SYNC_RANGE');
    const currentRange = `${startDate}|${endDate}`;
    if (lastSyncAt && lastSyncRange === currentRange) {
      const ageMs = Date.now() - Date.parse(lastSyncAt);
      if (!isNaN(ageMs) && ageMs < 60000) {
        const allTasks = readTasksFromSheet();
        return {
          ok: true,
          syncedCount: 0,
          appendedCount: 0,
          totalCount: allTasks.length,
          lastSync: lastSyncAt,
          cachedCooldown: true,
          tasks: allTasks,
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
  const jql = `created >= "${startDate}" and created <= "${endDate}" and type = Assignment`;
  const fields = [
    'summary',
    'status',
    'created',
    'labels',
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

  const fetched = [];
  let nextToken = null;
  const syncTimestamp = new Date().toISOString();

  while (true) {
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
      fetched.push(mapIssueToRow(issue, syncTimestamp));
    }

    if (data.isLast !== false || !data.nextPageToken || issues.length === 0) {
      break;
    }
    nextToken = data.nextPageToken;
  }

  // Upsert into Google Sheet by Key
  const sheet = getTargetSheet();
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
  for (const row of fetched) {
    const key = row[0];
    const rowNum = existingMap.get(key);
    if (rowNum) {
      sheet.getRange(rowNum, 1, 1, HEADERS.length).setValues([row]);
    } else {
      rowsToAppend.push(row);
    }
  }

  if (rowsToAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, HEADERS.length).setValues(rowsToAppend);
  }

  props.setProperty('LAST_SYNC_AT', syncTimestamp);
  props.setProperty('LAST_SYNC_RANGE', currentRange);
  const allTasks = readTasksFromSheet();

  return {
    ok: true,
    syncedCount: fetched.length,
    appendedCount: rowsToAppend.length,
    totalCount: allTasks.length,
    lastSync: syncTimestamp,
    tasks: allTasks,
  };
  } finally {
    lock.releaseLock();
  }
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
  ];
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
