# Chef Nuran — Kassa (ofisiant sifariş tətbiqi)

Ofisiant menyudan yeməkləri seçir → **Təsdiqlə** → **Ödəniş** → sifariş yadda saxlanılır.
**Hesabat** bölməsində günün/dövrün dövriyyəsi görünür və bir düymə ilə **Excel (.xlsx)** faylına yüklənir.

![Menyu](docs/screenshot-menu.png)

## İş qaydası

1. **Sifariş** bölməsində yeməyə toxunun — səbətə əlavə olunur (`+` / `−` ilə sayı dəyişin).
   - **Hədiyyə (pulsuz) vermək:** məhsulu adi qaydada əlavə edin, sonra səbətdə həmin sətirdə
     **🎁 Hədiyyə et** düyməsinə toxunun — 1 ədəd 0.00 AZN-lik hədiyyə sətrinə keçir.
     Hədiyyələr dövriyyəyə düşmür, amma Hesabatda və Excel-də sayı və dəyəri ilə ayrıca göstərilir.
   - **Kombo içkisi:** komboya toxunanda içki seçimi açılır (Cola / Fanta / Ayran və s.).
     Bir içkili kombo seçimə toxunan kimi səbətə düşür; 2–3 içkili kombolarda hər içkini seçib
     **Səbətə əlavə et** basın. Hesabatda kombolarda verilən içkilər ayrıca sayılır.
     Qiymət içkidən asılıdır: **Dönər + Mərci** Ayran ilə 5.50, Cola/Fanta 0.3 L ilə 6.00, 0.5 L ilə 6.50;
     **Məktəbli** 2 Ayran ilə 7.90, 2 Cola/Fanta 0.3 L ilə 8.50, 2 × 0.5 L ilə 9.50 (qarışıq seçimdə hər içki ayrıca);
     **3 Lavaş** 0.3 L və ya Ayran ilə 10.90, hər 0.5 L +0.50 (3 × 0.5 L = 12.40).
     0.5 L Cola / Fanta hər içki üçün 0.3 L-dən 0.50 AZN bahadır.
     İçki siyahısını və əlavə qiymətləri `js/menu.js`-də kombonun `drinks` sahəsindən dəyişmək olar.
2. **Sifariş növünü** seçin: Zalda · Paket · Wolt · Bolt Food · Personal (işçinin özü üçün aldığı).
3. **Ödəniş üsulunu** seçin: Nağd · Kart. (Wolt / Bolt Food sifarişlərində avtomatik "Platforma" olur.)
4. **Təsdiqlə ➜** — sifarişin xülasəsi göstərilir, yoxlayın.
5. **Ödənişə keç** — nağdda alınan məbləği yazın, qalıq avtomatik hesablanır.
6. **✔ Ödənişi tamamla** — sifariş nömrə ilə yadda saxlanılır (nömrələr hər gün #1-dən başlayır).

## Hesabat və Excel

**📊 Hesabat** bölməsində tarix seçin (Bu gün / Dünən / Son 7 gün / Bu ay və ya istənilən aralıq):

- Dövriyyə, sifariş sayı, orta çek, satılan məhsul sayı
- Ödəniş üsuluna və sifariş növünə görə bölgü
- Məhsullar üzrə satış
- Sifarişlərin siyahısı — səhv sifarişi **Ləğv et** (dövriyyədən çıxılır, lazım olsa **Bərpa et**)

**⬇ Excel-ə yüklə** düyməsi `Chef-Nuran-hesabat_İİİİ-AA-GG.xlsx` faylı yaradır, 4 vərəqlə:

| Vərəq | Məzmun |
|---|---|
| **Xülasə** | Dövriyyə, xərclər, qalan, sifariş sayı, orta çek, ödəniş / növ / məhsul / xərc üzrə cəmlər |
| **Sifarişlər** | Hər sifariş bir sətir: tarix, saat, №, növ, ödəniş, məhsullar, cəm, alınan, qalıq, status |
| **Satış sətirləri** | Hər satılan məhsul bir sətir — Excel-də filtr və Pivot Table üçün |
| **Xərclər** | Hər alış bir sətir: tarix, nə alınıb, miqdar, vahidin qiyməti, məbləğ |
| **Anbar** | Hər məhsulun indiki qalığı və hesabat dövründə neçə ədəd satıldığı |

## Xərclər

**💸 Xərclər** bölməsində alışları yazın: nə alındı (Ət, Pomidor, Xiyar… düymələri ilə tez seçmək olar),
miqdar (istəyə görə, məs. 5 kq), ödənilən məbləğ və tarix. Miqdar yazılsa, vahidin qiyməti
(məs. 1 kq = 12.00 AZN) avtomatik hesablanır. Səhv yazılanı ✕ ilə silmək olar.
**Hesabat** bölməsi seçilmiş dövr üçün **Xərclər** və **Qalan = Dövriyyə − Xərclər** göstərir.

## Anbar (qalıq)

**📦 Anbar** bölməsi çörək, lavaş və içkilərin qalığını göstərir. Hər satış qalığı avtomatik azaldır:

- Dönər / şaurma **çörəkdə** və basdırma → −1 **Çörək**; **lavaşda** → −1 **Lavaş**
- Kombolar: Dönər + Mərci → 1 çörək, Məktəbli → 2 çörək, 3 Basdırma → 3 çörək, 3 Lavaş → 3 lavaş,
  üstəgəl seçilmiş içkilər (məs. 2 × Cola 0.3 L)
- Hər satılan içki (Ayran, Cola, Fanta, Su, Çöplü şirə) → −1; hədiyyə verilənlər də çıxılır
- Ləğv edilən sifariş qalığa geri qayıdır

**Toplu məhsullar** (Kartof fri, Mayonez, Tomat pastası, Sumax — **kq** ilə; Sos qabı — ədəd) satışla
azalmır: gələni **📥 Mal gəldi**, qalanı **📝 Qalığı say** ilə əl ilə yazın (məs. `2.5`).

Qəbzdən gələn mal `js/menu.js` → `RECEIPTS`-də bir dəfə yazılır: anbara "Gəldi" və **Xərclər**-ə ayrı-ayrı
sətirlər (15.12.2026 qəbzi: 56.50 AZN). Hər cihazda eyni id ilə əlavə olunur — dublikat olmur.

Necə istifadə etməli:

1. **📝 Qalığı say** — rəfdə neçə ədəd var, sayıb yazın, **Yadda saxla**. Boş qoyulanlar dəyişmir.
2. **📥 Mal gəldi** — gələn malın sayını yazın, qalığın üstünə gəlir (xarab olanı mənfi: `-2`).
3. Qalıq = son sayılan + sonra gələn − sonra satılan. Heç sayılmayan məhsulda "—" və bu gün neçə
   satıldığı göstərilir. Az qalanlar sarı, bitənlər qırmızı görünür.

Qalıq çatmasa da sifariş **bloklanmır və xəta vermir** (qalıq mənfiyə düşə bilər). Səhv yazılanı
"Son yazılanlar" siyahısında ✕ ilə silmək olar. Hansı məhsulun izləndiyini və yeməklərin nə
işlətdiyini `js/menu.js`-də dəyişmək olar (`STOCK_ITEMS` və məhsulların `uses` sahəsi).

**Anbar da Google Sheets ilə sinxron olur** — bütün cihazlar eyni qalığı görür, heç nə quraşdırmağa
ehtiyac yoxdur. Köhnə Google skriptində anbar qeydləri **Xərclər** vərəqinə yazılır: adı
"📦 Anbar: …", məbləği boş, statusu "Anbar qeydi (xərc deyil)" — xərc cəminə düşmür.

İstəsəniz, anbar üçün ayrıca **Anbar** vərəqi olsun deyə skripti yeniləyin (məcburi deyil):
● → **Necə quraşdırmaq?** → **Kodu kopyala** → script.google.com-da layihədə köhnə kodu əvəz edin →
💾 → **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (URL dəyişmir).
Bundan sonrakı anbar qeydləri **Anbar** vərəqinə düşəcək.

## Bütün cihazlarda görmək (Google Sheets sinxronu)

Sinxron qoşulmayıbsa, sifarişlər **yalnız həmin cihazın brauzerində** saxlanılır.
Sahibin öz telefonunda da sifarişləri görmək üçün hamısı sizin **Google Sheets** cədvəlinizə göndərilir.
İnternet kəsilsə, kassa işləməyə davam edir — qeydlər sonra avtomatik göndərilir.

**Bir dəfəlik quraşdırma (≈5 dəqiqə, telefondan da olur, kompüter lazım deyil):**
Addımlar tətbiqin içindədir: yuxarıda **● Lokal** düyməsi → **📱 Necə quraşdırmaq?**

1. **📋 Kodu kopyala** düyməsinə basın.
2. **↗ Yeni layihə aç** — [script.google.com/home/projects/create](https://script.google.com/home/projects/create)
   açılır (Google hesabınızla daxil olun). iPhone-da səhifə düz açılmasa: Safari-də **aA → Request Desktop Website**.
3. Redaktordakı mətni basıb saxlayın → **Select All** → **Paste**. 💾 **Save**.
4. **Deploy → New deployment** → ⚙️ **Web app** → **Who has access: Anyone** → **Deploy**.
5. **Authorize access** → hesabınızı seçin → **Advanced** → **Go to … (unsafe)** → **Allow**
   (öz skriptiniz üçün bu xəbərdarlıq normaldır).
6. **Web app URL**-ni kopyalayın, tətbiqdə yapışdırın, **yeni parol** seçin (ən azı 4 simvol),
   cihazın adını yazın (məs. *Kassa*) → **Yadda saxla və qoş**.
   İlk qoşulan cihazın parolu layihənin parolu olur. Cədvəl (**Chef Nuran — Satışlar**) Google Drive-ınızda
   avtomatik yaranır; tətbiqdə **📄 Google cədvəlini aç** düyməsi ilə açılır.
7. **📲 Başqa cihazı qoşmaq üçün link** → linki digər cihaza göndərin (WhatsApp) → orada açın — avtomatik qoşulur.

Yuxarıdakı nöqtə: 🟢 **Sinxron** — hər şey göndərilib · 🟡 **N gözləyir** — göndərilir / internet gözlənilir ·
🔴 **Xəta** — düyməyə basıb səbəbinə baxın.

Google cədvəlində **Sifarişlər** və **Xərclər** vərəqləri avtomatik yaranır — onları Google Sheets
tətbiqində də istənilən vaxt aça bilərsiniz. Linkdə parol var — onu kənar adamlara göndərməyin.

> Code.gs-i sonradan dəyişsəniz: **Yerləşdir → Yerləşdirmələri idarə et → ✏️ → Versiya: Yeni versiya → Yerləşdir**
> (URL eyni qalır).

## Vacib: məlumatların təhlükəsizliyi

- Sinxron qoşulubsa, məlumatlar Google cədvəlinizdə də saxlanılır — cihaz itsə belə itmir.
- Sinxron qoşulmayıbsa, hər gün sonunda **Excel faylını yükləyin** (ehtiyat nüsxə) və brauzerin
  "sayt məlumatlarını təmizlə" funksiyasını istifadə etməyin.

## Menyunu və qiymətləri dəyişmək

`js/menu.js` faylını açın. Qiymətlər qəpiklə yazılır: `price: 250` = **2.50 AZN**.
Yeni məhsul üçün eyni formatda sətir əlavə edin. Kombolardakı içki seçimləri `drinks: { count, options }` sahəsindədir (məs. Ayran bitəndə `'ayran'`-ı siyahıdan silin). Köhnə sifarişlər öz qiymətini saxlayır.
Şəkillər `img/` qovluğundadır. Faylları dəyişəndən sonra **iki yerdə** versiyanı artırın
ki, planşet yeni versiyanı tam yükləsin (köhnə və yeni fayllar qarışmasın):

- `sw.js` → `VERSION` (məs. `chefnuran-v20` → `chefnuran-v21`)
- `index.html` → bütün `?v=19` → `?v=20`

## Necə açmaq olar

Tətbiq sadə HTML/CSS/JavaScript-dir — quraşdırma tələb etmir.

- **Ən rahat yol:** saytı GitHub Pages (və ya Netlify / Cloudflare Pages) ilə yerləşdirin,
  planşetdə açın və brauzer menyusundan **"Ana ekrana əlavə et"** seçin — tətbiq kimi açılır
  və internet olmadan da işləyir.
- **Kompüterdə yoxlamaq üçün:** qovluqda `python3 -m http.server 8000` işə salın və
  `http://localhost:8000` açın.

---

### English summary

A single-device point-of-sale web app for the Chef Nuran restaurant (UI in Azerbaijani).
Waiters tap dishes → confirm → checkout (cash with change calculation, card, or Wolt / Bolt Food platform).
Orders are stored in the browser's `localStorage` and, optionally, synced across devices through a Google Sheet (Apps Script web app in `google-apps-script/Code.gs`, client in `js/sync.js`: offline outbox + incremental pull). The report tab shows turnover by date range and exports a
3-sheet `.xlsx` file (summary, orders, line items) with a built-in, dependency-free XLSX writer (`js/xlsx.js`).
Works offline as an installable PWA when served over HTTPS. Menu and prices live in `js/menu.js`.
Stock tab (📦 Anbar): stock = last count + deliveries since − units sold since (computed from orders;
recipes via `uses` / `STOCK_ITEMS` in `js/menu.js`); never blocks an order. Stock records go to their own sheet when the
deployed Apps Script supports the `stock` kind (v2); with an older script they travel through the expense
sheet wrapped as deleted, amount-less rows (`_kind: 'stock'`), so stock syncs without redeploying and old
clients ignore them.
