/**
 * Chef Nuran — Kassa sinxronizasiyası (Google Apps Script)
 * ------------------------------------------------------------
 * Kassa tətbiqi sifarişləri və xərcləri buraya göndərir, sahibin telefonu isə buradan oxuyur.
 * Məlumatlar sizin Google Drive-ınızda "Chef Nuran — Satışlar" cədvəlində saxlanılır
 * (cədvəl avtomatik yaradılır).
 *
 * Quraşdırma (telefondan da olur — addımlar tətbiqdə: ● düyməsi → "Necə quraşdırmaq?"):
 *   1. script.google.com/home/projects/create açın (yeni boş layihə).
 *   2. Oradakı kodu silin, bu faylın hamısını yapışdırın, 💾 yadda saxlayın.
 *   3. Deploy → New deployment → ⚙️ Web app → Execute as: Me, Who has access: Anyone → Deploy
 *      → icazə verin → Web app URL-ni kopyalayın.
 *   4. Kassa tətbiqində URL-i yapışdırın və YENİ parol seçin. İlk qoşulan cihazın parolu
 *      bu layihənin parolu olur; sonra bütün cihazlar eyni parolu yazmalıdır.
 *
 * Kodu dəyişməyə ehtiyac yoxdur. (İstəsəniz, parolu aşağıda SECRET-ə yazıb sabitləyə bilərsiniz.)
 * Kodu sonradan dəyişsəniz: Deploy → Manage deployments → ✏️ → Version: New version → Deploy.
 * (Belə yeniləyəndə URL dəyişmir — tətbiqdə heç nə dəyişməyə ehtiyac yoxdur.)
 *
 * Versiya 2: "Anbar" vərəqi (qalıq sayı və gələn mal) əlavə olundu. Əvvəllər "Xərclər" vərəqinə
 *   düşmüş anbar sətirləri tətbiq onları yenidən göndərəndə oradan silinib "Anbar"a keçir.
 */

const SECRET = 'BURAYA-OZ-PAROLUNUZU-YAZIN'; // dəyişməsəniz, parolu ilk qoşulan cihaz təyin edir

const SHEETS = {
  order: {
    name: 'Sifarişlər',
    head: ['id', 'Tarix', 'Saat', 'Sifariş №', 'Növ', 'Ödəniş', 'Məhsullar', 'Cəm (AZN)', 'Status', 'Cihaz'],
  },
  expense: {
    name: 'Xərclər',
    head: ['id', 'Tarix', 'Saat', 'Nə alınıb', 'Miqdar', 'Vahid', 'Məbləğ (AZN)', 'Status', 'Cihaz'],
  },
  stock: {
    name: 'Anbar',
    head: ['id', 'Tarix', 'Saat', 'Məhsul', 'Əməliyyat', 'Say', 'Status', 'Cihaz'],
  },
};
// Gizli texniki sütunlar: serverə düşmə vaxtı və tam qeyd (JSON)
const TAIL = ['_synced', '_json'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // Parolu yalnız "ping" (tətbiqdə "Yadda saxla və qoş") ilk dəfə təyin edə bilər
    const bad = checkKey(p.key, p.action === 'ping');
    if (bad) return out(bad);
    const now = Date.now();
    if (p.action === 'ping') return out({ ok: true, now: now, version: 2, sheetUrl: spreadsheet().getUrl() });
    const since = Number(p.since) || 0;
    return out({
      ok: true, now: now, version: 2,
      orders: readSince('order', since), expenses: readSince('expense', since), stock: readSince('stock', since),
    });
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
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const bad = checkKey(req.key, false);
    if (bad) return out(bad);
    const records = req.records || [];
    records.forEach(function (r) {
      upsert(r.kind, r);
      if (r.kind === 'stock') removeStockFromExpenses(r.id);
    });
    return out({ ok: true, saved: records.length });
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function checkKey(key, allowClaim) {
  const props = PropertiesService.getScriptProperties();
  let pw = SECRET !== 'BURAYA-OZ-PAROLUNUZU-YAZIN' ? SECRET : props.getProperty('PASSWORD');
  if (!pw) {
    if (!allowClaim) return { ok: false, error: 'Parol hələ təyin edilməyib — tətbiqdə "Yadda saxla və qoş" basın' };
    if (!key || String(key).length < 4) return { ok: false, error: 'Parol ən azı 4 simvol olmalıdır' };
    props.setProperty('PASSWORD', String(key)); // ilk qoşulan cihazın parolu
    pw = String(key);
  }
  if (key !== pw) return { ok: false, error: 'Parol səhvdir' };
  return null;
}

// Cədvəl: kod cədvəlin içindədirsə — o cədvəl; ayrıca layihədirsə — avtomatik yaradılır
function spreadsheet() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (err) { /* silinibsə — yenisini yarat */ }
  }
  const ss = SpreadsheetApp.create('Chef Nuran — Satışlar');
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function sheetFor(kind) {
  const def = SHEETS[kind];
  if (!def) throw new Error('Naməlum növ: ' + kind);
  const ss = spreadsheet();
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

// Bir müddət anbar qeydləri "Xərclər" vərəqinə yazılırdı — onları oradan sil (artıq "Anbar"dadır)
function removeStockFromExpenses(id) {
  const def = SHEETS.expense;
  const sh = spreadsheet().getSheetByName(def.name);
  if (!sh || !id) return;
  const last = sh.getLastRow();
  if (last < 2) return;
  const found = sh.getRange(2, 1, last - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!found) return;
  const json = String(sh.getRange(found.getRow(), def.head.length + 2, 1, 1).getValues()[0][0]);
  if (json.indexOf('"_kind":"stock"') >= 0) sh.deleteRow(found.getRow());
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
