'use strict';

/* ============================================================
 * Chef Nuran — Kassa tətbiqi
 * Bütün məbləğlər daxildə QƏPİKLƏ saxlanılır (250 = 2.50 AZN).
 * Sifarişlər bu cihazın brauzerində (localStorage) saxlanılır.
 * ============================================================ */

const STORE_KEY = 'chefnuran.orders.v1';
const EXP_KEY = 'chefnuran.expenses.v1';
const EXP_SUGGEST = ['Ət', 'Toyuq', 'Pomidor', 'Xiyar', 'Soğan', 'Kartof', 'Lavaş', 'Çörək', 'Yağ', 'Sous', 'İçkilər', 'Qablaşdırma'];

const ORDER_TYPES = [
  { id: 'zal',   label: 'Zalda',     icon: '🍽' },
  { id: 'paket', label: 'Paket',     icon: '🛍' },
  { id: 'wolt',  label: 'Wolt',      icon: '🛵' },
  { id: 'bolt',  label: 'Bolt Food', icon: '🛵' },
  { id: 'personal', label: 'Personal', icon: '👤' }, // işçinin özü üçün aldığı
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
function loadExpenses() {
  try {
    const v = JSON.parse(localStorage.getItem(EXP_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function saveExpenses(list) {
  localStorage.setItem(EXP_KEY, JSON.stringify(list));
}
function expensesInRange(from, to) {
  return loadExpenses()
    .filter((e) => !e.deleted && e.day >= from && e.day <= to)
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
}
function expenseByName(list) {
  const g = {};
  for (const e of list) {
    const k = e.name.trim().toLowerCase();
    (g[k] ||= { name: e.name.trim(), count: 0, sum: 0, qty: {}, }).count++;
    g[k].sum += e.amount;
    if (e.qty) g[k].qty[e.unit] = (g[k].qty[e.unit] || 0) + e.qty;
  }
  return Object.values(g).sort((a, b) => b.sum - a.sum);
}
const qtyText = (qty) => Object.entries(qty).map(([u, n]) => `${+n.toFixed(3)} ${u}`).join(', ');
const parseMoney = (v) => {
  const n = parseFloat(String(v).replace(',', '.'));
  return isFinite(n) ? Math.round(n * 100) : null;
};
function rangeDates(kind) {
  const now = new Date();
  let from = new Date(now), to = new Date(now);
  if (kind === 'yesterday') { from.setDate(now.getDate() - 1); to = new Date(from); }
  if (kind === 'week') from.setDate(now.getDate() - 6);
  if (kind === 'month') from = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: dayKey(from), to: dayKey(to) };
}

function nextOrderNo(orders = loadOrders()) {
  const today = dayKey();
  return orders.filter((o) => o.day === today).reduce((m, o) => Math.max(m, o.no), 0) + 1;
}

/* ---------------- Helpers ---------------- */
// Hədiyyə (pulsuz) məhsullar səbətdə "<açar>#gift" açarı ilə saxlanılır.
// Kombo içki seçimi açarda saxlanılır: "<kombo-id>~cola-03:1,fanta-03:1".
const GIFT = '#gift';
const DRINK_SEP = '~';
const shortDrink = (id) => ((MENU_BY_ID[id] || {}).name || id).replace('Coca-Cola', 'Cola');
function parseKey(key) {
  const gift = key.endsWith(GIFT);
  const base = gift ? key.slice(0, -GIFT.length) : key;
  const [id, variant = ''] = base.split(DRINK_SEP);
  const drinks = variant
    ? variant.split(',').map((p) => {
        const [did, n] = p.split(':');
        return { id: did, name: shortDrink(did), qty: +n || 1 };
      })
    : [];
  return { gift, base, id, drinks };
}
const drinksText = (drinks) => drinks.map((d) => (d.qty > 1 ? `${d.qty} × ${d.name}` : d.name)).join(', ');
// Kombonun qiyməti seçilmiş içkilərdən asılıdır (drinks.extra)
function comboPrice(m, drinks) {
  const extra = (m.drinks && m.drinks.extra) || {};
  return m.price + drinks.reduce((s, d) => s + (extra[d.id] || 0) * d.qty, 0);
}
function priceRange(m) {
  if (!m.drinks || !m.drinks.extra) return null;
  const vals = m.drinks.options.map((d) => m.drinks.extra[d] || 0);
  return [m.price + m.drinks.count * Math.min(...vals), m.price + m.drinks.count * Math.max(...vals)];
}
const comboKey = (id, picks) =>
  id + DRINK_SEP + Object.entries(picks).filter(([, n]) => n > 0).map(([d, n]) => `${d}:${n}`).join(',');

function cartLines() {
  const lines = [...state.cart.entries()]
    .filter(([, q]) => q > 0)
    .map(([key, qty]) => {
      const { gift, id, drinks } = parseKey(key);
      const m = MENU_BY_ID[id];
      const unit = comboPrice(m, drinks);
      const price = gift ? 0 : unit;
      const name = drinks.length ? `${m.name} (${drinksText(drinks)})` : m.name;
      return { key, id, gift, name, baseName: m.name, drinks, price, listPrice: unit, qty, sum: price * qty };
    });
  // Hədiyyə sətri öz məhsulunun altında görünsün
  const order = [];
  for (const l of lines) if (!order.includes(l.id)) order.push(l.id);
  return lines.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || a.gift - b.gift);
}
// Menyu kartı üçün: bu məhsulun (bütün içki variantları ilə) səbətdəki sayı
function cardQty(id) {
  let qty = 0, gift = 0, lastKey = null;
  for (const [key, q] of state.cart) {
    const k = parseKey(key);
    if (k.id !== id) continue;
    if (k.gift) gift += q;
    else { qty += q; lastKey = key; }
  }
  return { qty, gift, lastKey };
}
function makeGift(key) {
  const paid = state.cart.get(key) || 0;
  if (paid <= 0) return;
  if (paid === 1) state.cart.delete(key);
  else state.cart.set(key, paid - 1);
  state.cart.set(key + GIFT, (state.cart.get(key + GIFT) || 0) + 1);
  renderMenu();
  renderCart();
  const l = cartLines().find((x) => x.key === key + GIFT);
  toast(`🎁 ${l ? l.name : ''} hədiyyə edildi`);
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

// Kartda qısa: "Cola 0.3 / 0.5 L · Fanta 0.3 / 0.5 L · Ayran"
function drinkChoicesText(options) {
  const groups = [];
  for (const id of options) {
    const m = /^(.*?) ([\d.]+) L$/.exec(shortDrink(id));
    const brand = m ? m[1] : shortDrink(id);
    let g = groups.find((x) => x.brand === brand);
    if (!g) groups.push((g = { brand, sizes: [] }));
    if (m) g.sizes.push(m[2]);
  }
  return groups.map((g) => (g.sizes.length ? `${g.brand} ${g.sizes.join(' / ')} L` : g.brand)).join(' · ');
}

function renderMenu() {
  const items = window.MENU.filter((m) => state.cat === 'all' || m.cat === state.cat);
  $('#menu-grid').innerHTML = items
    .map((m) => {
      const { qty, gift: giftQty } = cardQty(m.id);
      const pic = m.img
        ? `<img src="${m.img}" alt="" loading="lazy">`
        : `<span class="emoji">${m.icon || '🍴'}</span>`;
      return `
      <div class="dish ${qty || giftQty ? 'in-cart' : ''} ${m.img ? '' : 'dish-drink'} ${m.contents ? 'dish-combo' : ''}" data-id="${m.id}">
        <button class="dish-main" data-add="${m.id}">
          ${m.badge ? `<span class="dish-badge">${esc(m.badge)}</span>` : ''}
          <span class="dish-pic">${pic}</span>
          <span class="dish-name">${esc(m.name)}</span>
          ${m.note ? `<span class="dish-note">${esc(m.note)}</span>` : ''}
          ${m.contents ? `<span class="dish-contents">${m.contents.map((c) => `<span>${esc(c)}</span>`).join('')}</span>` : ''}
          ${m.drinks ? `<span class="dish-drinks">🥤 ${m.drinks.count > 1 ? `${m.drinks.count} × ` : ''}içki: ${esc(drinkChoicesText(m.drinks.options))}</span>` : ''}
          <span class="dish-price">${priceRange(m) ? priceRange(m).map(fmt).join('–') : fmt(m.price)} <small>AZN</small></span>
          ${giftQty ? `<span class="dish-gift">🎁 ${giftQty} hədiyyə</span>` : ''}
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
 * KOMBO İÇKİ SEÇİMİ
 * ============================================================ */
let drinkPick = null; // { id, picks: { drinkId: n } }

function openDrinkPicker(id) {
  const m = MENU_BY_ID[id];
  drinkPick = { id, picks: {} };
  $('#dk-title').textContent = m.name;
  renderDrinkPicker();
  const d = $('#dlg-drink');
  if (!d.open) d.showModal();
}

function renderDrinkPicker() {
  const { id, picks } = drinkPick;
  const { count, options } = MENU_BY_ID[id].drinks;
  const chosen = Object.values(picks).reduce((a, b) => a + b, 0);
  const full = chosen >= count;
  $('#dk-sub').textContent = count === 1
    ? 'Hansı içki verilir? Seçin — kombo səbətə əlavə olunacaq.'
    : `${count} içki seçin (eyni içkini bir neçə dəfə seçmək olar).`;
  const m = MENU_BY_ID[id];
  const hasExtra = !!m.drinks.extra;
  // 1 içkili kombo: kombonun tam qiyməti; çox içkili: içki başına əlavə
  const extraTxt = (d) => {
    if (!hasExtra) return '';
    const x = m.drinks.extra[d] || 0;
    if (count === 1) return `<span class="drink-px">${fmt(m.price + x)} AZN</span>`;
    return `<span class="drink-px">${x ? `+${fmt(x)}` : 'əlavəsiz'}</span>`;
  };
  $('#dk-opts').innerHTML = options
    .map((d) => {
      const dm = MENU_BY_ID[d] || {};
      const n = picks[d] || 0;
      return `
      <div class="drink-opt ${n ? 'sel' : ''}">
        <button class="drink-main" data-dk-add="${d}" ${full && count > 1 ? 'disabled' : ''}>
          <span class="drink-ic">${dm.icon || '🥤'}</span>
          <span class="drink-nm">${esc(shortDrink(d))}</span>
          ${extraTxt(d)}
          ${n ? `<span class="drink-n">${n}</span>` : ''}
        </button>
        ${n && count > 1 ? `<button class="drink-dec" data-dk-dec="${d}" aria-label="Azalt">${ICON_MINUS}</button>` : ''}
      </div>`;
    })
    .join('');
  $('#dk-ok').classList.toggle('hidden', count === 1);
  $('#dk-ok').disabled = !full;
  const pickedDrinks = Object.entries(picks).map(([d, n]) => ({ id: d, qty: n }));
  $('#dk-ok').textContent = full
    ? `Səbətə əlavə et — ${fmt(comboPrice(MENU_BY_ID[id], pickedDrinks))} AZN`
    : `Seçilib: ${chosen} / ${count}`;
  $('#dk-actions').classList.toggle('single', count === 1);
}

function addComboToCart() {
  const { id, picks } = drinkPick;
  const key = comboKey(id, picks);
  $('#dlg-drink').close();
  changeQty(key, +1);
  const card = $(`.dish[data-id="${id}"]`, $('#menu-grid'));
  if (card) card.classList.add('bump');
}

function onDrinkClick(e) {
  if (!drinkPick) return;
  const add = e.target.closest('[data-dk-add]');
  const dec = e.target.closest('[data-dk-dec]');
  const act = e.target.closest('[data-dk]');
  const { count } = MENU_BY_ID[drinkPick.id].drinks;
  const picks = drinkPick.picks;
  if (add && !add.disabled) {
    const d = add.dataset.dkAdd;
    picks[d] = (picks[d] || 0) + 1;
    if (count === 1) return addComboToCart();
    renderDrinkPicker();
  } else if (dec) {
    const d = dec.dataset.dkDec;
    if (--picks[d] <= 0) delete picks[d];
    renderDrinkPicker();
  } else if (act) {
    if (act.dataset.dk === 'ok') addComboToCart();
    else $('#dlg-drink').close();
  }
}

/* ============================================================
 * SƏBƏT
 * ============================================================ */
function renderSeg(el, list, current, disabledIds = []) {
  el.innerHTML = list
    .map((o) => `<button class="seg-btn ${o.id === current ? 'active' : ''}" data-id="${o.id}" ${disabledIds.includes(o.id) ? 'disabled' : ''}><span class="seg-ic">${o.icon}</span><span class="seg-tx">${esc(o.label)}</span></button>`)
    .join('');
}

function renderCart() {
  const lines = cartLines();
  $('#next-no').textContent = `#${nextOrderNo()}`;

  $('#cart-lines').innerHTML = lines.length
    ? lines
        .map(
          (l) => `
      <div class="line ${l.gift ? 'line-gift' : ''}">
        <div class="line-info">
          <div class="line-name">${l.gift ? '🎁 ' : ''}${esc(l.baseName)}</div>
          ${l.drinks.length ? `<div class="line-drinks">🥤 ${esc(drinksText(l.drinks))}</div>` : ''}
          ${l.gift
            ? `<div class="line-price"><span class="gift-tag">Hədiyyə</span> <s class="muted">${fmt(l.listPrice)}</s></div>`
            : `<div class="line-price muted">${fmt(l.price)} × ${l.qty}</div>
               <button class="gift-btn" data-gift="${l.key}">🎁 Hədiyyə et</button>`}
        </div>
        <div class="qty">
          <button class="qty-btn" data-dec="${l.key}" aria-label="Azalt">${ICON_MINUS}</button>
          <span>${l.qty}</span>
          <button class="qty-btn" data-inc="${l.key}" aria-label="Artır">${ICON_PLUS}</button>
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
    lines.map((l) => `<tr class="${l.gift ? 'row-gift' : ''}"><td>${l.gift ? '🎁 ' : ''}${esc(l.name)}${l.gift ? ' <span class="gift-tag">Hədiyyə</span>' : ''}</td><td class="num">${l.qty}</td><td class="num">${l.gift ? `<s class="muted">${fmt(l.listPrice)}</s>` : fmt(l.price)}</td><td class="num">${fmt(l.sum)}</td></tr>`).join('');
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
    items: cartLines().map(({ id, name, baseName, drinks, price, qty, gift, listPrice }) => ({
      id, name, price: gift ? 0 : price, qty,
      ...(gift ? { gift: true, listPrice } : {}),
      ...(drinks.length ? { baseName, drinks: drinks.map(({ id: d, name: n, qty: q }) => ({ id: d, name: n, qty: q })) } : {}),
    })),
    total,
    received,
    change,
    status: 'ok',
    device: Sync.deviceName(),
    updatedAt: now.toISOString(),
  };
  orders.push(order);
  try {
    saveOrders(orders);
  } catch (e) {
    alert('Sifarişi yadda saxlamaq olmadı! Yaddaş dolu ola bilər. Hesabatı Excel-ə yükləyin.\n\n' + e.message);
    return;
  }
  Sync.queue('order', order);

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
  const byPay = {}, byType = {}, byItem = {}, byDrink = {};
  let turnover = 0, items = 0, giftQty = 0, giftValue = 0;
  for (const o of orders) {
    turnover += o.total;
    (byPay[o.pay] ||= { count: 0, sum: 0 }).count++;
    byPay[o.pay].sum += o.total;
    (byType[o.type] ||= { count: 0, sum: 0 }).count++;
    byType[o.type].sum += o.total;
    for (const it of o.items) {
      if (it.gift) {
        giftQty += it.qty;
        giftValue += (it.listPrice || 0) * it.qty;
      } else {
        items += it.qty;
      }
      // Kombolar içkidən asılı olmayaraq bir sətirdə; içkilər ayrıca sayılır
      for (const d of it.drinks || []) {
        (byDrink[d.id] ||= { name: d.name, qty: 0 }).qty += d.qty * it.qty;
      }
      const k = it.id + (it.gift ? GIFT : '');
      const mm = MENU_BY_ID[it.id];
      const name = mm && mm.drinks ? mm.name : it.baseName || it.name; // kombo: içki seçimindən asılı olmayan ad
      (byItem[k] ||= { name, gift: !!it.gift, qty: 0, sum: 0, value: 0 });
      byItem[k].value += (it.gift ? it.listPrice || 0 : it.price) * it.qty;
      byItem[k].qty += it.qty;
      byItem[k].sum += it.price * it.qty;
    }
  }
  const itemRows = Object.values(byItem).sort((a, b) => a.gift - b.gift || b.sum - a.sum || b.qty - a.qty);
  const drinkRows = Object.values(byDrink).sort((a, b) => b.qty - a.qty);
  return { turnover, count: orders.length, avg: orders.length ? Math.round(turnover / orders.length) : 0, items, giftQty, giftValue, byPay, byType, itemRows, drinkRows };
}

function getRange() {
  let from = $('#r-from').value, to = $('#r-to').value;
  if (!from) from = dayKey();
  if (!to) to = from;
  if (from > to) [from, to] = [to, from];
  return { from, to };
}

function setRange(kind) {
  const { from, to } = rangeDates(kind);
  $('#r-from').value = from;
  $('#r-to').value = to;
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
  const exps = expensesInRange(from, to);
  const expTotal = exps.reduce((t, e) => t + e.amount, 0);
  const net = s.turnover - expTotal;
  $('#k-turnover').textContent = fmt(s.turnover);
  $('#k-expense').textContent = fmt(expTotal);
  $('#k-net').textContent = (net < 0 ? '−' : '') + fmt(Math.abs(net));
  $('#k-net').closest('.kpi').classList.toggle('negative', net < 0);
  const eg = expenseByName(exps);
  $('#t-exp').innerHTML =
    '<tr><th>Nə alınıb</th><th class="num">Miqdar</th><th class="num">AZN</th></tr>' +
    (eg.length
      ? eg.map((r) => `<tr><td>${esc(r.name)}</td><td class="num muted">${esc(qtyText(r.qty)) || '—'}</td><td class="num">${fmt(r.sum)}</td></tr>`).join('') +
        `<tr class="total-row"><td>Cəm</td><td></td><td class="num">${fmt(expTotal)}</td></tr>`
      : '<tr><td colspan="3" class="muted">Bu dövrdə xərc yazılmayıb</td></tr>');
  $('#k-count').textContent = s.count;
  $('#k-avg').textContent = fmt(s.avg);
  $('#k-items').textContent = s.items;
  $('#t-pay').innerHTML = groupTable(PAY_METHODS, s.byPay, s.turnover);
  $('#t-type').innerHTML = groupTable(ORDER_TYPES, s.byType, s.turnover);
  $('#t-items').innerHTML =
    '<tr><th>Məhsul</th><th class="num">Say</th><th class="num">AZN</th></tr>' +
    (s.itemRows.length
      ? s.itemRows.filter((r) => !r.gift).map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.qty}</td><td class="num">${fmt(r.sum)}</td></tr>`).join('') +
        `<tr class="total-row"><td>Cəm</td><td class="num">${s.items}</td><td class="num">${fmt(s.turnover)}</td></tr>` +
        (s.giftQty
          ? `<tr class="gift-head"><td colspan="3">🎁 Hədiyyə verilənlər <span class="muted">(pulsuz — menyu qiyməti ilə dəyəri)</span></td></tr>` +
            s.itemRows.filter((r) => r.gift).map((r) => `<tr class="row-gift"><td>${esc(r.name)}</td><td class="num">${r.qty}</td><td class="num muted">${fmt(r.value)}</td></tr>`).join('') +
            `<tr class="total-row row-gift"><td>Hədiyyələr cəmi</td><td class="num">${s.giftQty}</td><td class="num muted">${fmt(s.giftValue)}</td></tr>`
          : '')
      : '<tr><td colspan="3" class="muted">Bu dövrdə satış yoxdur</td></tr>') +
    (s.drinkRows.length
      ? `<tr class="gift-head"><td colspan="3">🥤 Kombolarda verilən içkilər <span class="muted">(qiymət kombonun içindədir)</span></td></tr>` +
        s.drinkRows.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.qty}</td><td class="num muted">—</td></tr>`).join('')
      : '');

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
          <div class="order-items muted">${o.items.map((i) => `${i.gift ? '🎁 ' : ''}${esc(i.name)} × ${i.qty}${i.gift ? ' (hədiyyə)' : ''}`).join(', ')}</div>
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
  o.updatedAt = new Date().toISOString();
  saveOrders(orders);
  Sync.queue('order', o);
  renderReport();
  renderCart();
}

/* ---------------- Excel ---------------- */
async function exportExcelSynced() {
  const btn = $('#btn-excel');
  if (Sync.enabled()) {
    btn.disabled = true;
    const old = btn.textContent;
    btn.textContent = '☁️ Yenilənir…';
    await Sync.syncNow();
    btn.textContent = old;
    btn.disabled = false;
    renderReport();
  }
  exportExcel();
}

// Excel: anbarın indiki vəziyyəti + hesabat dövründə işlənən say
function stockRows(periodOrders) {
  const st = computeStock();
  const used = {};
  for (const o of periodOrders) for (const it of o.items) {
    for (const [id, n] of Object.entries(itemUses(it))) used[id] = (used[id] || 0) + n;
  }
  const H = (v) => ({ v, s: 'header' });
  return [
    [H('Məhsul'), H('Vahid'), H('Son say'), H('Sayılıb'), H('Sonra gəldi'), H('Sonra satıldı'), H('Qalıq indi'), H('Hesabat dövründə satıldı')],
    ...STOCK.map((x0) => {
      const x = st[x0.id];
      return [x.name, x.unit, x.count, x.countTs ? `${dateStr(new Date(x.countTs))} ${timeStr(new Date(x.countTs))}` : null,
        x.since ? x.added : null, x.since && STOCK_AUTO.has(x.id) ? x.sold : null, x.current === null ? 'sayılmayıb' : { v: x.current, s: 'bold' },
        used[x.id] || 0];
    }),
  ];
}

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
  const exps = expensesInRange(from, to);
  const expTotal = exps.reduce((t, e) => t + e.amount, 0);
  const eg = expenseByName(exps);

  // 1) Xülasə
  const sum = [
    [{ v: 'Chef Nuran — Satış və xərc hesabatı', s: 'title' }],
    ['Dövr', period],
    ['Hazırlanıb', `${dateStr(new Date())} ${timeStr(new Date())}`],
    [],
    [B('Dövriyyə (AZN)'), bmoney(s.turnover)],
    [B('Xərclər (AZN)'), bmoney(expTotal)],
    [B('Qalan: dövriyyə − xərc (AZN)'), bmoney(s.turnover - expTotal)],
    [B('Sifariş sayı'), s.count],
    [B('Orta çek (AZN)'), money(s.avg)],
    [B('Satılan məhsul (ədəd)'), s.items],
    [B('Ləğv edilmiş sifariş'), all.length - ok.length],
    [B('Hədiyyə verilən (ədəd)'), s.giftQty],
    [B('Hədiyyələrin dəyəri (AZN)'), money(s.giftValue)],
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
    ...s.itemRows.filter((r) => !r.gift).map((r) => [r.name, r.qty, money(r.sum)]),
    [B('Cəm'), { v: s.items, s: 'bold' }, bmoney(s.turnover)],
    ...(s.giftQty
      ? [[], [H('Hədiyyə verilən'), H('Say'), H('Dəyəri (AZN)')],
         ...s.itemRows.filter((r) => r.gift).map((r) => [r.name, r.qty, money(r.value)]),
         [B('Cəm'), { v: s.giftQty, s: 'bold' }, bmoney(s.giftValue)]]
      : []),
    ...(s.drinkRows.length
      ? [[], [H('Kombolarda verilən içki'), H('Say'), null],
         ...s.drinkRows.map((r) => [r.name, r.qty, null])]
      : []),
    [],
    [H('Xərc (nə alınıb)'), H('Miqdar'), H('Məbləğ (AZN)')],
    ...eg.map((r) => [r.name, qtyText(r.qty) || null, money(r.sum)]),
    [B('Cəm'), null, bmoney(expTotal)],
  ];

  // 4) Xərclər (hər alış ayrıca sətir)
  const expRows = [
    [H('Tarix'), H('Saat'), H('Nə alınıb'), H('Miqdar'), H('Vahid'), H('Vahidin qiyməti (AZN)'), H('Məbləğ (AZN)')],
    ...exps.map((e) => [
      { v: toDate(e.day), s: 'date' }, e.time, e.name,
      e.qty || null, e.qty ? e.unit : null,
      e.qty ? money(Math.round(e.amount / e.qty)) : null,
      money(e.amount),
    ]),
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
      o.items.map((i) => `${i.name} × ${i.qty}${i.gift ? ' (hədiyyə)' : ''}`).join(', '),
      money(o.total),
      o.received != null ? money(o.received) : null,
      o.change != null ? money(o.change) : null,
      o.status === 'cancelled' ? 'Ləğv edilib' : 'Ödənilib',
    ]),
  ];

  // 3) Satış sətirləri (hər məhsul ayrıca sətir — Pivot üçün rahatdır)
  const lineRows = [
    [H('Tarix'), H('Saat'), H('Sifariş №'), H('Növ'), H('Ödəniş'), H('Məhsul'), H('Qiymət (AZN)'), H('Say'), H('Məbləğ (AZN)'), H('Qeyd')],
  ];
  for (const o of ok) {
    for (const i of o.items) {
      lineRows.push([
        { v: toDate(o.day), s: 'date' }, o.time, o.no,
        label(ORDER_TYPES, o.type), label(PAY_METHODS, o.pay),
        i.name, money(i.price), i.qty, money(i.price * i.qty),
        i.gift ? `Hədiyyə (menyu qiyməti ${fmt(i.listPrice || 0)})` : null,
      ]);
    }
  }

  const blob = window.XLSX.build([
    { name: 'Xülasə', cols: [30, 16, 16], rows: sum },
    { name: 'Sifarişlər', cols: [12, 8, 11, 12, 12, 60, 12, 13, 12, 13], freeze: 1, filter: true, rows: ordersRows },
    { name: 'Satış sətirləri', cols: [12, 8, 11, 12, 12, 26, 13, 7, 14, 30], freeze: 1, filter: true, rows: lineRows },
    { name: 'Xərclər', cols: [12, 8, 26, 10, 8, 20, 14], freeze: 1, filter: true, rows: expRows },
    { name: 'Anbar', cols: [18, 13, 18, 11, 13, 11, 18], freeze: 1, rows: stockRows(ok) },
  ]);

  const fname = `Chef-Nuran-hesabat_${from}${from === to ? '' : '_' + to}.xlsx`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`Yükləndi: ${fname}`);
}

/* ============================================================
 * XƏRCLƏR
 * ============================================================ */
const expState = { range: 'today' };

function renderSuggest() {
  const counts = {};
  for (const e of loadExpenses().filter((x) => !x.deleted)) {
    const n = e.name.trim();
    counts[n] = (counts[n] || 0) + 1;
  }
  const recent = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const seen = new Set();
  const names = [...recent, ...EXP_SUGGEST].filter((n) => {
    const k = n.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 14);
  $('#e-suggest').innerHTML = names.map((n) => `<button type="button" class="chip chip-sm" data-ename="${esc(n)}">${esc(n)}</button>`).join('');
}

function updateUnitPrice() {
  const amount = parseMoney($('#e-amount').value);
  const qty = parseFloat(String($('#e-qty').value).replace(',', '.'));
  $('#e-unit-price').textContent = amount && qty > 0 ? `1 ${$('#e-unit').value} = ${azn(Math.round(amount / qty))}` : '';
}

function renderExpenses() {
  const { from, to } = rangeDates(expState.range);
  $$('[data-erange]').forEach((b) => b.classList.toggle('active', b.dataset.erange === expState.range));
  const list = expensesInRange(from, to).reverse();
  const total = list.reduce((t, e) => t + e.amount, 0);
  $('#e-total').textContent = azn(total);
  $('#exp-list').innerHTML = list.length
    ? list.map((e) => {
        const unitPrice = e.qty ? ` · 1 ${esc(e.unit)} = ${fmt(Math.round(e.amount / e.qty))}` : '';
        const when = (from !== to ? e.day.split('-').reverse().join('.') + ' ' : '') + e.time;
        return `
        <div class="exp-item">
          <div class="exp-info">
            <div class="exp-name">${esc(e.name)}</div>
            <div class="exp-meta muted">${when}${e.qty ? ` · ${+e.qty.toFixed(3)} ${esc(e.unit)}` : ''}${unitPrice}</div>
          </div>
          <div class="exp-amount">${fmt(e.amount)}</div>
          <button class="icon-btn icon-btn-sm" data-edel="${e.id}" aria-label="Sil">✕</button>
        </div>`;
      }).join('')
    : '<div class="empty muted">Bu dövrdə xərc yazılmayıb</div>';
  renderSuggest();
}

function addExpense(ev) {
  ev.preventDefault();
  const name = $('#e-name').value.trim();
  const amount = parseMoney($('#e-amount').value);
  const qtyRaw = parseFloat(String($('#e-qty').value).replace(',', '.'));
  const day = $('#e-date').value || dayKey();
  if (!name) { toast('Nə alındığını yazın'); $('#e-name').focus(); return; }
  if (!amount || amount <= 0) { toast('Məbləği yazın'); $('#e-amount').focus(); return; }
  const now = new Date();
  const list = loadExpenses();
  list.push({
    id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    ts: now.toISOString(),
    day,
    time: timeStr(now),
    name,
    qty: qtyRaw > 0 ? qtyRaw : null,
    unit: $('#e-unit').value,
    amount,
    device: Sync.deviceName(),
    updatedAt: now.toISOString(),
  });
  try {
    saveExpenses(list);
  } catch (e) {
    alert('Xərci yadda saxlamaq olmadı! ' + e.message);
    return;
  }
  Sync.queue('expense', list[list.length - 1]);
  toast(`Əlavə olundu: ${name} — ${azn(amount)}`);
  $('#e-name').value = '';
  $('#e-qty').value = '';
  $('#e-amount').value = '';
  updateUnitPrice();
  // Əlavə olunan günü göstər
  if (day !== dayKey()) expState.range = day >= rangeDates('week').from ? 'week' : 'month';
  renderExpenses();
  $('#e-name').focus();
}

function deleteExpense(id) {
  const list = loadExpenses();
  const e = list.find((x) => x.id === id);
  if (!e || !confirm(`"${e.name} — ${azn(e.amount)}" xərcini silmək istəyirsiniz?`)) return;
  e.deleted = true;
  e.updatedAt = new Date().toISOString();
  saveExpenses(list);
  Sync.queue('expense', e);
  renderExpenses();
}

/* ============================================================
 * ANBAR — qalıq. Hər satılan sifariş qalığı avtomatik azaldır.
 * Qalıq = son sayılan + sonra gələn − sonra satılan (ləğv edilən sifariş geri qayıdır).
 * Qalıq çatmasa da sifariş bloklanmır, xəta verilmir.
 * ============================================================ */
const STOCK_KEY = 'chefnuran.stock.v1';
const STOCK = window.STOCK_ITEMS.map((x) => {
  const m = MENU_BY_ID[x.id] || {};
  return { id: x.id, name: x.name || shortDrink(x.id), icon: x.icon || m.icon || '📦', low: x.low ?? 5, unit: x.unit || 'ədəd' };
});
// Satışla avtomatik azalan məhsullar (menyudakı içki və ya "uses"-də olan); qalanları əl ilə sayılır
const STOCK_AUTO = new Set(STOCK.filter((x) => MENU_BY_ID[x.id] || window.MENU.some((m) => m.uses && m.uses[x.id])).map((x) => x.id));
const r3 = (n) => Math.round(n * 1000) / 1000;
const qtyTxt = (n, x) => `${r3(n)}${x && x.unit !== 'ədəd' ? ' ' + x.unit : ''}`;
const STOCK_BY_ID = Object.fromEntries(STOCK.map((x) => [x.id, x]));
const stockUi = { mode: 'count', draft: {}, dirty: false };

function loadStock() {
  try {
    const v = JSON.parse(localStorage.getItem(STOCK_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function saveStock(list) {
  localStorage.setItem(STOCK_KEY, JSON.stringify(list));
}

// Bir sifariş sətri anbardan nə qədər işlədir: { stockId: say }
function itemUses(it) {
  const u = {};
  const add = (id, n) => { if (STOCK_BY_ID[id] && n) u[id] = (u[id] || 0) + n; };
  const m = MENU_BY_ID[it.id];
  add(it.id, it.qty); // içkinin özü (məs. Ayran)
  if (m && m.uses) for (const [id, n] of Object.entries(m.uses)) add(id, n * it.qty);
  for (const d of it.drinks || []) add(d.id, d.qty * it.qty); // kombodakı seçilmiş içki
  return u;
}

function computeStock() {
  const st = {};
  for (const x of STOCK) st[x.id] = { ...x, count: null, countTs: null, since: null, added: 0, sold: 0, soldToday: 0, current: null };
  const moves = loadStock().filter((mv) => !mv.deleted && st[mv.item]).sort((a, b) => a.ts.localeCompare(b.ts));
  for (const mv of moves) {
    const x = st[mv.item];
    if (mv.type === 'count') { x.count = mv.qty; x.countTs = mv.ts; x.since = mv.ts; x.added = 0; }
    else { if (!x.since) x.since = mv.ts; x.added += mv.qty; }
  }
  const today = dayKey();
  for (const o of loadOrders()) {
    if (o.status === 'cancelled') continue;
    for (const it of o.items) {
      for (const [id, n] of Object.entries(itemUses(it))) {
        const x = st[id];
        if (o.day === today) x.soldToday += n;
        if (x.since && o.ts > x.since) x.sold += n;
      }
    }
  }
  for (const x of Object.values(st)) {
    x.added = r3(x.added);
    if (x.since) x.current = r3((x.count || 0) + x.added - x.sold);
  }
  return st;
}

const whenStr = (ts) => {
  const d = new Date(ts);
  return (dayKey(d) === dayKey() ? 'bu gün ' : dateStr(d).slice(0, 5) + ' ') + timeStr(d);
};
const signed = (n) => (n > 0 ? `+${r3(n)}` : n < 0 ? `−${r3(-n)}` : '0');

function renderStock(force) {
  const listEl = $('#stock-list');
  const a = document.activeElement;
  // Ofisiant yazarkən siyahını yeniləmə (yazdığı itməsin); çıxanda yenilənəcək
  if (!force && a && a.classList.contains('stk-input') && listEl.contains(a)) { stockUi.dirty = true; return; }
  stockUi.dirty = false;
  const st = computeStock();
  const isCount = stockUi.mode === 'count';
  $$('#stk-modes [data-smode]').forEach((b) => b.classList.toggle('active', b.dataset.smode === stockUi.mode));
  $('#stk-hint').textContent = isCount
    ? 'Rəfdə indi nə qədər var — sayıb yazın (kq olanları 2.5 kimi). Boş qoyulanlar dəyişmir.'
    : 'Nə qədər gəldi — yazın, qalığın üstünə gəlir. Xarab olanı mənfi yazın (məs. -2).';
  const out = [], low = [];
  listEl.innerHTML = STOCK.map((x0) => {
    const x = st[x0.id];
    let cls = 'stk-unknown', meta;
    if (x.current !== null) {
      cls = x.current <= 0 ? 'stk-out' : x.current <= x.low ? 'stk-low' : 'stk-ok';
      if (x.current <= 0) out.push(x.name); else if (x.current <= x.low) low.push(x.name);
      const parts = [];
      if (x.countTs) parts.push(`sayıldı ${whenStr(x.countTs)}: ${qtyTxt(x.count, x)}`);
      if (x.added) parts.push(`gəldi ${signed(x.added)}`);
      if (STOCK_AUTO.has(x.id)) parts.push(`satıldı ${x.sold ? `−${x.sold}` : 0}`);
      else if (!x.countTs) parts.push('əl ilə sayılır');
      meta = parts.join(' · ');
    } else {
      meta = STOCK_AUTO.has(x.id) ? `Sayılmayıb · bu gün satıldı ${x.soldToday}` : 'Sayılmayıb · əl ilə sayılır';
    }
    const draft = stockUi.draft[x.id] ?? '';
    return `
      <div class="stk-row ${cls}">
        <span class="stk-ic">${x.icon}</span>
        <div class="stk-info">
          <div class="stk-name">${esc(x.name)}</div>
          <div class="stk-meta">${esc(meta)}</div>
        </div>
        <div class="stk-now"><strong>${x.current === null ? '—' : r3(x.current)}</strong><small>${x.unit === 'ədəd' ? 'qalıq' : x.unit}</small></div>
        <input class="field stk-input" data-sid="${x.id}" type="text" inputmode="${isCount ? (x.unit === 'ədəd' ? 'numeric' : 'decimal') : 'text'}" autocomplete="off"
               placeholder="${isCount ? 'say' : '+ gəldi'}" value="${esc(String(draft))}" aria-label="${esc(x.name)}">
      </div>`;
  }).join('');
  $('#stk-alert').innerHTML =
    (out.length ? `<span class="stk-badge stk-badge-out">Bitib: ${esc(out.join(', '))}</span>` : '') +
    (low.length ? `<span class="stk-badge stk-badge-low">Az qalıb: ${esc(low.join(', '))}</span>` : '');
  updateStockSave();
  renderStockHistory();
}

function stockDraftEntries() {
  return Object.entries(stockUi.draft)
    .map(([id, v]) => {
      const n = parseFloat(String(v).replace(',', '.').replace('+', ''));
      return [id, (STOCK_BY_ID[id] || {}).unit === 'ədəd' ? Math.round(n) : r3(n)];
    })
    .filter(([, n]) => isFinite(n) && (stockUi.mode === 'count' ? n >= 0 : n !== 0));
}
function updateStockSave() {
  const n = stockDraftEntries().length;
  const b = $('#stk-save');
  b.disabled = !n;
  b.textContent = n
    ? `✓ Yadda saxla (${n} məhsul)`
    : stockUi.mode === 'count' ? 'Sayı yazın, sonra yadda saxlayın' : 'Gələn malı yazın, sonra yadda saxlayın';
}

function saveStockDraft() {
  const entries = stockDraftEntries();
  if (!entries.length) return;
  const now = new Date();
  const list = loadStock();
  const recs = entries.map(([item, qty]) => ({
    id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    ts: now.toISOString(),
    day: dayKey(now),
    time: timeStr(now),
    item,
    type: stockUi.mode, // 'count' — sayıldı (qalıq), 'add' — gəldi
    qty,
    device: Sync.deviceName(),
    updatedAt: now.toISOString(),
  }));
  try {
    saveStock(list.concat(recs));
  } catch (e) {
    alert('Anbarı yadda saxlamaq olmadı! ' + e.message);
    return;
  }
  Sync.queueMany('stock', recs);
  stockUi.draft = {};
  if (document.activeElement) document.activeElement.blur();
  renderStock(true);
  toast(`📦 ${recs.length} məhsul yadda saxlandı`);
}

function renderStockHistory() {
  const moves = loadStock().filter((mv) => !mv.deleted && STOCK_BY_ID[mv.item])
    .sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, 40);
  $('#stk-history').innerHTML = moves.length
    ? moves.map((mv) => {
        const x = STOCK_BY_ID[mv.item];
        const u = x.unit === 'ədəd' ? '' : ' ' + esc(x.unit);
        const what = mv.type === 'count' ? `Sayıldı: <b>${r3(mv.qty)}${u}</b>` : `Gəldi: <b>${signed(mv.qty)}${u}</b>`;
        return `
        <div class="exp-item">
          <div class="exp-info">
            <div class="exp-name">${x.icon} ${esc(x.name)} — ${what}</div>
            <div class="exp-meta muted">${whenStr(mv.ts)}${mv.device ? ` · ${esc(mv.device)}` : ''}</div>
          </div>
          <button class="icon-btn icon-btn-sm" data-sdel="${mv.id}" aria-label="Sil">✕</button>
        </div>`;
      }).join('')
    : '<div class="empty muted">Hələ heç nə yazılmayıb.<br>Qalığı sayın və yuxarıda yazın — sonra hər satış avtomatik çıxılacaq.</div>';
}

function deleteStockMove(id) {
  const list = loadStock();
  const mv = list.find((x) => x.id === id);
  if (!mv) return;
  const x = STOCK_BY_ID[mv.item] || { name: mv.item };
  const what = mv.type === 'count' ? `sayıldı: ${qtyTxt(mv.qty, x)}` : `gəldi: ${signed(mv.qty)}`;
  if (!confirm(`"${x.name} — ${what}" qeydini silmək istəyirsiniz?`)) return;
  mv.deleted = true;
  mv.updatedAt = new Date().toISOString();
  saveStock(list);
  Sync.queue('stock', mv);
  renderStock(true);
}

/* ============================================================
 * SİNXRONİZASİYA (bütün cihazlar — Google Sheets)
 * ============================================================ */
const STOCK_OPS = { count: 'Sayıldı (qalıq)', add: 'Gəldi' };
const stockName = (id) => (STOCK_BY_ID[id] || { name: id }).name;
Sync.rowFor = (kind, d) => (kind === 'stock-in-expense'
  // Köhnə skript: anbar qeydi "Xərclər" vərəqində — məbləğ boş, xərc cəminə düşmür
  ? [d.day, d.time, `📦 Anbar: ${stockName(d.item)} — ${STOCK_OPS[d.type] || d.type}`, d.qty, (STOCK_BY_ID[d.item] || {}).unit || 'ədəd', '',
     d.deleted ? 'Anbar qeydi (silinib)' : 'Anbar qeydi (xərc deyil)', d.device || '']
  : kind === 'stock'
  ? [d.day, d.time, (STOCK_BY_ID[d.item] || { name: d.item }).name, STOCK_OPS[d.type] || d.type, qtyTxt(d.qty, STOCK_BY_ID[d.item]),
     d.deleted ? 'Silinib' : '', d.device || '']
  : kind === 'order'
  ? [d.day, d.time, d.no, label(ORDER_TYPES, d.type), label(PAY_METHODS, d.pay),
     d.items.map((i) => `${i.name} × ${i.qty}${i.gift ? ' (hədiyyə)' : ''}`).join(', '),
     d.total / 100, d.status === 'cancelled' ? 'Ləğv edilib' : 'Ödənilib', d.device || '']
  : [d.day, d.time, d.name, d.qty || '', d.qty ? d.unit : '', d.amount / 100, d.deleted ? 'Silinib' : '', d.device || '']);

function mergeById(local, remote) {
  if (!remote.length) return null;
  const byId = new Map(local.map((r) => [r.id, r]));
  let changed = false;
  for (const r of remote) {
    if (!r || !r.id) continue;
    const l = byId.get(r.id);
    if (!l || (r.updatedAt || r.ts || '') > (l.updatedAt || l.ts || '')) {
      byId.set(r.id, r);
      changed = true;
    }
  }
  return changed ? [...byId.values()] : null;
}

Sync.onPull = (orders, expenses, stock = []) => {
  // Köhnə skript: anbar qeydləri "Xərclər" ilə gəlir — ayır
  const wrapped = expenses.filter((e) => e && e._kind === 'stock' && e.stock);
  const s = mergeById(loadStock(), stock.concat(wrapped.map((e) => e.stock)));
  if (s) saveStock(s);
  const o = mergeById(loadOrders(), orders);
  if (o) saveOrders(o);
  const e = mergeById(loadExpenses(), expenses.filter((x) => !(x && x._kind === 'stock')));
  if (e) saveExpenses(e);
  applyReceipts();
};

// Qəbzlər (menu.js → RECEIPTS): hər cihazda bir dəfə, eyni id ilə — dublikat olmur.
// Serverdən yükləmədən SONRA işləyir ki, başqa cihazda silinmiş qeyd geri qayıtmasın.
function applyReceipts() {
  const stock = loadStock(), exps = loadExpenses();
  const haveS = new Set(stock.map((r) => r.id)), haveE = new Set(exps.map((r) => r.id));
  const newS = [], newE = [];
  for (const rc of window.RECEIPTS || []) {
    const base = { ts: rc.ts, day: rc.day, time: rc.time, device: 'Qəbz', updatedAt: rc.ts };
    (rc.stock || []).forEach((s, i) => {
      const id = `${rc.id}-s${i}`;
      if (!haveS.has(id)) newS.push({ ...base, id, item: s.item, type: 'add', qty: s.qty });
    });
    (rc.expenses || []).forEach((e, i) => {
      const id = `${rc.id}-e${i}`;
      if (!haveE.has(id)) newE.push({ ...base, id, name: e.name, qty: e.qty, unit: e.unit, amount: e.amount });
    });
  }
  if (newS.length) { saveStock(stock.concat(newS)); Sync.queueMany('stock', newS); }
  if (newE.length) { saveExpenses(exps.concat(newE)); Sync.queueMany('expense', newE); }
}

// Köhnə tətbiq versiyası anbar qeydlərini xərclərin içinə yazmış ola bilər — anbara köçür
function moveStockOutOfExpenses() {
  const all = loadExpenses();
  const wrapped = all.filter((e) => e && e._kind === 'stock');
  if (!wrapped.length) return;
  const s = mergeById(loadStock(), wrapped.filter((e) => e.stock).map((e) => e.stock));
  if (s) saveStock(s);
  saveExpenses(all.filter((e) => !(e && e._kind === 'stock')));
}

// Sinxronu ilk dəfə qoşanda bu cihazdakı köhnə qeydlər də göndərilsin
const SEED_KEY = 'chefnuran.sync.seeded';
function seedOnce() {
  const c = Sync.cfg();
  if (!c || localStorage.getItem(SEED_KEY) === c.url) return;
  queueAllLocal();
}
function queueAllLocal() {
  const c = Sync.cfg();
  if (c) localStorage.setItem(SEED_KEY, c.url);
  const stamp = (r) => ({
    ...r,
    updatedAt: r.updatedAt || r.ts || new Date().toISOString(),
    device: !r.device || r.device === Sync.deviceId() ? Sync.deviceName() : r.device,
  });
  Sync.queueMany('order', loadOrders().map(stamp));
  Sync.queueMany('expense', loadExpenses().map(stamp));
  Sync.queueMany('stock', loadStock().map(stamp));
}

function renderSyncPill(st) {
  const pill = $('#sync-pill');
  let cls = 'off', text = 'Lokal';
  if (st.enabled) {
    if (st.busy) { cls = 'busy'; text = 'Yenilənir…'; }
    else if (st.error) { cls = 'err'; text = st.pending ? `${st.pending} gözləyir` : 'Xəta'; }
    else if (st.pending) { cls = 'busy'; text = `${st.pending} gözləyir`; }
    else { cls = 'ok'; text = 'Sinxron'; }
  }
  pill.className = `sync-pill sync-${cls}`;
  $('#sync-pill-text').textContent = text;
  pill.title = st.enabled ? (st.error || 'Bütün cihazlar sinxrondur') : 'Sifarişlər yalnız bu cihazdadır';
  if ($('#dlg-sync').open) renderSyncStatus(st);
}

function renderSyncStatus(st = Sync.status()) {
  const el = $('#s-status');
  if (!st.enabled) {
    el.className = 'sync-status';
    el.textContent = 'Sinxron qoşulmayıb — sifarişlər yalnız bu cihazda saxlanılır.';
    return;
  }
  const last = st.last ? timeStr(new Date(st.last)) : '—';
  if (st.error) {
    el.className = 'sync-status sync-status-err';
    el.textContent = `⚠️ ${st.error}${st.pending ? ` · ${st.pending} qeyd göndərilməyib` : ''}`;
  } else if (st.pending || st.busy) {
    el.className = 'sync-status sync-status-busy';
    el.textContent = `⏳ Göndərilir… ${st.pending ? `(${st.pending} qeyd)` : ''}`;
  } else {
    el.className = 'sync-status sync-status-ok';
    el.textContent = `✔ Sinxrondur · son yenilənmə ${last}`;
  }
}

const appBase = () => location.href.split('#')[0];

let gasCode = '';
function prefetchCode() {
  if (gasCode) return;
  fetch('google-apps-script/Code.gs', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.text() : ''))
    .then((t) => { gasCode = t; })
    .catch(() => {});
}

async function copyCode() {
  if (!gasCode) {
    try { gasCode = await (await fetch('google-apps-script/Code.gs')).text(); } catch { /* aşağıda */ }
  }
  if (!gasCode) { toast('Kodu yükləmək olmadı — internetə baxın'); return; }
  try {
    await navigator.clipboard.writeText(gasCode);
    toast('📋 Kod kopyalandı — indi Apps Script-i açın');
  } catch {
    // Kopyalama icazəsi yoxdursa: mətni göstər, əl ilə kopyalansın
    const ta = $('#s-code-text');
    ta.value = gasCode;
    ta.classList.remove('hidden');
    ta.focus();
    ta.select();
    toast('Mətni seçib kopyalayın');
  }
}

function openSyncDialog() {
  prefetchCode();
  const c = Sync.cfg() || Sync.defaults();
  $('#s-setup').open = !Sync.enabled();
  const sheetUrl = c.sheetUrl || localStorage.getItem('chefnuran.sync.sheetUrl');
  $('#s-sheet').classList.toggle('hidden', !sheetUrl);
  if (sheetUrl) $('#s-sheet').href = sheetUrl;
  // Standart serverdə cədvəlin ünvanı hələ bilinmirsə — serverdən soruş
  if (!sheetUrl && Sync.enabled()) {
    Sync.test(Sync.cfg()).then((j) => {
      if (!j.sheetUrl) return;
      localStorage.setItem('chefnuran.sync.sheetUrl', j.sheetUrl);
      $('#s-sheet').href = j.sheetUrl;
      $('#s-sheet').classList.remove('hidden');
    }).catch(() => {});
  }
  $('#s-url').value = c.url || '';
  $('#s-key').value = c.key || '';
  $('#s-name').value = c.name || '';
  $('#s-link-box').classList.add('hidden');
  $('#s-off').classList.toggle('hidden', !Sync.enabled());
  $('#s-link').classList.toggle('hidden', !Sync.enabled());
  renderSyncStatus();
  $('#dlg-sync').showModal();
}

async function saveSync() {
  const url = $('#s-url').value.trim();
  const key = $('#s-key').value.trim();
  const name = $('#s-name').value.trim();
  if (!/^https?:\/\//.test(url)) { toast('Google Apps Script URL-ni yazın'); $('#s-url').focus(); return; }
  if (!key) { toast('Parolu yazın'); $('#s-key').focus(); return; }
  const btn = $('#s-save');
  btn.disabled = true;
  btn.textContent = 'Yoxlanılır…';
  let ping;
  try {
    ping = await Sync.test({ url, key });
  } catch (e) {
    const el = $('#s-status');
    el.className = 'sync-status sync-status-err';
    el.textContent = `⚠️ Qoşulmaq olmadı: ${e.name === 'TypeError' ? 'URL səhvdir və ya internet yoxdur' : e.message}`;
    return;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Yadda saxla və qoş';
  }
  const prev = Sync.cfg();
  const serverChanged = !prev || prev.url !== url || prev.key !== key;
  Sync.setCfg({ url, key, name, sheetUrl: (ping && ping.sheetUrl) || (prev && prev.sheetUrl) || '' });
  localStorage.setItem(SEED_KEY, url);
  if (serverChanged) queueAllLocal();
  if (ping && ping.sheetUrl) { $('#s-sheet').href = ping.sheetUrl; $('#s-sheet').classList.remove('hidden'); }
  $('#s-setup').open = false;
  $('#s-off').classList.remove('hidden');
  $('#s-link').classList.remove('hidden');
  toast('☁️ Sinxron qoşuldu');
  await Sync.syncNow();
  rerenderCurrent();
}

function showSyncLink() {
  const c = Sync.cfg();
  if (!c) return;
  const link = Sync.linkFor(c, appBase());
  $('#s-link-input').value = link;
  $('#s-link-box').classList.remove('hidden');
  $('#s-link-input').select();
  if (navigator.share) {
    navigator.share({ title: 'Chef Nuran — Kassa', text: 'Bu linki açın — cihaz sinxrona qoşulacaq', url: link }).catch(() => {});
  }
}

async function copySyncLink() {
  const v = $('#s-link-input').value;
  try {
    await navigator.clipboard.writeText(v);
    toast('Link kopyalandı');
  } catch {
    $('#s-link-input').select();
    document.execCommand('copy');
    toast('Link kopyalandı');
  }
}

function disableSync() {
  const pending = Sync.status().pending;
  const msg = pending
    ? `${pending} qeyd hələ serverə göndərilməyib! Söndürsəniz, onlar yalnız bu cihazda qalacaq. Söndürülsün?`
    : 'Sinxron söndürülsün? Qeydlər bu cihazda qalacaq, amma başqa cihazlarla paylaşılmayacaq.';
  if (!confirm(msg)) return;
  Sync.setCfg(null);
  $('#dlg-sync').close();
  toast('Sinxron söndürüldü');
}

// #sync=... linki ilə açılanda avtomatik qoşul
function importSyncLink() {
  const c = Sync.parseLink(location.hash);
  if (!c) return;
  history.replaceState(null, '', appBase());
  const prev = Sync.cfg();
  if (prev && prev.url === c.url && prev.key === c.key) return;
  Sync.setCfg({ ...c, name: (prev && prev.name) || '' });
  queueAllLocal();
  toast('☁️ Bu cihaz sinxrona qoşuldu');
  Sync.syncNow().then(rerenderCurrent);
}

/* ============================================================
 * NAVİQASİYA və HADİSƏLƏR
 * ============================================================ */
let currentView = 'order';
function rerenderCurrent() {
  renderCart();
  if (currentView === 'report') renderReport();
  if (currentView === 'expense') renderExpenses();
  if (currentView === 'stock') renderStock();
}

function showView(v) {
  currentView = v;
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === v));
  $('#view-order').classList.toggle('hidden', v !== 'order');
  $('#view-report').classList.toggle('hidden', v !== 'report');
  $('#view-expense').classList.toggle('hidden', v !== 'expense');
  $('#view-stock').classList.toggle('hidden', v !== 'stock');
  if (v === 'stock') renderStock(true);
  if (v === 'report') renderReport();
  if (v === 'expense') { $('#e-date').value = dayKey(); renderExpenses(); }
  if (v !== 'order' && Sync.enabled()) Sync.syncNow().then(rerenderCurrent);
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
    if (MENU_BY_ID[id].drinks) {
      // Kombo: əlavə edəndə içki seçilir; "−" sonuncu əlavə olunanı azaldır
      if (b.dataset.dec) {
        const { lastKey } = cardQty(id);
        if (lastKey) changeQty(lastKey, -1);
      } else openDrinkPicker(id);
      return;
    }
    changeQty(id, b.dataset.dec ? -1 : +1);
    if (!b.dataset.dec) {
      const card = $(`.dish[data-id="${id}"]`, $('#menu-grid'));
      if (card) card.classList.add('bump');
    }
  });
  $('#dlg-drink').addEventListener('click', onDrinkClick);
  $('#dlg-drink').addEventListener('close', () => { drinkPick = null; });
  $('#cart-lines').addEventListener('click', (e) => {
    const inc = e.target.closest('[data-inc]');
    const dec = e.target.closest('[data-dec]');
    const gift = e.target.closest('[data-gift]');
    if (inc) changeQty(inc.dataset.inc, +1);
    if (dec) changeQty(dec.dataset.dec, -1);
    if (gift) makeGift(gift.dataset.gift);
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
  $('#btn-excel').addEventListener('click', exportExcelSynced);

  $('#sync-pill').addEventListener('click', openSyncDialog);
  $('#s-save').addEventListener('click', saveSync);
  $('#s-now').addEventListener('click', () => Sync.syncNow().then(rerenderCurrent));
  $('#s-link').addEventListener('click', showSyncLink);
  $('#s-copy').addEventListener('click', copySyncLink);
  $('#s-off').addEventListener('click', disableSync);
  $('#s-close').addEventListener('click', () => $('#dlg-sync').close());
  $('#s-copy-code').addEventListener('click', copyCode);
  Sync.on(renderSyncPill);
  window.addEventListener('online', () => Sync.syncNow().then(rerenderCurrent));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') Sync.syncNow().then(rerenderCurrent);
  });

  $('#exp-form').addEventListener('submit', addExpense);
  $('#e-suggest').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ename]');
    if (!b) return;
    $('#e-name').value = b.dataset.ename;
    $('#e-qty').focus();
  });
  ['#e-amount', '#e-qty', '#e-unit'].forEach((sel) => $(sel).addEventListener('input', updateUnitPrice));
  $('#e-range').addEventListener('click', (e) => {
    const b = e.target.closest('[data-erange]');
    if (!b) return;
    expState.range = b.dataset.erange;
    renderExpenses();
  });
  $('#exp-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-edel]');
    if (b) deleteExpense(b.dataset.edel);
  });
  $('#stk-modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-smode]');
    if (!b || b.dataset.smode === stockUi.mode) return;
    if (stockDraftEntries().length && !confirm('Yazılan rəqəmlər yadda saxlanmayıb. Silinsin?')) return;
    stockUi.mode = b.dataset.smode;
    stockUi.draft = {};
    renderStock(true);
  });
  $('#stock-list').addEventListener('input', (e) => {
    const i = e.target.closest('[data-sid]');
    if (!i) return;
    stockUi.draft[i.dataset.sid] = i.value;
    updateStockSave();
  });
  $('#stock-list').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const inputs = $$('.stk-input', $('#stock-list'));
    const next = inputs[inputs.indexOf(e.target) + 1];
    if (next) next.focus(); else e.target.blur();
  });
  $('#stock-list').addEventListener('focusout', () => setTimeout(() => {
    if (stockUi.dirty && !$('#stock-list').contains(document.activeElement)) renderStock();
  }, 0));
  $('#stk-save').addEventListener('click', saveStockDraft);
  $('#stk-history').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sdel]');
    if (b) deleteStockMove(b.dataset.sdel);
  });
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
  $('#e-date').value = dayKey();
  tickClock();
  setInterval(tickClock, 15000);

  moveStockOutOfExpenses();
  importSyncLink();
  seedOnce(); // standart serverə ilk dəfə qoşulanda bu cihazdakı köhnə qeydlər də göndərilsin
  renderSyncPill(Sync.status());
  if (Sync.enabled()) Sync.syncNow().then(rerenderCurrent);
  else applyReceipts();
  // Hər 60 saniyədən bir: göndərilməyənləri göndər, başqa cihazların dəyişikliklərini yüklə
  setInterval(() => { if (Sync.enabled()) Sync.syncNow().then(rerenderCurrent); }, 60000);

  // Brauzerdən yaddaşı silinməməsini xahiş et
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // Oflayn iş üçün (yalnız https və ya localhost-da)
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
