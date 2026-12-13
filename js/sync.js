'use strict';

/* ============================================================
 * Sinxronizasiya — bütün cihazlar eyni Google Sheets cədvəlinə yazır və oradan oxuyur.
 *
 * - Hər dəyişiklik (sifariş, ləğv, xərc) əvvəl bu cihazda saxlanılır, sonra "göndəriləcəklər"
 *   siyahısına düşür və internet olanda serverə göndərilir. İnternet yoxdursa, sonra göndərilir.
 * - Serverdən yalnız son yoxlamadan bəri dəyişənlər yüklənir ("since").
 * - Tətbiq iki funksiyanı verir: Sync.rowFor(kind, data) — cədvəldə görünən sütunlar,
 *   Sync.onPull(orders, expenses, stock) — serverdən gələnləri yerli yaddaşa birləşdirmək.
 * - Anbar qeydləri ("stock"): yeni Code.gs-də öz "Anbar" vərəqinə yazılır. Köhnə skriptdə isə
 *   "Xərclər" vərəqi ilə göndərilir (məbləğsiz, "Anbar qeydi" kimi işarələnmiş), yəni skripti
 *   yeniləmədən də bütün cihazlarda sinxron olur. Server hələ yoxlanmayıbsa (ilk yükləmədən əvvəl)
 *   anbar qeydi bir dəfəlik gözləyir.
 * ============================================================ */
window.Sync = (() => {
  // Standart server: linki açan hər cihaz avtomatik bu Google cədvəlinə qoşulur.
  // Dəyişmək üçün: url və key-i yeniləyin (key = Google skriptdə təyin olunmuş parol).
  const DEFAULT = {
    url: 'https://script.google.com/macros/s/AKfycbxUk4V4kbBG9shUctKKh9R2I9a_zVTeURzKboH69pkitaNMFzkYDJchhv4U-hiXJSnd/exec',
    key: '1234',
  };
  const K = {
    cfg: 'chefnuran.sync.cfg',
    out: 'chefnuran.sync.outbox',
    since: 'chefnuran.sync.since',
    last: 'chefnuran.sync.last',
    dev: 'chefnuran.device',
    off: 'chefnuran.sync.off',
    caps: 'chefnuran.sync.caps',
  };
  const listeners = [];
  let busy = null;
  let lastError = '';
  let timer = null;

  const read = (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v === null || v === undefined ? d : v;
    } catch {
      return d;
    }
  };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  function deviceId() {
    let d = localStorage.getItem(K.dev);
    if (!d) {
      d = Math.random().toString(36).slice(2, 8);
      localStorage.setItem(K.dev, d);
    }
    return d;
  }
  // Əl ilə yazılmış ayar > standart server (söndürülməyibsə)
  const cfg = () => read(K.cfg, null) || (DEFAULT.url && !localStorage.getItem(K.off) ? { ...DEFAULT } : null);
  const isDefault = () => !read(K.cfg, null) && !!cfg();
  const enabled = () => {
    const c = cfg();
    return !!(c && c.url && c.key);
  };
  const deviceName = () => (cfg() && cfg().name) || deviceId();

  function setCfg(c) {
    if (c) {
      write(K.cfg, c);
      localStorage.removeItem(K.off);
    } else {
      localStorage.removeItem(K.cfg);
      localStorage.removeItem(K.out);
      localStorage.setItem(K.off, '1'); // standart server da işləməsin
    }
    localStorage.removeItem(K.since); // yeni server → hamısını yenidən yüklə
    localStorage.removeItem(K.caps);
    lastError = '';
    emit();
  }

  const outbox = () => read(K.out, []);
  // Server bu növü tanıyırmı? (sifariş və xərc — həmişə; anbar — yalnız yeni skriptdə)
  const caps = () => read(K.caps, null);
  const serverHas = (kind) => kind === 'order' || kind === 'expense' || !!(caps() || {})[kind];
  // Anbar: server yoxlanandan sonra göndərilir (yeni skriptdə öz vərəqinə, köhnədə "Xərclər" ilə)
  const canSend = (r) => r.kind !== 'stock' || !!caps();
  const sendable = () => outbox().filter(canSend);
  // Köhnə skript üçün: anbar qeydini xərc kimi bükmək. deleted:true — köhnə tətbiq versiyaları
  // onu xərc kimi göstərməsin; əsl qeyd "stock" sahəsindədir.
  function wire(r) {
    if (r.kind !== 'stock' || serverHas('stock')) {
      return { kind: r.kind, id: r.id, row: Sync.rowFor(r.kind, r.data), data: r.data };
    }
    const d = r.data;
    return {
      kind: 'expense',
      id: r.id,
      row: Sync.rowFor('stock-in-expense', d),
      data: { id: d.id, ts: d.ts, day: d.day, time: d.time, updatedAt: d.updatedAt, name: 'Anbar qeydi', amount: 0,
        deleted: true, _kind: 'stock', stock: d },
    };
  }
  const recKey = (r) => `${r.kind}:${r.id}:${r.data.updatedAt || ''}`;

  function queue(kind, data) {
    if (!enabled()) return;
    queueMany(kind, [data]);
  }
  function queueMany(kind, list) {
    if (!enabled() || !list.length) return;
    const ids = new Set(list.map((d) => d.id));
    const rest = outbox().filter((r) => !(r.kind === kind && ids.has(r.id)));
    write(K.out, rest.concat(list.map((data) => ({ kind, id: data.id, data }))));
    emit();
    schedule();
  }

  function schedule(ms = 400) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (busy) return schedule(1500);
      busy = flush()
        .then(() => { lastError = ''; write(K.last, Date.now()); })
        .catch((e) => { lastError = errText(e); })
        .finally(() => { busy = null; emit(); });
      emit();
    }, ms);
  }

  function errText(e) {
    if (navigator.onLine === false) return 'İnternet yoxdur — sonra göndəriləcək';
    if (e && e.name === 'TypeError') return 'Serverə qoşulmaq olmadı';
    return (e && e.message) || 'Xəta';
  }

  function withKey(url, params) {
    const q = new URLSearchParams(params).toString();
    return url + (url.includes('?') ? '&' : '?') + q;
  }

  async function getJson(res) {
    let j;
    try {
      j = await res.json();
    } catch {
      throw new Error('Server cavabı oxunmadı — URL-i yoxlayın');
    }
    if (!j.ok) throw new Error(j.error || 'Server xətası');
    return j;
  }

  async function flush() {
    if (!enabled()) return;
    let list = sendable();
    while (list.length) {
      const c = cfg();
      const batch = list.slice(0, 40);
      const res = await fetch(c.url, {
        method: 'POST',
        // text/plain → brauzer əlavə "preflight" sorğusu göndərmir (Apps Script bunu tələb edir)
        body: JSON.stringify({
          key: c.key,
          records: batch.map(wire),
        }),
      });
      await getJson(res);
      const sent = new Set(batch.map(recKey));
      write(K.out, outbox().filter((r) => !sent.has(recKey(r))));
      list = sendable();
      emit();
    }
  }

  async function pull() {
    const c = cfg();
    const res = await fetch(withKey(c.url, { key: c.key, since: read(K.since, 0) }));
    const j = await getJson(res);
    const known = !!caps();
    write(K.caps, { stock: Array.isArray(j.stock) });
    if (Sync.onPull) Sync.onPull(j.orders || [], j.expenses || [], j.stock || []);
    // Server ilk dəfə yoxlandı → gözləyən anbar qeydlərini dərhal göndər
    if (!known && outbox().length) await flush();
    write(K.since, j.now);
  }

  function syncNow() {
    if (!enabled()) return Promise.resolve(false);
    if (busy) return busy.then(() => syncNow());
    clearTimeout(timer);
    busy = (async () => {
      try {
        await flush();
        await pull();
        lastError = '';
        write(K.last, Date.now());
        return true;
      } catch (e) {
        lastError = errText(e);
        return false;
      } finally {
        busy = null;
        emit();
      }
    })();
    emit();
    return busy;
  }

  async function test(c) {
    const res = await fetch(withKey(c.url, { key: c.key, action: 'ping' }));
    return getJson(res);
  }

  // Başqa cihaz üçün quraşdırma linki (#sync=...)
  function linkFor(c, base) {
    const json = JSON.stringify({ u: c.url, k: c.key });
    const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `${base}#sync=${b64}`;
  }
  function parseLink(hash) {
    const m = /^#sync=([A-Za-z0-9_-]+)/.exec(hash || '');
    if (!m) return null;
    try {
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const j = JSON.parse(decodeURIComponent(escape(atob(b64))));
      return j.u && j.k ? { url: j.u, key: j.k } : null;
    } catch {
      return null;
    }
  }

  function status() {
    return { enabled: enabled(), pending: outbox().length, busy: !!busy, error: lastError, last: read(K.last, 0) };
  }
  function on(fn) { listeners.push(fn); }
  function emit() {
    const s = status();
    listeners.forEach((f) => f(s));
  }

  return {
    deviceId, deviceName, cfg, setCfg, enabled, isDefault, defaults: () => ({ ...DEFAULT }), serverHas, queue, queueMany, syncNow, test, status, on,
    linkFor, parseLink, rowFor: null, onPull: null,
  };
})();
