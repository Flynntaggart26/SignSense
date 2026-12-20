# SignSense • Sesli ve dokunsal grafik keşfi

## Amaç ve mevcut durum

Bir öğrenci ekrana bakmadan parabolün iki kökünü, minimumunu ve negatif olduğu aralığı keşfedebilsin. İkinci bir öğrenci yalnız tek anahtarla iki eğri arasında geçiş yapıp kesişimlere gidebilsin. Başarı ölçütü sesi üretmekle sınırlı değil. Öğrenci kritik noktaları tekrar inceleyebilmeli ve dersine kaldığı yerden dönebilmeli.

20 Aralık 2026 incelemesi, `codex/sound-alerts-personal` dalı, `8973b0e`. Çalışma ağacı temizdi. `src/vision.worker.ts` içinde HandLandmarker, `public/vision/` altında el modeli ve `src/main.ts` içinde el hareketi yönlendirmesi var. Bu checkout’ta baş açısı veya başı eğince sayfa çeviren bir kaynak bulunmadı. Bu nedenle mevcut kullanıcı sürümündeki başla sayfa geçişinin doğrulandığı söylenemez. Uygulamadan önce gerçek hedef sürümü yeniden denetle. Baş takip kaynağı varsa tek abonelik ile kullan, okuma eşiklerine ve kalibrasyonuna dokunma. Yoksa yalnız grafik için isteğe bağlı yerel yüz takibi ekle. Okumada yeni bir baş hareketi tasarlama.

## Değişmez koşullar

- Başlangıç modu READING_MODE. Grafik modunda hiçbir giriş okuma sayfasını değiştiremez.
- Mevcut dosyaları taşıma veya yeniden adlandırma. Yeni üretim modüllerini src/graph/ altında tut.
- Kullanıcının açık eylemi olmadan kamera, mikrofon, ses veya titreşim başlatma. Harici çalışma zamanı isteği, telemetri ve kalıcı kullanıcı verisi yok.
- Grafik sesini yalnız Web Audio API ile üret. Pan aralığı [−1,+1], frekans aralığı [220,880] Hz, otomatik tarama süresi 3500 ms.
- Kamera, stereo çıkış ve titreşim olmadan da tüm grafik bilgilerine klavye ve metinle erişilebilmeli.
- Mevcut İngilizce arayüzü koru. Türkçe kullanım ve sunum rehberi ekle.

## Kullanım ve erişilebilirlik

- “Graph exploration” geçiş düğmesi aynı yerde kalır. M ile de çalışır. Basılı durumu aria-pressed ile ve görünür “Reading” veya “Graph” yazısıyla gösterilir. Girişte grafik başlığına, çıkışta çağıran öğeye dön. Okuma ağacını yeniden kurma. PDF, aktif pasaj, kaydırma, işaretler, kart yüzü ve video zamanı korunur. Oynayan ders duraklar, çıkışta kendiliğinden başlamaz.
- M ve C, Study shortcuts tercihini izler. Form alanları, düzenlenebilir metin, medya, açık diyalog, IME ve tuş birleşimleri korunur. Space, odak düğmedeyse yerel düğmeyi, tek anahtar taraması çalışıyorsa mevcut seçimi etkinleştirir. Grafik alanında Çal/Dur işlevini görür. Oklar yerel kaydırıcıların işlevini bozmaz. Tek tuş tekrarında mod değiştirme yok.
- Manuel kontrol yüzeyi odaklanabilir yerel X kaydırıcısıdır. Sol/sağ ok %1, Shift ile %0,1, Home/End uç noktalar. Yukarı/aşağı ok önceki/sonraki kritik noktaya gider. Aynı işlemlerin büyük düğmeleri de bulunur. Dokunma, tıklama ve sürükleme aynı X dönüşümünü kullanır. Dikey kaydırmayı ve tarayıcı yakınlaştırmasını engelleme. Manuel giriş otomatik taramayı durdurur, baş kontrolünü açıkça yeniden etkinleştirene kadar askıya alır.
- Koyu panelde f düz, g kesikli çizgidir. İmleç dikey çizgi, seçili nokta halkası ve metinle ayırt edilir. Tuval tek bilgi kaynağı olamaz. Büyük koordinat, etkin eğri, yakın kritik noktanın yönü ve uzaklığı, sıralı kritik noktalar listesi ve kısa metin özeti sun. Normal metin en az 4,5:1 kontrast, grafik ve odak en az 3:1, düğmeler en az 44×44 CSS piksel. 320 CSS pikselde sayfa taşmaz. Hareket azaltıldığında hareketli vurgu yerine sabit konum güncellemeleri kullan.
- Anlık değerler görsel olarak güncellenir. aria-live="polite" bölgesi sürekli harekette en sık 500 ms'de bir değişir. Duran imlecin son değeri mutlaka iletilir. Otomatik çalarken yalnız başlangıç, önemli olay ve bitiş duyurulur. Ekran okuyucu için “Quiet exploration” ile tonu kapatıp metin ve isteğe bağlı titreşimi sürdür. Tek anahtar taramasında seçenekleri en fazla altılı gruplara ayır. Her seviyede duraklatma ve geri dönüş bulunur.

## Matematik ve temsiller

| Örnek | X | Y | Doğrulama |
|---|---|---|---|
| x^2 - 4 | [−4,4] | [−6,12] | Kökler −2 ve 2, minimum (0,−4), arada negatif |
| sin(x) | [−π,π] | [−1,1] | Uçlar dahil üç kök, iki ekstremum |
| x^3 - 3*x | [−2,2] | [−3,3] | Maksimum (−1,2), minimum (1,−2) |
| f=x^2, g=2*x+3 | [−2,4] | [−2,16] | Kesişimler (−1,1) ve (3,9) |

İfadelerde ondalık nokta ve radyan kullan. En fazla iki gerçek değerli eğri. X ve Y sınırları düzenlenebilir. İlk örnek parabol. CSV isteğe bağlı dosya girişidir, ilk sürüme dahil. Artan X ve sayısal Y çiftlerini doğrusal parçalarla bağla. Gerçek veri düğümü ile ara değeri etiketle. CSV’de türev yerine komşu eğimlerden yerel tepe ve çukur bul. f ve g varsa tek seferde bir eğriyi seslendir. İki Y değerini birlikte göster ve eğri değişince aynı X’i koru. Kesişimler her iki seçimde de erişilebilir.

Çözüm sayısal ve yaklaşık. İşaret değişimi yalnız aday üretir. Kökü veya kesişimi göstermeden önce kalıntıyı ve sürekliliği denetle. Asimptotun iki yanını çizgiyle bağlama. Çift katlı kök, teğet kesişim, uç nokta, çakışan eğriler, sabit sıfır, tanım dışı alan ve CSV köşeleri için özel durumlar tanımla. Yüksek frekanslarda ya da tanımsız olabilecek aralıklarda tüm noktaları bulduğunu iddia etme. Aralık sonucu güvenilir değilse metinde “Approximate results — narrow the range” göster. Hatalı yeni ifade veya CSV son çalışan grafiği silmez.

## Ses ve dokunma sözleşmesi

u = (x−xMin)/(xMax−xMin), v = (y−yMin)/(yMax−yMin). Geçerli görünür noktada pan = 2u−1, frekans = 220 × 4^v. Orta değer 440 Hz. y≥0 için sine, y<0 için düşük seviyeli triangle. Eksik, sonlu olmayan veya görünüm dışı Y değerinde sesi yumuşakça kes. “Undefined” ve “Outside view” metinleri ayrıdır. Sınırda sahte bir sabit ses üretme. Mono cihazda X metni ve nokta listesi kullanılabilir kalır.

| Olay | İşitsel işaret | Titreşim |
|---|---|---|
| Kök | 760 Hz, 55 ms tek tık | 40 ms |
| Maksimum | 660 ve 830 Hz, iki 55 ms ton, arada 35 ms | 60 ms |
| Minimum | 440 ve 330 Hz, iki 55 ms ton, arada 35 ms | 60 ms |
| Kesişim | Birlikte 440, 550 ve 660 Hz, 140 ms | [40,40,40] ms |

Kritik konuma yakınlaşmayı ve iki güncelleme arasında üzerinden geçmeyi algıla. Aynı konumda birden fazla özellik varsa tümünü metinde söyle, akor > kök > ekstremum önceliğiyle tek ses ve desen kullan. İmleç beklerken tekrar yok. Hızlı geçilen noktalarda metin listesini eksiksiz tut. Sustur tüm sesleri kapsar. Titreşim ayrı, varsayılan kapalıdır. Grafik otomatik çalarken grafik sesi ortam sesi algılayıcısına geri beslenmemeli. Mikrofon açıksa açık bir seçimle dinlemeyi durdur veya sessiz grafik kullan. İzinsiz sensör değişimi yapma. Ortam uyarısının titreşimini grafik titreşimiyle kesme.

## Baş kontrolü ve gizlilik

Yalnız açık onayla başlatılan grafiğe özel kamera, tek bir yüzün yatay yönünü kullanır. C ile o anki rahat pozisyon merkez olur. X aralığı sıfırı iç noktada kapsıyorsa merkez x=0, diğer durumda aralık ortasıdır. Sağa dönüş X’i büyütür, sola dönüş küçültür. Aynalama tek noktada ele alınır. Yönü ters çevirme, hassasiyet ve ölü bölge seçeneklerini sun. Öğrenciyi belirli bir hareket açıklığına zorlama.

Kamera reddi, kayıp yüz, birden fazla yüz veya gecikmiş karede imleç sıçramasın. Baş kaynaklı ses kesilsin. Kalibrasyonu tekrar kullanıcı başlatsın. Grafik modundan ayrılırken yalnız grafik tarafından edinilen kaynakları serbest bırak. Başka bir mekanizmanın sahip olduğu izni veya okuma ayarını değiştirme. Video, koordinatlar, kişisel kalibrasyon ve CSV oturum dışına çıkmaz. Testler yalnız sentetik akış veya izinli yerel örnek kullanır.

## Kaynaklar

- [mathjs güvenlik rehberi](https://mathjs.org/docs/expressions/security.html) — kısıtlı ifade sözlüğü, Worker ve süre sınırı.
- [Web Audio etkileşim rehberi](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) — kullanıcı etkileşimi içinde oluşturma ve devam ettirme.
- [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js) — yerel yüz dönüşümü için isteğe bağlı kaynak. Projedeki kurulu tiplerde outputFacialTransformationMatrixes ve facialTransformationMatrixes adlarını doğrula.
