/**
 * RoFR Dashboard - Amrabad Tiger Reserve : data service (Google Apps Script, runs as the owner of the sheet)
 *
 * The Google Sheet "ROFR" is Restricted. The website reads it only through this script.
 *  - login     : checks the passcode and gives a sign-in token. 15 wrong tries stop all logins for 10 minutes.
 *  - getRofr   : the register and the claim boundaries. Needs the token. Changing the passcode ends every token.
 *  - getTotals : four totals for the public website (titles, acres, habitations, mandals). Open; no names or places.
 * The script only reads the sheet. It never changes it.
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
      return { ok: true, data: { rows: rows_(), claims: claims_() } };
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
