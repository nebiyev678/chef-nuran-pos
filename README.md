# Chef Nuran — Kassa (ofisiant sifariş tətbiqi)

Ofisiant menyudan yeməkləri seçir → **Təsdiqlə** → **Ödəniş** → sifariş yadda saxlanılır.
**Hesabat** bölməsində günün/dövrün dövriyyəsi görünür və bir düymə ilə **Excel (.xlsx)** faylına yüklənir.

![Menyu](docs/screenshot-menu.png)

## İş qaydası

1. **Sifariş** bölməsində yeməyə toxunun — səbətə əlavə olunur (`+` / `−` ilə sayı dəyişin).
   - **Hədiyyə (pulsuz) vermək:** məhsulu adi qaydada əlavə edin, sonra səbətdə həmin sətirdə
     **🎁 Hədiyyə et** düyməsinə toxunun — 1 ədəd 0.00 AZN-lik hədiyyə sətrinə keçir.
     Hədiyyələr dövriyyəyə düşmür, amma Hesabatda və Excel-də sayı və dəyəri ilə ayrıca göstərilir.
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

## Xərclər

**💸 Xərclər** bölməsində alışları yazın: nə alındı (Ət, Pomidor, Xiyar… düymələri ilə tez seçmək olar),
miqdar (istəyə görə, məs. 5 kq), ödənilən məbləğ və tarix. Miqdar yazılsa, vahidin qiyməti
(məs. 1 kq = 12.00 AZN) avtomatik hesablanır. Səhv yazılanı ✕ ilə silmək olar.
**Hesabat** bölməsi seçilmiş dövr üçün **Xərclər** və **Qalan = Dövriyyə − Xərclər** göstərir.

## Vacib: məlumatlar harada saxlanılır?

Sifarişlər **bu cihazın brauzerində** saxlanılır (internet və server lazım deyil).
Ona görə:

- Hər gün sonunda **Excel faylını yükləyin** — bu həm hesabat, həm də ehtiyat nüsxədir.
- Brauzerin "tarixçəni / sayt məlumatlarını təmizlə" funksiyasını **istifadə etməyin** — sifarişlər silinər.
- Həmişə **eyni cihaz və eyni brauzerdən** istifadə edin.

## Menyunu və qiymətləri dəyişmək

`js/menu.js` faylını açın. Qiymətlər qəpiklə yazılır: `price: 250` = **2.50 AZN**.
Yeni məhsul üçün eyni formatda sətir əlavə edin. Köhnə sifarişlər öz qiymətini saxlayır.
Şəkillər `img/` qovluğundadır. Faylları dəyişəndən sonra **iki yerdə** versiyanı artırın
ki, planşet yeni versiyanı tam yükləsin (köhnə və yeni fayllar qarışmasın):

- `sw.js` → `VERSION` (məs. `chefnuran-v8` → `chefnuran-v9`)
- `index.html` → bütün `?v=8` → `?v=9`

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
Orders are stored in the browser's `localStorage`. The report tab shows turnover by date range and exports a
3-sheet `.xlsx` file (summary, orders, line items) with a built-in, dependency-free XLSX writer (`js/xlsx.js`).
Works offline as an installable PWA when served over HTTPS. Menu and prices live in `js/menu.js`.
