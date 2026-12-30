# SignSense arayüzünü onaylanan tasarıma birebir getir

Sen SignSense deposunda çalışan kıdemli bir ön yüz geliştiricisisin (TypeScript + Vite + Tauri v2, PWA).
`design/` klasöründeki 8 HTML dosyası onaylanmış tasarımdır. Önce hepsini ve `src/` içindeki CSS/TS dosyalarını oku.

## Kaynak önceliği
1. Görünüm (renk, degrade, ölçü, köşe, gölge, yerleşim): design/*.html. Değerleri oradan aynen al.
2. İşlev ve içerik: mevcut uygulama. Tasarımdaki sayılar ve metinler örnektir.
3. Çelişki olursa bu dosyadaki kurallar geçerlidir; emin değilsen sor.

## Ekran eşlemesi
Main=Doküman, Cards=Kartlar, Extra=Ders + pencereler, Graph=Grafik, GraphSettings=grafik ayarları,
Settings=Ayarlar/Erişilebilirlik, Controls=yüz-göz, el, kafa, tek anahtar, Voice=ses seçimi.

## Temel stil (tek dosyada CSS değişkenleri: src/tokens.css)
- Sayfa: linear-gradient(160deg,#6A6E77 0%,#2A2C32 30%,#121316 65%,#050506 100%)
- Sol menü 220px: #0000004d, kenarlık #ffffff1f; seçili #E8EEFF zemin, mavi yazı
- Özet kutusu: köşe 28px; radial-gradient(ellipse at 50% 0%,#FFF 15%,#FFF0 65%),
  linear-gradient(180deg,#ECEBFF 0%,#C4C6FF 35%,#4F48DC 60%,#241F9E 100%)
- Kare düğme: 104x76, köşe 20px, zemin #ffffff26, kenarlık #ffffff55, ikon + ad
- Kart: linear-gradient(170deg,#FFF 40%,#E4E5FF), köşe 22px, metin #111827
- Ana düğme #1D4ED8 beyaz metin; ikincil beyaz; köşe 10px; en az 44px
- Inter yazı tipi pakete yerel eklensin, CDN kullanılmasın.

## UI/UX iyileştirmeleri
- Aynı eylem bir ekranda iki kez görünmesin (ör. Vurgula, Bitti). Kare düğme ya da alt çubuk, birini seç.
- Her ekranda tek belirgin ana eylem olsun.
- Hover, basılı, disabled ve görünür focus-visible durumları (açık zeminde koyu mavi, koyu zeminde #A8C7FF halka).
- Uzun işlemlerde ilerleme göster; hata mesajı ne olduğunu ve ne yapılacağını söylesin.
- Boş durumlarda kısa açıklama ve tek eylem.
- Silme gibi işlemlerde geri alma sun.
- Geçişler 150-200ms; prefers-reduced-motion açıkken kapalı.
- Pencereler: odak içeride kalsın, Esc kapatsın, odak açan düğmeye dönsün.

## Duyarlılık
- 800px altında sol menü alt menüye dönsün, sütunlar tek sütun olsun, özet kutusundaki düğmeler sarılsın.
- 320px genişlikte yatay kaydırma olmasın. Dikey kaydırma serbest; sabit 1280x800 ölçü kullanma.

## Bozulmaması gerekenler
- id'ler, data-* öznitelikleri, klavye kısayolları, tek anahtar tarama sırası, TR/EN metin sistemi.
- Tasarımda görünmeyen kontrolleri SİLME; "Gelişmiş" bölümüne ya da ilgili sayfaya taşı.
- Sahte veri, sahte ses adı ya da sahte özellik ekleme. [Ses adı], [boyut] yer tutucudur.
- El modeli yoksa "henüz hazır değil" yaz.
- Gizlilik: kamera, ses ve belge verisi cihazdan çıkmasın.
- Kontrast en az 4.5:1; sağlamayan yerde rengi minimum değiştir ve bildir.
- forced-colors ve yüksek kontrast modunda degradeler kapansın.

## Çalışma sırası
0. `npm ci`, `npm test`, `npm run build`, `npx playwright test` ile mevcut durumu kaydet.
1. Tüm ekran, pencere ve panellerin listesini ve planı göster; onay bekle.
2. tokens.css + ortak bileşenler. Eski çakışan CSS'i temizle, !important ekleme.
3. Uygulama kabuğu (sol menü, sayfa başlığı), sonra ekranlar sırayla. Her ekran ayrı commit.
4. Her ekrandan sonra testleri çalıştır, 1280x800 ve 390px görüntüsünü tasarımla yan yana göster.
5. Görsel snapshot'ları onayım olmadan güncelleme; diğer testleri silme ya da gevşetme.

Sonunda ne yaptığını, ne doğrulayamadığını ve tasarımdan nerede ayrıldığını yaz.
