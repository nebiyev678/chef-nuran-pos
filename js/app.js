'use strict';

/* ============================================================
 * Chef Nuran — Kassa tətbiqi
 * Bütün məbləğlər daxildə QƏPİKLƏ saxlanılır (250 = 2.50 AZN).
 * Sifarişlər bu cihazın brauzerində (localStorage) saxlanılır.
 * ============================================================ */

const STORE_KEY = 'chefnuran.orders.v1';

const ORDER_TYPES = [
  { id: 'zal',   label: 'Zalda',     icon: '🍽' },
  { id: 'paket', label: 'Paket',     icon: '🛍' },
  { id: 'wolt',  label: 'Wolt',      icon: '🛵' },
  { id: 'bolt',  label: 'Bolt Food', icon: '🛵' },
];
const PAY_METHODS = [
  { id: 'nagd',      label: 'Nağd',      icon: '💵' },
  { id: 'kart',      label: 'Kart',      icon: '💳' },
  { id: 'platforma', label: 'Platforma', icon: '📱' }, // Wolt / Bolt Food öz ödənişi
];
const PLATFORM_TYPES = ['wolt', 'bolt'];

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = (q) => (q / 100).toFixed(2);
const azn = (q) => `${fmt(q)} AZN`;
const label = (list, id) => (list.find((x) => x.id === id) || { label: id }).label;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeStr = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dateStr = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const ICON_MINUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const ICON_PLUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const MENU_BY_ID = Object.fromEntries(window.MENU.map((m) => [m.id, m]));

const state = {
  cart: new Map(), // id -> qty
  type: 'zal',
  pay: 'nagd',
  cat: 'all',
};

/* ---------------- Storage ---------------- */
function loadOrders() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function saveOrders(orders) {
  localStorage.setItem(STORE_KEY, JSON.stringify(orders));
}
function nextOrderNo(orders = loadOrders()) {
  const today = dayKey();
  return orders.filter((o) => o.day === today).reduce((m, o) => Math.max(m, o.no), 0) + 1;
}

/* ---------------- Helpers ---------------- */
function cartLines() {
  return [...state.cart.entries()]
    .filter(([, q]) => q > 0)
    .map(([id, qty]) => {
      const m = MENU_BY_ID[id];
      return { id, name: m.name, price: m.price, qty, sum: m.price * qty };
    });
}
const cartTotal = () => cartLines().reduce((s, l) => s + l.sum, 0);
const cartCount = () => cartLines().reduce((s, l) => s + l.qty, 0);

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ============================================================
 * MENYU
 * ============================================================ */
function renderCats() {
  const cats = [{ id: 'all', name: 'Hamısı' }, ...window.MENU_CATEGORIES];
  $('#cats').innerHTML = cats
    .map((c) => `<button class="chip ${state.cat === c.id ? 'active' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`)
    .join('');
}

function renderMenu() {
  const items = window.MENU.filter((m) => state.cat === 'all' || m.cat === state.cat);
  $('#menu-grid').innerHTML = items
    .map((m) => {
      const qty = state.cart.get(m.id) || 0;
      const pic = m.img
        ? `<img src="${m.img}" alt="" loading="lazy">`
        : `<span class="emoji">${m.icon || '🍴'}</span>`;
      return `
      <div class="dish ${qty ? 'in-cart' : ''} ${m.img ? '' : 'dish-drink'}" data-id="${m.id}">
        <button class="dish-main" data-add="${m.id}">
          ${m.badge ? `<span class="dish-badge">${esc(m.badge)}</span>` : ''}
          <span class="dish-pic">${pic}</span>
          <span class="dish-name">${esc(m.name)}</span>
          ${m.note ? `<span class="dish-note">${esc(m.note)}</span>` : ''}
          <span class="dish-price">${fmt(m.price)} <small>AZN</small></span>
        </button>
        <div class="dish-stepper">
          ${qty
            ? `<div class="step-group">
                 <button class="step-btn" data-dec="${m.id}" aria-label="Azalt">${ICON_MINUS}</button>
                 <span class="step-qty">${qty}</span>
                 <button class="step-btn" data-inc="${m.id}" aria-label="Artır">${ICON_PLUS}</button>
               </div>`
            : `<button class="step-add" data-add="${m.id}">+ Əlavə et</button>`}
        </div>
      </div>`;
    })
    .join('');
}

/* ============================================================
 * SƏBƏT
 * ============================================================ */
function renderSeg(el, list, current, disabledIds = []) {
  el.innerHTML = list
    .map((o) => `<button class="seg-btn ${o.id === current ? 'active' : ''}" data-id="${o.id}" ${disabledIds.includes(o.id) ? 'disabled' : ''}>${o.icon} ${esc(o.label)}</button>`)
    .join('');
}

function renderCart() {
  const lines = cartLines();
  $('#next-no').textContent = `#${nextOrderNo()}`;

  $('#cart-lines').innerHTML = lines.length
    ? lines
        .map(
          (l) => `
      <div class="line">
        <div class="line-info">
          <div class="line-name">${esc(l.name)}</div>
          <div class="line-price muted">${fmt(l.price)} × ${l.qty}</div>
        </div>
        <div class="qty">
          <button class="qty-btn" data-dec="${l.id}" aria-label="Azalt">${ICON_MINUS}</button>
          <span>${l.qty}</span>
          <button class="qty-btn" data-inc="${l.id}" aria-label="Artır">${ICON_PLUS}</button>
        </div>
        <div class="line-sum">${fmt(l.sum)}</div>
      </div>`
        )
        .join('')
    : `<div class="empty">Səbət boşdur.<br><span class="muted">Menyudan yemək seçin.</span></div>`;

  // Wolt / Bolt Food → ödəniş platforma ilə; Zal / Paket → nağd və ya kart
  const isPlatform = PLATFORM_TYPES.includes(state.type);
  if (isPlatform) state.pay = 'platforma';
  else if (state.pay === 'platforma') state.pay = 'nagd';
  renderSeg($('#seg-type'), ORDER_TYPES, state.type);
  renderSeg($('#seg-pay'), PAY_METHODS, state.pay, isPlatform ? ['nagd', 'kart'] : ['platforma']);

  const total = cartTotal();
  const count = cartCount();
  $('#cart-total').textContent = azn(total);
  $('#btn-confirm').disabled = !lines.length;
  $('#btn-clear').disabled = !lines.length;
  $('#cart-bar-count').textContent = count ? `🛒 ${count} məhsul — Səbətə bax` : 'Səbət boşdur';
  $('#cart-bar-total').textContent = azn(total);
  $('#cart-bar').classList.toggle('has-items', count > 0);
}

function changeQty(id, delta) {
  const q = (state.cart.get(id) || 0) + delta;
  if (q <= 0) state.cart.delete(id);
  else state.cart.set(id, q);
  renderMenu();
  renderCart();
}

function resetOrder() {
  state.cart.clear();
  state.type = 'zal';
  state.pay = 'nagd';
  renderMenu();
  renderCart();
}

/* ============================================================
 * TƏSDİQ → ÖDƏNİŞ → HAZIR
 * ============================================================ */
const dlg = $('#dlg');

function showStep(step) {
  $$('.step', dlg).forEach((s) => s.classList.toggle('hidden', s.dataset.step !== step));
}

function openConfirm() {
  const lines = cartLines();
  if (!lines.length) return;
  $('#c-meta').innerHTML = `
    <span class="pill">Sifariş #${nextOrderNo()}</span>
    <span class="pill">${esc(label(ORDER_TYPES, state.type))}</span>
    <span class="pill">${esc(label(PAY_METHODS, state.pay))}</span>`;
  $('#c-lines').innerHTML =
    '<tr><th>Məhsul</th><th class="num">Say</th><th class="num">Qiymət</th><th class="num">Məbləğ</th></tr>' +
    lines.map((l) => `<tr><td>${esc(l.name)}</td><td class="num">${l.qty}</td><td class="num">${fmt(l.price)}</td><td class="num">${fmt(l.sum)}</td></tr>`).join('');
  $('#c-total').textContent = azn(cartTotal());
  showStep('confirm');
  if (!dlg.open) dlg.showModal();
}

function openPay() {
  const total = cartTotal();
  $('#p-method').textContent = `${label(PAY_METHODS, state.pay)} ilə ödəniş`;
  $('#p-total').textContent = azn(total);
  const cash = state.pay === 'nagd';
  $('#p-cash').classList.toggle('hidden', !cash);
  $('#p-received').value = '';
  $('#p-change').textContent = '—';
  if (cash) {
    const opts = [total, ...[5, 10, 20, 50, 100].map((x) => x * 100).filter((x) => x > total)].slice(0, 5);
    $('#p-quick').innerHTML = opts
      .map((q, i) => `<button class="chip" data-recv="${q}">${i === 0 ? 'Tam: ' : ''}${fmt(q)}</button>`)
      .join('');
  }
  showStep('pay');
}

function receivedQ() {
  const v = parseFloat(String($('#p-received').value).replace(',', '.'));
  return isFinite(v) ? Math.round(v * 100) : null;
}

function updateChange() {
  const r = receivedQ();
  const el = $('#p-change');
  if (r === null) { el.textContent = '—'; el.className = ''; return; }
  const diff = r - cartTotal();
  el.textContent = diff >= 0 ? azn(diff) : `${azn(-diff)} çatmır`;
  el.className = diff >= 0 ? 'ok' : 'bad';
}

function finishOrder() {
  const total = cartTotal();
  let received = null;
  let change = null;
  if (state.pay === 'nagd') {
    received = receivedQ();
    if (received !== null) {
      if (received < total) {
        toast('Alınan məbləğ cəmdən azdır');
        $('#p-received').focus();
        return;
      }
      change = received - total;
    }
  }

  const now = new Date();
  const orders = loadOrders();
  const order = {
    id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    no: nextOrderNo(orders),
    ts: now.toISOString(),
    day: dayKey(now),
    time: timeStr(now),
    type: state.type,
    pay: state.pay,
    items: cartLines().map(({ id, name, price, qty }) => ({ id, name, price, qty })),
    total,
    received,
    change,
    status: 'ok',
  };
  orders.push(order);
  try {
    saveOrders(orders);
  } catch (e) {
    alert('Sifarişi yadda saxlamaq olmadı! Yaddaş dolu ola bilər. Hesabatı Excel-ə yükləyin.\n\n' + e.message);
    return;
  }

  $('#d-title').textContent = `Sifariş #${order.no} tamamlandı`;
  $('#d-sub').textContent =
    `${azn(total)} · ${label(ORDER_TYPES, order.type)} · ${label(PAY_METHODS, order.pay)}` +
    (change !== null ? ` · Qalıq: ${azn(change)}` : '');
  showStep('done');
  state.cart.clear();
  renderMenu();
  renderCart();
  document.body.classList.remove('cart-open');
}

/* ============================================================
 * HESABAT
 * ============================================================ */
function ordersInRange(from, to, includeCancelled = false) {
  return loadOrders()
    .filter((o) => o.day >= from && o.day <= to && (includeCancelled || o.status !== 'cancelled'))
    .sort((a, b) => a.ts.localeCompare(b.ts));
}

function summarize(orders) {
  const byPay = {}, byType = {}, byItem = {};
  let turnover = 0, items = 0;
  for (const o of orders) {
    turnover += o.total;
    (byPay[o.pay] ||= { count: 0, sum: 0 }).count++;
    byPay[o.pay].sum += o.total;
    (byType[o.type] ||= { count: 0, sum: 0 }).count++;
    byType[o.type].sum += o.total;
    for (const it of o.items) {
      items += it.qty;
      const k = it.id;
      (byItem[k] ||= { name: it.name, qty: 0, sum: 0 });
      byItem[k].qty += it.qty;
      byItem[k].sum += it.price * it.qty;
    }
  }
  const itemRows = Object.values(byItem).sort((a, b) => b.sum - a.sum || b.qty - a.qty);
  return { turnover, count: orders.length, avg: orders.length ? Math.round(turnover / orders.length) : 0, items, byPay, byType, itemRows };
}

function getRange() {
  let from = $('#r-from').value, to = $('#r-to').value;
  if (!from) from = dayKey();
  if (!to) to = from;
  if (from > to) [from, to] = [to, from];
  return { from, to };
}

function setRange(kind) {
  const now = new Date();
  let from = new Date(now), to = new Date(now);
  if (kind === 'yesterday') { from.setDate(now.getDate() - 1); to = new Date(from); }
  if (kind === 'week') from.setDate(now.getDate() - 6);
  if (kind === 'month') from = new Date(now.getFullYear(), now.getMonth(), 1);
  $('#r-from').value = dayKey(from);
  $('#r-to').value = dayKey(to);
  $$('[data-range]').forEach((b) => b.classList.toggle('active', b.dataset.range === kind));
  renderReport();
}

function groupTable(list, data, total) {
  const rows = list
    .filter((x) => data[x.id])
    .map((x) => {
      const d = data[x.id];
      const pct = total ? Math.round((d.sum / total) * 100) : 0;
      return `<tr><td>${x.icon} ${esc(x.label)}</td><td class="num">${d.count}</td><td class="num">${fmt(d.sum)}</td><td class="num muted">${pct}%</td></tr>`;
    });
  return '<tr><th></th><th class="num">Sifariş</th><th class="num">AZN</th><th class="num">%</th></tr>' +
    (rows.length ? rows.join('') : '<tr><td colspan="4" class="muted">Məlumat yoxdur</td></tr>');
}

function renderReport() {
  const { from, to } = getRange();
  const s = summarize(ordersInRange(from, to));
  $('#k-turnover').textContent = fmt(s.turnover);
  $('#k-count').textContent = s.count;
  $('#k-avg').textContent = fmt(s.avg);
  $('#k-items').textContent = s.items;
  $('#t-pay').innerHTML = groupTable(PAY_METHODS, s.byPay, s.turnover);
  $('#t-type').innerHTML = groupTable(ORDER_TYPES, s.byType, s.turnover);
  $('#t-items').innerHTML =
    '<tr><th>Məhsul</th><th class="num">Say</th><th class="num">AZN</th></tr>' +
    (s.itemRows.length
      ? s.itemRows.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.qty}</td><td class="num">${fmt(r.sum)}</td></tr>`).join('') +
        `<tr class="total-row"><td>Cəm</td><td class="num">${s.items}</td><td class="num">${fmt(s.turnover)}</td></tr>`
      : '<tr><td colspan="3" class="muted">Bu dövrdə satış yoxdur</td></tr>');

  const all = ordersInRange(from, to, true).reverse();
  $('#orders-list').innerHTML = all.length
    ? all
        .map((o) => {
          const cancelled = o.status === 'cancelled';
          const multiDay = from !== to;
          return `
        <div class="order ${cancelled ? 'cancelled' : ''}">
          <div class="order-head">
            <strong>#${o.no}</strong>
            <span class="muted">${multiDay ? o.day.split('-').reverse().join('.') + ' ' : ''}${o.time}</span>
            <span class="pill">${esc(label(ORDER_TYPES, o.type))}</span>
            <span class="pill">${esc(label(PAY_METHODS, o.pay))}</span>
            ${cancelled ? '<span class="pill pill-red">Ləğv edilib</span>' : ''}
            <span class="order-total">${azn(o.total)}</span>
          </div>
          <div class="order-items muted">${o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join(', ')}</div>
          <div class="order-actions">
            ${cancelled
              ? `<button class="link" data-restore="${o.id}">Bərpa et</button>`
              : `<button class="link link-red" data-cancel="${o.id}">Ləğv et</button>`}
          </div>
        </div>`;
        })
        .join('')
    : '<div class="empty muted">Bu dövrdə sifariş yoxdur</div>';
}

function setOrderStatus(id, status) {
  const orders = loadOrders();
  const o = orders.find((x) => x.id === id);
  if (!o) return;
  o.status = status;
  if (status === 'cancelled') o.cancelledAt = new Date().toISOString();
  else delete o.cancelledAt;
  saveOrders(orders);
  renderReport();
  renderCart();
}

/* ---------------- Excel ---------------- */
function exportExcel() {
  const { from, to } = getRange();
  const all = ordersInRange(from, to, true);
  const ok = all.filter((o) => o.status !== 'cancelled');
  const s = summarize(ok);
  const money = (q) => ({ v: q / 100, s: 'money' });
  const bmoney = (q) => ({ v: q / 100, s: 'boldMoney' });
  const H = (v) => ({ v, s: 'header' });
  const B = (v) => ({ v, s: 'bold' });
  const toDate = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
  const period = from === to ? dateStr(toDate(from)) : `${dateStr(toDate(from))} — ${dateStr(toDate(to))}`;

  // 1) Xülasə
  const sum = [
    [{ v: 'Chef Nuran — Satış hesabatı', s: 'title' }],
    ['Dövr', period],
    ['Hazırlanıb', `${dateStr(new Date())} ${timeStr(new Date())}`],
    [],
    [B('Dövriyyə (AZN)'), bmoney(s.turnover)],
    [B('Sifariş sayı'), s.count],
    [B('Orta çek (AZN)'), money(s.avg)],
    [B('Satılan məhsul (ədəd)'), s.items],
    [B('Ləğv edilmiş sifariş'), all.length - ok.length],
    [],
    [H('Ödəniş üsulu'), H('Sifariş'), H('Məbləğ (AZN)')],
    ...PAY_METHODS.filter((p) => s.byPay[p.id]).map((p) => [p.label, s.byPay[p.id].count, money(s.byPay[p.id].sum)]),
    [B('Cəm'), s.count, bmoney(s.turnover)],
    [],
    [H('Sifariş növü'), H('Sifariş'), H('Məbləğ (AZN)')],
    ...ORDER_TYPES.filter((t) => s.byType[t.id]).map((t) => [t.label, s.byType[t.id].count, money(s.byType[t.id].sum)]),
    [B('Cəm'), s.count, bmoney(s.turnover)],
    [],
    [H('Məhsul'), H('Say'), H('Məbləğ (AZN)')],
    ...s.itemRows.map((r) => [r.name, r.qty, money(r.sum)]),
    [B('Cəm'), { v: s.items, s: 'bold' }, bmoney(s.turnover)],
  ];

  // 2) Sifarişlər (ləğv edilənlər də daxil, statusu ilə)
  const ordersRows = [
    [H('Tarix'), H('Saat'), H('Sifariş №'), H('Növ'), H('Ödəniş'), H('Məhsullar'), H('Cəm (AZN)'), H('Alınan (AZN)'), H('Qalıq (AZN)'), H('Status')],
    ...all.map((o) => [
      { v: toDate(o.day), s: 'date' },
      o.time,
      o.no,
      label(ORDER_TYPES, o.type),
      label(PAY_METHODS, o.pay),
      o.items.map((i) => `${i.name} × ${i.qty}`).join(', '),
      money(o.total),
      o.received != null ? money(o.received) : null,
      o.change != null ? money(o.change) : null,
      o.status === 'cancelled' ? 'Ləğv edilib' : 'Ödənilib',
    ]),
  ];

  // 3) Satış sətirləri (hər məhsul ayrıca sətir — Pivot üçün rahatdır)
  const lineRows = [
    [H('Tarix'), H('Saat'), H('Sifariş №'), H('Növ'), H('Ödəniş'), H('Məhsul'), H('Qiymət (AZN)'), H('Say'), H('Məbləğ (AZN)')],
  ];
  for (const o of ok) {
    for (const i of o.items) {
      lineRows.push([
        { v: toDate(o.day), s: 'date' }, o.time, o.no,
        label(ORDER_TYPES, o.type), label(PAY_METHODS, o.pay),
        i.name, money(i.price), i.qty, money(i.price * i.qty),
      ]);
    }
  }

  const blob = window.XLSX.build([
    { name: 'Xülasə', cols: [30, 16, 16], rows: sum },
    { name: 'Sifarişlər', cols: [12, 8, 11, 12, 12, 60, 12, 13, 12, 13], freeze: 1, filter: true, rows: ordersRows },
    { name: 'Satış sətirləri', cols: [12, 8, 11, 12, 12, 26, 13, 7, 14], freeze: 1, filter: true, rows: lineRows },
  ]);

  const fname = `Chef-Nuran-satis_${from}${from === to ? '' : '_' + to}.xlsx`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`Yükləndi: ${fname}`);
}

/* ============================================================
 * NAVİQASİYA və HADİSƏLƏR
 * ============================================================ */
function showView(v) {
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === v));
  $('#view-order').classList.toggle('hidden', v !== 'order');
  $('#view-report').classList.toggle('hidden', v !== 'report');
  if (v === 'report') renderReport();
  window.scrollTo(0, 0);
}

function tickClock() {
  const d = new Date();
  $('#clock').textContent = `${dateStr(d)} · ${timeStr(d)}`;
}

function bind() {
  $('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (b) showView(b.dataset.view);
  });
  $('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    state.cat = b.dataset.cat;
    renderCats();
    renderMenu();
  });
  $('#menu-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add], [data-inc], [data-dec]');
    if (!b) return;
    const id = b.dataset.add || b.dataset.inc || b.dataset.dec;
    changeQty(id, b.dataset.dec ? -1 : +1);
    if (!b.dataset.dec) {
      const card = $(`.dish[data-id="${id}"]`, $('#menu-grid'));
      if (card) card.classList.add('bump');
    }
  });
  $('#cart-lines').addEventListener('click', (e) => {
    const inc = e.target.closest('[data-inc]');
    const dec = e.target.closest('[data-dec]');
    if (inc) changeQty(inc.dataset.inc, +1);
    if (dec) changeQty(dec.dataset.dec, -1);
  });
  $('#seg-type').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    state.type = b.dataset.id;
    renderCart();
  });
  $('#seg-pay').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b || b.disabled) return;
    state.pay = b.dataset.id;
    renderCart();
  });
  $('#btn-clear').addEventListener('click', () => {
    if (cartCount() && confirm('Səbəti təmizləmək istəyirsiniz?')) resetOrder();
  });
  $('#btn-confirm').addEventListener('click', openConfirm);
  $('#cart-bar').addEventListener('click', () => document.body.classList.add('cart-open'));
  $('#cart-close').addEventListener('click', () => document.body.classList.remove('cart-open'));

  dlg.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const recv = e.target.closest('[data-recv]')?.dataset.recv;
    if (recv) { $('#p-received').value = fmt(Number(recv)); updateChange(); }
    if (act === 'close') dlg.close();
    if (act === 'to-pay') openPay();
    if (act === 'back') showStep('confirm');
    if (act === 'finish') finishOrder();
    if (act === 'new') { dlg.close(); resetOrder(); }
  });
  dlg.addEventListener('cancel', (e) => {
    // "Hazırdır" addımında Esc yeni sifariş açır
    if (!$('[data-step="done"]').classList.contains('hidden')) { e.preventDefault(); dlg.close(); resetOrder(); }
  });
  $('#p-received').addEventListener('input', updateChange);
  $('#p-received').addEventListener('keydown', (e) => { if (e.key === 'Enter') finishOrder(); });

  $$('[data-range]').forEach((b) => b.addEventListener('click', () => setRange(b.dataset.range)));
  $('#r-from').addEventListener('change', () => { $$('[data-range]').forEach((b) => b.classList.remove('active')); renderReport(); });
  $('#r-to').addEventListener('change', () => { $$('[data-range]').forEach((b) => b.classList.remove('active')); renderReport(); });
  $('#btn-excel').addEventListener('click', exportExcel);
  $('#orders-list').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cancel]');
    const r = e.target.closest('[data-restore]');
    if (c && confirm('Bu sifarişi ləğv etmək istəyirsiniz? Dövriyyədən çıxılacaq.')) setOrderStatus(c.dataset.cancel, 'cancelled');
    if (r) setOrderStatus(r.dataset.restore, 'ok');
  });
}

function init() {
  bind();
  renderCats();
  renderMenu();
  renderCart();
  setRange('today');
  tickClock();
  setInterval(tickClock, 15000);

  // Brauzerdən yaddaşı silinməməsini xahiş et
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // Oflayn iş üçün (yalnız https və ya localhost-da)
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
