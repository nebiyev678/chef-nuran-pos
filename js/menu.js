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
  { id: 'kombo-doner-merci', cat: 'combo', name: 'Kombo: Dönər + Mərci + İçki', price: 550,  img: 'img/kombo-doner-merci.jpg',
    contents: ['Toyuq dönər çörəkdə', 'Mərci şorbası'],
    // Ayran ilə 5.50, Cola / Fanta ilə 6.00
    drinks: { count: 1, options: ['cola-03', 'fanta-03', 'ayran'], extra: { 'cola-03': 50, 'fanta-03': 50 } } },
  { id: 'kombo-mektebli',    cat: 'combo', name: 'Məktəbli kombosu',            price: 790,  img: 'img/kombo-mektebli.jpg',
    contents: ['2 × Toyuq dönər çörəkdə', '1 × Kartof fri'],
    // Ayran ilə 7.90, Cola / Fanta ilə 8.50 (hər Cola/Fanta +0.30; 1 Cola + 1 Ayran = 8.20)
    drinks: { count: 2, options: ['cola-03', 'fanta-03', 'ayran'], extra: { 'cola-03': 30, 'fanta-03': 30 } } },
  { id: 'kombo-basdirma-3',  cat: 'combo', name: 'Kombo: 3 Basdırma + 1 L içki', price: 990,  img: 'img/kombo-basdirma-3.jpg',
    contents: ['3 × Basdırma toyuq dönər'],
    drinks: { count: 1, options: ['cola-1', 'fanta-1'] } },
  { id: 'kombo-lavas-3',     cat: 'combo', name: 'Kombo: 3 Lavaş + 3 İçki + Fri', price: 1090, img: 'img/kombo-lavas-3.jpg',
    contents: ['3 × Toyuq dönər lavaşda', '1 × Kartof fri'],
    drinks: { count: 3, options: ['cola-03', 'fanta-03', 'ayran'] } },

  // Dönər & Şaurma
  { id: 'basdirma-toyuq',    cat: 'doner', name: 'Basdırma toyuq',        price: 300, img: 'img/basdirma-toyuq.jpg', badge: 'Ən çox sifariş edilən' },
  { id: 'toyuq-doner-corek', cat: 'doner', name: 'Toyuq dönər çörəkdə',   price: 250, img: 'img/toyuq-doner-corek.jpg' },
  { id: 'toyuq-doner-lavas', cat: 'doner', name: 'Toyuq dönər lavaş',     price: 250, img: 'img/toyuq-doner-lavas.jpg' },
  { id: 'saurma-lavas',      cat: 'doner', name: 'Şaurma lavaş',          price: 350, img: 'img/saurma-lavas.jpg', note: 'kartof fri ilə' },
  { id: 'saurma-corek',      cat: 'doner', name: 'Şaurma çörəkdə',        price: 350, img: 'img/saurma-corek.jpg', note: 'kartof fri ilə' },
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
