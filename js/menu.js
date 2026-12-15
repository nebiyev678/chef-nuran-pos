/*
 * Chef Nuran — MENYU
 * ------------------------------------------------------------
 * Qiymətlər QƏPİKLƏ yazılır (250 = 2.50 AZN), yuvarlaqlaşdırma xətası olmasın deyə.
 * Qiyməti dəyişmək üçün sadəcə "price" rəqəmini dəyişin.
 * Yeni məhsul əlavə etmək üçün eyni formatda yeni sətir yazın ("id" təkrarlanmamalıdır).
 * Köhnə sifarişlər öz qiymətini saxlayır — qiymət dəyişsə, keçmiş hesabat dəyişmir.
 */
window.MENU_CATEGORIES = [
  { id: 'combo', name: '⭐ Kombolar' },
  { id: 'doner', name: 'Dönər & Şaurma' },
  { id: 'snack', name: 'Qəlyanaltı' },
  { id: 'soup',  name: 'Şorbalar' },
  { id: 'drink', name: 'İçkilər' },
];

window.MENU = [
  // Kombolar — "contents" kartda tərkib kimi göstərilir.
  // "drinks": içki seçimi — kombo əlavə ediləndə ofisiant hansı içkini verdiyini seçir
  // (count = neçə içki, options = içkilər bölməsindəki id-lər; siyahını buradan dəyişin).
  // extra = həmin içki seçiləndə HƏR içki üçün əlavə qiymət (qəpiklə), məs. 'cola-03': 50 → +0.50 AZN.
  // 0.5 L Cola / Fanta: 0.3 L-dən hər içki üçün +0.50 AZN baha.
  { id: 'kombo-doner-merci', cat: 'combo', name: 'Kombo: Dönər + Mərci + İçki', price: 550,  img: 'img/kombo-doner-merci.jpg',
    contents: ['Toyuq dönər çörəkdə', 'Mərci şorbası'], uses: { corek: 1 },
    // Ayran ilə 5.50, Cola / Fanta 0.3 L ilə 6.00, 0.5 L ilə 6.50
    drinks: { count: 1, options: ['cola-03', 'fanta-03', 'cola-05', 'fanta-05', 'ayran'],
      extra: { 'cola-03': 50, 'fanta-03': 50, 'cola-05': 100, 'fanta-05': 100 } } },
  { id: 'kombo-mektebli',    cat: 'combo', name: 'Məktəbli kombosu',            price: 790,  img: 'img/kombo-mektebli.jpg',
    contents: ['2 × Toyuq dönər çörəkdə', '1 × Kartof fri'], uses: { corek: 2 },
    // 2 Ayran ilə 7.90; hər Cola/Fanta 0.3 L +0.30 (2 ədəd → 8.50); hər 0.5 L +0.80 (2 ədəd → 9.50)
    drinks: { count: 2, options: ['cola-03', 'fanta-03', 'cola-05', 'fanta-05', 'ayran'],
      extra: { 'cola-03': 30, 'fanta-03': 30, 'cola-05': 80, 'fanta-05': 80 } } },
  { id: 'kombo-basdirma-3',  cat: 'combo', name: 'Kombo: 3 Basdırma + 1 L içki', price: 990,  img: 'img/kombo-basdirma-3.jpg',
    contents: ['3 × Basdırma toyuq dönər'], uses: { corek: 3 },
    drinks: { count: 1, options: ['cola-1', 'fanta-1'] } },
  { id: 'kombo-lavas-3',     cat: 'combo', name: 'Kombo: 3 Lavaş + 3 İçki + Fri', price: 1090, img: 'img/kombo-lavas-3.jpg',
    contents: ['3 × Toyuq dönər lavaşda', '1 × Kartof fri'], uses: { lavas: 3 },
    // 3 × Cola/Fanta 0.3 L və ya Ayran — 10.90; hər 0.5 L +0.50 (3 ədəd → 12.40)
    drinks: { count: 3, options: ['cola-03', 'fanta-03', 'cola-05', 'fanta-05', 'ayran'],
      extra: { 'cola-05': 50, 'fanta-05': 50 } } },

  // Dönər & Şaurma
  { id: 'basdirma-toyuq',    cat: 'doner', name: 'Basdırma toyuq',        price: 300, img: 'img/basdirma-toyuq.jpg', badge: 'Ən çox sifariş edilən', uses: { corek: 1 } },
  { id: 'toyuq-doner-corek', cat: 'doner', name: 'Toyuq dönər çörəkdə',   price: 250, img: 'img/toyuq-doner-corek.jpg', uses: { corek: 1 } },
  { id: 'toyuq-doner-lavas', cat: 'doner', name: 'Toyuq dönər lavaş',     price: 250, img: 'img/toyuq-doner-lavas.jpg', uses: { lavas: 1 } },
  { id: 'saurma-lavas',      cat: 'doner', name: 'Şaurma lavaş',          price: 350, img: 'img/saurma-lavas.jpg', note: 'kartof fri ilə', uses: { lavas: 1 } },
  { id: 'saurma-corek',      cat: 'doner', name: 'Şaurma çörəkdə',        price: 350, img: 'img/saurma-corek.jpg', note: 'kartof fri ilə', uses: { corek: 1 } },
  { id: 'porsiya-doner',     cat: 'doner', name: 'Porsiya dönər',         price: 600, img: 'img/porsiya-doner.jpg' },
  { id: 'plovustu-doner',    cat: 'doner', name: 'Plovüstü dönər',        price: 650, img: 'img/plovustu-doner.jpg' },

  // Qəlyanaltı
  { id: 'nagets-fri',        cat: 'snack', name: 'Nagets + fri',          price: 550, img: 'img/nagets-fri.jpg' },
  { id: 'kartof-fri',        cat: 'snack', name: 'Kartof fri',            price: 300, img: 'img/kartof-fri.jpg' },

  // Şorbalar
  { id: 'merci-supu',        cat: 'soup',  name: 'Mərci supu',            price: 290, img: 'img/merci-supu.jpg' },
  { id: 'toyuq-supu',        cat: 'soup',  name: 'Tərəvəzli toyuq supu',  price: 350, img: 'img/toyuq-supu.jpg' },

  // İçkilər
  { id: 'ayran',             cat: 'drink', name: 'Ayran',                 price: 60,  icon: '🥛' },
  { id: 'su',                cat: 'drink', name: 'Su',                    price: 50,  icon: '💧' },
  { id: 'cay',               cat: 'drink', name: 'Çay',                   price: 50,  icon: '🍵' },
  { id: 'qehve',             cat: 'drink', name: 'Qəhvə',                 price: 70,  icon: '☕' },
  { id: 'coplu-sire',        cat: 'drink', name: 'Çöplü şirə',            price: 80,  icon: '🧃' },
  { id: 'cola-03',           cat: 'drink', name: 'Coca-Cola 0.3 L',       price: 100, icon: '🥤' },
  { id: 'fanta-03',          cat: 'drink', name: 'Fanta 0.3 L',           price: 100, icon: '🥤' },
  { id: 'cola-05',           cat: 'drink', name: 'Coca-Cola 0.5 L',       price: 150, icon: '🥤' },
  { id: 'fanta-05',          cat: 'drink', name: 'Fanta 0.5 L',           price: 150, icon: '🥤' },
  { id: 'cola-1',            cat: 'drink', name: 'Coca-Cola 1 L',         price: 200, icon: '🍾' },
  { id: 'fanta-1',           cat: 'drink', name: 'Fanta 1 L',             price: 200, icon: '🍾' },
];

/* ============================================================
 * ANBAR — sayı izlənən məhsullar (📦 Anbar bölməsi)
 * ------------------------------------------------------------
 * Hər satılan sifariş qalığı avtomatik azaldır:
 *  - içkilər: id menyudakı içki ilə eynidirsə, satılan hər içki −1 (kombodakı seçilmiş içkilər də);
 *  - çörək / lavaş: menyu məhsulunun "uses" sahəsinə görə, məs. uses: { corek: 1 }.
 * Yeni məhsul izləmək üçün bura sətir əlavə edin (id, ad, ikon; low = "az qalıb" həddi; unit = vahid, standart "ədəd").
 * Heç bir menyu məhsulu işlətmirsə (kartof, mayonez…) — satışla azalmır, yalnız "Gəldi" və "Say" ilə yazılır.
 * İçkilər üçün ad və ikon menyudan götürülür.
 * ============================================================ */
window.STOCK_ITEMS = [
  { id: 'corek',      name: 'Çörək', icon: '🍞', low: 10 },
  { id: 'lavas',      name: 'Lavaş', icon: '🌯', low: 10 },
  { id: 'ayran' },
  { id: 'cola-03' },
  { id: 'fanta-03' },
  { id: 'cola-05' },
  { id: 'fanta-05' },
  { id: 'cola-1' },
  { id: 'fanta-1' },
  { id: 'su' },
  { id: 'coplu-sire' },
  // Toplu məhsullar — əl ilə sayılır (kq ilə, məs. 2.5)
  { id: 'kartof-kq',   name: 'Kartof fri (dondurulmuş)', icon: '🍟', unit: 'kq', low: 1 },
  { id: 'mayonez',     name: 'Mayonez',        icon: '🫙', unit: 'kq', low: 2 },
  { id: 'tomat-pasta', name: 'Tomat pastası',  icon: '🍅', unit: 'kq', low: 0.5 },
  { id: 'sumax',       name: 'Sumax',          icon: '🌿', unit: 'kq', low: 0.1 },
  { id: 'sos-qabi',    name: 'Sos qabı (20 cc)', icon: '🥡', unit: 'ədəd', low: 20 },
];

/* ============================================================
 * QƏBZLƏR — bir dəfəlik idxal (hər cihazda eyni id → dublikat olmur)
 * stock: anbara "Gəldi"; expenses: "Xərclər"-ə. Silinsə, yenidən əlavə olunmur.
 * ============================================================ */
window.RECEIPTS = [
  {
    id: 'qebz-2026-12-15', day: '2026-12-15', time: '12:00', ts: '2026-12-15T08:00:00.000Z',
    stock: [
      { item: 'kartof-kq',  qty: 2.5 },
      { item: 'sumax',       qty: 0.5 },
      { item: 'sos-qabi',    qty: 100 },
      { item: 'tomat-pasta', qty: 2.1 },
      { item: 'mayonez',     qty: 10 },
    ],
    expenses: [
      { name: 'Kartof fri (dondurulmuş)', qty: 2.5, unit: 'kq',   amount: 850 },
      { name: 'Sumax',                    qty: 0.5, unit: 'kq',   amount: 400 },
      { name: 'Sos qabı 20 cc',           qty: 100, unit: 'ədəd', amount: 250 },
      { name: 'Tomat pastası (Blendo)',   qty: 2.1, unit: 'kq',   amount: 740 },
      { name: 'Mayonez (Solpro 67%)',     qty: 10,  unit: 'kq',   amount: 3400 },
      { name: 'Paket (balaca)',           qty: 1,   unit: 'ədəd', amount: 10 },
    ],
  },
];
