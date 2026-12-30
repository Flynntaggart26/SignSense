# Grafik keşfi: üniversite demosu ve kanıt kaydı

Bu rehber mevcut `codex/graph-exploration` çalışma ağacındaki arayüzü anlatır. Grafik modu klavye ve metinle kullanılabilir; kamera, ses ve titreşim ayrıca kullanıcı tarafından açılır.

## 60 saniyelik demo akışı

| Süre | Adım | Beklenen sonuç |
|---|---|---|
| 0–10 sn | Pasajı seçin/işaretleyin, sonra `M` ile grafik moduna girin. | Grafik başlığı odaklanır; okuma alanı gizlenir. |
| 10–25 sn | Parabola örneğini seçin. İsteğe bağlı olarak “Play graph” ile tarayın. | `x² − 4` grafiği ve metin özeti görünür. Ses yalnız önceden “Enable sound” ile açıldıysa duyulur. |
| 25–40 sn | Nokta gezinme kontrolleriyle kökleri ve minimumu inceleyin. | Yakın kritik nokta özeti ve nokta listesi güncellenir. |
| 40–50 sn | “Two curves” örneğini seçin. | İki eğrinin kesişim bilgisi grafikte ve metinde sunulur. |
| 50–60 sn | `M` ile okuma moduna dönün. | Önceki okuma konumu korunur. |

## Tuşlar ve kontroller

| Girdi | Grafik modundaki işlev |
|---|---|
| `M` | Grafik ve okuma modu arasında geçiş |
| `←` / `→` | X konumunu %1 değiştirme; `Shift` ile %0,1 adım (grafik başlığı, grafik veya X kaydırıcısı odaktayken) |
| `↑` / `↓` | Önceki / sonraki kritik noktaya gitme |
| `Home` / `End` | Görünen X aralığının en soluna / sağına gitme |
| `Space` | Grafik başlığı, grafik veya X kaydırıcısı odaktayken taramayı başlatma / durdurma; tek anahtar taraması etkinse seçimi sürdürür |
| `C` | Study shortcuts açıksa kalibrasyon düğmesini çalıştırma |
| “Previous point” / “Next point” | Kritik noktalar arasında gezinme |
| “Plot” | Girilen eğrileri yeniden analiz etme |
| “Enable sound” | Ses çıkışını açıkça etkinleştirme |
| “Play graph” / “Stop” | Tarama başlatma / durdurma |
| “Enable head control” / “Calibrate” | İsteğe bağlı kamera baş kontrolü / yeniden kalibrasyon |

Kontrol adları uygulamanın İngilizce arayüzündeki adlardır. Kamerasız kullanım için X kaydırıcısı ve nokta düğmeleri yeterlidir.

Elle X hareketi, nokta gezinmesi veya grafik üzerinde dokunma oynatmayı durdurur ve etkin baş kontrolü kamerasını kapatır. Başla gezinmek için “Enable head control” düğmesine yeniden basın. Okuma moduna dönüş de taramayı ve baş kamerasını durdurur; otomatik yeniden başlatma yoktur. Ses dinlemesi açıkken grafik modu girişi bekler; önce Ses panelindeki Stop düğmesine basın.

## Beklenen değerler

Varsayılan parabol `f(x)=x²−4` için beklenen kökler `(-2, 0)` ve `(2, 0)`, minimum `(0, -4)` değeridir. “Two curves” örneğinde `f(x)=x²`, `g(x)=2x+3` kesişimleri `(-1,1)` ve `(3,9)` olmalıdır. Bunlar matematiksel beklenen değerlerdir; örneklemeli analiz sonucu cebirsel ispat değildir.

## Doğrulama kaydı

| Kanıt türü | Sonuç |
|---|---|
| Playwright etkileşim emülasyonu | `tests/graph-regression.spec.ts` aynı ders videosunun grafik moduna geçerken durduğunu, dönüşte yeniden başlamadığını ve 20 giriş/çıkışta pasaj konumunun korunduğunu sınar. Bu testler çalıştırma ortamında tarayıcı emülasyonudur. |
| Üretim çevrimdışı kontrolü | `tests-production/graph-offline.spec.ts`, `npm run test:production` ile üretim önizlemesinde dört yerleşik örneği, tembel grafik/analiz parçalarının service worker önbelleğini ve çevrimdışı yeniden yükleme sonrası grafik hesaplamayı sınar. Sahte kamera ile yerel Face Landmarker modeli yeniden yüklendi; dış istek yapılmadı. |
| Erişilebilirlik ve ekran görüntüsü | `tests/graph-a11y.spec.ts` masaüstü ve 320 px mobil panelde WCAG AA kontrollerini çalıştırır; `tests/graph-screen-capture.spec.ts` masaüstü ve mobil PNG kanıtı üretir. Bu tarayıcı kontrolleri fiziksel ekran okuyucu oturumu değildir. |
| Temiz oturumlarda 60 saniyelik demo | Üç temiz fiziksel oturum kaydedilmedi. Beklenen akış yukarıdaki tablodadır; ölçülmüş süre ve tekrar sayısı yoktur. |
| Fiziksel donanım | Stereo/mono hoparlör veya kulaklık, gerçek kamera ve baş hareketi, titreşimli telefon, ekran okuyucu (NVDA/VoiceOver) ve donanım anahtarı bu kayıt için test edilmedi. Sahte medya/klavye girdisi fiziksel donanım kanıtı değildir. |

## Sınırlar

Grafik paneli örneklemeli analiz ve metin kontrolleri sunar; tam bir üniversite demo telemetri/ölçüm sistemi değildir. Yüz modeli/worker doğrulaması tarayıcı sahte kamera kareleriyle yapılmıştır; fiziksel kamera ve gerçek yüz yönü doğrulanmamıştır. Analiz Worker’ı kaynak bırakma kontrolleri kod ve otomasyon kapsamındadır; donanım ses/vibrasyon deneyimi bunlardan çıkarılamaz.
