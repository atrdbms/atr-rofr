/**
 * RoFR Dashboard - Amrabad Tiger Reserve : data service (Google Apps Script, runs as the owner of the sheet)
 *
 * The Google Sheet "ROFR" is Restricted. The website reads it only through this script.
 *  - login     : checks the passcode and gives a sign-in token. 15 wrong tries stop all logins for 10 minutes.
 *  - getRofr   : the register, the claim boundaries and the verifications. Needs the token. Changing the passcode ends every token.
 *  - getTotals : four totals for the public website (titles, acres, habitations, mandals). Open; no names or places.
 *  - verifyClaim : saves an officer's verification of one claim in the tab "Verification". Needs the token.
 * The register itself (tab ROFR) is never changed. The script only adds rows to the tab "Verification", which it makes itself.
 *
 * Script properties (Project Settings > Script properties). Never write their values in this file, which is public:
 *  - PASSCODE       : the passcode staff type on the RoFR page. Without it the register stays closed.
 *  - TOKEN_SECRET   : made by the script itself, to sign the tokens.
 *  - CLAIMS_FILE_ID : private Drive file with the 2011, 2019 and 2023 claim boundaries.
 *
 * Deploy: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 */
const SHEET_ID = '13Km-9I035ix5Un9ob4tsLFg52CK0aGBa3WBLR8JQ96k';
const SHEET_NAME = 'ROFR';
const CHECK_NAME = 'Verification';
/* The result is worked out from the points: (a) and (b) Yes and (c) to (h) No = eligible; the same but (h) Yes = eligible but encroachment; else not eligible */
const RESULT_OK = 'Verified and found in order (Claim is eligible)', RESULT_ENC = 'Verified and found in order (Claim is eligible but encroachment)',
  RESULT_BAD = 'Verified and claim is Not eligible';
/* Headings of the tab "Verification", in the order of the columns, each with its short name in the page */
const CHECK_COLS = [
  ['on', 'Verified on'], ['id', 'ROFR_ID'], ['name', 'Name'], ['father', 'Father_name'], ['patta', 'Patta_No'], ['division', 'Division'], ['range', 'Range'],
  ['section', 'Section'], ['beat', 'Beat'], ['by', 'Verified by'], ['result', 'Result'],
  ['a', '(a) Recommended by DFO during RoFR process'], ['why', '(a) Reasons for not recommending'],
  ['b', '(b) Occupied RF area prior to 13.12.2005'], ['c', '(c) Duplicate or overlapping with earlier claims'],
  ['d', '(d) Claim area manipulated for welfare schemes'], ['e', '(e) Falls in deemed forest'], ['f', '(f) Falls outside RF'],
  ['g', '(g) Falls in plantations raised by FD/FDC'], ['h', '(h) Encroachment beyond allotted area'],
  ['note', 'Remarks'], ['uid', 'Entry ID']];
/* Headings of the first form (29.12.2026); the script changes them when it saves the next entry */
const OLD_HEADS = { '(b) Occupied RF area prior or post 13.12.2005': '(b) Occupied RF area prior to 13.12.2005' };
const MAX_WRONG = 15, WAIT_SECONDS = 600;

function doGet(e) {
  // the passcode is accepted by POST only, so that it never appears in a web address
  const action = (e && e.parameter && e.parameter.action) || 'ping';
  return json_(action === 'getTotals' || action === 'ping' ? handle_(action, {}) : { error: 'Use POST' });
}

function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ error: 'Bad request' }); }
  return json_(handle_(req.action, req));
}

function handle_(action, req) {
  try {
    if (action === 'ping') return { ok: true, service: 'ATR RoFR data', passcodeSet: !!prop_('PASSCODE') };
    if (action === 'getTotals') return { ok: true, data: getTotals_() };
    if (action === 'login') return login_(req.key);
    if (action === 'getRofr') {
      if (!prop_('PASSCODE')) return { error: 'SETUP', message: 'The passcode is not set yet' };
      if (!req.token || String(req.token) !== token_()) return { error: 'AUTH', message: 'Passcode required' };
      return { ok: true, data: { rows: rows_(), claims: claims_(), checks: checks_() } };
    }
    if (action === 'verifyClaim') {
      if (!prop_('PASSCODE') || !req.token || String(req.token) !== token_()) return { error: 'AUTH', message: 'Passcode required' };
      return verifyClaim_(req.entry || {});
    }
    return { error: 'Unknown action' };
  } catch (err) {
    return { error: 'ERR', message: err.message || String(err) };
  }
}

/** One login at a time, so that many tries sent together are still counted. Signed-in users are not affected by the wait. */
function login_(key) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const pass = prop_('PASSCODE');
    if (!pass) return { error: 'SETUP', message: 'The passcode is not set yet' };
    const cache = CacheService.getScriptCache(), wrong = Number(cache.get('wrong') || 0);
    if (wrong >= MAX_WRONG) return { error: 'WAIT', message: 'Too many wrong tries' };
    if (String(key || '').trim() !== pass) {
      cache.put('wrong', String(wrong + 1), WAIT_SECONDS);
      Utilities.sleep(1000);
      return { error: 'AUTH', message: 'Wrong passcode' };
    }
    return { ok: true, token: token_() };
  } finally { lock.releaseLock(); }
}

/** The token depends on the passcode, but the passcode cannot be found from it. */
function token_() {
  const p = PropertiesService.getScriptProperties();
  let secret = p.getProperty('TOKEN_SECRET');
  if (!secret) { secret = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('TOKEN_SECRET', secret); }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature('rofr|' + prop_('PASSCODE'), secret));
}

function prop_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }

/** The whole tab as text, exactly as shown in the sheet; first row = headings. Empty rows are left out. */
function rows_() {
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Tab "' + SHEET_NAME + '" not found');
  return sh.getDataRange().getDisplayValues().filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
}

/** Every verification, oldest first: [{on, id, name, by, result, a..h, why, note, uid}] */
function checks_() {
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(CHECK_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getDisplayValues(), h = v[0].map(head_);
  const send = ['on', 'id', 'name', 'by', 'result', 'a', 'why', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'note', 'uid'];
  return v.slice(1).map(function (r) {
    const o = {};
    CHECK_COLS.forEach(function (c) { const i = h.indexOf(c[1]); if (i >= 0 && send.indexOf(c[0]) >= 0) o[c[0]] = r[i].trim(); });
    return o;
  }).filter(function (o) { return o.id; });
}

/** Adds one row. The claimant's details are taken from the register, not from the page. The same entry sent twice is saved once. */
function verifyClaim_(q) {
  const text = function (v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); };
  const pick = function (v, list) { v = text(v, 60); return list.indexOf(v) >= 0 ? v : ''; };
  const bad = function (m) { return { error: 'BAD', message: m }; };
  const e = { id: text(q.id, 40), by: text(q.by, 80), note: text(q.note, 500), uid: text(q.uid, 40) };
  if (!e.id || !e.uid) return bad('The entry is not complete');
  if (!e.by) return bad('The name of the officer is missing');
  const keys = 'abcdefgh'.split('');
  keys.forEach(function (k) { e[k] = pick(q[k], ['Yes', 'No']); });
  if (keys.every(function (k) { return e[k]; })) {
    const wrong = keys.filter(function (k) { return e[k] !== (k === 'a' || k === 'b' ? 'Yes' : 'No'); }).join('');
    e.result = !wrong ? RESULT_OK : wrong === 'h' ? RESULT_ENC : RESULT_BAD;
  } else {
    // an entry made in the first form, where points could be left out, and still waiting on a phone
    const first = /^Verified and found (not )?in order \((Not e|E)ligible patta holder\)$/.exec(text(q.result, 100));
    if (!first) return bad('Every point (a) to (h) must be answered');
    e.result = first[1] ? RESULT_BAD : RESULT_OK;
    e.b = { Prior: 'Yes', Post: 'No' }[text(q.b, 10)] || '';
  }
  if (e.a === 'No') e.why = text(q.why, 300);
  // the time on the phone (an entry can be sent later), but never in the future
  const at = Math.min(Number(q.at) || Date.now(), Date.now());
  e.on = Utilities.formatDate(new Date(at), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const v = rows_(), h = v[0].map(function (x) { return x.trim(); });
    const at_ = function (r, n) { const i = h.indexOf(n); return i < 0 ? '' : r[i].trim(); };
    const plain = function (s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, ''); };
    let hit = v.slice(1).filter(function (r) { return at_(r, 'ROFR_ID') === e.id; });
    if (hit.length > 1) hit = hit.filter(function (r) { return plain(at_(r, 'Name')) === plain(q.name); });
    if (!hit.length) return bad('ROFR ID ' + e.id + ' is not in the register');
    const r = hit[0];
    e.name = at_(r, 'Name'); e.father = at_(r, 'Father_name'); e.patta = at_(r, 'Patta_No');
    e.division = at_(r, 'Division'); e.range = at_(r, 'Range'); e.section = at_(r, 'Section'); e.beat = at_(r, 'Beat');

    const ss = SpreadsheetApp.openById(SHEET_ID), n = CHECK_COLS.length;
    let sh = ss.getSheetByName(CHECK_NAME);
    if (!sh) {
      sh = ss.insertSheet(CHECK_NAME, ss.getSheets().length);
      sh.getRange(1, 1, 1, n).setValues([CHECK_COLS.map(function (c) { return c[1]; })]).setFontWeight('bold').setWrap(true);
      sh.setFrozenRows(1);
    }
    // columns are found by their heading, so the office may move them or add its own
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (x, i) {
      if (head_(x) !== x.trim()) sh.getRange(1, i + 1).setValue(head_(x));
      return head_(x);
    });
    const col = {};
    CHECK_COLS.forEach(function (c) { col[c[0]] = head.indexOf(c[1]); });
    const lost = CHECK_COLS.filter(function (c) { return col[c[0]] < 0; });
    if (lost.length) return { error: 'ERR', message: 'Heading "' + lost[0][1] + '" is missing in the tab ' + CHECK_NAME };
    const last = sh.getLastRow();
    if (last > 1 && sh.getRange(2, col.uid + 1, last - 1, 1).getDisplayValues().some(function (x) { return x[0].trim() === e.uid; })) return { ok: true };
    const row = head.map(function () { return ''; });
    CHECK_COLS.forEach(function (c) { row[col[c[0]]] = safe_(e[c[0]]); });
    if (last + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
    sh.getRange(last + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function head_(x) { x = x.trim(); return OLD_HEADS[x] || x; }

/** Typed text must never be taken as a formula. */
function safe_(v) { v = String(v == null ? '' : v); return /^[=+\-@]/.test(v) ? "'" + v : v; }

/** {p2011, p2019, p2023}, or null when the file is not set up: the register still opens without boundaries. */
function claims_() {
  const id = prop_('CLAIMS_FILE_ID');
  if (!id) return null;
  try { return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); }
  catch (err) { console.error('Claim boundaries: ' + err); return null; }
}

function getTotals_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('totals');
  if (hit) return JSON.parse(hit);
  const v = rows_(), h = v[0].map(function (x) { return x.trim(); });
  const col = function (n) { const i = h.indexOf(n); if (i < 0) throw new Error('Column ' + n + ' not found'); return i; };
  const id = col('ROFR_ID'), area = col('Area_acres'), hab = col('Habitation'), man = col('Mandal');
  const habs = {}, mans = {}, t = { titles: 0, acres: 0, habitations: 0, mandals: 0 };
  v.slice(1).forEach(function (r) {
    if (r[id].trim()) t.titles++;
    t.acres += parseFloat(r[area].replace(/,/g, '')) || 0;
    if (r[hab].trim()) habs[r[hab].trim()] = 1;
    if (r[man].trim()) mans[r[man].trim()] = 1;
  });
  t.acres = Math.round(t.acres * 100) / 100;
  t.habitations = Object.keys(habs).length;
  t.mandals = Object.keys(mans).length;
  cache.put('totals', JSON.stringify(t), 600);
  return t;
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
