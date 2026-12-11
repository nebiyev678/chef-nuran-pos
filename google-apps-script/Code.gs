/**
 * Chef Nuran — Kassa sinxronizasiyası (Google Apps Script)
 * ------------------------------------------------------------
 * Bu kod sizin Google Sheets cədvəlinizdə işləyir. Kassa tətbiqi sifarişləri və xərcləri
 * buraya göndərir, sahibin telefonu isə buradan oxuyur.
 *
 * Quraşdırma (bir dəfə):
 *   1. Google Sheets-də yeni cədvəl açın (sheets.new).
 *   2. Menyu: Genişləndirmələr (Extensions) → Apps Script.
 *   3. Oradakı kodu silin, bu faylın hamısını yapışdırın.
 *   4. Aşağıda SECRET-i öz parolunuzla dəyişin. Yadda saxlayın (💾).
 *   5. Yerləşdir (Deploy) → Yeni yerləşdirmə (New deployment) → növ: Veb tətbiq (Web app)
 *        - İcra edən (Execute as): Mən (Me)
 *        - Kimin girişi var (Who has access): Hər kəs (Anyone)
 *      → Yerləşdir → icazə verin → "Veb tətbiq URL"-ni kopyalayın.
 *   6. Kassa tətbiqində ⚙️ (sinxron) düyməsinə basın, URL-i və parolu yazın.
 *
 * Kodu sonradan dəyişsəniz: Yerləşdir → Yerləşdirmələri idarə et → ✏️ → Versiya: Yeni versiya.
 */

const SECRET = 'BURAYA-OZ-PAROLUNUZU-YAZIN'; // ← öz parolunuzu yazın (tətbiqdə də eynisini yazacaqsınız)

const SHEETS = {
  order: {
    name: 'Sifarişlər',
    head: ['id', 'Tarix', 'Saat', 'Sifariş №', 'Növ', 'Ödəniş', 'Məhsullar', 'Cəm (AZN)', 'Status', 'Cihaz'],
  },
  expense: {
    name: 'Xərclər',
    head: ['id', 'Tarix', 'Saat', 'Nə alınıb', 'Miqdar', 'Vahid', 'Məbləğ (AZN)', 'Status', 'Cihaz'],
  },
};
// Gizli texniki sütunlar: serverə düşmə vaxtı və tam qeyd (JSON)
const TAIL = ['_synced', '_json'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  const bad = checkKey(p.key);
  if (bad) return out(bad);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const now = Date.now();
    if (p.action === 'ping') return out({ ok: true, now: now });
    const since = Number(p.since) || 0;
    return out({ ok: true, now: now, orders: readSince('order', since), expenses: readSince('expense', since) });
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return out({ ok: false, error: 'Sorğu oxunmadı' });
  }
  const bad = checkKey(req.key);
  if (bad) return out(bad);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const records = req.records || [];
    records.forEach(function (r) { upsert(r.kind, r); });
    return out({ ok: true, saved: records.length });
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function checkKey(key) {
  if (SECRET === 'BURAYA-OZ-PAROLUNUZU-YAZIN') return { ok: false, error: 'Code.gs faylında SECRET parolunu dəyişin və yenidən yerləşdirin' };
  if (key !== SECRET) return { ok: false, error: 'Parol səhvdir' };
  return null;
}

function sheetFor(kind) {
  const def = SHEETS[kind];
  if (!def) throw new Error('Naməlum növ: ' + kind);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    const head = def.head.concat(TAIL);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#FFC72C');
    sh.setFrozenRows(1);
    sh.hideColumns(1); // id
    sh.hideColumns(def.head.length + 1, TAIL.length);
  }
  return sh;
}

// Cədvəldə formul kimi işləməsin deyə (= + - @ ilə başlayan mətn)
function safeCell(v) {
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v === null || v === undefined ? '' : v;
}

function upsert(kind, rec) {
  if (!rec || !rec.id || !rec.data) return;
  const def = SHEETS[kind];
  const sh = sheetFor(kind);
  const width = def.head.length + TAIL.length;
  const row = [String(rec.id)].concat((rec.row || []).slice(0, def.head.length - 1).map(safeCell));
  while (row.length < def.head.length) row.push('');
  row.push(Date.now(), JSON.stringify(rec.data));

  const last = sh.getLastRow();
  let found = null;
  if (last >= 2) {
    found = sh.getRange(2, 1, last - 1, 1).createTextFinder(String(rec.id)).matchEntireCell(true).findNext();
  }
  if (found) sh.getRange(found.getRow(), 1, 1, width).setValues([row]);
  else sh.appendRow(row);
}

function readSince(kind, since) {
  const def = SHEETS[kind];
  const sh = sheetFor(kind);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const vals = sh.getRange(2, def.head.length + 1, n, 2).getValues();
  const list = [];
  vals.forEach(function (v) {
    if (Number(v[0]) >= since) {
      try { list.push(JSON.parse(v[1])); } catch (err) { /* korlanmış sətir — keç */ }
    }
  });
  return list;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
