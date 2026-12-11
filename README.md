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

## Bütün cihazlarda görmək (Google Sheets sinxronu)

Sinxron qoşulmayıbsa, sifarişlər **yalnız həmin cihazın brauzerində** saxlanılır.
Sahibin öz telefonunda da sifarişləri görmək üçün hamısı sizin **Google Sheets** cədvəlinizə göndərilir.
İnternet kəsilsə, kassa işləməyə davam edir — qeydlər sonra avtomatik göndərilir.

**Bir dəfəlik quraşdırma (≈5 dəqiqə, kompüterdən rahatdır):**

1. [sheets.new](https://sheets.new) açın — yeni boş cədvəl yaranır. Adını qoyun, məs. *Chef Nuran — Satışlar*.
2. Menyu: **Genişləndirmələr (Extensions) → Apps Script**.
3. Oradakı kodu silin və [`google-apps-script/Code.gs`](google-apps-script/Code.gs) faylının hamısını yapışdırın.
4. Kodda `SECRET = 'BURAYA-OZ-PAROLUNUZU-YAZIN'` sətrində öz parolunuzu yazın (məs. `nuran-2026-gizli`). 💾 Yadda saxlayın.
5. **Yerləşdir (Deploy) → Yeni yerləşdirmə (New deployment)** → ⚙️ növ: **Veb tətbiq (Web app)**
   - İcra edən (Execute as): **Mən (Me)**
   - Kimin girişi var (Who has access): **Hər kəs (Anyone)**
   → **Yerləşdir** → Google icazə istəyəcək: hesabınızı seçin → *Advanced / Qabaqcıl* → *Go to … (unsafe)* → **Allow**.
6. **Veb tətbiq URL**-ni kopyalayın (`https://script.google.com/macros/s/…/exec`).
7. **Kassa planşetində** tətbiqi açın → yuxarıda **● Lokal** düyməsi → URL-i və parolu yazın,
   cihazın adını yazın (məs. *Kassa*) → **Yadda saxla və qoş**. Bu cihazdakı köhnə sifarişlər də göndərilir.
8. Orada **📲 Başqa cihazı qoşmaq üçün link** → linki **öz telefonunuza** göndərin (WhatsApp) → telefonda açın.
   Telefon avtomatik qoşulur. **Hesabat** bölməsində bütün cihazların sifarişləri görünür.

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
Yeni məhsul üçün eyni formatda sətir əlavə edin. Köhnə sifarişlər öz qiymətini saxlayır.
Şəkillər `img/` qovluğundadır. Faylları dəyişəndən sonra **iki yerdə** versiyanı artırın
ki, planşet yeni versiyanı tam yükləsin (köhnə və yeni fayllar qarışmasın):

- `sw.js` → `VERSION` (məs. `chefnuran-v9` → `chefnuran-v10`)
- `index.html` → bütün `?v=9` → `?v=10`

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
