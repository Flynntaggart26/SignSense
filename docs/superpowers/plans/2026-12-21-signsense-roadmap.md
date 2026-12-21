# SignSense · Öğrencinin yarım kalan işini tamamlamak

Bu belge uygulama sırasını seçmek içindir. Her bağlantı kendi başına uygulanabilir bir plan açar. Öncelikler 4008832 sürümündeki davranışlara dayanır. Öğrenci ihtiyaçlarıyla ilgili varsayımları gerçek kullanımla sınamak gerekir.

| Sıra | Öğrencinin işi | Bugünkü engel | Önerilen değişiklik | Göreli emek |
|---|---|---|---|---|
| 1 | Küçük hareketlerle sayfa çevirmek | Her kullanıcı için 12° baş eğimi veya 0,09 bakış farkı ve 700 ms bekleme gerekir. | [Hassasiyet ve prova](2026-12-21-signsense-motion.md) | Orta |
| 2 | Ekrana bakmadan bir grafiği yorumlamak | İmleç yakındaki noktayı bildiriyor. Eğrinin yönünü anlamak için taramanın tamamını hatırlamak gerekiyor. | [Grafik anlatımı](2026-12-21-signsense-graph-guide.md) | Orta |
| 3 | Çalışırken kapı zilini fark etmek | Normal ders ekranına dönüş dinlemeyi kapatıyor. | [İsteğe bağlı uyarı şeridi](2026-12-21-signsense-alerts.md) | Yüksek |

İlk iki özellik aynı öğrenci sunumunda kamera olmadan da gösterilebilir. Prova ayarlarını gösterirken gerçek hareket başarısı iddiasında bulunma. Üçüncü özellik mevcut kaynak yönetimiyle daha fazla noktada kesişiyor. Bunu ayrı teslim et. Aynı dosyaya dokunan işler arasında doğrulamayı yeniden çalıştır.

## Sonraki fikirler ve seçim koşulları

| Fikir | Ne zaman öne alınır? | İlk deney |
|---|---|---|
| Yerel OCR ile taranmış PDF okuma | Görsel sayfalarda metin okunamıyorsa | Tek sayfada yerel Türkçe ve İngilizce tanıma. Kullanıcıya düzeltme imkânı ver. Sayıları ve formülleri ayrıca karşılaştır. |
| Altyazıda ara ve bölümü tekrarla | Öğrenci anlatımda terim ararken videoyu sürekli geri sarıyorsa | Mevcut VTT satırlarında Türkçe karakterlerle arama ve seçilen başlangıç ile bitiş arasında tekrar. Altyazısız videoda özelliği açıklamayla kapat. |
| Kaldığım yerden devam | Her dönüşte sayfayı yeniden bulmak zaman alıyorsa | Yalnız açık tercihle cihazda sayfa ve pasaj konumu tut. Aynı dosya yeniden seçilince önizlemeli geri dönüş ve unutma seçeneği sun. |
| Türkçe ses hazırlık kontrolü | Türkçe metin İngilizce sesle okunuyorsa | Yerel tr-TR sesi varsa öner. Yoksa açıkça bildir ve metin görünümünü sun. Kullanıcı onayı olmadan ses paketi indirme. |

## Sunumda kanıt

1. Aynı görevleri önce mevcut sürümde, sonra yeni sürümde denet. İkinci kişide sırayı tersine çevir. Katılım gönüllü olsun. Duraklama ve bırakma her an mümkün olsun.
2. Her görevde bağımsız tamamlanma, yardım sayısı, istenmeyen eylem sayısı ve süreyi ayrı kaydet. İsim, görüntü, ses veya belge içeriği toplama. Gerçek deneme yapılmamış hücreye “Ölçülmedi” yaz.
3. Grafik için soru “Eğri nerede yön değiştiriyor ve sol kökü nedir?” olsun. Varsayılan parabolde minimum (0, −4), sol kök −2. Gerçek ekran okuyucuyla dene.
4. Ses şeridinde önce etiketli simülasyonla arayüzü, sonra izinli ve kontrollü bir ortamda gerçek kapı zili ile algılamayı değerlendir. Doğru algılama, kaçırma, yanlış uyarı ve gecikmeyi ayrı raporla. Alarm simülasyonunu canlı performansa dahil etme.
5. Sunumda otomatik test, fiziksel cihaz denemesi ve kullanıcı gözlemini ayrı göster. Küçük örneklemden genel başarı yüzdesi çıkarma.

## 60 saniyelik gösterim

- 0–20 sn · Küçük hareket profilini seç, provada bir ileri komut göster. Sayfa değişmeden geri bildirim geldiğini belirt.
- 20–40 sn · Grafiğin açıklamasını aç, düşüş ve yükseliş aralıklarını dinle, sol köke git.
- 40–60 sn · Ders ekranındaki şeridi sentetik test girdisiyle göster ve ekran kaydının üzerinde “Simülasyon” ibaresini görünür tut. Odak kaybolmadan uyarının nasıl kapatıldığını göster. Canlı deneme yapılmadıysa bunu belirt.

Bu akış hedeflenen sürüme aittir. Uygulama tamamlanana kadar yapılmış bir demo olarak sunulmaz.
