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
| `←` / `→` | X konumunu klavyeyle değiştirme (X kaydırıcısı odaktayken) |
| `↑` / `↓` | Önceki / sonraki kritik noktaya gitme (X kaydırıcısı odaktayken) |
| “Previous point” / “Next point” | Kritik noktalar arasında gezinme |
| “Plot” | Girilen eğrileri yeniden analiz etme |
| “Enable sound” | Ses çıkışını açıkça etkinleştirme |
| “Play graph” / “Stop” | Tarama başlatma / durdurma |
| “Enable head control” / “Calibrate” | İsteğe bağlı kamera baş kontrolü / yeniden kalibrasyon |

Kontrol adları uygulamanın İngilizce arayüzündeki adlardır. Kamerasız kullanım için X kaydırıcısı ve nokta düğmeleri yeterlidir.

## Beklenen değerler

Varsayılan parabol `f(x)=x²−4` için beklenen kökler `(-2, 0)` ve `(2, 0)`, minimum `(0, -4)` değeridir. “Two curves” örneğinde `f(x)=x²`, `g(x)=2x+3` kesişimleri `(-1,1)` ve `(3,9)` olmalıdır. Bunlar matematiksel beklenen değerlerdir; örneklemeli analiz sonucu cebirsel ispat değildir.

## Doğrulama kaydı

| Kanıt türü | Sonuç |
|---|---|
| Playwright etkileşim emülasyonu | `tests/graph-regression.spec.ts` aynı ders videosunun grafik moduna geçerken durduğunu, dönüşte yeniden başlamadığını ve 20 giriş/çıkışta pasaj konumunun korunduğunu sınar. Bu testler çalıştırma ortamında tarayıcı emülasyonudur. |
| Üretim çevrimdışı kontrolü | `tests/graph-offline.spec.ts`, yalnız `SOUND_BASE` ayarlı üretim önizlemesinde koşar; dört yerleşik örneği, servis çalışanı üzerinden çevrimdışı yeniden yüklemeyi ve dış istek olmamasını sınar. `SOUND_BASE` olmadan atlanır. Bu oturumda üretim önizleme adresi sağlanmadığından bu kontrol ölçülmüş sayılmaz. |
| Temiz oturumlarda 60 saniyelik demo | Üç temiz fiziksel oturum kaydedilmedi. Beklenen akış yukarıdaki tablodadır; ölçülmüş süre ve tekrar sayısı yoktur. |
| Fiziksel donanım | Stereo/mono hoparlör veya kulaklık, gerçek kamera ve baş hareketi, titreşimli telefon, ekran okuyucu (NVDA/VoiceOver) ve donanım anahtarı bu kayıt için test edilmedi. Sahte medya/klavye girdisi fiziksel donanım kanıtı değildir. |

## Sınırlar

Mevcut grafik paneli grafik ve metin kontrolleri sunar; tam bir üniversite demo telemetri/ölçüm sistemi değildir. `face.worker.ts` ve `headSource.ts` mevcut kodda bulunuyorsa kamera testi yalnız tarayıcı sahte cihazı/izin akışıyla sınırlıdır; gerçek yüz takibi ve yön işareti fiziksel olarak doğrulanmış değildir. Analiz Worker’ı kaynak bırakma kontrolleri kod ve otomasyon kapsamındadır; donanım ses/vibrasyon deneyimi bunlardan çıkarılamaz.
